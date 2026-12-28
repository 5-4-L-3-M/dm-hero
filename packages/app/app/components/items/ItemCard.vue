<template>
  <!-- Clicks and menu picks fall through to the page: view, edit, archive, ... -->
  <SharedEntityListCard
    :entity="item"
    kind="item"
    words="items"
    source-type="Item"
    folder-type="item"
    :icon="look.icon"
    :icon-color="look.color"
    :facts="facts"
    :pills="pills"
    :text="item.description"
    :counts="linked"
    :tabs="{ owners: 'npcs' }"
    :groups="counts?.groups"
  />
</template>

<script setup lang="ts">
import type { Item } from '~~/types/item'
import { ITEM_KIND_LOOKS, itemKind } from '~~/types/item-kinds'
import { rarityLook } from '~/utils/entityLooks'
import { QUEST_ITEM_COLOR } from '~/utils/entityColors'
import type { ListPill } from '~/components/shared/EntityListCard.vue'

const props = defineProps<{ item: Item }>()

const { t, te } = useI18n()
const { formatWeight } = useUnits()
const { getItemTypeIcon } = useEntityIcons()
const { getCounts } = useItemCounts()
const quests = useQuestItemsStore()
const counts = computed(() => getCounts(props.item.id) || props.item._counts)
const linked = computed(() => {
  const c = counts.value
  return c ? { owners: c.owners, players: c.players, locations: c.locations, factions: c.factions, lore: c.lore, documents: c.documents, images: c.images } : undefined
})

const word = (key: string, raw: string) => (te(key) ? t(key) : raw)
const look = computed(() => ITEM_KIND_LOOKS[itemKind(props.item.metadata?.type, props.item.name)])
const facts = computed(() => {
  const m = props.item.metadata
  return [m?.value ? String(m.value) : '', m?.weight ? formatWeight(Number(m.weight)) : ''].filter(Boolean)
})
const pills = computed<ListPill[]>(() => {
  const m = props.item.metadata
  const out: ListPill[] = []
  if (m?.type) out.push({ text: word(`items.types.${m.type}`, m.type), icon: getItemTypeIcon(m.type), color: look.value.color })
  if (m?.rarity) out.push({ text: word(`items.rarities.${m.rarity}`, m.rarity), ...rarityLook(m.rarity) })
  const quest = quests.of(props.item.id)
  if (quest) out.unshift({ text: quest.quest_name ?? t('questItems.one'), icon: 'mdi-exclamation-thick', color: QUEST_ITEM_COLOR })
  return out
})
</script>
