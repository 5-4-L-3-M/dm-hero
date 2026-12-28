<template>
  <div>
    <SharedListBar :list="list" no-view class="mb-3" />
    <p v-if="!store.gods.length" class="text-medium-emphasis mb-3">{{ $t('gods.empty') }}</p>
    <form class="add" @submit.prevent="add">
      <v-text-field v-model="name" :placeholder="$t('gods.newName')" density="compact" variant="outlined" hide-details maxlength="80" />
      <v-btn type="submit" color="primary" variant="tonal" prepend-icon="mdi-plus" :disabled="!name.trim()">{{ $t('gods.add') }}</v-btn>
    </form>
    <p v-if="store.gods.length && !list.shown.length" class="text-medium-emphasis">{{ $t('listBar.none') }}</p>
    <SharedCardGrid>
      <article v-for="g in list.shown" :key="g.id" class="gcard" :style="{ '--god': tone(g.color) }">
        <header class="gcard__head">
          <!-- The symbol and the name both open their page -->
          <SharedEntityLink v-if="g.entity_id" :id="g.entity_id" :type="g.entity_type!" :name="g.name" class="gcard__symbol"><GodsSymbol :god="g" :size="64" lit /></SharedEntityLink>
          <GodsSymbol v-else :god="g" :size="64" lit />
          <div class="flex-grow-1 min-w-0">
            <h3 class="gcard__name"><SharedEntityLink v-if="g.entity_id" :id="g.entity_id" :type="g.entity_type!" :name="g.name" /><template v-else>{{ g.name }}</template></h3>
            <div v-if="g.domain" class="gcard__domain">{{ g.domain }}</div>
          </div>
          <v-menu :close-on-content-click="false">
            <template #activator="{ props: menu }"><v-btn v-bind="menu" icon="mdi-tune" size="small" variant="text" :aria-label="$t('common.edit')" /></template>
            <v-card width="300" class="pa-3" border elevation="8">
              <v-text-field :model-value="g.name" :label="$t('gods.name')" variant="outlined" density="compact" hide-details maxlength="80" class="mb-3" @change="rename(g, $event.target as HTMLInputElement)" />
              <v-text-field :model-value="g.domain" :label="$t('gods.domain')" :placeholder="$t('gods.domainHint')" variant="outlined" density="compact" hide-details maxlength="80" class="mb-3" @change="store.change('gods', g.id, { domain: ($event.target as HTMLInputElement).value.trim() })" />
              <div class="d-flex flex-wrap ga-2 mb-3">
                <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': g.color === c }" :style="{ background: tone(c) }" :aria-label="c" @click="store.change('gods', g.id, { color: c })" />
                <label class="dot dot--any"><v-icon size="16">mdi-eyedropper</v-icon><input type="color" :value="g.color" :aria-label="$t('customize.color')" @change="store.change('gods', g.id, { color: ($event.target as HTMLInputElement).value })" /></label>
              </div>
              <v-autocomplete :model-value="g.entity_id" :items="story.entities" item-title="name" item-value="id" :label="$t('gods.entry')" variant="outlined" density="compact" hide-details clearable @update:model-value="store.change('gods', g.id, { entity_id: $event ?? null })" />
              <v-list density="compact" class="mt-1" bg-color="transparent">
                <v-list-item prepend-icon="mdi-upload" :title="$t('gods.ownSymbol')" @click="upload(g)" />
                <v-list-item prepend-icon="mdi-draw" :title="$t('gods.pickSymbol')" @click="drawing = g" />
                <v-list-item v-if="g.image_url" prepend-icon="mdi-undo" :title="$t('gods.dropSymbol')" @click="store.change('gods', g.id, { image_url: null })" />
              </v-list>
              <v-btn size="small" variant="text" color="error" prepend-icon="mdi-delete-outline" class="mt-2" @click="removing = g">{{ $t('gods.remove', { name: g.name }) }}</v-btn>
            </v-card>
          </v-menu>
        </header>

        <SharedNote icon="mdi-star-four-points" :text="g.wants" :title="$t('gods.wants')" :hint="$t('gods.wantsHint')" class="mt-3" @save="store.change('gods', g.id, { wants: $event })" />

        <!-- Their champion, and how far along -->
        <NuxtLink v-for="c in followers(g)" :key="c.id" :to="`/champions?who=${c.id}`" class="gcard__champ">
          <img v-if="c.image_url" :src="`/uploads/${c.image_url}`" alt="" />
          <span><b>{{ c.first }}</b><small v-if="stepOf(c.id)">{{ stepOf(c.id) }}</small></span>
          <v-icon size="18" class="ml-auto">mdi-chevron-right</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('gods.toChampion', { name: c.first }) }}</v-tooltip>
        </NuxtLink>

        <div v-if="held(g).length" class="gcard__holds">
          <span class="gcard__label">{{ $t('gods.holdsOn') }}<v-icon size="16">mdi-information-outline</v-icon>
            <v-tooltip activator="parent" location="top" max-width="300">
              <div v-for="n in 3" :key="n"><GodsPips :n="n" :color="g.color" :size="9" class="mr-2" /><b>{{ $t(`gods.strength.${n}`) }}</b> {{ $t(`gods.strengthHint.${n}`, { name: g.name }) }}</div>
              <div class="mt-1">{{ $t('gods.dashed') }}</div>
            </v-tooltip>
          </span>
          <SharedThing v-for="h in held(g).slice(0, 6)" :id="h.entity_id" :key="h.entity_id" :dots="h.strength" :color="g.color" :secret="h.secret" :hint="[$t(`gods.strengthHint.${h.strength}`, { name: g.name }), h.secret && $t('gods.secret')].filter(Boolean).join(' · ')" />
          <v-menu v-if="held(g).length > 6" location="bottom start" :close-on-content-click="false">
            <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare gcard__more">{{ $t('bigWorld.books.more', { n: held(g).length - 6 }) }}</button></template>
            <v-card class="d-flex flex-wrap ga-2 pa-3" max-width="420" max-height="60vh" border elevation="8"><SharedThing v-for="h in held(g).slice(6)" :id="h.entity_id" :key="h.entity_id" :dots="h.strength" :color="g.color" :secret="h.secret" /></v-card>
          </v-menu>
        </div>
        <p v-if="!store.holds.some(h => h.god_id === g.id)" class="gcard__none">{{ $t('gods.noHolds') }}</p>
      </article>
    </SharedCardGrid>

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
const list = useGrowingList<God>({ key: 'gods', items: () => store.gods, name: g => g.name, words: g => g.domain, made: g => g.id })

