<template>
  <div>
    <div class="d-flex ga-2 mb-2">
      <v-text-field v-model="title" :placeholder="$t('rules.newRuling')" density="compact" variant="outlined" hide-details maxlength="200" prepend-inner-icon="mdi-gavel" @keydown.enter="add" />
      <v-btn variant="tonal" color="primary" :disabled="!title.trim()" @click="add">{{ $t('rules.save') }}</v-btn>
    </div>
    <div :class="{ 'rulings--wide': !compact }">
      <v-sheet v-for="r in shown" :key="r.id" border rounded="lg" class="ruling">
        <template v-if="editing === r.id">
          <v-text-field v-model="draft.title" density="compact" variant="outlined" hide-details class="mb-2" :aria-label="$t('rules.rulingName')" />
          <SharedTextArea v-model="draft.body" rows="2" auto-grow autofocus variant="outlined" density="compact" hide-details :placeholder="$t('rules.rulingText')" />
          <div class="d-flex ga-2 mt-2">
            <v-btn size="small" variant="text" color="error" icon="mdi-delete-outline" :aria-label="$t('common.delete')" @click="remove(r)" />
            <v-spacer />
            <v-btn size="small" variant="text" @click="editing = null">{{ $t('common.cancel') }}</v-btn>
            <v-btn size="small" variant="flat" color="primary" @click="save(r)">{{ $t('common.save') }}</v-btn>
          </div>
        </template>
        <template v-else>
          <div class="d-flex align-center ga-2">
            <span class="font-weight-bold flex-grow-1">{{ r.title }}</span>
            <v-chip v-if="r.session_number" size="x-small" variant="tonal">S{{ r.session_number }}</v-chip>
            <v-btn icon="mdi-pencil" size="x-small" variant="text" :aria-label="$t('common.edit')" @click="edit(r)" />
          </div>
          <SharedFormattedText v-if="r.body" :text="r.body" class="text-body-medium mt-1" />
        </template>
      </v-sheet>
    </div>
    <div v-if="!shown.length" class="text-body-small text-medium-emphasis">{{ search ? $t('rules.noMatch') : $t('rules.noRulings') }}</div>
  </div>
</template>

<script setup lang="ts">
import type { Ruling } from '~~/types/checks'

/** Table rulings: what the DM decided once, so it's the same next time. */
const props = defineProps<{ compact?: boolean, search?: string }>()
const campaign = useCampaignStore()
const { version } = useLiveRefresh()
const list = ref<Ruling[]>([])
const title = ref('')
const editing = ref<number | null>(null)
const draft = ref({ title: '', body: '' })
const shown = computed(() => {
  const words = (props.search ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  return list.value.filter(r => words.every(w => `${r.title} ${r.body}`.toLowerCase().includes(w)))
})

async function load() {
  if (campaign.activeCampaignIdNumber) list.value = await $fetch<Ruling[]>('/api/rulings', { query: { campaignId: campaign.activeCampaignIdNumber } }).catch(() => [])
}
watch([() => campaign.activeCampaignIdNumber, version], load, { immediate: true })

function edit(r: Ruling) {
  draft.value = { title: r.title, body: r.body }
  editing.value = r.id
}
async function add() {
  const name = title.value.trim()
  if (!name) return
  title.value = ''
  const known = new Set(list.value.map(r => r.id))
  const sessions = await $fetch<Array<{ session_number: number | null }>>('/api/sessions', { query: { campaignId: campaign.activeCampaignIdNumber } }).catch(() => [])
  list.value = await $fetch<Ruling[]>('/api/rulings', { method: 'POST', body: { campaignId: campaign.activeCampaignIdNumber, title: name, session_number: Math.max(0, ...sessions.map(s => s.session_number ?? 0)) || null } })
  // Straight on to the details, which can also stay empty
  const made = list.value.find(r => !known.has(r.id))
  if (made) edit(made)
}
async function save(r: Ruling) {
  if (!draft.value.title.trim()) return
  list.value = await $fetch<Ruling[]>(`/api/rulings/${r.id}`, { method: 'PATCH', body: draft.value })
  editing.value = null
}
async function remove(r: Ruling) {
  await $fetch(`/api/rulings/${r.id}`, { method: 'DELETE' })
  list.value = list.value.filter(x => x.id !== r.id)
  editing.value = null
}
</script>

<style scoped>
.ruling {
  padding: 8px 12px;
  margin-bottom: 8px;
  border-left: 4px solid #9575cd !important;
  break-inside: avoid;
}
.rulings--wide {
  columns: 380px;
  column-gap: 12px;
}
</style>
