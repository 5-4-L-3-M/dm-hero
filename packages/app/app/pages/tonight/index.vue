<template>
  <v-container fluid class="tonight-page">
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-weather-night" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>

    <template v-else>
      <UiPageHeader :title="$t('nav.tonight')" icon="mdi-weather-night" help="tonight">
        <template #actions>
          <v-btn variant="tonal" size="small" prepend-icon="mdi-sword-cross" to="/encounters">{{ $t('tonight.fight') }}</v-btn>
          <v-btn variant="text" size="small" prepend-icon="mdi-book-open-page-variant" to="/rules">{{ $t('nav.rules') }}</v-btn>
          <v-menu>
            <template #activator="{ props: menu }">
              <v-btn v-bind="menu" variant="tonal" size="small" prepend-icon="mdi-plus">{{ $t('tonight.addBox') }}</v-btn>
            </template>
            <v-list density="compact">
              <v-list-item v-for="k in kinds" :key="k" :title="$t(`tonight.boxes.${k}`)" @click="add(k)">
                <template #prepend><v-icon :color="boxLook({ kind: k, config: {} }).color">{{ boxLook({ kind: k, config: {} }).icon }}</v-icon></template>
              </v-list-item>
            </v-list>
          </v-menu>
        </template>
      </UiPageHeader>

      <v-progress-linear v-if="store.loading && !store.blocks.length" indeterminate class="mb-3" />

      <div v-if="story.board" class="tonight">
        <draggable v-for="c in columns" :key="c.key" :model-value="c.blocks" item-key="id" group="tonight-boxes" handle=".bhead__drag" :animation="150" class="tonight__col" @update:model-value="(list: TonightBlock[]) => move(c.key, list)">
          <template #item="{ element }">
            <TonightBox :block="element" @remove="removing = $event" />
          </template>
        </draggable>
      </div>
      <TonightPanel />
    </template>

    <v-dialog :model-value="!!removing" max-width="420" @update:model-value="removing = null">
      <v-card :title="$t('tonight.removeTitle')" :text="removing?.kind === 'text' || removing?.body ? $t('tonight.removeText') : $t('tonight.removeAuto')">
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="removing = null">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="flat" @click="remove">{{ $t('tonight.removeBox') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { boxLook } from '~/utils/tonight'
import { TONIGHT_KINDS, type TonightBlock, type TonightKind } from '~~/types/tonight'

/** Tonight: the session on one page. It fills itself from the next-session list; every box is the DM's to change. */
const campaign = useCampaignStore()
const story = useStoryBoardStore()
const store = useTonightStore()
const cards = useCardsStore()
const world = useWorldStore()
const campaignId = computed(() => campaign.activeCampaignIdNumber)

function load() {
  story.load(campaignId.value)
  store.load(campaignId.value)
  cards.load(campaignId.value)
  world.load(campaignId.value)
}
onMounted(load)
watch(campaignId, load)

// The ready board is for getting ready: it's on the Story page
const kinds = TONIGHT_KINDS.filter(k => k !== 'ready')
const columns = computed(() => [{ key: 'main' as const, blocks: store.main }, { key: 'side' as const, blocks: store.aside }])

// Dragging to the other column tells both lists; they're saved together once
let next: { main?: TonightBlock[], side?: TonightBlock[] } = {}
function move(key: 'main' | 'side', list: TonightBlock[]) {
  if (!next.main && !next.side) {
    queueMicrotask(() => {
      const { main = store.main, side = store.aside } = next
      next = {}
      store.saveOrder(main, side)
    })
  }
  next[key] = list
}

async function add(kind: TonightKind) {
  const side = kind !== 'scenes' && kind !== 'champions'
  await store.addBlock(kind, side)
  // On top, where it's seen
  const [main, aside] = [store.main, store.aside]
  if (side) aside.unshift(aside.pop()!)
  else main.unshift(main.pop()!)
  await store.saveOrder(main, aside)
}
const removing = ref<TonightBlock | null>(null)
async function remove() {
  const b = removing.value
  removing.value = null
  if (b) await store.remove(b.id)
}
</script>

<style scoped>
.tonight-page {
  container-type: inline-size;
}
.tonight {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(250px, 300px);
  gap: 12px 24px;
  align-items: start;
}
.tonight__col {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-height: 80px;
}
@container (max-width: 760px) {
  .tonight {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
