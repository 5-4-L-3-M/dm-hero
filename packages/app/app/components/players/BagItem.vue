<template>
  <div class="item" :class="{ 'item--open': open, 'item--gone': row.missing }" :style="{ '--kind': tone(look.color) }">
    <button type="button" class="bare item__head" :aria-expanded="open" @click="emit('toggle')">
      <span class="item__pic"><img v-if="row.image_url" :src="`/uploads/${row.image_url}`" alt="" /><v-icon v-else size="22">{{ look.icon }}</v-icon></span>
      <span class="item__name">{{ row.name }}</span>
      <SharedQuestMark :item-id="row.item_id" />
      <span v-if="row.quantity > 1" class="item__qty">×{{ row.quantity }}</span>
      <v-icon v-if="row.missing" size="17" color="error" :title="$t(`inventory.missing.${row.missing}`)">{{ MISSING_ICONS[row.missing] }}</v-icon>
      <v-icon v-else-if="row.equipped" size="17" class="item__worn" :title="$t('inventory.columns.equipped')">mdi-check-circle</v-icon>
    </button>

    <div v-if="open" class="item__more">
      <SharedFormattedText v-if="row.description" :text="row.description" fold class="text-body-medium" />
      <div class="item__row">
        <!-- What kind of thing: decides the color and the filter it sits under -->
        <v-menu>
          <template #activator="{ props: menu }">
            <button v-bind="menu" type="button" class="bare pill pill--kind"><v-icon size="16">{{ look.icon }}</v-icon>{{ $t(`inventory.kinds.${kind}`) }}<v-icon size="16">mdi-menu-down</v-icon></button>
          </template>
          <v-list density="compact">
            <v-list-item v-for="k in ITEM_KINDS" :key="k" :title="$t(`inventory.kinds.${k}`)" :active="k === kind" @click="emit('kind', k)">
              <template #prepend><v-icon :style="{ color: tone(ITEM_KIND_LOOKS[k].color) }">{{ ITEM_KIND_LOOKS[k].icon }}</v-icon></template>
            </v-list-item>
          </v-list>
        </v-menu>
        <button type="button" class="bare pill" :class="{ 'pill--on': row.equipped }" :disabled="!!row.missing" :aria-pressed="row.equipped" @click="emit('save', { equipped: !row.equipped })">
          <v-icon size="16">{{ row.equipped ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>{{ $t('inventory.columns.equipped') }}
        </button>
        <span class="pill pill--num">
          <button type="button" class="bare" :disabled="row.quantity <= 1" :aria-label="$t('inventory.decrease')" @click="emit('save', { quantity: row.quantity - 1 })"><v-icon size="16">mdi-minus</v-icon></button>
          <strong>{{ row.quantity }}</strong>
          <button type="button" class="bare" :aria-label="$t('inventory.increase')" @click="emit('save', { quantity: row.quantity + 1 })"><v-icon size="16">mdi-plus</v-icon></button>
        </span>
        <label class="pill pill--num"><v-icon size="16">mdi-weight</v-icon><input class="bare item__weight" type="number" min="0" step="0.1" :value="weightToDisplay(row.weight)" placeholder="–" :aria-label="$t('inventory.columns.weightEach')" @change="emit('weight', ($event.target as HTMLInputElement).value)" />{{ weightUnit }}</label>
        <!-- What it does for AC; read from the item, or typed here -->
        <label v-if="kind === 'armor' || row.armor_class !== null" class="pill pill--num"><v-icon size="16">mdi-shield</v-icon>{{ $t('players.character.acShort') }}<input class="bare item__ac" type="number" min="0" max="30" :value="row.armor_class ?? ''" :placeholder="part ? String(part.ac) : '–'" :aria-label="$t('inventory.armorAc')" @change="emit('armor', ($event.target as HTMLInputElement).value)" /><template v-if="part?.kind === 'body' && part.dex !== 0">+ {{ $t('inventory.dex') }}</template><v-tooltip activator="parent" location="top" max-width="300">{{ $t('inventory.armorAcHint') }}</v-tooltip></label>
        <ItemBonuses :row="row" @save="emit('bonuses', $event)" />
        <SharedQuestItemPick :item-id="row.item_id" />
      </div>
      <input class="bare item__note" :value="row.text ?? ''" :placeholder="$t('inventory.note')" :aria-label="$t('inventory.note')" maxlength="300" @change="emit('save', { text: ($event.target as HTMLInputElement).value.trim() || null })" @keydown.enter="($event.target as HTMLInputElement).blur()" />

      <!-- Who gets it? Faces, one click each -->
      <div v-if="giving" class="item__row">
        <span v-if="row.quantity > 1" class="pill pill--num">
          <button type="button" class="bare" :disabled="amount <= 1" :aria-label="$t('inventory.decrease')" @click="amount--"><v-icon size="16">mdi-minus</v-icon></button>
          <strong>{{ amount }}</strong>
          <button type="button" class="bare" :disabled="amount >= row.quantity" :aria-label="$t('inventory.increase')" @click="amount++"><v-icon size="16">mdi-plus</v-icon></button>
        </span>
        <button v-for="p in others" :key="p.id" type="button" class="bare face" @click="emit('give', p.id, amount)">
          <v-avatar size="34" :color="p.image_url ? undefined : 'surface-variant'"><v-img v-if="p.image_url" :src="`/uploads/${p.image_url}`" cover /><strong v-else>{{ p.name[0] }}</strong></v-avatar>{{ p.name.split(' ')[0] }}
        </button>
      </div>

      <div class="item__row">
        <button v-if="others.length && !row.missing" type="button" class="bare act" :class="{ 'act--on': giving }" @click="startGiving"><v-icon size="17">mdi-hand-extended</v-icon>{{ $t('inventory.give') }}</button>
        <v-menu>
          <template #activator="{ props: menu }">
            <button v-bind="menu" type="button" class="bare act"><v-icon size="17">{{ row.missing ? MISSING_ICONS[row.missing] : 'mdi-help-circle-outline' }}</v-icon>{{ row.missing ? $t(`inventory.missing.${row.missing}`) : $t('inventory.gone') }}</button>
          </template>
          <v-list density="compact">
            <v-list-item v-for="r in MISSING_REASONS" :key="r" :prepend-icon="MISSING_ICONS[r]" :title="$t(`inventory.missing.${r}`)" :active="row.missing === r" @click="emit('save', { missing: r, equipped: false })" />
            <v-list-item v-if="row.missing" prepend-icon="mdi-check" :title="$t('inventory.missing.back')" @click="emit('save', { missing: null })" />
          </v-list>
        </v-menu>
        <button type="button" class="bare act act--drop" @click="dropping ? emit('drop') : (dropping = true)" @blur="dropping = false"><v-icon size="17">mdi-delete-outline</v-icon>{{ dropping ? $t(quests.of(row.item_id) ? 'questItems.dropSure' : 'inventory.dropSure') : $t('inventory.drop') }}</button>
        <SharedEntityLink :id="row.item_id" type="Item" :name="row.name" class="ml-auto">{{ $t('inventory.openPage') }}</SharedEntityLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { MISSING_REASONS, type InventoryEntry, type MissingReason } from '~~/types/inventory'
import { ITEM_KINDS, ITEM_KIND_LOOKS, itemKind, type ItemKind } from '~~/types/item-kinds'
import type { ItemBonus } from '~~/types/item-bonus'
import ItemBonuses from '~/components/players/ItemBonuses.vue'
import { armorPart } from '~~/types/armor'
import type { PartyStatusEntry } from '~~/types/party-status'

/** One thing in the bag: a small card that opens in place with everything you can do to it */
const props = defineProps<{ row: InventoryEntry, open: boolean, others: PartyStatusEntry[] }>()
const emit = defineEmits<{
  toggle: []
  save: [change: Partial<Pick<InventoryEntry, 'quantity' | 'equipped' | 'text' | 'missing'>>]
  weight: [value: string]
  armor: [value: string]
  bonuses: [bonuses: ItemBonus[] | null]
  kind: [kind: ItemKind]
  give: [to: number, quantity: number]
  drop: []
}>()
const tone = useThemeTone()
const quests = useQuestItemsStore()
const { weightUnit, weightToDisplay } = useUnits()
const MISSING_ICONS: Record<MissingReason, string> = { stolen: 'mdi-incognito', lost: 'mdi-map-marker-question-outline', taken: 'mdi-shield-lock-outline' }

const kind = computed(() => itemKind(props.row.item_type, props.row.name))
const look = computed(() => ITEM_KIND_LOOKS[kind.value])
const part = computed(() => armorPart(props.row))
const giving = ref(false)
const amount = ref(1)
const dropping = ref(false)
function startGiving() {
  amount.value = props.row.quantity
  giving.value = !giving.value
}
watch(() => props.open, () => {
  giving.value = false
  dropping.value = false
})
</script>

<style scoped>
.item {
  min-width: 0;
  border-radius: 10px;
  background: color-mix(in srgb, var(--kind) 11%, transparent);
  transition: background 0.2s;
}
.item:hover {
  background: color-mix(in srgb, var(--kind) 22%, transparent);
}
.item--open,
.item--open:hover {
  grid-column: 1 / -1;
  background: color-mix(in srgb, var(--kind) 13%, transparent);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--kind) 60%, transparent);
}
.item--gone .item__name {
  text-decoration: line-through;
  opacity: 0.6;
}
.item__head {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 48px;
  padding: 5px 10px 5px 5px;
  text-align: left;
  cursor: pointer;
  border-radius: 10px;
}
.item__pic {
  display: grid;
  flex: 0 0 38px;
  place-items: center;
  height: 38px;
  overflow: hidden;
  color: var(--kind);
  border-radius: 8px;
  background: color-mix(in srgb, var(--kind) 16%, transparent);
}
.item__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.item__name {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.item__qty {
  font-size: 13px;
  font-weight: 800;
}
.item__worn {
  color: var(--kind);
}
.item__more {
  display: grid;
  gap: 10px;
  padding: 4px 12px 12px;
}
.item__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  font-size: 13.5px;
  font-weight: 600;
  border-radius: 16px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
button.pill,
.pill button,
.act,
.face {
  cursor: pointer;
}
button.pill:hover {
  background: rgba(var(--v-theme-on-surface), 0.16);
}
.pill--kind,
.pill--on {
  background: color-mix(in srgb, var(--kind) 34%, transparent);
}
.pill--num strong {
  min-width: 2ch;
  text-align: center;
}
.pill :disabled {
  opacity: 0.35;
}
.item__ac {
  width: 30px;
  text-align: center;
  appearance: textfield;
}
.item__ac::placeholder {
  color: inherit;
  opacity: 1;
}
.item__weight {
  width: 46px;
  text-align: right;
  appearance: textfield;
}
.item__note {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  font-size: 14px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.item__note:focus {
  outline: 2px solid var(--kind);
}
.act {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  font-size: 13.5px;
  font-weight: 600;
  border-radius: 8px;
}
.act:hover,
.act--on {
  background: color-mix(in srgb, var(--kind) 28%, transparent);
}
.act--drop:hover {
  background: rgba(var(--v-theme-error), 0.25);
}
.face {
  display: grid;
  justify-items: center;
  gap: 3px;
  padding: 5px 8px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 10px;
}
.face:hover {
  background: color-mix(in srgb, var(--kind) 30%, transparent);
}
</style>
