<template>
  <!-- A page that's in OBS: show or hide it, lay it on another source, or take it out again -->
  <v-menu>
    <template #activator="{ props: menu }">
      <v-chip v-bind="menu" size="small" variant="tonal" :color="here ? (here.on ? 'success' : 'warning') : undefined" :prepend-icon="here && !here.on ? 'mdi-eye-off' : 'mdi-check'" append-icon="mdi-chevron-down">{{ $t(here && !here.on ? 'stream.pages.hidden' : here ? 'stream.pages.there' : 'stream.pages.otherScene') }}</v-chip>
    </template>
    <v-list density="compact" max-height="70vh">
      <template v-if="here">
        <v-list-item v-if="here.on" prepend-icon="mdi-eye-off-outline" :title="$t('stream.pages.hide')" @click="run(stream.hide(here))" />
        <v-list-item v-else prepend-icon="mdi-eye" :title="$t('stream.board.show')" @click="run(stream.reveal(here))" />
        <v-list-item prepend-icon="mdi-delete-outline" base-color="error" :title="$t('stream.pages.takeOut')" :subtitle="$t('stream.pages.takeOutHint')" @click="run(stream.takeOut(page.url))" />
      </template>
      <v-list-item v-else prepend-icon="mdi-plus" :title="$t('stream.pages.addHere')" @click="run(stream.addPage(page.name, page.url, page.width, page.height))" />
      <template v-if="page.key === 'player'">
        <v-divider class="my-1" />
        <v-list-subheader>{{ $t('stream.pages.layOver') }}</v-list-subheader>
        <v-list-item v-for="i in others" :key="i.id" :prepend-icon="sourceIcon(i.kind)" :title="i.name" @click="run(stream.addPageOver(page.name, page.url, i))" />
      </template>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { sourceIcon, type StreamPage } from '~/utils/streamRules'

const props = defineProps<{ page: Pick<StreamPage, 'key' | 'width' | 'height'> & { name: string, url: string } }>()
const stream = useStreamStore()
const run = useStreamAction()
const here = computed(() => stream.placesOf(props.page.url)[0] ?? null)
const others = computed(() => stream.items.filter(i => i.name !== here.value?.name))
</script>
