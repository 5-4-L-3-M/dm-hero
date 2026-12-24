<template>
  <article class="poster" :class="{ 'poster--small': small, 'poster--dim': dim, 'poster--lit': highlight }" :style="{ '--c': color.startsWith('#') ? tone(color) : colorCss(color) }" role="button" tabindex="0" :aria-label="title" @click="emit('open')" @keydown.enter.self="emit('open')">
    <img v-if="image" :src="`/uploads/${image}`" alt="" loading="lazy" draggable="false" class="poster__pic" :style="{ objectPosition: focus }" />
    <span v-else class="poster__pic poster__pic--none"><v-icon :size="small ? 44 : 72">{{ icon }}</v-icon></span>
    <span class="poster__pin" />
    <span v-if="star" class="poster__star"><v-icon size="18">mdi-star</v-icon></span>
    <span class="poster__status"><SharedStatusPill dot :model-value="status" :options="statuses" @update:model-value="emit('status', $event)" /></span>
    <div class="poster__foot">
      <strong>{{ title }}</strong>
      <span v-if="text && !small" class="poster__text">{{ text }}</span>
      <div v-if="faces.length || steps?.length || reward" class="poster__row">
        <span v-if="faces.length" class="poster__faces"><SharedFace v-for="f in faces.slice(0, 3)" :id="f.id" :key="f.id" :name="f.name" :type="f.type" :image="f.image_url" :size="small ? 28 : 36" bare /></span>
        <span v-if="steps?.length" class="poster__steps" :aria-label="$t('quests.objectivesDone', { done: steps.filter(Boolean).length, total: steps.length })"><i v-for="(on, i) in steps" :key="i" :class="{ on }" /></span>
        <span v-if="reward" class="poster__gold"><v-icon size="16">mdi-treasure-chest</v-icon><span>{{ reward }}</span></span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { colorCss, type LinkedEntity } from '~~/types/story'
import type { StatusOption } from '~/composables/useStatusLooks'

/** Something pinned to a board, as a picture: a quest, someone wanted, a job */
withDefaults(defineProps<{
  title: string
  color: string
  status: string
  statuses: StatusOption[]
  image?: string | null
  focus?: string
  icon?: string
  star?: boolean
  text?: string
  faces?: LinkedEntity[]
  /** One per thing to do, true = done */
  steps?: boolean[]
  reward?: string | null
  small?: boolean
  dim?: boolean
  highlight?: boolean
}>(), { image: null, focus: '50% 25%', icon: 'mdi-script-text', text: '', faces: () => [], steps: undefined, reward: null })
const emit = defineEmits<{ open: [], status: [status: string] }>()
const tone = useThemeTone()
</script>

<style scoped>
/* White on a dark fade over the picture, in light themes too */
.poster {
  position: relative;
  height: 330px;
  color: #fff;
  background: #16171f;
  border-radius: 14px;
  outline: 1px solid rgba(var(--v-theme-on-surface), 0.16);
  cursor: pointer;
  transition: outline-color 0.15s;
}
.poster:hover,
.poster:focus-visible {
  outline: 2px solid var(--c);
}
.poster--lit {
  outline: 3px solid var(--c);
}
.poster--small {
  height: 210px;
}
.poster--dim .poster__pic {
  filter: saturate(0.4) brightness(0.65);
}
.poster__pic {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 14px;
}
.poster__pic--none {
  display: grid;
  place-items: center;
  padding-bottom: 80px;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 22%, #16171f);
}
.poster__pin {
  position: absolute;
  top: -9px;
  left: calc(50% - 10px);
  z-index: 1;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.6), transparent 35%), var(--c);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.6);
}
.poster__star,
.poster__status {
  position: absolute;
  top: 10px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  background: rgba(14, 15, 24, 0.8);
  border-radius: 50%;
}
.poster__star {
  right: 10px;
  color: #f0c75a;
}
.poster__status {
  left: 10px;
  opacity: 0;
  transition: opacity 0.15s;
}
.poster:hover .poster__status,
.poster__status:focus-within,
.poster__status:has([aria-expanded='true']) {
  opacity: 1;
}
.poster__foot {
  position: absolute;
  inset: auto 0 0;
  padding: 80px 14px 13px;
  background: linear-gradient(transparent, rgba(12, 13, 20, 0.94) 55%);
  border-radius: 0 0 14px 14px;
}
.poster__foot strong {
  display: block;
  font-size: 18px;
  line-height: 1.25;
  text-shadow: 0 1px 6px #000;
}
.poster--small .poster__foot {
  padding: 60px 12px 11px;
}
.poster--small .poster__foot strong {
  font-size: 15px;
}
.poster__text {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.35;
  opacity: 0.85;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.poster__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;
  margin-top: 10px;
}
.poster__faces {
  display: flex;
}
.poster__faces > * {
  width: auto;
}
.poster__faces > * + * {
  margin-left: -10px;
}
.poster__steps {
  display: flex;
  flex: 1;
  gap: 4px;
  min-width: 60px;
}
.poster__steps i {
  flex: 1;
  max-width: 26px;
  height: 7px;
  background: rgba(255, 255, 255, 0.25);
  border-radius: 4px;
}
.poster__steps .on {
  background: var(--c);
}
.poster__gold {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  max-width: 100%;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.25;
  color: #f0c75a;
}
.poster__gold span {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
</style>
