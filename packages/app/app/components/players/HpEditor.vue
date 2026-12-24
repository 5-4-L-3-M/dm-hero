<template>
  <div v-if="pc?.max_hp" class="hp">
    <div class="hp__top">
      <span class="hp__now" :style="{ color: `rgb(var(--v-theme-${hpColor(pc)}))` }">{{ hp }}</span>
      <span class="hp__max">/ {{ pc.max_hp }}</span>
      <span v-if="pc.temp_hp" class="hp__temp"><v-icon size="15">mdi-shield</v-icon>+{{ pc.temp_hp }} {{ $t('party.tempShort') }}</span>
      <v-spacer />
      <v-chip v-if="pc.fight" size="small" color="error" variant="tonal" prepend-icon="mdi-sword-cross">{{ $t('party.inFight') }}</v-chip>
      <v-btn v-if="hp < pc.max_hp" size="small" variant="text" @click="party.typeHp(id, { kind: 'full' })">{{ $t('party.full') }}</v-btn>
    </div>
    <v-progress-linear :model-value="(hp / pc.max_hp) * 100" :color="hpColor(pc)" height="8" rounded />
    <!-- A number, then what it is. Typing -6, +4, 36 or full and Enter works too -->
    <div class="hp__row">
      <input
        ref="box"
        v-model="text"
        class="bare hp__box"
        :class="{ 'hp__box--bad': bad }"
        :placeholder="$t('party.amount')"
        :aria-label="$t('party.hpLabel', { name: pc.name })"
        autocomplete="off"
        @keydown.enter.prevent.stop="apply"
        @input="bad = false"
      />
      <button type="button" class="bare hp__act hp__act--hurt" @click="hurt"><v-icon size="18">mdi-sword</v-icon>{{ $t('party.minus') }}</button>
      <button type="button" class="bare hp__act hp__act--heal" :aria-expanded="potions" @click="heal"><v-icon size="18">mdi-heart-plus</v-icon>{{ $t('party.plus') }}</button>
      <button type="button" class="bare hp__act hp__act--temp" @click="setTemp">
        <v-icon size="18">mdi-shield-plus</v-icon>{{ $t('party.tempButton') }}
        <v-tooltip activator="parent" location="top">{{ $t('party.temp') }}</v-tooltip>
      </button>
    </div>

    <!-- Heal without a number: pick a bottle, check the roll, done -->
    <template v-if="potions">
      <PlayersPotionShelf :picked="picked" :counts="counts" class="mt-3" @pick="pick" />
      <div v-if="picked" class="sip">
        <button type="button" class="bare sip__dice" :aria-label="$t('party.potions.again')" @click="rollPotion">
          <v-icon size="20">mdi-dice-multiple</v-icon>{{ diceOf(picked) }}<v-tooltip activator="parent" location="top">{{ $t('party.potions.again') }}</v-tooltip>
        </button>
        <input ref="sipBox" v-model="sip" class="bare hp__box sip__box" inputmode="numeric" :aria-label="$t('party.potions.rolled')" @keydown.enter.prevent.stop="drink" />
        <label v-if="counts[picked]" class="sip__take"><input v-model="takeOne" type="checkbox" /> {{ $t('party.potions.take') }}</label>
        <button type="button" class="bare hp__act hp__act--heal ml-auto" :disabled="busy" @click="drink"><v-icon size="18">mdi-heart-plus</v-icon>{{ $t('party.plus') }}</button>
      </div>
    </template>
  </div>
  <div v-else class="text-body-small text-medium-emphasis">{{ $t('dashboardBoards.cards.party.noMaxHp') }}</div>
</template>

<script setup lang="ts">
import { serializeInventoryNotes, type InventoryEntry, type PlayerInventory } from '~~/types/inventory'
import { parseHpInput } from '~~/types/party-status'
import { HEALING_POTIONS, potionsInBag, type PotionKey } from '~~/types/potions'
import { rollDice } from '~~/types/ship'
import { hpColor } from '~/utils/party'

