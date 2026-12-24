<template>
  <!-- Every scene as a small picture of itself. Click = it's on. -->
  <div class="scenes">
    <div v-for="s in stream.scenes" :key="s" class="scene" :class="{ 'scene--on': s === stream.current }">
      <button type="button" class="bare scene__pic" :style="{ aspectRatio: String(stream.ratio) }" :aria-pressed="s === stream.current" @click="run(stream.show(s))">
        <img v-if="pictures[s]" :src="pictures[s]" alt="" />
        <v-icon v-else size="30" class="scene__none">mdi-image-outline</v-icon>
        <span class="scene__name text-truncate">{{ s }}</span>
      </button>
      <span class="scene__when">
        <button v-for="w in WHENS" :key="w.key" type="button" class="bare when" :class="{ 'when--on': stream.prefs[w.key] === s }" :style="{ '--c': tone(w.color) }" :aria-pressed="stream.prefs[w.key] === s" :aria-label="$t(`stream.${w.key}`)" @click="stream.save({ [w.key]: stream.prefs[w.key] === s ? null : s })">
          <v-icon size="16">{{ w.icon }}</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t(`stream.${w.key}`) }}</v-tooltip>
        </button>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
const stream = useStreamStore()
const tone = useThemeTone()
const run = useStreamAction()
const WHENS = [
  { key: 'fightScene', icon: 'mdi-sword-cross', color: '#d9534f' },
  { key: 'calmScene', icon: 'mdi-campfire', color: '#e9a23b' },
] as const

const pictures = ref<Record<string, string>>({})
async function look() {
  for (const s of stream.scenes) {
    const picture = await stream.picture(s, 320).catch(() => '')
    if (picture) pictures.value = { ...pictures.value, [s]: picture }
  }
}
useWhileSeen(look, 8000)
</script>

<style scoped>
.scenes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 10px;
}
.scene {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.14);
}
.scene--on {
  box-shadow: 0 0 0 3px rgb(var(--v-theme-primary));
}
.scene__pic {
  position: relative;
  display: grid;
  width: 100%;
  place-items: center;
  background: rgb(var(--v-theme-surface-variant));
}
.scene__pic img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.scene__none {
  opacity: 0.4;
}
.scene__name {
  position: absolute;
  inset: auto 0 0;
  padding: 16px 10px 6px;
  font-size: 13.5px;
  font-weight: 600;
  color: #fff;
  text-align: left;
  background: linear-gradient(transparent, rgb(0 0 0 / 78%));
}
.scene__when {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  gap: 4px;
}
.when {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  color: #fff;
  background: rgb(0 0 0 / 55%);
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.15s;
}
.scene:hover .when,
.when:focus-visible,
.when--on {
  opacity: 1;
}
.when--on {
  color: #111;
  background: var(--c);
}
@media (hover: none) {
  .when {
    opacity: 1;
  }
}
</style>
