<template>
  <div>
    <!-- Classes as pills: click one to change it -->
    <div class="d-flex flex-wrap align-center ga-2">
      <button v-for="(c, i) in model.classes" :key="i" type="button" class="bare class" :class="{ 'class--on': open === i }" :style="{ '--tone': tone('#6fbf73') }" @click="open = open === i ? null : i">
        <v-icon size="18">mdi-shield-sword-outline</v-icon>{{ classText(c) || $t('players.character.class') }}
      </button>
      <button type="button" class="bare class class--add" @click="addClass"><v-icon size="17">mdi-plus</v-icon>{{ $t('players.character.class') }}</button>
      <v-spacer />
      <slot name="side" />
    </div>
    <div v-if="open !== null && model.classes[open]" class="class-edit">
      <v-combobox v-model="model.classes[open]!.name" :items="classOptions" :label="$t('players.character.class')" variant="outlined" density="comfortable" hide-details />
      <v-text-field v-model.number="model.classes[open]!.level" :label="$t('players.character.level')" type="number" min="0" variant="outlined" density="comfortable" hide-details />
      <v-text-field v-model="model.classes[open]!.subclass" :label="$t('players.character.subclass')" variant="outlined" density="comfortable" hide-details />
      <v-btn icon="mdi-delete-outline" variant="text" size="small" :aria-label="$t('common.delete')" @click="removeClass" />
    </div>

    <div class="numbers">
      <EditNum v-model="numbers.ac" number :label="$t('players.character.acShort')" color="#4f8fe0" />
      <EditNum v-model="numbers.hp" number :label="$t('edit.maxHp')" color="#e0605e" />
      <EditNum v-model="model.speed" :label="$t('players.character.speedShort')" color="#4fb286" placeholder="30 ft" />
      <EditNum v-model="model.initiative" :label="$t('edit.initiative')" color="#d6b13f" placeholder="+2" />
      <EditNum v-model="model.proficiency" :label="$t('edit.proficiency')" color="#9b7fd4" placeholder="+2" />
      <EditNum v-model="numbers.passive_perception" number :label="$t('edit.passive')" color="#45aebd" />
    </div>

    <EditSection icon="mdi-account-heart-outline" color="#d99a5b" :title="$t('edit.who')">
      <v-combobox v-model="model.race" :items="raceOptions" :label="$t('players.character.race')" variant="outlined" density="comfortable" hide-details />
      <v-text-field v-model="model.background" :label="$t('players.character.background')" variant="outlined" density="comfortable" hide-details />
      <v-text-field v-model="model.homeland" :label="$t('players.character.homeland')" variant="outlined" density="comfortable" hide-details />
      <div class="edit-wide d-flex flex-wrap ga-2">
        <EditPill v-model="model.patron" icon="mdi-star-four-points-outline" color="#d6b13f" :label="$t('players.character.patron')" />
        <EditPill v-model="model.phobia" icon="mdi-alert-octagon-outline" color="#e0605e" :label="$t('players.character.phobia')" />
        <EditPill v-model="model.alignment" icon="mdi-scale-balance" color="#7f9bd1" :label="$t('players.character.alignment')" :options="[...ALIGNMENTS]" />
      </div>
      <slot />
    </EditSection>
  </div>
</template>

<script setup lang="ts">
import { ALIGNMENTS, type PlayerCharacterInfo } from '~~/types/player'

/** A champion's classes, numbers and who they are. Body and birthday sit further down, in the dialog. */
const model = defineModel<PlayerCharacterInfo>({ required: true })

const { locale } = useI18n()
const tone = useThemeTone()

const open = ref<number | null>(null)
const classText = (c: PlayerCharacterInfo['classes'][number]) => [[c.name, c.level].filter(Boolean).join(' '), c.subclass].filter(Boolean).join(' · ')
function addClass() {
  model.value.classes.push({ name: '', level: null, subclass: '' })
  open.value = model.value.classes.length - 1
}
function removeClass() {
  model.value.classes.splice(open.value!, 1)
  open.value = null
}

// Number fields: an emptied box comes back as "" — store that as null
function numberField(key: 'ac' | 'hp' | 'passive_perception') {
  return computed<number | string | null>({
    get: () => model.value[key],
    set: (v) => {
      const n = Number(v)
      model.value[key] = v === '' || v === null || !Number.isFinite(n) ? null : n
    },
  })
}
const numbers = reactive({
  ac: numberField('ac'),
  hp: numberField('hp'),
  passive_perception: numberField('passive_perception'),
})

// Suggestions from Reference Data; anything can still be typed (homebrew)
interface RefRow { name: string, name_de?: string | null, name_en?: string | null }
const races = ref<RefRow[]>([])
const classes = ref<RefRow[]>([])
const label = (r: RefRow) => (locale.value === 'de' ? r.name_de : r.name_en) || r.name_en || r.name
const raceOptions = computed(() => races.value.map(label))
const classOptions = computed(() => classes.value.map(label))

onMounted(async () => {
  const [r, c] = await Promise.all([
    $fetch<RefRow[]>('/api/races').catch(() => []),
    $fetch<RefRow[]>('/api/classes').catch(() => []),
  ])
  races.value = r
  classes.value = c
})
</script>

<style scoped>
.class {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 0 14px 0 11px;
  font-size: 14.5px;
  font-weight: 700;
  color: color-mix(in srgb, var(--tone) 78%, rgb(var(--v-theme-on-surface)));
  cursor: pointer;
  background: color-mix(in srgb, var(--tone) 22%, transparent);
  border: 1px solid transparent;
  border-radius: 99px;
}
.class--on,
.class:hover {
  border-color: var(--tone);
}
.class--add.class--add {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), 0.72);
  background: none;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.32);
}
.class-edit {
  display: grid;
  grid-template-columns: minmax(0, 2fr) 92px minmax(0, 2fr) auto;
  gap: 8px;
  align-items: center;
  margin-top: 10px;
}
.numbers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 8px;
  margin-top: 14px;
}
</style>
