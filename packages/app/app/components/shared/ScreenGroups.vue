<template>
  <div class="sgroups">
    <section v-for="(g, n) in groups" :key="n" class="tgroup sgroup" :style="{ '--ab': g.color }">
      <h3 v-if="g.heading" class="tgroup__head"><v-icon v-if="g.icon" size="20">{{ g.icon }}</v-icon>{{ g.heading }}</h3>
      <template v-for="(b, i) in g.blocks" :key="i">
        <div v-if="b.kind === 'table'" class="stable">
          <table>
            <thead v-if="b.head.length"><tr><th v-for="(c, j) in b.head" :key="j"><SharedFormattedInline :parts="c" /></th></tr></thead>
            <tbody><tr v-for="(r, k) in b.rows" :key="k"><td v-for="(c, j) in r" :key="j"><SharedFormattedInline :parts="c" /></td></tr></tbody>
          </table>
        </div>

        <!-- Things with a few facts each: weapons, prices, who's where -->
        <div v-else-if="b.kind === 'rows'" class="srows">
          <div v-for="(x, j) in b.items" :key="j" class="srow">
            <v-icon v-if="x.icon" size="17" :style="{ color: x.color }">{{ x.icon }}</v-icon>
            <strong v-if="x.label">{{ x.label }}</strong>
            <span v-for="(f, k) in x.facts" :key="k" class="sfact" :class="{ 'sfact--bare': f.length === 1 && f[0]!.term }"><SharedFormattedInline :parts="f" /></span>
          </div>
        </div>

        <ul v-else-if="b.kind === 'lines'" class="slines">
          <li v-for="(x, j) in b.items" :key="j"><span v-if="x.step" class="sstep">{{ x.step }}</span><span><strong v-if="x.label">{{ x.label }}{{ x.text ? ': ' : '' }}</strong><SharedFormattedInline :parts="x.parts" /></span></li>
        </ul>

        <!-- Written out: the name on top, the words under it -->
        <div v-else-if="open" class="snotes">
          <div v-for="(x, j) in b.items" :key="j" class="snote" :style="{ '--ab': x.color }">
            <strong><v-icon v-if="x.icon" size="16">{{ x.icon }}</v-icon>{{ x.label }}</strong>
            <span v-if="x.text"><SharedFormattedInline :parts="x.parts" /></span>
          </div>
        </div>
        <div v-else class="tiles">
          <template v-for="(x, j) in b.items" :key="j">
            <div v-if="x.short" class="tile tile--said" :style="{ '--ab': x.color }">
              <v-icon v-if="x.icon" size="22">{{ x.icon }}</v-icon>
              <span>{{ x.label }}</span>
              <span v-if="x.text" class="tile__said"><SharedFormattedInline :parts="x.parts" /></span>
            </div>
            <SharedInfoTile v-else :color="x.color">
              <template #tile>
                <v-icon v-if="x.icon" size="28">{{ x.icon }}</v-icon>
                <span>{{ x.label }}</span>
              </template>
              <div class="tsheet__head"><v-icon v-if="x.icon" size="22">{{ x.icon }}</v-icon><strong>{{ x.label }}</strong></div>
              <div class="ssheet"><SharedFormattedInline :parts="x.parts" /></div>
            </SharedInfoTile>
          </template>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { CONDITIONS } from '~~/types/combat-conditions'
import { fitsTile, parseScreen, screenIcon, SCREEN_COLORS, type ScreenItem } from '~/utils/dmScreen'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { parseInline } from '~/utils/formattedText'
import { DAMAGE, decorate } from '~/utils/gameTerms'
import { toPreviewType } from '~/stores/entityTabs'

/** A DM Screen section as pictures: tiles to point at, facts as pills. `open` writes the tiles' text out. */
const props = defineProps<{ body: string, open?: boolean, shift?: number }>()
const tone = useThemeTone()
const names = useNameIndex()
const rules = useRuleNames()

const groups = computed(() => {
  // Each name is linked wherever it comes up: only one sheet is open at a time
  const line = (text: string) => decorate(parseInline(text), names.value, new Set(), { names: rules.value, seen: new Set() }, true)
  return parseScreen(props.body).map((g, n) => {
    const color = tone(SCREEN_COLORS[(n + (props.shift ?? 0)) % SCREEN_COLORS.length]!)
    const look = (x: ScreenItem) => {
      const condition = CONDITIONS.find(c => c.name.toLowerCase() === x.label.toLowerCase())
      if (condition) return { icon: condition.icon, color: tone(condition.color) }
      const kind = toPreviewType(names.value.find.get(x.label)?.type)
      if (kind) return { icon: ENTITY_PREVIEW_CONFIG[kind].icon, color: tone(ENTITY_COLORS[kind]) }
      const hit = x.facts && Object.keys(DAMAGE).find(d => x.facts![0]!.includes(d))
      return { icon: hit ? DAMAGE[hit]!.icon : screenIcon(x.label), color }
    }
    return {
      heading: g.heading, color, icon: g.heading ? screenIcon(g.heading) : null,
      blocks: g.blocks.map(b => b.kind === 'table'
        ? { kind: b.kind, head: b.head.map(line), rows: b.rows.map(r => r.map(line)) }
        : { kind: b.kind, items: b.items.map(x => ({ ...x, ...look(x), short: fitsTile(x), parts: line(x.text), facts: x.facts?.map(line) })) }),
    }
  })
})
</script>

<style scoped>
.sgroups {
  columns: 370px;
  column-gap: 12px;
}
.sgroup {
  margin-bottom: 12px;
  break-inside: avoid;
}
.sgroup > * + * {
  margin-top: 8px;
}
.sgroup > .tgroup__head {
  margin: 0;
}
.tile--said {
  cursor: default;
}
.tile__said {
  font-size: 13px;
  font-weight: 400;
  opacity: 0.85;
}
.srow {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  align-items: center;
  padding: 5px 0;
  font-size: 14px;
}
.srow + .srow {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.07);
}
.srow strong {
  margin-right: 4px;
}
.sfact {
  padding: 0 8px 1px;
  font-size: 13px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.sfact--bare {
  padding: 0;
  background: none;
}
.slines {
  padding: 0;
  font-size: 14px;
  list-style: none;
}
.slines li {
  display: flex;
  gap: 8px;
  padding: 3px 0;
  line-height: 1.45;
}
.sstep {
  display: inline-grid;
  flex: none;
  width: 21px;
  height: 21px;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ab) 38%, transparent);
  place-items: center;
}
.snotes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
  gap: 8px;
  align-items: start;
}
.snote {
  padding: 7px 11px 9px;
  font-size: 13.5px;
  line-height: 1.45;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ab) 9%, transparent);
}
.snote strong {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 14px;
  color: color-mix(in srgb, var(--ab) 70%, rgb(var(--v-theme-on-surface)));
}
.ssheet {
  line-height: 1.5;
}
.ssheet::first-letter {
  text-transform: uppercase;
}
.stable {
  overflow-x: auto;
}
.stable table {
  width: 100%;
  font-size: 13.5px;
  border-collapse: separate;
  border-spacing: 3px;
}
.stable th,
.stable td {
  padding: 5px 9px;
  text-align: left;
  border-radius: 7px;
}
.stable th {
  background: color-mix(in srgb, var(--ab) 28%, transparent);
}
.stable td {
  background: color-mix(in srgb, var(--ab) 8%, transparent);
}
</style>
