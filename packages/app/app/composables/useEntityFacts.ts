import { ageText } from '~~/types/age'
import { ITEM_KIND_LOOKS, itemKind } from '~~/types/item-kinds'
import { readLoyalty } from '~~/types/npc'
import { classLine, readCharacterInfo, totalLevel } from '~~/types/player'
import { proficiencyOf } from '~~/types/sheet'
import { RANK_LABELS, SHIP_ROLE_ICONS, readShipRank, readShipRole } from '~~/types/ship'
import { QUEST_STATUS_ICONS, QUEST_STATUS_TONES, readQuestMetadata } from '~~/types/story'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { alignmentLook, factionTypeLook, loreTypeLook, rarityLook } from '~/utils/entityLooks'
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'

export interface EntityFact { key: string, text: string, icon?: string, /** Given only to what should stand out */ color?: string, iconColor?: string, label?: string, small?: string, link?: { id: number, type: string } }
export interface EntityFacts {
  /** Numbers used in play, big */
  numbers: EntityFact[]
  /** Who or what it is, as plain words */
  line: string
  /** The few things that deserve a color */
  marks: EntityFact[]
  /** The rest, quiet */
  facts: EntityFact[]
}
export interface FactSource {
  name?: string
  metadata?: Record<string, unknown> | null
  place?: { id: number, name: string, inside?: string | null } | null
  factions?: { id: number, name: string, relation?: string }[]
  leader?: { id?: number | null, name: string } | null
  owners?: { id: number, name: string }[]
  givers?: { id: number, name: string, type?: string }[]
}

export const LOYALTY_TONES: Partial<Record<string, string>> = { loyalist: '#d9534f', complacent: '#d19a2a', neutral: '#4f8fe0', suspicious: '#9575cd', dissident: '#3fa777' }

/** "Elf (Wood)" reads as "Wood Elf" */
export const plainRace = (race: string) => race.replace(/^(.+?)\s*\((\p{Lu}[\p{Ll}-]+)\)$/u, '$2 $1')

/**
 * What to say about an entry and how loud: a few big numbers, one plain line,
 * a couple of colored marks, and the rest in small quiet words. Side panel and
 * preview card both read it, so they never tell different stories.
 */
