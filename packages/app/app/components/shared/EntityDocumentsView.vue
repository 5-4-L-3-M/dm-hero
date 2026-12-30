<template>
  <div class="pa-4">
    <!-- Loading State -->
    <div v-if="loading" class="text-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <!-- Empty State -->
    <div v-else-if="documents.length === 0" class="text-center py-8 text-medium-emphasis">
      {{ emptyMessage }}
    </div>

    <!-- Letters and pages, on their paper -->
    <SharedPageReader v-if="!loading && pages.length" v-model="openId" :pages="pages" :entity-id="entityId" :class="{ 'mb-4': plain.length }">
      <template #tools="{ doc }">
        <slot name="tools" :doc="doc" />
        <SharedDocKind v-if="entityId" :doc="doc" :entity-id="entityId" @kind="k => (doc.document_type = k)" />
      </template>
    </SharedPageReader>

    <!-- The DM's own documents -->
    <v-expansion-panels v-if="!loading && plain.length" v-model="openPanel" variant="accordion">
      <v-expansion-panel v-for="doc in plain" :key="doc.id" :value="doc.id">
        <v-expansion-panel-title>
          <v-icon start>{{ doc.file_type === 'pdf' ? 'mdi-file-pdf-box' : 'mdi-file-document' }}</v-icon>
          <span>{{ doc.title }}</span>
          <v-chip v-if="doc.file_type === 'pdf'" size="x-small" color="error" class="ml-2">PDF</v-chip>
          <v-spacer />
          <span v-if="entityId" class="d-inline-flex align-center mr-1" @click.stop @keydown.stop>
            <slot name="tools" :doc="doc" />
            <SharedSendToBoard v-if="doc.file_type !== 'pdf'" only-dashboards :page="{ id: doc.id, title: doc.title }" :entity-id="entityId" />
            <SharedDocKind :doc="doc" :entity-id="entityId" @kind="k => (doc.document_type = k)" />
          </span>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <!-- PDF Document -->
          <div v-if="doc.file_type === 'pdf'" class="d-flex flex-column align-center py-4">
            <v-icon size="64" color="error" class="mb-4">mdi-file-pdf-box</v-icon>
            <div class="d-flex ga-2">
              <v-btn
                prepend-icon="mdi-eye"
                color="primary"
                variant="outlined"
                @click="previewPdf(doc)"
              >
                {{ $t('documents.previewPdf') }}
              </v-btn>
              <v-btn
                prepend-icon="mdi-download"
                color="secondary"
                variant="outlined"
                @click="downloadPdf(doc)"
              >
                {{ $t('common.download') }}
              </v-btn>
            </div>
          </div>
          <!-- Markdown Document -->
          <ClientOnly v-else>
            <MdPreview
              class="own"
              :model-value="live && doc.content ? live(doc.content) : doc.content || ''"
              :language="currentLocale"
              :theme="editorTheme"
              :sanitize="sanitizeHtml"
              @click="handleClick"
            />
          </ClientOnly>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>

    <!-- PDF Preview Dialog -->
    <v-dialog v-model="showPdfPreview" max-width="1200" scrollable>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon icon="mdi-file-pdf-box" class="mr-2" />
          {{ viewingPdf?.title }}
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" @click="showPdfPreview = false" />
        </v-card-title>
        <v-divider />
        <v-card-text style="height: 80vh; overflow-y: auto">
          <ClientOnly>
            <VuePdfEmbed
              v-if="viewingPdf?.file_path"
              :source="`/documents/${viewingPdf.file_path}`"
              class="pdf-viewer"
            />
          </ClientOnly>
        </v-card-text>
        <v-divider />
        <v-card-actions>
          <v-spacer />
          <v-btn
            prepend-icon="mdi-download"
            color="primary"
            variant="text"
            @click="downloadPdf(viewingPdf!)"
          >
            {{ $t('common.download') }}
          </v-btn>
          <v-btn variant="text" @click="showPdfPreview = false">
            {{ $t('common.close') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

  </div>
</template>

<script setup lang="ts">
import { kindColor } from '~/utils/entityColors'
import { isPage } from '~~/types/page-words'
import { MdPreview } from 'md-editor-v3'
import 'md-editor-v3/lib/preview.css'
import { useTheme } from 'vuetify'

// Lazy import VuePdfEmbed to avoid SSR issues
const VuePdfEmbed = defineAsyncComponent(() => import('vue-pdf-embed'))

type EntityType = 'npc' | 'location' | 'item' | 'faction' | 'lore' | 'player' | 'session'

interface Document {
  id: number
  title: string
  content: string
  file_type?: 'markdown' | 'pdf'
  file_path?: string | null
  shown_at?: string | null
  document_type?: string | null
}

interface Props {
  documents: Document[]
  loading?: boolean
  emptyMessage: string
  /** Whose they are; with it they can go to the players and onto a dashboard */
  entityId?: number
  /** Puts today's numbers into a written sheet while it's read */
  live?: (text: string) => string
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  live: undefined,
  entityId: undefined,
})

/** The one to start with, or that's being read */
const openId = defineModel<number | null>('open', { default: null })
const pages = computed(() => props.documents.filter(isPage))
const plain = computed(() => props.documents.filter(d => !isPage(d)))
const openPanel = ref<number | undefined>(openId.value ?? undefined)
watch(openId, id => plain.value.some(d => d.id === id) && (openPanel.value = id!))

const { locale } = useI18n()
const theme = useTheme()
const entitiesStore = useEntitiesStore()

// Theme & Locale
const currentLocale = computed(() => (locale.value === 'de' ? 'de-DE' : 'en-US'))
const editorTheme = computed<'light' | 'dark'>(() =>
  theme.global.current.value.dark ? 'dark' : 'light',
)

const openEntry = useOpenEntry()
const tone = useThemeTone()

// PDF Preview state
const showPdfPreview = ref(false)
const viewingPdf = ref<Document | null>(null)

function previewPdf(doc: Document) {
  viewingPdf.value = doc
  showPdfPreview.value = true
}

function downloadPdf(doc: Document) {
  if (!doc.file_path) return

  try {
    const link = document.createElement('a')
    link.href = `/documents/${doc.file_path}?download=1`
    link.download = `${doc.title}.pdf`
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
  catch (error) {
    console.error('Failed to download PDF:', error)
  }
}

// Helper functions
function resolveEntityName(type: string, id: number): string {
  switch (type) {
    case 'npc':
      return entitiesStore.npcs?.find(e => e.id === id)?.name || `NPC #${id}`
    case 'location':
      return entitiesStore.locations?.find(e => e.id === id)?.name || `Location #${id}`
    case 'item':
      return entitiesStore.items?.find(e => e.id === id)?.name || `Item #${id}`
    case 'faction':
      return entitiesStore.factions?.find(e => e.id === id)?.name || `Faction #${id}`
    case 'lore':
      return entitiesStore.lore?.find(e => e.id === id)?.name || `Lore #${id}`
    case 'player': {
      const player = entitiesStore.players?.find(e => e.id === id)
      return player?.name || `Player #${id}`
    }
    case 'session':
      return `Session #${id}`
    default:
      return `Entity #${id}`
  }
}

function resolvePlayerHumanName(id: number): string | null {
  const player = entitiesStore.players?.find(e => e.id === id)
  return player?.metadata?.player_name || null
}

function getEntityIcon(type: string): string {
  const icons: Record<string, string> = {
    npc: 'mdi-account',
    location: 'mdi-map-marker',
    item: 'mdi-sword',
    faction: 'mdi-shield',
    lore: 'mdi-book-open-variant',
    player: 'mdi-account-star',
    session: 'mdi-calendar',
  }
  return icons[type] || 'mdi-link'
}

function sanitizeHtml(html: string): string {
  const buildBadge = (type: string, id: string, entityId: number) => {
    const name = resolveEntityName(type, entityId)
    const icon = getEntityIcon(type)
    const color = tone(kindColor(type))

    let displayHtml = name
    if (type === 'player') {
      const humanName = resolvePlayerHumanName(entityId)
      if (humanName) {
        displayHtml = playerBadgeLabel(name, humanName)
      }
      else {
        displayHtml = `<em>${name}</em>`
      }
    }

    return entityBadgeHtml(type, id, color, icon, displayHtml)
  }

  // Handle new format {{type:id}}
  let result = html.replace(/\{\{(\w+):(\d+)\}\}/g, (_match, type, id) => {
    const entityId = parseInt(id, 10)
    return buildBadge(type, id, entityId)
  })

  // Handle legacy format [Name](type:id)
  result = result.replace(/<a[^>]*href="(\w+):(\d+)"[^>]*>([^<]+)<\/a>/g, (_match, type, id) => {
    const entityId = parseInt(id, 10)
    return buildBadge(type, id, entityId)
  })

  return result
}

function handleClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  const badge = target.closest('.entity-badge')

  if (badge) {
    event.preventDefault()
    event.stopPropagation()

    const type = badge.getAttribute('data-type') as EntityType
    const id = badge.getAttribute('data-id')

    if (type && id) {
      openEntry(type, Number.parseInt(id), badge.textContent?.trim(), target)
    }
  }
}
</script>

<style scoped>
/* On the panel's own color, not in a box */
.own.md-editor {
  --md-bk-color: transparent;

  background: transparent;
}
.own :deep(.md-editor-preview-wrapper) {
  padding: 0;
}
.own :deep(.md-editor-preview) {
  font-size: 15px;
  color: rgb(var(--v-theme-on-surface));
}
.own :deep(.md-editor-preview :is(h1, h2, h3, h4)) {
  margin: 14px 0 6px;
  font-size: 17px;
  line-height: 1.3;
  color: inherit;
}
.own :deep(.md-editor-preview > :first-child) {
  margin-top: 0;
}
.pdf-viewer {
  width: 100%;
  min-height: 600px;
}
</style>
