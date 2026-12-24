<template>
  <!-- What's in the scene, top one first. Click a row = show or hide it. -->
  <div class="sources">
    <div v-for="i in stream.items" :key="i.id" class="source" :class="{ 'source--off': !i.on }">
      <button type="button" class="bare source__main" :aria-pressed="i.on" @click="run(stream.toggleItem(i))">
        <v-icon size="18" class="source__eye">{{ i.on ? 'mdi-eye' : 'mdi-eye-off-outline' }}</v-icon>
        <v-icon size="18">{{ sourceIcon(i.kind) }}</v-icon>
        <span class="source__name">{{ i.name }}</span>
      </button>
      <button type="button" class="bare source__when" :class="{ 'source__when--on': stream.whenOf(i.name) }" :style="{ '--c': tone(look(i.name).color) }" @click="stream.setWhen(i.name, nextWhen(stream.whenOf(i.name)))">
        <v-icon size="16">{{ look(i.name).icon }}</v-icon>
        <span v-if="stream.whenOf(i.name)">{{ $t(`stream.when.${stream.whenOf(i.name)}`) }}</span>
        <v-tooltip activator="parent" location="top">{{ $t(`stream.when.${stream.whenOf(i.name) ?? 'hand'}Hint`) }}</v-tooltip>
      </button>
    </div>
    <p v-if="!stream.items.length" class="text-medium-emphasis pa-2">{{ $t('stream.emptyScene') }}</p>
  </div>
</template>

<script setup lang="ts">
import { nextWhen, sourceIcon } from '~/utils/streamRules'

const stream = useStreamStore()
const tone = useThemeTone()
const run = useStreamAction()
const LOOKS = {
  fight: { icon: 'mdi-sword-cross', color: '#d9534f' },
  calm: { icon: 'mdi-campfire', color: '#e9a23b' },
  hand: { icon: 'mdi-hand-back-right-outline', color: '#8a94a6' },
}
const look = (name: string) => LOOKS[stream.whenOf(name) ?? 'hand']
</script>

<style scoped>
.sources {
  display: grid;
  gap: 4px;
}
.source {
  display: flex;
  align-items: center;
  background: rgba(var(--v-theme-primary), 0.1);
  border-radius: 10px;
}
.source--off {
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.source--off .source__main {
  opacity: 0.55;
}
.source__main {
  display: flex;
  flex: 1;
  gap: 10px;
  align-items: center;
  min-width: 0;
  padding: 8px 10px;
  text-align: left;
}
.source__eye {
  color: rgb(var(--v-theme-primary));
}
.source__name {
  overflow-wrap: anywhere;
}
.source__when {
  display: flex;
  flex: none;
  gap: 5px;
  align-items: center;
  padding: 4px 9px;
  margin-right: 6px;
  font-size: 12.5px;
  font-weight: 600;
  border-radius: 14px;
  opacity: 0.45;
}
.source__when:hover {
  opacity: 1;
}
.source__when--on {
  color: color-mix(in srgb, var(--c) 72%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--c) 20%, transparent);
  opacity: 1;
}
</style>
