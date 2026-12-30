<template>
  <!-- A letter, or a book you can leaf through: one page at a time, as players would see it -->
  <div v-if="page">
    <div v-if="pages.length > 1" class="leafing">
      <v-btn icon="mdi-chevron-left" size="small" variant="text" :disabled="at === 0" :aria-label="$t('pages.back')" @click="turn(-1)" />
      <v-menu>
        <template #activator="{ props: menu }"><v-btn v-bind="menu" variant="tonal" size="small" class="text-none" append-icon="mdi-menu-down">{{ $t('pages.of', { n: at + 1, all: pages.length }) }}</v-btn></template>
        <v-list density="compact">
          <v-list-item v-for="(p, i) in pages" :key="p.id" :active="i === at" @click="openId = p.id">
            <v-list-item-title class="d-flex align-center ga-2">{{ pageTitle(p.title).name }}<span v-if="pageTitle(p.title).tag" class="tag">{{ pageTitle(p.title).tag }}</span></v-list-item-title>
            <template #append><v-icon v-if="p.shown_at" size="18" color="success" class="ml-3" :title="$t('pages.seen')">mdi-eye-check</v-icon></template>
          </v-list-item>
        </v-list>
      </v-menu>
      <v-btn icon="mdi-chevron-right" size="small" variant="text" :disabled="at === pages.length - 1" :aria-label="$t('pages.next')" @click="turn(1)" />
    </div>
    <div class="named"><b>{{ words.name }}</b><span v-if="words.tag" class="tag">{{ words.tag }}</span></div>
    <p v-if="words.more" class="text-body-medium text-medium-emphasis mb-1">{{ words.more }}</p>
    <div class="tools">
      <SharedShowPage :doc="page" @seen="at => (page!.shown_at = at)" />
      <SharedSendToBoard v-if="entityId" :page="{ id: page.id, title: page.title }" :entity-id="entityId" />
      <v-spacer />
      <slot name="tools" :doc="page" />
    </div>
    <SharedPaperPage :content="page.content ?? ''" />
  </div>
</template>

<script setup lang="ts" generic="T extends { id: number, title: string, content: string, shown_at?: string | null }">
import { pageTitle } from '~~/types/page-words'

const props = defineProps<{ pages: T[], entityId?: number }>()
const openId = defineModel<number | null>({ default: null })
const at = computed(() => Math.max(0, props.pages.findIndex(p => p.id === openId.value)))
const page = computed(() => props.pages[at.value] ?? null)
const words = computed(() => pageTitle(page.value?.title ?? ''))
const turn = (by: number) => (openId.value = props.pages[at.value + by]?.id ?? openId.value)
</script>

<style scoped>
.leafing {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
}
.named {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
  font-size: 17px;
  line-height: 1.3;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  min-height: 40px;
  margin-bottom: 8px;
}
.tag {
  flex: none;
  padding: 1px 9px;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  background: rgba(var(--v-theme-warning), 0.26);
  border-radius: 99px;
}
</style>
