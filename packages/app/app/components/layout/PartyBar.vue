<template>
  <v-app-bar v-if="visible" :height="56" flat border class="party-bar">
    <div class="party-bar__row">
      <div v-for="pc in party.party" :key="pc.id" class="party-bar__pc" :class="{ 'party-bar__pc--down': isDown(pc) }">
        <button type="button" class="bare party-bar__face" :aria-label="$t('party.openSheet', { name: pc.name })" @click="tabs.open('player', pc.id, pc.name)">
          <v-avatar size="36" :color="pc.image_url ? undefined : 'surface-variant'">
            <v-img v-if="pc.image_url" :src="`/uploads/${pc.image_url}`" cover />
            <span v-else class="font-weight-bold">{{ pc.name[0] }}</span>
          </v-avatar>
          <span v-if="pc.conditions.length" class="party-bar__dots">
            <i v-for="c in conditionsOf(pc)" :key="c.key" :style="{ background: c.color }" />
          </span>
          <v-tooltip activator="parent" location="bottom">
            <div class="font-weight-bold">{{ pc.name }}</div>
            <div v-for="c in conditionsOf(pc)" :key="c.key">{{ c.name }}</div>
          </v-tooltip>
          <!-- Only when the bag gets too heavy -->
          <span v-if="pc.load.warning" class="party-bar__load" :class="`party-bar__load--${pc.load.warning}`"><v-icon size="12">mdi-weight</v-icon><v-tooltip activator="parent" location="bottom">{{ $t(`inventory.warning.${pc.load.warning}`) }}: {{ formatWeight(pc.load.carried) }} / {{ formatWeight(pc.load.capacity) }}</v-tooltip></span>
        </button>
        <v-menu v-model="open[pc.id]" :close-on-content-click="false" location="bottom">
          <template #activator="{ props: menu }">
            <button v-bind="menu" type="button" class="bare party-bar__hp" :aria-label="$t('party.hpLabel', { name: pc.name })">
              <span class="party-bar__name">{{ pc.name.split(' ')[0] }}</span>
              <span class="party-bar__num">
                <v-icon v-if="isDown(pc)" size="14" color="error">mdi-skull</v-icon>
                <template v-if="pc.max_hp"><strong>{{ pc.current_hp ?? pc.max_hp }}</strong>/{{ pc.max_hp }}</template>
                <template v-else>–</template>
                <span v-if="pc.temp_hp" class="party-bar__temp">+{{ pc.temp_hp }}</span>
              </span>
              <v-progress-linear :model-value="pc.max_hp ? ((pc.current_hp ?? pc.max_hp) / pc.max_hp) * 100 : 0" :color="hpColor(pc)" height="4" rounded />
            </button>
          </template>
          <v-card width="410" border elevation="8" class="pa-4">
            <PlayersHpEditor :id="pc.id" autofocus class="mb-4" @done="open[pc.id] = false" />
            <PlayersConditionPicker :id="pc.id" />
          </v-card>
        </v-menu>
      </div>
      <v-spacer />
      <NuxtLink v-if="party.now?.place" to="/story" class="party-bar__place">
        <v-icon size="18" color="primary">mdi-map-marker</v-icon><span>{{ party.now.place.name }}</span>
        <v-tooltip activator="parent" location="bottom">{{ $t('party.partyIsAt') }}: {{ [party.now.place.name, party.now.place.parent].filter(Boolean).join(', ') }}</v-tooltip>
      </NuxtLink>
      <v-btn icon="mdi-scale-balance" size="small" variant="text" :title="$t('bigWorld.opinions')" :aria-label="$t('bigWorld.opinions')" @click="opinions = true" />
      <PlayersNowControls class="flex-shrink-0 flex-nowrap" />
    </div>
    <v-dialog v-model="opinions" max-width="1100" scrollable>
      <v-card :title="$t('bigWorld.opinions')">
        <template #append><v-btn icon="mdi-close" variant="text" :aria-label="$t('common.close')" @click="opinions = false" /></template>
        <v-card-text><RepOverview :campaign-id="campaign.activeCampaignIdNumber" no-turn /></v-card-text>
      </v-card>
    </v-dialog>
  </v-app-bar>
</template>

<script setup lang="ts">
import RepOverview from '~/components/reputation/RepOverview.vue'
import type { PartyStatusEntry } from '~~/types/party-status'
import { CONDITIONS } from '~~/types/combat-conditions'
import { hpColor } from '~/utils/party'

/** The party on every page: click a number to change HP, a face for everything else. */
const party = usePartyStore()
const campaign = useCampaignStore()
const tabs = useEntityTabsStore()
const { shown } = usePartyBar()
const { formatWeight } = useUnits()
const open = ref<Record<number, boolean>>({})
const opinions = ref(false)

const visible = computed(() => shown.value && campaign.hasActiveCampaign && party.party.length > 0)
const conditionsOf = (pc: PartyStatusEntry) => CONDITIONS.filter(c => pc.conditions.includes(c.key))
const isDown = (pc: PartyStatusEntry) => !!pc.max_hp && pc.current_hp === 0

// Also loaded while the bar is hidden: the dashboard's party card reads the same numbers
watch(() => campaign.activeCampaignIdNumber, id => party.load(id), { immediate: true })
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (!document.hidden) party.load(campaign.activeCampaignIdNumber)
  }, 4000)
})
onUnmounted(() => clearInterval(timer))

// Damage dealt on the encounter page shows here right away, not at the next look
const encounters = useEncounterStore()
watch(() => encounters.activeEncounter?.participants.map(p => [p.current_hp, p.temp_hp, p.combat_status, p.effects?.length, JSON.stringify(p.resources)].join('/')).join(), () => {
  setTimeout(() => party.load(campaign.activeCampaignIdNumber), 250)
})
</script>

<style scoped>
.party-bar__row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0 12px;
  overflow-x: auto;
}
.party-bar :deep(.v-toolbar__content) {
  container-type: inline-size;
}
.party-bar__pc {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 4px;
}
.party-bar__pc--down {
  opacity: 0.75;
}
.party-bar__face {
  position: relative;
  border-radius: 50%;
  cursor: pointer;
}
.party-bar__dots {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: flex;
}
.party-bar__dots i {
  width: 11px;
  height: 11px;
  margin-left: -4px;
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-surface));
}
.party-bar__load {
  position: absolute;
  top: -3px;
  right: -4px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: rgb(var(--v-theme-on-warning));
  background: rgb(var(--v-theme-warning));
  border: 2px solid rgb(var(--v-theme-surface));
}
.party-bar__load--heavy,
.party-bar__load--over {
  color: rgb(var(--v-theme-on-error));
  background: rgb(var(--v-theme-error));
}
.party-bar__hp {
  min-width: 82px;
  padding: 4px 6px;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
}
.party-bar__hp:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.party-bar__name {
  display: block;
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}
.party-bar__num {
  display: block;
  font-size: 12px;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
}
.party-bar__num strong {
  font-size: 15px;
}
.party-bar__temp {
  margin-left: 3px;
  color: rgb(var(--v-theme-info));
  font-weight: 700;
}
.party-bar__face:focus-visible,
.party-bar__hp:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
/* Always the whole name: a long one wraps */
.party-bar__place {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  max-width: 170px;
  line-height: 1.2;
  color: inherit;
  text-decoration: none;
}

/* Narrow window: icons speak for themselves */
@container (max-width: 1400px) {
  .party-bar__hp {
    min-width: 74px;
  }
  .party-bar__place {
    max-width: 130px;
  }
  .party-bar :deep(.now__tile > span) {
    display: none;
  }
}
</style>
