<template>
  <!-- Clicks and menu picks fall through to the page: view, edit, archive, ... -->
  <SharedEntityListCard
    :entity="faction"
    kind="faction"
    words="factions"
    source-type="Faction"
    folder-type="faction"
    :icon="type?.icon"
    :icon-color="type?.color"
    :pills="pills"
    :text="faction.description"
    :counts="linked"
    :groups="counts?.groups"
  />
</template>

<script setup lang="ts">
import type { Faction } from '~~/types/faction'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { alignmentLook, factionTypeLook } from '~/utils/entityLooks'
import type { ListPill } from '~/components/shared/EntityListCard.vue'

const props = defineProps<{ faction: Faction }>()

const { t, te } = useI18n()
const { getCounts } = useFactionCounts()
const counts = computed(() => getCounts(props.faction.id) || props.faction._counts)
const linked = computed(() => {
  const c = counts.value
  return c ? { members: c.members, relations: c.relations, players: c.players, items: c.items, locations: c.locations, lore: c.lore, documents: c.documents, images: c.images } : undefined
})

const word = (key: string, raw: string) => (te(key) ? t(key) : raw)
const type = computed(() => (props.faction.metadata?.type ? factionTypeLook(props.faction.metadata.type) : null))
const pills = computed<ListPill[]>(() => {
  const m = props.faction.metadata
  const out: ListPill[] = []
  if (m?.type) out.push({ text: word(`factions.types.${m.type}`, m.type), ...factionTypeLook(m.type) })
  if (m?.alignment) out.push({ text: word(`factions.alignments.${m.alignment}`, m.alignment), ...alignmentLook(m.alignment) })
  if (props.faction.leader_name) out.push({ text: props.faction.leader_name, icon: 'mdi-crown', iconColor: ENTITY_COLORS.npc, label: t('factions.leader') })
  return out
})
</script>
