<template>
  <v-menu v-model="open" :close-on-content-click="false" location="bottom start">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare qpick" :class="{ 'qpick--on': mark }" :style="{ '--q': tone(QUEST_ITEM_COLOR) }">
        <v-icon size="17">{{ mark ? 'mdi-exclamation-thick' : 'mdi-script-text-outline' }}</v-icon>{{ mark?.quest_name ?? $t(mark ? 'questItems.one' : 'questItems.make') }}
        <v-tooltip activator="parent" location="top" max-width="260">{{ $t(mark ? 'questItems.change' : 'questItems.hint') }}</v-tooltip>
      </button>
    </template>
    <v-card width="320" border elevation="8">
      <v-text-field v-if="quests.length > 7" v-model="search" :placeholder="$t('questItems.which')" prepend-inner-icon="mdi-magnify" density="compact" variant="solo-filled" flat hide-details autofocus />
      <v-list density="compact" max-height="320" class="overflow-y-auto">
        <v-list-item v-if="mark" prepend-icon="mdi-close" :title="$t('questItems.not')" @click="set(false)" />
        <v-list-item prepend-icon="mdi-help" :title="$t('questItems.noQuest')" :active="!!mark && !mark.quest_id" @click="set(null)" />
        <v-divider />
        <v-list-item v-for="q in shown" :key="q.id" prepend-icon="mdi-script-text" :title="q.name" :active="mark?.quest_id === q.id" @click="set(q.id)" />
      </v-list>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { QUEST_ITEM_COLOR } from '~/utils/entityColors'

/** Makes an item a quest item, and says which quest. A thing on a shelf without an entry gets one. */
const props = defineProps<{ itemId?: number | null, shopId?: number }>()
const emit = defineEmits<{ item: [id: number] }>()
const store = useQuestItemsStore()
const story = useStoryBoardStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()

const open = ref(false)
const search = ref('')
const mark = computed(() => store.of(props.itemId))
const quests = computed(() => story.activeQuests)
const shown = computed(() => quests.value.filter(q => q.name.toLowerCase().includes(search.value.trim().toLowerCase())))

async function set(quest: number | null | false) {
  open.value = false
  search.value = ''
  try {
    const id = await store.mark({ item: props.itemId, shop: props.shopId }, quest)
    if (id) emit('item', id)
  }
  catch {
    snackbar.error(t('inventory.saveError'))
  }
}
onMounted(() => {
  store.load(campaign.activeCampaignIdNumber)
  story.load(campaign.activeCampaignIdNumber)
})
</script>

<style scoped>
.qpick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 13px 4px 10px;
  font-size: 13.5px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.28);
  border-radius: 16px;
}
.qpick:hover {
  background: color-mix(in srgb, var(--q) 16%, transparent);
}
.qpick--on {
  border: 1.5px solid var(--q);
  background: color-mix(in srgb, var(--q) 20%, transparent);
}
.qpick--on .v-icon {
  color: var(--q);
}
</style>
