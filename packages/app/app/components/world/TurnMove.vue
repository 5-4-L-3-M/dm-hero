<template>
  <article class="plan" :class="{ 'plan--done': pick }">
    <div class="d-flex align-center ga-3">
      <ClockDial :size="agenda.clock_size" :filled="agenda.clock_filled" :diameter="48" :color="agenda.clock_filled >= agenda.clock_size ? 'error' : 'warning'" readonly />
      <div class="flex-grow-1">
        <SharedEntityLink :id="agenda.faction_id" type="Faction" :name="agenda.faction_name" class="plan__who" />
        <div class="plan__goal">{{ agenda.goal }}</div>
      </div>
      <v-btn v-if="pick" size="small" variant="text" prepend-icon="mdi-undo" @click="emit('undo')">{{ $t('bigWorld.turn.undo') }}</v-btn>
    </div>
    <div v-if="pick" class="plan__pick"><v-icon size="18" color="success">mdi-check</v-icon>{{ pick.text }} <Ticks :n="pick.ticks" /></div>
    <div v-else class="plan__moves">
      <div v-for="(m, i) in moves" :key="i" class="move">
        <button type="button" class="bare move__go" @click="emit('pick', m)"><span class="flex-grow-1">{{ m.text }}</span><Ticks :n="m.ticks" /></button>
        <button v-if="i < agenda.moves.length" type="button" class="bare move__x" :aria-label="$t('common.delete')" @click="emit('moves', agenda.moves.filter((_, n) => n !== i))">×</button>
      </div>
      <button type="button" class="bare move__go move__go--none" @click="emit('pick', { text: $t('bigWorld.turn.nothing'), ticks: 0 })">{{ $t('bigWorld.turn.nothing') }}</button>
      <input v-model="own" class="bare move__own" :placeholder="$t('bigWorld.turn.ownMove')" maxlength="300" @keydown.enter="add" />
    </div>
  </article>
</template>

<script setup lang="ts">
import ClockDial from '~/components/story/ClockDial.vue'
import type { AgendaMove, FactionAgenda } from '~~/types/story'

/** One faction in the world turn: what could they do next? Tap one, or nothing. */
const props = defineProps<{ agenda: FactionAgenda, pick?: AgendaMove }>()
const emit = defineEmits<{ pick: [move: AgendaMove], undo: [], moves: [moves: AgendaMove[]] }>()
const { t } = useI18n()

// How far the clock moves, as little marks
const Ticks = (p: { n: number }) => h('span', { class: 'ticks', title: `${p.n > 0 ? '+' : ''}${p.n}` }, Array.from({ length: Math.abs(p.n) }, () => h('i', { class: p.n < 0 ? 'back' : '' })))
Ticks.props = ['n']

/** The DM's own moves first; the plain ones fill up to three */
const moves = computed<AgendaMove[]>(() => [
  ...props.agenda.moves,
  ...[
    { text: props.agenda.next_step || t('bigWorld.turn.steady'), ticks: 1 },
    { text: t('bigWorld.turn.push'), ticks: 2 },
    { text: t('bigWorld.turn.trouble'), ticks: -1 },
  ].slice(0, Math.max(0, 3 - props.agenda.moves.length)),
])
const own = ref('')
function add() {
  const text = own.value.trim()
  own.value = ''
  if (text) emit('moves', [...props.agenda.moves, { text, ticks: 1 }])
}
</script>

<style scoped>
.plan {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  background: rgb(var(--v-theme-surface));
}
.plan--done {
  border-color: rgba(var(--v-theme-success), 0.5);
}
.plan__who {
  font-weight: 700;
}
.plan__goal {
  font-size: 14px;
  line-height: 1.35;
  opacity: 0.8;
}
.plan__pick {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  font-weight: 600;
}
.plan__moves {
  display: grid;
  gap: 6px;
  margin-top: 10px;
}
.move {
  display: flex;
  align-items: center;
}
.move__go {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  text-align: left;
  line-height: 1.35;
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.13);
  cursor: pointer;
}
.move__go:hover,
.move__go:focus-visible {
  background: rgba(var(--v-theme-primary), 0.28);
}
.move__go--none {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.move__x {
  padding: 4px 8px;
  opacity: 0.5;
  cursor: pointer;
}
.move__own {
  padding: 6px 12px;
  font-size: 14px;
}
:deep(.ticks),
.ticks {
  display: inline-flex;
  gap: 3px;
}
:deep(.ticks i) {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgb(var(--v-theme-warning));
}
:deep(.ticks i.back) {
  background: none;
  border: 2px solid rgb(var(--v-theme-info));
}
</style>
