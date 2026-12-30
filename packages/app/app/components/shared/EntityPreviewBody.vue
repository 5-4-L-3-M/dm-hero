<template>
  <div>
    <v-progress-linear v-if="loading && !entity" indeterminate class="mb-3" />

    <template v-if="entity">
      <PlacesPeople v-if="type === 'location' && entityId && previewTab !== 'shop'" :id="entityId" />
      <v-tabs v-if="showShopTab" v-model="previewTab" density="compact" class="mb-3">
        <v-tab value="overview">
          <v-icon start>mdi-information</v-icon>
          {{ $t('common.details') }}
        </v-tab>
        <v-tab value="shop">
          <v-icon start>mdi-store</v-icon>
          {{ $t('shop.title') }}
        </v-tab>
      </v-tabs>

      <WorldOnEntry v-if="entityId && type !== 'npc' && previewTab !== 'shop'" :entity-id="entityId" can-mark :place="type === 'location'" />
      <ShopStalls v-if="showShopTab && previewTab === 'shop'" :location-id="entityId!" :name="entity.name" />

      <div v-else>
        <!-- NPC Details: everything at a glance -->
        <template v-if="type === 'npc'">
          <SharedWho :name="entity.name" :image="entity.image_url" :facts="facts">
            <SharedStatusPill :model-value="npcStatus" :empty="$t('listFilter.noStatus')" :options="statusLooks.people.value" @update:model-value="setNpcStatus" />
          </SharedWho>

          <!-- Card lines, where someone still has them -->
          <SharedPersonCard v-if="entityId" :id="entityId" plain bare class="mb-3" />
          <SharedReading v-if="npcStory" :text="npcStory" :chosen="readingChosen" class="mb-3" @move="moveReading" />
          <div class="adds">
            <input v-if="adding === 'wants'" v-model="wants" autofocus class="bare adds__text" :placeholder="$t('reading.wantsHint')" :aria-label="$t('reading.wantsHint')" maxlength="500" @keydown.enter="addWants" @keydown.esc="adding = null" @blur="addWants" />
            <SharedNotYet v-if="adding === 'notYet' && entityId" :entity-id="entityId" can-add only-add class="adds__text" />
            <button type="button" class="bare" @click="adding = 'wants'"><v-icon size="17">mdi-plus</v-icon>{{ $t('reading.wants') }}<v-tooltip activator="parent" location="top">{{ $t('reading.wantsHint') }}</v-tooltip></button>
            <button type="button" class="bare" @click="adding = adding === 'notYet' ? null : 'notYet'"><v-icon size="17">mdi-plus</v-icon>{{ $t('notYet.title') }}<v-tooltip activator="parent" location="top" max-width="260">{{ $t('reading.notYetHint') }}</v-tooltip></button>
            <button v-if="!carries && adding !== 'bag'" type="button" class="bare" @click="adding = 'bag'"><v-icon size="17">mdi-plus</v-icon>{{ $t('loot.addBag') }}</button>
            <button v-if="statRef && !statRef.block" type="button" class="bare" @click="statRef.add()"><v-icon size="17">{{ statRef.found ? 'mdi-auto-fix' : 'mdi-plus' }}</v-icon>{{ statRef.found ? $t('statblock.fromNotes') : $t('statblock.title') }}</button>
          </div>
          <!-- What they have on them, ready to be looted -->
          <SharedPreviewSection v-if="entityId && (adding === 'bag' || carries)" id="npc-bag" :title="$t('loot.bag')" icon="mdi-sack">
            <PlayerInventoryTab :player-id="entityId" :npc="entity.name" @changed="loadCarries" />
          </SharedPreviewSection>
          <WorldOnEntry v-if="entityId" :entity-id="entityId" can-mark />
          <!-- Attacks and checks roll on click -->
          <StatblockNpcSection v-if="entityId" ref="statRef" bare :entity-id="entityId" :name="entity.name" class="mb-4" @notes-changed="load()" />
          <SharedFormattedText v-if="entity.notes" :text="entity.notes" fold class="text-body-medium mt-3" />
        </template>

        <!-- Places, items, factions and lore: picture and facts, then the text in folds -->
        <template v-if="type === 'location' || type === 'item' || type === 'faction' || type === 'lore'">
          <SharedWho :name="entity.name" :image="entity.image_url" :facts="facts" :wide="type === 'location'">
            <SharedQuestItemPick v-if="type === 'item'" :item-id="entityId" />
          </SharedWho>
          <SharedNotYet v-if="entityId && type === 'location'" :entity-id="entityId" can-add class="mb-3" />
          <SharedFormattedText v-if="entity.description" :text="entity.description" fold class="text-body-medium mb-3" />
          <SharedPreviewSection v-if="thingValue('goals')" id="goals" :title="$t('factions.goals')" icon="mdi-target">
            <SharedFormattedText :text="thingValue('goals')" class="text-body-medium" />
          </SharedPreviewSection>
          <SharedFormattedText v-if="entity.notes" :text="entity.notes" fold class="text-body-medium mt-3" />
          <FactionAgendaList v-if="type === 'faction' && campaignId && entityId" :campaign-id="campaignId" :faction-id="entityId" class="mt-4" />
        </template>

        <!-- Quest Details: everything at a glance, objectives tickable -->
        <template v-if="type === 'quest'">
          <SharedWho :name="entity.name" :image="entity.image_url" :facts="{ ...facts, marks: facts.marks.filter(f => f.key !== 'status'), facts: facts.facts.filter(f => f.key !== 'steps') }">
            <SharedStatusPill :model-value="quest.status" :options="statusLooks.quests.value" @update:model-value="setQuestStatus" />
            <SharedFact v-if="questStoryline" :color="storylineColor(questStoryline)" icon="mdi-timeline-text">{{ questStoryline.name }}</SharedFact>
            <SharedFact v-if="entity.giver_hidden" icon="mdi-eye-off">{{ $t('quests.giverHiddenShort') }}</SharedFact>
          </SharedWho>
          <div v-if="questInvolved.length" class="d-flex flex-wrap ga-2 mb-3">
            <SharedEntityLink v-for="e in questInvolved" :id="e.id" :key="e.id" pill :type="e.type" :name="e.name" />
          </div>

          <SharedFormattedText v-if="entity.description" :text="entity.description" fold class="text-body-medium mb-3" />

          <!-- What it takes, and who has it -->
          <div v-if="questThings.length" class="things">
            <span v-for="i in questThings" :key="i.item_id"><SharedThing :id="i.item_id" :fallback="{ name: i.name, type: 'Item', image_url: i.image_url }" /><small v-if="i.holders.length">{{ $t('questItems.with', { names: i.holders.map(h => h.name).join(', ') }) }}</small></span>
          </div>

          <template v-if="quest.objectives.length">
            <div class="d-flex align-center mb-1">
              <strong>{{ $t('quests.objectives') }}</strong>
              <v-spacer />
              <span class="text-body-small text-medium-emphasis">{{ stepsText(quest.objectives) }}</span>
            </div>
            <QuestsSteps :objectives="quest.objectives" :style="{ '--c': tone(QUEST_STATUS_TONES[quest.status]) }" class="mb-2" />
            <QuestsObjective v-for="(o, i) in quest.objectives" :key="i" :objective="o" @change="changeObjective(i, $event)" />
          </template>

          <!-- The quest and its story are one thing: what's planned behind it -->
          <SharedPreviewSection v-if="questStories.length" id="quest-story" :title="$t('quests.story')" icon="mdi-vector-square" class="mt-3">
            <template v-for="c in questStories" :key="c.id">
              <SharedFormattedText v-if="c.notes" :text="c.notes" fold class="text-body-medium mb-2" />
              <StoryBeatRow v-for="b in c.beats" :key="b.id" :beat="b" plain @edit="editBeat = b" @toggle-tray="storyStore.updateBeat(b.id, { in_tray: b.tray_order === null })" />
              <div v-if="!c.beats.length" class="text-body-small text-medium-emphasis">{{ $t('quests.noScenes') }}</div>
            </template>
          </SharedPreviewSection>
          <StoryBeatDialog :model-value="!!editBeat" :beat="editBeat" @update:model-value="editBeat = null" />
        </template>

        <!-- Player Details -->
        <template v-if="type === 'player'">
          <SharedWho :name="entity.name" :image="entity.image_url" :facts="facts" />
          <PlayersChampionPanel v-if="entityId" :id="entityId" class="mb-2" />
          <!-- The numbers people ask for all night, right under HP -->
          <SharedPreviewSection v-if="hasStats" id="sheet" :title="$t('stats.sheet')" icon="mdi-arm-flex">
            <SharedEntityPreviewStats :entity-id="entityId!" :hide="pcHide" :metadata="npcMeta" />
          </SharedPreviewSection>
          <PlayersAbilities v-if="entityId" :id="entityId" />
          <!-- Purse, weight and everything they carry -->
          <SharedPreviewSection id="inventory" :title="$t('inventory.tab')" icon="mdi-bag-personal">
            <PlayerInventoryTab v-if="entityId" :player-id="entityId" />
          </SharedPreviewSection>
          <ChampionsPanel v-if="entityId" :id="entityId" />
          <SharedFormattedText v-if="pcStory" :text="pcStory" fold class="text-body-medium mt-3" />
          <SharedFormattedText v-if="entity.notes" :text="entity.notes" fold class="text-body-medium mt-3" />
        </template>

        <ChampionsCluesHere v-if="entityId && type !== 'player'" :entity-id="entityId" />

        <!-- Images beyond the main one -->
        <SharedPreviewSection v-if="gallery.length > 1" id="images" :title="$t('preview.sections.images')" icon="mdi-image-multiple" :count="gallery.length">
          <div class="gallery">
            <a v-for="img in gallery" :key="img.id" :href="`/uploads/${img.image_url}`" target="_blank" rel="noopener" class="gallery__item">
              <v-img :src="`/uploads/${img.image_url}`" :alt="img.caption || entity.name" aspect-ratio="1" cover class="rounded" />
            </a>
          </div>
        </SharedPreviewSection>

        <!-- Place category (map pin colour, roster heading) -->
        <div v-if="type === 'location' && entity" class="d-flex align-center flex-wrap ga-2 mb-3">
          <span class="text-body-small text-medium-emphasis">{{ $t('places.category') }}:</span>
          <v-menu>
            <template #activator="{ props: menu }">
              <v-chip v-bind="menu" size="small" :style="placeCategory ? { background: `color-mix(in srgb, ${placeCategory.color} 24%, transparent)` } : undefined" variant="outlined" :prepend-icon="placeCategory?.icon ?? 'mdi-shape-outline'" append-icon="mdi-menu-down">
                {{ placeCategory?.name ?? $t('places.uncategorized') }}
              </v-chip>
            </template>
            <v-list density="compact">
              <v-list-item v-for="c in placesStore.categories" :key="c.id" :prepend-icon="c.icon" :title="c.name" :active="placeCategory?.id === c.id" @click="placesStore.setLocation(Number(entity.id), c.id)">
                <template #prepend><v-icon :color="c.color">{{ c.icon }}</v-icon></template>
              </v-list-item>
              <v-divider />
              <v-list-item prepend-icon="mdi-auto-fix" :title="$t('places.guess')" @click="placesStore.setLocation(Number(entity.id), null)" />
            </v-list>
          </v-menu>
          <span v-if="placeCategory && !placesStore.isExplicit(Number(entity.id))" class="text-body-small text-medium-emphasis">({{ $t('places.guess') }})</span>
        </div>

        <!-- Reputation: how they feel about the party (and met, for NPCs) -->
        <SharedPreviewSection v-if="repSubject" id="reputation" :title="$t('reputation.title')" icon="mdi-scale-balance">
          <RepSection :subject="repSubject" />
        </SharedPreviewSection>

        <!-- Roster: the roles at this place, or the roles this NPC fills -->
        <SharedPreviewSection v-if="rosterRoles.length" id="roster" :title="type === 'npc' ? $t('roster.rolesTitle') : $t('roster.title')" icon="mdi-account-box-multiple" :count="rosterRoles.length">
          <div v-for="r in rosterRoles" :key="r.id" class="py-1 roster-row">
            <div class="d-flex align-center flex-wrap ga-1">
              <span class="font-weight-medium">{{ r.role }}</span>
              <template v-if="type === 'npc'">
                <span class="text-medium-emphasis">{{ $t('roster.at') }}</span>
                <SharedEntityLink :id="r.location_id" type="Location" :name="r.location_name" />
              </template>
              <template v-else>
                <span class="text-medium-emphasis">·</span>
                <SharedEntityLink v-if="r.npc" :id="r.npc.id" type="NPC" :name="r.npc.name" />
                <span v-else class="text-warning">{{ $t('roster.open') }}</span>
              </template>
            </div>
            <div v-if="r.note" class="text-body-small text-medium-emphasis">{{ r.note }}</div>
          </div>
        </SharedPreviewSection>

        <!-- Connections grouped like the editor's tabs: NPCs, Items, Locations … -->
        <SharedPreviewSection
          v-for="g in connectionGroups"
          :id="`group-${g.type}`"
          :key="g.type"
          :title="g.title"
          :icon="g.icon"
          :count="g.items.length"
        >
          <v-list density="compact" class="py-0 bg-transparent">
            <v-list-item
              v-for="c in g.items"
              :key="c.relationId"
              :disabled="!toPreviewType(c.entityType)"
              rounded
              class="px-1"
              @click="openConnection(c)"
            >
              <template #prepend>
                <v-avatar size="32" class="mr-1">
                  <v-img v-if="c.entityImageUrl" :src="`/uploads/${c.entityImageUrl}`" cover />
                  <SharedEntityIcon v-else :id="c.entityId" :type="c.entityType" size="20" />
                </v-avatar>
              </template>
              <v-list-item-title>{{ c.entityName }}</v-list-item-title>
              <v-list-item-subtitle>{{ relationLabel(c.relationType) }}</v-list-item-subtitle>
              <template v-if="toPreviewType(c.entityType)" #append>
                <v-icon size="small" class="text-medium-emphasis">mdi-tab-plus</v-icon>
              </template>
            </v-list-item>
          </v-list>
        </SharedPreviewSection>

        <!-- NPC notes (the editor's Notes tab) -->
        <SharedPreviewSection v-if="npcNotes.length" id="notes" :title="$t('common.notes')" icon="mdi-note-text" :count="npcNotes.length">
          <div v-for="n in npcNotes" :key="n.id" class="mb-2">
            <SharedFormattedText :text="n.content" class="text-body-medium" />
          </div>
        </SharedPreviewSection>

        <!-- Documents (DM secrets, letters, handouts) -->
        <SharedPreviewSection v-if="documents.length > 0" id="documents" :title="$t('documents.title')" icon="mdi-file-document" :count="documents.length">
          <SharedEntityDocumentsView :documents="documents" :entity-id="entityId ?? undefined" :live="liveSheet" empty-message="" class="mx-n4" />
        </SharedPreviewSection>

        <!-- Stats -->
        <SharedEntityPreviewStats v-if="entityId && type === 'npc'" :entity-id="entityId" class="mt-4" />
        <!-- Roll tables tagged here (rumors at this place, encounters on this quest …) -->
        <RollTablesSection v-if="entityId && type !== 'player'" :entity-id="entityId" class="mt-4" />
      </div>
    </template>

    <div v-else-if="!loading" class="text-center text-medium-emphasis py-8">
      <v-icon size="48" class="mb-2">mdi-help-circle-outline</v-icon>
      <div>{{ $t('preview.notFound') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { liveSheetText } from '~~/types/sheet'
import PlayerInventoryTab from '~/components/players/PlayerInventoryTab.vue'
import { cardFromDescription } from '~~/types/cards'
import { isCarriedRelation } from '~~/types/inventory'
import { isShopLocationType } from '~~/types/shop'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { OWN_ENTRY } from '~/composables/useNameIndex'
import { toPreviewType } from '~/stores/entityTabs'
import FactionAgendaList from '~/components/story/FactionAgendaList.vue'
import { withoutGoldLine } from '~~/types/player'
import type { ReadingPart } from '~~/types/reading'
import type { NPC } from '~~/types/npc'
import type { Roster, RosterRole } from '~~/types/roster'
import RepSection from '~/components/reputation/RepSection.vue'
import { QUEST_STATUS_TONES, readQuestMetadata, storylineColor, type LinkedEntity, type QuestObjective, type QuestStatus, type StoryBeat } from '~~/types/story'
import type { EntityPreviewType } from './EntityPreviewDialog.vue'

/**
 * The read view of one entity — used by the quick-preview popup and by the
 * entry tabs side panel. Loads the entity, every connection (clickable, opens
 * as a tab), documents and stats; shops get a Shop tab.
 */
const props = defineProps<{
  entityType: EntityPreviewType
  entityId: number | null
}>()

const emit = defineEmits<{
  loaded: [entity: PreviewEntity | null]
  open: [type: EntityPreviewType, id: number, name: string]
}>()

export interface PreviewEntity {
  id: number
  name: string
  description?: string | null
  image_url?: string | null
  notes?: string | null
  metadata?: Record<string, unknown> | null
  [key: string]: unknown
}

interface Connection {
  relationId: number
  entityId: number
  entityName: string
  entityType: string
  entityIcon: string
  entityColor: string
  entityImageUrl: string | null
  relationType: string
  direction: 'outgoing' | 'incoming'
}

interface EntityDocument {
  id: number
  title: string
  content: string
  file_type?: 'markdown' | 'pdf'
  file_path?: string
  shown_at?: string | null
  document_type?: string | null
}

const { relationLabel } = useRelationLabel()

const type = computed(() => props.entityType.toLowerCase() as EntityPreviewType)
const entity = ref<PreviewEntity | null>(null)
const connections = ref<Connection[]>([])
const documents = ref<EntityDocument[]>([])
const loading = ref(false)
const previewTab = ref<'overview' | 'shop'>('overview')

const locationType = computed(() =>
  ((entity.value?.metadata as { type?: string } | null)?.type ?? (entity.value as { type?: string } | null)?.type) || null,
)
const showShopTab = computed(() => type.value === 'location' && (isShopLocationType(locationType.value ?? undefined) || hasStock.value))
const hasStock = useHasStock(() => (type.value === 'location' ? props.entityId : null))

const campaignId = computed(() => useCampaignStore().activeCampaignIdNumber)
const { t } = useI18n()
const tone = useThemeTone()
provide(OWN_ENTRY, computed(() => props.entityId))
const cards = useCardsStore()
/** The description without the lines the card above already shows */
const npcStory = computed(() => cardFromDescription(entity.value?.description, cards.slots).rest)
const adding = ref<'wants' | 'notYet' | 'bag' | null>(null)
const carries = ref(false)
/** Coins or things on them? Then their bag shows by itself */
async function loadCarries() {
  const id = props.entityId
  if (type.value !== 'npc' || !id) return
  const [bag, purse] = await Promise.all([
    $fetch<{ items: unknown[] }>(`/api/players/${id}/inventory`).catch(() => null),
    $fetch<{ total: number }>(`/api/players/${id}/coins`).catch(() => null),
  ])
  // The last thing taken: the open bag stays until they look at someone else
  if (id === props.entityId && (bag?.items.length || purse?.total)) carries.value = true
}
watch(() => props.entityId, () => {
  carries.value = false
  loadCarries()
}, { immediate: true })
const wants = ref('')
const statRef = ref<{ block: unknown, found: unknown, add: () => void } | null>(null)
watch(() => props.entityId, () => (adding.value = null))
/** Written under their description, like the rest of what's known about them */
async function addWants() {
  const said = wants.value.trim()
  wants.value = ''
  adding.value = null
  if (!said || !entity.value) return
  const old = (entity.value.description ?? '').trimEnd()
  const last = old.split('\n').at(-1) ?? ''
  const description = `${old}${!old ? '' : /^\s*[-*•]\s/.test(last) ? '\n' : '\n\n'}- **${t('reading.wants')}** ${said}`
  entity.value = { ...entity.value, description }
  await people.updateNPC(entity.value.id, { description })
}
const readingChosen = computed(() => (npcMeta.value.reading ?? {}) as Record<string, string>)
async function moveReading(key: string, part: ReadingPart) {
  if (!entity.value) return
  const metadata = { ...npcMeta.value, reading: { ...readingChosen.value, [key]: part } }
  entity.value = { ...entity.value, metadata }
  await people.updateNPC(entity.value.id, { metadata: metadata as NPC['metadata'] })
}
const npcMeta = computed(() => ((entity.value?.metadata ?? {}) as Record<string, unknown>))
const npcStatus = computed(() => typeof npcMeta.value.status === 'string' ? npcMeta.value.status : '')
const thingValue = (key: string) => {
  const v = entity.value?.[key] ?? npcMeta.value[key]
  return v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim()
}
const npcLocation = ref<{ id: number, name: string } | null>(null)
watch(() => (type.value === 'npc' ? Number(entity.value?.location_id) : type.value === 'location' ? Number(entity.value?.parent_entity_id) : 0) || null, async (id) => {
  npcLocation.value = null
  if (!id) return
  const loc = await $fetch<{ id: number, name: string }>(`/api/locations/${id}`).catch(() => null)
  if (loc && [entity.value?.location_id, entity.value?.parent_entity_id].map(Number).includes(id)) npcLocation.value = { id, name: loc.name }
}, { immediate: true })
const npcFactions = computed(() => (type.value === 'npc' ? connections.value.filter(c => c.entityType === 'Faction') : []))

const partyNow = usePartyStore()
const formAc = computed(() => (type.value === 'player' ? partyNow.byId(Number(props.entityId))?.forms.find(f => f.on)?.ac ?? null : null))
const factsOf = useEntityFacts()
const facts = computed(() => {
  const e = entity.value
  const word = (v: unknown) => (typeof v === 'string' ? v : '')
  return factsOf(type.value, {
    name: e?.name,
    // Some endpoints hand these out beside the metadata, some inside it
    // In another shape its AC counts
    metadata: { ...e, ...npcMeta.value, ...(formAc.value !== null ? { ac: formAc.value } : {}) },
    place: npcLocation.value ?? (type.value === 'quest' && e?.location_name ? { id: Number(e.location_id), name: String(e.location_name) } : null),
    factions: npcFactions.value.map(c => ({ id: c.entityId, name: c.entityName, relation: c.relationType })),
    leader: thingValue('leader_name') || thingValue('leader') ? { id: Number(e?.leader_id) || null, name: word(thingValue('leader_name')) || thingValue('leader') } : null,
    givers: questGivers.value,
  })
})
const statusLooks = useStatusLooks()
const people = useEntitiesStore()
async function setNpcStatus(status: string) {
  if (!entity.value) return
  const metadata = { ...npcMeta.value, status }
  entity.value = { ...entity.value, metadata }
  await people.updateNPC(entity.value.id, { metadata: metadata as NPC['metadata'] })
}
async function setQuestStatus(status: string) {
  if (!entity.value) return
  entity.value = { ...entity.value, status }
  await storyStore.saveQuest(entity.value.id, { status: status as QuestStatus })
}
/** HP lives in the panel above, and what's already a pill isn't said twice */
const pcHide = computed(() => ['hp', ...facts.value.numbers.map(n => n.key)])
const pcStory = computed(() => withoutGoldLine(entity.value?.description))
const hasStats = ref(false)
const sheetValues = ref<Record<string, unknown>>({})
/** A written character sheet shows today's numbers, whatever was typed when it was made */
const liveSheet = computed(() => (type.value === 'player' ? (text: string) => liveSheetText(text, { metadata: npcMeta.value, values: sheetValues.value }) : undefined))

// Quests: status + objectives (tick them off right here)
const quest = computed(() => readQuestMetadata(entity.value ?? {}))
const stepsText = useQuestSteps()
const questItems = useQuestItemsStore()
const questThings = computed(() => (type.value === 'quest' && entity.value ? questItems.forQuest(Number(entity.value.id)) : []))
watch(campaignId, id => questItems.load(id), { immediate: true })
const questInvolved = computed(() => (Array.isArray(entity.value?.involved) ? entity.value.involved as LinkedEntity[] : []))
const storyStore = useStoryBoardStore()
const questStoryline = computed(() => storyStore.storylines.find(l => l.id === quest.value.storyline_id) ?? null)
watch(() => type.value === 'quest' && campaignId.value, (id) => {
  if (id) storyStore.load(id)
}, { immediate: true })
// A quest saved anywhere else (quest board, full dialog) → show the new version
watch(() => storyStore.questVersion, () => {
  if (type.value === 'quest') load()
})
const questStories = computed(() => storyStore.clusters.filter(c => c.quest_id === entity.value?.id).map(c => ({ ...c, beats: storyStore.beatsOf(c.id).filter(b => b.status === 'idea' || b.status === 'ready') })))
const editBeat = ref<StoryBeat | null>(null)
const questGivers = computed(() => {
  const list = (entity.value as { givers?: { id: number, name: string, type: string }[] } | null)?.givers
  if (Array.isArray(list)) return list
  return entity.value?.giver_id && entity.value?.giver_name ? [{ id: Number(entity.value.giver_id), name: String(entity.value.giver_name), type: String(entity.value.giver_type ?? 'NPC') }] : []
})
async function changeObjective(index: number, patch: Partial<QuestObjective>) {
  if (!entity.value) return
  const objectives: QuestObjective[] = quest.value.objectives.map((o, i) => (i === index ? { ...o, ...patch } : o))
  entity.value = { ...entity.value, objectives }
  await $fetch(`/api/quests/${entity.value.id}`, { method: 'PATCH', body: { objectives } })
}

let loadToken = 0
async function load(quiet = false) {
  const id = props.entityId
  const config = ENTITY_PREVIEW_CONFIG[type.value]
  if (!quiet) previewTab.value = 'overview'
  if (!id || !config) {
    entity.value = null
    connections.value = []
    documents.value = []
    return
  }
  const token = ++loadToken
  if (!quiet) loading.value = true
  try {
    const [e, conns, docs] = await Promise.all([
      $fetch<PreviewEntity>(`${config.endpoint}/${id}`).catch(() => null),
      $fetch<{ connections: Connection[] }>(`/api/entities/${id}/connections`).catch(() => ({ connections: [] })),
      $fetch<EntityDocument[]>(`/api/entities/${id}/documents`).catch(() => []),
    ])
    if (token !== loadToken) return // a newer entity was requested meanwhile
    if (quiet && !e) return // keep what's there
    entity.value = e
    connections.value = [...(conns?.connections ?? [])].sort((a, b) =>
      a.entityType.localeCompare(b.entityType) || a.entityName.localeCompare(b.entityName),
    )
    documents.value = Array.isArray(docs) ? docs : []
    emit('loaded', e)
  }
  finally {
    if (token === loadToken) loading.value = false
  }
}

watch(() => [props.entityId, props.entityType], () => load(), { immediate: true })
// Changed somewhere else (Claude, the connector): refresh in place, without a jump
const { version: liveVersion } = useLiveRefresh()
watch(liveVersion, () => {
  if (!props.entityId) return
  load(true)
  loadCarries()
  loadExtras(props.entityId, type.value)
})

// --- the editor's tabs as sections -------------------------------------
interface GalleryImage { id: number, image_url: string, caption: string | null }
const gallery = ref<GalleryImage[]>([])
const npcNotes = ref<{ id: number, content: string }[]>([])
const rosterRoles = ref<RosterRole[]>([])
const placesStore = usePlacesStore()
watch(campaignId, id => placesStore.load(id), { immediate: true })
const placeCategory = computed(() => (type.value === 'location' && entity.value ? placesStore.categoryOf(Number(entity.value.id)) : null))
const REP_TYPES = { npc: 'NPC', faction: 'Faction', location: 'Location' } as const
const repSubject = computed(() => {
  const t = REP_TYPES[type.value as keyof typeof REP_TYPES]
  return t && entity.value ? { id: Number(entity.value.id), name: String(entity.value.name), type: t } : null
})

async function loadExtras(id: number, t: EntityPreviewType) {
  const rosterQuery = t === 'npc' ? { npcId: id } : t === 'location' ? { locationId: id } : null
  const [imgs, stats, notes, roster] = await Promise.all([
    $fetch<GalleryImage[]>(`/api/entities/${id}/images`).catch(() => []),
    t === 'player' ? $fetch<{ stats?: { values?: Record<string, unknown> } } | null>(`/api/entity-stats/${id}` as string).catch(() => null) : Promise.resolve(null),
    t === 'npc' ? $fetch<Array<{ id: number, title: string | null, summary: string | null, notes: string | null }>>(`/api/npcs/${id}/notes`).catch(() => []) : Promise.resolve([]),
    rosterQuery && campaignId.value ? $fetch<Roster>('/api/roster', { query: { campaignId: campaignId.value, ...rosterQuery } }).catch(() => null) : Promise.resolve(null),
  ])
  if (props.entityId !== id) return
  gallery.value = Array.isArray(imgs) ? imgs : []
  hasStats.value = !!stats
  sheetValues.value = stats?.stats?.values ?? {}
  rosterRoles.value = roster?.roles ?? []
  npcNotes.value = (Array.isArray(notes) ? notes : [])
    .map(n => ({ id: n.id, content: [n.title ? `${n.title}:` : null, n.summary, n.notes].filter(Boolean).join('\n') }))
    .filter(n => n.content.trim())
}
watch(() => [props.entityId, props.entityType] as const, ([id, t]) => {
  gallery.value = []
  hasStats.value = false
  npcNotes.value = []
  rosterRoles.value = []
  if (id) loadExtras(id, String(t).toLowerCase() as EntityPreviewType)
}, { immediate: true })

const GROUPS: Array<{ type: string, title: string, icon: string }> = [
  { type: 'NPC', title: 'nav.npcs', icon: 'mdi-account-group' },
  { type: 'Player', title: 'nav.players', icon: 'mdi-account-star' },
  { type: 'Location', title: 'nav.locations', icon: 'mdi-map-marker' },
  { type: 'Item', title: 'nav.items', icon: 'mdi-sword' },
  { type: 'Faction', title: 'nav.factions', icon: 'mdi-shield' },
  { type: 'Lore', title: 'nav.lore', icon: 'mdi-book-open-variant' },
  { type: 'Quest', title: 'nav.quests', icon: 'mdi-script-text' },
]
const connectionGroups = computed(() => {
  const known = new Set(GROUPS.map(g => g.type))
  const groups = GROUPS
    // A player's items are shown as the inventory above
    .filter(g => !(g.type === 'Item' && type.value === 'player'))
    // What an NPC carries is in their bag; the rest (they made it, sell it, look for it) stays a link
    .map(g => ({ type: g.type, title: t(g.title), icon: g.icon, items: connections.value.filter(c => c.entityType === g.type && !(type.value === 'npc' && g.type === 'Item' && isCarriedRelation(c.relationType))) }))
  const other = connections.value.filter(c => !known.has(c.entityType))
  if (other.length) groups.push({ type: 'other', title: t('preview.connections'), icon: 'mdi-link', items: other })
  return groups.filter(g => g.items.length)
})

function openConnection(c: Connection) {
  const t = toPreviewType(c.entityType)
  if (t) emit('open', t, c.entityId, c.entityName)
}

defineExpose({ reload: load })
</script>

<style scoped>
.adds {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.adds > button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 13px 0 9px;
  font-size: 13.5px;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 16px;
  opacity: 0.8;
}
.adds > button:hover {
  opacity: 1;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.adds__text {
  flex: 1 0 100%;
  min-height: 36px;
}
input.adds__text {
  padding: 0 12px;
  font-size: 15px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  border-radius: 10px;
}
.things {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-bottom: 14px;
}
.things > span {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.things small {
  font-size: 13px;
}
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 6px;
}
.human-age {
  opacity: 0.75;
  vertical-align: middle;
}
</style>
