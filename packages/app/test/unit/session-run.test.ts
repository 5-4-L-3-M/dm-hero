import { describe, expect, it } from 'vitest'
import { runOf } from '../../types/session-run'
import { adoptPlayedScenes } from '../../server/utils/adoptPlayed'
import { getTestDb } from '../utils/test-db'

const s = (id: number, n: number | null, date: string | null) => ({ id, session_number: n, title: `S${n}`, date })
const at = (h: number, day = 10) => new Date(2030, 4, day, h)

describe('which session the run sheet is for', () => {
  it('is the one after the last game', () => {
    expect(runOf([s(1, 1, '2030-05-01'), s(2, 2, '2030-05-08')], at(12))).toEqual({ number: 3, session: null })
  })
  it('is the newest one on its day, before it, and past midnight', () => {
    for (const now of [at(12), at(12, 9), at(2, 11)]) expect(runOf([s(1, 1, '2030-05-01'), s(2, 2, '2030-05-10')], now)?.session?.id).toBe(2)
    expect(runOf([s(2, 2, '2030-05-10')], at(12, 11))).toEqual({ number: 3, session: null })
  })
  it('keeps a session without a date, and copes with none at all', () => {
    expect(runOf([s(2, 2, null)], at(12))?.session?.id).toBe(2)
    expect(runOf([], at(12))).toBeNull()
  })
})

describe('scenes ticked off before the session is written down', () => {
  it('join it once it is, and older loose ones stay loose', () => {
    const db = getTestDb()
    const c = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Test').lastInsertRowid)
    const session = (n: number, created: string) => Number(db.prepare('INSERT INTO sessions (campaign_id, session_number, title, created_at) VALUES (?, ?, ?, ?)').run(c, n, `S${n}`, created).lastInsertRowid)
    const beat = (title: string, status: string, at: string) => Number(db.prepare('INSERT INTO story_beats (campaign_id, title, status, updated_at) VALUES (?, ?, ?, ?)').run(c, title, status, at).lastInsertRowid)
    session(1, '2030-05-02 10:00:00')
    const old = beat('Old', 'played', '2030-04-01 10:00:00')
    const fresh = beat('Fresh', 'played', '2030-05-09 22:00:00')
    const waiting = beat('Waiting', 'ready', '2030-05-09 22:00:00')
    const two = session(2, '2030-05-10 10:00:00')
    expect(adoptPlayedScenes(db, c, two)).toBe(1)
    const at = (id: number) => (db.prepare('SELECT played_session_id AS s FROM story_beats WHERE id = ?').get(id) as { s: number | null }).s
    expect([at(old), at(fresh), at(waiting)]).toEqual([null, two, null])
    // A session filled in later for an earlier game takes nothing
    beat('Next', 'played', '2030-05-20 10:00:00')
    expect(adoptPlayedScenes(db, c, session(0.5, '2030-05-21 10:00:00'))).toBe(0)
  })
})
