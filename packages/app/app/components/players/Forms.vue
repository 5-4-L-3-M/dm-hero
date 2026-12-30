<template>
  <!-- What shape are they in? One click turns them, one click turns them back -->
  <div v-if="pc" class="forms">
    <button type="button" class="bare form" :class="{ 'form--on': !active }" :aria-pressed="!active" @click="turn(null)">
      <v-avatar size="30" color="surface-variant"><v-img v-if="pc.image_url" :src="`/uploads/${pc.image_url}`" cover position="top" /><v-icon v-else size="18">mdi-account</v-icon></v-avatar>{{ $t('forms.self') }}
    </button>
    <span v-for="f in pc.forms" :key="f.id" class="form form--pair" :class="{ 'form--on': f.on }">
      <button type="button" class="bare form__name" :aria-pressed="f.on" @click="turn(f.on ? null : f.id)">
        <v-avatar size="30" color="surface-variant"><v-img v-if="f.image_url" :src="`/uploads/${f.image_url}`" cover position="top" /><v-icon v-else size="18">mdi-paw</v-icon></v-avatar>{{ f.name || $t('companions.unnamed') }}
        <v-tooltip activator="parent" location="top">{{ [f.ac === null ? '' : `${$t('players.character.acShort')} ${f.ac}`, f.own_bar ? $t('forms.barOf', { hp: f.hp_max }) : $t('forms.ownHp')].filter(Boolean).join(', ') }}</v-tooltip>
      </button>
      <v-menu v-model="editing[f.id]" :close-on-content-click="false" location="bottom">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare form__edit" :aria-label="$t('forms.edit', { name: f.name })"><v-icon size="15">mdi-pencil</v-icon></button>
        </template>
        <v-card width="330" border elevation="8"><div class="form-edit">
          <div class="form-row">
            <v-text-field :model-value="f.name" :label="$t('forms.name')" density="compact" variant="outlined" hide-details maxlength="80" @change="save(f, { name: value($event) || null })" />
            <v-text-field :model-value="f.ac" type="number" min="0" :label="$t('players.character.acShort')" density="compact" variant="outlined" hide-details class="form-row__num" @change="save(f, { ac: value($event) })" />
          </div>
          <div class="form__label">{{ $t('forms.health') }}</div>
          <button v-for="h in HEALTH" :key="h.key" type="button" class="bare way" :class="{ 'way--on': wayOf(f) === h.key }" :aria-pressed="wayOf(f) === h.key" @click="save(f, h.set)">
            <v-icon size="20">{{ h.icon }}</v-icon><span>{{ $t(`forms.ways.${h.key}`) }}</span>
          </button>
          <div class="form-row">
            <v-text-field v-if="wayOf(f) !== 'own'" :model-value="f.hp_max" type="number" min="1" :label="$t('forms.maxHp')" density="compact" variant="outlined" hide-details @change="save(f, { hp_max: value($event) })" />
            <v-text-field :model-value="f.temp_hp || ''" type="number" min="0" :label="$t('forms.temp')" density="compact" variant="outlined" hide-details @change="save(f, { temp_hp: value($event) || 0 })" />
          </div>
          <div class="d-flex">
            <v-btn size="small" variant="text" prepend-icon="mdi-image-edit-outline" :loading="uploading" @click="pickFor(f.id)">{{ $t('forms.picture') }}</v-btn>
            <v-spacer />
            <v-btn icon="mdi-delete-outline" size="small" variant="text" color="error" :title="$t('forms.remove')" :aria-label="$t('forms.remove')" @click="remove(f)" />
          </div>
        </div></v-card>
      </v-menu>
    </span>

    <v-menu v-model="adding" :close-on-content-click="false" location="bottom">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare form form--add"><v-icon size="18">mdi-plus</v-icon>{{ $t('forms.add') }}</button>
      </template>
      <v-card width="320" border elevation="8" class="pa-3">
        <v-text-field v-model="search" :placeholder="$t('forms.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable autofocus @keydown.enter.prevent="found[0] && add(found[0])" />
        <div class="found">
          <button v-for="m in found" :key="m.id" type="button" class="bare found__one" @click="add(m)">
            <v-icon size="18">mdi-paw</v-icon><span>{{ m.name }}</span><small v-if="m.cr">CR {{ m.cr }}</small>
          </button>
          <span v-if="!found.length" class="pa-2">{{ $t('forms.none') }}</span>
        </div>
      </v-card>
    </v-menu>
    <input ref="files" type="file" accept="image/*" hidden @change="picked" />
  </div>
