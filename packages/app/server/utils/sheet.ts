import type Database from 'better-sqlite3'
import { castingNumbers, followSheet, liveSheetText, type Sheet } from '../../types/sheet'
import { readCharacterInfo } from '../../types/player'
import { ABILITIES, type StatBlock } from '../../types/statblock'
import { followArmor, wornArmor, type WornArmor } from '../../types/armor'
import { attackShifts, settleBonuses, shiftAttacks, wornBonuses, type AttackShift } from '../../types/item-bonus'
import { getInventoryEntries } from './inventory'
import { getNpcBlock, setNpcBlock } from './monsters'

const parse = (raw: string | null | undefined): Record<string, unknown> => {
  try {
    const v = raw ? JSON.parse(raw) : {}
    return v && typeof v === 'object' ? v : {}
  }
  catch {
    return {}
  }
}

/** A champion's own details and stat sheet together; null for anyone else */
export function readSheet(db: Database.Database, entityId: number): (Sheet & { hasStats: boolean }) | null {
  const r = db.prepare(`
    SELECT e.metadata, s.values_json FROM entities e
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    LEFT JOIN entity_stats s ON s.entity_id = e.id WHERE e.id = ?
  `).get(entityId) as { metadata: string | null, values_json: string | null } | undefined
  return r ? { metadata: parse(r.metadata), values: parse(r.values_json), hasStats: r.values_json !== null } : null
}

/** After either half was saved: the numbers built on the level and the scores move along */
export function settleSheet(db: Database.Database, entityId: number, before: ReturnType<typeof readSheet>) {
  const after = readSheet(db, entityId)
  if (!before || !after) return
  const now = followSheet(before, after)
  if (JSON.stringify(now.metadata) !== JSON.stringify(after.metadata)) db.prepare('UPDATE entities SET metadata = ? WHERE id = ?').run(JSON.stringify(now.metadata), entityId)
  if (after.hasStats && JSON.stringify(now.values) !== JSON.stringify(after.values)) db.prepare('UPDATE entity_stats SET values_json = ?, updated_at = datetime(\'now\') WHERE entity_id = ?').run(JSON.stringify(now.values), entityId)
  matchCopies(db, entityId)
}

// --- One set of numbers -----------------------------------------------------------
// A champion's profile is the one place for max HP, AC, speed, initiative and passive
// Perception; their stat sheet is the one place for ability scores. The stat block,
// the sheet's own HP/AC/speed and the written Character Sheet only repeat them.

const PASSIVE = /(passive perception\s*)(\d+)/i
const firstNumber = (v: unknown): number | null => {
  const m = String(v ?? '').match(/[+-]?\d+/)
  return m ? Number(m[0]) : null
}
const plus = (n: number) => (n >= 0 ? `+${n}` : String(n))
/** "30 ft., swim 30 ft." with a new walking speed; the rest stays as written */
const withSpeed = (text: string, speed: number) => (/\d+/.test(text) ? text.replace(/\d+/, String(speed)) : `${speed} ft.`)
const scoreIn = (v: unknown): number | null => firstNumber(v && typeof v === 'object' ? (v as { value?: unknown }).value : v)
const maxIn = (v: unknown): number | null => firstNumber(v && typeof v === 'object' ? (v as { max?: unknown }).max : v)

function blockWithSheet(block: StatBlock, sheet: Sheet): StatBlock {
  const info = readCharacterInfo(sheet.metadata)
  const out = { ...block }
  if (info.hp) out.hp = info.hp
  if (info.ac) out.ac = info.ac
  const speed = firstNumber(info.speed)
  if (speed !== null && speed !== firstNumber(block.speed)) out.speed = withSpeed(block.speed ?? '', speed)
  if (info.passive_perception) {
    const seen = block.senses ?? ''
    out.senses = PASSIVE.test(seen) ? seen.replace(PASSIVE, `$1${info.passive_perception}`) : [seen, `passive Perception ${info.passive_perception}`].filter(Boolean).join(', ')
  }
  for (const a of ABILITIES) out[a] = scoreIn(sheet.values[a]) || block[a]
  const spell = castingNumbers(sheet.metadata, sheet.values)
  if (spell.length === 1 && block.traits) {
    out.traits = block.traits.map(f => (/^spellcasting$/i.test(f.name.trim())
      ? { ...f, text: f.text.replace(/(spell attack:? )[+-]\d+/gi, `$1${plus(spell[0]!.hit)}`).replace(/(save DC:? )\d+/gi, `$1${spell[0]!.dc}`) }
      : f))
  }
  return out
}

