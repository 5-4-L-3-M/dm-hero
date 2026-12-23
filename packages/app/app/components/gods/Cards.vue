<template>
  <div>
    <SharedCardGrid>
      <article v-for="g in store.gods" :key="g.id" class="gcard" :style="{ '--god': tone(g.color) }">
        <header class="gcard__head">
          <!-- Click the symbol: a drawing, or an image of your own -->
          <v-menu>
            <template #activator="{ props: menu }">
              <button v-bind="menu" type="button" class="bare gcard__symbol" :aria-label="$t('gods.symbol')" :title="$t('gods.symbol')"><GodsSymbol :god="g" :size="64" lit /></button>
            </template>
            <v-list density="compact">
              <v-list-item prepend-icon="mdi-upload" :title="$t('gods.ownSymbol')" @click="upload(g)" />
              <v-list-item prepend-icon="mdi-draw" :title="$t('gods.pickSymbol')" @click="drawing = g" />
              <v-list-item v-if="g.image_url" prepend-icon="mdi-undo" :title="$t('gods.dropSymbol')" @click="store.change('gods', g.id, { image_url: null })" />
            </v-list>
          </v-menu>
          <div class="flex-grow-1 min-w-0">
            <input :value="g.name" class="bare gcard__name" maxlength="80" :aria-label="$t('gods.name')" @change="rename(g, $event.target as HTMLInputElement)" @keydown.enter="($event.target as HTMLInputElement).blur()" />
            <SharedEntityLink v-if="g.entity_id" :id="g.entity_id" :type="g.entity_type!" :name="$t('gods.entry')" class="gcard__entry" />
          </div>
          <v-menu :close-on-content-click="false">
            <template #activator="{ props: menu }"><v-btn v-bind="menu" icon="mdi-tune" size="small" variant="text" :aria-label="$t('common.edit')" /></template>
            <v-card width="300" class="pa-3" border elevation="8">
              <div class="d-flex flex-wrap ga-2 mb-3">
                <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': g.color === c }" :style="{ background: tone(c) }" :aria-label="c" @click="store.change('gods', g.id, { color: c })" />
                <label class="dot dot--any"><v-icon size="16">mdi-eyedropper</v-icon><input type="color" :value="g.color" :aria-label="$t('customize.color')" @change="store.change('gods', g.id, { color: ($event.target as HTMLInputElement).value })" /></label>
              </div>
              <v-autocomplete :model-value="g.entity_id" :items="story.entities" item-title="name" item-value="id" :label="$t('gods.entry')" variant="outlined" density="compact" hide-details clearable @update:model-value="store.change('gods', g.id, { entity_id: $event ?? null })" />
              <v-btn size="small" variant="text" color="error" prepend-icon="mdi-delete-outline" class="mt-2" @click="removing = g">{{ $t('gods.remove', { name: g.name }) }}</v-btn>
            </v-card>
          </v-menu>
        </header>

        <div v-if="followers(g).length" class="gcard__row">
          <span v-for="c in followers(g)" :key="c.id" class="pill" :style="{ '--pc': c.color }"><i />{{ c.first }}</span>
        </div>
        <div v-for="n in [3, 2, 1]" v-show="held(g, n).length" :key="n" class="gcard__holds">
          <span class="gcard__pips" :title="$t(`gods.strength.${n}`)"><i v-for="p in 3" :key="p" :class="{ on: p <= n }" /></span>
          <span class="d-flex flex-wrap ga-2"><span v-for="h in held(g, n)" :key="h.entity_id" class="held" :class="{ 'held--secret': h.secret }"><SharedEntityIcon :type="h.type" size="14" /><SharedEntityLink :id="h.entity_id" :type="h.type" :name="h.name" /></span></span>
        </div>
        <p v-if="!store.holds.some(h => h.god_id === g.id)" class="gcard__none">{{ $t('gods.noHolds') }}</p>
      </article>
    </SharedCardGrid>

    <p v-if="!store.gods.length" class="text-medium-emphasis mb-3">{{ $t('gods.empty') }}</p>
    <form class="add" @submit.prevent="add">
      <v-text-field v-model="name" :placeholder="$t('gods.name')" density="compact" variant="outlined" hide-details maxlength="80" />
      <v-btn type="submit" color="primary" variant="tonal" prepend-icon="mdi-plus" :disabled="!name.trim()">{{ $t('gods.add') }}</v-btn>
    </form>

    <input ref="picker" type="file" accept="image/png,image/webp,image/jpeg,image/gif" hidden @change="picked" />
    <SharedGameIconPicker v-if="drawing" :model-value="true" :item-name="drawing.name" :current="drawing.icon" guess="sparkles" @update:model-value="drawing = null" @pick="store.change('gods', drawing!.id, { icon: $event ?? 'sparkles', image_url: null })" />
    <UiDeleteConfirmDialog v-if="removing" :model-value="true" :title="$t('gods.remove', { name: removing.name })" :message="$t('gods.removeAsk')" @update:model-value="removing = null" @confirm="remove" @cancel="removing = null" />
  </div>
