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

      <!-- What's left this turn: greyed when used, still clickable -->
      <div class="d-flex align-center flex-wrap ga-2 mb-3">
        <v-chip
          v-for="pill in pills"
          :key="pill.key"
          :variant="pill.used ? 'outlined' : 'flat'"
          :color="pill.used ? 'grey' : pill.color"
          :prepend-icon="pill.icon"
          @click="togglePill(pill.key)"
        >
          {{ $t(`encounters.guided.${pill.key}`) }}
        </v-chip>
        <v-chip v-if="state.attacks_left > 0" color="red-darken-1" variant="flat" prepend-icon="mdi-sword">
          {{ $t('encounters.guided.attacksLeft', { n: state.attacks_left }) }}
        </v-chip>
        <div class="d-flex align-center ga-1">
          <v-icon size="18">mdi-shoe-print</v-icon>
          <v-text-field
            :model-value="state.moved"
            type="number"
            min="0"
            step="5"
            density="compact"
            variant="outlined"
            hide-details
            :suffix="speed ? `/ ${speed} ft` : 'ft'"
            style="width: 130px;"
            @change="(e: Event) => saveState({ moved: Number((e.target as HTMLInputElement).value) || 0 })"
          />
        </div>
        <v-spacer />
        <v-btn v-if="isTurn !== false" color="primary" variant="flat" prepend-icon="mdi-skip-next" @click="emit('endTurn')">{{ $t('encounters.guided.endTurn') }}</v-btn>
      </div>

      <!-- Spell slots and limited uses -->
      <div v-if="slotLevels.length || useKeys.length" class="d-flex align-center flex-wrap ga-3 mb-3">
        <div v-for="lvl in slotLevels" :key="lvl" class="d-flex align-center ga-1">
          <span class="text-body-small">{{ $t('encounters.guided.slotLevel', { n: lvl }) }}</span>
          <v-icon
            v-for="n in res.slots[lvl]!.max"
            :key="n"
            size="18"
            class="pip"
            :color="n <= res.slots[lvl]!.max - res.slots[lvl]!.used ? 'purple-lighten-2' : 'grey'"
            @click="spendSlot(lvl, n <= res.slots[lvl]!.max - res.slots[lvl]!.used ? 1 : -1)"
          >
            {{ n <= res.slots[lvl]!.max - res.slots[lvl]!.used ? 'mdi-circle' : 'mdi-circle-outline' }}
          </v-icon>
        </div>
        <div v-for="k in useKeys" :key="k" class="d-flex align-center ga-1">
          <span class="text-body-small">{{ k }}</span>
          <v-icon
            v-for="n in res.uses[k]!.max"
            :key="n"
            size="16"
            class="pip"
            :color="n <= res.uses[k]!.max - res.uses[k]!.used ? 'teal' : 'grey'"
            @click="spendUse(k, n <= res.uses[k]!.max - res.uses[k]!.used ? 1 : -1)"
          >
            {{ n <= res.uses[k]!.max - res.uses[k]!.used ? 'mdi-square-rounded' : 'mdi-square-rounded-outline' }}
          </v-icon>
        </div>
        <v-btn size="x-small" variant="text" prepend-icon="mdi-plus" @click="addSlotLevel">{{ $t('encounters.guided.addSlots') }}</v-btn>
      </div>
      <v-btn v-else size="x-small" variant="text" prepend-icon="mdi-plus" class="mb-2" @click="addSlotLevel">{{ $t('encounters.guided.addSlots') }}</v-btn>

      <!-- Step 1: pick what they do -->
      <template v-if="!plan">
        <div v-for="group in groups" :key="group.key" class="mb-2">
          <div class="text-body-small text-medium-emphasis mb-1">{{ $t(`encounters.guided.group.${group.key}`) }}</div>
          <div class="d-flex flex-wrap ga-1">
            <v-btn
              v-for="a in group.items"
              :key="a.name"
              size="small"
              :variant="isSpent(a.cost) ? 'outlined' : 'tonal'"
              :color="isSpent(a.cost) ? 'grey' : group.color"
              :loading="loadingName === a.name"
              @click="pick(a)"
            >
              {{ a.name }}
            </v-btn>
          </div>
        </div>
        <v-btn size="small" variant="text" prepend-icon="mdi-plus" @click="custom">{{ $t('encounters.guided.custom') }}</v-btn>
      </template>

      <!-- Step 2: who, and check the steps -->
      <template v-else-if="!resolving">
        <div class="d-flex align-center ga-2 mb-2">
          <span class="text-headline-small">{{ plan.name }}</span>
          <v-chip size="x-small" variant="tonal">{{ $t(`encounters.guided.${plan.cost === 'legendary' ? 'legendary' : plan.cost}`) }}</v-chip>
          <v-chip v-if="plan.concentration" size="x-small" color="purple-lighten-2" variant="tonal" prepend-icon="mdi-head-flash">{{ $t('encounters.guided.conc') }}</v-chip>
          <v-chip v-if="plan.source === 'ai'" size="x-small" variant="tonal" prepend-icon="mdi-robot-outline">{{ $t('encounters.guided.readByAi') }}</v-chip>
          <v-spacer />
          <v-btn size="small" variant="text" prepend-icon="mdi-robot-outline" :loading="loadingName === plan.name" @click="readWithAi(true)">{{ $t('encounters.guided.aiRead') }}</v-btn>
          <v-btn size="small" variant="text" icon="mdi-close" @click="reset" />
        </div>

        <!-- Spell level to cast at -->
        <div v-if="plan.level" class="d-flex align-center ga-2 mb-2">
          <span class="text-body-medium">{{ $t('encounters.guided.castAt') }}</span>
          <v-btn-toggle v-model="castLevel" density="compact" variant="outlined" mandatory divided>
            <v-btn v-for="l in castLevels" :key="l" :value="l" size="small">{{ l }}</v-btn>
          </v-btn-toggle>
        </div>

        <!-- The steps, editable -->
        <div class="mb-2">
          <div v-for="(s, i) in plan.steps" :key="i" class="d-flex align-center ga-2 mb-1 step-row">
            <v-icon size="18">{{ STEP_ICONS[s.kind] }}</v-icon>
            <template v-if="s.kind === 'attack'">
              <span>{{ $t('encounters.guided.attackRoll') }}</span>
              <v-text-field v-model.number="s.bonus" type="number" density="compact" variant="outlined" hide-details prefix="+" style="max-width: 90px;" />
            </template>
            <template v-else-if="s.kind === 'save'">
              <v-select v-model="s.ability" :items="['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']" density="compact" variant="outlined" hide-details style="max-width: 90px;" />
              <span>{{ $t('encounters.guided.save') }} DC</span>
              <v-text-field v-model.number="s.dc" type="number" density="compact" variant="outlined" hide-details style="max-width: 80px;" :placeholder="String(attackerDc ?? '')" />
              <v-checkbox v-model="s.half" :label="$t('encounters.guided.halfOnSave')" density="compact" hide-details />
            </template>
            <template v-else-if="s.kind === 'damage' || s.kind === 'heal'">
              <span>{{ s.kind === 'heal' ? $t('encounters.heal') : $t('encounters.damage') }}</span>
              <v-text-field v-model="s.dice" density="compact" variant="outlined" hide-details style="max-width: 110px;" />
              <v-text-field v-if="s.kind === 'damage'" v-model="s.type" density="compact" variant="outlined" hide-details :placeholder="$t('encounters.guided.type')" style="max-width: 120px;" />
            </template>
            <template v-else-if="s.kind === 'condition'">
              <v-combobox v-model="s.condition" :items="CONDITIONS.map(c => c.name).concat(['Banished'])" density="compact" variant="outlined" hide-details style="max-width: 170px;" />
              <v-text-field v-model.number="s.rounds" type="number" density="compact" variant="outlined" hide-details :placeholder="$t('encounters.rounds')" style="max-width: 90px;" />
            </template>
            <template v-else>
              <span class="text-body-small step-note">{{ s.text }}</span>
            </template>
            <v-btn size="x-small" variant="text" icon="mdi-close" @click="plan.steps.splice(i, 1)" />
          </div>
          <v-menu>
            <template #activator="{ props: mp }">
              <v-btn v-bind="mp" size="x-small" variant="text" prepend-icon="mdi-plus">{{ $t('encounters.guided.addStep') }}</v-btn>
            </template>
            <v-list density="compact">
              <v-list-item v-for="k in ADDABLE" :key="k" :prepend-icon="STEP_ICONS[k]" :title="$t(`encounters.guided.step.${k}`)" @click="addStep(k)" />
            </v-list>
          </v-menu>
          <v-checkbox v-model="plan.concentration" :label="$t('encounters.guided.needsConc')" density="compact" hide-details />
        </div>

        <!-- Targets: attacker and target side by side -->
        <div class="text-body-medium font-weight-medium mb-1">{{ $t('encounters.guided.targets') }}</div>
        <div class="d-flex flex-wrap ga-1 mb-3">
          <v-chip
            v-for="t in targetOptions"
            :key="t.id"
            size="small"
            :variant="targetIds.includes(t.id) ? 'flat' : 'outlined'"
            :color="targetIds.includes(t.id) ? 'red-darken-1' : undefined"
            @click="toggleTarget(t.id)"
          >
            <v-avatar start>
              <v-img v-if="t.entity_image" :src="`/uploads/${t.entity_image}`" />
            </v-avatar>
            {{ fullName(t) }}
          </v-chip>
        </div>
        <div v-if="targets.length" class="vs-grid mb-3">
          <EncountersEncounterMiniCard :p="p" />
          <v-icon size="28" class="align-self-center">mdi-arrow-right-bold</v-icon>
          <div class="d-flex flex-column ga-2">
            <EncountersEncounterMiniCard v-for="t in targets" :key="t.id" :p="t" :save-ability="saveStep?.ability" />
          </div>
        </div>

        <div class="d-flex ga-2">
          <v-spacer />
          <v-btn variant="text" @click="reset">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" prepend-icon="mdi-lock" @click="lockIn">{{ $t('encounters.guided.lockIn') }}</v-btn>
        </div>
      </template>

      <!-- Step 3: walk through it, one target at a time -->
      <template v-else>
        <div class="text-headline-small mb-1">{{ plan.name }}<span v-if="currentTarget"> → {{ fullName(currentTarget) }}</span></div>
        <div class="text-body-small text-medium-emphasis mb-3">{{ $t('encounters.guided.targetOf', { n: targetIndex + 1, total: Math.max(1, targets.length) }) }}</div>

        <template v-if="phase === 'attack' && attackStep">
          <div class="text-body-large mb-2">
            {{ $t('encounters.guided.rollAttack', { bonus: fmt(attackStep.bonus || (p.statblock?.spell_attack ?? 0)), ac: currentTarget?.statblock?.ac ?? '?' }) }}
          </div>
          <div class="d-flex ga-2">
            <v-btn color="error" variant="tonal" @click="attackResult('miss')">{{ $t('encounters.guided.miss') }}</v-btn>
            <v-btn color="success" variant="flat" @click="attackResult('hit')">{{ $t('encounters.guided.hit') }}</v-btn>
            <v-btn color="amber-darken-2" variant="flat" @click="attackResult('crit')">{{ $t('encounters.guided.crit') }}</v-btn>
          </div>
        </template>

        <template v-else-if="phase === 'save' && saveStep">
          <div class="text-body-large mb-2">
            {{ $t('encounters.guided.rollSave', { name: currentTarget ? fullName(currentTarget) : '', ability: saveStep.ability, dc: saveStep.dc || attackerDc || '?', bonus: targetSave(currentTarget, saveStep.ability) }) }}
          </div>
          <div class="d-flex ga-2">
            <v-btn color="success" variant="tonal" @click="saveResult(true)">{{ $t('encounters.combat.passed') }}</v-btn>
            <v-btn color="error" variant="flat" @click="saveResult(false)">{{ $t('encounters.combat.failed') }}</v-btn>
          </div>
        </template>

        <template v-else-if="phase === 'amount'">
          <div class="text-body-large mb-2">
            {{ amountIsHeal ? $t('encounters.guided.howMuchHeal') : $t('encounters.guided.howMuchDamage') }}
            <span class="text-medium-emphasis">({{ amountDice }}{{ crit ? ' ×2 dice' : '' }}{{ halved ? ', half' : '' }})</span>
          </div>
          <div class="d-flex align-center ga-2">
            <v-text-field v-model.number="amount" type="number" min="0" density="compact" variant="outlined" hide-details autofocus style="max-width: 110px;" @keydown.enter="applyAmount" />
            <v-btn variant="tonal" prepend-icon="mdi-dice-multiple" @click="rollAmount">{{ $t('encounters.roll') }}</v-btn>
            <v-btn :color="amountIsHeal ? 'success' : 'error'" variant="flat" @click="applyAmount">{{ $t('encounters.guided.apply') }}</v-btn>
            <v-btn variant="text" @click="nextPhase">{{ $t('encounters.guided.skip') }}</v-btn>
          </div>
        </template>

        <template v-else-if="phase === 'conditions'">
          <div class="text-body-large mb-2">{{ $t('encounters.guided.applyConditions') }}</div>
          <div class="d-flex flex-wrap ga-2">
            <v-btn v-for="c in conditionSteps" :key="c.condition" color="deep-orange" variant="tonal" @click="applyCondition(c)">
              {{ c.condition }}<span v-if="c.rounds">&nbsp;({{ c.rounds }})</span>
            </v-btn>
            <v-btn variant="text" @click="nextTarget">{{ $t('encounters.guided.next') }}</v-btn>
          </div>
        </template>
      </template>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import type { CombatResources, EncounterParticipant, TurnState } from '~~/types/encounter'
