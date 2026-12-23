<template>
  <div class="d-flex flex-column h-100">
    <FitList v-if="groups.length && !card.full" v-slot="{ item: g }" :items="groups" :row="32" :key-of="g => g.id">
      <EntityLink :id="g.id" :type="g.kind" :name="g.name" class="roles__place" />
      <span class="roles__list">{{ g.roles.map(r => r.role).join(', ') }}</span>
      <span class="roles__n">{{ g.roles.length }}</span>
    </FitList>
    <div v-else-if="groups.length" class="d-flex flex-column ga-3">
      <div v-for="g in groups" :key="g.id">
        <EntityLink :id="g.id" :type="g.kind" :name="g.name" class="font-weight-bold" />
        <div class="d-flex flex-wrap ga-1 mt-1">
          <v-chip v-for="r in g.roles" :key="r.id" size="x-small" variant="outlined" prepend-icon="mdi-account-plus-outline">{{ r.role }}</v-chip>
        </div>
      </div>
    </div>
    <div v-else class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.openRoles.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import EntityLink from '~/components/shared/EntityLink.vue'
import type { Roster } from '~~/types/roster'

/** Roster roles nobody fills yet, by place — prep homework. */
const props = defineProps<{ campaignId: number }>()
const card = useBoardCard()
const roster = ref<Roster | null>(null)

async function load() {
  roster.value = await $fetch<Roster>('/api/roster', { query: { campaignId: props.campaignId } }).catch(() => null)
}
onMounted(load)
const { version } = useLiveRefresh()
watch([() => props.campaignId, version], load)

const groups = computed(() => {
  const r = roster.value
  if (!r) return []
  return r.places.flatMap((p) => {
    const roles = r.roles.filter(x => x.location_id === p.location_id && !x.npc)
    return roles.length ? [{ id: p.location_id, name: p.name, kind: p.kind, roles }] : []
  })
})
</script>

<style scoped>
.roles__place {
  font-weight: 600;
  font-size: 0.8125rem;
  white-space: nowrap;
}
.roles__list {
  flex: 1;
  min-width: 0;
  margin: 0 10px;
  font-size: 0.75rem;
  opacity: 0.65;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.roles__n {
  min-width: 22px;
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  color: rgb(var(--v-theme-warning));
  background: rgba(var(--v-theme-warning), 0.14);
}
</style>
