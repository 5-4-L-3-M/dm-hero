<template>
  <!-- A small "?": says what this page is for and what to do first. Never opens by itself -->
  <v-menu location="bottom end" :close-on-content-click="false">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare help" :aria-label="$t('help.open')"><v-icon size="20">mdi-help-circle-outline</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('help.open') }}</v-tooltip></button>
    </template>
    <v-card width="340" class="help__card" border elevation="8">
      <p class="help__what">{{ $t(`help.${topic}.what`) }}</p>
      <ul>
        <li v-for="n in 3" :key="n"><v-icon size="17" color="primary">mdi-numeric-{{ n }}-circle</v-icon><span>{{ $t(`help.${topic}.do${n}`) }}</span></li>
      </ul>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
defineProps<{ topic: string }>()
</script>

<style scoped>
.help {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  cursor: pointer;
  border-radius: 50%;
  opacity: 0.6;
}
.help:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
  opacity: 1;
}
.help__card {
  padding: 14px 16px;
}
.help__what {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
}
ul {
  display: grid;
  gap: 8px;
  padding: 0;
  margin: 0;
  list-style: none;
}
li {
  display: flex;
  gap: 9px;
  font-size: 14px;
  line-height: 1.4;
}
li .v-icon {
  margin-top: 1px;
}
</style>
