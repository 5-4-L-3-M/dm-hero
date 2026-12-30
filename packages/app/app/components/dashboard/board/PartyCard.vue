<template>
  <div v-if="party.party.length" class="d-flex flex-column ga-2">
    <PlayersPartyRest />
    <v-sheet v-for="pc in party.party" :key="pc.id" border rounded="lg" class="pa-2">
      <div class="d-flex align-center ga-3">
        <button type="button" :data-entry="`player:${pc.id}`" class="bare pc-open" @click="tabs.open('player', pc.id, pc.name)">
          <v-avatar size="40" :color="pc.image_url ? undefined : 'surface-variant'">
            <v-img v-if="pc.image_url" :src="`/uploads/${pc.image_url}`" cover />
            <v-icon v-else size="22">mdi-account-star</v-icon>
          </v-avatar>
          <SharedFitName :name="pc.name" class="font-weight-medium" />
        </button>
        <v-chip v-if="loadOf(pc.id)" size="x-small" :color="loadStatusColor(loadOf(pc.id)!)" variant="flat">{{ $t(`inventory.status.${loadOf(pc.id)}`) }}</v-chip>

        <!-- HP and conditions: tap to change -->
        <v-menu v-model="open[pc.id]" :close-on-content-click="false" location="bottom end">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" variant="tonal" size="small" class="hp-btn" :color="hpColor(pc)" prepend-icon="mdi-heart">
              {{ pc.max_hp ? `${pc.current_hp ?? pc.max_hp}/${pc.max_hp}${pc.temp_hp ? ` +${pc.temp_hp}` : ''}` : '–' }}
            </v-btn>
          </template>
          <v-card width="410" border elevation="8" class="pa-4">
            <PlayersHpEditor :id="pc.id" autofocus class="mb-4" @done="open[pc.id] = false" />
            <PlayersForms :id="pc.id" class="mb-4" />
            <PlayersConditionPicker :id="pc.id" />
          </v-card>
        </v-menu>
      </div>
      <div v-if="pc.conditions.length" class="d-flex flex-wrap ga-1 mt-2">
        <v-chip v-for="c in CONDITIONS.filter(x => pc.conditions.includes(x.key))" :key="c.key" size="x-small" variant="flat" :color="c.color" :prepend-icon="c.icon">{{ c.name }}</v-chip>
      </div>
    </v-sheet>
  </div>
  <div v-else class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.party.empty') }}</div>
</template>

<script setup lang="ts">
import type { PartyLoadEntry } from '~~/types/inventory'
import { CONDITIONS } from '~~/types/combat-conditions'
import { hpColor } from '~/utils/party'

/** The party at a glance: the same numbers as the party bar. Click someone to open them in the side panel. */
const props = defineProps<{ campaignId: number }>()
const party = usePartyStore()
const tabs = useEntityTabsStore()
const { version } = useLiveRefresh()
const open = ref<Record<number, boolean>>({})

const loads = ref<PartyLoadEntry[]>([])
watch([() => props.campaignId, version], async ([campaignId]) => {
  loads.value = await $fetch<PartyLoadEntry[]>('/api/players/party-load', { query: { campaignId } }).catch(() => [])
}, { immediate: true })
/** Only worth a tag when they carry too much */
function loadOf(id: number) {
  const s = loads.value.find(l => l.player_id === id)?.status
  return s && s !== 'normal' && s !== 'unknown' ? s : null
}
</script>

<style scoped>
.pc-open {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 auto;
  min-width: 0;
  text-align: left;
  cursor: pointer;
}
.pc-open:hover {
  color: rgb(var(--v-theme-primary));
}
.hp-btn {
  font-variant-numeric: tabular-nums;
}
</style>