export function useEntityFacts() {
  const { t, te } = useI18n()
  const { raceName, classNames } = useReferenceNames()
  const { look } = useCustomize()
  const { relationLabel } = useRelationLabel()
  const { getItemTypeIcon, getLocationTypeIcon, getLocationTypeColor } = useEntityIcons()
  const { formatWeight } = useUnits()
  const word = (key: string, raw: string) => (te(key) ? t(key) : raw)

  return function factsOf(type: EntityPreviewType, src: FactSource): EntityFacts {
    const m = src.metadata ?? {}
    const text = (key: string) => {
      const v = m[key]
      return v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim()
    }
    const kind = text('type')
    const numbers: EntityFact[] = []
    const marks: EntityFact[] = []
    const facts: EntityFact[] = []
    let line: string[] = []
    const place = () => {
      if (src.place) facts.push({ key: 'place', text: src.place.name, small: src.place.inside ?? undefined, icon: 'mdi-map-marker', iconColor: ENTITY_COLORS.location, link: { id: src.place.id, type: 'Location' } })
    }
    const role = readShipRole(m.ship_role)
    if (role) marks.push({ key: 'ship', text: `${t(`naval.roles.${role}`)} ${RANK_LABELS[readShipRank(m.ship_role_rank) - 1]}`, icon: SHIP_ROLE_ICONS[role], color: '#4f8fe0' })

    if (type === 'npc') {
      line = [plainRace(raceName(m.race)), classNames(m.class).join(', '), text('gender') && word(`npcs.genders.${text('gender')}`, text('gender'))]
      const loyalty = readLoyalty(m.loyalty)
      if (loyalty) marks.push({ key: 'loyalty', text: t(`npcs.loyalty.${loyalty}`), icon: 'mdi-scale-balance', color: LOYALTY_TONES[loyalty] ?? '#8a8f98' })
      const types = (Array.isArray(m.type) ? m.type : [m.type]).filter((x): x is string => typeof x === 'string' && !!x)
      for (const k of types) {
        const l = look('npcTypes', k)
        marks.push({ key: `type-${k}`, text: l.label, icon: l.icon, color: l.color })
      }
      const age = text('age')
      if (age || text('age_human')) facts.push({ key: 'age', text: age || ageText(null, text('age_human'), t('npcs.humanWord')), small: age && text('age_human') ? `${t('npcs.humanWord')} ${text('age_human')}` : undefined, icon: 'mdi-cake-variant', label: t('npcs.age') })
      place()
      for (const f of src.factions ?? []) facts.push({ key: `faction-${f.id}`, text: f.name, small: f.relation ? relationLabel(f.relation) : undefined, icon: 'mdi-shield', iconColor: ENTITY_COLORS.faction, link: { id: f.id, type: 'Faction' } })
    }

    if (type === 'player') {
      const i = readCharacterInfo(m)
      const level = totalLevel(i)
      const prof = proficiencyOf(m)
      numbers.push(...[
        { key: 'ac', icon: 'mdi-shield', color: '#4f8fe0', label: t('players.character.acShort'), text: String(i.ac ?? '') },
        { key: 'speed', icon: 'mdi-hexagon', color: '#3fa777', label: t('players.character.speedShort'), text: String(i.speed ?? '') },
        { key: 'initiative', icon: 'mdi-octagram', color: '#d19a2a', label: t('players.character.initiativeShort'), text: String(i.initiative ?? '') },
        { key: 'prof', icon: 'mdi-circle', color: '#b07cd8', label: t('players.character.proficiencyShort'), text: prof ? `+${prof}` : '' },
      ].filter(n => n.text))
      line = [plainRace(i.race ?? ''), classLine(i), level && i.classes.length > 1 ? t('players.character.levelShort', { level }) : '', i.classes.map(c => c.subclass).filter(Boolean).join(' / ')]
      if (i.patron) marks.push({ key: 'patron', text: i.patron, icon: 'mdi-star-four-points', color: '#d19a2a', label: t('players.character.patron') })
      if (i.phobia) marks.push({ key: 'phobia', text: i.phobia, icon: 'mdi-alert-octagon', color: '#d9534f', label: t('players.character.phobia') })
      place()
      facts.push(...[
        { key: 'homeland', icon: 'mdi-home-map-marker', label: t('players.character.homeland'), text: i.homeland },
        { key: 'background', icon: 'mdi-book-account', label: t('players.character.background'), text: i.background },
        { key: 'age', icon: 'mdi-cake-variant', label: t('players.character.age'), text: ageText(i.age, i.age_human, t('npcs.humanWord')) },
        { key: 'alignment', icon: 'mdi-compass-outline', label: t('players.character.alignment'), text: i.alignment },
        { key: 'height', icon: 'mdi-human-male-height', label: t('players.character.height'), text: i.height },
        { key: 'weight', icon: 'mdi-weight', label: t('players.character.weight'), text: i.weight },
        { key: 'player', icon: 'mdi-account-star', label: t('players.playerName'), text: text('player_name') },
      ].map(f => ({ ...f, text: String(f.text ?? '').trim() })).filter(f => f.text))
    }

    if (type === 'location') {
      if (kind) marks.push({ key: 'type', text: word(`locations.types.${kind}`, kind), icon: getLocationTypeIcon(kind), color: getLocationTypeColor(kind) })
      if (src.place) facts.push({ key: 'place', text: src.place.name, small: src.place.inside ?? undefined, icon: 'mdi-map-marker', iconColor: ENTITY_COLORS.location, link: { id: src.place.id, type: 'Location' } })
      if (text('region') && text('region') !== src.place?.name) facts.push({ key: 'region', text: text('region'), icon: 'mdi-map', label: t('locations.region') })
      for (const f of (src.factions ?? []).slice(0, 3)) facts.push({ key: `faction-${f.id}`, text: f.name, icon: 'mdi-shield', iconColor: ENTITY_COLORS.faction, link: { id: f.id, type: 'Faction' } })
    }

    if (type === 'item') {
      const rarity = text('rarity')
      if (rarity) marks.push({ key: 'rarity', text: word(`items.rarities.${rarity}`, rarity), ...rarityLook(rarity) })
      if (['true', '1'].includes(text('attunement'))) marks.push({ key: 'attunement', text: t('items.requiresAttunement'), icon: 'mdi-auto-fix', color: '#9575cd' })
      if (kind) facts.push({ key: 'type', text: word(`items.types.${kind}`, kind), icon: getItemTypeIcon(kind), iconColor: ITEM_KIND_LOOKS[itemKind(kind, src.name ?? '')].color })
      if (text('value')) facts.push({ key: 'value', text: text('value'), icon: 'mdi-circle-multiple', iconColor: '#d19a2a' })
      if (Number(text('weight'))) facts.push({ key: 'weight', text: formatWeight(Number(text('weight'))), icon: 'mdi-weight' })
      for (const o of (src.owners ?? []).slice(0, 3)) facts.push({ key: `owner-${o.id}`, text: o.name, icon: 'mdi-account', iconColor: ENTITY_COLORS.npc })
      place()
    }

    if (type === 'faction') {
      const alignment = text('alignment')
      if (kind) marks.push({ key: 'type', text: word(`factions.types.${kind}`, kind), ...factionTypeLook(kind) })
      if (alignment) facts.push({ key: 'alignment', text: word(`factions.alignments.${alignment}`, alignment), icon: alignmentLook(alignment).icon, iconColor: alignmentLook(alignment).color })
      if (src.leader?.name) facts.push({ key: 'leader', text: src.leader.name, icon: 'mdi-crown', iconColor: ENTITY_COLORS.npc, label: t('factions.leader'), link: src.leader.id ? { id: src.leader.id, type: 'NPC' } : undefined })
      place()
    }

    if (type === 'lore') {
      if (kind) marks.push({ key: 'type', text: word(`lore.types.${kind}`, kind), ...loreTypeLook(kind) })
      if (text('date')) facts.push({ key: 'date', text: text('date'), icon: 'mdi-calendar', label: t('lore.date') })
    }

    if (type === 'quest') {
      const q = readQuestMetadata(m)
      marks.push({ key: 'status', text: t(`quests.statuses.${q.status}`), icon: QUEST_STATUS_ICONS[q.status], color: QUEST_STATUS_TONES[q.status] })
      if (q.reward) marks.push({ key: 'reward', text: q.reward, icon: 'mdi-treasure-chest', color: '#d19a2a', label: t('quests.reward') })
      for (const g of src.givers ?? []) facts.push({ key: `giver-${g.id}`, text: g.name, icon: 'mdi-account-voice', iconColor: ENTITY_COLORS.npc, label: t('quests.giver'), link: { id: g.id, type: g.type ?? 'NPC' } })
      place()
      if (q.objectives.length) facts.push({ key: 'steps', text: t('quests.objectivesDone', { done: q.objectives.filter(o => o.done).length, total: q.objectives.length }), icon: 'mdi-format-list-checks' })
    }
    return { numbers, line: line.filter(Boolean).join(' · '), marks, facts }
  }
}
