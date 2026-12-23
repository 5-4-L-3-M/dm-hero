<template>
  <div>
    <div class="jot">
      <v-btn-toggle v-model="kind" mandatory density="compact" variant="text">
        <v-btn v-for="k in HARVEST_KINDS" :key="k" :value="k" size="small" min-width="40" :aria-label="$t(`bigWorld.harvest.${k}`)" :color="LOOKS[k].color">
          <v-icon>{{ LOOKS[k].icon }}</v-icon><v-tooltip activator="parent" location="top">{{ $t(`bigWorld.harvest.${k}Hint`) }}</v-tooltip>
        </v-btn>
      </v-btn-toggle>
      <input v-model="text" class="bare jot__box" :placeholder="$t('bigWorld.harvest.add')" maxlength="2000" @keydown.enter="add" />
    </div>
    <div class="harvest" :class="{ 'harvest--wide': wide }">
      <article v-for="h in store.fresh" :key="h.id" class="crop" :style="{ '--crop': LOOKS[h.kind].color }">
        <div class="d-flex align-start ga-2">
          <v-icon size="18" :color="LOOKS[h.kind].color" class="mt-1" :title="$t(`bigWorld.harvest.${h.kind}Hint`)">{{ LOOKS[h.kind].icon }}</v-icon>
          <v-textarea v-if="editing === h.id" :model-value="h.text" auto-grow rows="1" density="compact" variant="outlined" hide-details autofocus @blur="rewrite(h, $event)" @keydown.enter.exact.prevent="($event.target as HTMLElement).blur()" />
          <span v-else class="crop__text">{{ h.text }}</span>
        </div>
        <div class="crop__foot">
          <SharedEntityLink v-if="h.entity_id && h.entity_type && h.entity_name" :id="h.entity_id" :type="h.entity_type" :name="h.entity_name" />
          <v-menu v-else :close-on-content-click="false">
            <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare crop__pin"><v-icon size="15">mdi-pin-outline</v-icon>{{ $t('bigWorld.harvest.pin') }}</button></template>
            <v-card width="320" class="pa-3" border elevation="8">
              <v-autocomplete :items="story.entities" item-title="name" item-value="id" :label="$t('bigWorld.harvest.pinTo')" autofocus variant="outlined" density="compact" hide-details @update:model-value="id => id && store.change('harvest', h.id, { entity_id: id })" />
            </v-card>
          </v-menu>
          <v-spacer />
          <v-btn size="small" variant="tonal" color="success" prepend-icon="mdi-check" @click="keep(h)">{{ $t('bigWorld.harvest.keep') }}</v-btn>
          <v-btn size="small" variant="text" icon="mdi-pencil" :title="$t('bigWorld.harvest.change')" @click="editing = h.id" />
          <v-btn size="small" variant="text" icon="mdi-close" :title="$t('bigWorld.harvest.toss')" @click="store.change('harvest', h.id, { state: 'tossed' })" />
        </div>
      </article>
    </div>
    <v-btn v-if="sorted.length" size="small" variant="text" :append-icon="showSorted ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="showSorted = !showSorted">{{ $t('bigWorld.harvest.sorted', { n: sorted.length }) }}</v-btn>
    <div v-for="h in showSorted ? sorted : []" :key="h.id" class="sorted" :class="{ 'sorted--out': h.state === 'tossed' }">
      <v-icon size="16" :color="h.state === 'kept' ? 'success' : undefined">{{ h.state === 'kept' ? 'mdi-check' : 'mdi-close' }}</v-icon>
      <span class="flex-grow-1">{{ h.text }}</span>
      <v-btn size="x-small" variant="text" icon="mdi-restore" :title="$t('bigWorld.decisions.reopen')" @click="store.change('harvest', h.id, { state: 'new' })" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { HARVEST_KINDS, type HarvestItem, type HarvestKind } from '~~/types/bigWorld'

/** What was made up at the table: jot it in play, then keep, change or toss it. Kept lines show on the page of what they're pinned to. */
defineProps<{ wide?: boolean }>()
const store = useWorldStore()
const story = useStoryBoardStore()
const campaign = useCampaignStore()
onMounted(() => store.load(campaign.activeCampaignIdNumber))

const LOOKS: Record<HarvestKind, { icon: string, color: string }> = {
  new: { icon: 'mdi-sprout', color: '#3fa777' },
  changed: { icon: 'mdi-swap-horizontal', color: '#d19a2a' },
  clash: { icon: 'mdi-alert-outline', color: '#d9534f' },
}
const kind = ref<HarvestKind>('new')
const text = ref('')
async function add() {
  const line = text.value.trim()
  text.value = ''
  if (line) await store.add('harvest', { text: line, kind: kind.value })
  kind.value = 'new'
}
const editing = ref<number | null>(null)
function rewrite(h: HarvestItem, e: FocusEvent) {
  const line = (e.target as HTMLTextAreaElement).value.trim()
  editing.value = null
  if (line && line !== h.text) store.change('harvest', h.id, { text: line })
}
const keep = (h: HarvestItem) => store.change('harvest', h.id, { state: 'kept' })
const showSorted = ref(false)
const sorted = computed(() => store.harvest.filter(h => h.state !== 'new'))
</script>

<style scoped>
.jot {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 8px;
}
.jot__box {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
}
.harvest {
  display: grid;
  gap: 6px;
}
.harvest--wide {
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  align-items: start;
}
.crop {
  padding: 8px 10px;
  border-radius: 8px;
  border-left: 4px solid var(--crop);
  background: color-mix(in srgb, var(--crop) 9%, transparent);
}
.crop__text {
  font-size: 14px;
  line-height: 1.45;
}
.crop__foot {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-top: 4px;
  font-size: 13px;
}
.crop__pin {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  opacity: 0.7;
  cursor: pointer;
}
.sorted {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  opacity: 0.85;
}
.sorted--out {
  opacity: 0.5;
  text-decoration: line-through;
}
</style>
