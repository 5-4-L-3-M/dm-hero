<template>
  <div class="ev-people">
    <span v-for="p in people" :key="p.id" class="ev-person" :class="{ 'ev-person--gone': p.entity_deleted }">
      <img v-if="imageOf(p.entity_id)" :src="`/uploads/${imageOf(p.entity_id)}`" alt="" />
      <SharedEntityIcon v-else :id="p.entity_id" :type="p.entity_type" size="15" />
      <template v-if="p.entity_deleted || plain">{{ p.entity_name }}</template>
      <SharedEntityLink v-else :id="p.entity_id" :type="p.entity_type" :name="p.entity_name" />
    </span>
  </div>
</template>

<script setup lang="ts">
import type { CalendarEvent } from '~/utils/calendarEvents'

/** Who and what an event is about, with their pictures. */
defineProps<{ people: NonNullable<CalendarEvent['linked_entities']>, plain?: boolean }>()
const story = useStoryBoardStore()
const imageOf = (id: number) => story.entityById(id)?.image_url
</script>

<style scoped>
.ev-people {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.ev-person {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px 0 3px;
  border-radius: 13px;
  font-size: 0.75rem;
  font-weight: 600;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.ev-person > :deep(.v-icon) {
  margin-left: 4px;
}
.ev-person img {
  width: 22px;
  height: 22px;
  object-fit: cover;
  border-radius: 50%;
}
.ev-person--gone {
  opacity: 0.5;
  text-decoration: line-through;
}
</style>
