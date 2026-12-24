<template>
  <div class="formatted-text">
    <component :is="s.tone ? 'section' : 'div'" v-for="(s, n) in sections" :key="n" :class="{ 'formatted-text__block': s.tone, 'formatted-text__block--fold': s.fold }" :style="s.tone ? { '--tone': tone(s.tone.color) } : undefined">
      <!-- Folded: the heading and the first words; click to open -->
      <button v-if="s.fold" type="button" class="bare formatted-text__fold" :aria-expanded="isOpen(s.fold)" @click="toggle(s.fold)">
        <v-icon size="18">{{ s.tone!.icon }}</v-icon>
        <span class="formatted-text__title">{{ s.fold }}</span>
        <span v-if="!isOpen(s.fold)" class="formatted-text__peek">{{ s.peek }}</span>
        <v-icon size="18" class="ml-auto">{{ isOpen(s.fold) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
      </button>
      <template v-for="(block, i) in s.fold && !isOpen(s.fold) ? [] : s.blocks" :key="i">
        <div v-if="block.kind === 'heading'" class="formatted-text__heading">
          <v-icon v-if="s.tone" size="16" class="mr-1">{{ s.tone.icon }}</v-icon>
          <SharedFormattedInline :parts="block.parts" />
        </div>
        <p v-else-if="block.kind === 'paragraph'" class="formatted-text__para">
          <template v-for="(line, j) in block.lines" :key="j">
            <br v-if="j > 0" />
            <SharedFormattedInline :parts="line" />
          </template>
        </p>
        <ul v-else-if="block.kind === 'bullets'" class="formatted-text__list">
          <li v-for="(item, j) in block.items" :key="j">
            <SharedFormattedInline :parts="item" />
          </li>
        </ul>
        <SharedRollLadder v-else-if="block.kind === 'ladder'" :title="block.title" :steps="block.steps" class="formatted-text__ladder" />
        <div v-else-if="block.kind === 'gap'" class="formatted-text__gap" />
        <p v-else class="formatted-text__para formatted-text__labeled">
          <span class="formatted-text__label">{{ block.label }}</span>
          <SharedFormattedInline :parts="block.parts" />
        </p>
      </template>
    </component>
  </div>
</template>

<script setup lang="ts">
import { parseFormattedText, type InlinePart, type TextBlock } from '~/utils/formattedText'
import { decorate } from '~/utils/gameTerms'
import { entryTone, sceneTone, type SceneTone } from '~/utils/sceneBlocks'
import { OWN_ENTRY } from '~/composables/useNameIndex'

/**
 * Plain text shown with headings, bold labels and bullets (see parseFormattedText).
 * Names link to their entry and rules terms stand out. `fold`: every heading
 * becomes a coloured section that opens and closes; what's open is remembered per heading.
 */
const props = defineProps<{
  text: string | null | undefined
  fold?: boolean
  /** The spell or ability this text explains: its own name isn't a link here */
  about?: string
  /** Text that explains rules: conditions and advantage stand out too */
  rules?: boolean
}>()
const tone = useThemeTone()
const names = useNameIndex()
const ruleNames = useRuleNames()
const own = inject(OWN_ENTRY, ref(null))

const { t } = useI18n()
const ABOUT: SceneTone = { key: 'about', color: '#8a9bb0', icon: 'mdi-text-account', match: /./ }

interface Section { tone: SceneTone | null, blocks: TextBlock[], fold?: string, peek?: string }

const words = (parts: InlinePart[]) => parts.map(p => p.text).join('')
function firstWords(blocks: TextBlock[]): string {
  const b = blocks[0]
  if (!b) return ''
  if (b.kind === 'paragraph') return words(b.lines[0]!)
  if (b.kind === 'bullets') return words(b.items[0]!)
  if (b.kind === 'labeled') return `${b.label}: ${words(b.parts)}`
  return ''
}

const blocks = computed(() => {
  const seen = new Set<number>(own.value ? [own.value] : [])
  const known = { names: ruleNames.value, seen: new Set<string>(props.about ? [props.about] : []) }
  const line = (parts: InlinePart[]) => decorate(parts, names.value, seen, known, props.rules)
  return parseFormattedText(props.text).map((b): TextBlock => {
    if (b.kind === 'paragraph') return { ...b, lines: b.lines.map(line) }
    if (b.kind === 'bullets') return { ...b, items: b.items.map(line) }
    if (b.kind === 'labeled') return { ...b, parts: line(b.parts) }
    return b
  })
})

/** A heading the DM's scenes use ("HIDDEN", "HOOKS") colours everything up to the next heading */
const sections = computed(() => {
  const out: Section[] = []
  for (const block of blocks.value) {
    const last = out.at(-1)
    if (block.kind === 'heading') {
      const heading = words(block.parts)
      const found = props.fold ? entryTone(heading) ?? { key: 'other', color: '#8a8f98', icon: 'mdi-text', match: /./ } : sceneTone(heading)
      if (found || last?.tone) {
        // The gap in front of a coloured block is its own margin
        if (last?.blocks.at(-1)?.kind === 'gap') last.blocks.pop()
        out.push(props.fold ? { tone: found, blocks: [], fold: heading } : { tone: found, blocks: [block] })
        continue
      }
    }
    if (last) last.blocks.push(block)
    else out.push({ tone: null, blocks: [block] })
  }
  // A long start folds as well: the first two pieces stay, the rest goes under "About"
  const first = out[0]
  if (props.fold && first && !first.tone) {
    const cut = first.blocks.findIndex((_, i) => first.blocks.slice(0, i).filter(b => b.kind !== 'gap').length === 2)
    const rest = cut > 0 ? first.blocks.slice(cut) : []
    if (rest.map(b => firstWords([b])).join('').length > 160) {
      first.blocks = first.blocks.slice(0, cut)
      out.splice(1, 0, { tone: ABOUT, blocks: rest.filter((b, i) => i || b.kind !== 'gap'), fold: t('formattedText.about') })
    }
  }
  for (const s of out) if (s.fold) s.peek = firstWords(s.blocks)
  return out
})

const { isOpen, toggle } = useOpenSections()
</script>

<style scoped>
.formatted-text__heading {
  font-weight: 600;
  font-size: 0.8rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
  margin: 1.1em 0 0.35em;
  padding-bottom: 0.2em;
  border-bottom: 1px solid rgba(var(--v-theme-primary), 0.25);
}
.formatted-text > :first-child > .formatted-text__heading:first-child {
  margin-top: 0;
}
.formatted-text__block {
  margin: 0.6em 0;
  padding: 0.55em 0.9em 0.6em;
  border-radius: 10px;
  background: color-mix(in srgb, var(--tone) 9%, transparent);
}
.formatted-text__block > .formatted-text__heading {
  margin-top: 0;
  padding-bottom: 0;
  border: 0;
  font-weight: 700;
  /* Pulled towards the text colour so it reads on light and dark themes */
  color: color-mix(in srgb, var(--tone) 75%, rgb(var(--v-theme-on-surface)));
}
.formatted-text__block > :last-child {
  margin-bottom: 0;
}
.formatted-text__block--fold {
  margin: 6px 0;
  padding: 0 12px;
}
.formatted-text__fold {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 38px;
  text-align: left;
  cursor: pointer;
}
.formatted-text__fold .v-icon,
.formatted-text__title {
  flex: none;
  color: color-mix(in srgb, var(--tone) 75%, rgb(var(--v-theme-on-surface)));
}
.formatted-text__title {
  max-width: 70%;
  font-size: 14px;
  font-weight: 700;
}
.formatted-text__peek {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.6;
}
.formatted-text__block--fold > :last-child:not(.formatted-text__fold) {
  margin-bottom: 0;
  padding-bottom: 10px;
}
.formatted-text__ladder {
  margin: 0.4em 0 0.75em;
}
.formatted-text__para {
  margin: 0 0 0.75em;
}
.formatted-text__gap {
  height: 0.9em;
}
.formatted-text__list {
  margin: 0 0 0.75em;
  padding-left: 1.3em;
}
.formatted-text__list li {
  margin-bottom: 0.25em;
}
.formatted-text__list li::marker {
  color: rgb(var(--v-theme-primary));
}
.formatted-text__label {
  font-weight: 600;
  margin-right: 0.35em;
}
.formatted-text__label::after {
  content: ':';
}
</style>
