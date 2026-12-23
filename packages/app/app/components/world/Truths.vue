<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-2 mb-3">
      <v-text-field v-model="search" :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable style="max-width: 300px" />
      <v-btn v-if="told" size="small" variant="text" :prepend-icon="showTold ? 'mdi-eye' : 'mdi-eye-outline'" @click="showTold = !showTold">{{ $t('bigWorld.truth.told', { n: told }) }}</v-btn>
      <v-spacer />
      <v-btn color="primary" variant="flat" prepend-icon="mdi-plus" @click="edit(null)">{{ $t('bigWorld.truth.add') }}</v-btn>
    </div>

    <div class="truths">
      <article v-for="t in shown" :id="`truth-${t.id}`" :key="t.id" class="truth" :class="{ 'truth--ripe': isRipe(t), 'truth--told': t.revealed, 'truth--idea': store.markOf('truth', t.id)?.state === 'idea', 'truth--here': t.id === focusId }">
        <header class="truth__head">
          <v-icon size="20" :color="isRipe(t) ? '#d19a2a' : '#9575cd'">{{ t.revealed ? 'mdi-eye' : 'mdi-eye-off' }}</v-icon>
          <span class="truth__title">{{ t.title }}</span>
          <SharedMark :id="t.id" target="truth" />
          <v-btn icon="mdi-pencil" size="x-small" variant="text" :aria-label="$t('common.edit')" @click="edit(t)" />
        </header>

        <!-- How ripe it is: one pip per clue it takes -->
        <div v-if="t.needed && !t.revealed" class="truth__pips" :title="$t('bigWorld.truth.pips', { found: foundIn(t), needed: t.needed })">
          <i v-for="n in t.needed" :key="n" :class="{ on: n <= foundIn(t) }" />
          <span>{{ isRipe(t) ? $t('bigWorld.truth.ripe') : `${foundIn(t)}/${t.needed}` }}</span>
        </div>

        <SharedFormattedText v-if="t.truth" :text="t.truth" class="truth__text" />
        <div v-if="t.cover" class="truth__cover">
          <v-icon size="16">mdi-drama-masks</v-icon>
          <SharedFormattedText :text="t.cover" />
        </div>

        <div v-if="t.knows.length" class="truth__knows">
          <v-icon size="16" :title="$t('bigWorld.truth.knows')">mdi-head-lightbulb-outline</v-icon>
          <span v-for="(k, i) in t.knows" :key="i" class="truth__knower">
            <SharedEntityLink v-if="k.entity_id && who(k.entity_id)" :id="k.entity_id" :type="who(k.entity_id)!.type" :name="who(k.entity_id)!.name" />
            <strong v-else>{{ k.name }}</strong>
            <span v-if="k.what">: {{ k.what }}</span>
          </span>
        </div>

        <button v-for="(c, i) in t.clues" :key="i" type="button" class="bare truth__clue" :class="{ 'truth__clue--found': c.found }" :aria-pressed="c.found" @click="find(t, i)">
          <v-icon size="18" :color="c.found ? 'success' : undefined">{{ c.found ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>
          <span>{{ c.text || scene(c.beat_id)?.title }}<small v-if="c.text && scene(c.beat_id)"><v-icon size="12">mdi-drama-masks</v-icon> {{ scene(c.beat_id)!.title }}</small></span>
        </button>

        <!-- How close each champion is: tap to move them a step -->
        <div class="truth__near">
          <button v-for="p in champions" :key="p.id" type="button" class="bare near" :style="{ '--who': p.color }" :aria-label="`${p.first}: ${$t(`bigWorld.truth.near.${t.near[p.id] ?? 0}`)}`" @click="closer(t, p.id)">
            <v-progress-circular :model-value="((t.near[p.id] ?? 0) / 3) * 100" :size="36" :width="4" :color="p.color">
              <v-avatar size="26" :color="p.image_url ? undefined : 'surface-variant'">
                <v-img v-if="p.image_url" :src="`/uploads/${p.image_url}`" cover />
                <span v-else class="text-body-small">{{ p.first[0] }}</span>
              </v-avatar>
            </v-progress-circular>
            <v-tooltip activator="parent" location="top">{{ p.first }}: {{ $t(`bigWorld.truth.near.${t.near[p.id] ?? 0}`) }}</v-tooltip>
          </button>
          <v-spacer />
          <v-btn size="small" :variant="isRipe(t) ? 'flat' : 'text'" :color="isRipe(t) ? '#d19a2a' : undefined" @click="store.change('truths', t.id, { revealed: !t.revealed })">{{ t.revealed ? $t('bigWorld.truth.hide') : $t('bigWorld.truth.reveal') }}</v-btn>
        </div>
      </article>
    </div>
    <button v-if="!shown.length && store.loaded" type="button" class="bare empty" @click="edit(null)">{{ $t('bigWorld.truth.empty') }}</button>

    <v-dialog v-model="open" max-width="720" scrollable>
      <v-card :title="editing ? $t('bigWorld.truth.edit') : $t('bigWorld.truth.add')">
        <v-card-text class="d-flex flex-column ga-3">
          <v-text-field v-model="form.title" :label="$t('bigWorld.truth.title')" variant="outlined" density="comfortable" hide-details autofocus />
          <SharedTextArea v-model="form.truth" :label="$t('bigWorld.truth.truth')" variant="outlined" auto-grow rows="3" hide-details />
          <SharedTextArea v-model="form.cover" :label="$t('bigWorld.truth.cover')" variant="outlined" auto-grow rows="2" hide-details />
          <div>
            <div class="form__head">{{ $t('bigWorld.truth.clues') }}</div>
            <div v-for="(c, i) in form.clues" :key="i" class="form__row">
              <v-text-field v-model="c.text" :placeholder="$t('bigWorld.truth.clue')" variant="outlined" density="compact" hide-details />
              <v-autocomplete v-model="c.beat_id" :items="story.beats" item-title="title" item-value="id" :placeholder="$t('bigWorld.truth.scene')" clearable variant="outlined" density="compact" hide-details />
              <v-btn icon="mdi-close" size="small" variant="text" :aria-label="$t('common.delete')" @click="form.clues.splice(i, 1)" />
            </div>
            <div class="d-flex align-center ga-3">
              <v-btn size="small" variant="text" prepend-icon="mdi-plus" @click="form.clues.push({ text: '', found: false, beat_id: null })">{{ $t('bigWorld.truth.addClue') }}</v-btn>
              <v-spacer />
              <span class="text-body-small">{{ $t('bigWorld.truth.needed') }}</span>
              <v-btn icon="mdi-minus" size="x-small" variant="tonal" :disabled="form.needed < 1" :aria-label="$t('bigWorld.truth.less')" @click="form.needed--" />
              <strong>{{ form.needed }}</strong>
              <v-btn icon="mdi-plus" size="x-small" variant="tonal" :aria-label="$t('bigWorld.truth.more')" @click="form.needed++" />
            </div>
          </div>
          <div>
            <div class="form__head">{{ $t('bigWorld.truth.knows') }}</div>
            <div v-for="(k, i) in form.knows" :key="i" class="form__row">
              <v-autocomplete v-model="k.entity_id" :items="story.entities" item-title="name" item-value="id" :placeholder="k.name || $t('bigWorld.truth.who')" clearable variant="outlined" density="compact" hide-details />
              <v-text-field v-model="k.what" :placeholder="$t('bigWorld.truth.what')" variant="outlined" density="compact" hide-details />
              <v-btn icon="mdi-close" size="small" variant="text" :aria-label="$t('common.delete')" @click="form.knows.splice(i, 1)" />
            </div>
            <v-btn size="small" variant="text" prepend-icon="mdi-plus" @click="form.knows.push({ entity_id: null, name: '', what: '' })">{{ $t('bigWorld.truth.addKnower') }}</v-btn>
          </div>
          <v-autocomplete v-model="form.entity_ids" :items="story.entities" item-title="name" item-value="id" :label="$t('bigWorld.truth.about')" multiple chips closable-chips variant="outlined" density="comfortable" hide-details />
        </v-card-text>
        <v-card-actions>
          <v-btn v-if="editing" color="error" variant="text" @click="remove">{{ $t('common.delete') }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :disabled="!form.title.trim()" @click="save">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { isRipe, type Truth } from '~~/types/bigWorld'

/** One card per mystery: what's true, what people believe, who knows, and how close the party is */
const store = useWorldStore()
const story = useStoryBoardStore()
const { champions } = useChampions()
const route = useRoute()
const focusId = computed(() => Number(route.query.truth) || null)

const search = ref('')
const showTold = ref(false)
const told = computed(() => store.truths.filter(t => t.revealed).length)
const shown = computed(() => {
  const q = (search.value ?? '').toLowerCase().trim()
  return store.truths
    .filter(t => (!t.revealed || showTold.value || t.id === focusId.value) && (!q || [t.title, t.truth, t.cover, ...t.clues.map(c => c.text), ...t.knows.map(k => k.name)].join('\n').toLowerCase().includes(q)))
    .sort((a, b) => Number(a.revealed) - Number(b.revealed) || Number(isRipe(b)) - Number(isRipe(a)) || a.sort_order - b.sort_order)
})
watch([focusId, () => store.loaded], async () => {
  await nextTick()
  if (focusId.value) document.getElementById(`truth-${focusId.value}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}, { immediate: import.meta.client })

const foundIn = (t: Truth) => t.clues.filter(c => c.found).length
const who = (id: number) => story.entities.find(e => e.id === id)
const scene = (id: number | null) => (id ? story.beats.find(b => b.id === id) : undefined)
const find = (t: Truth, i: number) => store.change('truths', t.id, { clues: t.clues.map((c, n) => (n === i ? { ...c, found: !c.found } : c)) })
const closer = (t: Truth, id: number) => store.change('truths', t.id, { near: { ...t.near, [id]: ((t.near[id] ?? 0) + 1) % 4 } })

const open = ref(false)
const editing = ref<Truth | null>(null)
const blank = () => ({ title: '', truth: '', cover: '', needed: 3, clues: [] as Truth['clues'], knows: [] as Truth['knows'], entity_ids: [] as number[] })
const form = ref(blank())
function edit(t: Truth | null) {
  editing.value = t
  form.value = t ? JSON.parse(JSON.stringify({ title: t.title, truth: t.truth, cover: t.cover, needed: t.needed, clues: t.clues, knows: t.knows, entity_ids: t.entity_ids })) : blank()
  open.value = true
}
async function save() {
  open.value = false
  const f = form.value
  // Someone picked from the list goes by their page's name from now on
  const data = { ...f, clues: f.clues.filter(c => c.text || c.beat_id), knows: f.knows.map(k => ({ ...k, name: k.entity_id ? who(k.entity_id)?.name ?? k.name : k.name })) }
  if (editing.value) await store.change('truths', editing.value.id, data)
  else await store.add('truths', data)
}
async function remove() {
  open.value = false
  if (editing.value) await store.remove('truths', editing.value.id)
}
</script>

<style scoped>
.truths {
  columns: 380px;
  column-gap: 14px;
}
.truth {
  break-inside: avoid;
  margin-bottom: 14px;
  padding: 10px 14px 12px;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-top: 4px solid #9575cd;
  background: rgb(var(--v-theme-surface));
}
.truth--ripe {
  border-color: #d19a2a;
  box-shadow: 0 0 14px color-mix(in srgb, #d19a2a 35%, transparent);
}
.truth--idea {
  border-style: dashed;
}
.truth--told {
  opacity: 0.6;
}
.truth--here {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.truth__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.truth__title {
  flex: 1;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.25;
}
.truth__pips {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 6px 0;
  font-size: 13px;
  font-weight: 700;
}
.truth__pips i {
  width: 22px;
  height: 7px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.16);
}
.truth__pips i.on {
  background: #d19a2a;
}
.truth__text {
  margin: 6px 0;
  font-size: 15px;
  line-height: 1.5;
}
.truth__cover {
  display: flex;
  gap: 8px;
  margin: 6px 0;
  font-size: 14px;
  opacity: 0.75;
}
.truth__cover > .v-icon {
  margin-top: 3px;
}
.truth__knows {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 8px 0;
  font-size: 14px;
}
.truth__clue {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 4px 6px;
  font-size: 14px;
  line-height: 1.35;
  text-align: left;
  border-radius: 6px;
  cursor: pointer;
}
.truth__clue:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.truth__clue--found > span {
  opacity: 0.65;
}
.truth__clue small {
  display: block;
  opacity: 0.7;
}
.truth__near {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
}
.near {
  border-radius: 50%;
  cursor: pointer;
}
.form__head {
  margin-bottom: 6px;
  font-weight: 700;
}
.form__row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 8px;
  margin-bottom: 8px;
}
.empty {
  width: 100%;
  padding: 40px;
  text-align: center;
  opacity: 0.6;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 10px;
  cursor: pointer;
}
</style>
