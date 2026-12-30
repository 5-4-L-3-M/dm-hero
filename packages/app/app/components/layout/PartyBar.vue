<template>
  <v-app-bar v-if="visible" :height="56" flat border class="party-bar">
    <div class="party-bar__row">
      <!-- Scrolls with the wheel, like the menu; the edges fade where there is more -->
      <div ref="strip" class="party-bar__strip" :class="{ 'party-bar__strip--before': more.before, 'party-bar__strip--after': more.after }" @wheel="onWheel" @scroll.passive="measure">
        <div v-for="pc in party.party" :key="pc.id" class="party-bar__pc" :class="{ 'party-bar__pc--down': isDown(pc), 'party-bar__pc--with': outOf(pc).length }">
          <button type="button" :data-entry="`player:${pc.id}`" class="bare party-bar__face" :aria-label="$t('party.openSheet', { name: pc.name })" @click="tabs.open('player', pc.id, pc.name)">
            <v-avatar size="36" :color="pc.image_url ? undefined : 'surface-variant'">
              <v-img v-if="pc.image_url" :src="`/uploads/${pc.image_url}`" cover />
              <span v-else class="font-weight-bold">{{ pc.name[0] }}</span>
            </v-avatar>
            <span v-if="pc.conditions.length" class="party-bar__dots">
              <i v-for="c in conditionsOf(pc)" :key="c.key" :style="{ background: c.color }" />
            </span>
            <v-tooltip activator="parent" location="bottom">
              <div class="font-weight-bold">{{ pc.name }}</div>
              <div v-if="formOf(pc)">{{ formOf(pc)!.name }}<template v-if="formOf(pc)!.ac !== null">, {{ $t('players.character.acShort') }} {{ formOf(pc)!.ac }}</template></div>
              <div v-for="c in conditionsOf(pc)" :key="c.key">{{ c.name }}</div>
            </v-tooltip>
            <span v-if="formOf(pc)" class="party-bar__form"><v-icon size="14">mdi-paw</v-icon></span>
            <!-- Only when the bag gets too heavy -->
            <span v-if="pc.load.warning" class="party-bar__load" :class="`party-bar__load--${pc.load.warning}`"><v-icon size="12">mdi-weight</v-icon><v-tooltip activator="parent" location="bottom">{{ $t(`inventory.warning.${pc.load.warning}`) }}: {{ formatWeight(pc.load.carried) }} / {{ formatWeight(pc.load.capacity) }}</v-tooltip></span>
          </button>
          <span v-if="outOf(pc).length" class="party-bar__with" :class="{ 'party-bar__with--one': outOf(pc).length === 1 }">
            <button v-for="c in outOf(pc)" :key="c.id" type="button" class="bare party-bar__mini" :aria-label="c.name || $t('companions.unnamed')" @click="c.entity_id ? tabs.open('npc', c.entity_id, c.name) : tabs.open('player', pc.id, pc.name)">
              <img v-if="c.image_url && !gone.has(c.image_url)" :src="`/uploads/${c.image_url}`" alt="" @error="gone.add(c.image_url)" />
              <v-icon v-else size="13">mdi-paw</v-icon>
              <v-tooltip activator="parent" location="bottom">
                <img v-if="c.image_url && !gone.has(c.image_url)" :src="`/uploads/${c.image_url}`" alt="" class="party-bar__big" />
                <div class="font-weight-bold text-center">{{ c.name || $t('companions.unnamed') }}</div>
              </v-tooltip>
            </button>
          </span>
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
              <div class="party-bar__head">{{ $t('forms.title') }}</div>
              <PlayersForms :id="pc.id" class="mb-3" />
              <PlayersConditionPicker :id="pc.id" />
              <div class="party-bar__head">{{ $t('companions.title') }}</div>
              <PlayersCompanions :id="pc.id" />
            </v-card>
          </v-menu>
        </div>
      </div>
      <v-btn icon="mdi-scale-balance" size="small" variant="text" :title="$t('bigWorld.opinions')" :aria-label="$t('bigWorld.opinions')" @click="opinions = true" />
      <PlayersNowControls place class="flex-shrink-0 flex-nowrap" />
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
/** Pictures whose file isn't there any more */
const gone = reactive(new Set<string>())
const outOf = (pc: PartyStatusEntry) => pc.companions.filter(c => c.out)
const formOf = (pc: PartyStatusEntry) => pc.forms.find(f => f.on)
const isDown = (pc: PartyStatusEntry) => !!pc.max_hp && pc.current_hp === 0

// More champions than fit: the wheel moves them sideways, no scroll bar
const strip = ref<HTMLElement | null>(null)
const more = reactive({ before: false, after: false })
function measure() {
  const el = strip.value
  if (!el) return
  more.before = el.scrollLeft > 2
  more.after = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}
function onWheel(e: WheelEvent) {
  const el = strip.value
  if (!el || el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
  e.preventDefault()
  el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
}
const sizes = import.meta.client ? new ResizeObserver(measure) : null
watch(strip, (el) => {
  sizes?.disconnect()
  if (el) sizes?.observe(el)
})
watch(() => party.party, () => nextTick(measure))
onBeforeUnmount(() => sizes?.disconnect())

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
}
.party-bar__strip {
  --before: 0px;
  --after: 0px;
  display: flex;
  flex: 1;
  align-items: center;
  align-self: stretch;
  gap: 6px;
  min-width: 0;
  padding-inline: 4px;
  overflow: auto hidden;
  scrollbar-width: none;
  mask-image: linear-gradient(90deg, transparent, #000 var(--before), #000 calc(100% - var(--after)), transparent);
}
.party-bar__strip::-webkit-scrollbar {
  display: none;
}
.party-bar__strip--before {
  --before: 36px;
}
.party-bar__strip--after {
  --after: 36px;
}
/* Companions: small, tucked over the edge of the champion's face */
.party-bar__with {
  display: grid;
  grid-template-rows: repeat(2, auto);
  grid-auto-flow: column;
  gap: 1px 2px;
  margin-left: -14px;
  z-index: 1;
}
.party-bar__with--one {
  grid-template-rows: auto;
  align-self: flex-end;
}
.party-bar__mini {
  display: grid;
  width: 24px;
  height: 24px;
  overflow: hidden;
  cursor: pointer;
  background: rgb(var(--v-theme-surface-variant));
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  place-items: center;
}
.party-bar__mini img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.party-bar__big {
  display: block;
  width: 120px;
  height: 120px;
  margin: 4px auto 6px;
  object-fit: cover;
  object-position: 50% 20%;
  border-radius: 10px;
}
.party-bar__pc--with .party-bar__dots {
  right: auto;
  left: 2px;
}
.party-bar__pc--with .party-bar__load {
  right: auto;
  left: -4px;
}
.party-bar__head {
  margin: 14px 0 8px;
  font-weight: 700;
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
.party-bar__form {
  position: absolute;
  bottom: -3px;
  left: -5px;
  display: grid;
  width: 20px;
  height: 20px;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  place-items: center;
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
.party-bar__mini:focus-visible,
.party-bar__face:focus-visible,
.party-bar__hp:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
/* Narrow window: icons speak for themselves */
@container (max-width: 1400px) {
  .party-bar__hp {
    min-width: 74px;
  }
  .party-bar :deep(.now__tile > span) {
    display: none;
  }
}
</style>
