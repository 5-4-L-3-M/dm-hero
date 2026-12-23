<template>
  <div>
    <v-progress-linear v-if="loading && !entity" indeterminate class="mb-3" />

    <template v-if="entity">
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

      <WorldOnEntry v-if="entityId && previewTab !== 'shop'" :entity-id="entityId" can-mark />
      <LocationShopTab v-if="showShopTab && previewTab === 'shop'" :location-id="entityId!" />

      <div v-else>
        <!-- NPC Details: everything at a glance -->
        <template v-if="type === 'npc'">
          <!-- Who it is at a glance: picture, what they are, the facts as one row of pills -->
          <div class="who">
            <a v-if="entity.image_url" :href="`/uploads/${entity.image_url}`" target="_blank" rel="noopener" class="who__pic"><img :src="`/uploads/${entity.image_url}`" :alt="entity.name" /></a>
            <div class="who__facts">
              <!-- Alive is the green icon by the name; anything else is worth a word -->
              <span v-if="npcStatus && npcStatus !== 'alive'" class="fact fact--strong" :style="{ '--fact': tone(npcStatusLook(npcStatus).color) }"><v-icon size="15">{{ npcStatusLook(npcStatus).icon }}</v-icon>{{ $te(`npcs.statuses.${npcStatus}`) ? $t(`npcs.statuses.${npcStatus}`) : npcStatus }}</span>
              <span v-if="npcLoyalty" class="fact fact--strong" :style="{ '--fact': tone(LOYALTY_TONES[npcLoyalty] ?? '#8a8f98') }"><v-icon size="15">mdi-scale-balance</v-icon>{{ $t(`npcs.loyalty.${npcLoyalty}`) }}</span>
              <span v-if="shipRole" class="fact fact--strong" :style="{ '--fact': tone('#4f8fe0') }"><v-icon size="15">{{ SHIP_ROLE_ICONS[shipRole.role] }}</v-icon>{{ $t(`naval.roles.${shipRole.role}`) }} {{ RANK_LABELS[shipRole.rank - 1] }}</span>
              <span v-for="nt in npcTypes" :key="nt" class="fact fact--strong" :style="{ '--fact': tone('#9575cd') }"><v-icon size="15">mdi-tag</v-icon>{{ $te(`npcs.types.${nt}`) ? $t(`npcs.types.${nt}`) : nt }}</span>
              <span v-for="f in npcFacts" :key="f.key" class="fact"><v-icon size="15">{{ f.icon }}</v-icon>{{ f.value }}<small v-if="f.key === 'age' && npcHumanAge">{{ $t('npcs.humanWord') }} {{ npcHumanAge }}</small><v-tooltip activator="parent" location="top">{{ f.label }}</v-tooltip></span>
              <span v-if="npcLocation" class="fact"><v-icon size="15" :style="{ color: tone(ENTITY_COLORS.location) }">mdi-map-marker</v-icon><SharedEntityLink :id="npcLocation.id" type="Location" :name="npcLocation.name" /></span>
              <span v-for="fc in npcFactions" :key="fc.relationId" class="fact"><v-icon size="15" :style="{ color: tone(ENTITY_COLORS.faction) }">mdi-shield</v-icon><SharedEntityLink :id="fc.entityId" type="Faction" :name="fc.entityName" /><small v-if="fc.relationType">{{ relationLabel(fc.relationType) }}</small></span>
            </div>
          </div>

          <!-- How they look, talk, what they want: the same card every scene shows -->
          <SharedPersonCard v-if="entityId" :id="entityId" plain class="mb-4" />
          <SharedFormattedText v-if="npcStory" :text="npcStory" fold class="text-body-medium mb-3" />
          <!-- Stat block right under the story: attacks and checks roll on click -->
          <StatblockNpcSection v-if="entityId" :entity-id="entityId" :name="entity.name" class="mb-4" @notes-changed="load()" />
          <SharedFormattedText v-if="entity.notes" :text="entity.notes" fold class="text-body-medium mt-3" />
        </template>

        <!-- Location Details -->
        <template v-if="type === 'location'">
          <v-img
            v-if="entity.image_url"
            :src="`/uploads/${entity.image_url}`"
            :alt="entity.name"
            max-height="420"
            class="mb-4 rounded preview-image"
          />
          <SharedNotYet v-if="entityId" :entity-id="entityId" can-add class="mb-3" />
          <SharedFormattedText v-if="entity.description" :text="entity.description" class="text-body-large mb-4" />
          <v-divider class="my-4" />
          <div class="text-body-medium">
            <div v-if="locationType" class="mb-2">
              <strong>{{ $t('locations.type') }}:</strong> {{ $t(`locations.types.${locationType}`, locationType) }}
            </div>
            <div v-if="entity.region" class="mb-2">
              <strong>{{ $t('locations.region') }}:</strong> {{ entity.region }}
            </div>
          </div>
          <div v-if="entity.notes" class="mt-4">
            <strong>{{ $t('common.notes') }}:</strong>
            <SharedFormattedText :text="entity.notes" class="text-body-medium mt-2" />
          </div>
        </template>

        <!-- Item Details -->
        <template v-if="type === 'item'">
          <div class="position-relative">
            <v-img
              v-if="entity.image_url"
              :src="`/uploads/${entity.image_url}`"
              :alt="entity.name"
              max-height="420"
              class="mb-4 rounded preview-image"
            />
            <v-chip
              v-if="entity.rarity"
              :color="getRarityColor(entity.rarity)"
              class="position-absolute"
              style="top: 8px; right: 8px"
            >
              {{ $t(`items.rarities.${entity.rarity}`) }}
            </v-chip>
          </div>
          <SharedFormattedText v-if="entity.description" :text="entity.description" class="text-body-large mb-4" />
          <v-divider class="my-4" />
          <div class="d-flex flex-wrap ga-2 mb-3">
            <v-chip v-if="entity.type" variant="tonal">
              <v-icon start>mdi-tag</v-icon>
              {{ $t(`items.types.${entity.type}`) }}
            </v-chip>
            <v-chip v-if="entity.attunement" color="purple" variant="tonal">
              <v-icon start>mdi-auto-fix</v-icon>
              {{ $t('items.requiresAttunement') }}
            </v-chip>
          </div>
          <div v-if="entity.notes" class="mt-4">
            <strong>{{ $t('common.notes') }}:</strong>
            <SharedFormattedText :text="entity.notes" class="text-body-medium mt-2" />
          </div>
        </template>

        <!-- Faction Details -->
        <template v-if="type === 'faction'">
          <v-img
            v-if="entity.image_url"
            :src="`/uploads/${entity.image_url}`"
            :alt="entity.name"
            max-height="420"
            class="mb-4 rounded preview-image"
          />
          <SharedFormattedText v-if="entity.description" :text="entity.description" class="text-body-large mb-4" />
          <v-divider class="my-4" />
          <div class="text-body-medium">
            <div v-if="entity.leader" class="mb-2">
              <strong>{{ $t('factions.leader') }}:</strong> {{ entity.leader }}
            </div>
            <div v-if="entity.alignment" class="mb-2">
              <strong>{{ $t('factions.alignment') }}:</strong> {{ entity.alignment }}
            </div>
          </div>
          <div v-if="entity.goals" class="mt-4">
            <strong>{{ $t('factions.goals') }}:</strong>
            <SharedFormattedText :text="String(entity.goals)" class="text-body-medium mt-2" />
          </div>
          <div v-if="entity.notes" class="mt-4">
            <strong>{{ $t('common.notes') }}:</strong>
            <SharedFormattedText :text="entity.notes" class="text-body-medium mt-2" />
          </div>
          <template v-if="campaignId && entityId">
            <v-divider class="my-4" />
            <FactionAgendaList :campaign-id="campaignId" :faction-id="entityId" />
          </template>
        </template>

        <!-- Quest Details: everything at a glance, objectives tickable -->
        <template v-if="type === 'quest'">
          <div class="d-flex flex-wrap ga-1 mb-3">
            <v-chip size="small" :color="QUEST_COLORS[quest.status]" variant="flat">
              <v-icon start size="small">{{ QUEST_STATUS_ICONS[quest.status] }}</v-icon>{{ $t(`quests.statuses.${quest.status}`) }}
            </v-chip>
            <v-chip v-if="questStoryline" size="small" :color="storylineColor(questStoryline)" variant="flat">{{ questStoryline.name }}</v-chip>
          </div>

          <div class="quest-facts text-body-medium mb-3">
            <template v-if="questGivers.length || entity.giver_hidden">
              <v-icon size="small" class="text-medium-emphasis">{{ entity.giver_hidden ? 'mdi-eye-off' : 'mdi-account-voice' }}</v-icon>
              <span class="text-medium-emphasis">{{ questGivers.length > 1 ? $t('quests.givers') : $t('quests.giver') }}</span>
              <span>
                <span v-if="entity.giver_hidden" class="text-medium-emphasis">{{ $t('quests.giverHiddenShort') }}{{ questGivers.length ? ': ' : '' }}</span>
                <template v-for="(g, i) in questGivers" :key="g.id">
                  <SharedEntityLink :id="g.id" :type="g.type" :name="g.name" /><span v-if="i < questGivers.length - 1">, </span>
                </template>
              </span>
            </template>
            <template v-if="entity.location_name">
              <v-icon size="small" class="text-medium-emphasis">mdi-map-marker</v-icon>
              <span class="text-medium-emphasis">{{ $t('quests.location') }}</span>
              <SharedEntityLink :id="Number(entity.location_id)" type="Location" :name="String(entity.location_name)" />
            </template>
            <template v-if="entity.reward">
              <v-icon size="small" class="text-medium-emphasis">mdi-treasure-chest</v-icon>
              <span class="text-medium-emphasis">{{ $t('quests.reward') }}</span>
              <span>{{ entity.reward }}</span>
            </template>
          </div>

          <div v-if="questInvolved.length" class="mb-3">
            <div class="text-body-small text-medium-emphasis mb-1">{{ $t('quests.involved') }}</div>
            <div class="d-flex flex-wrap ga-1">
              <v-chip v-for="e in questInvolved" :key="e.id" size="small" variant="tonal">
                <SharedEntityIcon :id="e.id" :type="e.type" size="small" class="mr-1" />
                <SharedEntityLink :id="e.id" :type="e.type" :name="e.name" />
              </v-chip>
            </div>
          </div>

          <SharedFormattedText v-if="entity.description" :text="entity.description" class="text-body-large mb-4" />

          <template v-if="quest.objectives.length">
            <div class="d-flex align-center mb-1">
              <strong>{{ $t('quests.objectives') }}</strong>
              <v-spacer />
              <span class="text-body-small text-medium-emphasis">{{ $t('quests.objectivesDone', { done: questDone, total: quest.objectives.length }) }}</span>
            </div>
            <v-progress-linear :model-value="(questDone / quest.objectives.length) * 100" :color="QUEST_COLORS[quest.status]" height="6" rounded class="mb-2" />
            <div v-for="(o, i) in quest.objectives" :key="i" class="d-flex align-center">
              <v-checkbox-btn :model-value="o.done" density="compact" class="flex-grow-0" @update:model-value="toggleObjective(i, !!$event)" />
              <span :class="{ 'text-decoration-line-through text-medium-emphasis': o.done }">{{ o.text }}</span>
            </div>
          </template>
        </template>

        <!-- Lore Details -->
        <template v-if="type === 'lore'">
          <v-img
            v-if="entity.image_url"
            :src="`/uploads/${entity.image_url}`"
            :alt="entity.name"
            max-height="420"
            class="mb-4 rounded preview-image"
          />
          <SharedFormattedText v-if="entity.description" :text="entity.description" class="text-body-large mb-4" />
          <v-divider class="my-4" />
          <div class="text-body-medium">
            <div v-if="entity.type" class="mb-2">
              <strong>{{ $t('lore.type') }}:</strong>
              {{ $t(`lore.types.${entity.type}`) }}
            </div>
            <div v-if="entity.date" class="mb-2">
              <strong>{{ $t('lore.date') }}:</strong> {{ entity.date }}
            </div>
          </div>
          <div v-if="entity.notes" class="mt-4">
            <strong>{{ $t('common.notes') }}:</strong>
            <SharedFormattedText :text="entity.notes" class="text-body-medium mt-2" />
          </div>
        </template>

        <!-- Player Details -->
        <template v-if="type === 'player'">
          <div class="who">
            <a v-if="entity.image_url" :href="`/uploads/${entity.image_url}`" target="_blank" rel="noopener" class="who__pic"><img :src="`/uploads/${entity.image_url}`" :alt="entity.name" /></a>
            <div class="who__facts">
              <span v-for="n in pcNumbers" :key="n.key" class="fact fact--strong" :style="{ '--fact': tone(n.color) }"><v-icon size="15">{{ n.icon }}</v-icon>{{ n.label }} {{ n.value }}</span>
              <span v-if="shipRole" class="fact fact--strong" :style="{ '--fact': tone('#4f8fe0') }"><v-icon size="15">{{ SHIP_ROLE_ICONS[shipRole.role] }}</v-icon>{{ $t(`naval.roles.${shipRole.role}`) }} {{ RANK_LABELS[shipRole.rank - 1] }}</span>
              <span v-for="f in pcFacts" :key="f.key" class="fact"><v-icon size="15">{{ f.icon }}</v-icon>{{ f.value }}<v-tooltip activator="parent" location="top">{{ f.label }}</v-tooltip></span>
            </div>
          </div>
          <PlayersChampionPanel v-if="entityId" :id="entityId" class="mb-2" />
          <!-- Purse, weight and everything they carry -->
          <SharedPreviewSection id="inventory" :title="$t('inventory.tab')" icon="mdi-bag-personal">
            <PlayerInventoryTab v-if="entityId" :player-id="entityId" />
          </SharedPreviewSection>
          <SharedPreviewSection v-if="hasStats" id="stats" :title="$t('stats.sheet')" icon="mdi-arm-flex">
            <SharedEntityPreviewStats :entity-id="entityId!" :hide="pcHide" />
          </SharedPreviewSection>
          <SharedFormattedText v-if="pcStory" :text="pcStory" fold class="text-body-medium mt-3" />
          <SharedFormattedText v-if="entity.notes" :text="entity.notes" fold class="text-body-medium mt-3" />
        </template>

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
              <v-chip v-bind="menu" size="small" :color="placeCategory?.color" :variant="placeCategory ? 'flat' : 'outlined'" :prepend-icon="placeCategory?.icon ?? 'mdi-shape-outline'" append-icon="mdi-menu-down">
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
                <v-avatar size="32" class="mr-1" :color="c.entityImageUrl ? undefined : c.entityColor" variant="tonal">
                  <v-img v-if="c.entityImageUrl" :src="`/uploads/${c.entityImageUrl}`" cover />
                  <v-icon v-else size="small" :icon="c.entityIcon || 'mdi-link'" />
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
          <SharedEntityDocumentsView :documents="documents" empty-message="" class="mx-n4" />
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
import LocationShopTab from '~/components/locations/LocationShopTab.vue'
import PlayerInventoryTab from '~/components/players/PlayerInventoryTab.vue'
import { cardFromDescription } from '~~/types/cards'
import { isShopLocationType } from '~~/types/shop'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { npcStatusLook } from '~/utils/npc-icons'
import { OWN_ENTRY } from '~/composables/useNameIndex'
import { toPreviewType } from '~/stores/entityTabs'
import FactionAgendaList from '~/components/story/FactionAgendaList.vue'
import { ageText } from '~~/types/age'
import { classLine, readCharacterInfo, totalLevel } from '~~/types/player'
import type { Roster, RosterRole } from '~~/types/roster'
import RepSection from '~/components/reputation/RepSection.vue'
import { readLoyalty } from '~~/types/npc'
import { RANK_LABELS, SHIP_ROLE_ICONS, readShipRank, readShipRole } from '~~/types/ship'
import { QUEST_STATUS_ICONS, readQuestMetadata, storylineColor, type LinkedEntity, type QuestObjective, type QuestStatus } from '~~/types/story'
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
const { t, te } = useI18n()
const tone = useThemeTone()
const LOYALTY_TONES: Partial<Record<string, string>> = { loyalist: '#d9534f', complacent: '#d19a2a', neutral: '#4f8fe0', suspicious: '#9575cd', dissident: '#3fa777' }
provide(OWN_ENTRY, computed(() => props.entityId))
// NPC: race/class/gender/age/location/factions from metadata + connections
const { raceName, classNames } = useReferenceNames()
const cards = useCardsStore()
/** The description without the lines the card above already shows */
const npcStory = computed(() => cardFromDescription(entity.value?.description, cards.slots).rest)
const npcMeta = computed(() => ((entity.value?.metadata ?? {}) as Record<string, unknown>))
const shipRole = computed(() => {
  const role = readShipRole(npcMeta.value.ship_role)
  return role ? { role, rank: readShipRank(npcMeta.value.ship_role_rank) } : null
})
const npcStatus = computed(() => typeof npcMeta.value.status === 'string' ? npcMeta.value.status : '')
const npcLoyalty = computed(() => (type.value === 'npc' ? readLoyalty(npcMeta.value.loyalty) : null))
const npcTypes = computed(() => {
  const v = npcMeta.value.type
  return (Array.isArray(v) ? v : v ? [v] : []).filter((x): x is string => typeof x === 'string')
})
const npcFacts = computed(() => {
  const m = npcMeta.value
  const gender = typeof m.gender === 'string' && m.gender ? (te(`npcs.genders.${m.gender}`) ? t(`npcs.genders.${m.gender}`) : m.gender) : ''
  return [
    { key: 'race', icon: 'mdi-account-details', label: t('npcs.race'), value: raceName(m.race) },
    { key: 'class', icon: 'mdi-sword-cross', label: t('npcs.class'), value: classNames(m.class).join(', ') },
    { key: 'gender', icon: 'mdi-gender-male-female', label: t('npcs.gender'), value: gender },
    { key: 'age', icon: 'mdi-cake-variant', label: t('npcs.age'), value: npcAge.value },
  ].filter(f => f.value)
})
const npcLocation = ref<{ id: number, name: string } | null>(null)
watch(() => (type.value === 'npc' ? Number(entity.value?.location_id) || null : null), async (id) => {
  npcLocation.value = null
  if (!id) return
  const loc = await $fetch<{ id: number, name: string }>(`/api/locations/${id}`).catch(() => null)
  if (loc && Number(entity.value?.location_id) === id) npcLocation.value = { id, name: loc.name }
}, { immediate: true })
const npcFactions = computed(() => (type.value === 'npc' ? connections.value.filter(c => c.entityType === 'Faction') : []))

