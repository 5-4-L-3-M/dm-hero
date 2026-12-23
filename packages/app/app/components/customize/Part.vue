<template>
  <section class="part">
    <header class="part__head">
      <h3>{{ title }}</h3>
      <v-btn v-if="changed" size="x-small" variant="text" prepend-icon="mdi-restore" @click="asking = true">{{ $t('customize.reset') }}</v-btn>
    </header>
    <div v-if="asking" class="part__ask">
      {{ $t('customize.resetAsk', { part: title }) }}
      <v-btn size="small" variant="flat" color="primary" @click="yes">{{ $t('customize.reset') }}</v-btn>
      <v-btn size="small" variant="text" @click="asking = false">{{ $t('common.cancel') }}</v-btn>
    </div>
    <slot />
  </section>
</template>

<script setup lang="ts">
/** One thing on the Customize page, with its own way back to how the app came */
defineProps<{ title: string, changed?: boolean }>()
const emit = defineEmits<{ reset: [] }>()
const asking = ref(false)
function yes() {
  asking.value = false
  emit('reset')
}
</script>

<style scoped>
.part {
  padding: var(--room) 0;
}
.part + .part {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.1);
}
.part__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  margin-bottom: 8px;
}
.part__head h3 {
  font-size: 15px;
}
.part__ask {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 10px;
  font-size: 14px;
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.12);
}
</style>
