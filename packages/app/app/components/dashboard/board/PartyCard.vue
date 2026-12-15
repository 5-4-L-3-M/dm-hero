<template>
  <div v-if="rows.length" class="d-flex flex-column ga-2">
    <v-sheet
      v-for="row in rows"
      :key="row.player_id"
      border
      rounded="lg"
      class="pa-2 row-btn"
      role="button"
      tabindex="0"
      @click="tabs.open('player', row.player_id, row.name)"
      @keyup.enter="tabs.open('player', row.player_id, row.name)"
    >
      <div class="d-flex align-center">
        <v-avatar size="40" class="mr-3" :color="row.image_url ? undefined : 'surface-variant'">
          <v-img v-if="row.image_url" :src="`/uploads/${row.image_url}`" cover />
          <v-icon v-else size="22">mdi-account-star</v-icon>
        </v-avatar>
        <div class="flex-grow-1" style="min-width: 0">
          <div class="font-weight-medium text-truncate">{{ row.name }}</div>
          <div v-if="row.player_name" class="text-body-small text-medium-emphasis text-truncate">{{ row.player_name }}</div>
        </div>
        <v-chip v-if="row.status !== 'normal' && row.status !== 'unknown'" size="x-small" :color="loadStatusColor(row.status)" variant="flat" class="ml-2">
          {{ $t(`inventory.status.${row.status}`) }}
        </v-chip>

        <!-- HP and conditions between fights: tap to change -->
        <v-menu :close-on-content-click="false" location="bottom end" @update:model-value="open => open && startEdit(row.player_id)">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" variant="tonal" size="small" class="ml-2 hp-btn" :color="hpColor(statusOf(row.player_id))" @click.stop @keyup.enter.stop>
              <v-icon start size="16">mdi-heart</v-icon>
              {{ hpLabel(statusOf(row.player_id)) }}
            </v-btn>
          </template>
          <v-card min-width="340" max-width="380" class="pa-3" @click.stop>
            <template v-if="statusOf(row.player_id)?.max_hp">
              <div class="d-flex align-center ga-2 mb-2">
                <v-text-field
                  v-model.number="amount"
                  type="number"
                  min="0"
                  density="compact"
                  hide-details
                  :label="$t('dashboardBoards.cards.party.amount')"
                  autofocus
                  style="max-width: 90px"
                  @keyup.enter="change(row.player_id, -1)"
                />
                <v-btn size="small" color="error" variant="tonal" @click="change(row.player_id, -1)">{{ $t('dashboardBoards.cards.party.damage') }}</v-btn>
                <v-btn size="small" color="success" variant="tonal" @click="change(row.player_id, 1)">{{ $t('dashboardBoards.cards.party.heal') }}</v-btn>
                <v-btn size="small" color="primary" variant="tonal" @click="setHp(row.player_id)">{{ $t('dashboardBoards.cards.party.setHp') }}</v-btn>
              </div>
              <div class="d-flex align-center ga-2 mb-3">
                <v-btn size="small" variant="text" prepend-icon="mdi-heart-plus" @click="save(row.player_id, { current_hp: statusOf(row.player_id)!.max_hp ?? undefined, temp_hp: 0 })">
                  {{ $t('dashboardBoards.cards.party.full') }}
                </v-btn>
                <v-btn size="small" variant="text" prepend-icon="mdi-shield-plus" @click="save(row.player_id, { temp_hp: Math.max(0, amount || 0) })">
                  {{ $t('dashboardBoards.cards.party.setTemp') }}
                </v-btn>
              </div>
            </template>
            <div v-else class="text-body-small text-medium-emphasis mb-3">{{ $t('dashboardBoards.cards.party.noMaxHp') }}</div>
            <div class="text-label-small text-medium-emphasis mb-1">{{ $t('dashboardBoards.cards.party.conditions') }}</div>
            <div class="d-flex flex-wrap ga-1">
              <v-chip
                v-for="c in CONDITIONS"
                :key="c.key"
                size="x-small"
                :color="c.color"
                :variant="statusOf(row.player_id)?.conditions.includes(c.key) ? 'flat' : 'outlined'"
                :prepend-icon="c.icon"
                @click="toggle(row.player_id, c.key)"
              >
                {{ c.name }}
              </v-chip>
            </div>
          </v-card>
        </v-menu>
      </div>
      <div v-if="statusOf(row.player_id)?.conditions.length" class="d-flex flex-wrap ga-1 mt-2">
        <v-chip v-for="k in statusOf(row.player_id)!.conditions" :key="k" size="x-small" variant="flat" :color="conditionColor(k)">
          {{ conditionName(k) }}
        </v-chip>
      </div>
    </v-sheet>
  </div>
  <div v-else class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.party.empty') }}</div>
