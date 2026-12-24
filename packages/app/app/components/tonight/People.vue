<template>
  <div>
    <div class="tpeople"><SharedFace v-for="p in people" :id="p.id" :key="p.id" :name="p.name" :image="p.image" :size="48" /></div>
    <div v-if="!people.length" class="text-body-small text-medium-emphasis">{{ $t('tonight.people.empty') }}</div>
    <v-btn size="x-small" variant="text" prepend-icon="mdi-tune-variant" class="mt-1" @click="slots = true">{{ $t('cards.slotsButton') }}</v-btn>
    <SharedCardSlotsDialog v-model="slots" />
  </div>
</template>

<script setup lang="ts">
/** Everyone in tonight's scenes: rest on a face for the card, click for the side tab. */
const { people } = useTonightCast()
const slots = ref(false)
</script>

<style scoped>
.tpeople {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 4px;
}
</style>
