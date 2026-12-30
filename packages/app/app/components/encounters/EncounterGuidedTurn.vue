<template>
  <v-card variant="outlined" class="mb-3 guided" color="primary">
    <v-card-text class="text-high-emphasis">
      <!-- Can't act (banished, stunned …): just say so -->
      <v-alert v-if="blocked && isTurn !== false" type="warning" variant="tonal" density="compact" class="mb-3">
        <div class="d-flex align-center ga-2 flex-wrap">
          <span>{{ $t('encounters.guided.blocked', { name: fullName(p), what: blocked }) }}</span>
          <v-spacer />
          <v-btn size="small" color="warning" variant="flat" @click="emit('endTurn')">{{ $t('encounters.guided.endTurn') }}</v-btn>
        </div>
      </v-alert>

      <!-- What's left this turn: lit = still there -->
      <div class="left">
        <button v-for="pill in pills" :key="pill.key" type="button" class="bare left__one" :class="{ 'left__one--used': pill.used }" :style="{ '--c': `rgb(var(--v-theme-${pill.color}))` }" :aria-pressed="!pill.used" @click="togglePill(pill.key)">
          <v-icon size="18">{{ pill.used ? 'mdi-check' : pill.icon }}</v-icon>{{ $t(`encounters.guided.${pill.key}`) }}
          <v-tooltip activator="parent" location="top" max-width="280">{{ $t(`encounters.guided.tip.${pill.key}`) }}</v-tooltip>
        </button>
        <v-chip v-if="state.attacks_left > 0" color="strike" variant="flat" prepend-icon="mdi-sword">
          {{ $t('encounters.guided.attacksLeft', { n: state.attacks_left }) }}
          <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.attacksLeft') }}</v-tooltip>
        </v-chip>
        <label class="left__move">
          <v-icon size="18">mdi-shoe-print</v-icon>
          <input class="bare" type="number" min="0" step="5" :value="state.moved" :aria-label="$t('encounters.guided.tip.movement')" @change="saveState({ moved: Number(($event.target as HTMLInputElement).value) || 0 })" />
          <span>{{ speed ? `/ ${speed} ft` : 'ft' }}</span>
          <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.movement') }}</v-tooltip>
        </label>

        <!-- Spell slots and limited uses: click a dot to spend or get one back -->
        <span v-for="lvl in slotLevels" :key="lvl" class="left__dots">
          {{ $t('encounters.guided.slotLevel', { n: lvl }) }}
          <v-icon
            v-for="n in res.slots[lvl]!.max"
            :key="n"
            size="18"
            class="pip"
            :color="n <= res.slots[lvl]!.max - res.slots[lvl]!.used ? 'magic' : 'grey'"
            @click="spendSlot(lvl, n <= res.slots[lvl]!.max - res.slots[lvl]!.used ? 1 : -1)"
          >
            {{ n <= res.slots[lvl]!.max - res.slots[lvl]!.used ? 'mdi-circle' : 'mdi-circle-outline' }}
          </v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('encounters.guided.tip.slots') }}</v-tooltip>
        </span>
        <span v-for="k in useKeys" :key="k" class="left__dots">
          {{ k }}
          <v-icon
            v-for="n in res.uses[k]!.max"
            :key="n"
            size="16"
            class="pip"
            :color="n <= res.uses[k]!.max - res.uses[k]!.used ? 'charge' : 'grey'"
            @click="spendUse(k, n <= res.uses[k]!.max - res.uses[k]!.used ? 1 : -1)"
          >
            {{ n <= res.uses[k]!.max - res.uses[k]!.used ? 'mdi-square-rounded' : 'mdi-square-rounded-outline' }}
          </v-icon>
        </span>
        <button type="button" class="bare left__add" :aria-label="$t('encounters.guided.addSlots')" @click="addSlotLevel">
          <v-icon size="18">mdi-plus</v-icon><v-tooltip activator="parent" location="top">{{ $t('encounters.guided.addSlots') }}</v-tooltip>
        </button>
        <v-spacer />
        <v-btn v-if="isTurn !== false" color="primary" variant="flat" prepend-icon="mdi-skip-next" @click="emit('endTurn')">
          {{ $t('encounters.guided.endTurn') }}
          <v-tooltip activator="parent" location="top">{{ $t('encounters.guided.tip.endTurn') }}</v-tooltip>
        </v-btn>
      </div>

      <!-- 1. Choose what they do -->
      <template v-if="!plan">
        <div class="groups">
          <section v-for="group in groups" :key="group.key" class="group" :style="{ '--c': `rgb(var(--v-theme-${group.color}))` }">
            <h4>{{ $t(`encounters.guided.group.${group.key}`) }}</h4>
            <div class="group__list">
              <button v-for="a in group.items" :key="a.name" type="button" class="bare do" :class="{ 'do--spent': isSpent(a.cost), 'do--busy': loadingName === a.name }" @click="pick(a)">
                <span class="do__icon" :style="{ '--i': tone(lookOf(a).color) }"><v-icon size="22">{{ lookOf(a).icon }}</v-icon></span>
                <span class="do__text">
                  <strong>{{ a.name }}</strong>
                  <small v-if="factsOf(a).length"><span v-for="f in factsOf(a)" :key="f">{{ f }}</span></small>
                </span>
                <v-tooltip activator="parent" location="top" max-width="380">
                  <div class="font-weight-bold mb-1">{{ a.name }}</div>
                  <div class="do__full">{{ a.text || known[a.name]?.text || $t('encounters.guided.tip.spellButton') }}</div>
                  <div v-if="isSpent(a.cost)" class="mt-1 text-warning">{{ $t('encounters.guided.tip.spent') }}</div>
                </v-tooltip>
              </button>
            </div>
          </section>
          <button type="button" class="bare do do--custom" @click="custom">
            <v-icon size="20">mdi-plus</v-icon>{{ $t('encounters.guided.custom') }}
            <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.custom') }}</v-tooltip>
          </button>
        </div>
        <div v-if="!groups.length" class="text-body-medium text-medium-emphasis mt-2">{{ $t('encounters.guided.noActions') }}</div>
      </template>

      <!-- 2. Targets (and a quick look at what the action does) -->
      <template v-else-if="!resolving">
        <div class="d-flex align-center ga-2 mt-3 mb-1 flex-wrap">
          <span class="text-headline-small">{{ plan.name }}</span>
          <v-chip v-if="plan.concentration" size="x-small" color="magic" variant="flat" prepend-icon="mdi-head-flash">{{ $t('encounters.guided.conc') }}</v-chip>
        </div>

        <!-- One-line summary; Edit opens the details -->
        <div class="d-flex align-center ga-2 mb-3 flex-wrap">
          <span class="summary">{{ summary || $t('encounters.guided.noSteps') }}</span>
          <v-btn size="x-small" variant="text" :prepend-icon="editing ? 'mdi-check' : 'mdi-pencil'" @click="editing = !editing">
            {{ editing ? $t('encounters.guided.doneEditing') : $t('encounters.guided.edit') }}
            <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.edit') }}</v-tooltip>
          </v-btn>
          <v-btn size="x-small" variant="text" prepend-icon="mdi-robot-outline" :loading="loadingName === plan.name" @click="readWithAi(true)">
            {{ $t('encounters.guided.aiRead') }}
            <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.ai') }}</v-tooltip>
          </v-btn>
        </div>

        <v-sheet v-if="editing" rounded border class="pa-2 mb-3">
          <div v-for="(s, i) in plan.steps" :key="i" class="d-flex align-center ga-2 mb-1 step-row">
            <v-icon size="18">{{ STEP_ICONS[s.kind] }}</v-icon>
            <template v-if="s.kind === 'attack'">
              <span>{{ $t('encounters.guided.attackRoll') }}</span>
              <v-text-field v-model.number="s.bonus" type="number" density="compact" variant="outlined" hide-details prefix="+" style="max-width: 90px;" />
            </template>
            <template v-else-if="s.kind === 'save'">
              <v-select v-model="s.ability" :items="['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']" density="compact" variant="outlined" hide-details style="max-width: 90px;" />
              <span>{{ $t('encounters.guided.save') }} DC</span>
              <v-text-field v-model.number="s.dc" type="number" density="compact" variant="outlined" hide-details style="max-width: 80px;" />
              <v-checkbox v-model="s.half" :label="$t('encounters.guided.halfOnSave')" density="compact" hide-details />
            </template>
            <template v-else-if="s.kind === 'damage' || s.kind === 'heal'">
              <span>{{ s.kind === 'heal' ? $t('encounters.heal') : $t('encounters.damage') }}</span>
              <v-text-field v-model="s.dice" density="compact" variant="outlined" hide-details style="max-width: 110px;" />
              <v-text-field v-if="s.kind === 'damage'" v-model="s.type" density="compact" variant="outlined" hide-details :placeholder="$t('encounters.guided.type')" style="max-width: 120px;" />
            </template>
            <template v-else-if="s.kind === 'condition'">
              <v-combobox v-model="s.condition" :items="CONDITIONS.filter(c => !c.hidden).map(c => c.name).concat(['Banished'])" density="compact" variant="outlined" hide-details style="max-width: 170px;" />
              <v-text-field v-model.number="s.rounds" type="number" density="compact" variant="outlined" hide-details :placeholder="$t('encounters.rounds')" style="max-width: 90px;" />
            </template>
            <template v-else>
              <span class="text-body-small step-note">{{ s.text }}</span>
            </template>
            <v-btn size="x-small" variant="text" icon="mdi-close" @click="plan.steps.splice(i, 1)" />
          </div>
          <div class="d-flex align-center ga-2 flex-wrap">
            <v-menu>
              <template #activator="{ props: mp }">
                <v-btn v-bind="mp" size="x-small" variant="text" prepend-icon="mdi-plus">{{ $t('encounters.guided.addStep') }}</v-btn>
              </template>
              <v-list density="compact">
                <v-list-item v-for="k in ADDABLE" :key="k" :prepend-icon="STEP_ICONS[k]" :title="$t(`encounters.guided.step.${k}`)" @click="addStep(k)" />
              </v-list>
            </v-menu>
            <v-checkbox v-model="plan.concentration" :label="$t('encounters.guided.needsConc')" density="compact" hide-details />
            <v-select v-model="plan.cost" :items="COSTS" density="compact" variant="outlined" hide-details style="max-width: 160px;" />
          </div>
        </v-sheet>

        <!-- Spell level -->
        <div v-if="plan.level" class="d-flex align-center ga-2 mb-3">
          <span class="text-body-medium">{{ $t('encounters.guided.castAt') }}</span>
          <v-btn-toggle v-model="castLevel" density="compact" variant="outlined" mandatory divided>
            <v-btn v-for="l in castLevels" :key="l" :value="l" size="small">{{ l }}</v-btn>
          </v-btn-toggle>
          <v-icon size="16" class="text-medium-emphasis">mdi-information-outline</v-icon>
          <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.castAt') }}</v-tooltip>
        </div>

        <!-- Targets, by side -->
        <div class="ask">{{ hint }}</div>
        <div class="groups">
          <section v-for="g in targetGroups" :key="g.key" class="group">
            <h4>{{ $t(`encounters.guided.targetGroup.${g.key}`) }}</h4>
            <div class="group__list">
              <button v-for="x in g.items" :key="x.id" type="button" class="bare aim" :class="{ 'aim--on': targetIds.includes(x.id) }" :aria-pressed="targetIds.includes(x.id)" @click="toggleTarget(x.id)">
                <v-avatar size="34"><v-img v-if="x.entity_image" :src="`/uploads/${x.entity_image}`" cover /><v-icon v-else size="20">mdi-account</v-icon></v-avatar>
                <span class="do__text">
                  <strong>{{ fullName(x) }}</strong>
                  <small><span v-for="f in targetFacts(x)" :key="f">{{ f }}</span></small>
                </span>
                <v-icon v-if="targetIds.includes(x.id)" size="20">mdi-target</v-icon>
              </button>
            </div>
          </section>
        </div>

        <div class="d-flex ga-2 mt-3">
          <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="reset">{{ $t('encounters.guided.back') }}</v-btn>
          <v-spacer />
          <v-btn color="primary" variant="flat" append-icon="mdi-arrow-right" :disabled="needsTarget && !targets.length" @click="start">
            {{ $t('encounters.guided.next') }}
            <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.next') }}</v-tooltip>
          </v-btn>
        </div>
      </template>

      <!-- 3. Roll it, one target at a time -->
      <template v-else>
        <div class="text-headline-small mt-3 mb-1">
          {{ plan.name }}<span v-if="currentTarget && currentTarget.id !== p.id"> → {{ fullName(currentTarget) }}</span>
        </div>
        <div class="ask">{{ hint }}</div>
        <div v-if="targets.length > 1" class="text-body-small text-medium-emphasis mb-3">{{ $t('encounters.guided.targetOf', { n: targetIndex + 1, total: targets.length }) }}</div>

        <div class="d-flex flex-wrap ga-2 align-center mb-3">
          <template v-if="phase === 'attack'">
            <v-btn color="error" variant="tonal" prepend-icon="mdi-close" @click="attackResult('miss')">{{ $t('encounters.guided.miss') }}</v-btn>
            <v-btn color="success" variant="flat" prepend-icon="mdi-check" @click="attackResult('hit')">{{ $t('encounters.guided.hit') }}</v-btn>
            <v-btn color="gold" variant="flat" prepend-icon="mdi-star" @click="attackResult('crit')">
              {{ $t('encounters.guided.crit') }}
              <v-tooltip activator="parent" location="top">{{ $t('encounters.guided.tip.crit') }}</v-tooltip>
            </v-btn>
          </template>

          <template v-else-if="phase === 'save'">
            <v-btn color="success" variant="tonal" prepend-icon="mdi-shield-check" @click="saveResult(true)">{{ $t('encounters.guided.theyPassed') }}</v-btn>
            <v-btn color="error" variant="flat" prepend-icon="mdi-shield-off" @click="saveResult(false)">{{ $t('encounters.guided.theyFailed') }}</v-btn>
          </template>

          <template v-else-if="phase === 'amount'">
            <v-text-field v-model.number="amount" type="number" min="0" density="compact" variant="outlined" hide-details autofocus style="max-width: 110px;" @keydown.enter="applyAmount" />
            <v-btn variant="tonal" prepend-icon="mdi-dice-multiple" @click="rollAmount">
              {{ $t('encounters.guided.reroll') }}
              <v-tooltip activator="parent" location="top">{{ $t('encounters.guided.tip.reroll') }}</v-tooltip>
            </v-btn>
            <v-btn :color="amountIsHeal ? 'success' : 'error'" variant="flat" append-icon="mdi-arrow-right" @click="applyAmount">{{ $t('encounters.guided.apply') }}</v-btn>
            <v-btn variant="text" @click="skipAmount">{{ $t('encounters.guided.skip') }}</v-btn>
          </template>

          <template v-else-if="phase === 'conditions'">
            <v-btn v-for="c in conditionSteps" :key="c.condition" color="fire" variant="tonal" prepend-icon="mdi-tag" @click="applyCondition(c)">
              {{ c.condition }}<span v-if="c.rounds">&nbsp;({{ c.rounds }})</span>
            </v-btn>
            <v-btn variant="flat" color="primary" append-icon="mdi-arrow-right" @click="finishTarget">{{ $t('encounters.guided.next') }}</v-btn>
          </template>
        </div>

        <div class="d-flex">
          <v-btn variant="text" prepend-icon="mdi-undo" @click="back">
            {{ $t('encounters.guided.back') }}
            <v-tooltip activator="parent" location="top" max-width="280">{{ $t('encounters.guided.tip.back') }}</v-tooltip>
          </v-btn>
        </div>
      </template>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import type { CombatResources, EncounterParticipant, TurnState } from '~~/types/encounter'
