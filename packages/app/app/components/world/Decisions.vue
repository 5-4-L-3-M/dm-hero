<template>
  <div>
    <div class="dec-list" :class="{ 'dec-list--wide': wide }">
      <article v-for="d in store.waiting" :key="d.id" class="dec" :class="{ 'dec--pic': wide && imageOf(d) }">
        <img v-if="wide && imageOf(d)" :src="`/uploads/${imageOf(d)}`" alt="" loading="lazy" class="dec__pic" />
        <div class="dec__q">
          <span class="flex-grow-1">{{ d.question }}</span>
          <v-btn icon="mdi-pencil" size="x-small" variant="text" :aria-label="$t('common.edit')" @click="edit(d)" />
        </div>
        <SharedEntityLink v-if="d.entity_id && d.entity_type && d.entity_name" :id="d.entity_id" pill :type="d.entity_type" :name="d.entity_name" class="mb-2" />
        <div class="dec__answers">
          <button v-for="o in d.options.length ? d.options : [$t('common.yes'), $t('common.no')]" :key="o" type="button" class="bare dec__a" @click="answer(d, o)">{{ o }}</button>
          <input class="bare dec__own" :placeholder="$t('bigWorld.decisions.own')" maxlength="300" :aria-label="$t('bigWorld.decisions.own')" @keydown.enter="answer(d, ($event.target as HTMLInputElement).value)" />
          <button type="button" class="bare dec__a dec__a--later" @click="store.change('decisions', d.id, { state: 'later' })"><v-icon size="16">mdi-clock-outline</v-icon>{{ $t('bigWorld.decisions.later') }}</button>
        </div>
      </article>
    </div>
    <input v-model="question" class="bare add" :placeholder="$t('bigWorld.decisions.add')" maxlength="500" @keydown.enter="add" />

    <div class="d-flex ga-1 mt-1">
      <v-btn v-for="s in (['later', 'done'] as const)" v-show="listOf(s).length" :key="s" size="small" variant="text" :append-icon="showing === s ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="showing = showing === s ? null : s">
        {{ $t(`bigWorld.decisions.${s}List`, { n: listOf(s).length }) }}
      </v-btn>
    </div>
    <div v-for="d in showing ? listOf(showing) : []" :key="d.id" class="old">
      <span class="flex-grow-1">{{ d.question }} <strong v-if="d.answer">{{ d.answer }}</strong></span>
      <v-btn size="x-small" variant="text" icon="mdi-restore" :title="$t('bigWorld.decisions.reopen')" @click="store.change('decisions', d.id, { state: 'open', answer: null })" />
      <v-btn size="x-small" variant="text" icon="mdi-delete-outline" :title="$t('common.delete')" @click="store.remove('decisions', d.id)" />
    </div>

    <v-dialog v-model="open" max-width="480">
      <v-card :title="$t('bigWorld.decisions.edit')">
        <v-card-text>
          <v-textarea v-model="form.question" :label="$t('bigWorld.decisions.question')" auto-grow rows="2" variant="outlined" hide-details class="mb-3" />
          <v-textarea v-model="form.options" :label="$t('bigWorld.decisions.options')" :hint="$t('bigWorld.decisions.optionsHint')" persistent-hint auto-grow rows="3" variant="outlined" class="mb-3" />
          <v-autocomplete v-model="form.entity_id" :items="story.entities" item-title="name" item-value="id" :label="$t('bigWorld.decisions.about')" clearable variant="outlined" density="comfortable" hide-details />
        </v-card-text>
        <v-card-actions>
          <v-btn color="error" variant="text" @click="remove">{{ $t('common.delete') }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :disabled="!form.question.trim()" @click="save">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { Decision } from '~~/types/bigWorld'

/** Open questions as cards: tap an answer, write one, or leave it for later */
defineProps<{ wide?: boolean }>()
const store = useWorldStore()
const story = useStoryBoardStore()
const campaign = useCampaignStore()
onMounted(() => store.load(campaign.activeCampaignIdNumber))

const imageOf = (d: Decision) => story.entityById(d.entity_id)?.image_url
const listOf = (s: 'later' | 'done') => store.decisions.filter(d => d.state === s)
const showing = ref<'later' | 'done' | null>(null)
const question = ref('')
async function add() {
  const q = question.value.trim()
  question.value = ''
  if (q) await store.add('decisions', { question: q })
}
function answer(d: Decision, text: string) {
  if (text.trim()) store.change('decisions', d.id, { answer: text.trim(), state: 'done' })
}

const open = ref(false)
const editing = ref<Decision | null>(null)
const form = ref({ question: '', options: '', entity_id: null as number | null })
function edit(d: Decision) {
  editing.value = d
  form.value = { question: d.question, options: d.options.join('\n'), entity_id: d.entity_id }
  open.value = true
}
async function save() {
  open.value = false
  if (editing.value) await store.change('decisions', editing.value.id, { question: form.value.question.trim(), options: form.value.options.split('\n').map(o => o.trim()).filter(Boolean), entity_id: form.value.entity_id })
}
async function remove() {
  open.value = false
  if (editing.value) await store.remove('decisions', editing.value.id)
}
</script>

<style scoped>
.dec-list {
  display: grid;
  gap: 8px;
}
.dec-list--wide {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr));
  align-items: start;
}
.dec {
  padding: 12px 14px 14px;
  border-radius: 14px;
  background: color-mix(in srgb, #4f8fe0 9%, transparent);
}
.dec--pic {
  position: relative;
  min-height: 160px;
  padding-left: 156px;
}
.dec__pic {
  position: absolute;
  inset: 0 auto 0 0;
  width: 140px;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
  border-radius: 14px 0 0 14px;
}
.dec__q {
  display: flex;
  align-items: flex-start;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
}
.dec__answers {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.dec__a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 16px;
  font-weight: 600;
  text-align: left;
  border-radius: 17px;
  background: color-mix(in srgb, #4f8fe0 26%, transparent);
  cursor: pointer;
}
.dec__a:hover,
.dec__a:focus-visible {
  background: color-mix(in srgb, #4f8fe0 48%, transparent);
}
.dec__a--later {
  font-weight: 400;
  background: none;
  opacity: 0.75;
}
.dec__own {
  flex: 1;
  min-width: 90px;
  padding: 5px 14px;
  border-radius: 17px;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.25);
}
.add {
  width: 100%;
  margin-top: 8px;
  padding: 6px 10px;
}
.old {
  display: flex;
  align-items: center;
  padding: 2px 0;
  font-size: 13px;
  opacity: 0.8;
}
</style>