// Age in their own years; the human-years equivalent rides along as a small pill
const npcAgeParts = computed(() => {
  const m = (entity.value?.metadata ?? entity.value ?? {}) as { age?: unknown, age_human?: unknown }
  const own = m.age ?? entity.value?.age
  const human = m.age_human ?? entity.value?.age_human
  const clean = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())
  return { own: clean(own), human: clean(human) }
})
const npcAge = computed(() => npcAgeParts.value.own || ageText(null, npcAgeParts.value.human, t('npcs.humanWord')))
// Champion: the numbers people ask for as colored pills, the rest quiet
const pc = computed(() => readCharacterInfo(entity.value?.metadata))
const pcNumbers = computed(() => {
  const i = pc.value
  return [
    { key: 'ac', icon: 'mdi-shield', color: '#4f8fe0', label: t('players.character.acShort'), value: i.ac },
    { key: 'speed', icon: 'mdi-run-fast', color: '#3fa777', label: t('players.character.speedShort'), value: i.speed },
    { key: 'initiative', icon: 'mdi-flash', color: '#d19a2a', label: t('players.character.initiativeShort'), value: i.initiative },
    { key: 'prof', icon: 'mdi-school', color: '#b07cd8', label: t('players.character.proficiencyShort'), value: i.proficiency },
  ].filter(n => n.value !== null && n.value !== '')
})
const pcFacts = computed(() => {
  const i = pc.value
  const m = (entity.value?.metadata ?? {}) as Record<string, unknown>
  const level = totalLevel(i)
  return [
    { key: 'player', icon: 'mdi-account-star', label: t('players.playerName'), value: entity.value?.player_name ?? m.player_name },
    { key: 'race', icon: 'mdi-account-details', label: t('npcs.race'), value: i.race },
    { key: 'class', icon: 'mdi-sword-cross', label: t('npcs.class'), value: [classLine(i), level && i.classes.length > 1 ? t('players.character.levelShort', { level }) : ''].filter(Boolean).join(' · ') },
    { key: 'subclass', icon: 'mdi-star-outline', label: t('players.character.subclass'), value: i.classes.map(c => c.subclass).filter(Boolean).join(' / ') },
    { key: 'background', icon: 'mdi-book-account', label: t('players.character.background'), value: i.background },
    { key: 'alignment', icon: 'mdi-compass-outline', label: t('players.character.alignment'), value: i.alignment },
    { key: 'patron', icon: 'mdi-star-four-points-outline', label: t('players.character.patron'), value: i.patron },
    { key: 'homeland', icon: 'mdi-home-map-marker', label: t('players.character.homeland'), value: i.homeland },
    { key: 'phobia', icon: 'mdi-alert-octagon-outline', label: t('players.character.phobia'), value: i.phobia },
    { key: 'age', icon: 'mdi-cake-variant', label: t('players.character.age'), value: ageText(i.age, i.age_human, t('npcs.humanWord')) },
    { key: 'height', icon: 'mdi-human-male-height', label: t('players.character.height'), value: i.height },
    { key: 'weight', icon: 'mdi-weight', label: t('players.character.weight'), value: i.weight },
    { key: 'discord', icon: 'mdi-message-outline', label: t('players.discord'), value: entity.value?.discord ?? m.discord },
    { key: 'email', icon: 'mdi-email-outline', label: t('players.email'), value: entity.value?.email ?? m.email },
  ].filter(f => f.value)
})
/** HP lives in the panel above, and what's already a pill isn't said twice */
const pcHide = computed(() => ['hp', ...pcNumbers.value.map(n => n.key)])
/** Coins have one home, the purse: an old "Gold: 40 gp" line would only disagree with it */
const pcStory = computed(() => (entity.value?.description ?? '').replace(/^\s*\**(?:gold|coins|money)\**\s*:\**\s*[\d,.]+\s*(?:gp|gold)?\.?\s*$/gim, '').replace(/\n{3,}/g, '\n\n').trim())
const hasStats = ref(false)
const npcHumanAge = computed(() => (npcAgeParts.value.own ? npcAgeParts.value.human : ''))

