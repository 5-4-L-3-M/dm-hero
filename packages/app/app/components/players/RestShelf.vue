<template>
  <div>
    <div class="rests">
      <button type="button" class="bare rest" :class="{ 'rest--on': open === 'short' }" :style="{ '--rest': tone('#4f9d94') }" :aria-expanded="open === 'short'" @click="toggle('short')">
        <PlayersRestIcon kind="short" class="rest__icon" />
        {{ $t('party.rest.short') }}
      </button>
      <button type="button" class="bare rest" :class="{ 'rest--on': open === 'long' }" :style="{ '--rest': tone('#e8973f') }" :aria-expanded="open === 'long'" @click="toggle('long')">
        <PlayersRestIcon kind="long" class="rest__icon" />
        {{ $t('party.rest.long') }}
      </button>
    </div>
    <div v-if="open" class="back">
      <v-btn v-if="open === 'long' || spent.length" size="small" color="primary" variant="flat" @click="rest">{{ $t('party.rest.go') }}</v-btn>
      <template v-if="open === 'short'">
        <template v-if="spent.length">
          <span class="back__label">{{ $t('party.rest.comesBack') }}</span>
          <button v-for="u in spent" :key="u.key" type="button" class="bare back__pill" :class="{ 'back__pill--on': back[u.key] }" @click="back[u.key] = back[u.key] === u.used ? 0 : (back[u.key] ?? 0) + 1">
            <v-icon size="16">{{ back[u.key] ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>{{ u.label }}<b v-if="back[u.key]">+{{ back[u.key] }}</b>
          </button>
        </template>
        <span class="back__hint">{{ spent.length ? $t('party.rest.hitDice') : $t('party.rest.nothing') }}</span>
      </template>
      <span v-else class="back__hint">{{ $t('party.longRestHint') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { shortRestBack } from '~~/types/class-resources'
import type { CombatResources } from '~~/types/encounter'

/** Resting: pick the chair or the fire, see what comes back, done. */
const props = defineProps<{ id: number }>()
const party = usePartyStore()
const tone = useThemeTone()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const open = ref<'short' | 'long' | null>(null)
/** How many of each come back; the usual ones are filled in, a click adds one more or none */
const back = ref<Record<string, number>>({})

const spent = computed(() => {
  const r = party.byId(props.id)?.resources
  if (!r) return []
  return [
    ...Object.entries(r.uses).map(([k, v]) => ({ key: `u${k}`, kind: 'uses' as const, name: k, label: k, ...v })),
    ...Object.entries(r.slots).map(([k, v]) => ({ key: `s${k}`, kind: 'slots' as const, name: k, label: t('party.slotLevel', { level: k }), ...v })),
  ].filter(u => u.used > 0)
})
function toggle(kind: 'short' | 'long') {
  open.value = open.value === kind ? null : kind
  back.value = Object.fromEntries(spent.value.map(u => [u.key, u.kind === 'uses' ? shortRestBack(u.name, u) : 0]))
}
async function rest() {
  const pc = party.byId(props.id)
  if (!pc) return
  let ok: boolean
  if (open.value === 'long') ok = await party.longRest(props.id)
  else {
    const next = JSON.parse(JSON.stringify(pc.resources)) as CombatResources
    for (const u of spent.value) {
      const x = next[u.kind][u.name]
      if (x) x.used = Math.max(0, x.used - (back.value[u.key] ?? 0))
    }
    ok = await party.change(props.id, { resources: next })
  }
  if (ok) open.value = null
  else snackbar.error(t('party.saveFailed'))
}
</script>

<style scoped>
.rests {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 6px;
}
.rest {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  text-align: left;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 10px;
}
.rest__icon {
  width: 58px;
  height: 50px;
}
.rest:hover,
.rest:focus-visible,
.rest--on {
  --rest-fill: color-mix(in srgb, var(--rest) 75%, transparent);
}
.rest:hover,
.rest--on {
  background: color-mix(in srgb, var(--rest) 14%, transparent);
}
.back {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.back__label {
  font-size: 13px;
  font-weight: 700;
}
.back__pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  font-size: 13.5px;
  cursor: pointer;
  border-radius: 15px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.back__pill--on {
  font-weight: 700;
  background: rgba(var(--v-theme-success), 0.28);
}
.back__hint {
  flex: 1 1 180px;
  font-size: 13px;
  opacity: 0.75;
}
</style>
