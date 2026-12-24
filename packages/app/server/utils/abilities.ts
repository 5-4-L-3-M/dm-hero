import type Database from 'better-sqlite3'
import { abilityKeys, parseSheet, ruleKey, type ChampionAbilities, type OfficialRule, type RuleDetail, type RuleIndexData, type RuleKind } from '../../types/abilities'

let cache: OfficialRule[] | null = null
/** The official rules (System Reference Document 5.2.1 and 5.1, CC BY 4.0), read once */
export async function officialRules(): Promise<OfficialRule[]> {
  if (!cache) {
    const raw = await useStorage('assets:server').getItem<OfficialRule[] | string>('srd-rules.json')
    cache = typeof raw === 'string' ? JSON.parse(raw) as OfficialRule[] : (raw ?? [])
  }
  return cache
}

/** What each champion can do, read from their documents every time so an edited sheet counts right away */
export function championAbilities(db: Database.Database, campaignId: number): ChampionAbilities[] {
  const rows = db.prepare(`
    SELECT e.id, e.name, d.content
    FROM entities e
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    LEFT JOIN entity_documents d ON d.entity_id = e.id AND (d.file_type IS NULL OR d.file_type = 'markdown')
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL AND e.archived_at IS NULL
    ORDER BY e.name, d.sort_order, d.id
  `).all(campaignId) as Array<{ id: number, name: string, content: string | null }>
  const out = new Map<number, ChampionAbilities>()
  for (const row of rows) {
    const champion = out.get(row.id) ?? { id: row.id, name: row.name, abilities: [] }
    out.set(row.id, champion)
    for (const a of parseSheet(row.content ?? '')) {
      // The same spell in two tables is one spell
      if (!champion.abilities.some(x => x.kind === a.kind && ruleKey(x.name) === ruleKey(a.name))) champion.abilities.push(a)
    }
  }
  return [...out.values()]
}

export function ruleIndex(db: Database.Database, campaignId: number, official: OfficialRule[]): RuleIndexData {
  const seen = new Set<string>()
  return {
    champions: championAbilities(db, campaignId),
    notes: (db.prepare('SELECT name FROM rule_notes WHERE campaign_id = ? ORDER BY name').all(campaignId) as Array<{ name: string }>).map(n => n.name),
    official: official.flatMap((r) => {
      const key = `${r.kind} ${r.name}`
      if (seen.has(key)) return []
      seen.add(key)
      return [[r.name, r.kind] as [string, RuleKind]]
    }),
  }
}

/** Everything known about a name: the DM's text, every sheet it's on, the official wording */
export function ruleDetail(db: Database.Database, campaignId: number, official: OfficialRule[], ask: { name: string, owner?: number, kind?: RuleKind }): RuleDetail {
  const key = ruleKey(ask.name)
  const sheets = championAbilities(db, campaignId)
    .flatMap(c => c.abilities.filter(a => abilityKeys(a).includes(key)).map(a => ({ id: c.id, champion: c.name, ...a })))
    .filter(a => !ask.kind || (ask.kind === 'spell') === (a.kind === 'spell'))
    .sort((a, b) => Number(b.id === ask.owner) - Number(a.id === ask.owner))

  // "Flurry of Blows / Patient Defense" on the sheet: the official text of each
  const keys = new Set([key, ...sheets.flatMap(abilityKeys)])
  let found = official.filter(r => keys.has(ruleKey(r.name)))
  const kind = ask.kind ?? (sheets[0]?.kind === 'spell' ? 'spell' : undefined)
  if (kind && found.some(r => r.kind === kind)) found = found.filter(r => r.kind === kind)
  // A feature on a sheet is never the spell or condition of the same name
  else if (sheets.length && !kind) found = found.filter(r => r.kind !== 'spell' && r.kind !== 'condition')
  // Several classes have it: the one on the sheet, if it says
  const groups = sheets.map(s => s.group.toLowerCase())
  const theirs = found.filter(r => r.from && groups.some(g => g.includes(r.from!.toLowerCase())))
  if (theirs.length) found = found.filter(r => theirs.includes(r) || !theirs.some(t => ruleKey(t.name) === ruleKey(r.name)))
  // The same words for five classes are one entry
  const merged: OfficialRule[] = []
  for (const r of found) {
    const same = merged.find(m => m.text === r.text)
    if (same) same.from = [same.from, r.from].filter(Boolean).join(', ')
    else merged.push({ ...r })
  }

  const note = db.prepare('SELECT text FROM rule_notes WHERE campaign_id = ? AND name_key = ?').get(campaignId, key) as { text: string } | undefined
  return {
    name: sheets.find(s => ruleKey(s.name) === key)?.name ?? merged.find(r => ruleKey(r.name) === key)?.name ?? ask.name,
    kind: merged[0]?.kind ?? sheets[0]?.kind ?? ask.kind ?? null,
    note: note?.text ?? '',
    sheets,
    official: merged,
  }
}

/** The DM's own wording for a name; empty takes it away again */
export function saveRuleNote(db: Database.Database, campaignId: number, name: string, text: string) {
  const key = ruleKey(name)
  if (!key) throw createError({ statusCode: 400, message: 'A name is required' })
  if (!text.trim()) db.prepare('DELETE FROM rule_notes WHERE campaign_id = ? AND name_key = ?').run(campaignId, key)
  else {
    db.prepare(`
      INSERT INTO rule_notes (campaign_id, name_key, name, text) VALUES (?, ?, ?, ?)
      ON CONFLICT(campaign_id, name_key) DO UPDATE SET name = excluded.name, text = excluded.text, updated_at = CURRENT_TIMESTAMP
    `).run(campaignId, key, name.trim(), text.trim())
  }
}