import type { ActionCost, ActionPlan, ActionStep } from '~~/types/action-steps'
import { planFromText, rollDice, slotsFromText, spellNames } from '~~/types/action-steps'
import { CONDITIONS } from '~~/types/combat-conditions'

const { t } = useI18n()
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
  damage: [participantId: number, amount: number]
  heal: [participantId: number, amount: number]
}>()

const STEP_ICONS: Record<ActionStep['kind'], string> = { attack: 'mdi-sword', save: 'mdi-shield-half-full', damage: 'mdi-water', heal: 'mdi-heart-plus', condition: 'mdi-tag', note: 'mdi-note-text-outline' }
const ADDABLE: ActionStep['kind'][] = ['attack', 'save', 'damage', 'heal', 'condition']
const CANT_ACT = ['Incapacitated', 'Stunned', 'Paralyzed', 'Unconscious', 'Petrified', 'Banished']

const fullName = (x: EncounterParticipant) => (x.duplicate_index > 0 ? `${x.display_name} #${x.duplicate_index + 1}` : x.display_name)
const fmt = (n: number) => (n >= 0 ? `+${n}` : String(n))

// ---- This turn's state ----
const EMPTY_STATE: TurnState = { action: false, bonus: false, reaction: false, moved: 0, attacks_left: 0 }
const state = computed<TurnState>(() => ({ ...EMPTY_STATE, ...(props.p.turn_state ?? {}) }))
function saveState(u: Partial<TurnState>) {
  emit('update', { turn_state: { ...state.value, ...u } })
}
const pills = computed(() => [
  { key: 'action' as const, icon: 'mdi-sword', color: 'red-darken-1', used: state.value.action },
  { key: 'bonus' as const, icon: 'mdi-flash', color: 'orange-darken-2', used: state.value.bonus },
  { key: 'reaction' as const, icon: 'mdi-reply', color: 'blue', used: state.value.reaction },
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
const res = computed<CombatResources>(() => {
  if (props.p.resources) return props.p.resources
  const text = [...(props.p.statblock?.traits ?? []), ...(props.p.statblock?.actions ?? [])].map(f => `${f.name} ${f.text}`).join('\n')
  const uses: CombatResources['uses'] = {}
  for (const f of [...(props.p.statblock?.actions ?? []), ...(props.p.statblock?.bonus_actions ?? []), ...(props.p.statblock?.traits ?? [])]) {
    const m = `${f.name} ${f.text}`.match(/\((\d+)\s*\/\s*(?:day|short rest|long rest)\)|(\d+)\s*uses?\s*per/i)
    if (m) uses[f.name.replace(/\s*\(.*\)/, '')] = { max: Number(m[1] ?? m[2]), used: 0 }
  }
  // "3/day each: hold person, spiritual weapon" → 3 uses of each
  for (const g of groups.value) for (const a of g.items) if (a.perDay && !uses[a.name]) uses[a.name] = { max: a.perDay, used: 0 }
  return { slots: slotsFromText(text), uses }
})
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
interface Choice { name: string, text: string, cost: ActionCost, spell?: boolean, perDay?: number }
const groups = computed(() => {
  const b = props.p.statblock
  const isSpellList = (n: string) => /^(spells?|cantrips?)\b/i.test(n) || /^spells?\s*\(/i.test(n)
  const feats = (list: Array<{ name: string, text: string }> | undefined, cost: ActionCost): Choice[] =>
    (list ?? []).filter(f => !isSpellList(f.name)).map(f => ({ name: f.name, text: f.text, cost }))
  const spellTexts = [...(b?.actions ?? []), ...(b?.traits ?? [])].filter(f => isSpellList(f.name) || /spellcasting/i.test(f.name))
  const spells = [...new Map(spellTexts.flatMap(f => spellsIn(f.text, isSpellList(f.name))).map(x => [x.name.toLowerCase(), x])).values()]
  return [
    { key: 'actions', color: 'red-darken-1', items: feats(b?.actions, 'action') },
    { key: 'bonus', color: 'orange-darken-2', items: feats(b?.bonus_actions, 'bonus') },
    { key: 'reactions', color: 'blue', items: [...feats(b?.reactions, 'reaction'), { name: t('encounters.guided.opportunity'), text: 'Melee attack', cost: 'reaction' as ActionCost }] },
    { key: 'legendary', color: 'amber-darken-2', items: feats(b?.legendary, 'legendary') },
    { key: 'spells', color: 'purple-lighten-2', items: spells },
  ].filter(g => g.items.length)
})

/**
 * Spells out of a Spellcasting trait or a Spells line:
 * "Wisdom (spell save DC 15). At will: sacred flame (2d8), command. 3/day each: hold person, spiritual weapon."
 * Sections like "At will:", "3/day each:", "Cantrips:", "1st level (4 slots):" start the lists;
 * a sentence after the list ("Only one of … at a time.") is left out.
 */
function spellsIn(text: string, plainList: boolean): Choice[] {
  const label = /(at will|\d+\s*\/\s*day(?:\s*each)?|cantrips?(?:\s*\([^)]*\))?|\d+(?:st|nd|rd|th)[- ]level(?:\s*\([^)]*\))?|\d+(?:st|nd|rd|th)(?:\s*\([^)]*\))?)\s*:/gi
  const marks = [...text.matchAll(label)]
  const sections: Array<{ label: string, body: string }> = marks.length
    ? marks.map((m, i) => ({ label: m[1]!, body: text.slice(m.index! + m[0].length, marks[i + 1]?.index ?? text.length) }))
    : (plainList ? [{ label: '', body: text }] : [])
  return sections.flatMap(({ label: l, body }) => {
    // Stop at the end of the list: ". Capital" starts a new sentence
    const list = body.split(/\.\s+(?=[A-Z])/)[0]!
    const perDay = l.match(/(\d+)\s*\/\s*day/i)?.[1]
    return spellNames(list).map(n => ({ name: n.charAt(0).toUpperCase() + n.slice(1), text: '', cost: 'action' as ActionCost, spell: true, perDay: perDay ? Number(perDay) : undefined }))
  })
}

