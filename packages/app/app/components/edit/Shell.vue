<template>
  <v-card class="edit" :class="{ 'edit--plain': !sections?.length && !$slots.picture }">
    <aside v-if="sections?.length || $slots.picture" class="edit__side">
      <div v-if="$slots.picture" class="edit__picture"><slot name="picture" /></div>
      <nav v-if="sections?.length" class="edit__nav">
        <button v-for="s in sections" :key="s.key" type="button" class="bare edit__link" :class="{ 'edit__link--on': s.key === tab }" :aria-current="s.key === tab ? 'page' : undefined" @click="tab = s.key">
          <v-icon size="20">{{ s.icon }}</v-icon>
          <span class="edit__label">{{ s.label }}</span>
          <v-icon v-if="s.done" size="18" color="success">mdi-check</v-icon>
          <span v-else-if="s.count" class="edit__count">{{ s.count }}</span>
        </button>
      </nav>
    </aside>

    <div class="edit__main">
      <header class="edit__head" :class="{ 'edit__head--banner': banner }">
        <img v-if="banner" :src="`/uploads/${banner}`" alt="" class="edit__banner" :style="{ objectPosition: bannerFocus }" />
        <div class="edit__lead">
          <v-icon v-if="icon" :color="iconColor" class="edit__icon">{{ icon }}</v-icon>
          <!-- The name is the title: type right in it -->
          <label v-if="name !== undefined" class="edit__name" :class="{ 'edit__name--empty': !name }">
            <span class="edit__size" aria-hidden="true">{{ name || namePlaceholder || $t('common.name') }}</span>
            <input v-model="name" size="1" :placeholder="namePlaceholder || $t('common.name')" :aria-label="$t('common.name')" @keydown.enter="$emit('enter')" />
            <v-icon size="18" class="edit__pen">mdi-pencil-outline</v-icon>
          </label>
          <span v-else class="edit__title">{{ title }}</span>
          <slot name="beside" />
        </div>
        <span class="edit__tools">
          <slot name="tools" />
          <SharedPinButton v-if="pinId" :entity-id="pinId" variant="icon" />
          <v-btn icon="mdi-close" variant="text" size="small" :aria-label="$t('common.close')" @click="$emit('close')" />
        </span>
      </header>
      <div class="edit__body"><slot /></div>
    </div>

    <footer class="edit__foot"><slot name="footer" /></footer>
  </v-card>
</template>

<script setup lang="ts">
export interface EditSection { key: string, icon: string, label: string, count?: number | null, done?: boolean }

/** The frame of every edit screen: picture and sections on the left, the name as the title, save at the bottom. */
defineProps<{ sections?: EditSection[], title?: string, icon?: string, iconColor?: string, namePlaceholder?: string, pinId?: number | null, /** A wide picture behind the name */ banner?: string | null, bannerFocus?: string }>()
defineEmits<{ close: [], enter: [] }>()
const tab = defineModel<string>('tab')
const name = defineModel<string>('name')
</script>

<style scoped>
.edit.edit {
  display: grid;
  grid-template: 'side main' minmax(0, 1fr) 'foot foot' auto / 232px minmax(0, 1fr);
  max-height: 92vh;
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 20px;
}
.edit--plain.edit--plain {
  grid-template: 'main' minmax(0, 1fr) 'foot' auto / minmax(0, 1fr);
}
.edit__side {
  grid-area: side;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.14);
}
.edit__picture {
  flex: none;
}
.edit__nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.edit__link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 38px;
  padding: 0 12px;
  font-size: 15px;
  text-align: left;
  cursor: pointer;
  border-radius: 10px;
}
.edit__link > .v-icon:first-child {
  opacity: 0.75;
}
.edit__link:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.edit__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.edit__link--on.edit__link--on {
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.16);
}
.edit__link--on > .v-icon:first-child {
  opacity: 1;
}
.edit__label {
  flex: 1;
  min-width: 0;
}
.edit__count {
  font-size: 13.5px;
  opacity: 0.65;
}
.edit__main {
  grid-area: main;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.edit__head {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: flex-start;
  padding: 16px 16px 8px 24px;
}
.edit__lead {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6px 8px;
  align-items: center;
  min-width: 0;
  min-height: 40px;
}
.edit__tools {
  display: inline-flex;
  flex: none;
  gap: 4px;
  align-items: center;
}
.edit__head--banner {
  position: relative;
  align-items: flex-end;
  min-height: 176px;
  color: #fff;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.8);
}
.edit__head--banner::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  background: linear-gradient(rgba(0, 0, 0, 0.1) 25%, rgb(var(--v-theme-surface)));
}
.edit__head--banner > * {
  z-index: 1;
}
.edit__head--banner > .edit__banner {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 45%;
}
.edit__head--banner .edit__tools {
  position: absolute;
  top: 12px;
  right: 12px;
}
.edit__head--banner .edit__tools :deep(.v-btn) {
  color: #fff;
  background: rgba(18, 19, 28, 0.72);
}
.edit__title {
  font-size: 21px;
  font-weight: 700;
}
.edit__name {
  position: relative;
  display: inline-grid;
  grid-template-columns: minmax(0, auto) 26px;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  padding: 2px 6px;
  margin-left: -6px;
  font-size: 25px;
  font-weight: 700;
  line-height: 1.3;
  cursor: text;
  border-radius: 10px;
}
.edit__name:hover,
.edit__name:focus-within {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.edit__size,
.edit__name input {
  grid-area: 1 / 1;
  min-width: 0;
  font: inherit;
  white-space: pre;
}
.edit__size {
  min-width: 120px;
  padding-right: 4px;
  overflow: hidden;
  visibility: hidden;
}
.edit__name input {
  width: 100%;
  color: inherit;
  background: none;
  border: 0;
  outline: none;
}
.edit__name input::placeholder {
  color: inherit;
  opacity: 0.4;
}
.edit__pen {
  justify-self: end;
  opacity: 0.45;
}
.edit__body {
  flex: 1;
  min-height: 0;
  padding: 8px 24px 20px;
  overflow-y: auto;
}
.edit__foot {
  grid-area: foot;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
/* A small window: the sections become a row of pills on top */
@media (max-width: 760px) {
  .edit.edit {
    grid-template: 'side' auto 'main' minmax(0, 1fr) 'foot' auto / minmax(0, 1fr);
  }
  .edit__side {
    flex-direction: row;
    align-items: flex-start;
    padding: 12px;
  }
  .edit__picture {
    width: 84px;
  }
  .edit__nav {
    flex-flow: row wrap;
  }
  .edit__link {
    gap: 6px;
    min-height: 32px;
    padding: 0 10px;
    font-size: 13.5px;
  }
  .edit__head,
  .edit__body {
    padding-right: 14px;
    padding-left: 14px;
  }
}
</style>
