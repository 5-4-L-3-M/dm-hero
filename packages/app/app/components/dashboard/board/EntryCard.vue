<template>
  <div v-if="doc" class="entry">
    <div class="entry__top"><SharedEntityLink v-if="of" :id="of.id" pill :type="of.type" :name="of.name" /><v-spacer /><SharedShowPage v-if="isPage(doc)" :doc="doc" @seen="at => (doc!.shown_at = at)" /></div>
    <SharedPaperPage v-if="isPage(doc)" :content="doc.content" />
    <SharedFormattedText v-else :text="doc.content.replace(/^[ \t]*>[ \t]?/gm, '')" />
  </div>
  <div v-else-if="entity">
    <SharedEntityPreviewBody v-if="card.full" :entity-type="kind" :entity-id="entity.id" @open="(type, id, name) => tabs.open(type, id, name)" />
    <template v-else>
      <img v-if="entity.image_url" :src="`/uploads/${entity.image_url}`" alt="" class="entry__pic" />
      <SharedEntityLink :id="entity.id" class="entry__name" :type="entity.type" :name="entity.name" />
      <SharedFormattedText v-if="entity.description" :text="entity.description" />
    </template>
  </div>
  <div v-else-if="gone" class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.entry.gone') }}</div>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import { isPage } from '~~/types/page-words'
import type { EntityPeek } from '~~/types/entity-peek'

/** One person, place, item … or one written page, kept on a dashboard */
const props = defineProps<{ config: Record<string, unknown> }>()
const emit = defineEmits<{ name: [name: string] }>()
const card = useBoardCard()
const tabs = useEntityTabsStore()
const story = useStoryBoardStore()

interface Page { title: string, id: number, content: string, file_type: string | null, document_type: string | null, shown_at: string | null }
const entity = ref<EntityPeek | null>(null)
const doc = ref<Page | null>(null)
const gone = ref(false)
const kind = computed(() => toPreviewType(entity.value?.type) ?? 'npc')
/** The entry a page belongs to */
const of = computed(() => story.entities.find(e => e.id === Number(props.config.id)) ?? null)

async function load() {
  const { id, document } = props.config
  if (document) doc.value = await $fetch<Page>(`/api/entities/${id}/documents/${document}` as string).catch(() => null)
  else entity.value = await $fetch<EntityPeek>(`/api/links/peek/${id}` as string).catch(() => null)
  const name = doc.value?.title ?? entity.value?.name
  gone.value = !name
  // Renamed since: the card's title follows
  if (name && name !== props.config.name) emit('name', name)
}
const { version } = useLiveRefresh()
watch([() => props.config.id, () => props.config.document, version], load, { immediate: true })
</script>

<style scoped>
.entry__top {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.entry__pic {
  float: left;
  width: min(38%, 170px);
  max-height: 230px;
  margin: 0 14px 8px 0;
  object-fit: cover;
  object-position: 50% 15%;
  border-radius: 10px;
}
.entry__name {
  display: block;
  margin-bottom: 4px;
  font-size: 17px;
  font-weight: 700;
}
</style>