const followers = (g: God) => champions.value.filter(c => store.pathOf(c.id)?.god_id === g.id)
/** Strongest first */
const held = (g: God) => store.holds.filter(h => h.god_id === g.id && story.entityById(h.entity_id)).sort((a, b) => b.strength - a.strength)
function stepOf(id: number) {
  const path = store.pathOf(id)
  if (!path?.steps.length) return ''
  if (path.at >= path.steps.length) return t('champions.reached')
  return t('gods.onStep', { n: path.at + 1, of: path.steps.length, name: path.steps[path.at]!.name || '…' })
}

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
  display: inline-grid;
  border-radius: 50%;
}
.gcard__symbol:hover {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--god) 35%, transparent);
}
.gcard__name {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.25;
}
.gcard__name :deep(.entity-link:not(:hover, :focus-visible)) {
  text-decoration: none;
}
.gcard__domain {
  margin-top: 2px;
  font-size: 14.5px;
  line-height: 1.3;
  color: color-mix(in srgb, var(--god) 65%, rgb(var(--v-theme-on-surface)));
}
.gcard__champ {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 6px 10px 6px 6px;
  margin-top: 12px;
  color: inherit;
  text-decoration: none;
  background: color-mix(in srgb, var(--god) 14%, transparent);
  border-radius: 12px;
}
.gcard__champ:hover {
  background: color-mix(in srgb, var(--god) 26%, transparent);
}
.gcard__champ img {
  width: 44px;
  height: 44px;
  object-fit: cover;
  object-position: top;
  border-radius: 50%;
}
.gcard__champ small {
  display: block;
  font-size: 13px;
  opacity: 0.8;
}
.gcard__holds {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 12px;
}
.gcard__more {
  padding: 4px 13px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.28);
  border-radius: 11px;
}
.gcard__label {
  display: inline-flex;
  flex: 1 0 100%;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 700;
}
.gcard__label .v-icon {
  opacity: 0.6;
}
.gcard__none {
  margin-top: 10px;
  font-size: 13px;
  opacity: 0.6;
}
.add {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 420px;
  margin-bottom: 16px;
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
