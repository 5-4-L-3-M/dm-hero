<template>
  <section class="stage" :style="{ '--tint': tone(color) }">
    <header class="stage__head">
      <TonightBoxHead :block="block" :name="town ? $t('tonight.places.in', { place: town }) : undefined" @title="store.change(block.id, { collapsed: !block.collapsed })" @write="words?.write()" @remove="emit('remove', block)">
        <button v-if="places.length" type="button" class="bare stage__list" :aria-label="$t('tonight.inOrder')" @click="store.panel = { kind: 'scenes' }"><v-icon size="20">mdi-format-list-numbered</v-icon><v-tooltip activator="parent" location="top">{{ $t('tonight.inOrder') }}</v-tooltip></button>
      </TonightBoxHead>
    </header>
    <template v-if="!block.collapsed">
      <TonightBoxBody ref="words" :block="block" words-only />
      <div v-if="places.length" class="stage__places">
        <TonightPlaceCard v-for="p in places" :key="p.key" :place="p" :block-id="block.id" :next="isNext(p)" :open="isOpen(p.key)" @open="store.panel = isOpen(p.key) ? null : { kind: 'place', block: block.id, key: p.key }" />
      </div>
      <TonightScenes v-else :block="block" />
    </template>
  </section>
</template>

<script setup lang="ts">
import { boxLook } from '~/utils/tonight'
import type { TonightBlock, TonightPlace } from '~~/types/tonight'

/** A list of scenes as the places they happen in, with who's there */
const props = defineProps<{ block: TonightBlock }>()
const emit = defineEmits<{ remove: [block: TonightBlock] }>()
const store = useTonightStore()
const plan = useSessionPlan()
const words = ref<{ write: () => void } | null>(null)
const tone = useThemeTone()
const color = computed(() => props.block.color ?? boxLook(props.block).color)
const { places, town: all } = useTonightPlaces(() => props.block)
// "If they go" and the DM's own names say more than where it is
const town = computed(() => (props.block.config.role === 'order' ? all.value : null))
/** The place the next scene is set in, not every room in it */
const isNext = (p: TonightPlace) => p.scenes.some(b => b.id === plan.upNext.value?.id && b.location_id === p.placeId)
const isOpen = (key: string) => store.panel?.kind === 'place' && store.panel.block === props.block.id && store.panel.key === key
</script>

<style scoped>
.stage {
  margin-bottom: 12px;
}
.stage__places {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 14px;
}
.stage__list {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  opacity: 0.7;
  border-radius: 50%;
}
.stage__list:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
  opacity: 1;
}
</style>
