<template>
  <SearchCard v-if="card.type === 'search'" />
  <PartyCard v-else-if="card.type === 'party'" :campaign-id="campaignId" />
  <SessionNpcsCard v-else-if="card.type === 'sessionNpcs'" />
  <NextSessionCard v-else-if="card.type === 'nextSession'" :sessions="sessions" :view="card.config?.view" @view="$emit('config', { view: $event })" />
  <ReputationCard v-else-if="card.type === 'reputation'" />
  <MapCard v-else-if="card.type === 'map'" :campaign-id="campaignId" :map-id="Number(card.config?.mapId) || null" @pick="$emit('config', { mapId: $event })" @shape="$emit('shape', $event)" />
  <PinnedCard v-else-if="card.type === 'pinned'" />
  <ClocksCard v-else-if="card.type === 'clocks'" :campaign-id="campaignId" />
  <OpenRolesCard v-else-if="card.type === 'openRoles'" :campaign-id="campaignId" />
  <ScratchpadCard v-else-if="card.type === 'scratchpad'" :text="String(card.config?.text ?? '')" @change="$emit('config', { text: $event })" />
  <RecapCard v-else-if="card.type === 'recap'" :sessions="sessions" />
  <MusicCard v-else-if="card.type === 'music'" />
  <TodosCard v-else-if="card.type === 'todos'" :campaign-id="campaignId" />
  <DiceTablesCard v-else-if="card.type === 'rollTables'" :campaign-id="campaignId" :sessions="sessions" />
  <CalendarCard v-else-if="card.type === 'calendar'" />
  <SharedDmReferencePanel v-else-if="card.type === 'reference'" />
  <EntryCard v-else-if="card.type === 'entry'" :config="card.config ?? {}" @name="$emit('config', { name: $event })" />
</template>

<script setup lang="ts">
import CalendarCard from './CalendarCard.vue'
import EntryCard from './EntryCard.vue'
import SearchCard from './SearchCard.vue'
import PartyCard from './PartyCard.vue'
import PinnedCard from './PinnedCard.vue'
import SessionNpcsCard from './SessionNpcsCard.vue'
import NextSessionCard from './NextSessionCard.vue'
import ReputationCard from './ReputationCard.vue'
import MapCard from './MapCard.vue'
import ClocksCard from './ClocksCard.vue'
import OpenRolesCard from './OpenRolesCard.vue'
import ScratchpadCard from './ScratchpadCard.vue'
import RecapCard from './RecapCard.vue'
import MusicCard from './MusicCard.vue'
import TodosCard from './TodosCard.vue'
import DiceTablesCard from './DiceTablesCard.vue'
import type { SessionRow } from '~/composables/useSessionPlan'
import type { DashboardCard } from '~~/types/dashboard'

/** What's inside a dashboard card, on the board and in the side panel. */
defineProps<{ card: DashboardCard, campaignId: number, sessions: SessionRow[] }>()
defineEmits<{ config: [changes: Record<string, unknown>], shape: [shape: { mapId: number, aspect: number }] }>()
</script>
