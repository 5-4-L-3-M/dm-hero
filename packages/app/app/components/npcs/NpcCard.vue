<template>
  <!-- Clicks and menu picks fall through to the page: view, edit, archive, ... -->
  <SharedEntityListCard
    :entity="npc"
    kind="npc"
    words="npcs"
    source-type="NPC"
    folder-type="npc"
    :status="npc.metadata?.status"
    :facts="facts"
    :pills="pills"
    :line="line"
    :text="npc.description"
    :counts="linked"
    :tabs="{ relations: 'npcRelations', images: 'details' }"
    :groups="counts?.groups"
  />
</template>

<script setup lang="ts">
import { ageText } from '~~/types/age'
import { cardFromDescription } from '~~/types/cards'
import type { NPC } from '~~/types/npc'
import { toArray } from '~/utils/array'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { getNpcTypeIcon, npcStatusLook } from '~/utils/npc-icons'
import type { ListPill } from '~/components/shared/EntityListCard.vue'

const props = defineProps<{ npc: NPC }>()

const { t, te } = useI18n()
const { raceName, classNames } = useReferenceNames()
const { getCounts } = useNpcCounts()
const cards = useCardsStore()
const counts = computed(() => getCounts(props.npc.id) || props.npc._counts)
const linked = computed(() => {
  const c = counts.value
  return c ? { relations: c.relations, items: c.items, locations: c.locations, lore: c.lore, players: c.players, documents: c.documents, images: c.images } : undefined
})

const { look } = useCustomize()
const word = (key: string, raw: string) => (te(key) ? t(key) : raw)
const facts = computed(() => {
  const m = props.npc.metadata
  return [raceName(m?.race), classNames(m?.class).join(', '), ageText(m?.age, m?.age_human, t('npcs.humanWord'))].filter(Boolean)
})
const pills = computed<ListPill[]>(() => {
  const m = props.npc.metadata
  const out: ListPill[] = []
  // Alive is the green icon by the name; anything else is worth a word
  if (m?.status && m.status !== 'alive') out.push({ text: word(`npcs.statuses.${m.status}`, m.status), ...npcStatusLook(m.status) })
  for (const type of toArray(m?.type)) {
    const l = look('npcTypes', type)
    out.push({ text: l.label, icon: l.icon, color: l.color })
  }
  if (m?.location) out.push({ text: m.location, icon: 'mdi-map-marker', iconColor: ENTITY_COLORS.location })
  for (const f of counts.value?.factions ?? []) out.push({ text: f.name, icon: 'mdi-shield', iconColor: ENTITY_COLORS.faction, label: word(`factions.membershipTypes.${f.relationType}`, f.relationType) })
  return out
})
/** The first line of their people card says more at a glance than the start of the story */
const line = computed(() => {
  const lines = { ...cardFromDescription(props.npc.description, cards.slots).lines, ...cards.cards[props.npc.id] }
  const slot = cards.slots.find(s => lines[s.key]?.trim())
  return slot ? { label: slot.label, color: slot.color, text: lines[slot.key]! } : null
})
</script>
