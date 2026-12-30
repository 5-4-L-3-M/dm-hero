<template>
  <div class="kinds" role="radiogroup">
    <button v-for="k in [true, false]" :key="String(k)" type="button" role="radio" class="bare" :class="{ on: on === k }" :aria-checked="on === k" @click="on = k">
      <v-icon size="24">{{ k ? 'mdi-script-text-outline' : 'mdi-file-document-outline' }}</v-icon>
      <span><b>{{ $t(k ? 'pages.kindPage' : 'pages.kindDoc') }}</b><small>{{ $t(k ? 'pages.toPageHint' : 'pages.toDocHint') }}</small></span>
    </button>
  </div>
</template>

<script setup lang="ts">
/** What kind of document it is: one players could read, or only the DM's */
const on = defineModel<boolean>({ required: true })
</script>

<style scoped>
.kinds {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}
.kinds button {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 14px;
  text-align: left;
  cursor: pointer;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 10px;
}
.kinds span {
  display: grid;
  line-height: 1.35;
}
.kinds small {
  font-size: 13px;
  opacity: 0.8;
}
.kinds .on {
  background: rgba(var(--v-theme-primary), 0.16);
  border-color: rgb(var(--v-theme-primary));
}
</style>
