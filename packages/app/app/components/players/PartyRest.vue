<template>
  <div class="party-rest">
    <v-menu v-for="kind in KINDS" :key="kind" v-model="open[kind]" :close-on-content-click="false" location="bottom start" offset="6" @update:model-value="$event && start()">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare rest" :class="{ 'rest--on': open[kind] }" :style="{ '--rest': tone(COLORS[kind]) }">
          <PlayersRestIcon :kind="kind" class="rest__icon" />{{ $t(`party.rest.${kind}`) }}
        </button>
      </template>
      <v-card width="380" max-width="calc(100vw - 24px)" border elevation="8" class="pop" :style="{ '--rest': tone(COLORS[kind]) }">
        <div class="pop__head"><PlayersRestIcon :kind="kind" class="pop__icon" /><b>{{ $t(`party.rest.${kind}`) }}</b></div>
        <p v-if="party.party.some(p => p.fight)" class="pop__fight"><v-icon size="17">mdi-sword-cross</v-icon>{{ $t('party.rest.inFight') }}</p>

        <!-- Tap a face to leave someone out -->
        <div v-for="pc in party.party" :key="pc.id" class="row" :class="{ 'row--out': out[pc.id] }">
          <button type="button" class="bare row__who" :aria-pressed="!out[pc.id]" @click="out[pc.id] = !out[pc.id]">
            <span class="row__face">
              <img v-if="pc.image_url" :src="`/uploads/${pc.image_url}`" alt="" /><template v-else>{{ pc.name[0] }}</template>
            </span>
            <b>{{ firstName(pc.name) }}</b>
            <v-tooltip activator="parent" location="top">{{ $t(out[pc.id] ? 'party.rest.bringIn' : 'party.rest.leaveOut') }}</v-tooltip>
          </button>
          <div class="row__back">
            <template v-if="!out[pc.id]">
              <template v-if="kind === 'long'">
                <span v-if="missing(pc)" class="gain gain--hp"><v-icon size="15">mdi-heart</v-icon>+{{ missing(pc) }}</span>
                <span v-if="slotsSpent(pc)" class="gain"><v-icon size="15">mdi-auto-fix</v-icon>{{ $t('party.rest.slots', { n: slotsSpent(pc) }, slotsSpent(pc)) }}</span>
                <span v-for="u in usesSpent(pc)" :key="u.name" class="gain">{{ u.name }}</span>
              </template>
              <template v-else>
                <label v-if="missing(pc)" class="heal">
                  <v-icon size="15">mdi-heart</v-icon><span>{{ pc.current_hp }}/{{ pc.max_hp }}</span><b>+</b>
                  <input v-model.number="heal[pc.id]" class="bare" type="number" min="0" :max="missing(pc)" inputmode="numeric" placeholder="0" :aria-label="$t('party.rest.healed', { name: pc.name })" />
                </label>
                <button v-for="u in usesSpent(pc)" :key="u.name" type="button" class="bare gain gain--pick" :class="{ 'gain--on': backOf(pc.id, u) }" @click="setBack(pc.id, u.name, backOf(pc.id, u) >= u.used ? 0 : backOf(pc.id, u) + 1)">
                  <v-icon size="15">{{ backOf(pc.id, u) ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>{{ u.name }}<b v-if="backOf(pc.id, u)">+{{ backOf(pc.id, u) }}</b>
                </button>
              </template>
              <span v-if="!missing(pc) && !usesSpent(pc).length && !(kind === 'long' && (slotsSpent(pc) || pc.temp_hp))" class="row__full"><v-icon size="16">mdi-check</v-icon>{{ $t('party.rest.rested') }}</span>
            </template>
          </div>
        </div>

        <div class="pop__foot">
          <span>{{ $t(kind === 'long' ? 'party.rest.partyLong' : 'party.rest.partyShort') }}</span>
          <v-btn color="primary" variant="flat" :disabled="!patches(kind).length" :loading="busy" @click="rest(kind)">{{ $t('party.rest.go') }}</v-btn>
        </div>
      </v-card>
    </v-menu>

    <button v-if="party.canUndoRest" type="button" class="bare undo" @click="undo">
      <v-icon size="17">mdi-undo-variant</v-icon>{{ $t('story.run.undo') }}
      <v-tooltip activator="parent" location="top">{{ $t('party.rest.undoHint') }}</v-tooltip>
    </button>
  </div>
</template>

<script setup lang="ts">
import { shortRestBack } from '~~/types/class-resources'
import { firstName } from '~~/types/names'
import { longRestPatch, shortRestPatch } from '~~/types/party-rest'
import type { PartyStatusEntry } from '~~/types/party-status'

/** The whole party rests at once: see what everyone gets back, press once, undo if it was a mistake */
type Kind = 'short' | 'long'
const KINDS: Kind[] = ['short', 'long']
const COLORS = { short: '#4f9d94', long: '#e8973f' }
const party = usePartyStore()
const tone = useThemeTone()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const open = reactive<Record<Kind, boolean>>({ short: false, long: false })
const out = ref<Record<number, boolean>>({})
const heal = ref<Record<number, number | string>>({})
/** Only what was changed by hand; the rest follows the usual short rest rules */
const back = ref<Record<number, Record<string, number>>>({})
const busy = ref(false)
function start() {
  out.value = {}
  heal.value = {}
  back.value = {}
}

const missing = (pc: PartyStatusEntry) => pc.max_hp ? Math.max(0, pc.max_hp - (pc.current_hp ?? pc.max_hp)) : 0
const slotsSpent = (pc: PartyStatusEntry) => Object.values(pc.resources.slots).reduce((n, s) => n + s.used, 0)
const usesSpent = (pc: PartyStatusEntry) => Object.entries(pc.resources.uses).filter(([, u]) => u.used > 0).map(([name, u]) => ({ name, ...u }))
const backOf = (id: number, u: { name: string, max: number, used: number }) => Math.min(u.used, back.value[id]?.[u.name] ?? shortRestBack(u.name, u))
function setBack(id: number, name: string, n: number) {
  back.value[id] = { ...back.value[id], [name]: n }
}

function patches(kind: Kind) {
  return party.party.filter(pc => !out.value[pc.id]).map(pc => ({
    id: pc.id,
    patch: kind === 'long' ? longRestPatch(pc) : shortRestPatch(pc, Number(heal.value[pc.id]) || 0, Object.fromEntries(usesSpent(pc).map(u => [u.name, backOf(pc.id, u)]))),
  })).filter(p => Object.keys(p.patch).length)
}
async function rest(kind: Kind) {
  busy.value = true
  const ok = await party.restParty(patches(kind))
  busy.value = false
  if (ok) open[kind] = false
  else snackbar.error(t('party.saveFailed'))
}
async function undo() {
  if (!await party.undoRest()) snackbar.error(t('party.saveFailed'))
}
</script>

<style scoped>
.party-rest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.rest {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px 3px 4px;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  border-radius: 10px;
}
.rest__icon {
  width: 36px;
  height: 31px;
}
.rest:hover,
.rest:focus-visible,
.rest--on {
  --rest-fill: color-mix(in srgb, var(--rest) 75%, transparent);
  background: color-mix(in srgb, var(--rest) 14%, transparent);
}
.undo {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  padding: 6px 10px;
  font-size: 13.5px;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
  border-radius: 10px;
}
.undo:hover {
  background: rgba(var(--v-theme-primary), 0.12);
}
.pop {
  --rest-fill: color-mix(in srgb, var(--rest) 75%, transparent);
  padding: 12px 14px;
}
.pop__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 16px;
}
.pop__icon {
  width: 40px;
  height: 34px;
}
.pop__fight {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 13.5px;
  color: rgb(var(--v-theme-warning));
}
.pop__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  font-size: 13px;
}
.pop__foot span {
  opacity: 0.8;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
}
.row--out {
  opacity: 0.4;
}
.row__who {
  display: flex;
  flex: 0 0 118px;
  align-items: center;
  gap: 9px;
  overflow: hidden;
  font-size: 14px;
  cursor: pointer;
}
.row__face {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  overflow: hidden;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.row__face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.row--out .row__face img {
  filter: grayscale(1);
}
.row__back {
  display: flex;
  flex: 1 1 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 5px 0;
}
.row__full {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  opacity: 0.65;
}
.gain,
.heal {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 2px 9px;
  font-size: 13px;
  border-radius: 13px;
  background: color-mix(in srgb, var(--rest) 20%, transparent);
}
.gain--hp,
.heal {
  background: rgba(var(--v-theme-success), 0.22);
}
.gain--pick {
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.gain--on {
  background: color-mix(in srgb, var(--rest) 30%, transparent);
}
.heal input {
  width: 34px;
  font-weight: 700;
  text-align: center;
  border-bottom: 1.5px solid currentColor;
  appearance: textfield;
}
.heal input:focus {
  outline: none;
  border-bottom-color: rgb(var(--v-theme-primary));
}
.heal input::-webkit-inner-spin-button {
  display: none;
}
</style>