/** The one way to change a champion's HP, wherever it shows. */
const props = defineProps<{ id: number, autofocus?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const party = usePartyStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const pc = computed(() => party.byId(props.id))
const hp = computed(() => pc.value?.current_hp ?? pc.value?.max_hp ?? 0)
const text = ref('')
const bad = ref(false)
const box = useTemplateRef('box')
// After the popup is in place: focusing earlier scrolls the page
onMounted(() => {
  if (props.autofocus) setTimeout(() => box.value?.focus({ preventScroll: true }), 60)
})

async function finish(ok: boolean) {
  if (ok) {
    text.value = ''
    emit('done')
  }
  else snackbar.error(t('party.saveFailed'))
}
async function apply() {
  const input = parseHpInput(text.value)
  if (!input) {
    bad.value = true
    return
  }
  await finish(await party.typeHp(props.id, input))
}
const typed = () => Math.abs(Number(text.value.replace(/[^\d]/g, ''))) || 0
/** Without a number there's nothing to do yet: point at the box */
function needNumber(): boolean {
  if (typed()) return false
  bad.value = true
  box.value?.focus()
  return true
}
async function hurt() {
  if (needNumber()) return
  await finish(await party.typeHp(props.id, { kind: 'change', by: -typed() }))
}

const potions = ref(false)
const picked = ref<PotionKey | null>(null)
const bag = ref<InventoryEntry[]>([])
/** What the potion heals: rolled for you, or type over it */
const sip = ref('')
const sipBox = useTemplateRef('sipBox')
const takeOne = ref(true)
const busy = ref(false)
const counts = computed(() => Object.fromEntries(HEALING_POTIONS.map(p => [p.key, potionsInBag(bag.value, p.key).reduce((n, i) => n + i.quantity, 0)])) as Record<PotionKey, number>)
const loadBag = async () => {
  bag.value = (await $fetch<PlayerInventory>(`/api/players/${props.id}/inventory`)).items
}

async function heal() {
  if (typed()) {
    await finish(await party.typeHp(props.id, { kind: 'change', by: typed() }))
    return
  }
  picked.value = null
  potions.value = !potions.value
  // Without the bag the bottles still work, only the counts are missing
  if (potions.value) await loadBag().catch(() => {})
}
const diceOf = (key: PotionKey) => HEALING_POTIONS.find(p => p.key === key)!.dice
function rollPotion() {
  sip.value = String(rollDice(diceOf(picked.value!)).total)
}
async function pick(key: PotionKey) {
  picked.value = key
  takeOne.value = true
  rollPotion()
  await nextTick()
  sipBox.value?.select()
}
async function drink() {
  const by = Math.abs(parseInt(sip.value.replace(/[^\d]/g, ''), 10))
  if (!by || !picked.value || busy.value) return
  busy.value = true
  const key = picked.value
  if (!await party.typeHp(props.id, { kind: 'change', by })) {
    snackbar.error(t('party.saveFailed'))
    busy.value = false
    return
  }
  try {
    if (takeOne.value && counts.value[key]) await takeOut(key)
  }
  catch {
    snackbar.error(t('party.potions.stillThere'))
  }
  busy.value = false
  potions.value = false
  picked.value = null
  emit('done')
}
async function takeOut(key: PotionKey) {
  // Read again: the count may have changed on another screen
  await loadBag()
  const item = potionsInBag(bag.value, key)[0]
  if (!item) return
  if (item.quantity > 1) {
    await $fetch(`/api/entity-relations/${item.relation_id}`, {
      method: 'PATCH',
      body: { relationType: item.relation_type, notes: serializeInventoryNotes({ ...item, quantity: item.quantity - 1 }) },
    })
  }
  else await $fetch(`/api/entity-relations/${item.relation_id}`, { method: 'DELETE' })
}
/** "0" clears it */
async function setTemp() {
  if (!/\d/.test(text.value) && needNumber()) return
  await finish(await party.change(props.id, { temp_hp: typed() }))
}
</script>

<style scoped>
.hp {
  container: hp / inline-size;
}
.hp__top {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  margin-bottom: 6px;
}
.hp__now {
  font-size: 30px;
  font-weight: 800;
  line-height: 1.1;
}
.hp__max {
  font-size: 17px;
  opacity: 0.7;
}
.hp__temp {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 700;
  color: rgb(var(--v-theme-info));
}
.hp__row {
  display: grid;
  /* Side by side where there's room; the box gets its own line where there isn't */
  grid-template-columns: repeat(3, auto);
  gap: 6px;
  margin-top: 12px;
}
.hp__row .hp__box {
  grid-column: 1 / -1;
}
@container hp (min-width: 390px) {
  .hp__row {
    grid-template-columns: minmax(70px, 1fr) auto auto auto;
  }
  .hp__row .hp__box {
    grid-column: auto;
  }
}
.hp__box,
.hp__act {
  height: 40px;
  border-radius: 8px;
}
.hp__box {
  min-width: 0;
  padding: 0 10px;
  font-size: 17px;
  font-weight: 700;
  color: inherit;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.hp__box::placeholder {
  font-size: 14px;
  font-weight: 400;
  color: inherit;
  opacity: 0.6;
}
.hp__box:focus {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.hp__box--bad,
.hp__box--bad:focus {
  outline: 2px solid rgb(var(--v-theme-error));
}
.hp__act {
  --act: var(--v-theme-error);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 8px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  color: color-mix(in srgb, rgb(var(--act)) 60%, rgb(var(--v-theme-on-surface)));
  background: rgba(var(--act), 0.2);
}
.hp__act:hover {
  background: rgba(var(--act), 0.36);
}
.sip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.sip__dice {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 8px;
  margin-left: -8px;
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  border-radius: 8px;
}
.sip__dice:hover {
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.sip__box {
  width: 54px;
  text-align: center;
}
.sip__take {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  white-space: nowrap;
  cursor: pointer;
}
.sip__take input {
  width: 17px;
  height: 17px;
  accent-color: rgb(var(--v-theme-primary));
}
.hp__act--heal {
  --act: var(--v-theme-success);
}
.hp__act--temp {
  --act: var(--v-theme-info);
}
</style>
