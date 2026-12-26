import { describe, expect, it } from 'vitest'
import { getTestDb } from '../utils/test-db'

// The search index has to keep up with every edit, and forget the old words
describe('search index', () => {
  const db = getTestDb()
  const type = (db.prepare("SELECT id FROM entity_types WHERE name = 'NPC'").get() as { id: number }).id
  const campaign = db.prepare("INSERT INTO campaigns (name) VALUES ('Test')").run().lastInsertRowid
  const add = (name: string) => db.prepare('INSERT INTO entities (type_id, campaign_id, name) VALUES (?, ?, ?)').run(type, campaign, name).lastInsertRowid
  const hits = (word: string) => (db.prepare('SELECT COUNT(*) AS n FROM entities_fts WHERE entities_fts MATCH ?').get(word) as { n: number }).n
  const healthy = () => db.exec("INSERT INTO entities_fts(entities_fts, rank) VALUES ('integrity-check', 1)")

  it('survives many edits of the same entry', () => {
    const id = add('Marlo')
    const save = db.prepare('UPDATE entities SET metadata = ? WHERE id = ?')
    for (let i = 0; i < 200; i++) save.run(JSON.stringify(Array.from({ length: 1 + (i % 9) }, (_, k) => `word${(i * 7 + k * 3) % 50}`)), id)
    expect(healthy).not.toThrow()
  })

  it('finds the new name and forgets the old one', () => {
    const id = add('Oldname')
    db.prepare("UPDATE entities SET name = 'Newname' WHERE id = ?").run(id)
    expect([hits('Oldname'), hits('Newname')]).toEqual([0, 1])
    db.prepare('DELETE FROM entities WHERE id = ?').run(id)
    expect(hits('Newname')).toBe(0)
    expect(healthy).not.toThrow()
  })
})
