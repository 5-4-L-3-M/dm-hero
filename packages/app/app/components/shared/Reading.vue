<template>
  <!-- A person, in the order you need them at the table: how to play them, how they look, who they are, what's hidden -->
  <div class="reading">
    <div v-if="reading.title || reading.tag" class="reading__tag"><b v-if="reading.title">{{ reading.title }}</b><SharedFormattedText v-if="reading.tag" :text="reading.tag" /></div>
    <template v-for="p in shown" :key="p">
      <section class="part" :class="`part--${p}`" :style="{ '--p': tone(PARTS[p].color) }">
        <h4 v-if="p !== 'look'"><v-icon size="18">{{ PARTS[p].icon }}</v-icon>{{ $t(`reading.${p}`) }}</h4>
        <v-icon v-else size="20" class="part__icon" :aria-label="$t('reading.look')">{{ PARTS.look.icon }}</v-icon>
        <div class="part__body">
          <div v-for="b in of(p)" :key="b.key" class="bit">
            <SharedFormattedText :text="b.text" />
            <button type="button" class="bare bit__move" :aria-label="$t('reading.move')">
              <v-icon size="18">mdi-swap-vertical</v-icon>
              <v-tooltip activator="parent" location="top">{{ $t('reading.move') }}</v-tooltip>
              <v-menu activator="parent" location="bottom end">
                <v-list density="compact">
                  <v-list-item v-for="x in READING_PARTS" :key="x" :title="$t(`reading.${x}`)" :active="x === p" @click="$emit('move', b.key, x)">
                    <template #prepend><v-icon :style="{ color: tone(PARTS[x].color) }">{{ PARTS[x].icon }}</v-icon></template>
                  </v-list-item>
                </v-list>
              </v-menu>
            </button>
          </div>
          <p v-for="w in p === 'play' ? reading.wants : []" :key="w" class="wants"><v-icon size="17">mdi-flag-outline</v-icon><span><b>{{ $t('reading.wants') }}</b> <SharedFormattedInline :parts="parseInline(w)" /></span></p>
        </div>
      </section>
    </template>
    <SharedFormattedText v-if="reading.rest" :text="reading.rest" fold class="text-body-medium" />
  </div>
</template>

<script setup lang="ts">
import { parseInline } from '~/utils/formattedText'
import { READING_PARTS, readPerson, type ReadingPart } from '~~/types/reading'

const props = defineProps<{ text: string, /** What was moved by hand: first words → part */ chosen?: Record<string, string> }>()
defineEmits<{ move: [key: string, part: ReadingPart] }>()
const tone = useThemeTone()
const PARTS: Record<ReadingPart, { icon: string, color: string }> = {
  play: { icon: 'mdi-drama-masks', color: '#e5704b' },
  look: { icon: 'mdi-account-eye-outline', color: '#2fa8b5' },
  about: { icon: 'mdi-book-account-outline', color: '#4f8fe0' },
  hidden: { icon: 'mdi-eye-off-outline', color: '#9575cd' },
}
const reading = computed(() => readPerson(props.text, props.chosen))
const of = (p: ReadingPart) => reading.value.bits.filter(b => b.part === p)
const shown = computed(() => READING_PARTS.filter(p => of(p).length || (p === 'play' && reading.value.wants.length)))
</script>

<style scoped>
.reading {
  display: grid;
  gap: 10px;
}
.reading__tag {
  margin: 0;
  font-size: 16px;
  line-height: 1.4;
}
.reading__tag b {
  display: block;
}
.part {
  padding: 12px 14px;
  background: color-mix(in srgb, var(--p) 15%, rgb(var(--v-theme-surface)));
  border-radius: 14px;
}
.part h4 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 6px;
  font-size: 13.5px;
  font-weight: 700;
  color: color-mix(in srgb, var(--p) 78%, rgb(var(--v-theme-on-surface)));
}
.part__body {
  display: grid;
  flex: 1;
  gap: 8px;
  min-width: 0;
  font-size: 15.5px;
  line-height: 1.5;
}
.part--play .part__body {
  font-size: 16.5px;
}
.reading :deep(.formatted-text__para:last-child),
.reading :deep(.formatted-text__list:last-child) {
  margin-bottom: 0;
}
/* What they look like is said once, quietly */
.part--look {
  display: flex;
  gap: 12px;
  padding: 2px 14px;
  background: none;
}
.part--look .part__icon {
  margin-top: 2px;
  color: var(--p);
}
.part--look .part__body {
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.bit {
  position: relative;
}
.bit__move {
  position: absolute;
  top: -4px;
  right: -8px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  background: rgb(var(--v-theme-surface));
  border-radius: 8px;
  opacity: 0;
}
.bit:hover .bit__move,
.bit__move:focus-visible,
.bit__move[aria-expanded='true'] {
  opacity: 1;
}
.wants {
  display: flex;
  gap: 8px;
  margin: 0;
}
.wants .v-icon {
  margin-top: 4px;
  color: var(--p);
}
</style>