</template>

<script setup lang="ts">
import type { MonsterSummary } from '~~/types/monster'
import type { PlayerForm } from '~~/types/player-form'
import { byName, finds } from '~~/types/sorting'

/** Wild Shapes, a werewolf's other side. The stats come from the creature library. */
const props = defineProps<{ id: number }>()
const party = usePartyStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const upload = useUploadPicture()
const { t } = useI18n()
const pc = computed(() => party.byId(props.id))
const active = computed(() => pc.value?.forms.find(f => f.on))

// The three ways a form's health can work
const HEALTH = [
  { key: 'own', icon: 'mdi-heart', set: { own_bar: false } },
  { key: 'back', icon: 'mdi-heart-plus', set: { own_bar: true, falls_back: true } },
  { key: 'down', icon: 'mdi-skull', set: { own_bar: true, falls_back: false } },
] as const
const wayOf = (f: PlayerForm) => (!f.own_bar ? 'own' : f.falls_back ? 'back' : 'down')

const editing = ref<Record<number, boolean>>({})
const value = (e: Event) => (e.target as HTMLInputElement).value.trim()
async function send(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: Record<string, unknown>) {
  const ok = await party.changeForm(path, method, body)
  if (!ok) snackbar.error(t('party.saveFailed'))
  return ok
}
const save = (f: PlayerForm, change: Record<string, unknown>) => send(`/${f.id}`, 'PATCH', change)
const turn = (form: number | null) => (form ?? null) === (active.value?.id ?? null) ? undefined : send('/turn', 'POST', { player_id: props.id, form_id: form })
async function remove(f: PlayerForm) {
  editing.value[f.id] = false
  await send(`/${f.id}`, 'DELETE')
}

const adding = ref(false)
const search = ref<string | null>('')
const creatures = ref<MonsterSummary[]>([])
watch(adding, async (on) => {
  if (on && !creatures.value.length) creatures.value = await $fetch<MonsterSummary[]>('/api/monsters' as string, { query: { campaignId: campaign.activeCampaignIdNumber } }).catch(() => [])
})
const found = computed(() => creatures.value
  .filter(m => !search.value || finds(m.name, search.value))
  // Without a search: animals first, that's what people turn into
  .sort((a, b) => (search.value ? 0 : Number(b.kind === 'beast') - Number(a.kind === 'beast')) || byName(a.name, b.name)).slice(0, 60))
async function add(m: MonsterSummary) {
  if (await send('', 'POST', { player_id: props.id, monster_id: m.id })) {
    adding.value = false
    search.value = ''
  }
}

const files = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
let target = 0
function pickFor(id: number) {
  target = id
  files.value?.click()
}
async function picked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  const image = await upload(file)
  uploading.value = false
  if (image) await send(`/${target}`, 'PATCH', { image })
}
</script>

<style scoped>
.forms {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.form {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  height: 38px;
  padding: 0 13px 0 4px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 19px;
}
.form--pair {
  padding: 0 4px 0 0;
}
.form__name {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  height: 38px;
  padding-left: 4px;
  cursor: pointer;
}
.form__edit {
  width: 28px;
  height: 30px;
  cursor: pointer;
  border-radius: 15px;
  opacity: 0.65;
}
.form__edit:hover,
.form__edit:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.14);
  opacity: 1;
}
.form:hover {
  background: rgba(var(--v-theme-on-surface), 0.15);
}
.form--on,
.form--on:hover {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.form--add {
  padding-left: 11px;
  font-weight: 500;
  background: none;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.32);
}
.form-edit {
  display: grid;
  gap: 10px;
  padding: 14px 12px 8px;
}
.form__label {
  font-size: 13.5px;
  font-weight: 700;
}
.form-row {
  display: flex;
  gap: 8px;
}
.form-row__num {
  flex: 0 0 84px;
}
.way {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 10px;
  font-size: 14px;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: 10px;
}
.way:hover {
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.way--on {
  background: rgba(var(--v-theme-primary), 0.24);
  box-shadow: inset 0 0 0 1.5px rgb(var(--v-theme-primary));
}
.found {
  display: grid;
  max-height: 260px;
  margin-top: 8px;
  overflow-y: auto;
}
.found__one {
  display: flex;
  gap: 9px;
  align-items: center;
  min-height: 34px;
  padding: 3px 8px;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  border-radius: 8px;
}
.found__one:hover {
  background: rgba(var(--v-theme-primary), 0.16);
}
.found__one small {
  margin-left: auto;
}
</style>
