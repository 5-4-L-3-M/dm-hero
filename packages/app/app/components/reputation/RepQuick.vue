<template>
  <v-menu v-model="open" :close-on-content-click="false" location="bottom end">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare quick" :aria-label="$t(up ? 'reputation.better' : 'reputation.worse')">
        <v-icon size="18">{{ up ? 'mdi-plus' : 'mdi-minus' }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ $t(up ? 'reputation.better' : 'reputation.worse') }}</v-tooltip>
      </button>
    </template>
    <v-card width="320" border elevation="8" class="pa-3">
      <v-text-field v-model="reason" :placeholder="$t('reputation.log.reasonShort')" variant="outlined" density="compact" hide-details autofocus class="mb-2" />
      <button v-for="p in presets" :key="p.key" type="button" class="bare pick" :disabled="saving" @click="log(p)">
        <b>{{ $t(`reputation.presets.${p.key}.label`) }}</b>
        <small v-if="$t(`reputation.presets.${p.key}.example`)">{{ $t(`reputation.presets.${p.key}.example`) }}</small>
      </button>
      <v-btn size="small" variant="text" block class="mt-1" @click="open = false; full = true">{{ $t('reputation.log.more') }}</v-btn>
    </v-card>
  </v-menu>
  <RepLogDialog v-if="full" v-model="full" :subjects="[subject]" :subject-id="subject.id" :kind="kind" :player="playerId" :reason="reason" />
</template>

<script setup lang="ts">
import RepLogDialog from './RepLogDialog.vue'
import { NOTORIETY_PRESETS, REP_PRESETS, type RepKind, type RepPreset, type RepSubjectType } from '~~/types/reputation'

/** Better or worse in two clicks: what happened, with the reason if you want one. The world reacts as in the full log. */
const props = withDefaults(defineProps<{ subject: { id: number, name: string, type: RepSubjectType }, playerId?: number, kind?: RepKind, up?: boolean }>(), { playerId: 0, kind: 'rep', up: false })
const rep = useReputationStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const open = ref(false)
const saving = ref(false)
const reason = ref('')
const full = ref(false)
watch(open, (on) => {
  if (on) reason.value = ''
})
const presets = computed<RepPreset[]>(() => {
  if (props.kind === 'notoriety') return props.up ? NOTORIETY_PRESETS : [{ key: 'cooldown', delta: -1 }]
  return REP_PRESETS.filter(p => (p.delta > 0) === props.up)
})
async function log(p: RepPreset) {
  saving.value = true
  try {
    const ripples = props.kind === 'rep' && !props.playerId ? await rep.ripples(props.subject.id, p.delta).catch(() => []) : []
    const r = await rep.log({ subject_id: props.subject.id, delta: p.delta, player_id: props.playerId, kind: props.kind, reason: reason.value.trim() || null, preset: p.key, ripples: ripples.map(x => ({ subject_id: x.subject_id, delta: x.delta })) })
    const also = [...ripples.map(x => x.subject_name), ...r.reactions]
    if (also.length) snackbar.success(t('reputation.log.worldReacted', { list: also.join(' · ') }))
    open.value = false
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.quick {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.quick:hover,
.quick:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.18);
}
.pick {
  display: grid;
  width: 100%;
  padding: 7px 10px;
  border-radius: 8px;
  text-align: left;
  line-height: 1.3;
}
.pick:hover,
.pick:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.pick b {
  font-size: 0.875rem;
}
.pick small {
  font-size: 0.75rem;
  opacity: 0.65;
}
</style>
