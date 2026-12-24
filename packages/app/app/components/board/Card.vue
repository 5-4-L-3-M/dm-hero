<template>
  <!-- One card as the DM sees it: what players don't get is faded with a dashed edge. Same classes as the page in OBS. -->
  <div class="pb-card" :class="[`pb-card--${card.kind}`, { 'card--mine': !isShown(card) }]">
    <div class="pb-paper" :style="card.color ? { background: card.color } : undefined">
      <template v-if="card.kind === 'note'">
        <div v-if="name" class="pb-name" :class="noteSize(name)">{{ name }}</div>
        <div v-else class="pb-name off">{{ $t('playerBoard.emptyNote') }}</div>
      </template>
      <template v-else>
        <div v-if="card.kind === 'wanted'" class="pb-head">WANTED</div>
        <!-- eslint-disable-next-line vue/no-v-html -- our own drawing -->
        <div v-if="card.kind === 'money'" v-html="COINS" />
        <img v-else-if="image && broken !== image" class="pb-pic" :class="{ off: !card.show_picture }" :src="`/uploads/${image}`" alt="" draggable="false" @error="broken = image" />
        <div v-else class="pb-nopic"><v-icon class="card__icon">{{ icon }}</v-icon></div>
        <div v-if="name" class="pb-name" :class="{ off: !card.show_name }">{{ name }}</div>
        <div v-if="card.amount" class="pb-amount" :class="{ off: !card.show_amount }">{{ card.amount }}</div>
        <div v-if="card.info" class="pb-info" :class="{ off: !card.show_info }">{{ card.info }}</div>
      </template>
      <div v-if="!isShown(card)" class="card__mine"><v-icon size="1.2em">mdi-eye-off</v-icon>{{ $t('playerBoard.onlyYou') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { cardImage, cardName, isShown, type PlayerCard } from '~~/types/player-board'
import { COINS, noteSize } from '~~/types/player-board-look'

const props = defineProps<{ card: PlayerCard }>()
const name = computed(() => cardName(props.card))
const image = computed(() => cardImage(props.card))
/** The file is gone from the uploads folder */
const broken = ref<string | null>(null)
const icon = computed(() => ({ NPC: 'mdi-account', Player: 'mdi-account-star', Location: 'mdi-map-marker', Item: 'mdi-sword', Faction: 'mdi-shield', Lore: 'mdi-book-open-variant', Quest: 'mdi-script-text' }[props.card.entity_type ?? ''] ?? 'mdi-account-question'))
</script>

<style scoped>
.off {
  outline: 2px dashed rgba(0, 0, 0, 0.35);
  outline-offset: 1px;
  opacity: 0.45;
}
.card--mine .pb-paper {
  outline: 2px dashed rgba(255, 255, 255, 0.8);
  opacity: 0.68;
}
.card__icon {
  font-size: 45cqw;
}
.card__mine {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  margin-top: 3cqw;
  padding: 2px 8px;
  font-size: max(6cqw, 11px);
  font-weight: 700;
  white-space: nowrap;
  background: rgba(0, 0, 0, 0.18);
  border-radius: 6px;
}
</style>
