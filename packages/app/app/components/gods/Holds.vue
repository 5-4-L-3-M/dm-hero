<template>
  <div v-if="store.gods.length" class="holds">
    <template v-if="mini">
      <span v-for="g in shown" :key="g.id" class="hold" :class="{ 'hold--secret': of(g)!.secret }" :style="{ '--god': tone(g.color) }">
        <GodsSymbol :god="g" :size="20" lit />
        <v-tooltip activator="parent" location="top" max-width="260">{{ hint(g) }}</v-tooltip>
      </span>
    </template>
    <template v-else>
      <span v-if="shown.length" class="holds__label">{{ $t('gods.hold') }}</span>
      <!-- Who has a hold, by name; the rest are behind the button -->
      <v-menu v-for="g in shown" :key="g.id" :close-on-content-click="false" location="bottom">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare held" :class="{ 'held--secret': of(g)!.secret }" :style="{ '--god': tone(g.color) }">
            <GodsSymbol :god="g" :size="26" lit />{{ g.name }}<GodsPips :n="of(g)!.strength" :color="g.color" />
            <v-tooltip activator="parent" location="top" max-width="260">{{ hint(g) }}</v-tooltip>
          </button>
        </template>
        <v-card class="pa-2" border elevation="8" :style="{ '--god': tone(g.color) }">
          <strong class="px-1">{{ g.name }}</strong>
          <div class="d-flex ga-1 mt-1">
            <button v-for="n in 3" :key="n" type="button" class="bare level" :class="{ 'level--on': of(g)!.strength === n }" @click="store.setHold(g.id, entityId, { strength: n })">
              <GodsPips :n="n" :color="g.color" :size="9" />{{ $t(`gods.strength.${n}`) }}
              <v-tooltip activator="parent" location="bottom" max-width="260">{{ $t(`gods.strengthHint.${n}`, { name: g.name }) }}</v-tooltip>
            </button>
          </div>
          <button type="button" class="bare act" :aria-pressed="of(g)!.secret" @click="store.setHold(g.id, entityId, { strength: of(g)!.strength, secret: !of(g)!.secret })">
            <v-icon size="17">{{ of(g)!.secret ? 'mdi-eye-off' : 'mdi-eye' }}</v-icon>{{ of(g)!.secret ? $t('gods.secret') : $t('gods.open') }}
          </button>
          <button type="button" class="bare act" @click="store.setHold(g.id, entityId, { strength: 0 })"><v-icon size="17">mdi-close</v-icon>{{ $t('gods.letGo') }}</button>
        </v-card>
      </v-menu>
      <v-menu v-if="others.length" :close-on-content-click="false" location="bottom">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare holds__add">
            <v-icon size="17">mdi-plus</v-icon>{{ $t('gods.addHold') }}
            <v-tooltip activator="parent" location="top" max-width="260">{{ $t('gods.addHoldHint') }}</v-tooltip>
          </button>
        </template>
        <v-card class="pa-3" border elevation="8" max-width="360">
          <strong>{{ $t('gods.addHoldAsk') }}</strong>
          <div v-for="g in others" :key="g.id" class="pick">
            <GodsSymbol :god="g" :size="28" lit /><span class="pick__name">{{ g.name }}</span>
            <button v-for="n in 3" :key="n" type="button" class="bare level level--small" :style="{ '--god': tone(g.color) }" :aria-label="`${g.name}: ${$t(`gods.strength.${n}`)}`" @click="store.setHold(g.id, entityId, { strength: n })">
              <GodsPips :n="n" :color="g.color" />
              <v-tooltip activator="parent" location="top" max-width="260">{{ $t(`gods.strength.${n}`) }}: {{ $t(`gods.strengthHint.${n}`, { name: g.name }) }}</v-tooltip>
            </button>
          </div>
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
const shown = computed(() => store.gods.filter(of).sort((a, b) => of(b)!.strength - of(a)!.strength))
const others = computed(() => store.gods.filter(g => !of(g)))
const hint = (g: God) => {
  const h = of(g)!
  return [t(`gods.strengthHint.${h.strength}`, { name: g.name }), h.secret && t('gods.secret')].filter(Boolean).join(' · ')
}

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
.hold--secret {
  outline: 2px dashed var(--god);
  outline-offset: 0;
}
.holds__label {
  margin-right: 4px;
  font-size: 13.5px;
  font-weight: 600;
}
.held {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 11px 3px 4px;
  font-size: 13.5px;
  font-weight: 600;
  border-radius: 18px;
  border: 1.5px solid transparent;
  background: color-mix(in srgb, var(--god) 22%, transparent);
  cursor: pointer;
}
.held:hover {
  background: color-mix(in srgb, var(--god) 38%, transparent);
}
.held--secret {
  border: 1.5px dashed var(--god);
}
.holds__add {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px 5px 9px;
  font-size: 13.5px;
  border-radius: 18px;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  opacity: 0.8;
  cursor: pointer;
}
.holds__add:hover {
  opacity: 1;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.pick {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
}
.pick__name {
  flex: 1;
  min-width: 0;
  margin: 0 8px 0 4px;
  font-size: 14px;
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
.level--small {
  padding: 8px 7px;
}
.level:hover {
  background: color-mix(in srgb, var(--god) 18%, transparent);
}
.level--on {
  background: color-mix(in srgb, var(--god) 32%, transparent);
}
.act {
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
.act:hover {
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
