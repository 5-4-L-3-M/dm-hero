<template>
  <!-- Clicks and menu picks fall through to the page: view, edit, archive, ... -->
  <SharedEntityListCard
    :entity="player"
    kind="player"
    words="players"
    source-type="Player"
    :facts="facts"
    :pills="pills"
    :text="withoutGoldLine(player.description)"
    :counts="linked"
    :groups="counts?.groups"
  >
    <!-- Health and what they carry, off the same numbers as the party bar -->
    <div v-if="now?.max_hp || now?.load.capacity" class="bars">
      <div v-if="now.max_hp" class="bars__bar" :style="{ '--bar': `rgb(var(--v-theme-${hpColor}))`, '--fill': `${(hp / now.max_hp) * 100}%` }">
        <v-icon size="16">mdi-heart</v-icon><span class="bars__line" /><span><strong>{{ hp }}</strong>/{{ now.max_hp }}</span>
      </div>
      <div v-if="now.load.capacity" class="bars__bar" :style="{ '--bar': `rgb(var(--v-theme-${now.load.warning ? (now.load.warning === 'near' ? 'warning' : 'error') : 'success'}))`, '--fill': `${Math.min(1, now.load.carried / now.load.capacity) * 100}%` }">
        <v-icon size="16">mdi-bag-personal</v-icon><span class="bars__line" /><span><strong>{{ formatWeight(now.load.carried) || 0 }}</strong></span>
        <v-tooltip activator="parent" location="top">{{ formatWeight(now.load.carried) || 0 }} / {{ formatWeight(now.load.capacity) }}{{ now.load.warning ? `: ${$t(`inventory.warning.${now.load.warning}`)}` : '' }}</v-tooltip>
      </div>
    </div>
    <template #menu>
      <v-list-item v-if="now" :prepend-icon="now.off_stream ? 'mdi-eye' : 'mdi-eye-off'" :title="$t(now.off_stream ? 'stream.players.show' : 'stream.players.hide')" @click="toggleOnStream(now)" />
    </template>
  </SharedEntityListCard>
</template>

<script setup lang="ts">
import { plainRace } from '~/composables/useEntityFacts'
import { classLine, readCharacterInfo, withoutGoldLine, type Player } from '~~/types/player'
import { ENTITY_COLORS } from '~/utils/entityColors'
import type { ListPill } from '~/components/shared/EntityListCard.vue'

const props = defineProps<{ player: Player }>()

const { t } = useI18n()
const { formatWeight } = useUnits()
const { getCounts } = usePlayerCounts()
const party = usePartyStore()
const toggleOnStream = useOnStream()
const counts = computed(() => getCounts(props.player.id) || props.player._counts)
const linked = computed(() => {
  const c = counts.value
  return c ? { characters: c.characters, items: c.items, locations: c.locations, factions: c.factions, lore: c.lore, documents: c.documents, images: c.images } : undefined
})

const info = computed(() => readCharacterInfo(props.player.metadata))
const facts = computed(() => [plainRace(info.value.race), classLine(info.value)].filter((f): f is string => !!f))
const pills = computed<ListPill[]>(() => {
  const i = info.value
  const out: ListPill[] = []
  const person = props.player.metadata?.player_name
  if (person) out.push({ text: person, icon: 'mdi-account-star', iconColor: ENTITY_COLORS.player, label: t('players.playerName') })
  const ac = now.value?.forms.find(f => f.on)?.ac ?? now.value?.ac ?? i.ac
  if (ac !== null) out.push({ text: `${t('players.character.acShort')} ${ac}`, icon: 'mdi-shield', color: '#4f8fe0' })
  if (i.passive_perception !== null) out.push({ text: `${t('players.character.passivePerceptionShort')} ${i.passive_perception}`, icon: 'mdi-eye', color: '#d19a2a' })
  return out
})

const now = computed(() => party.byId(props.player.id))
const hp = computed(() => now.value?.current_hp ?? now.value?.max_hp ?? 0)
const hpColor = computed(() => {
  const left = hp.value / (now.value?.max_hp || 1)
  return left > 0.5 ? 'success' : left > 0.25 ? 'warning' : 'error'
})
</script>

<style scoped>
.bars {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-top: 10px;
}
.bars__bar {
  display: flex;
  gap: 7px;
  align-items: center;
  font-size: 13px;
}
.bars__bar .v-icon {
  color: var(--bar);
}
.bars__line {
  flex: 1;
  height: 7px;
  background: linear-gradient(to right, var(--bar) var(--fill), color-mix(in srgb, var(--bar) 20%, transparent) var(--fill));
  border-radius: 4px;
}
</style>
