import type Database from 'better-sqlite3'
import { applyCustom, cleanCustom, type Custom } from '../../types/looks'
import { readJsonSetting, writeSetting } from './settings'

const KEY = 'customize'
export const readCustom = (db: Database.Database): Custom => cleanCustom(readJsonSetting<unknown>(db, KEY, {}))

/** Change some parts; null puts a part back to how the app came */
export function saveCustom(db: Database.Database, patch: Record<string, unknown>): Custom {
  const next = cleanCustom({ ...readCustom(db), ...patch })
  writeSetting(db, KEY, JSON.stringify(next))
  applyCustom(next)
  return next
}