import { sideOf } from '~~/types/encounter'
import type { ActionCost, ActionPlan, ActionStep } from '~~/types/action-steps'
import { planFromText, resourcesFromBlock, rollDice, spellSections } from '~~/types/action-steps'
import { DAMAGE } from '~/utils/gameTerms'
import { CONDITIONS } from '~~/types/combat-conditions'

const { t } = useI18n()
const tone = useThemeTone()
const encounterStore = useEncounterStore()
const snackbarStore = useSnackbarStore()

const props = defineProps<{
  p: EncounterParticipant
  participants: EncounterParticipant[]
  encounterId: number
  /** false = looking at someone off their turn (reactions, a quick spell) */
  isTurn?: boolean
}>()

const emit = defineEmits<{
  endTurn: []
  update: [updates: Partial<EncounterParticipant>]
  /** Put someone's numbers straight back (Back / undo) */
  patch: [participantId: number, updates: Partial<EncounterParticipant>]
  damage: [participantId: number, amount: number]
  heal: [participantId: number, amount: number]
}>()

const STEP_ICONS: Record<ActionStep['kind'], string> = { attack: 'mdi-sword', save: 'mdi-shield-half-full', damage: 'mdi-water', heal: 'mdi-heart-plus', condition: 'mdi-tag', note: 'mdi-note-text-outline' }
const ADDABLE: ActionStep['kind'][] = ['attack', 'save', 'damage', 'heal', 'condition']
const CANT_ACT = ['Incapacitated', 'Stunned', 'Paralyzed', 'Unconscious', 'Petrified', 'Banished']
const COSTS = computed(() => (['action', 'bonus', 'reaction', 'free', 'legendary'] as ActionCost[]).map(c => ({ title: t(`encounters.guided.${c}`), value: c })))