</template>

<script setup lang="ts">
import type { PartyLoadEntry } from '~~/types/inventory'
import type { PartyStatusEntry } from '~~/types/party-status'
import { CONDITIONS } from '~~/types/combat-conditions'

/**
 * The party at a glance; click someone to open them in the side panel.
 * The heart button sets HP and conditions between fights (also shown on the stream's party strip).
 */
const props = defineProps<{ campaignId: number }>()
const tabs = useEntityTabsStore()
const rows = ref<PartyLoadEntry[]>([])
const status = ref<PartyStatusEntry[]>([])
const amount = ref<number | null>(null)

async function load() {
  const [load, st] = await Promise.all([
    $fetch<PartyLoadEntry[]>('/api/players/party-load', { query: { campaignId: props.campaignId } }).catch(() => []),
    $fetch<PartyStatusEntry[]>('/api/players/status', { query: { campaignId: props.campaignId } }).catch(() => []),
  ])
  rows.value = load
  status.value = st
}
onMounted(load)
watch(() => props.campaignId, load)

const statusOf = (id: number) => status.value.find(s => s.id === id)
const conditionColor = (k: string) => CONDITIONS.find(c => c.key === k)?.color
const conditionName = (k: string) => CONDITIONS.find(c => c.key === k)?.name ?? k

function hpLabel(s?: PartyStatusEntry) {
  if (!s?.max_hp) return '–'
  return `${s.current_hp ?? s.max_hp}/${s.max_hp}${s.temp_hp ? ` +${s.temp_hp}` : ''}`
}
function hpColor(s?: PartyStatusEntry) {
  if (!s?.max_hp) return undefined
  const f = (s.current_hp ?? s.max_hp) / s.max_hp
  return f > 0.5 ? 'success' : f > 0.25 ? 'warning' : 'error'
}

function startEdit(_id: number) {
  amount.value = null
}

async function save(id: number, patch: { current_hp?: number, temp_hp?: number, conditions?: string[] }) {
  const s = statusOf(id)
  if (s) Object.assign(s, patch) // show it right away
  await $fetch('/api/players/status', { method: 'PATCH', body: { entityId: id, ...patch } }).catch(() => {})
  await load() // then show what was saved
}

/** Damage eats temp HP first; healing stops at max */
function change(id: number, sign: 1 | -1) {
  const s = statusOf(id)
  const n = Math.max(0, Math.round(amount.value || 0))
  if (!s?.max_hp || !n) return
  const hp = s.current_hp ?? s.max_hp
  if (sign > 0) save(id, { current_hp: Math.min(s.max_hp, hp + n) })
  else {
    const fromTemp = Math.min(s.temp_hp, n)
    save(id, { temp_hp: s.temp_hp - fromTemp, current_hp: Math.max(0, hp - (n - fromTemp)) })
  }
  amount.value = null
}

/** Type the HP they're at now and set it straight (capped at max) */
function setHp(id: number) {
  const s = statusOf(id)
  if (!s?.max_hp || amount.value === null || amount.value === undefined || Number.isNaN(Number(amount.value))) return
  save(id, { current_hp: Math.min(s.max_hp, Math.max(0, Math.round(Number(amount.value)))) })
  amount.value = null
}

function toggle(id: number, key: string) {
  const s = statusOf(id)
  if (!s) return
  save(id, { conditions: s.conditions.includes(key) ? s.conditions.filter(k => k !== key) : [...s.conditions, key] })
}
</script>

<style scoped>
.row-btn {
  cursor: pointer;
}
.row-btn:hover {
  background: rgba(var(--v-theme-primary), 0.06);
}
.hp-btn {
  min-width: 0;
  font-variant-numeric: tabular-nums;
}
</style>
