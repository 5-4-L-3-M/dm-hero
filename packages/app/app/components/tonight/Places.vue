<template>
  <div class="tplaces">
    <button v-for="p in places" :key="p.id" type="button" :data-entry="`location:${p.id}`" class="bare tplaces__place" @click="tabs.open('location', p.id, p.name)">
      <v-icon size="18" color="success">mdi-map-marker</v-icon>
      <span>{{ p.name }}</span>
      <v-icon v-if="store.stocked.includes(p.id)" size="16" class="tplaces__shop">mdi-store</v-icon>
    </button>
    <div v-if="!places.length" class="text-body-small text-medium-emphasis">{{ $t('tonight.places.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
/** The places tonight's scenes happen in; a shop icon where there's something to buy. */
const store = useTonightStore()
const tabs = useEntityTabsStore()
const { places } = useTonightCast()
</script>

<style scoped>
.tplaces__place {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 4px;
  text-align: left;
  font-weight: 600;
  cursor: pointer;
  border-radius: 6px;
}
.tplaces__place:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.tplaces__shop {
  margin-left: auto;
  opacity: 0.6;
}
</style>
