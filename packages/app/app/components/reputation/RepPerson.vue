<template>
  <article class="rp" :class="{ 'rp--open': open }" :style="{ '--tier': colorOf(row.tier) }">
    <button type="button" class="bare rp__head" :aria-expanded="open" @click="$emit('toggle')">
      <SharedFace :id="row.id" bare :name="row.name" :image="row.image" :type="row.type" :size="48" />
      <span class="rp__who">
        <b>{{ row.name }}</b>
        <span class="rp__word">{{ $t(`reputation.tiers.${row.tier.key}`) }}<small v-if="row.with">{{ $t('reputation.withOne', { name: firstName(row.with) }) }}</small></span>
      </span>
      <span v-if="!open && !playerId" class="rp__faces">
        <i v-for="c in champions" :key="c.player_id" class="rp__face" :style="{ '--tier': colorOf(tierOf(c.points, row.type)) }">
          <img v-if="pictureOf(c.player_id)" :src="`/uploads/${pictureOf(c.player_id)}`" :alt="c.player_name ?? ''" loading="lazy" />
          <template v-else>{{ c.player_name?.[0] }}</template>
          <v-tooltip activator="parent" location="top">{{ c.player_name }}: {{ $t(`reputation.tiers.${tierOf(c.points, row.type).key}`) }}</v-tooltip>
        </i>
      </span>
      <v-icon size="20" class="rp__chev">{{ open ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
    </button>

    <div v-if="open" class="rp__body">
      <div v-for="l in lines" :key="`${l.kind}${l.player_id}`" class="line" :style="{ '--tier': colorOf(tierOf(l.points, row.type, l.kind)) }">
        <span class="line__pic">
          <img v-if="l.player_id && pictureOf(l.player_id)" :src="`/uploads/${pictureOf(l.player_id)}`" alt="" />
          <v-icon v-else size="20">{{ l.kind === 'notoriety' ? 'mdi-shield-alert-outline' : l.player_id ? 'mdi-account' : 'mdi-account-group' }}</v-icon>
        </span>
        <div class="line__main">
          <div class="line__top"><b>{{ l.kind === 'notoriety' ? $t('reputation.kinds.notoriety') : l.player_id ? firstName(l.player_name ?? '') : $t('reputation.party') }}</b><span>{{ $t(`reputation.tiers.${tierOf(l.points, row.type, l.kind).key}`) }}</span></div>
          <div class="line__bar" :class="{ 'line__bar--heat': l.kind === 'notoriety' }"><i :style="{ left: `${dotOf(l)}%` }" /></div>
          <div v-if="why(l)" class="line__why">{{ why(l) }}</div>
        </div>
        <RepQuick :subject="row" :player-id="l.player_id" :kind="l.kind" />
        <RepQuick :subject="row" :player-id="l.player_id" :kind="l.kind" up />
      </div>
      <div class="rp__foot">
        <v-menu v-if="others.length">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" size="small" variant="text" prepend-icon="mdi-account-plus-outline">{{ $t('reputation.addChampion') }}</v-btn>
          </template>
          <v-list density="compact">
            <v-list-item v-for="p in others" :key="p.id" :title="p.name" @click="rep.addTrack(row.id, p.id)" />
          </v-list>
        </v-menu>
        <v-spacer />
        <v-btn size="small" variant="text" prepend-icon="mdi-history" @click="historyOpen = true">{{ $t('reputation.history') }}</v-btn>
      </div>
      <RepHistoryDialog v-if="historyOpen" v-model="historyOpen" :subject="row" />
    </div>
  </article>
</template>

<script setup lang="ts">
import RepQuick from './RepQuick.vue'
import RepHistoryDialog from './RepHistoryDialog.vue'
import type { RepRowData } from '~/composables/useRepBoard'
import { firstName } from '~~/types/names'
import { barRange, tierOf, type RepTrack } from '~~/types/reputation'

/** Someone with an opinion: face, name, one word. Open: a line for the party and one per champion. */
const props = withDefaults(defineProps<{ row: RepRowData, open?: boolean, /** Only this champion's line */ playerId?: number }>(), { playerId: 0 })
defineEmits<{ toggle: [] }>()
const rep = useReputationStore()
const story = useStoryBoardStore()
const { colorOf } = useRepBoard()
const { t, te } = useI18n()
const historyOpen = ref(false)

const pictureOf = (id: number) => story.entityById(id)?.image_url ?? null
const champions = computed(() => props.row.tracks.filter(x => x.player_id && x.kind === 'rep'))
const others = computed(() => (props.playerId ? [] : story.players.filter(p => !champions.value.some(c => c.player_id === p.id))))

type Line = Pick<RepTrack, 'player_id' | 'player_name' | 'kind' | 'points' | 'last_reason' | 'last_preset'>
const lines = computed<Line[]>(() => {
  const line = (kind: RepTrack['kind']): Line => props.row.tracks.find(x => !x.player_id && x.kind === kind) ?? { player_id: 0, player_name: null, kind, points: 0 }
  if (props.playerId) return champions.value.filter(c => c.player_id === props.playerId)
  return [line('rep'), ...champions.value, ...(props.row.type === 'Location' || props.row.tracks.some(x => x.kind === 'notoriety') ? [line('notoriety')] : [])]
})
function dotOf(l: Line) {
  const share = Math.max(-1, Math.min(1, l.points / barRange(props.row.type, l.kind)))
  return l.kind === 'notoriety' ? Math.max(0, share) * 100 : 50 + share * 50
}
function why(l: Line) {
  const preset = `reputation.presets.${l.last_preset}.label`
  return l.last_reason || (l.last_preset && te(preset) ? t(preset) : '')
}
</script>

<style scoped>
.rp {
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.rp--open {
  grid-column: 1 / -1;
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tier) 60%, transparent);
}
.rp__head {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 66px;
  padding: 8px 12px;
  border-radius: 12px;
  text-align: left;
}
.rp__head:hover,
.rp__head:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.rp__head :deep(.face__pic) {
  box-shadow: 0 0 0 2.5px var(--tier);
}
.rp__who {
  flex: 1;
  min-width: 0;
  line-height: 1.3;
}
.rp__who b {
  display: block;
  font-size: 0.9375rem;
}
.rp__word {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--tier);
}
.rp__word small {
  margin-left: 0.35em;
  font-size: inherit;
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.rp__faces {
  display: flex;
  gap: 5px;
}
.rp__face {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  overflow: hidden;
  border: 2px solid var(--tier);
  border-radius: 50%;
  font-size: 0.75rem;
  font-style: normal;
}
.rp__face img,
.line__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.rp__chev {
  opacity: 0.55;
}
.rp__body {
  padding: 0 12px 6px;
}
.line {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
.line__pic {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-right: 2px;
  overflow: hidden;
  border: 2px solid var(--tier);
  border-radius: 50%;
}
.line__main {
  flex: 1;
  min-width: 0;
}
.line__top {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  font-size: 0.875rem;
}
.line__top span {
  font-weight: 600;
  color: var(--tier);
}
.line__bar {
  position: relative;
  height: 4px;
  margin: 7px 6px 7px 0;
  border-radius: 2px;
  background: linear-gradient(90deg, #dd5a5299, #e2963c80 30%, rgba(var(--v-theme-on-surface), 0.2) 50%, #78c25780 70%, #36b59799);
}
.line__bar--heat {
  background: linear-gradient(90deg, rgba(var(--v-theme-on-surface), 0.2), #d9a93a99 40%, #dd5a52aa);
}
.line__bar i {
  position: absolute;
  top: 50%;
  width: 13px;
  height: 13px;
  margin: -6.5px 0 0 -6.5px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--tier) 100%, rgb(var(--v-theme-surface)));
  box-shadow: 0 0 0 2.5px rgb(var(--v-theme-surface));
  transition: left 0.3s;
}
.line__why {
  font-size: 0.8125rem;
  line-height: 1.35;
  opacity: 0.7;
}
.rp__foot {
  display: flex;
  flex-wrap: wrap;
  padding-top: 4px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
</style>
