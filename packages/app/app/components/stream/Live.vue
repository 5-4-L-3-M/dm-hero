<template>
  <!-- What everyone sees right now -->
  <div class="live" :style="{ aspectRatio: String(stream.ratio) }">
    <img v-if="picture" :src="picture" :alt="stream.current" />
    <v-icon v-else size="56" class="live__none">mdi-monitor</v-icon>
    <span class="live__pills">
      <span v-for="o in active" :key="o" class="live__pill" :class="`live__pill--${o}`"><v-icon size="14">{{ ICONS[o] }}</v-icon>{{ $t(`stream.on.${o}`) }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import type { StreamOutput } from '~/stores/stream'

const stream = useStreamStore()
const ICONS: Record<StreamOutput, string> = { stream: 'mdi-broadcast', record: 'mdi-record', camera: 'mdi-television' }
const active = computed(() => (Object.keys(ICONS) as StreamOutput[]).filter(o => stream.outputs[o]))
const picture = ref('')
useWhileSeen(async () => {
  if (stream.current) picture.value = await stream.picture(stream.current, 960)
}, 700)
</script>

<style scoped>
.live {
  position: relative;
  display: grid;
  overflow: hidden;
  background: #000;
  border-radius: 16px;
  place-items: center;
}
.live img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.live__none {
  color: #666;
}
.live__pills {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  gap: 6px;
}
.live__pill {
  display: flex;
  gap: 5px;
  align-items: center;
  padding: 3px 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: #fff;
  background: rgb(0 0 0 / 65%);
  border-radius: 12px;
}
.live__pill--stream {
  background: #c62f3b;
}
</style>
