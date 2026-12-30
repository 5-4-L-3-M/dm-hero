<template>
  <!-- One card as the DM sees it: what players don't get is faded with a dashed edge. Same classes as the page in OBS. -->
  <div :class="[cardClass(card), { 'card--mine': !isShown(card) }]" :style="card.pin ? { '--pin': card.pin } : undefined">
    <div class="pb-paper" :style="card.color && !(card.kind === 'photo' && card.no_paper) ? { background: card.color } : undefined">
      <!-- eslint-disable-next-line vue/no-v-html -- made safe on the server (shownPage.ts) -->
      <div v-if="card.kind === 'page'" class="pb-words" :class="pageSize(card.html ?? '')" v-html="card.html" />
      <template v-else-if="card.kind === 'note'">
        <div v-if="name" class="pb-name" :class="noteSize(name)">{{ name }}</div>
        <div v-else class="pb-name off">{{ $t('playerBoard.emptyNote') }}</div>
      </template>
      <template v-else>
        <div v-if="words" class="pb-head">{{ card.head ?? words.head }}</div>
        <!-- eslint-disable-next-line vue/no-v-html -- our own drawing -->
        <div v-if="card.kind === 'money'" v-html="COINS" />
        <img v-else-if="image && broken !== image" class="pb-pic" :class="{ off: !card.show_picture }" :src="`/uploads/${image}`" alt="" draggable="false" @error="broken = image" />
        <!-- eslint-disable-next-line vue/no-v-html -- our own drawing -->
        <div v-else v-html="SHAPES[cardShape(card)]" />
        <div v-if="name" class="pb-name" :class="{ off: !card.show_name }">{{ name }}</div>
        <!-- Typed right where players will read it -->
        <textarea v-if="writing" v-model="caption" class="pb-caption card__write" rows="1" maxlength="200" :placeholder="$t('playerBoard.captionHint')" :aria-label="$t('playerBoard.captionHint')" @pointerdown.stop @dblclick.stop @blur="saveCaption" @keydown.enter.exact.prevent="blur" @keydown.esc.stop="blur" />
        <div v-else-if="card.caption" class="pb-caption">{{ card.caption }}</div>
        <template v-if="card.kind === 'missing'">
          <div v-if="card.info" class="pb-info" :class="{ off: !card.show_info }"><span class="pb-label">LAST SEEN</span>{{ card.info }}</div>
          <div v-if="card.amount" class="pb-amount" :class="{ off: !card.show_amount }"><span class="pb-label">REWARD</span>{{ card.amount }}</div>
        </template>
        <template v-else>
          <div v-if="card.amount" class="pb-amount" :class="{ off: !card.show_amount }">{{ card.amount }}</div>
          <div v-if="card.info" class="pb-info" :class="{ off: !card.show_info }">{{ card.info }}</div>
        </template>
        <div v-if="words && card.stamp" class="pb-stamp">{{ card.stamp }}</div>
      </template>
      <div v-if="!isShown(card)" class="card__mine"><v-icon size="1.2em">mdi-eye-off</v-icon>{{ $t('playerBoard.onlyYou') }}</div>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { cardClass, cardImage, cardName, cardShape, isShown, POSTER_WORDS, type PlayerCard } from '~~/types/player-board'
import { COINS, noteSize, pageSize, SHAPES } from '~~/types/player-board-look'

const props = defineProps<{ card: PlayerCard, writing?: boolean }>()
const emit = defineEmits<{ caption: [text: string | null] }>()
const name = computed(() => cardName(props.card))
const words = computed(() => (props.card.kind === 'wanted' || props.card.kind === 'missing' ? POSTER_WORDS[props.card.kind] : null))
const image = computed(() => cardImage(props.card))
/** The file is gone from the uploads folder */
const broken = ref<string | null>(null)
const caption = ref('')
watch(() => props.card.caption, text => (caption.value = text ?? ''), { immediate: true })
function saveCaption() {
  const text = caption.value.trim() || null
  if (text !== props.card.caption) emit('caption', text)
}
onBeforeUnmount(() => props.writing && saveCaption())
const blur = (e: Event) => (e.target as HTMLElement).blur()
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
.card__write {
  display: block;
  width: 100%;
  padding: 1cqw 2cqw;
  color: inherit;
  text-align: center;
  resize: none;
  background: rgba(255, 255, 255, 0.55);
  border: 0;
  border-radius: 2cqw;
  outline: 1px dashed rgba(0, 0, 0, 0.4);
  field-sizing: content;
}
.pb-bare .card__write {
  margin-top: 3cqw;
  color: #2b2118;
  text-shadow: none;
}
.card__write::placeholder {
  color: rgba(43, 33, 24, 0.6);
}
.card__write:focus {
  outline: 2px solid rgb(var(--v-theme-primary));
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
