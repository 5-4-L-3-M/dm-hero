<template>
  <div>
    <!-- A campfire for a short rest, a bedroll for a long one -->
    <div class="rests">
      <button type="button" class="bare rest" :class="{ 'rest--on': open === 'short' }" :style="{ '--rest': tone('#e8973f') }" :aria-expanded="open === 'short'" @click="toggle('short')">
        <svg viewBox="0 0 56 48" width="58" height="50" aria-hidden="true">
          <path d="M28 4 C31 12 40 16 39 27 C38 35 33 38 28 38 C23 38 18 35 17 27 C17 21 21 19 22 13 C25 15 26 17 26 20 C29 16 29 10 28 4 Z" class="rest__fill" />
          <path d="M28 25 C31 28 32 30 32 33 C32 36 30 38 28 38 C26 38 24 36 24 33 C24 30 27 29 28 25 Z M8 45 L46 36 M10 36 L48 45" class="rest__line" />
        </svg>
        {{ $t('party.rest.short') }}
      </button>
      <button type="button" class="bare rest" :class="{ 'rest--on': open === 'long' }" :style="{ '--rest': tone('#5b78c7') }" :aria-expanded="open === 'long'" @click="toggle('long')">
        <svg viewBox="0 0 84 48" width="87" height="50" aria-hidden="true">
          <path d="M18 24 H74 C79 24 80 40 74 40 H18 Z" class="rest__fill" />
          <circle cx="17" cy="30" r="12" class="rest__fill" />
          <path d="M17 24 C23 24 24 32 18 33 C14 33 13 29 16 28 M34 24 V40 M58 24 V40 M4 43 H80 M62 5 C57 7 57 15 64 16 C60 19 53 16 53 10 C53 6 58 3 62 5 Z M73 8 V12 M71 10 H75" class="rest__line" />
        </svg>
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

/** Resting: pick the fire or the bedroll, see what comes back, done. */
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
  display: flex;
  gap: 10px;
}
.rest {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 12px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 10px;
}
.rest__line,
.rest__fill {
  stroke: rgba(var(--v-theme-on-surface), 0.6);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.rest__line {
  fill: none;
}
.rest__fill {
  fill: transparent;
  transition: fill 0.3s;
}
.rest:hover .rest__fill,
.rest:focus-visible .rest__fill,
.rest--on .rest__fill {
  fill: color-mix(in srgb, var(--rest) 75%, transparent);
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
