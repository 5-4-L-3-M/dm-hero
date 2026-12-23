<template>
  <CustomizePart :title="$t(`customize.groups.${group}`)" :changed="changed" @reset="reset">
    <!-- Everything in the group: drag to reorder, click to change -->
    <draggable v-model="list" item-key="key" tag="div" class="looks" :animation="160" :disabled="group === 'kinds'" @end="save">
      <template #item="{ element: l }">
        <button
          type="button"
          class="bare look"
          :class="{ 'look--off': l.hidden, 'look--open': open === l.key, 'look--sky': skies }"
          :style="{ '--look': tone(l.color) }"
          :aria-expanded="open === l.key"
          @click="open = open === l.key ? null : l.key"
        >
          <SharedSky v-if="skies" :sky="l.sky" :color="l.color" :width="72" />
          <v-icon v-else size="18">{{ l.icon }}</v-icon>
          <span>{{ nameOf(group, l) }}</span>
          <v-icon v-if="l.hidden" size="14">mdi-eye-off</v-icon>
        </button>
      </template>
      <template v-if="group !== 'kinds'" #footer>
        <button type="button" class="bare look look--add" :class="{ 'look--sky': skies }" @click="add()"><v-icon size="18">mdi-plus</v-icon><span>{{ $t('customize.add') }}</span></button>
        <button v-for="i in ideas" :key="i.key" type="button" class="bare look look--add" :class="{ 'look--sky': skies }" @click="add(i)">
          <SharedSky v-if="skies" :sky="i.sky" :color="i.color" :width="72" />
          <span>+ {{ i.name }}</span>
        </button>
      </template>
    </draggable>

    <div v-if="extra?.length" class="d-flex flex-wrap align-center ga-2 mt-3 text-body-small">
      {{ $t('customize.inUse') }}
      <button v-for="k in extra" :key="k" type="button" class="bare look look--add" @click="add({ key: k, name: k, icon: NEW_LOOK[group].icon, color: NEW_LOOK[group].color })">+ {{ k }}</button>
    </div>

    <v-expand-transition>
      <div v-if="edited" :key="edited.key" class="edit" :style="{ '--look': tone(edited.color) }">
        <div class="d-flex flex-wrap align-center ga-2">
          <v-text-field ref="nameField" :model-value="nameOf(group, edited)" :label="$t('customize.name')" density="compact" variant="outlined" hide-details maxlength="32" class="edit__name" @update:model-value="rename" @blur="save" @keydown.enter="save" />
          <v-btn v-if="group !== 'kinds'" size="small" variant="tonal" :prepend-icon="edited.hidden ? 'mdi-eye' : 'mdi-eye-off'" @click="change({ hidden: !edited.hidden })">{{ edited.hidden ? $t('customize.show') : $t('customize.hide') }}</v-btn>
          <v-btn v-if="edited.own" size="small" variant="tonal" color="error" prepend-icon="mdi-delete" @click="remove">{{ $t('customize.remove') }}</v-btn>
          <v-spacer />
          <v-btn size="small" variant="text" prepend-icon="mdi-check" @click="open = null">{{ $t('customize.done') }}</v-btn>
        </div>
        <v-textarea v-if="group === 'conditions'" :model-value="edited.rule" :label="$t('customize.rule')" density="compact" variant="outlined" hide-details rows="2" auto-grow maxlength="400" @update:model-value="edited.rule = $event" @blur="save" />
        <div class="d-flex flex-wrap align-center ga-2" role="group" :aria-label="$t('customize.color')">
          <button v-for="c in COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': edited.color === c }" :style="{ background: tone(c) }" :aria-label="c" :aria-pressed="edited.color === c" @click="change({ color: c })" />
          <label class="dot dot--any"><v-icon size="16">mdi-eyedropper</v-icon><input type="color" :value="edited.color" :aria-label="$t('customize.color')" @change="change({ color: ($event.target as HTMLInputElement).value })" /></label>
        </div>
        <div v-if="group !== 'kinds'" class="pics" role="group" :aria-label="$t('customize.picture')">
          <template v-if="skies">
            <button v-for="s in SKIES" :key="s" type="button" class="bare pics__sky" :class="{ 'pics__sky--on': edited.sky === s }" :aria-label="s" :aria-pressed="edited.sky === s" @click="change({ sky: s })"><SharedSky :sky="s" :color="edited.color" :width="56" /></button>
          </template>
          <template v-else>
            <button v-for="i in icons" :key="i" type="button" class="bare pics__icon" :class="{ 'pics__icon--on': edited.icon === i }" :aria-label="i.replace('mdi-', '')" :aria-pressed="edited.icon === i" @click="change({ icon: i })"><v-icon size="20">{{ i }}</v-icon></button>
          </template>
        </div>
      </div>
    </v-expand-transition>
  </CustomizePart>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { DEFAULT_LOOKS, IDEAS, LOOKS, NEW_LOOK, newKey, type Look, type LookGroup } from '~~/types/looks'
