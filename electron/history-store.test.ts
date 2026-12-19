import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { openDatabase } from './db'
import {
  bumpToTop,
  findImageDuplicate,
  findTextDuplicate,
  insertImage,
  insertText,
  selectTrimCandidates,
} from './history-store'

interface HistoryRowLike {
  id: number
  content: string
  pinned: number
  sort_time: number
}

let db: Database.Database

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

const rows = (): HistoryRowLike[] =>
  db.prepare('SELECT id, content, pinned, sort_time FROM clipboard_history ORDER BY sort_time DESC').all() as HistoryRowLike[]

const topUnpinned = (): string | undefined =>
  (db.prepare('SELECT content FROM clipboard_history WHERE pinned = 0 ORDER BY sort_time DESC LIMIT 1').get() as { content: string } | undefined)?.content

describe('openDatabase', () => {
  it('creates the production schema, including pixel_hash', () => {
    const columns = (db.prepare('PRAGMA table_info(clipboard_history)').all() as Array<{ name: string }>).map(c => c.name)
    expect(columns).toEqual(expect.arrayContaining([
      'id', 'content', 'timestamp', 'content_type', 'original_format', 'hash', 'pinned', 'sort_time', 'pixel_hash',
    ]))
  })
})

describe('text dedupe', () => {
  it('returns the matching row for text already in history', () => {
    insertText(db, 'hello', 1000)
    expect(findTextDuplicate(db, 'hello')?.content).toBe('hello')
  })

  it('returns undefined for unseen text', () => {
    insertText(db, 'hello', 1000)
    expect(findTextDuplicate(db, 'world')).toBeUndefined()
  })

  it('only matches exact text', () => {
    insertText(db, 'hello', 1000)
    expect(findTextDuplicate(db, 'Hello')).toBeUndefined()
  })

  it('reports pinned matches so callers leave them untouched', () => {
    insertText(db, 'pinned', 1000)
    db.prepare('UPDATE clipboard_history SET pinned = 1').run()
    const row = findTextDuplicate(db, 'pinned')
    expect(row?.pinned).toBe(1)
  })

  it('bumps the matched row to the top of the unpinned section', () => {
    insertText(db, 'alpha', 1000)
    insertText(db, 'beta', 2000)
    const alpha = findTextDuplicate(db, 'alpha')
    expect(alpha).toBeDefined()
    bumpToTop(db, alpha!.id, 3000)
    expect(topUnpinned()).toBe('alpha')
  })
})

describe('image dedupe', () => {
  it('matches an identical re-copy by encoded-bytes hash', () => {
    insertImage(db, { content: 'miniclip-img://a.jpg', originalFormat: 'image/jpeg', hash: 'J1', pixelHash: 'P1' }, 1000)
    expect(findImageDuplicate(db, 'J1', 'different-pixels')?.content).toBe('miniclip-img://a.jpg')
  })

  it('matches an image re-copied from history by pixel hash', () => {
    insertImage(db, { content: 'miniclip-img://a.jpg', originalFormat: 'image/jpeg', hash: 'J1', pixelHash: 'P1' }, 1000)
    expect(findImageDuplicate(db, 're-encoded-bytes', 'P1')?.content).toBe('miniclip-img://a.jpg')
  })

  it('does not match a row without a pixel hash via pixels', () => {
    insertImage(db, { content: 'miniclip-img://a.jpg', originalFormat: 'image/jpeg', hash: 'J1', pixelHash: null }, 1000)
    expect(findImageDuplicate(db, 'other-bytes', 'P1')).toBeUndefined()
  })

  it('prefers the unpinned row when both signatures match', () => {
    insertImage(db, { content: 'miniclip-img://unpinned.jpg', originalFormat: 'image/jpeg', hash: 'J1', pixelHash: 'P1' }, 1000)
    insertImage(db, { content: 'miniclip-img://pinned.jpg', originalFormat: 'image/jpeg', hash: 'J1', pixelHash: 'P1' }, 2000)
    db.prepare("UPDATE clipboard_history SET pinned = 1 WHERE content = 'miniclip-img://pinned.jpg'").run()
    expect(findImageDuplicate(db, 'J1', 'P1')?.content).toBe('miniclip-img://unpinned.jpg')
  })
})

describe('selectTrimCandidates', () => {
  it('selects unpinned rows outside the newest keep by sort_time', () => {
    insertText(db, 't1', 100)
    insertText(db, 't2', 200)
    insertText(db, 't3', 300)
    insertText(db, 't4', 400)
    // A bumped older row must survive trimming: it is the newest by sort_time.
    const t1 = findTextDuplicate(db, 't1')!
    bumpToTop(db, t1.id, 500)

    const candidates = selectTrimCandidates(db, 2).map(c => c.content).sort()
    expect(candidates).toEqual(['t2', 't3'])
  })

  it('never selects pinned rows', () => {
    insertText(db, 'old', 100)
    insertText(db, 'mid', 200)
    insertText(db, 'new', 300)
    db.prepare("UPDATE clipboard_history SET pinned = 1 WHERE content = 'old'").run()

    const candidates = selectTrimCandidates(db, 1)
    expect(candidates.map(c => c.content)).toEqual(['mid'])
    expect(candidates.some(c => c.content === 'old')).toBe(false)
  })

  it('selects nothing when the limit exceeds the unpinned row count', () => {
    insertText(db, 'only', 100)
    expect(selectTrimCandidates(db, 5)).toEqual([])
  })

  it('reports the content type so image files can be cleaned up', () => {
    insertImage(db, { content: 'miniclip-img://a.jpg', originalFormat: 'image/jpeg', hash: 'J1', pixelHash: 'P1' }, 100)
    insertText(db, 'text', 200)
    const candidates = selectTrimCandidates(db, 1)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].content_type).toBe('image')
    expect(rows()).toHaveLength(2)
  })
})
