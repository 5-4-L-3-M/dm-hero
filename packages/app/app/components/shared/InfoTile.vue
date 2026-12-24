<template>
  <v-menu
    :model-value="hovered || pinned"
    open-on-hover
    :open-on-click="false"
    :open-delay="150"
    :close-delay="120"
    persistent
    no-click-animation
    :close-on-content-click="false"
    location="bottom"
    offset="6"
    @update:model-value="hovered = $event"
  >
    <template #activator="{ props: menu }">
      <button v-bind="menu" ref="button" type="button" class="bare tile" :style="{ '--ab': color }" @click="pinned = !pinned">
        <slot name="tile" />
      </button>
    </template>
    <div ref="sheet" class="tsheet" :style="{ '--ab': color }"><slot /></div>
  </v-menu>
</template>

<script setup lang="ts">
/** A tile that tells more when you point at it; a click keeps that open until you click somewhere else */
defineProps<{ color: string }>()
const hovered = ref(false)
const pinned = ref(false)
const button = ref<HTMLElement | null>(null)
const sheet = ref<HTMLElement | null>(null)
function away(e: MouseEvent) {
  const at = e.target as Node
  if (!button.value?.contains(at) && !sheet.value?.contains(at)) pinned.value = false
}
watch(pinned, on => document[on ? 'addEventListener' : 'removeEventListener']('click', away as EventListener))
onBeforeUnmount(() => document.removeEventListener('click', away))
</script>
