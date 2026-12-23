<template>
  <!-- One box: type -6, +4, 36 or full, press Enter -->
  <div v-if="pc?.max_hp" class="hp-edit">
    <v-text-field
      v-model="text"
      :placeholder="$t('party.hpPlaceholder')"
      :aria-label="$t('party.hpLabel', { name: pc.name })"
      :error="bad"
      density="compact"
      variant="outlined"
      hide-details
      :autofocus="autofocus"
      class="hp-edit__box"
      @keydown.enter.prevent.stop="apply"
      @update:model-value="bad = false"
    />
    <v-btn size="small" variant="tonal" color="error" class="hp-edit__btn" @click="quick(-1)">
      <v-icon>mdi-minus</v-icon>
      <v-tooltip activator="parent" location="top">{{ $t('party.minus') }}</v-tooltip>
    </v-btn>
    <v-btn size="small" variant="tonal" color="success" class="hp-edit__btn" @click="quick(1)">
      <v-icon>mdi-plus</v-icon>
      <v-tooltip activator="parent" location="top">{{ $t('party.plus') }}</v-tooltip>
    </v-btn>
    <v-btn size="small" variant="tonal" color="info" class="hp-edit__btn" @click="setTemp">
      <v-icon>mdi-shield-plus</v-icon>
      <v-tooltip activator="parent" location="top">{{ $t('party.temp') }}</v-tooltip>
    </v-btn>
    <v-btn size="small" variant="text" @click="party.typeHp(id, { kind: 'full' })">{{ $t('party.full') }}</v-btn>
  </div>
  <div v-else class="text-body-small text-medium-emphasis">{{ $t('dashboardBoards.cards.party.noMaxHp') }}</div>
</template>

<script setup lang="ts">
import { parseHpInput } from '~~/types/party-status'

/** The one way to change a champion's HP, wherever it shows. */
const props = defineProps<{ id: number, autofocus?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const party = usePartyStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const pc = computed(() => party.byId(props.id))
const text = ref('')
const bad = ref(false)

async function finish(ok: boolean) {
  if (ok) {
    text.value = ''
    emit('done')
  }
  else snackbar.error(t('party.saveFailed'))
}
async function apply() {
  const input = parseHpInput(text.value)
  if (!input) {
    bad.value = true
    return
  }
  await finish(await party.typeHp(props.id, input))
}
/** The buttons use the number in the box, or 1 when it's empty */
const typed = () => Math.abs(Number(text.value.replace(/[^\d]/g, ''))) || 0
async function quick(sign: 1 | -1) {
  await finish(await party.typeHp(props.id, { kind: 'change', by: sign * (typed() || 1) }))
}
async function setTemp() {
  await finish(await party.change(props.id, { temp_hp: typed() }))
}
</script>

<style scoped>
.hp-edit {
  display: flex;
  align-items: center;
  gap: 6px;
}
.hp-edit__box {
  min-width: 110px;
  flex: 1 1 110px;
}
.hp-edit__btn {
  min-width: 36px;
  padding: 0 6px;
}
</style>
