<template>
  <div class="dm-ref d-flex flex-column">
    <!-- On the Rules page the search is the page's own -->
    <div v-if="search === undefined" class="px-3 pt-3 pb-2 flex-shrink-0">
      <v-text-field v-model="typed" :placeholder="$t('dmReference.search')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable />
    </div>

    <div class="flex-grow-1 overflow-y-auto pb-4" :class="{ 'px-3': search === undefined }">
      <div v-if="loading && !sections.length" class="text-center py-6"><v-progress-circular indeterminate size="24" /></div>
      <template v-else>
        <!-- Every section is one tile: one click and it's there -->
        <div class="dm-ref__sections">
          <button v-for="s in sections" :key="s.id" type="button" class="bare dm-ref__section" :class="{ 'dm-ref__section--on': !query && s.id === activeId, 'dm-ref__section--off': query && !visible.includes(s) }" :style="{ '--ab': colorOf(s) }" :aria-pressed="!query && s.id === activeId" @click="pick(s)">
            <v-icon size="26">{{ s.icon || 'mdi-note-text-outline' }}</v-icon><strong>{{ s.title }}</strong>
          </button>
          <button v-if="!query" type="button" class="bare dm-ref__section dm-ref__section--add" @click="add"><v-icon size="22">mdi-plus</v-icon><span>{{ $t('dmReference.addSection') }}</span></button>
        </div>

        <div v-if="query && !visible.length" class="text-medium-emphasis py-4 text-center">{{ $t('dmReference.noMatch') }}</div>
        <section v-for="s in shown" :key="s.id" class="mb-4">
          <div class="dm-ref__bar">
            <h2 class="dm-ref__title"><v-icon size="20" :style="{ color: colorOf(s) }">{{ s.icon || 'mdi-note-text-outline' }}</v-icon>{{ s.title }}</h2>
            <v-spacer />
            <template v-if="editingId !== s.id">
              <v-btn v-if="!query" size="small" variant="text" class="text-none" :prepend-icon="written ? 'mdi-view-grid-outline' : 'mdi-text'" @click="written = !written">{{ $t(written ? 'dmReference.tiles' : 'dmReference.written') }}</v-btn>
              <v-btn icon="mdi-pencil" size="small" variant="text" :aria-label="$t('common.edit')" :title="$t('common.edit')" @click="startEdit(s)" />
            </template>
          </div>
          <!-- Edit in place -->
          <template v-if="editingId === s.id">
            <v-text-field :ref="setTitleField" v-model="draft.title" :label="$t('dmReference.sectionTitle')" variant="outlined" density="compact" class="mb-2" hide-details @keydown.enter="save(s)" />
            <SharedTextArea v-model="draft.body" variant="outlined" density="compact" auto-grow rows="8" hide-details class="dm-ref__editor" />
            <div class="text-body-small text-medium-emphasis mt-1">{{ $t('dmReference.formatHint') }}</div>
            <div class="d-flex flex-wrap align-center ga-2 mt-3">
              <v-btn size="small" color="primary" variant="flat" :loading="saving" @click="save(s)">{{ $t('common.save') }}</v-btn>
              <v-btn size="small" variant="text" @click="editingId = null">{{ $t('common.cancel') }}</v-btn>
              <v-spacer />
              <v-btn size="small" variant="text" icon="mdi-arrow-left" :aria-label="$t('dmReference.earlier')" :title="$t('dmReference.earlier')" :disabled="!!query || sections[0] === s" @click="move(s, -1)" />
              <v-btn size="small" variant="text" icon="mdi-arrow-right" :aria-label="$t('dmReference.later')" :title="$t('dmReference.later')" :disabled="!!query || sections.at(-1) === s" @click="move(s, 1)" />
              <v-btn size="small" variant="text" color="error" icon="mdi-delete-outline" :aria-label="$t('common.delete')" :title="$t('common.delete')" @click="remove(s)" />
            </div>
          </template>
          <SharedScreenGroups v-else :body="query ? filterBody(s) : s.body" :open="written || !!query" :shift="sections.indexOf(s)" />
        </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { SCREEN_COLORS } from '~/utils/dmScreen'

/**
 * DM Screen: the DM's own rules and reminders, on the Rules page and in the
 * side panel. One section at a time, shown as tiles; every section can be
 * edited in place (plain text with DM Hero's light formatting).
 */
interface Section { id: number, title: string, icon: string | null, body: string, sort_order: number }

const props = defineProps<{ search?: string }>()
const { t } = useI18n()
const tone = useThemeTone()
const campaignStore = useCampaignStore()
const campaignId = computed(() => campaignStore.activeCampaignIdNumber)

const sections = ref<Section[]>([])
const loading = ref(false)
const typed = ref<string | null>('')
const query = computed(() => (props.search ?? typed.value ?? '').trim())
const activeId = ref<number | null>(null)
/** The tiles' text written out instead of behind them */
const written = ref(false)
const editingId = ref<number | null>(null)
const draft = ref({ title: '', body: '' })
const saving = ref(false)

const openKey = computed(() => `dmhero.dmReference.section.${campaignId.value}`)
const WRITTEN = 'dmhero.dmReference.written'
const colorOf = (s: Section) => tone(SCREEN_COLORS[sections.value.indexOf(s) % SCREEN_COLORS.length]!)

