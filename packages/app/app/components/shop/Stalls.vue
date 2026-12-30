<template>
  <!-- A market sells through its stalls: each has its own goods, one tab each. Any other place is one shop. -->
  <div>
    <nav v-if="stalls.length" class="stalls">
      <button v-for="s in stalls" :key="s.id" type="button" class="bare stall" :class="{ 'stall--on': s.id === now?.id }" :aria-pressed="s.id === now?.id" @click="picked = s.id">
        <span class="stall__pic"><img v-if="s.image" :src="`/uploads/${s.image}`" alt="" /><v-icon v-else size="18">mdi-store</v-icon></span>{{ s.name }}
      </button>
    </nav>
    <LocationShopTab v-if="ready" :key="now?.id ?? locationId" :location-id="now?.id ?? locationId" :name="now?.name ?? name" />
  </div>
</template>

<script setup lang="ts">
import LocationShopTab from '~/components/locations/LocationShopTab.vue'

const props = defineProps<{ locationId: number, name?: string }>()
const stalls = ref<{ id: number, name: string, image: string | null }[]>([])
const picked = ref<number | null>(null)
const ready = ref(false)
const now = computed(() => stalls.value.find(s => s.id === picked.value) ?? stalls.value[0])
watch(() => props.locationId, async (id) => {
  ready.value = false
  const found = await $fetch<typeof stalls.value>('/api/shop/stalls', { query: { locationId: id } }).catch(() => [])
  if (id !== props.locationId) return
  stalls.value = found
  picked.value = null
  ready.value = true
}, { immediate: true })
</script>

<style scoped>
.stalls {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}
.stall {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 5px 13px 5px 5px;
  font-size: 14.5px;
  font-weight: 600;
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 11px;
}
.stall:hover {
  background: rgba(var(--v-theme-primary), 0.14);
}
.stall--on,
.stall--on:hover {
  background: rgba(var(--v-theme-primary), 0.24);
  box-shadow: inset 0 -3px rgb(var(--v-theme-primary));
}
.stall__pic {
  display: grid;
  flex: none;
  width: 34px;
  height: 34px;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  place-items: center;
}
.stall__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