const fullName = (x: EncounterParticipant) => (x.duplicate_index > 0 ? `${x.display_name} #${x.duplicate_index + 1}` : x.display_name)
const fmt = (n: number) => (n >= 0 ? `+${n}` : String(n))
const mod = (score: number | null | undefined) => Math.floor(((score ?? 10) - 10) / 2)

// ---- This turn's state ----
const EMPTY_STATE: TurnState = { action: false, bonus: false, reaction: false, moved: 0, attacks_left: 0 }
const state = computed<TurnState>(() => ({ ...EMPTY_STATE, ...(props.p.turn_state ?? {}) }))
function saveState(u: Partial<TurnState>) {
  emit('update', { turn_state: { ...state.value, ...u } })
}
const pills = computed(() => [
  { key: 'action' as const, icon: 'mdi-sword', color: 'strike', used: state.value.action },
  { key: 'bonus' as const, icon: 'mdi-flash', color: 'swift', used: state.value.bonus },
  { key: 'reaction' as const, icon: 'mdi-reply', color: 'react', used: state.value.reaction },
])
function togglePill(k: 'action' | 'bonus' | 'reaction') {
  saveState({ [k]: !state.value[k] })
}
function isSpent(cost: ActionCost) {
  if (cost === 'action') return state.value.action && state.value.attacks_left <= 0
  if (cost === 'bonus') return state.value.bonus
  if (cost === 'reaction') return state.value.reaction
  if (cost === 'legendary') return !!props.p.boss && props.p.boss.actions_used >= props.p.boss.actions_max
  return false
}
const speed = computed(() => Number(props.p.statblock?.speed?.match(/\d+/)?.[0]) || null)

