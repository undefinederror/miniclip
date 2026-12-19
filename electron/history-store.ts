import type Database from 'better-sqlite3'

export interface HistoryRow {
  id: number
  content: string
  pinned: number
}

export interface TrimCandidate {
  id: number
  content: string
  content_type: string | null
}

export interface NewImageRow {
  content: string
  originalFormat: string
  hash: string
  pixelHash: string | null
}

/** Topmost text row matching exactly, preferring unpinned rows. */
export function findTextDuplicate(db: Database.Database, text: string): HistoryRow | undefined {
  return db.prepare<[string], HistoryRow>(
    `SELECT id, content, pinned FROM clipboard_history
     WHERE content_type = 'text' AND content = ?
     ORDER BY pinned ASC, sort_time DESC LIMIT 1`
  ).get(text)
}

/**
 * Topmost image row matching either the encoded-bytes hash or the lossless
 * pixel hash (which survives a JPEG/PNG round-trip through the clipboard).
 */
export function findImageDuplicate(
  db: Database.Database,
  imageHash: string,
  clipboardPixelHash: string | null
): HistoryRow | undefined {
  return db.prepare<[string, string | null], HistoryRow>(
    `SELECT id, content, pinned FROM clipboard_history
     WHERE content_type = 'image'
       AND (hash = ? OR (pixel_hash IS NOT NULL AND pixel_hash = ?))
     ORDER BY pinned ASC, sort_time DESC LIMIT 1`
  ).get(imageHash, clipboardPixelHash)
}

export function bumpToTop(db: Database.Database, id: number, now: number = Date.now()): void {
  db.prepare('UPDATE clipboard_history SET sort_time = ? WHERE id = ?').run(now, id)
}

export function insertText(db: Database.Database, text: string, now: number = Date.now()): void {
  db.prepare('INSERT INTO clipboard_history (content, content_type, sort_time) VALUES (?, ?, ?)')
    .run(text, 'text', now)
}

export function insertImage(db: Database.Database, row: NewImageRow, now: number = Date.now()): void {
  db.prepare('INSERT INTO clipboard_history (content, content_type, original_format, hash, pixel_hash, sort_time) VALUES (?, ?, ?, ?, ?, ?)')
    .run(row.content, 'image', row.originalFormat, row.hash, row.pixelHash, now)
}

/**
 * Unpinned rows outside the newest `keep` by sort_time -- i.e. the rows
 * trimHistory should delete. Pinned rows are never returned.
 */
export function selectTrimCandidates(db: Database.Database, keep: number): TrimCandidate[] {
  return db.prepare<[number], TrimCandidate>(
    `SELECT id, content, content_type FROM clipboard_history
     WHERE pinned = 0
       AND id NOT IN (
         SELECT id FROM clipboard_history
         WHERE pinned = 0
         ORDER BY sort_time DESC LIMIT ?
       )`
  ).all(keep)
}