</template>

<script setup lang="ts">
import type { God } from '~~/types/champions'
import { BOX_COLORS } from '~/utils/tonight'

/** The gods: name, color, a symbol of their own, who follows them and what they have a hold on */
const store = useWorldStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const { champions } = useChampions()

const followers = (g: God) => champions.value.filter(c => store.pathOf(c.id)?.god_id === g.id)
const held = (g: God, strength: number) => store.holds.filter(h => h.god_id === g.id && h.strength === strength).flatMap((h) => {
  const e = story.entities.find(x => x.id === h.entity_id)
  return e ? [{ ...h, name: e.name, type: e.type }] : []
})

const name = ref('')
async function add() {
  const title = name.value.trim()
  if (!title) return
  name.value = ''
  // A page with exactly this name is about them
  const entry = story.entities.find(e => e.name.toLowerCase() === title.toLowerCase())
  await store.add('gods', { name: title, color: BOX_COLORS[store.gods.length % BOX_COLORS.length], entity_id: entry?.id ?? null }).catch(() => snackbar.error(t('champions.saveFailed')))
}
function rename(g: God, box: HTMLInputElement) {
  if (box.value.trim()) store.change('gods', g.id, { name: box.value.trim() })
  else box.value = g.name
}
const drawing = ref<God | null>(null)
const removing = ref<God | null>(null)
async function remove() {
  const { id } = removing.value!
  removing.value = null
  await store.remove('gods', id)
  await store.reload()
}

const picker = ref<HTMLInputElement | null>(null)
let target: God | null = null
function upload(g: God) {
  target = g
  picker.value?.click()
}
async function picked() {
  const file = picker.value?.files?.[0]
  if (file && target) await store.saveSymbol(target, file).catch(() => snackbar.error(t('gods.failed')))
  if (picker.value) picker.value.value = ''
}
</script>

<style scoped>
.gcard {
  padding: 14px;
  border-radius: 14px;
  background: linear-gradient(color-mix(in srgb, var(--god) 13%, transparent), transparent 90px), rgb(var(--v-theme-surface));
  border-top: 3px solid var(--god);
}
.gcard__head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.gcard__symbol {
  border-radius: 50%;
  cursor: pointer;
}
.gcard__symbol:hover {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--god) 35%, transparent);
}
.gcard__name {
  width: 100%;
  padding: 2px 6px;
  margin-left: -6px;
  font-size: 20px;
  font-weight: 700;
  border-radius: 6px;
}
.gcard__name:hover,
.gcard__name:focus {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.gcard__entry {
  font-size: 13px;
}
.gcard__row,
.gcard__holds {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.gcard__holds {
  flex-wrap: nowrap;
  align-items: baseline;
  gap: 10px;
}
.gcard__pips {
  display: inline-flex;
  flex-shrink: 0;
  gap: 3px;
}
.gcard__pips i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid var(--god);
}
.gcard__pips .on {
  background: var(--god);
}
.gcard__none {
  margin-top: 10px;
  font-size: 13px;
  opacity: 0.6;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  font-size: 13px;
  font-weight: 700;
  border-radius: 12px;
  background: color-mix(in srgb, var(--pc) 20%, transparent);
}
.pill i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--pc);
}
.held {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 9px;
  font-size: 13.5px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: color-mix(in srgb, var(--god) 15%, transparent);
}
.held--secret {
  border: 1.5px dashed var(--god);
  background: none;
}
.add {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 420px;
  margin-top: 14px;
}
.dot {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  cursor: pointer;
}
.dot--on {
  outline: 2px solid rgb(var(--v-theme-on-surface));
  outline-offset: 2px;
}
.dot--any {
  position: relative;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.5);
}
.dot--any input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.min-w-0 {
  min-width: 0;
}
</style>
