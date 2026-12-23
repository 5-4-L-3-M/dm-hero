<template>
  <div class="champs">
    <button v-for="c in rows" :key="c.id" type="button" class="bare champs__pc" :class="{ 'champs__pc--none': !c.scenes.length }" :style="{ '--pc': c.color }" @click="tabs.open('player', c.id, c.name)">
      <ChampionsCandle :since="c.since" :color="c.color" />
      <span class="champs__who">
        <span class="champs__name">{{ c.first }}</span>
        <span class="champs__dots">
          <i v-for="n in Math.min(c.scenes.length, 6)" :key="n" />
          <i v-if="!c.scenes.length" class="champs__empty" />
        </span>
      </span>
      <v-tooltip activator="parent" location="bottom" max-width="320">
        <div class="font-weight-bold">{{ c.scenes.length ? $t('tonight.champions.has', { n: c.scenes.length }, c.scenes.length) : $t('tonight.champions.nothing') }}</div>
        <div v-for="b in c.scenes.slice(0, 5)" :key="b.id">{{ b.title }}</div>
        <div class="mt-1">{{ c.since === null ? $t('tonight.champions.never') : c.since ? $t('tonight.champions.since', { n: c.since }, c.since) : $t('tonight.champions.lastTime') }}</div>
      </v-tooltip>
    </button>
  </div>
</template>

<script setup lang="ts">
/** Who has something tonight: a dot per scene of theirs, and a candle for how long it's been. */
const story = useStoryBoardStore()
const store = useTonightStore()
const tabs = useEntityTabsStore()
const { champions, championsOf } = useChampions()
const rows = computed(() => champions.value.map((c) => {
  return { ...c, since: store.candles[c.id] ?? null, scenes: story.tray.filter(b => !b.skipped && championsOf(b).some(x => x.id === c.id)) }
}))
</script>

<style scoped>
.champs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
  gap: 6px;
}
.champs__pc {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
}
.champs__pc:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.champs__pc--none {
  background: rgba(var(--v-theme-warning), 0.1);
}
.champs__who {
  min-width: 0;
  padding-bottom: 2px;
}
.champs__name {
  display: block;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
}
.champs__dots {
  display: flex;
  gap: 4px;
  height: 14px;
  align-items: center;
}
.champs__dots i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--pc);
}
.champs__dots .champs__empty {
  background: none;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.5);
}
</style>
