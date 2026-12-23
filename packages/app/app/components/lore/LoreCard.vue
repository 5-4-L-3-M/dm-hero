<template>
  <!-- Clicks and menu picks fall through to the page: view, edit, archive, ... -->
  <SharedEntityListCard
    :entity="lore"
    kind="lore"
    words="lore"
    source-type="Lore"
    folder-type="lore"
    :icon="type?.icon"
    :icon-color="type?.color"
    :pills="pills"
    :text="lore.description"
    :counts="linked"
    :groups="counts?.groups"
  />
</template>

<script setup lang="ts">
import type { Lore } from '~~/types/lore'
import { loreTypeLook } from '~/utils/entityLooks'
import type { ListPill } from '~/components/shared/EntityListCard.vue'

const props = defineProps<{ lore: Lore }>()

const { t, te } = useI18n()
const { getCounts } = useLoreCounts()
const counts = computed(() => getCounts(props.lore.id) || props.lore._counts)
const linked = computed(() => {
  const c = counts.value
  return c ? { npcs: c.npcs, players: c.players, items: c.items, locations: c.locations, factions: c.factions, documents: c.documents, images: c.images } : undefined
})

const type = computed(() => (props.lore.metadata?.type ? loreTypeLook(props.lore.metadata.type) : null))
const pills = computed<ListPill[]>(() => {
  const m = props.lore.metadata
  const out: ListPill[] = []
  if (m?.type) out.push({ text: te(`lore.types.${m.type}`) ? t(`lore.types.${m.type}`) : m.type, ...loreTypeLook(m.type) })
  if (m?.date) out.push({ text: String(m.date), icon: 'mdi-calendar', label: t('lore.date') })
  return out
})
</script>