// Quests: status + objectives (tick them off right here)
const QUEST_COLORS: Record<QuestStatus, string> = { rumor: 'warning', active: 'primary', completed: 'success', failed: 'error' }
const quest = computed(() => readQuestMetadata(entity.value ?? {}))
const questDone = computed(() => quest.value.objectives.filter(o => o.done).length)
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
const questGivers = computed(() => {
  const list = (entity.value as { givers?: { id: number, name: string, type: string }[] } | null)?.givers
  if (Array.isArray(list)) return list
  return entity.value?.giver_id && entity.value?.giver_name ? [{ id: Number(entity.value.giver_id), name: String(entity.value.giver_name), type: String(entity.value.giver_type ?? 'NPC') }] : []
})
async function toggleObjective(index: number, done: boolean) {
  if (!entity.value) return
  const objectives: QuestObjective[] = quest.value.objectives.map((o, i) => (i === index ? { ...o, done } : o))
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
    t === 'player' ? $fetch<unknown>(`/api/entity-stats/${id}` as string).catch(() => null) : Promise.resolve(null),
    t === 'npc' ? $fetch<Array<{ id: number, title: string | null, summary: string | null, notes: string | null }>>(`/api/npcs/${id}/notes`).catch(() => []) : Promise.resolve([]),
    rosterQuery && campaignId.value ? $fetch<Roster>('/api/roster', { query: { campaignId: campaignId.value, ...rosterQuery } }).catch(() => null) : Promise.resolve(null),
  ])
  if (props.entityId !== id) return
  gallery.value = Array.isArray(imgs) ? imgs : []
  hasStats.value = !!stats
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
    .map(g => ({ type: g.type, title: t(g.title), icon: g.icon, items: connections.value.filter(c => c.entityType === g.type) }))
  const other = connections.value.filter(c => !known.has(c.entityType))
  if (other.length) groups.push({ type: 'other', title: t('preview.connections'), icon: 'mdi-link', items: other })
  return groups.filter(g => g.items.length)
})

