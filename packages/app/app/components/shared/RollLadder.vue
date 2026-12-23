<template>
  <div class="ladder">
    <div class="ladder__top">
      <v-icon size="20">mdi-dice-d20-outline</v-icon>
      <span class="ladder__title">{{ title || $t('ladder.title') }}</span>
      <input
        v-model="roll"
        class="bare ladder__box"
        inputmode="numeric"
        maxlength="2"
        :placeholder="$t('ladder.roll')"
        :aria-label="$t('ladder.typeRoll', { name: title || $t('ladder.title') })"
        @click.stop
        @keydown.stop
      />
    </div>
    <button
      v-for="(s, i) in steps"
      :key="i"
      type="button"
      class="bare ladder__step"
      :class="{ 'ladder__step--on': i === on, 'ladder__step--off': on >= 0 && i !== on, 'ladder__step--fail': isFail(s) }"
      @click.stop="pick(i)"
    >
      <span class="ladder__num">{{ s.label }}</span>
      <span class="ladder__text"><SharedFormattedInline :parts="parseInline(s.text)" /></span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { parseInline } from '~/utils/formattedText'
import { stepForRoll, type LadderStep } from '~/utils/sceneBlocks'

/** Type the roll and the right step lights up, big enough to read out loud. Clicking a step works too. */
const props = defineProps<{ title?: string, steps: LadderStep[] }>()
const roll = ref('')
const picked = ref<number | null>(null)
const on = computed(() => {
  const n = Number(roll.value.trim())
  if (roll.value.trim() && Number.isInteger(n)) return stepForRoll(props.steps, n)
  return picked.value ?? -1
})
const isFail = (s: LadderStep) => /^(?:fail|nat(?:ural)?\s?1$)/i.test(s.label)
function pick(i: number) {
  const same = on.value === i
  roll.value = ''
  picked.value = same ? null : i
}
</script>

<style scoped>
.ladder {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.16);
  border-radius: 10px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}
.ladder__top {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 12px;
  font-weight: 700;
}
.ladder__title {
  flex: 1;
  min-width: 0;
}
.ladder__box {
  width: 64px;
  padding: 4px 8px;
  text-align: center;
  font-weight: 700;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 8px;
}
.ladder__box:focus {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.ladder__box::placeholder {
  font-weight: 400;
  opacity: 0.6;
}
.ladder__step {
  display: flex;
  width: 100%;
  text-align: left;
  gap: 12px;
  padding: 6px 12px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  cursor: pointer;
  transition: opacity 0.15s;
}
.ladder__step:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.ladder__num {
  min-width: 42px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, rgb(var(--v-theme-success)) 80%, rgb(var(--v-theme-on-surface)));
}
.ladder__step--fail .ladder__num {
  color: rgb(var(--v-theme-error));
}
.ladder__step--off {
  opacity: 0.4;
}
.ladder__step--on {
  background: rgba(var(--v-theme-success), 0.16);
  font-size: 1.2em;
  line-height: 1.45;
}
.ladder__step--on.ladder__step--fail {
  background: rgba(var(--v-theme-error), 0.14);
}
</style>
