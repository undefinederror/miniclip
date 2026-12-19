import Database from 'better-sqlite3'

export interface OpenDatabaseOptions {
  /** Called for failures that are not expected during normal migration. */
  onError?: (message: string, error: unknown) => void
}

/**
 * Opens (and migrates) the history database. Kept free of Electron imports so
 * tests can pass ':memory:' and use the exact production schema.
 */
export function openDatabase(dbPath: string, options: OpenDatabaseOptions = {}): Database.Database {
  const onError = options.onError ?? (() => { /* errors are optional */ })
  const db = new Database(dbPath)

  db.exec(`
    CREATE TABLE IF NOT EXISTS clipboard_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      content_type TEXT DEFAULT 'text',
      original_format TEXT
    )
  `)

  // Migration for existing data
  try {
    db.prepare('UPDATE clipboard_history SET content_type = ? WHERE content_type IS NULL').run('text')
  } catch (e) {
    // Ignore if the table is empty/new
  }

  try {
    db.exec('ALTER TABLE clipboard_history ADD COLUMN hash TEXT')
  } catch (e) {
    // Ignore if column already exists
  }

  // Migration: drop unused image_data column
  try {
    db.exec('ALTER TABLE clipboard_history DROP COLUMN image_data')
  } catch (e) {
    // Ignore if column doesn't exist or already dropped
  }

  // Migration: add pinned column
  try {
    db.exec('ALTER TABLE clipboard_history ADD COLUMN pinned INTEGER DEFAULT 0')
  } catch (e) {
    // Ignore if column already exists
  }

  // Migration: add sort_time column (epoch ms, used to order pinned/unpinned)
  try {
    db.exec('ALTER TABLE clipboard_history ADD COLUMN sort_time INTEGER')
  } catch (e) {
    // Ignore if column already exists
  }

  // Migration: add pixel_hash column (lossless signature of the decoded image,
  // used to recognise an image re-copied from history after re-encoding)
  try {
    db.exec('ALTER TABLE clipboard_history ADD COLUMN pixel_hash TEXT')
  } catch (e) {
    // Ignore if column already exists
  }

  // Backfill sort_time for existing rows using id (monotonic proxy for time).
  // New rows will use Date.now() which is much larger, preserving relative order.
  try {
    db.prepare('UPDATE clipboard_history SET sort_time = id WHERE sort_time IS NULL').run()
  } catch (e) {
    onError('Failed to backfill sort_time', e)
  }

  return db
}