// ---- Picking and checking ----
const plan = ref<ActionPlan | null>(null)
const picked = ref<Choice | null>(null)
const loadingName = ref('')
const targetIds = ref<number[]>([])
const castLevel = ref(1)
const attackerDc = computed(() => props.p.statblock?.spell_dc ?? null)

async function pick(a: Choice) {
  picked.value = a
  targetIds.value = []
  if (a.spell) {
    // Spells by name: read once with the AI, then kept for everyone
    const cached = await $fetch<ActionPlan | null>('/api/combat/read-action', { query: { name: a.name, text: '' } }).catch(() => null)
    if (cached) setPlan(cached)
    else await readWithAi(false)
    return
  }
  const fromText = planFromText(a.name, a.text, a.cost)
  // Multi-part text the parser can't follow: try a saved AI reading first
  const cached = await $fetch<ActionPlan | null>('/api/combat/read-action', { query: { name: a.name, text: a.text } }).catch(() => null)
  setPlan(cached ? { ...cached, cost: a.cost } : fromText)
}

function setPlan(pl: ActionPlan) {
  plan.value = JSON.parse(JSON.stringify(pl))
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
}

function addStep(k: ActionStep['kind']) {
  if (!plan.value) return
  const s: Record<ActionStep['kind'], ActionStep> = {
    attack: { kind: 'attack', bonus: props.p.statblock?.spell_attack ?? 0 },
    save: { kind: 'save', ability: 'Dex', dc: attackerDc.value ?? 10, half: false },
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

const targetOptions = computed(() => props.participants.filter(x => !x.in_reserve && (!x.kind || x.kind === 'normal') && x.combat_status !== 'absent'))
const targets = computed(() => targetIds.value.map(id => props.participants.find(x => x.id === id)).filter(Boolean) as EncounterParticipant[])
function toggleTarget(id: number) {
  targetIds.value = targetIds.value.includes(id) ? targetIds.value.filter(x => x !== id) : [...targetIds.value, id]
}

const attackStep = computed(() => plan.value?.steps.find(s => s.kind === 'attack') as Extract<ActionStep, { kind: 'attack' }> | undefined)
const saveStep = computed(() => plan.value?.steps.find(s => s.kind === 'save') as Extract<ActionStep, { kind: 'save' }> | undefined)
const amountSteps = computed(() => (plan.value?.steps ?? []).filter(s => s.kind === 'damage' || s.kind === 'heal') as Array<Extract<ActionStep, { kind: 'damage' | 'heal' }>>)
const conditionSteps = computed(() => (plan.value?.steps ?? []).filter(s => s.kind === 'condition') as Array<Extract<ActionStep, { kind: 'condition' }>>)

function targetSave(x: EncounterParticipant | undefined, ability: string): string {
  if (!x) return '?'
  const m = x.statblock?.saves?.match(new RegExp(`${ability}\\s*([+-]\\d+)`, 'i'))
  if (m) return m[1]!
  const score = (x.statblock as Record<string, unknown> | null | undefined)?.[ability.toLowerCase()] as number | undefined
  return score != null ? fmt(Math.floor((score - 10) / 2)) : '?'
}

// ---- Walking through it ----
const resolving = ref(false)
type Phase = 'attack' | 'save' | 'amount' | 'conditions'
const phase = ref<Phase>('attack')
const targetIndex = ref(0)
const amountIndex = ref(0)
const amount = ref<number | undefined>()
const crit = ref(false)
const halved = ref(false)
const currentTarget = computed(() => targets.value[targetIndex.value] ?? (targets.value.length ? undefined : props.p))
const amountStep = computed(() => amountSteps.value[amountIndex.value])
const amountIsHeal = computed(() => amountStep.value?.kind === 'heal')
const amountDice = computed(() => amountStep.value?.dice ?? '')

async function lockIn() {
  if (!plan.value) return
  // Pay for it up front: action / bonus / reaction / legendary, slot, concentration
  const u: Partial<TurnState> = {}
  if (plan.value.cost === 'action') {
    if (plan.value.attacks) {
      u.action = true
      u.attacks_left = plan.value.attacks
    }
    else if (state.value.attacks_left > 0 && attackStep.value) u.attacks_left = state.value.attacks_left - 1
    else u.action = true
  }
  if (plan.value.cost === 'bonus') u.bonus = true
  if (plan.value.cost === 'reaction') u.reaction = true
  if (Object.keys(u).length) saveState(u)
  if (plan.value.cost === 'legendary' && props.p.boss) {
    emit('update', { boss: { ...props.p.boss, actions_used: Math.min(props.p.boss.actions_max, props.p.boss.actions_used + 1) } })
  }
  if (plan.value.level && res.value.slots[String(castLevel.value)]) spendSlot(String(castLevel.value), 1)
  if (picked.value && res.value.uses[picked.value.name.replace(/\s*\(.*\)/, '')]) spendUse(picked.value.name.replace(/\s*\(.*\)/, ''), 1)
  if (plan.value.concentration) {
    if (props.p.concentration) snackbarStore.info(t('encounters.guided.concReplaced', { old: props.p.concentration }))
    const ended = await encounterStore.setConcentration(props.p.id, plan.value.name)
    if (ended.length) snackbarStore.info(t('encounters.combat.effectsEnded', { list: ended.join(', ') }))
  }
  // Multiattack just hands out attacks
  if (plan.value.attacks || !plan.value.steps.some(s => s.kind !== 'note')) {
    reset()
    return
  }
  resolving.value = true
  targetIndex.value = 0
  startTarget()
}

function startTarget() {
  crit.value = false
  halved.value = false
  amountIndex.value = 0
  if (attackStep.value) phase.value = 'attack'
  else if (saveStep.value) phase.value = 'save'
  else goAmount()
}

function attackResult(r: 'hit' | 'miss' | 'crit') {
  if (r === 'miss') return nextTarget()
  crit.value = r === 'crit'
  if (saveStep.value) phase.value = 'save'
  else goAmount()
}

function saveResult(passed: boolean) {
  if (passed && !saveStep.value?.half) return nextTarget()
  halved.value = passed
  goAmount(passed)
}

const skipConditions = ref(false)
function goAmount(passedSave = false) {
  skipConditions.value = passedSave
  if (amountSteps.value.length) {
    phase.value = 'amount'
    rollAmount()
  }
  else goConditions()
}

function rollAmount() {
  const dice = amountDice.value
  if (!dice) return
  let total = rollDice(dice)
  if (crit.value) total += rollDice(dice.replace(/[+-]\d+$/, ''))
  amount.value = halved.value ? Math.floor(total / 2) : total
}

function applyAmount() {
  const x = currentTarget.value
  if (x && amount.value) {
    if (amountIsHeal.value) emit('heal', x.id, amount.value)
    else emit('damage', x.id, amount.value)
  }
  nextPhase()
}

function nextPhase() {
  if (amountIndex.value < amountSteps.value.length - 1) {
    amountIndex.value++
    rollAmount()
    return
  }
  goConditions()
}

function goConditions() {
  if (conditionSteps.value.length && !skipConditions.value) phase.value = 'conditions'
  else nextTarget()
}

async function applyCondition(c: Extract<ActionStep, { kind: 'condition' }>) {
  const x = currentTarget.value
  if (!x) return
  const def = CONDITIONS.find(d => d.name.toLowerCase() === c.condition.toLowerCase())
  await encounterStore.addEffect(props.encounterId, x.id, {
    name: def?.name ?? c.condition,
    icon: def?.icon ?? null,
    duration_type: c.rounds ? 'rounds' : 'infinite',
    duration_rounds: c.rounds ?? null,
    source_participant_id: plan.value?.concentration ? props.p.id : null,
  })
}

function nextTarget() {
  if (targetIndex.value < targets.value.length - 1) {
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
}

// New turn: start clean
watch(() => props.p.id, reset)
</script>

<style scoped>
.guided {
  border-width: 2px;
}
.pip {
  cursor: pointer;
}
.step-row {
  flex-wrap: wrap;
}
.step-note {
  max-width: 520px;
}
.vs-grid {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 12px;
}
@media (max-width: 800px) {
  .vs-grid {
    grid-template-columns: 1fr;
  }
}
</style>
