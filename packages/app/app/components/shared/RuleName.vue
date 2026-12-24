<template>
  <a
    class="rule-name"
    role="button"
    tabindex="0"
    :style="{ '--kind': tone(ruleLook(rule).color) }"
    @pointerenter="hover.overRule(rule, $event.currentTarget as HTMLElement)"
    @pointerleave="hover.out()"
    @click.stop.prevent="open"
    @keydown.enter.stop.prevent="open"
  ><slot>{{ rule.name }}</slot></a>
</template>

<script setup lang="ts">
import type { RuleRef } from '~~/types/abilities'
import { ruleLook } from '~/utils/rules'

/** A spell, ability or condition by name: rest on it for the short version, click for all of it in the side tab */
const props = defineProps<{ rule: RuleRef }>()
const hover = useHoverCardStore()
const tabs = useEntityTabsStore()
const rules = useRulesStore()
const tone = useThemeTone()

function open(event: Event) {
  hover.out()
  const el = event.currentTarget as HTMLElement | null
  // Dialogs cover the side panel; docked ones sit beside it
  if (el?.closest('.v-overlay__content') && !el.closest('.docked-dialog')) rules.peek = props.rule
  else tabs.openRule(props.rule)
}
</script>

<style scoped>
.rule-name {
  color: inherit;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-style: dotted;
  text-decoration-color: var(--kind);
  text-underline-offset: 3px;
}
.rule-name:hover,
.rule-name:focus-visible {
  color: var(--kind);
  text-decoration-style: solid;
  outline: none;
}
</style>
