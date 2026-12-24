<template>
  <article class="fight" :class="{ 'fight--small': small, 'fight--live': live }" :style="{ '--danger': tone(danger.color) }">
    <button type="button" class="bare fight__open" :aria-label="encounter.name" @click="$emit('open')">
      <img v-if="boss?.image" :src="`/uploads/${boss.image}`" alt="" loading="lazy" class="fight__image" />
      <span v-else class="fight__blank"><v-icon size="54">mdi-sword-cross</v-icon></span>
      <span class="fight__shade" />
      <span v-if="encounter.danger" class="fight__danger">
        <v-icon v-for="n in 5" :key="n" size="16" :class="{ off: n > danger.skulls }">mdi-skull</v-icon>
        <b>{{ $t(`encounters.danger.${encounter.danger}`) }}</b>
        <v-tooltip activator="parent" location="top" max-width="260">{{ $t('encounters.dangerHint') }}<template v-if="encounter.unknown_strength"> {{ $t('encounters.dangerUnknown', { n: encounter.unknown_strength }, encounter.unknown_strength) }}</template></v-tooltip>
      </span>
      <span v-else-if="encounter.unknown_strength" class="fight__danger fight__danger--none">
        <v-icon size="16">mdi-help-circle-outline</v-icon><b>{{ $t('encounters.noCr') }}</b>
        <v-tooltip activator="parent" location="top" max-width="260">{{ $t('encounters.noCrHint') }}</v-tooltip>
      </span>
      <span v-if="live" class="fight__round"><v-icon size="16">mdi-sword-cross</v-icon>{{ $t('encounters.round') }} {{ encounter.round }}</span>
      <span class="fight__name">{{ name }}</span>
    </button>
    <footer class="fight__foot">
      <span class="fight__faces">
        <span v-for="f in shown" :key="f.key" class="fight__face" :class="`fight__face--${f.side}`">
          <StoryFace :entity="{ id: 0, type: '', name: f.count > 1 ? `${f.name} ×${f.count}` : f.name, image_url: f.image }" :size="small ? 32 : 38" />
          <i v-if="f.count > 1">{{ f.count }}</i>
        </span>
        <span v-if="more.length" class="fight__more">+{{ more.length }}<v-tooltip activator="parent" location="top">{{ more.map(f => f.name).join(', ') }}</v-tooltip></span>
        <em v-if="!foes.length">{{ $t('encounters.nobodyYet') }}</em>
      </span>
      <v-btn v-if="encounter.status !== 'finished' && encounter._participantCount" :color="live ? 'error' : 'primary'" variant="flat" :size="small ? 'small' : 'default'" :prepend-icon="live ? 'mdi-play' : 'mdi-sword-cross'" @click="$emit('start')">
        {{ live || encounter.status === 'initiative' ? $t('encounters.continue') : $t('encounters.start') }}
      </v-btn>
    </footer>
    <v-menu>
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare fight__menu" :aria-label="$t('common.moreActions')"><v-icon size="18">mdi-dots-horizontal</v-icon></button>
      </template>
      <v-list density="compact">
        <v-list-item prepend-icon="mdi-pencil" :title="$t('encounters.change')" @click="$emit('open')" />
        <v-list-item prepend-icon="mdi-form-textbox" :title="$t('encounters.rename')" @click="$emit('rename')" />
        <v-list-item prepend-icon="mdi-delete" base-color="error" :title="$t('common.delete')" @click="$emit('delete')" />
      </v-list>
    </v-menu>
  </article>
</template>

<script setup lang="ts">
import type { Encounter } from '~~/types/encounter'
import type { Danger } from '~~/types/encounter-budget'

/** One fight as a picture: the strongest enemy large, the others as faces, how hard it is, and a start button */
const props = defineProps<{ encounter: Encounter, name: string, small?: boolean }>()
defineEmits<{ open: [], start: [], rename: [], delete: [] }>()
const tone = useThemeTone()

