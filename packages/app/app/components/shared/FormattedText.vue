<template>
  <div class="formatted-text">
    <component :is="s.tone ? 'section' : 'div'" v-for="(s, n) in sections" :key="n" :class="{ 'formatted-text__block': s.tone }" :style="s.tone ? { '--tone': s.tone.color } : undefined">
      <template v-for="(block, i) in s.blocks" :key="i">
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
import { parseFormattedText, type TextBlock } from '~/utils/formattedText'
import { sceneTone, type SceneTone } from '~/utils/sceneBlocks'

/** Plain text shown with headings, bold labels and bullets (see parseFormattedText). */
const props = defineProps<{ text: string | null | undefined }>()

/** A heading the DM's scenes use ("HIDDEN", "HOOKS") colours everything up to the next heading */
const sections = computed(() => {
  const out: Array<{ tone: SceneTone | null, blocks: TextBlock[] }> = []
  for (const block of parseFormattedText(props.text)) {
    const last = out.at(-1)
    if (block.kind === 'heading') {
      const tone = sceneTone(block.parts.map(p => p.text).join(''))
      if (tone || last?.tone) {
        // The gap in front of a coloured block is its own margin
        if (last?.blocks.at(-1)?.kind === 'gap') last.blocks.pop()
        out.push({ tone, blocks: [block] })
        continue
      }
    }
    if (last) last.blocks.push(block)
    else out.push({ tone: null, blocks: [block] })
  }
  return out
})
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
  border-left: 4px solid var(--tone);
  border-radius: 4px 8px 8px 4px;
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
