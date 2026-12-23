<template>
  <div v-if="store.gods.length" class="holds" :class="{ 'holds--mini': mini }">
    <!-- On a card: only who has a hold. On a page: every god, quiet until clicked -->
    <template v-for="g in shown" :key="g.id">
      <span v-if="mini" class="hold" :class="{ 'hold--secret': of(g)!.secret }" :style="{ '--god': tone(g.color) }">
        <GodsSymbol :god="g" :size="20" lit />
        <v-tooltip activator="parent" location="top">{{ label(g) }}</v-tooltip>
      </span>
      <v-menu v-else :close-on-content-click="false" location="bottom">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare hold" :class="{ 'hold--on': of(g), 'hold--secret': of(g)?.secret }" :style="{ '--god': tone(g.color) }" :aria-label="label(g)">
            <GodsSymbol :god="g" :size="34" :lit="!!of(g)" />
            <span v-if="of(g)" class="pips"><i v-for="n in 3" :key="n" :class="{ on: n <= of(g)!.strength }" /></span>
            <v-tooltip activator="parent" location="top">{{ label(g) }}</v-tooltip>
          </button>
        </template>
        <v-card class="pa-2 pop" border elevation="8" :style="{ '--god': tone(g.color) }">
          <strong class="px-1">{{ g.name }}</strong>
          <div class="d-flex ga-1 mt-1">
            <button v-for="n in 3" :key="n" type="button" class="bare level" :class="{ 'level--on': of(g)?.strength === n }" @click="set(g, n)">
              <span class="pips"><i v-for="p in 3" :key="p" :class="{ on: p <= n }" /></span>{{ $t(`gods.strength.${n}`) }}
            </button>
          </div>
          <button v-if="of(g)" type="button" class="bare secret" :aria-pressed="of(g)!.secret" @click="store.setHold(g.id, entityId, { strength: of(g)!.strength, secret: !of(g)!.secret })">
            <v-icon size="17">{{ of(g)!.secret ? 'mdi-eye-off' : 'mdi-eye' }}</v-icon>{{ of(g)!.secret ? $t('gods.secret') : $t('gods.open') }}
          </button>
        </v-card>
      </v-menu>
    </template>

    <!-- How thin the veil is: a curtain with more and more tears -->
    <div v-if="place && !mini" class="veil">
      <button v-for="n in VEIL_MAX + 1" :key="n" type="button" class="bare veil__one" :class="{ 'veil__one--on': n - 1 === thin, 'veil__one--own': own === n - 1 }" :aria-pressed="n - 1 === thin" :aria-label="`${$t('gods.veil')}: ${$t(`gods.veils.${n - 1}`)}`" @click="store.setVeil(entityId, own === n - 1 ? null : n - 1)">
        <svg viewBox="0 0 28 32" width="24" height="28" aria-hidden="true">
          <path d="M2 3 H26 M5 3 V28 Q8 31 10.5 28 Q14 31 17.5 28 Q20 31 23 28 V3" class="veil__cloth" />
          <path v-for="d in TEARS.slice(0, TORN[n - 1])" :key="d" :d="d" class="veil__tear" />
        </svg>
        <v-tooltip activator="parent" location="top" max-width="260">{{ $t('gods.veil') }}: {{ $t(`gods.veils.${n - 1}`) }}<div v-if="n - 1 === thin && own === null">{{ $t('gods.veilAround') }}</div><div v-if="n > 2">{{ $t('gods.veilLouder') }}</div></v-tooltip>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { VEIL_MAX, type God } from '~~/types/champions'

/** Which gods have a hold on someone or somewhere, and how thin the veil is there. `mini` only shows. */
const props = defineProps<{ entityId: number, place?: boolean, mini?: boolean }>()
const store = useWorldStore()
const tone = useThemeTone()
const { t } = useI18n()
const { veil } = useChampionPlace()
const TEARS = ['M14 12 Q10 17 14 23 Q18 17 14 12 Z', 'M8.5 8 Q6.5 11 8.5 15 Q10.5 11 8.5 8 Z', 'M19.5 7 Q17 12 19.5 17 Q22 12 19.5 7 Z', 'M19 19 Q17.5 22 19 25 Q20.5 22 19 19 Z']
const TORN = [0, 1, 2, 4]

const holds = computed(() => store.holdsOn(props.entityId))
const of = (g: God) => holds.value.find(h => h.god_id === g.id)
const shown = computed(() => (props.mini ? store.gods.filter(of).sort((a, b) => of(b)!.strength - of(a)!.strength) : store.gods))
const label = (g: God) => {
  const h = of(g)
  return [g.name, t(`gods.strength.${h?.strength ?? 0}`), h?.secret && t('gods.secret')].filter(Boolean).join(' · ')
}
/** The one that's on already: the god lets go */
const set = (g: God, n: number) => store.setHold(g.id, props.entityId, { strength: of(g)?.strength === n ? 0 : n })

const own = computed(() => store.veils.find(v => v.entity_id === props.entityId)?.thin ?? null)
const thin = computed(() => veil(props.entityId))
</script>

<style scoped>
.holds {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.hold {
  position: relative;
  display: inline-grid;
  place-items: center;
  padding: 2px;
  border-radius: 50%;
}
button.hold {
  opacity: 0.45;
  cursor: pointer;
}
button.hold:hover,
button.hold:focus-visible,
button.hold--on {
  opacity: 1;
}
.hold--secret {
  outline: 2px dashed var(--god);
  outline-offset: 0;
}
.pips {
  display: inline-flex;
  gap: 2px;
}
.hold .pips {
  position: absolute;
  bottom: -3px;
  padding: 2px 4px;
  border-radius: 6px;
  background: rgb(var(--v-theme-surface));
}
.pips i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1px solid var(--god);
}
.pips .on {
  background: var(--god);
}
.level {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  font-size: 13px;
  border-radius: 8px;
  cursor: pointer;
}
.level .pips i {
  width: 9px;
  height: 9px;
}
.level:hover {
  background: color-mix(in srgb, var(--god) 18%, transparent);
}
.level--on {
  background: color-mix(in srgb, var(--god) 32%, transparent);
}
.secret {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin-top: 4px;
  padding: 5px 8px;
  font-size: 13px;
  border-radius: 8px;
  cursor: pointer;
}
.secret:hover {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.veil {
  display: inline-flex;
  margin-left: 8px;
  padding-left: 8px;
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.15);
}
.veil__one {
  display: grid;
  padding: 3px;
  border-radius: 8px;
  opacity: 0.4;
  cursor: pointer;
}
.veil__one:hover,
.veil__one--on {
  opacity: 1;
}
.veil__one--on {
  background: color-mix(in srgb, #9575cd 20%, transparent);
}
.veil__one--own {
  outline: 2px solid #9575cd;
}
.veil__cloth {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linejoin: round;
}
.veil__one--on .veil__cloth {
  fill: color-mix(in srgb, #9575cd 45%, transparent);
}
.veil__tear {
  fill: #ffdc8a;
  stroke: #9575cd;
  stroke-width: 0.8;
}
</style>