const blocked = computed(() => {
  const names = (props.p.effects ?? []).map(e => e.name)
  const hit = names.find(n => CANT_ACT.some(c => c.toLowerCase() === n.toLowerCase()))
  if (!hit) return ''
  const e = props.p.effects!.find(x => x.name === hit)!
  return e.duration_type === 'rounds' && e.remaining_rounds != null ? t('encounters.guided.forRounds', { what: hit, n: e.remaining_rounds }) : hit
})

// ---- Slots and limited uses (from the stat block the first time) ----
const res = computed<CombatResources>(() => props.p.resources ?? resourcesFromBlock(props.p.statblock))
const slotLevels = computed(() => Object.keys(res.value.slots).sort())
const useKeys = computed(() => Object.keys(res.value.uses))
function saveRes(r: CombatResources) {
  emit('update', { resources: r })
}
function spendSlot(lvl: string, d: number) {
  const s = res.value.slots[lvl]!
  saveRes({ ...res.value, slots: { ...res.value.slots, [lvl]: { ...s, used: Math.min(s.max, Math.max(0, s.used + d)) } } })
}
function spendUse(k: string, d: number) {
  const s = res.value.uses[k]!
  saveRes({ ...res.value, uses: { ...res.value.uses, [k]: { ...s, used: Math.min(s.max, Math.max(0, s.used + d)) } } })
}
function addSlotLevel() {
  const next = String(Math.min(9, (Number(slotLevels.value.at(-1)) || 0) + 1))
  const cur = res.value.slots[next]
  saveRes({ ...res.value, slots: { ...res.value.slots, [next]: { max: (cur?.max ?? 0) + 1, used: cur?.used ?? 0 } } })
}

