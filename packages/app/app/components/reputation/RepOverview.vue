<template>
  <div>
    <!-- Advance the world + the automation switches -->
    <v-card v-if="!noTurn" variant="tonal" color="primary" class="pa-3 mb-3">
      <div class="d-flex flex-wrap align-center ga-3">
        <v-icon>mdi-earth</v-icon>
        <div>
          <div class="text-title-small font-weight-bold">{{ $t('reputation.world.title') }}</div>
          <div class="text-body-small">{{ $t('reputation.world.hint') }}</div>
        </div>
        <v-spacer />
        <v-switch :model-value="story.settings.rep_consequences" :label="$t('reputation.world.consequences')" color="primary" density="compact" hide-details @update:model-value="story.saveSettings({ rep_consequences: !!$event })" />
        <v-switch :model-value="story.settings.rep_rumors" :label="$t('reputation.world.rumors')" color="primary" density="compact" hide-details @update:model-value="story.saveSettings({ rep_rumors: !!$event })" />
        <v-btn color="primary" variant="flat" prepend-icon="mdi-fast-forward" :loading="advancing" @click="advance">{{ $t('reputation.world.advance') }}</v-btn>
      </div>
    </v-card>

    <RepBoard />

    <!-- What moved in the world -->
    <v-dialog v-model="turnOpen" max-width="520">
      <v-card>
        <v-card-title><v-icon class="mr-2">mdi-fast-forward</v-icon>{{ $t('reputation.world.turnTitle') }}</v-card-title>
        <v-card-text>
          <div v-if="turn && !turn.agendas.length && !turn.cooled.length" class="text-medium-emphasis">{{ $t('reputation.world.quiet') }}</div>
          <div v-for="(a, i) in turn?.agendas ?? []" :key="`a${i}`" class="turn-row" :class="{ 'turn-row--done': a.done }">
            <v-icon size="small" class="mr-2">{{ a.done ? 'mdi-alert-decagram' : 'mdi-clock-outline' }}</v-icon>
            <div><strong>{{ a.faction }}</strong> — {{ a.goal }} <span class="text-medium-emphasis">({{ a.filled }}/{{ a.size }})</span></div>
          </div>
          <div v-for="(c, i) in turn?.cooled ?? []" :key="`c${i}`" class="turn-row turn-row--cool">
            <v-icon size="small" class="mr-2">mdi-snowflake</v-icon>
            <div>{{ $t('reputation.world.cooled', { place: c.place }) }}</div>
          </div>
          <div v-if="turn?.sparks" class="text-body-small text-medium-emphasis mt-3">{{ $t('reputation.world.sparks', { n: turn.sparks }) }}</div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" variant="flat" @click="turnOpen = false">{{ $t('common.close') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import RepBoard from './RepBoard.vue'

/** Everyone's opinion of the party, and the button that moves the world on. */
const props = defineProps<{ campaignId: number | null, /** Without "advance the world": the world turn has its own */ noTurn?: boolean }>()
const rep = useReputationStore()
const story = useStoryBoardStore()
watch(() => props.campaignId, (id) => {
  rep.load(id, true)
  story.load(id)
}, { immediate: true })

const advancing = ref(false)
const turnOpen = ref(false)
const turn = ref<Awaited<ReturnType<typeof rep.advance>> | null>(null)
async function advance() {
  advancing.value = true
  try {
    turn.value = await rep.advance()
    turnOpen.value = true
  }
  finally {
    advancing.value = false
  }
}
</script>

<style scoped>
.turn-row {
  display: flex;
  align-items: flex-start;
  padding: 8px 10px;
  border-radius: 8px;
  margin-bottom: 6px;
  background: rgba(var(--v-theme-info), 0.08);
}
.turn-row--done {
  background: rgba(var(--v-theme-warning), 0.15);
}
.turn-row--cool {
  background: rgba(var(--v-theme-primary), 0.08);
}
</style>