async function load() {
  if (!campaignId.value) return
  loading.value = true
  try {
    sections.value = await $fetch<Section[]>('/api/dashboard/reference', { query: { campaignId: campaignId.value } })
    let saved = null
    try {
      saved = Number(localStorage.getItem(openKey.value))
      written.value = localStorage.getItem(WRITTEN) === '1'
    }
    catch {
      // storage blocked: start with the first one
    }
    activeId.value = (sections.value.find(s => s.id === saved) ?? sections.value[0])?.id ?? null
  }
  finally {
    loading.value = false
  }
}
onMounted(load)
watch(campaignId, load)

watch([activeId, written], ([id, all]) => {
  try {
    localStorage.setItem(openKey.value, String(id))
    localStorage.setItem(WRITTEN, all ? '1' : '0')
  }
  catch {
    // storage blocked: fine for this visit
  }
})

const words = computed(() => query.value.toLowerCase().split(/\s+/).filter(Boolean))
const matches = (text: string) => words.value.every(w => text.toLowerCase().includes(w))

const visible = computed(() => {
  if (!words.value.length) return sections.value
  return sections.value.filter(s => matches(`${s.title}\n${s.body}`))
})

const shown = computed(() => query.value ? visible.value : sections.value.filter(s => s.id === activeId.value))
function pick(s: Section) {
  typed.value = ''
  editingId.value = null
  activeId.value = s.id
}

/** When searching, keep only the matching lines and the headings above them (a title match shows everything). */
function filterBody({ title, body }: Section) {
  if (matches(title)) return body
  const lines = body.split('\n')
  if (!lines.some(l => matches(l))) return body
  const out: string[] = []
  let heading: string | null = null
  for (const l of lines) {
    if (/^\s*#/.test(l)) {
      heading = l
      continue
    }
    if (!matches(l)) continue
    if (heading) {
      out.push(heading)
      heading = null
    }
    out.push(l)
  }
  return out.join('\n')
}

type TitleField = { focus: () => void, $el?: HTMLElement }
const titleField = shallowRef<TitleField | null>(null)
function setTitleField(el: unknown) {
  titleField.value = (el as TitleField | null) ?? null
}
async function startEdit(s: Section, focusTitle = false) {
  editingId.value = s.id
  draft.value = { title: s.title, body: s.body }
  if (!focusTitle) return
  await nextTick()
  titleField.value?.focus()
  titleField.value?.$el?.querySelector('input')?.select()
}

async function save(s: Section) {
  if (!draft.value.title.trim()) return
  saving.value = true
  try {
    const updated = await $fetch<Section>(`/api/dashboard/reference/${s.id}`, { method: 'PATCH', body: { title: draft.value.title, body: draft.value.body } })
    Object.assign(s, updated)
    editingId.value = null
  }
  finally {
    saving.value = false
  }
}

async function add() {
  if (!campaignId.value) return
  const created = await $fetch<Section>('/api/dashboard/reference', { method: 'POST', body: { campaignId: campaignId.value, title: t('dmReference.newSection'), body: '' } })
  sections.value.push(created)
  activeId.value = created.id
  startEdit(created, true)
}

async function remove(s: Section) {
  if (!window.confirm(t('dmReference.confirmDelete', { name: s.title }))) return
  await $fetch(`/api/dashboard/reference/${s.id}`, { method: 'DELETE' })
  sections.value = sections.value.filter(x => x.id !== s.id)
  activeId.value = sections.value[0]?.id ?? null
  editingId.value = null
}

async function move(s: Section, dir: -1 | 1) {
  const i = sections.value.indexOf(s)
  const j = i + dir
  if (j < 0 || j >= sections.value.length) return
  const list = [...sections.value]
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  sections.value = list
  await $fetch('/api/dashboard/reference/reorder', { method: 'PATCH', body: { ids: list.map(x => x.id) } })
}
</script>

<style scoped>
.dm-ref {
  container: screen / inline-size;
}
.dm-ref__sections {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(165px, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
.dm-ref__section {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 52px;
  padding: 7px 13px;
  font-size: 14.5px;
  line-height: 1.2;
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
  border-radius: 13px;
  background: color-mix(in srgb, var(--ab) 14%, transparent);
  transition: background 0.2s, opacity 0.2s;
}
.dm-ref__section .v-icon {
  color: var(--ab);
}
.dm-ref__section:hover {
  background: color-mix(in srgb, var(--ab) 28%, transparent);
}
.dm-ref__section--on,
.dm-ref__section--on:hover {
  background: color-mix(in srgb, var(--ab) 45%, transparent);
}
.dm-ref__section--off {
  opacity: 0.4;
}
.dm-ref__section--add {
  --ab: rgb(var(--v-theme-on-surface));
  background: none;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.25);
}
.dm-ref__bar {
  display: flex;
  align-items: center;
  min-height: 40px;
  margin-bottom: 4px;
}
.dm-ref__title {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 18px;
  font-weight: 700;
}
.dm-ref__editor :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.8125rem;
}
@container screen (max-width: 520px) {
  .dm-ref__sections {
    grid-template-columns: repeat(auto-fill, minmax(125px, 1fr));
    gap: 6px;
  }
  .dm-ref__section {
    gap: 7px;
    min-height: 42px;
    padding: 5px 9px;
    font-size: 13px;
  }
  .dm-ref__section .v-icon {
    font-size: 19px !important;
  }
}
</style>
