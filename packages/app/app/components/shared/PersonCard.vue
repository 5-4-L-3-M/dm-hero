<template>
  <v-sheet class="person" :class="{ 'person--plain': plain }" :border="!plain" rounded="lg">
    <div v-if="name" class="person__head">
      <v-avatar size="38" :color="image ? undefined : 'surface-variant'">
        <v-img v-if="image" :src="`/uploads/${image}`" cover />
        <span v-else class="font-weight-bold">{{ name[0] }}</span>
      </v-avatar>
      <SharedEntityLink :id="id" type="NPC" :name="name" class="person__name" />
      <GodsHolds :entity-id="id" mini />
      <slot name="append" />
    </div>
    <div v-for="s in shown" :key="s.key" class="person__line" :style="{ '--slot': s.color }">
      <span class="person__label">{{ s.label }}</span>
      <v-textarea
        v-if="editing === s.key"
        v-model="draft"
        auto-grow
        rows="1"
        density="compact"
        variant="outlined"
        hide-details
        autofocus
        :aria-label="`${name ?? ''} ${s.label}`"
        class="person__edit"
        @blur="save"
        @keydown.enter.exact.prevent="save"
        @keydown.esc.stop="editing = null"
      />
      <button v-else type="button" class="bare person__text" :title="$t('cards.clickToEdit')" @click="edit(s.key)">
        <span v-for="(l, i) in lines[s.key]!.split('\n')" :key="i" class="d-block"><SharedFormattedInline :parts="parseInline(l)" /></span>
      </button>
    </div>
    <!-- Written in plain sentences on their page; there it already stands below -->
    <SharedFormattedText v-if="play && !plain && !editing" :text="play" class="person__play" />
    <div v-if="!bare && empty.length && (!play || editing)" class="person__add">
      <button v-for="s in empty" :key="s.key" type="button" class="bare person__chip" :style="{ '--slot': s.color }" @click="edit(s.key)">+ {{ s.label }}</button>
    </div>
    <SharedNotYet :entity-id="id" :can-add="!!plain && !bare" class="person__notyet" />
  </v-sheet>
</template>

<script setup lang="ts">
import { parseInline } from '~/utils/formattedText'

/** One person in a few lines. Click a line to change it; it changes everywhere they show up. */
const props = defineProps<{ id: number, name?: string, image?: string | null, plain?: boolean, /** Only what's written: adding happens elsewhere on the page */ bare?: boolean }>()
const store = useCardsStore()
const snackbar = useSnackbarStore()
const campaign = useCampaignStore()
const { t } = useI18n()
onMounted(() => store.load(campaign.activeCampaignIdNumber))

const lines = computed(() => store.cards[props.id] ?? {})
const editing = ref<string | null>(null)
const play = computed(() => (Object.values(lines.value).some(Boolean) ? '' : store.plays[props.id] ?? ''))
const draft = ref('')
const shown = computed(() => store.slots.filter(s => lines.value[s.key] || editing.value === s.key))
const empty = computed(() => store.slots.filter(s => !lines.value[s.key] && editing.value !== s.key))

function edit(key: string) {
  draft.value = lines.value[key] ?? ''
  editing.value = key
}
async function save() {
  const key = editing.value
  if (!key) return
  editing.value = null
  if (draft.value.trim() === (lines.value[key] ?? '').trim()) return
  await store.saveLine(props.id, key, draft.value).catch(() => snackbar.error(t('cards.saveFailed')))
}
</script>

<style scoped>
.person {
  padding: 10px 12px;
}
.person--plain {
  padding: 0;
  background: transparent;
}
.person__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.person__name {
  flex: 1;
  min-width: 0;
  font-weight: 700;
  text-decoration: none;
}
.person__play {
  font-size: 14px;
  line-height: 1.45;
}
.person__line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 3px 0;
}
.person__label {
  flex: 0 0 58px;
  padding-top: 2px;
  font-size: 12px;
  font-weight: 700;
  overflow-wrap: anywhere;
  color: color-mix(in srgb, var(--slot) 75%, rgb(var(--v-theme-on-surface)));
}
.person__text {
  flex: 1;
  min-width: 0;
  padding: 0 6px;
  background: color-mix(in srgb, var(--slot) 11%, transparent);
  border-radius: 6px;
  text-align: left;
  font-size: 14px;
  line-height: 1.4;
  cursor: text;
}
.person__text:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.person__edit {
  flex: 1;
}
.person__add {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.person__chip {
  padding: 1px 8px;
  border: 1px dashed color-mix(in srgb, var(--slot) 60%, transparent);
  border-radius: 10px;
  font-size: 12px;
  opacity: 0.75;
  cursor: pointer;
}
.person__chip:hover {
  opacity: 1;
}
.person__notyet {
  margin-top: 6px;
}
</style>
