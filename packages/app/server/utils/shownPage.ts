import type Database from 'better-sqlite3'
import type { LibraryPage, ShownPage } from '../../types/player-board'
import { PAGE, pageHtml } from '../../types/page-words'

/** One page of a letter or a book, held up to the players on the stream. Its title is the DM's: it never leaves the app.
    Only what the DM marked as a letter or page counts: notes, secrets and sheets can't be shown, whatever asks for them. */
type Doc = { id: number, content: string | null, file_type: string | null, shown_at: string | null }
const fail = (statusCode: number, message: string) => createError({ statusCode, message })

const DOC = `
  SELECT d.id, d.content, d.file_type, d.shown_at FROM entity_documents d JOIN entities e ON e.id = d.entity_id
  WHERE d.id = ? AND e.campaign_id = ? AND e.deleted_at IS NULL AND d.document_type = '${PAGE}'`
const docOf = (db: Database.Database, campaignId: number, id: unknown) => db.prepare(DOC).get(Number(id), campaignId) as Doc | undefined

function toPage(db: Database.Database, doc: Doc | undefined): ShownPage | null {
  if (!doc || doc.file_type === 'pdf') return null
  const name = db.prepare('SELECT name FROM entities WHERE id = ?')
  const html = pageHtml(doc.content ?? '', id => (name.get(id) as { name: string } | undefined)?.name ?? null)
  return html ? { id: doc.id, html } : null
}

export const pageOf = (db: Database.Database, campaignId: number, id: unknown) => toPage(db, docOf(db, campaignId, id))

export const livePageId = (db: Database.Database, campaignId: number) => (db.prepare('SELECT document_id FROM player_page_live WHERE campaign_id = ?').get(campaignId) as { document_id: number } | undefined)?.document_id ?? null
/** What's held up right now, or the one asked for (the DM's look before it goes out) */
export function shownPage(db: Database.Database, campaignId: number, id: number | null = livePageId(db, campaignId)): ShownPage | null {
  return id ? toPage(db, docOf(db, campaignId, id)) : null
}

export const takeDownPage = (db: Database.Database, campaignId: number) => db.prepare('DELETE FROM player_page_live WHERE campaign_id = ?').run(campaignId)
/** null takes it down again. Showing one is what marks it as seen. */
export function setLivePage(db: Database.Database, campaignId: number, id: unknown) {
  if (id === null || id === undefined) takeDownPage(db, campaignId)
  else {
    const doc = docOf(db, campaignId, id)
    if (!doc) throw fail(404, 'Page not found')
    if (!toPage(db, doc)) throw fail(400, 'That page has no words to show')
    db.prepare('INSERT OR REPLACE INTO player_page_live (campaign_id, document_id) VALUES (?, ?)').run(campaignId, doc.id)
    db.prepare('UPDATE entity_documents SET shown_at = COALESCE(shown_at, CURRENT_TIMESTAMP) WHERE id = ?').run(doc.id)
  }
  const page = livePageId(db, campaignId)
  return { page, shown_at: page ? docOf(db, campaignId, page)?.shown_at ?? null : null }
}
export function markPageSeen(db: Database.Database, id: unknown, seen: boolean) {
  const { changes } = db.prepare(`UPDATE entity_documents SET shown_at = ${seen ? 'COALESCE(shown_at, CURRENT_TIMESTAMP)' : 'NULL'} WHERE id = ?`).run(Number(id))
  if (!changes) throw fail(404, 'Page not found')
  return db.prepare('SELECT id, shown_at FROM entity_documents WHERE id = ?').get(Number(id))
}
/** Pages hanging on the board that's on the stream have been seen too */
export function markBoardPagesSeen(db: Database.Database, campaignId: number) {
  db.prepare(`
    UPDATE entity_documents SET shown_at = CURRENT_TIMESTAMP WHERE shown_at IS NULL AND id IN (
      SELECT c.document_id FROM player_board_items c JOIN player_board_live l ON l.campaign_id = c.campaign_id AND l.kind = 'board' AND l.board_id = c.board_id
      WHERE c.campaign_id = ? AND c.only_me = 0 AND c.document_id IS NOT NULL)`).run(campaignId)
}

/** A letter or page, or back to a plain document (which also takes it off the stream). A champion's sheet stays a sheet. */
export function setIsPage(db: Database.Database, id: number, on: boolean) {
  db.prepare('UPDATE entity_documents SET document_type = ? WHERE id = ? AND COALESCE(file_type, \'markdown\') != \'pdf\' AND COALESCE(document_type, \'\') != \'character_sheet\'').run(on ? PAGE : null, id)
  if (!on) db.prepare('DELETE FROM player_page_live WHERE document_id = ?').run(id)
}

/** Every letter, page and paper in the campaign. Each still belongs to its entry: this is only another way in. */
export function getLibrary(db: Database.Database, campaignId: number): LibraryPage[] {
  return db.prepare(`
    SELECT d.id, d.title, COALESCE(d.content, '') AS content, COALESCE(d.file_type, 'markdown') AS file_type, d.file_path, d.document_type, d.shown_at, d.updated_at,
           e.id AS entity_id, e.name AS entity_name, t.name AS entity_type, e.image_url AS entity_image
    FROM entity_documents d JOIN entities e ON e.id = d.entity_id JOIN entity_types t ON t.id = e.type_id
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL AND e.archived_at IS NULL
    ORDER BY e.name COLLATE NOCASE, e.id, d.sort_order, d.id`).all(campaignId) as LibraryPage[]
}
