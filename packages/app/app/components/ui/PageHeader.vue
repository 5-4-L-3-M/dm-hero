<template>
  <!-- One slim row that stays in reach while the list scrolls: what this is, search, add -->
  <header class="page-head" :style="{ '--kind': color ? tone(color) : 'rgb(var(--v-theme-primary))' }">
    <span v-if="icon" class="page-head__icon"><v-icon size="22">{{ icon }}</v-icon></span>
    <h1 class="page-head__title">{{ title }}</h1>
    <span v-if="count" class="page-head__count">{{ count }}</span>
    <span v-if="subtitle" class="page-head__sub text-truncate">{{ subtitle }}</span>
    <div class="page-head__tools"><slot /></div>
    <slot name="actions" />
    <UiHelp v-if="help" :topic="help" />
  </header>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ title: string, subtitle?: string, icon?: string, color?: string, count?: number, /** What the "?" explains (help.* in the texts) */ help?: string }>(), {
  subtitle: '', icon: undefined, color: undefined, count: undefined, help: undefined,
})
const tone = useThemeTone()
</script>

<style scoped>
.page-head {
  position: sticky;
  top: 0;
  z-index: 11;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;
  padding: 8px 0;
  margin-bottom: 8px;
  background: rgb(var(--v-theme-background));
}
.page-head__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  color: var(--kind);
  background: color-mix(in srgb, var(--kind) 18%, transparent);
  border-radius: 10px;
}
.page-head__title {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
}
.page-head__count {
  padding: 1px 10px;
  font-size: 13.5px;
  font-weight: 700;
  color: color-mix(in srgb, var(--kind) 72%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--kind) 18%, transparent);
  border-radius: 12px;
}
.page-head__sub {
  max-width: 40%;
  font-size: 13.5px;
  opacity: 0.7;
}
.page-head__tools {
  display: flex;
  flex: 1 1 260px;
  gap: 8px;
  align-items: center;
  min-width: 0;
}
</style>
