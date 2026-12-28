<template>
  <!-- Anything linked, the same everywhere: its picture, its name, and when it has a strength its own dots -->
  <span class="thing" :class="{ 'thing--secret': secret }" :style="{ '--c': tone(color ?? ENTITY_COLORS[kind ?? 'npc']) }">
    <SharedEntityLink :id="id" :type="kind" :name="name" class="thing__open">
      <img v-if="picture" :src="`/uploads/${picture}`" alt="" loading="lazy" /><i v-else><SharedEntityIcon :id="id" :type="kind" size="17" /></i>
      <span class="thing__name">{{ name }}</span>
      <SharedQuestMark v-if="kind === 'item'" :item-id="id" :size="18" />
      <GodsPips v-if="dots" :n="dots" :color="color ?? '#8a94a0'" :size="8" />
      <v-tooltip v-if="hint" activator="parent" location="top" max-width="260">{{ hint }}</v-tooltip>
    </SharedEntityLink>
    <button v-if="removable" type="button" class="bare thing__x" :aria-label="$t('things.unlink', { name })" @click.stop="$emit('remove')"><v-icon size="16">mdi-close</v-icon></button>
  </span>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import { ENTITY_COLORS } from '~/utils/entityColors'

const props = defineProps<{ id: number, /** 1 to 3: how strong the link is */ dots?: number, color?: string, /** Dashed: only you know */ secret?: boolean, hint?: string, removable?: boolean, /** When the entry isn't in the list yet */ fallback?: { name: string, type: string, image_url?: string | null } }>()
defineEmits<{ remove: [] }>()
const story = useStoryBoardStore()
const tone = useThemeTone()
const entry = computed(() => story.entityById(props.id) ?? props.fallback ?? null)
const kind = computed(() => toPreviewType(entry.value?.type))
const name = computed(() => entry.value?.name ?? '…')
const picture = computed(() => entry.value?.image_url ?? null)
</script>

<style scoped>
.thing {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  overflow: hidden;
  background: color-mix(in srgb, var(--c) 15%, transparent);
  border: 1.5px solid transparent;
  border-radius: 11px;
}
.thing:hover {
  background: color-mix(in srgb, var(--c) 27%, transparent);
}
.thing--secret {
  border: 1.5px dashed var(--c);
}
.thing__open {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 3px 11px 3px 3px;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
}
.thing__open:hover {
  color: inherit;
}
.thing__open img,
.thing__open i {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  object-fit: cover;
  object-position: 50% 15%;
  background: color-mix(in srgb, var(--c) 20%, transparent);
  border-radius: 8px;
}
.thing__name {
  min-width: 0;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.thing__x {
  display: grid;
  place-items: center;
  align-self: stretch;
  width: 28px;
  margin-left: -8px;
  cursor: pointer;
  opacity: 0.5;
}
.thing__x:hover {
  opacity: 1;
}
</style>