function valuesWithProfile({ metadata, values }: Sheet): Record<string, unknown> {
  const info = readCharacterInfo(metadata)
  const out = { ...values }
  if (info.hp && 'hp' in out && maxIn(out.hp) !== info.hp) {
    const hp = out.hp as { current?: unknown } | number
    const was = hp && typeof hp === 'object' ? firstNumber(hp.current) : null
    out.hp = hp && typeof hp === 'object' ? { ...hp, max: info.hp, current: was === null || was === maxIn(hp) ? info.hp : Math.min(was, info.hp) } : info.hp
  }
  const own = { ac: info.ac || null, speed: firstNumber(info.speed), initiative: firstNumber(info.initiative) }
  for (const [key, n] of Object.entries(own)) if (n !== null && key in out && firstNumber(out[key]) !== n) out[key] = n
  return out
}

/** Every copy of a champion's numbers says what their profile says */
export function matchCopies(db: Database.Database, entityId: number) {
  const sheet = readSheet(db, entityId)
  if (!sheet) return
  if (sheet.hasStats) {
    const values = valuesWithProfile(sheet)
    if (JSON.stringify(values) !== JSON.stringify(sheet.values)) db.prepare('UPDATE entity_stats SET values_json = ?, updated_at = datetime(\'now\') WHERE entity_id = ?').run(JSON.stringify(values), entityId)
    sheet.values = values
  }
  const block = getNpcBlock(db, entityId)
  if (block) {
    const now = blockWithSheet(block, sheet)
    if (JSON.stringify(now) !== JSON.stringify(block)) setNpcBlock(db, entityId, now)
  }
  const docs = db.prepare('SELECT id, content FROM entity_documents WHERE entity_id = ? AND LOWER(TRIM(title)) = \'character sheet\'').all(entityId) as Array<{ id: number, content: string | null }>
  for (const d of docs) {
    const text = liveSheetText(d.content ?? '', sheet)
    if (text !== (d.content ?? '')) db.prepare('UPDATE entity_documents SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(text, d.id)
  }
}

/** Something with a bonus put on or taken off: every number it touches moves, attacks included */
export function settleItems(db: Database.Database, entityId: number) {
  const sheet = readSheet(db, entityId)
  if (!sheet) return
  const now = settleBonuses(sheet, wornBonuses(getInventoryEntries(db, entityId)))
  if (!now) return
  const old = getNpcBlock(db, entityId)
  const worn = ((sheet.metadata.item_bonus as { attacks?: AttackShift[] } | undefined)?.attacks) ?? []
  const bare = shiftAttacks(old?.actions ?? [], worn, -1)
  // The first look only remembers, so attack lines stay as they were written
  const attacks = now.first ? [] : attackShifts(bare, now)
  const metadata: Record<string, unknown> = { ...now.metadata, item_bonus: { ...(now.metadata.item_bonus as object), ...(attacks.length ? { attacks } : {}) } }
  db.prepare('UPDATE entities SET metadata = ? WHERE id = ?').run(JSON.stringify(metadata), entityId)
  if (sheet.hasStats && JSON.stringify(now.values) !== JSON.stringify(sheet.values)) db.prepare('UPDATE entity_stats SET values_json = ?, updated_at = datetime(\'now\') WHERE entity_id = ?').run(JSON.stringify(now.values), entityId)
  matchCopies(db, entityId)
  if (old && (worn.length || attacks.length)) setNpcBlock(db, entityId, { ...getNpcBlock(db, entityId)!, actions: shiftAttacks(bare, attacks) })
  const [was, max] = [firstNumber(sheet.metadata.hp), firstNumber(metadata.hp)]
  if (was && max && was !== max) followMaxHp(db, entityId, was, max)
}

/** A new maximum: whoever was at full stays at full, nobody has more than it */
function followMaxHp(db: Database.Database, entityId: number, was: number, max: number) {
  const fit = 'CASE WHEN current_hp >= ? THEN ? ELSE MIN(current_hp, ?) END'
  db.prepare(`UPDATE party_status SET current_hp = ${fit} WHERE entity_id = ? AND current_hp IS NOT NULL`).run(was, max, max, entityId)
  // In a shape with its own bar the running fight shows that bar; theirs waits
  const own = db.prepare('SELECT id FROM player_forms WHERE player_id = ? AND is_on = 1 AND own_bar = 1').get(entityId) as { id: number } | undefined
  if (own) db.prepare('UPDATE player_forms SET kept_hp = CASE WHEN kept_hp >= ? THEN ? ELSE MIN(kept_hp, ?) END WHERE id = ? AND kept_hp IS NOT NULL').run(was, max, max, own.id)
  else {
    db.prepare(`UPDATE encounter_participants SET current_hp = ${fit}, max_hp = ? WHERE entity_id = ? AND max_hp = ?
      AND encounter_id IN (SELECT id FROM encounters WHERE status = 'active')`).run(was, max, max, max, entityId, was)
  }
}

/** Armor put on or taken off, a shield given away, a new Dexterity: AC moves by the difference */
export function settleArmor(db: Database.Database, entityId: number) {
  const sheet = readSheet(db, entityId)
  if (!sheet) return
  const was = (sheet.metadata.ac_armor ?? null) as WornArmor | null
  const now = wornArmor(sheet.metadata, sheet.values, getInventoryEntries(db, entityId))
  if (was && was.ac === now.ac && was.items === now.items) return
  const old = firstNumber(sheet.metadata.ac)
  const ac = followArmor(old, was, now)
  const metadata: Record<string, unknown> = { ...sheet.metadata, ac_armor: now }
  if (ac !== old) metadata.ac = ac
  db.prepare('UPDATE entities SET metadata = ? WHERE id = ?').run(JSON.stringify(metadata), entityId)
  if (ac !== old) matchCopies(db, entityId)
}

/** Everything worn, for everyone: item bonuses first, because a new Dexterity moves AC */
export function settleAllWorn(db: Database.Database) {
  const ids = db.prepare('SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = \'Player\' WHERE e.deleted_at IS NULL').all() as Array<{ id: number }>
  db.transaction(() => ids.forEach((p) => {
    settleItems(db, p.id)
    settleArmor(db, p.id)
  }))()
}

/** Once at start: whatever drifted apart before this existed */
export function matchAllCopies(db: Database.Database) {
  const ids = db.prepare('SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = \'Player\' WHERE e.deleted_at IS NULL').all() as Array<{ id: number }>
  db.transaction(() => ids.forEach(p => matchCopies(db, p.id)))()
}

/** Changed on a copy = changed on the profile. A copy that's new only fills what the profile is missing. */
function toProfile(db: Database.Database, entityId: number, was: Record<string, number | null> | null, now: Record<string, number | null>) {
  const sheet = readSheet(db, entityId)
  if (!sheet) return
  const metadata = { ...sheet.metadata }
  for (const [key, n] of Object.entries(now)) {
    if (n === null || (was ? was[key] === n : firstNumber(metadata[key]) !== null)) continue
    metadata[key] = key === 'speed' ? withSpeed(String(metadata.speed ?? '').trim() || '0 ft', n) : key === 'initiative' ? plus(n) : n
  }
  if (JSON.stringify(metadata) !== JSON.stringify(sheet.metadata)) db.prepare('UPDATE entities SET metadata = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(JSON.stringify(metadata), entityId)
}

const numbersOfBlock = (b: StatBlock) => ({ hp: b.hp || null, ac: b.ac || null, speed: firstNumber(b.speed), passive_perception: Number(b.senses?.match(PASSIVE)?.[2]) || null })
const numbersOfValues = (v: Record<string, unknown>) => ({ hp: maxIn(v.hp) || null, ac: firstNumber(v.ac) || null, speed: firstNumber(v.speed), initiative: firstNumber(v.initiative) })

/** Saves a stat block; for a champion, what was changed on it goes to their profile and sheet too */
export function saveBlock(db: Database.Database, entityId: number, block: StatBlock | null, sourceText?: string | null) {
  db.transaction(() => {
    const before = readSheet(db, entityId)
    const old = getNpcBlock(db, entityId)
    setNpcBlock(db, entityId, block, sourceText)
    if (!before || !block) return
    toProfile(db, entityId, old && numbersOfBlock(old), numbersOfBlock(block))
    if (before.hasStats && old) {
      const values = { ...before.values }
      for (const a of ABILITIES) {
        const n = block[a]
        if (!n || n === old[a]) continue
        const v = values[a]
        values[a] = v && typeof v === 'object' ? { ...v, value: n } : n
      }
      db.prepare('UPDATE entity_stats SET values_json = ? WHERE entity_id = ?').run(JSON.stringify(values), entityId)
    }
    settleSheet(db, entityId, before)
  })()
}

/** After the stat sheet was saved: HP, AC, speed and initiative changed there go to the profile */
export function settleStats(db: Database.Database, entityId: number, before: ReturnType<typeof readSheet>) {
  const after = readSheet(db, entityId)
  if (!before || !after) return
  db.transaction(() => {
    toProfile(db, entityId, before.hasStats ? numbersOfValues(before.values) : null, numbersOfValues(after.values))
    if (before.hasStats) settleSheet(db, entityId, before)
    else matchCopies(db, entityId)
  })()
}
