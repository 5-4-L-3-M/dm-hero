<template>
  <v-menu v-if="hover.el" :key="`${hover.type}-${hover.id}`" v-model="hover.open" :activator="hover.el" :open-on-click="false" :scrim="false" persistent no-click-animation scroll-strategy="close" location="bottom start" offset="6" class="hover-card">
    <div v-if="entity" class="hcard" :style="{ '--kind': tone(ENTITY_COLORS[hover.type!]) }">
      <img v-if="entity.image_url" :src="`/uploads/${entity.image_url}`" alt="" class="hcard__pic" />
      <div class="hcard__body">
        <div class="hcard__name"><SharedEntityIcon :type="hover.type" :status="typeof meta.status === 'string' ? meta.status : null" size="16" />{{ entity.name }}</div>
        <div v-if="facts" class="hcard__facts">{{ facts }}</div>
        <div v-for="l in lines" :key="l.label" class="hcard__line"><strong :style="{ color: tone(l.color) }">{{ l.label }}</strong> {{ l.text }}</div>
        <div v-if="!lines.length && blurb" class="hcard__line">{{ blurb }}</div>
      </div>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { cardText } from '~/utils/formattedText'
import { cardFromDescription } from '~~/types/cards'

/** Rest the pointer on a name: who or what it is, without leaving the page */
interface Entry { name: string, image_url?: string | null, description?: string | null, location_name?: string | null, metadata?: Record<string, unknown> | string | null }
const hover = useHoverCardStore()
const cards = useCardsStore()
const campaign = useCampaignStore()
const tone = useThemeTone()
const { t, te } = useI18n()
const { nameOf } = useEntityNames()
const { raceName, classNames } = useReferenceNames()

const cache = new Map<string, Entry>()
const entity = ref<Entry | null>(null)
watch(() => [hover.type, hover.id, hover.open] as const, async ([type, id, open]) => {
  if (!type || !id || !open) return
  const key = `${type}-${id}`
  if (type === 'npc') cards.load(campaign.activeCampaignIdNumber)
  entity.value = cache.get(key) ?? null
  const fresh = await $fetch<Entry>(`${ENTITY_PREVIEW_CONFIG[type].endpoint}/${id}` as string).catch(() => null)
  if (fresh) cache.set(key, fresh)
  if (fresh && hover.type === type && hover.id === id) entity.value = fresh
})

const meta = computed(() => {
  const m = entity.value?.metadata
  return (typeof m === 'string' ? JSON.parse(m || '{}') : m ?? {}) as Record<string, unknown>
})
const facts = computed(() => {
  const m = meta.value
  const kind = typeof m.type === 'string' ? m.type : ''
  const kindKey = `${hover.type === 'location' ? 'locations' : 'items'}.types.${kind}`
  return [raceName(m.race), classNames(m.class).join(', '), kind && (te(kindKey) ? t(kindKey) : kind), entity.value?.location_name].filter(Boolean).join(' · ')
})
const lines = computed(() => {
  if (hover.type !== 'npc' || !hover.id) return []
  const own = cards.cards[hover.id] ?? {}
  return cards.slots.filter(s => own[s.key]).slice(0, 3).map(s => ({ label: s.label, color: s.color, text: cardText(own[s.key], nameOf).slice(0, 110) }))
})
const blurb = computed(() => {
  const s = cardText(cardFromDescription(entity.value?.description, cards.slots).rest, nameOf)
  return s.length > 150 ? `${s.slice(0, 150).replace(/\s\S*$/, '')}…` : s
})
</script>

<style scoped>
.hcard {
  display: flex;
  width: 330px;
  max-width: 90vw;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.35;
  pointer-events: none;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border: 1px solid color-mix(in srgb, var(--kind) 55%, transparent);
  border-left: 4px solid var(--kind);
  border-radius: 8px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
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
  padding: 8px 12px 10px;
}
.hcard__name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
}
.hcard__facts {
  margin-bottom: 4px;
  opacity: 0.7;
}
.hcard__line {
  margin-top: 2px;
}
</style>
