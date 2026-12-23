<template>
  <v-menu v-model="open" :close-on-content-click="false" location="bottom end">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare mark" :class="{ 'mark--none': !mark }" :style="{ '--mark': mark ? MARK_LOOKS[mark.state].color : undefined }" :aria-label="label" @click.stop>
        <v-icon size="18">{{ mark ? MARK_LOOKS[mark.state].icon : 'mdi-bookmark-check-outline' }}</v-icon>
        <v-tooltip v-if="!open" activator="parent" location="top">
          <strong>{{ label }}</strong>
          <div v-if="mark?.source">{{ mark.source }}</div>
        </v-tooltip>
      </button>
    </template>
    <v-card width="290" border elevation="8" class="pa-3" @click.stop>
      <div class="mark__row">
        <button v-for="m in MARKS" :key="m" type="button" class="bare mark__pick" :class="{ 'mark__pick--on': mark?.state === m }" :style="{ '--mark': MARK_LOOKS[m].color }" @click="set(m)">
          <v-icon size="24">{{ MARK_LOOKS[m].icon }}</v-icon>{{ $t(`bigWorld.mark.${m}`) }}
        </button>
      </div>
      <div v-if="mark" class="text-body-small text-medium-emphasis mt-2">{{ $t(`bigWorld.mark.${mark.state}Hint`) }}</div>
      <v-text-field
        v-if="mark"
        :model-value="mark.source ?? ''"
        :label="$t('bigWorld.mark.source')"
        :placeholder="$t('bigWorld.mark.sourceHint')"
        variant="outlined"
        density="compact"
        hide-details
        class="mt-2"
        @change="store.mark(target, id, mark!.state, ($event.target as HTMLInputElement).value.trim() || null)"
        @keydown.enter="open = false"
      />
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { MARKS, MARK_LOOKS, type Mark, type MarkTarget } from '~~/types/bigWorld'

/** Idea, canon or locked: one click to see where it comes from, one to change it. A locked thing can't be changed by Claude. */
const props = defineProps<{ target: MarkTarget, id: number }>()
const store = useWorldStore()
const campaign = useCampaignStore()
const { t } = useI18n()
onMounted(() => store.load(campaign.activeCampaignIdNumber))

const open = ref(false)
const mark = computed(() => store.markOf(props.target, props.id))
const label = computed(() => (mark.value ? t(`bigWorld.mark.${mark.value.state}`) : t('bigWorld.mark.none')))
/** The one that's on already: take the mark off */
const set = (m: Mark) => store.mark(props.target, props.id, mark.value?.state === m ? null : m, mark.value?.source ?? null)
</script>

<style scoped>
.mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border-radius: 50%;
  color: var(--mark, inherit);
  cursor: pointer;
}
.mark:hover,
.mark:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.mark--none {
  opacity: 0.35;
}
.mark--none:hover {
  opacity: 0.9;
}
.mark__row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.mark__pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  font-size: 13px;
  border-radius: 8px;
  border: 2px solid transparent;
  background: color-mix(in srgb, var(--mark) 16%, transparent);
  cursor: pointer;
}
.mark__pick .v-icon {
  color: var(--mark);
}
.mark__pick:hover {
  background: color-mix(in srgb, var(--mark) 34%, transparent);
}
.mark__pick--on {
  border-color: var(--mark);
}
</style>
