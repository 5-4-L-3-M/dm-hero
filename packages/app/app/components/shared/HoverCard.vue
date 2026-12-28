<template>
  <v-menu v-if="hover.el" :key="hover.rule ? `${hover.rule.name}-${hover.rule.owner}` : `${hover.type}-${hover.id}`" v-model="hover.open" :activator="hover.el" :open-on-click="false" :scrim="false" persistent no-click-animation scroll-strategy="close" location="bottom start" offset="6" class="hover-card">
    <SharedRuleCard v-if="hover.rule" :rule="hover.rule" class="hcard hcard--rule" :style="{ '--kind': tone(ruleLook(hover.rule).color) }" />
    <div v-else-if="entity" class="hcard" :style="{ '--kind': tone(ENTITY_COLORS[hover.type!]) }">
      <img v-if="entity.image_url" :src="`/uploads/${entity.image_url}`" alt="" class="hcard__pic" />
      <div class="hcard__body">
        <div class="hcard__name"><SharedEntityIcon :type="hover.type" :status="typeof meta.status === 'string' ? meta.status : null" size="16" />{{ entity.name }}<SharedQuestMark v-if="hover.type === 'item'" :item-id="hover.id" :size="18" /></div>
        <div v-if="facts.line" class="hcard__line">{{ facts.line }}</div>
        <div v-if="god" class="hcard__god"><i :style="{ background: tone(god.color) }" />{{ $t('gods.championOf', { name: god.name }) }}</div>
        <div v-if="questItem?.quest_name" class="hcard__god"><i :style="{ background: tone(QUEST_ITEM_COLOR) }" />{{ $t('questItems.for', { quest: questItem.quest_name }) }}</div>
        <div v-if="short" class="hcard__short">{{ short }}</div>
        <SharedFacts :facts="facts.marks" still />
        <SharedFacts :facts="facts.facts" still class="hcard__quiet" />
      </div>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import { ENTITY_COLORS, QUEST_ITEM_COLOR } from '~/utils/entityColors'
import { cardText } from '~/utils/formattedText'
import { npcStatusLook } from '~/utils/npc-icons'
import { ruleLook } from '~/utils/rules'
import { tagline, type EntityPeek } from '~~/types/entity-peek'

/** Rest the pointer on a name: the key facts and one short line, whole. Clicking has the rest. */
const hover = useHoverCardStore()
const cards = useCardsStore()
const world = useWorldStore()
const campaign = useCampaignStore()
const tone = useThemeTone()
const { t, te } = useI18n()
const { nameOf } = useEntityNames()
const factsOf = useEntityFacts()

const cache = new Map<number, EntityPeek>()
const entity = ref<EntityPeek | null>(null)
watch(() => [hover.type, hover.id, hover.open] as const, async ([type, id, open]) => {
  if (!type || !id || !open) return
  if (type === 'npc') cards.load(campaign.activeCampaignIdNumber)
  if (type === 'player') world.load(campaign.activeCampaignIdNumber)
  entity.value = cache.get(id) ?? null
  const fresh = await $fetch<EntityPeek>(`/api/links/peek/${id}` as string).catch(() => null)
  if (fresh) cache.set(id, fresh)
  if (fresh && hover.id === id) entity.value = fresh
})

/** A champion's god, in the color of the ring around their face */
const god = computed(() => (hover.type === 'player' && hover.id ? world.godOf(world.pathOf(hover.id)?.god_id ?? null) : null))

const questItems = useQuestItemsStore()
const questItem = computed(() => (hover.type === 'item' ? questItems.of(hover.id) : null))

const meta = computed(() => entity.value?.metadata ?? {})
const facts = computed(() => {
  const e = entity.value
  if (!e || !hover.type) return { numbers: [], line: '', marks: [], facts: [] }
  const all = factsOf(hover.type, { ...e, leader: e.leader ? { name: e.leader } : null })
  const status = typeof meta.value.status === 'string' ? meta.value.status : ''
  // Alive is the green icon by the name; anything else is worth a word
  if (hover.type === 'npc' && status && status !== 'alive') all.marks.unshift({ key: 'status', text: te(`npcs.statuses.${status}`) ? t(`npcs.statuses.${status}`) : status, ...npcStatusLook(status) })
  // Fine print stays in the side panel
  return { ...all, facts: all.facts.filter(f => !['alignment', 'height', 'weight', 'background'].includes(f.key)) }
})
const short = computed(() => {
  const s = tagline(entity.value?.description, cards.slots, l => cardText(l, nameOf))
  // "Loveday Hosken" under the name Loveday Hosken says nothing
  return s.toLowerCase() === entity.value?.name.toLowerCase() ? '' : s
})
</script>

<style scoped>
.hcard__god {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
}
.hcard__god i {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}
.hcard {
  display: flex;
  width: 360px;
  max-width: 90vw;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.35;
  pointer-events: none;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border: 1px solid color-mix(in srgb, var(--kind) 55%, transparent);
  border-top: 4px solid var(--kind);
  border-radius: 6px 6px 12px 12px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
}
.hcard--rule {
  display: block;
  padding: 8px 12px 10px;
}
.hcard__pic {
  width: 92px;
  min-height: 92px;
  object-fit: cover;
  object-position: top;
}
.hcard__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 13px 11px;
}
.hcard__name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
}
.hcard__line {
  font-weight: 600;
}
.hcard__short {
  margin-bottom: 2px;
}
.hcard__body .qfacts {
  gap: 3px 12px;
  font-size: 13px;
}
.hcard__quiet {
  opacity: 0.8;
}
</style>
