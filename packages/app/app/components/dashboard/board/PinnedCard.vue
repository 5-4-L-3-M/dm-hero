<template>
  <div class="d-flex flex-column h-100">
    <FaceGrid v-if="faces.length" :faces="faces" @open="open" />
    <div v-else class="text-body-medium text-medium-emphasis">{{ $t('dashboard.pinboard.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
import FaceGrid, { type Face } from './FaceGrid.vue'
import { toPreviewType } from '~/stores/entityTabs'

/** What's pinned, as pictures, in the order it was pinned. */
const pinboard = usePinboardStore()
const tabs = useEntityTabsStore()
const rep = useReputationStore()
const faces = computed(() => pinboard.pins.map(p => ({ id: p.id, type: p.type, name: p.name, image: p.image_url ?? null, icon: p.icon, color: p.color, ring: p.type?.toLowerCase() === 'npc' && rep.isMet(p.id) })))
function open(f: Face) {
  const kind = toPreviewType(f.type)
  if (kind) tabs.open(kind, f.id, f.name)
}
</script>
