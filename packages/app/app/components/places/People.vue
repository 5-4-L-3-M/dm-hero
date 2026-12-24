<template>
  <!-- Everyone at this place in one row: who is here, then who only belongs to it -->
  <div v-if="all.length" ref="box" class="people">
    <template v-for="(p, i) in shown" :key="p.id">
      <span v-if="i === people.here.length && i > 0" class="people__line" />
      <button type="button" class="bare person" :class="{ 'person--away': i >= people.here.length, 'person--dead': p.status === 'dead' }" :aria-label="[p.name, ...p.roles].join(', ')" @click="tabs.open('npc', p.id, p.name)" @pointerenter="hover.over('npc', p.id, $event.currentTarget as HTMLElement)" @pointerleave="hover.out()">
        <span class="person__pic"><img v-if="p.image" :src="`/uploads/${p.image}`" alt="" loading="lazy" /><v-icon v-else size="22">mdi-account</v-icon></span>
        <span v-if="p.roles.length" class="person__role">{{ p.roles.join(', ') }}</span>
      </button>
    </template>
    <button v-if="all.length > fits" type="button" class="bare person person__more" :aria-expanded="open" :aria-label="$t(open ? 'places.fewerPeople' : 'places.morePeople', { n: all.length - fits + 1 })" @click="open = !open">
      <span class="person__pic"><v-icon v-if="open" size="22">mdi-chevron-up</v-icon><b v-else>+{{ all.length - fits + 1 }}</b></span>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { PeopleAt } from '~~/types/entity-peek'

/** Little faces of everyone at a place, with their position from the roster under them */
const props = defineProps<{ id: number }>()
const tabs = useEntityTabsStore()
const hover = useHoverCardStore()
const { version } = useLiveRefresh()
const people = ref<PeopleAt>({ here: [], tied: [] })
const all = computed(() => [...people.value.here, ...people.value.tied])
const open = ref(false)
watch(() => props.id, () => {
  open.value = false
  people.value = { here: [], tied: [] }
})
watch([() => props.id, version], async ([id]) => {
  const found = await $fetch<PeopleAt>(`/api/links/people/${id}` as string).catch(() => null)
  if (found && id === props.id) people.value = found
}, { immediate: true })

const TILE = 70
const box = ref<HTMLElement | null>(null)
const width = ref(0)
const sizes = import.meta.client ? new ResizeObserver(([e]) => (width.value = e!.contentRect.width)) : null
watch(box, (el) => {
  sizes?.disconnect()
  if (el) sizes?.observe(el)
})
onBeforeUnmount(() => sizes?.disconnect())
// One tile's room goes to the divider and rounding
const fits = computed(() => Math.max(3, Math.floor((width.value - 12) / TILE)))
const shown = computed(() => (open.value || all.value.length <= fits.value ? all.value : all.value.slice(0, fits.value - 1)))
</script>

<style scoped>
.people {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 4px;
  margin-bottom: 12px;
}
.people__line {
  width: 1px;
  height: 44px;
  background: rgba(var(--v-theme-on-surface), 0.25);
}
.person {
  display: grid;
  width: 66px;
  align-content: start;
  justify-items: center;
  gap: 4px;
  cursor: pointer;
}
.person__pic {
  display: grid;
  width: 44px;
  height: 44px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.1);
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgb(var(--v-theme-success));
  place-items: center;
  transition: transform 0.15s;
}
.person__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.person:hover .person__pic {
  transform: scale(1.08);
}
.person:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  border-radius: 8px;
}
.person--away .person__pic {
  width: 36px;
  height: 36px;
  margin: 4px;
  opacity: 0.6;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.3);
}
.person--away:hover .person__pic {
  opacity: 1;
}
.person--dead .person__pic img {
  filter: grayscale(1);
}
.person__more .person__pic {
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.3);
}
.person__role {
  max-width: 100%;
  font-size: 12px;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
}
</style>
