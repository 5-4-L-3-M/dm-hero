<template>
  <div v-if="facts.length" class="qfacts">
    <span v-for="f in facts" :key="f.key" class="qfacts__one" :class="{ 'qfacts__one--mark': f.color }" :style="f.color ? { color: tone(f.color) } : undefined">
      <v-icon v-if="f.icon" size="16" :style="f.iconColor ? { color: tone(f.iconColor) } : undefined">{{ f.icon }}</v-icon>
      <span class="qfacts__text"><SharedEntityLink v-if="f.link && !still" :id="f.link.id" :type="f.link.type" :name="f.text" /><template v-else>{{ f.text }}</template><small v-if="f.small">{{ f.small }}</small></span>
      <v-tooltip v-if="f.label && !still" activator="parent" location="top">{{ f.label }}</v-tooltip>
    </span>
  </div>
</template>

<script setup lang="ts">
import type { EntityFact } from '~/composables/useEntityFacts'

/** Facts as small icon-and-word pairs. No pills: those are for things you can click or that change. */
defineProps<{ facts: EntityFact[], /** Inside a preview card, where nothing can be clicked */ still?: boolean }>()
const tone = useThemeTone()
</script>

<style scoped>
.qfacts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 13.5px;
  line-height: 1.4;
}
.qfacts__one {
  display: inline-flex;
  gap: 6px;
  align-items: flex-start;
  min-width: 0;
  max-width: 100%;
}
.qfacts__one .v-icon {
  margin-top: 1.5px;
  opacity: 0.75;
}
.qfacts__one--mark {
  font-weight: 650;
}
.qfacts__one--mark .v-icon {
  opacity: 1;
}
.qfacts__text {
  min-width: 0;
  overflow-wrap: anywhere;
}
.qfacts small {
  margin-left: 6px;
  font-size: 0.88em;
  opacity: 0.6;
}
</style>
