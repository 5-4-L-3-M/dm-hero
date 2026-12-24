<template>
  <SharedPreviewSection v-if="groups.length" id="abilities" :title="$t('ruleInfo.title')" icon="mdi-star-four-points">
    <div v-for="g in groups" :key="g.key" class="abil">
      <div class="abil__head">{{ heading(g) }}</div>
      <div class="abil__list">
        <SharedRuleName v-for="a in g.list" :key="a.name" :rule="{ name: a.name, owner: id, kind: a.kind === 'spell' ? 'spell' : undefined }" class="abil__pill">{{ a.name }}</SharedRuleName>
      </div>
    </div>
  </SharedPreviewSection>
</template>

<script setup lang="ts">
import { groupAbilities } from '~/utils/rules'

/** What a champion can do, read from their sheet: names only, the text is a hover or a click away */
const props = defineProps<{ id: number }>()
const rules = useRulesStore()
const campaign = useCampaignStore()
const { t } = useI18n()
// Opening a champion reads the sheet again, so an edit shows up
onMounted(() => rules.load(campaign.activeCampaignIdNumber))
const groups = computed(() => groupAbilities(rules.abilitiesOf(props.id)))
const heading = (g: (typeof groups.value)[number]) => {
  if (g.kind === 'feature') return g.key
  return g.level === null ? t('ruleInfo.otherSpells') : g.level ? t('ruleInfo.spells', { n: g.level }) : t('ruleInfo.cantrips')
}
</script>

<style scoped>
.abil {
  margin-bottom: 10px;
}
.abil__head {
  margin-bottom: 4px;
  font-size: 13px;
  font-weight: 700;
  opacity: 0.75;
}
.abil__list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.abil__pill {
  padding: 3px 11px;
  font-size: 13.5px;
  text-decoration: none;
  border-radius: 14px;
  background: color-mix(in srgb, var(--kind) 18%, transparent);
}
.abil__pill:hover,
.abil__pill:focus-visible {
  color: inherit;
  background: color-mix(in srgb, var(--kind) 34%, transparent);
}
</style>
