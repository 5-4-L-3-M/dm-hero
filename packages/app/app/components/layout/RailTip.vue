<template>
  <!-- The page's name beside its icon while the menu is narrow -->
  <v-tooltip activator="parent" location="end" offset="6" :text="text" />
</template>

<script setup lang="ts">
defineProps<{ text: string }>()
</script>
