<template>
  <TonightStage v-if="block.kind === 'scenes' && !block.side" :block="block" @remove="emit('remove', block)" />
  <section v-else class="tbox" :class="{ 'tbox--wide': !block.side }" :style="{ '--tint': tone(color) }">
    <TonightBoxHead :block="block" @title="showAll" @write="write" @remove="emit('remove', block)" />
    <!-- Never longer than this: the rest is a click away, and the next box stays where it is -->
    <div v-if="!block.collapsed" class="tbox__body" :class="{ 'tbox__body--cut': cut }">
      <TonightBoxBody ref="inner" :block="block" />
    </div>
    <button v-if="!block.collapsed && cut" type="button" class="bare tbox__all" @click="showAll">{{ $t('tonight.showAll') }}<v-icon size="18">mdi-arrow-right</v-icon></button>
  </section>
</template>

<script setup lang="ts">
import { boxLook } from '~/utils/tonight'
import type { TonightBlock } from '~~/types/tonight'

/** One box of the Tonight page: rename, colour, fold, move or remove it, and write in it. */
const props = defineProps<{ block: TonightBlock }>()
const emit = defineEmits<{ remove: [block: TonightBlock] }>()
const store = useTonightStore()
const tone = useThemeTone()
const color = computed(() => props.block.color ?? boxLook(props.block).color)

const inner = ref<{ $el: HTMLElement, write: () => void } | null>(null)
const height = ref(0)
watch(() => inner.value?.$el, (el, _, clean) => {
  if (!el) return
  const watcher = new ResizeObserver(() => (height.value = el.offsetHeight))
  watcher.observe(el)
  clean(() => watcher.disconnect())
}, { flush: 'post' })
const cut = computed(() => props.block.side && height.value > 340)
const showAll = () => (store.panel = store.panel?.kind === 'box' && store.panel.block === props.block.id ? null : { kind: 'box', block: props.block.id })
async function write() {
  if (props.block.collapsed) await store.change(props.block.id, { collapsed: false })
  await nextTick()
  inner.value?.write()
}
</script>

<style scoped>
.tbox {
  padding: 4px 13px 6px;
  background: rgb(var(--v-theme-surface));
  border-top: 3px solid var(--tint);
  border-radius: 4px 4px 12px 12px;
}
.tbox--wide {
  padding: 0;
  background: none;
  border: 0;
}
.tbox__body {
  padding-bottom: 8px;
}
.tbox__body--cut {
  max-height: 340px;
  overflow: hidden;
  mask-image: linear-gradient(#000 82%, transparent);
}
.tbox__all {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 4px 0 6px;
  font-size: 14px;
  font-weight: 600;
  color: color-mix(in srgb, var(--tint) 72%, rgb(var(--v-theme-on-surface)));
}
</style>
