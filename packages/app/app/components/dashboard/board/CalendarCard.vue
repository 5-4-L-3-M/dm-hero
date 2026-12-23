<template>
  <div v-if="party.now?.date">
    <div class="d-flex align-center mb-3">
      <NuxtLink to="/calendar" class="cal-date">
        <span class="cal-date__day">{{ party.now.date.day }}</span>
        <span>
          <span class="cal-date__month">{{ party.now.date.month }}</span>
          <span class="text-body-small text-medium-emphasis d-block">{{ [party.now.date.weekday, party.now.date.year].filter(Boolean).join(' · ') }}</span>
        </span>
      </NuxtLink>
      <v-spacer />
      <v-btn icon="mdi-chevron-left" size="small" variant="text" :aria-label="$t('party.dayBack')" @click="party.changeNow({ days: -1 })" />
      <v-btn icon="mdi-chevron-right" size="small" variant="text" :aria-label="$t('party.dayNext')" @click="party.changeNow({ days: 1 })" />
    </div>
    <PlayersNowControls no-day />
  </div>
  <v-btn v-else size="small" color="primary" variant="tonal" to="/calendar">{{ $t('dashboard.calendar.setup') }}</v-btn>
</template>

<script setup lang="ts">
/** Today: the same day, time and weather as the party bar and the stream. */
const party = usePartyStore()
</script>

<style scoped>
.cal-date {
  display: flex;
  align-items: center;
  gap: 12px;
  color: inherit;
  text-decoration: none;
}
.cal-date__day {
  font-size: 40px;
  font-weight: 800;
  line-height: 1;
  color: rgb(var(--v-theme-primary));
}
.cal-date__month {
  font-size: 18px;
  font-weight: 700;
}
</style>
