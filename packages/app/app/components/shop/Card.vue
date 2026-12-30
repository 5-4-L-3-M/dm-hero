<template>
  <button type="button" class="bare ware" :class="{ 'ware--row': row, 'ware--on': on, 'ware--out': soldOut || hidden, 'ware--words': text }" :aria-label="label" @click="$emit('pick', $event.currentTarget as HTMLElement)">
    <ShopArt :icon="icon" :image="image" :size="row ? 36 : 58" :bare="row" class="ware__art" />
    <span class="ware__name">{{ name }}<small v-if="text" class="ware__text">{{ text }}</small></span>
    <span class="ware__price">
      <ShopPrice :cp="price" :was="was" :denoms="denoms" :note="note" />
      <small v-if="note && price !== null">{{ note }}</small>
      <small v-if="left" class="ware__left">{{ left }}</small>
    </span>
    <span v-if="$slots.default" class="ware__marks"><slot /></span>
    <span v-if="itemId && !editing" class="ware__info" role="button" tabindex="0" :aria-label="$t('shop.info')" @click.stop="openEntry('Item', itemId, name, $event.currentTarget as HTMLElement)" @keydown.enter.stop="openEntry('Item', itemId, name, $event.currentTarget as HTMLElement)"><v-icon size="20">mdi-information-outline</v-icon></span>
    <v-icon v-if="editing" size="17" class="ware__edit">mdi-pencil</v-icon>
    <v-tooltip v-if="!editing && !on && (hint || $slots.hint)" activator="parent" location="top" max-width="300" :open-delay="350">
      <slot name="hint">{{ hint }}</slot>
    </v-tooltip>
  </button>
</template>

<script setup lang="ts">
import type { Denomination } from '~~/types/coins'

/** One thing on the shelf: a card with its picture, name and price, or a slim row for a service */
defineProps<{ name: string, /** Its own page, when it has one */ itemId?: number | null, icon: string, image?: string | null, price: number | null, was?: number | null, note?: string | null, denoms: Denomination[], label: string, hint?: string | null, /** How many there are, in words */ left?: string | null, row?: boolean, on?: boolean, soldOut?: boolean, /** Players don't see it */ hidden?: boolean, /** Words to read right here, for a row that isn't for sale */ text?: string | null, editing?: boolean }>()
const openEntry = useOpenEntry()
defineEmits<{ pick: [el: HTMLElement] }>()
</script>

<style scoped>
.ware {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  min-width: 0;
  padding: 8px 8px 11px;
  border: 1.5px solid rgba(var(--v-theme-on-surface), 0.09);
  border-radius: 14px;
  text-align: center;
  background: rgba(var(--v-theme-on-surface), 0.045);
  transition: border-color 0.15s, background-color 0.15s;
}
.ware:hover,
.ware:focus-visible {
  border-color: rgba(var(--v-theme-primary), 0.6);
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.ware--on {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 0 3px rgba(var(--v-theme-primary), 0.2);
}
.ware__art {
  height: 90px;
}
.ware__name {
  margin: 9px 0 4px;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.22;
  overflow-wrap: anywhere;
}
.ware__price {
  font-size: 18px;
}
.ware__price small {
  display: block;
  font-size: 12.5px;
  line-height: 1.25;
  color: rgba(var(--v-theme-on-surface), 0.68);
}
.ware__price .ware__left {
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
}
.ware__marks {
  position: absolute;
  top: 12px;
  right: 12px;
  left: 12px;
  display: flex;
  justify-content: space-between;
  gap: 5px;
  pointer-events: none;
}
.ware__edit {
  position: absolute;
  top: 13px;
  left: 13px;
  padding: 11px;
  border-radius: 50%;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.ware--out {
  opacity: 0.5;
}
.ware--row {
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 9px 14px 9px 12px;
  border-radius: 12px;
  text-align: left;
}
.ware--row .ware__art {
  height: 36px;
}
.ware--row .ware__name {
  flex: 1 1 45%;
  min-width: 0;
  margin: 0;
  overflow-wrap: break-word;
}
.ware--row .ware__price {
  flex: 0 1 auto;
  max-width: 50%;
  font-size: 16.5px;
  text-align: right;
}
.ware__info {
  position: absolute;
  top: 66px;
  right: 12px;
  display: grid;
  width: 28px;
  height: 28px;
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-background), 0.82);
  border-radius: 50%;
  place-items: center;
}
.ware__info:hover,
.ware__info:focus-visible {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.ware--row .ware__info {
  position: static;
  flex: none;
}
.ware__text {
  display: block;
  margin-top: 2px;
  font-size: 13.5px;
  font-weight: 400;
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.ware--row .ware__marks {
  position: static;
}
.ware--row .ware__edit {
  top: -7px;
  left: -7px;
}
</style>
