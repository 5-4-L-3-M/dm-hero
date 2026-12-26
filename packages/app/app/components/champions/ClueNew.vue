<template>
  <button v-if="!on" type="button" class="bare new" @click="open"><v-icon size="18">mdi-plus</v-icon>{{ $t('champions.addClue') }}</button>
  <form v-else class="new new--on" @submit.prevent="add">
    <div class="new__kinds">
      <button v-for="k in WAY_KINDS" :key="k" type="button" class="bare" :class="{ on: kind === k }" :style="{ '--k': tone(WAY_LOOKS[k].color) }" :aria-pressed="kind === k" @click="kind = k"><v-icon size="16">{{ WAY_LOOKS[k].icon }}</v-icon>{{ $t(`champions.kinds.${k}`) }}</button>
    </div>
    <select v-if="goals.length > 1" v-model="goal" class="bare new__goal" :aria-label="$t('champions.goalHint')"><option v-for="g in goals" :key="g.id" :value="g.id">{{ g.title }}</option></select>
    <div class="new__row">
      <input ref="box" v-model="text" class="bare" maxlength="400" :placeholder="$t('champions.wayHint')" @keydown.esc="on = false" />
      <button type="submit" class="bare new__go" :disabled="!text.trim()" :aria-label="$t('common.add')"><v-icon size="18">mdi-check</v-icon></button>
      <button type="button" class="bare new__go" :aria-label="$t('common.cancel')" @click="on = false"><v-icon size="18">mdi-close</v-icon></button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { WAY_KINDS, WAY_LOOKS, type Goal, type WayKind } from '~~/types/champions'

/** Another clue: pick what sort it is, then write it. Dropping one here works too. */
const props = defineProps<{ goals: Goal[] }>()
const emit = defineEmits<{ add: [clue: { goal: number, kind: WayKind, text: string }] }>()
const tone = useThemeTone()
const on = ref(false)
const kind = ref<WayKind>('person')
const text = ref('')
const goal = ref(0)
const box = ref<HTMLInputElement | null>(null)
async function open() {
  on.value = true
  text.value = ''
  goal.value = props.goals[0]!.id
  await nextTick()
  box.value?.focus()
}
function add() {
  if (!text.value.trim()) return
  emit('add', { goal: goal.value, kind: kind.value, text: text.value.trim() })
  on.value = false
}
</script>

<style scoped>
.new {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 70px;
  padding: 8px 12px;
  font-size: 14.5px;
  cursor: pointer;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.25);
  border-radius: 13px;
}
.new:not(.new--on) {
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.new:not(.new--on):hover {
  color: rgb(var(--v-theme-on-surface));
  border-color: rgb(var(--v-theme-primary));
}
.new--on {
  flex-direction: column;
  align-items: stretch;
  cursor: default;
}
.new__kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.new__kinds button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--k);
  cursor: pointer;
  border-radius: 14px;
}
.new__kinds .on {
  background: color-mix(in srgb, var(--k) 28%, transparent);
}
.new__goal {
  padding: 5px 8px;
  color: inherit;
  background: rgb(var(--v-theme-surface));
  border-radius: 8px;
}
.new__row {
  display: flex;
  gap: 4px;
}
.new__row input {
  flex: 1;
  min-width: 0;
  padding: 6px 10px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 8px;
}
.new__go {
  display: grid;
  place-items: center;
  width: 32px;
  cursor: pointer;
  border-radius: 8px;
}
.new__go:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.new__go:disabled {
  opacity: 0.4;
}
</style>