// ---- What they can do ----
interface Choice { name: string, text: string, cost: ActionCost, spell?: boolean, perDay?: number, level?: number | null }
const groups = computed((): Array<{ key: string, color: string, items: Choice[] }> => {
  const b = props.p.statblock
  const isSpellList = (n: string) => /^(spells?|cantrips?)\b/i.test(n) || /^spells?\s*\(/i.test(n)
  const feats = (list: Array<{ name: string, text: string }> | undefined, cost: ActionCost): Choice[] =>
    (list ?? []).filter(f => !isSpellList(f.name)).map(f => ({ name: f.name, text: f.text, cost }))
  const spellTexts = [...(b?.actions ?? []), ...(b?.traits ?? [])].filter(f => isSpellList(f.name) || /spellcasting/i.test(f.name))
  const spells = [...new Map(spellTexts.flatMap(f => spellsIn(f.text, isSpellList(f.name))).map(x => [x.name.toLowerCase(), x])).values()]
  return [
    { key: 'actions', color: 'strike', items: feats(b?.actions, 'action') },
    { key: 'bonus', color: 'swift', items: feats(b?.bonus_actions, 'bonus') },
    { key: 'reactions', color: 'react', items: [...feats(b?.reactions, 'reaction'), { name: t('encounters.guided.opportunity'), text: t('encounters.guided.tip.opportunity'), cost: 'reaction' as ActionCost }] },
    { key: 'legendary', color: 'gold', items: feats(b?.legendary, 'legendary') },
    { key: 'spells', color: 'magic', items: spells },
  ].filter(g => g.items.length)
})

function spellsIn(text: string, plainList: boolean): Choice[] {
  return spellSections(text, plainList).sections.flatMap(s => s.names.map((n) => {
    const name = n.charAt(0).toUpperCase() + n.slice(1)
    return { name, text: '', cost: known.value[name]?.plan.cost ?? 'action', spell: true, perDay: s.perDay ?? undefined, level: s.level }
  }))
}

// What the official rules (or an earlier reading) say their spells do
const known = ref<Record<string, { plan: ActionPlan, text: string, range: string }>>({})
const casterLevel = computed(() => {
  const b = props.p.statblock
  const said = (b?.traits ?? []).map(f => f.text.match(/(\d+)(?:st|nd|rd|th)-level spellcaster/i)?.[1]).find(Boolean)
  return Number(said) || (b?.cr?.includes('/') ? 1 : Number(b?.cr) || 1)
})
const spellList = computed(() => groups.value.find(g => g.key === 'spells')?.items.map(s => s.name).join('|') ?? '')
watch([spellList, casterLevel], async ([names, level]) => {
  if (!names) return
  known.value = await $fetch<typeof known.value>('/api/combat/spells' as string, { method: 'POST', body: { names: names.split('|'), casterLevel: level } }).catch(() => known.value)
}, { immediate: true })

// ---- Their numbers ----
function proficiency(): number {
  const cr = props.p.statblock?.cr
  if (!cr) return 2
  const n = cr.includes('/') ? 0 : Number(cr)
  return n >= 17 ? 6 : n >= 13 ? 5 : n >= 9 ? 4 : n >= 5 ? 3 : 2
}
/** To-hit: the "+6 to hit" in the text, their spell attack for spells, else best of Str/Dex + proficiency */
function hitBonus(choice: Choice | null, given: number): number {
  if (given) return given
  const fromText = choice?.text.match(/([+-]\s?\d+)\s*to hit/i)?.[1]
  if (fromText) return Number(fromText.replace(/\s/g, ''))
  const b = props.p.statblock
  if (choice?.spell || /spell attack/i.test(choice?.text ?? '')) return b?.spell_attack ?? (proficiency() + Math.max(mod(b?.int), mod(b?.wis), mod(b?.cha)))
  return proficiency() + Math.max(mod(b?.str), mod(b?.dex))
}

/** What someone makes a spell with: from their DC when it's written down */
const mental = computed(() => {
  const b = props.p.statblock
  return b?.spell_dc ? b.spell_dc - 8 - proficiency() : Math.max(mod(b?.int), mod(b?.wis), mod(b?.cha))
})
/** Their own numbers where the reading left a blank */
function fillIn(pl: ActionPlan, choice: Choice | null): ActionPlan {
  const copy: ActionPlan = JSON.parse(JSON.stringify(pl))
  for (const s of copy.steps) {
    if (s.kind === 'attack') s.bonus = hitBonus(choice, s.bonus)
    if (s.kind === 'save' && !s.dc) s.dc = props.p.statblock?.spell_dc ?? 8 + proficiency() + mental.value
    if (s.kind === 'heal') s.dice = s.dice.replace('+mod', mental.value ? fmt(mental.value) : '')
  }
  return copy
}
const inShort = computed(() => new Map(groups.value.flatMap(g => g.items).map((a) => {
  const pl = a.spell ? known.value[a.name]?.plan : planFromText(a.name, a.text, a.cost)
  return [a.name, pl ? fillIn(pl, a) : null]
})))
/** The numbers on a button: "+2 to hit", "1d4 bludgeoning" */
function factsOf(a: Choice): string[] {
  const facts = (inShort.value.get(a.name)?.steps ?? []).map(shortStep).filter(Boolean).slice(0, 3)
  return a.spell && a.level ? [t('encounters.guided.slotLevel', { n: a.level }), ...facts] : facts
}
function lookOf(a: Choice): { icon: string, color: string } {
  const all = inShort.value.get(a.name)?.steps ?? []
  const hurt = all.find(s => s.kind === 'damage')
  const look = hurt?.kind === 'damage' && hurt.type ? DAMAGE[hurt.type] : undefined
  if (look) return look
  if (all.some(s => s.kind === 'heal')) return { icon: 'mdi-heart-plus', color: '#3fa777' }
  if (a.spell) return { icon: 'mdi-auto-fix', color: '#9575cd' }
  return { icon: /multiattack/i.test(a.name) ? 'mdi-sword-cross' : a.cost === 'reaction' ? 'mdi-reply' : 'mdi-star-four-points', color: '#8a94a0' }
}

// ---- 1 → 2: picking ----
const plan = ref<ActionPlan | null>(null)
const picked = ref<Choice | null>(null)
const loadingName = ref('')
const targetIds = ref<number[]>([])
const castLevel = ref(1)
const editing = ref(false)

async function pick(a: Choice) {
  // Multiattack: hand out the attacks and open the attack it names
  if (/multiattack/i.test(a.name)) {
    const n = planFromText(a.name, a.text, 'action').attacks ?? 2
    saveState({ action: true, attacks_left: n })
    log(`${a.name} (${n})`, 'note')
    const named = (groups.value.find(g => g.key === 'actions')?.items ?? [])
      .filter(x => !/multiattack/i.test(x.name) && a.text.toLowerCase().includes(x.name.replace(/\s*\(.*\)/, '').toLowerCase()))
    if (named.length === 1) return pick(named[0]!)
    snackbarStore.info(t('encounters.guided.pickAttack', { n }))
    return
  }
  picked.value = a
  targetIds.value = []
  editing.value = false
  if (a.spell) {
    // From the rules; one of your own is read once with the AI, then kept for everyone
    if (known.value[a.name]) setPlan(known.value[a.name]!.plan)
    else await readWithAi(false)
    return
  }
  const fromText = planFromText(a.name, a.text, a.cost)
  const cached = await $fetch<ActionPlan | null>('/api/combat/read-action', { query: { name: a.name, text: a.text } }).catch(() => null)
  setPlan(cached ? { ...cached, cost: a.cost } : fromText)
}

function setPlan(pl: ActionPlan) {
  plan.value = fillIn(pl, picked.value)
  castLevel.value = pl.level || 1
}

async function readWithAi(force: boolean) {
  const a = picked.value
  if (!a) return
  loadingName.value = a.name
  try {
    const pl = await $fetch<ActionPlan>('/api/combat/read-action', { method: 'POST', body: { name: a.name, text: a.text, cost: a.cost, force } })
    setPlan(a.spell ? pl : { ...pl, cost: a.cost })
  }
  catch (e) {
    snackbarStore.error((e as { data?: { message?: string } }).data?.message || t('encounters.guided.aiFailed'))
    if (!plan.value) setPlan(planFromText(a.name, a.text, a.cost))
  }
  finally {
    loadingName.value = ''
  }
}

function custom() {
  picked.value = { name: t('encounters.guided.customName'), text: '', cost: 'action' }
  plan.value = { name: t('encounters.guided.customName'), cost: 'action', steps: [], source: 'text' }
  editing.value = true
}

function addStep(k: ActionStep['kind']) {
  if (!plan.value) return
  const s: Record<ActionStep['kind'], ActionStep> = {
    attack: { kind: 'attack', bonus: hitBonus(picked.value, 0) },
    save: { kind: 'save', ability: 'Dex', dc: props.p.statblock?.spell_dc ?? 10, half: false },
    damage: { kind: 'damage', dice: '1d6', type: null },
    heal: { kind: 'heal', dice: '1d8' },
    condition: { kind: 'condition', condition: 'Prone', rounds: null },
    note: { kind: 'note', text: '' },
  }
  plan.value.steps.push(s[k])
}

const castLevels = computed(() => {
  const min = plan.value?.level || 1
  const have = slotLevels.value.map(Number).filter(l => l >= min)
  return have.length ? have : [min]
})

const attackStep = computed(() => plan.value?.steps.find(s => s.kind === 'attack') as Extract<ActionStep, { kind: 'attack' }> | undefined)
const saveStep = computed(() => plan.value?.steps.find(s => s.kind === 'save') as Extract<ActionStep, { kind: 'save' }> | undefined)
const amountSteps = computed(() => (plan.value?.steps ?? []).filter(s => s.kind === 'damage' || s.kind === 'heal') as Array<Extract<ActionStep, { kind: 'damage' | 'heal' }>>)
const conditionSteps = computed(() => (plan.value?.steps ?? []).filter(s => s.kind === 'condition') as Array<Extract<ActionStep, { kind: 'condition' }>>)
/** Self-only things (a heal on yourself, a buff) don't need a target */
const needsTarget = computed(() => !!(attackStep.value || saveStep.value || amountSteps.value.some(s => s.kind === 'damage')))

function shortStep(s: ActionStep): string {
  if (s.kind === 'attack') return t('encounters.guided.sum.attack', { bonus: fmt(s.bonus) })
  if (s.kind === 'save') return t('encounters.guided.sum.save', { ability: s.ability, dc: s.dc, half: s.half ? t('encounters.guided.sum.half') : '' })
  if (s.kind === 'damage') return `${s.dice}${s.type ? ` ${s.type}` : ''}`
  if (s.kind === 'heal') return t('encounters.guided.sum.heal', { dice: s.dice })
  if (s.kind === 'condition') return s.rounds ? `${s.condition} (${s.rounds})` : s.condition
  return ''
}
const summary = computed(() => (plan.value?.steps ?? []).map(shortStep).filter(Boolean).join(' · '))
/** What matters about a target for this: AC, their save, and a damage type they shrug off */
function targetFacts(x: EncounterParticipant): string[] {
  const b = x.statblock
  const types = amountSteps.value.flatMap(s => (s.kind === 'damage' && s.type ? [s.type.toLowerCase()] : []))
  const shrugs = (list: string | null | undefined, key: string) => types.filter(ty => list?.toLowerCase().includes(ty)).map(ty => t(`encounters.guided.takes.${key}`, { type: ty }))
  return [
    b?.ac != null && !saveStep.value ? `AC ${b.ac}` : '',
    saveStep.value ? `${saveStep.value.ability} ${targetSave(x, saveStep.value.ability)}` : '',
    x.max_hp ? `${x.current_hp}/${x.max_hp} HP` : '',
    ...shrugs(b?.immunities, 'none'), ...shrugs(b?.resistances, 'half'), ...shrugs(b?.vulnerabilities, 'double'),
  ].filter(Boolean)
}

const targetOptions = computed(() => props.participants.filter(x => !x.in_reserve && (!x.kind || x.kind === 'normal') && x.combat_status !== 'absent'))
const targetGroups = computed(() => {
  const mine = sideOf(props.p)
  const enemy = (x: EncounterParticipant) => (mine === 'enemy' ? sideOf(x) === 'ally' : sideOf(x) === 'enemy')
  const friend = (x: EncounterParticipant) => (mine === 'enemy' ? sideOf(x) === 'enemy' : sideOf(x) === 'ally')
  const list = targetOptions.value
  return [
    { key: 'enemies', items: list.filter(x => enemy(x) && x.id !== props.p.id) },
    { key: 'allies', items: list.filter(x => friend(x) && x.id !== props.p.id) },
    { key: 'others', items: list.filter(x => !enemy(x) && !friend(x) && x.id !== props.p.id) },
    { key: 'self', items: list.filter(x => x.id === props.p.id) },
  ].filter(g => g.items.length)
})
const targets = computed(() => targetIds.value.map(id => props.participants.find(x => x.id === id)).filter(Boolean) as EncounterParticipant[])
function toggleTarget(id: number) {
  // One attack, one target: straight to the roll (Back undoes it)
  if (!editing.value && (plan.value?.targets ?? 1) === 1 && plan.value?.steps.some(s => s.kind === 'attack')) {
    targetIds.value = [id]
    start()
    return
  }
  targetIds.value = targetIds.value.includes(id) ? targetIds.value.filter(x => x !== id) : [...targetIds.value, id]
}

function targetSave(x: EncounterParticipant | undefined, ability: string): string {
  if (!x) return '?'
  const m = x.statblock?.saves?.match(new RegExp(`${ability}\\s*([+-]\\d+)`, 'i'))
  if (m) return m[1]!
  const score = (x.statblock as Record<string, unknown> | null | undefined)?.[ability.toLowerCase()] as number | undefined
  return score != null ? fmt(mod(score)) : '?'
}

// ---- 3: rolling it, with Back undoing each step ----
type Phase = 'attack' | 'save' | 'amount' | 'conditions'
const resolving = ref(false)
const phase = ref<Phase>('attack')
const targetIndex = ref(0)
const amountIndex = ref(0)
const amount = ref<number | undefined>()
const crit = ref(false)
const halved = ref(false)
const skipConditions = ref(false)
const currentTarget = computed(() => targets.value[targetIndex.value] ?? props.p)
const amountStep = computed(() => amountSteps.value[amountIndex.value])
const amountIsHeal = computed(() => amountStep.value?.kind === 'heal')

interface Snap { phase: Phase, targetIndex: number, amountIndex: number, crit: boolean, halved: boolean, skipConditions: boolean, amount: number | undefined }
interface Undo { snap: Snap | null, undo: () => Promise<void> | void }
const history = ref<Undo[]>([])
const snap = (): Snap => ({ phase: phase.value, targetIndex: targetIndex.value, amountIndex: amountIndex.value, crit: crit.value, halved: halved.value, skipConditions: skipConditions.value, amount: amount.value })
function push(undo: Undo['undo'] = () => {}) {
  history.value.push({ snap: snap(), undo })
}

async function back() {
  const h = history.value.pop()
  if (!h) return
  await h.undo()
  if (!h.snap) {
    // Back past the first roll: return to the targets
    resolving.value = false
    return
  }
  phase.value = h.snap.phase
  targetIndex.value = h.snap.targetIndex
  amountIndex.value = h.snap.amountIndex
  crit.value = h.snap.crit
  halved.value = h.snap.halved
  skipConditions.value = h.snap.skipConditions
  amount.value = h.snap.amount
}

// The running log
function log(text: string, kind: string) {
  return encounterStore.addLog({ actor: fullName(props.p), text, kind })
}

async function start() {
  if (!plan.value) return
  // Pay for it: action / bonus / reaction / legendary, slot, use, concentration (Back gives it all back)
  const before = { turn_state: props.p.turn_state ?? null, boss: props.p.boss ?? null, resources: props.p.resources ?? null }
  const concBefore = props.p.concentration ?? null
  const u: Partial<TurnState> = {}
  if (plan.value.cost === 'action') {
    if (state.value.attacks_left > 0 && attackStep.value) u.attacks_left = state.value.attacks_left - 1
    else u.action = true
  }
  if (plan.value.cost === 'bonus') u.bonus = true
  if (plan.value.cost === 'reaction') u.reaction = true
  const updates: Partial<EncounterParticipant> = {}
  if (Object.keys(u).length) updates.turn_state = { ...state.value, ...u }
  if (plan.value.cost === 'legendary' && props.p.boss) updates.boss = { ...props.p.boss, actions_used: Math.min(props.p.boss.actions_max, props.p.boss.actions_used + 1) }
  const r: CombatResources = JSON.parse(JSON.stringify(res.value))
  const lvl = String(castLevel.value)
  if (plan.value.level && r.slots[lvl]) r.slots[lvl]!.used = Math.min(r.slots[lvl]!.max, r.slots[lvl]!.used + 1)
  const useKey = picked.value?.name.replace(/\s*\(.*\)/, '') ?? ''
  if (r.uses[useKey]) r.uses[useKey]!.used = Math.min(r.uses[useKey]!.max, r.uses[useKey]!.used + 1)
  updates.resources = r
  emit('update', updates)
  const usesConc = !!plan.value.concentration
  if (usesConc) {
    const ended = await encounterStore.setConcentration(props.p.id, plan.value.name)
    if (ended.length) snackbarStore.info(t('encounters.combat.effectsEnded', { list: ended.join(', ') }))
  }
  const names = targets.value.map(fullName).join(', ')
  const logId = log(`${plan.value.name}${names ? ` → ${names}` : ''}${plan.value.level ? ` (lvl ${castLevel.value})` : ''}`, plan.value.level != null ? 'spell' : 'action')
  history.value = [{
    snap: null,
    undo: async () => {
      emit('patch', props.p.id, before)
      if (usesConc) await encounterStore.updateParticipant(props.encounterId, props.p.id, { concentration: concBefore })
      if (logId) encounterStore.removeLog(logId)
    },
  }]
  if (!plan.value.steps.some(s => s.kind !== 'note')) return reset()
  resolving.value = true
  targetIndex.value = 0
  startTarget()
}

function startTarget() {
  crit.value = false
  halved.value = false
  skipConditions.value = false
  amountIndex.value = 0
  if (attackStep.value && targets.value.length) phase.value = 'attack'
  else if (saveStep.value && targets.value.length) phase.value = 'save'
  else goAmount()
}

function attackResult(r: 'hit' | 'miss' | 'crit') {
  const x = currentTarget.value
  const id = log(`→ ${fullName(x)}: ${t(`encounters.guided.${r}`)}`, r === 'miss' ? 'miss' : 'hit')
  push(() => {
    if (id) encounterStore.removeLog(id)
  })
  if (r === 'miss') return finishTarget()
  crit.value = r === 'crit'
  if (saveStep.value) phase.value = 'save'
  else goAmount()
}

function saveResult(passed: boolean) {
  const x = currentTarget.value
  const id = log(`→ ${fullName(x)}: ${saveStep.value?.ability} save ${passed ? t('encounters.combat.passed') : t('encounters.combat.failed')}`, passed ? 'miss' : 'hit')
  push(() => {
    if (id) encounterStore.removeLog(id)
  })
  if (passed && !saveStep.value?.half) return finishTarget()
  halved.value = passed
  skipConditions.value = passed
  goAmount()
}

function goAmount() {
  if (amountSteps.value.length) {
    phase.value = 'amount'
    rollAmount()
  }
  else goConditions()
}

function rollAmount() {
  const dice = amountStep.value?.dice
  if (!dice) return
  let total = rollDice(dice)
  if (crit.value) total += rollDice(dice.replace(/[+-]\d+$/, ''))
  amount.value = halved.value ? Math.floor(total / 2) : total
}

function applyAmount() {
  const x = currentTarget.value
  const n = amount.value ?? 0
  if (n > 0) {
    const before = { current_hp: x.current_hp, temp_hp: x.temp_hp, combat_status: x.combat_status ?? 'active', death_saves: x.death_saves ?? null, ...(x.form ? { form: x.form } : {}) }
    if (amountIsHeal.value) emit('heal', x.id, n)
    else emit('damage', x.id, n)
    const step = amountStep.value
    const type = step && step.kind === 'damage' && step.type ? ` ${step.type}` : ''
    const id = log(`→ ${fullName(x)}: ${amountIsHeal.value ? `+${n} HP` : `${n}${type} damage`}`, amountIsHeal.value ? 'heal' : 'damage')
    push(() => {
      emit('patch', x.id, before)
      if (id) encounterStore.removeLog(id)
    })
  }
  else push()
  nextAmount()
}
function skipAmount() {
  push()
  nextAmount()
}
function nextAmount() {
  if (amountIndex.value < amountSteps.value.length - 1) {
    amountIndex.value++
    rollAmount()
    return
  }
  goConditions()
}

function goConditions() {
  if (conditionSteps.value.length && !skipConditions.value) phase.value = 'conditions'
  else finishTarget()
}

async function applyCondition(c: Extract<ActionStep, { kind: 'condition' }>) {
  const x = currentTarget.value
  const def = CONDITIONS.find(d => d.name.toLowerCase() === c.condition.toLowerCase())
  const created = await encounterStore.addEffect(props.encounterId, x.id, {
    name: def?.name ?? c.condition,
    icon: def?.icon ?? null,
    duration_type: c.rounds ? 'rounds' : 'infinite',
    duration_rounds: c.rounds ?? null,
    source_participant_id: plan.value?.concentration ? props.p.id : null,
  })
  const id = log(`→ ${fullName(x)}: ${def?.name ?? c.condition}`, 'condition')
  push(async () => {
    if (created) await encounterStore.removeEffect(props.encounterId, x.id, created.id)
    if (id) encounterStore.removeLog(id)
  })
}

function finishTarget() {
  if (targetIndex.value < targets.value.length - 1) {
    push()
    targetIndex.value++
    startTarget()
    return
  }
  reset()
}

function reset() {
  plan.value = null
  picked.value = null
  resolving.value = false
  targetIds.value = []
  amount.value = undefined
  editing.value = false
  history.value = []
}

// The one line that says what to do now
const hint = computed(() => {
  const x = currentTarget.value
  if (!resolving.value) return needsTarget.value ? t('encounters.guided.hints.targets') : t('encounters.guided.hints.noTarget')
  if (phase.value === 'attack' && attackStep.value) return t('encounters.guided.hints.attack', { bonus: fmt(attackStep.value.bonus), ac: x.statblock?.ac ?? '?' })
  if (phase.value === 'save' && saveStep.value) return t('encounters.guided.hints.save', { name: fullName(x), ability: saveStep.value.ability, bonus: targetSave(x, saveStep.value.ability), dc: saveStep.value.dc })
  if (phase.value === 'amount') return t(amountIsHeal.value ? 'encounters.guided.hints.heal' : 'encounters.guided.hints.damage', { dice: amountStep.value?.dice ?? '', extra: [crit.value ? t('encounters.guided.hints.crit') : '', halved.value ? t('encounters.guided.hints.half') : ''].filter(Boolean).join(', ') })
  return t('encounters.guided.hints.conditions', { name: fullName(x) })
})

// New person: start clean
watch(() => props.p.id, reset)
</script>

<style scoped>
.guided {
  border-width: 2px;
}
.pip {
  cursor: pointer;
}
.left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
}
.left__one {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px 6px 10px;
  margin-right: -6px;
  font-size: 14.5px;
  font-weight: 600;
  border-radius: 18px;
  color: rgb(var(--v-theme-surface));
  background: var(--c);
  cursor: pointer;
}
.left__one--used {
  color: inherit;
  font-weight: 500;
  background: rgba(var(--v-theme-on-surface), 0.07);
  opacity: 0.55;
}
.left__move,
.left__dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 14.5px;
}
.left__move input {
  width: 38px;
  padding: 3px 5px;
  font-size: 16px;
  font-weight: 700;
  text-align: right;
  border-radius: 6px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  appearance: textfield;
}
.left__move input::-webkit-inner-spin-button {
  display: none;
}
.left__dots {
  font-weight: 600;
}
.left__add {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-left: -8px;
  border-radius: 50%;
  opacity: 0.6;
  cursor: pointer;
}
.left__add:hover {
  opacity: 1;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.groups {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 14px 26px;
  margin-top: 16px;
}
.group h4 {
  margin-bottom: 6px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--c);
}
.group__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.do,
.aim {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 6px 15px 6px 8px;
  text-align: left;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  cursor: pointer;
  transition: background 0.15s;
}
.do:hover,
.do:focus-visible,
.aim:hover {
  background: rgba(var(--v-theme-on-surface), 0.13);
}
.do--spent {
  opacity: 0.45;
}
.do--busy {
  animation: busy 0.8s ease-in-out infinite alternate;
}
@keyframes busy {
  to { opacity: 0.4; }
}
.do__icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  color: var(--i);
  background: color-mix(in srgb, var(--i) 20%, transparent);
}
.do__text {
  display: grid;
  line-height: 1.25;
}
.do__text strong {
  font-size: 15.5px;
}
.do__text small {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  font-size: 13.5px;
  opacity: 0.85;
}
.do__full {
  white-space: pre-line;
}
.do--custom {
  gap: 6px;
  padding: 6px 14px;
  font-size: 14px;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.28);
  background: none;
}
.aim--on {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 32%, transparent);
  outline: 2px solid rgb(var(--v-theme-primary));
}
.ask {
  margin-bottom: 10px;
  font-size: 16px;
}
.summary {
  font-size: 15px;
  font-weight: 600;
}
.step-row {
  flex-wrap: wrap;
}
.step-note {
  max-width: 520px;
}
</style>
