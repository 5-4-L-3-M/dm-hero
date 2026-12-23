<template>
  <CustomizePart v-if="cards.loaded" :title="$t('customize.groups.cards')" :changed="changed" @reset="save(DEFAULT_CARD_SLOTS)">
    <div class="d-flex flex-wrap ga-2">
      <span v-for="s in cards.slots" :key="s.key" class="line" :style="{ '--look': tone(s.color) }">{{ s.label }}</span>
      <v-btn size="small" variant="tonal" prepend-icon="mdi-pencil" @click="editing = true">{{ $t('common.edit') }}</v-btn>
    </div>
    <SharedCardSlotsDialog v-model="editing" />
  </CustomizePart>
</template>

<script setup lang="ts">
import { DEFAULT_CARD_SLOTS, type CardSlot } from '~~/types/cards'

/** The lines on every person's card (Look, Talk, Wants ...), for the open campaign */
const cards = useCardsStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const tone = useThemeTone()
const editing = ref(false)
watch(() => campaign.activeCampaignIdNumber, id => cards.load(id), { immediate: true })
const short = (list: CardSlot[]) => list.map(s => `${s.key}|${s.label}|${s.color}`).join()
const changed = computed(() => short(cards.slots) !== short(DEFAULT_CARD_SLOTS))
async function save(slots: CardSlot[]) {
  await cards.saveSlots(slots).catch(() => snackbar.error(t('customize.saveFailed')))
}
</script>

<style scoped>
.line {
  display: inline-flex;
  align-items: center;
  height: 32px;
  padding: 0 12px;
  font-size: 13.5px;
  font-weight: 700;
  border-radius: 16px;
  background: color-mix(in srgb, var(--look) 24%, transparent);
}
</style>
