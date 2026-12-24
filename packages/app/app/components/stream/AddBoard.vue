<template>
  <!-- The player board belongs exactly on the map: say which source that is and it fits itself -->
  <v-menu>
    <template #activator="{ props: menu }">
      <v-btn v-bind="menu" size="small" variant="tonal" color="primary" prepend-icon="mdi-plus">{{ $t('stream.pages.add') }}</v-btn>
    </template>
    <v-list density="compact">
      <v-list-subheader>{{ $t('stream.pages.whichMap') }}</v-list-subheader>
      <v-list-item v-for="i in stream.items" :key="i.id" :prepend-icon="sourceIcon(i.kind)" :title="i.name" @click="run(stream.addPageOver($t('stream.pages.player'), url, i))" />
      <v-divider class="my-1" />
      <v-list-item prepend-icon="mdi-fullscreen" :title="$t('stream.pages.whole')" @click="run(stream.addPage($t('stream.pages.player'), url, page.width, page.height))" />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { sourceIcon, STREAM_PAGES } from '~/utils/streamRules'

const stream = useStreamStore()
const run = useStreamAction()
const url = usePlayerPageUrl()
const page = STREAM_PAGES.find(p => p.key === 'player')!
</script>