import { ICON_CHOICES } from '~~/types/icon-choices'
import { SKIES } from '~~/types/skies'

/** One group of the Customize page: its pictures in a row, the picked one opens for changes right below */
const props = defineProps<{ group: LookGroup, /** Names in use that aren't on the list */ extra?: string[] }>()
const { t } = useI18n()
const tone = useThemeTone()
const snackbar = useSnackbarStore()
const { custom, nameOf, saveLooks, save: saveAll } = useCustomize()

const COLORS = ['#d9534f', '#e5704b', '#d19a2a', '#f0c93a', '#9ab53a', '#3fa777', '#2fa8b5', '#4f8fe0', '#4a62a8', '#9575cd', '#c05f8e', '#a08b76', '#8a94a0']
const skies = computed(() => props.group === 'weather' || props.group === 'times')
const changed = computed(() => !!custom.value[props.group])
const copy = () => LOOKS[props.group].map(l => ({ ...l }))
const list = ref<Look[]>(copy())
const open = ref<string | null>(null)
const edited = computed(() => list.value.find(l => l.key === open.value) ?? null)
const icons = computed(() => (edited.value && !ICON_CHOICES.includes(edited.value.icon) ? [edited.value.icon, ...ICON_CHOICES] : ICON_CHOICES))
const ideas = computed(() => (IDEAS[props.group] ?? []).filter(i => !list.value.some(l => l.key === i.key)).map(i => ({ ...i, name: t(`customize.ideas.${i.key}`) })))

async function save() {
  try {
    await saveLooks(props.group, list.value)
  }
  catch {
    snackbar.error(t('customize.saveFailed'))
  }
}
function change(patch: Partial<Look>) {
  if (edited.value) Object.assign(edited.value, patch)
  save()
}
/** Typing the app's own word again takes the DM's name off; empty waits for a letter */
function rename(name: string) {
  const l = edited.value
  if (!l) return
  if (l.own) l.name = name || l.name
  else l.name = name.trim() && name !== nameOf(props.group, { key: l.key }) ? name : undefined
}
const nameField = ref<{ select: () => void } | null>(null)
async function add(idea?: Look) {
  const name = idea?.name ?? t('customize.newName')
  const key = idea?.key ?? newKey(props.group, name)
  list.value.push({ ...NEW_LOOK[props.group], ...idea, key, name, own: true })
  open.value = key
  await save()
  if (!idea) nextTick(() => nameField.value?.select())
}
function remove() {
  list.value = list.value.filter(l => l.key !== open.value)
  open.value = null
  save()
}
async function reset() {
  open.value = null
  try {
    await saveAll({ [props.group]: null })
    list.value = DEFAULT_LOOKS[props.group].map(l => ({ ...l }))
  }
  catch {
    snackbar.error(t('customize.saveFailed'))
  }
}
</script>

<style scoped>
.looks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.look {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 12px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--look) 45%, transparent);
  border-radius: 16px;
  background: color-mix(in srgb, var(--look) 16%, transparent);
}
.look > .v-icon:first-child {
  color: var(--look);
}
.look--sky {
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 104px;
  min-height: 84px;
  padding: 8px 4px 6px;
  font-size: 12.5px;
  line-height: 1.2;
  text-align: center;
  border-radius: 10px;
}
.look:hover,
.look:focus-visible,
.look--open {
  --lit: 1;
  outline: none;
  background: color-mix(in srgb, var(--look) 34%, transparent);
  border-color: var(--look);
}
.look--off {
  opacity: 0.5;
}
.look--add {
  --look: rgb(var(--v-theme-on-surface));
  font-weight: 500;
  background: none;
  border-style: dashed;
}
.edit {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  margin-top: 12px;
  border: 1px solid color-mix(in srgb, var(--look) 50%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--look) 8%, transparent);
}
.edit__name {
  flex: 0 1 260px;
}
.dot {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  cursor: pointer;
  border-radius: 50%;
}
.dot--on,
.dot:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface));
  outline-offset: 2px;
}
.dot--any {
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.5);
}
.dot--any input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  opacity: 0;
}
.pics {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pics__sky,
.pics__icon {
  cursor: pointer;
  border-radius: 8px;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.pics__icon {
  width: 34px;
  height: 34px;
}
.pics__sky:hover,
.pics__sky:focus-visible,
.pics__sky--on {
  --lit: 1;
}
.pics__icon:hover,
.pics__icon:focus-visible,
.pics__icon--on {
  color: var(--look);
  background: color-mix(in srgb, var(--look) 22%, transparent);
}
.pics__sky--on,
.pics__icon--on {
  outline: 2px solid var(--look);
  outline-offset: 1px;
}
</style>