function openConnection(c: Connection) {
  const t = toPreviewType(c.entityType)
  if (t) emit('open', t, c.entityId, c.entityName)
}

function getRarityColor(rarity: unknown): string {
  const colors: Record<string, string> = {
    common: 'grey',
    uncommon: 'green',
    rare: 'blue',
    very_rare: 'purple',
    legendary: 'orange',
    artifact: 'red',
  }
  return (typeof rarity === 'string' && colors[rarity]) || 'grey'
}

defineExpose({ reload: load })
</script>

<style scoped>
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 6px;
}
.human-age {
  opacity: 0.75;
  vertical-align: middle;
}
.who {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 12px;
}
.who__pic {
  flex: 0 0 38%;
  max-width: 190px;
}
.who__pic img {
  display: block;
  width: 100%;
  max-height: 260px;
  object-fit: cover;
  object-position: top;
  border-radius: 10px;
}
.who__facts {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6px;
}
.fact {
  --fact: rgb(var(--v-theme-on-surface));
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  font-size: 13.5px;
  line-height: 1.35;
  border-radius: 14px;
  background: color-mix(in srgb, var(--fact) 9%, transparent);
}
.fact--strong {
  font-weight: 700;
  color: color-mix(in srgb, var(--fact) 72%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--fact) 20%, transparent);
}
.fact small {
  opacity: 0.65;
}
.quest-facts {
  display: grid;
  grid-template-columns: auto auto 1fr;
  gap: 6px 8px;
  align-items: center;
}
</style>