const LOOKS: Record<Danger, { color: string, skulls: number }> = {
  easy: { color: '#5fae6b', skulls: 1 },
  low: { color: '#a3b84c', skulls: 2 },
  moderate: { color: '#dba53a', skulls: 3 },
  high: { color: '#e0733c', skulls: 4 },
  brutal: { color: '#d9434f', skulls: 5 },
}
const danger = computed(() => (props.encounter.danger ? LOOKS[props.encounter.danger] : { color: '#8a94a0', skulls: 0 }))
const live = computed(() => props.encounter.status === 'active')
// The party is in every fight, so their faces say nothing here
const foes = computed(() => (props.encounter.faces ?? []).filter(f => !f.player))
const boss = computed(() => foes.value.find(f => f.side === 'enemy' && f.image) ?? foes.value.find(f => f.image))
const room = computed(() => (props.small ? 4 : 5))
const shown = computed(() => foes.value.slice(0, room.value))
const more = computed(() => foes.value.slice(room.value))
</script>

<style scoped>
.fight {
  position: relative;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 16px;
  transition: border-color 0.16s, box-shadow 0.16s;
}
.fight:hover,
.fight:focus-within {
  border-color: var(--danger);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--danger) 50%, transparent);
}
.fight--live {
  border-color: rgb(var(--v-theme-error));
}
.fight__open {
  position: relative;
  display: block;
  width: 100%;
  height: 210px;
  overflow: hidden;
  text-align: left;
  cursor: pointer;
}
.fight--small .fight__open {
  height: 140px;
}
.fight__image,
.fight__blank,
.fight__shade {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.fight__image {
  object-fit: cover;
  object-position: 50% 18%;
  filter: saturate(0.8) brightness(0.88);
  transition: filter 0.16s;
}
.fight:hover .fight__image {
  filter: none;
}
.fight__blank {
  display: grid;
  place-items: center;
  padding-bottom: 24px;
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 20%, rgb(var(--v-theme-surface)));
}
/* Words sit on the picture, so they're light on dark in every theme */
.fight__shade {
  background: linear-gradient(transparent 45%, rgba(12, 13, 20, 0.92));
}
.fight__name {
  position: absolute;
  right: 14px;
  bottom: 10px;
  left: 14px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.25;
  color: #fff;
  text-shadow: 0 1px 6px #000;
}
.fight--small .fight__name {
  font-size: 16px;
}
.fight__danger,
.fight__round {
  position: absolute;
  top: 10px;
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 10px;
  font-size: 13.5px;
  color: #fff;
  background: rgba(14, 15, 24, 0.82);
  border-radius: 14px;
}
.fight__danger {
  left: 10px;
}
.fight__danger .v-icon {
  color: var(--danger);
}
.fight__danger .off {
  color: rgba(255, 255, 255, 0.24);
}
.fight__danger b {
  margin-left: 6px;
}
.fight__round {
  right: 48px;
  gap: 5px;
  font-weight: 700;
  background: rgb(var(--v-theme-error));
}
.fight__menu {
  position: absolute;
  top: 9px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  color: #fff;
  cursor: pointer;
  background: rgba(14, 15, 24, 0.8);
  border-radius: 50%;
  opacity: 0;
}
.fight:hover .fight__menu,
.fight:focus-within .fight__menu {
  opacity: 1;
}
.fight__foot {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  min-height: 58px;
  padding: 9px 12px;
}
.fight__faces {
  display: flex;
  flex: 1;
  gap: 6px;
  align-items: center;
  min-width: 0;
}
.fight__faces em {
  font-size: 14px;
  opacity: 0.7;
}
.fight__face {
  position: relative;
  display: inline-flex;
}
/* The ring says whose side they're on, as in the fight itself */
.fight__face :deep(.face) {
  border-color: #e05a55;
}
.fight__face--ally :deep(.face) {
  border-color: #56ad63;
}
.fight__face--neutral :deep(.face) {
  border-color: #9e9e9e;
}
.fight__face i {
  position: absolute;
  right: -5px;
  bottom: -3px;
  min-width: 18px;
  padding: 0 4px;
  font-size: 12px;
  font-style: normal;
  font-weight: 800;
  line-height: 18px;
  text-align: center;
  background: rgb(var(--v-theme-surface-variant));
  color: rgb(var(--v-theme-on-surface-variant));
  border-radius: 9px;
}
.fight__more {
  font-size: 14px;
  font-weight: 700;
  opacity: 0.75;
}
@media (hover: none) {
  .fight__menu {
    opacity: 0.85;
  }
}
</style>
