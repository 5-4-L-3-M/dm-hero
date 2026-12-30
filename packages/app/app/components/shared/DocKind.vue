<template>
  <!-- A letter or page players could read, or a plain document that's only the DM's -->
  <v-btn v-if="doc.file_type !== 'pdf' && doc.document_type !== 'character_sheet'" size="small" variant="text" :icon="on ? 'mdi-file-document-outline' : 'mdi-script-text-outline'" :loading="busy" :aria-label="$t(on ? 'pages.toDoc' : 'pages.toPage')" @click.stop="flip"><v-icon /><v-tooltip activator="parent" location="top">{{ $t(on ? 'pages.toDoc' : 'pages.toPage') }}<br /><span class="text-medium-emphasis">{{ $t(on ? 'pages.toDocHint' : 'pages.toPageHint') }}</span></v-tooltip></v-btn>
</template>

<script setup lang="ts">
import { isPage } from '~~/types/page-words'

const props = defineProps<{ doc: { id: number, document_type?: string | null, file_type?: string | null }, entityId: number }>()
const emit = defineEmits<{ kind: [type: string | null] }>()
const snackbar = useSnackbarStore()
const store = usePlayerBoardStore()
const campaign = useCampaignStore()
const { t } = useI18n()
const busy = ref(false)
const on = computed(() => isPage(props.doc))

async function flip() {
  busy.value = true
  try {
    const saved = await $fetch<{ document_type: string | null }>(`/api/entities/${props.entityId}/documents/${props.doc.id}` as string, { method: 'PATCH', body: { is_page: !on.value } })
    emit('kind', saved.document_type)
    // One that was on the stream has just come down
    await store.load(campaign.activeCampaignIdNumber)
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
  }
  busy.value = false
}
</script>
