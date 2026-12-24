<template>
  <div class="rule" :style="{ '--kind': tone(ruleLook(rule).color) }">
    <div class="rule__name"><v-icon size="24">{{ ruleLook(rule).icon }}</v-icon>{{ detail?.name ?? rule.name }}</div>

    <!-- A slot level: the spells they can put in it -->
    <template v-if="rule.level !== undefined">
      <div v-if="!spells.length" class="rule__quiet">{{ $t('ruleInfo.noSpells') }}</div>
      <div v-for="s in spells" :key="s.name" class="rule__spell">
        <SharedRuleName :rule="{ name: s.name, kind: 'spell', owner: rule.owner }" class="font-weight-bold" />
        <span v-if="s.text">{{ s.text }}</span>
      </div>
    </template>

    <template v-else>
      <div v-if="facts.length" class="rule__facts">
        <SharedFact v-for="f in facts" :key="f.key" :icon="f.icon" :color="f.strong ? ruleLook(rule).color : undefined">{{ f.text }}</SharedFact>
      </div>

      <!-- The DM's own words come first -->
      <section v-if="editing || detail?.note" class="rule__part rule__part--mine">
        <div class="rule__head"><v-icon size="16">mdi-pencil</v-icon>{{ $t('ruleInfo.mine') }}</div>
        <template v-if="editing">
          <SharedTextArea v-model="draft" variant="outlined" density="compact" auto-grow rows="4" hide-details autofocus />
          <div class="d-flex flex-wrap ga-2 mt-2">
            <v-btn size="small" color="primary" variant="flat" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
            <v-btn size="small" variant="text" @click="editing = false">{{ $t('common.cancel') }}</v-btn>
          </div>
        </template>
        <SharedFormattedText v-else :text="detail!.note" :about="detail!.name" rules />
      </section>

      <section v-if="condition" class="rule__part">
        <SharedRuleEffects :text="condition.rule" />
      </section>

      <section v-for="s in sheets" :key="`${s.id}-${s.name}`" class="rule__part">
        <div class="rule__head"><SharedEntityLink :id="s.id" type="Player" :name="s.champion" /></div>
        <SharedFormattedText :text="s.text" :about="detail!.name" rules />
      </section>

      <section v-for="(r, i) in official" :key="i" class="rule__official">
        <div class="rule__head">
          <v-icon size="16">mdi-book-open-page-variant</v-icon>{{ official.length > 1 ? [r.name, r.from].filter(Boolean).join(' · ') : $t('ruleInfo.official') }}
          <span v-if="r.old" class="rule__old">{{ $t('ruleInfo.old') }}</span>
        </div>
        <SharedFormattedText :text="airy(r.text)" :about="r.name" rules />
        <div v-if="r.comps" class="rule__quiet">{{ $t('ruleInfo.components') }}: {{ r.comps }}</div>
        <div v-if="r.classes?.length" class="rule__quiet">{{ r.classes.join(', ') }}</div>
      </section>

      <div v-if="loaded && !detail?.note && !condition && !sheets.length && !official.length && !editing" class="rule__quiet">{{ $t('ruleInfo.nothing') }}</div>
      <v-btn v-if="loaded && !editing" size="small" variant="tonal" :prepend-icon="detail?.note ? 'mdi-pencil' : 'mdi-plus'" class="mt-2" @click="edit">{{ $t(detail?.note ? 'ruleInfo.edit' : 'ruleInfo.add') }}</v-btn>
      <div v-if="official.length" class="rule__source">{{ $t('ruleInfo.source') }}</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { RuleRef } from '~~/types/abilities'
import { ruleLook } from '~/utils/rules'

/** All of it: the DM's own text, what stands on each sheet, and the official wording */
const props = defineProps<{ rule: RuleRef }>()
const rules = useRulesStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const { loaded, detail, condition, spells, official, facts } = useRule(() => props.rule)
const sheets = computed(() => detail.value?.sheets.filter(s => s.text) ?? [])

/** Every line of the rules is a paragraph of its own */
const airy = (text: string) => text.replace(/\n\s*(?!\s*[-•|\n])/g, '\n\n')

const editing = ref(false)
const saving = ref(false)
const draft = ref('')
function edit() {
  draft.value = detail.value?.note ?? ''
  editing.value = true
}
async function save() {
  saving.value = true
  try {
    await rules.saveNote(props.rule, draft.value)
    editing.value = false
  }
  catch {
    snackbar.error(t('party.saveFailed'))
  }
  saving.value = false
}
</script>

<style scoped>
.rule__name {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 21px;
  font-weight: 700;
}
.rule__name .v-icon {
  color: var(--kind);
}
.rule__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.rule__part {
  margin-bottom: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--kind) 10%, transparent);
}
.rule__part--mine {
  --kind: rgb(var(--v-theme-primary));
}
.rule__official {
  margin: 14px 0;
}
.rule__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 13.5px;
  font-weight: 700;
}
.rule__head .v-icon {
  color: var(--kind);
}
.rule__old {
  font-weight: 400;
  opacity: 0.65;
}
.rule__spell {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  padding: 6px 0;
}
.rule__quiet,
.rule__source {
  font-size: 13px;
  opacity: 0.7;
}
.rule__source {
  margin-top: 14px;
  font-size: 12px;
}
.rule :deep(.formatted-text > :last-child > :last-child) {
  margin-bottom: 0;
}
</style>
