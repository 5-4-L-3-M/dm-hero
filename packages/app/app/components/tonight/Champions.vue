<template>
  <div class="champs">
    <button v-for="c in spotlight" :key="c.id" type="button" class="bare champs__pc" :class="{ 'champs__pc--none': c.nothing }" @click="openEntry('Player', c.id, c.name)">
      <span class="champs__face"><img v-if="c.image_url" :src="`/uploads/${c.image_url}`" alt="" /><template v-else>{{ c.first[0] }}</template></span>
      <span class="champs__text"><strong>{{ c.first }}</strong><b>{{ c.plan }}</b><small>{{ c.lastShort }}</small></span>
      <v-tooltip activator="parent" location="bottom" max-width="340">
        <div v-for="b in c.scenes" :key="b.id"><v-icon size="15" class="mr-1">mdi-movie-open-outline</v-icon>{{ b.title }}</div>
        <div v-for="b in c.ideas" :key="b.id"><v-icon size="15" class="mr-1">mdi-lightbulb-outline</v-icon>{{ b.title }}</div>
        <div>{{ c.last }}</div>
      </v-tooltip>
    </button>
  </div>
</template>

<script setup lang="ts">
/** Who has something coming tonight, in words; a gold ring on whoever has nothing yet */
const spotlight = useSpotlight()
const openEntry = useOpenEntry()
</script>

<style scoped>
.champs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(148px, 1fr));
  gap: 4px;
}
.champs__pc {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  padding: 5px 6px;
  text-align: left;
  border-radius: 10px;
}
.champs__pc:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.champs__face {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  overflow: hidden;
  font-size: 18px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.12);
  border-radius: 50%;
}
.champs__face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.champs__pc--none .champs__face {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-background)), 0 0 0 5px #e9b949;
}
.champs__text {
  display: grid;
  min-width: 0;
  font-size: 13px;
  line-height: 1.3;
}
.champs__text strong {
  font-size: 14.5px;
}
.champs__text b {
  font-weight: 600;
}
.champs__pc--none b {
  color: #e9b949;
}
.v-theme--light .champs__pc--none b {
  color: #8a6310;
}
.champs__text small {
  font-size: 12px;
  opacity: 0.65;
}
</style>
