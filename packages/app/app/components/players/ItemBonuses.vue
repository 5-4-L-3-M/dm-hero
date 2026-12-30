<template>
  <!-- What it adds while it's on. Click to change it, or to make your own -->
  <v-menu v-model="open" :close-on-content-click="false" location="bottom start">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare bonus" :class="{ 'bonus--off': !row.equipped }">
        <v-icon size="16">mdi-star-four-points</v-icon>
        <template v-if="list.length"><strong v-for="b in list" :key="b.key">{{ bonusText(b) }}</strong></template>
        <template v-else>{{ $t('itemBonus.add') }}</template>
        <v-tooltip activator="parent" location="top" max-width="300">{{ list.length ? $t(row.equipped ? 'itemBonus.on' : 'itemBonus.off') : $t('itemBonus.hint') }}</v-tooltip>
      </button>
    </template>
    <v-card width="360" max-width="94vw" border elevation="8"><div class="bonus__edit">
      <div class="bonus__title">{{ $t('itemBonus.title') }}</div>
      <div v-for="(b, i) in draft" :key="i" class="bonus__row">
        <v-select :model-value="b.key" :items="keys" density="compact" variant="outlined" hide-details :aria-label="$t('itemBonus.what')" @update:model-value="change(i, { key: $event, set: b.set && isAbility($event) })" />
        <button type="button" class="bare bonus__how" :disabled="!isAbility(b.key)" :title="$t(b.set ? 'itemBonus.becomes' : 'itemBonus.adds')" :aria-label="$t(b.set ? 'itemBonus.becomes' : 'itemBonus.adds')" @click="change(i, { set: !b.set })">{{ b.set ? '=' : '+' }}</button>
        <v-text-field :model-value="b.n" type="number" density="compact" variant="outlined" hide-details class="bonus__n" :aria-label="$t('itemBonus.amount')" @change="change(i, { n: Math.round(Number(($event.target as HTMLInputElement).value)) || 0 })" />
        <v-btn icon="mdi-close" size="x-small" variant="text" :title="$t('common.delete')" :aria-label="$t('common.delete')" @click="put(draft.filter((_, n) => n !== i))" />
      </div>
      <div class="d-flex align-center">
        <v-btn size="small" variant="tonal" prepend-icon="mdi-plus" class="text-none" @click="put([...draft, { key: free, n: 1 }])">{{ $t('itemBonus.more') }}</v-btn>
        <v-spacer />
        <v-btn v-if="row.bonuses" size="small" variant="text" class="text-none" @click="emit('save', null)">{{ $t('itemBonus.fromText') }}</v-btn>
      </div>
    </div></v-card>
  </v-menu>
</template>

<script setup lang="ts">
import type { InventoryEntry } from '~~/types/inventory'
import { BONUS_KEYS, bonusesOf, isAbility, type ItemBonus } from '~~/types/item-bonus'

const props = defineProps<{ row: InventoryEntry }>()
const emit = defineEmits<{ save: [bonuses: ItemBonus[] | null] }>()
const { bonusName, bonusText } = useItemBonus()

const open = ref(false)
const list = computed(() => bonusesOf(props.row))
const draft = ref<ItemBonus[]>([])
watch([open, list], () => {
  draft.value = list.value.map(b => ({ ...b }))
}, { immediate: true })
const keys = computed(() => BONUS_KEYS.map(value => ({ value, title: bonusName(value) })))
/** A new line starts with something that isn't on the list yet */
const free = computed(() => BONUS_KEYS.find(k => !draft.value.some(b => b.key === k)) ?? 'str')
function put(next: ItemBonus[]) {
  draft.value = next
  // A line at 0 is still being typed
  if (next.every(b => b.n || b.set)) emit('save', next)
}
const change = (i: number, more: Partial<ItemBonus>) => put(draft.value.map((b, n) => (n === i ? { ...b, ...more } : b)))
</script>

<style scoped>
.bonus {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
  min-height: 32px;
  padding: 4px 12px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  background: color-mix(in srgb, var(--kind) 34%, transparent);
  border-radius: 16px;
}
.bonus--off {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.bonus:hover {
  background: color-mix(in srgb, var(--kind) 46%, transparent);
}
.bonus__edit {
  display: grid;
  gap: 10px;
  padding: 12px;
}
.bonus__title {
  font-size: 14.5px;
  font-weight: 700;
}
.bonus__row {
  display: flex;
  gap: 6px;
  align-items: center;
}
.bonus__how {
  flex: 0 0 34px;
  height: 38px;
  font-size: 19px;
  font-weight: 700;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.1);
  border-radius: 8px;
}
.bonus__how:disabled {
  cursor: default;
  background: none;
}
.bonus__n {
  flex: 0 0 78px;
}
</style>
