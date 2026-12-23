<template>
  <!-- Under a name box: does it sound like someone they know, and names that don't -->
  <div class="help">
    <span v-if="near.length" class="help__echo"><v-icon size="16">mdi-ear-hearing</v-icon>{{ $t('names.echo', { names: near.slice(0, 3).join(', ') }) }}</span>
    <span v-else-if="name.trim().length > 1" class="help__free"><v-icon size="16">mdi-check</v-icon>{{ $t('names.taken') }}</span>
    <v-menu v-model="open" :close-on-content-click="false" location="bottom start">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare help__bank"><v-icon size="16">mdi-dice-multiple</v-icon>{{ $t('names.bank') }}</button>
      </template>
      <v-card width="340" class="pa-3" border elevation="8">
        <div class="d-flex flex-wrap ga-2">
          <button v-for="n in offered" :key="n" type="button" class="bare help__name" @click="pick(n)">{{ n }}</button>
        </div>
        <v-btn size="small" variant="text" prepend-icon="mdi-refresh" class="mt-2" @click="roll">{{ $t('names.more') }}</v-btn>
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { echoesOf, freshNames } from '~~/types/names'

/** `own` = the entry being edited, whose saved name doesn't count */
const props = defineProps<{ name: string, own?: number | null }>()
const emit = defineEmits<{ pick: [name: string] }>()
const story = useStoryBoardStore()
const campaign = useCampaignStore()
onMounted(() => story.load(campaign.activeCampaignIdNumber))
const taken = computed(() => story.entities.filter(e => (e.type === 'NPC' || e.type === 'Player') && e.id !== props.own).map(e => e.name))
const near = computed(() => echoesOf(props.name, taken.value))
const open = ref(false)
const offered = ref<string[]>([])
const roll = () => (offered.value = freshNames(taken.value, 10))
watch(open, on => on && roll())
function pick(name: string) {
  emit('pick', name)
  open.value = false
}
</script>

<style scoped>
.help {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  font-size: 13px;
}
.help__echo,
.help__free,
.help__bank {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.help__echo {
  padding: 1px 9px;
  border-radius: 11px;
  background: rgba(var(--v-theme-warning), 0.22);
}
.help__free {
  opacity: 0.65;
}
.help__bank {
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
}
.help__name {
  padding: 3px 11px;
  font-size: 14px;
  border-radius: 13px;
  border: 1px solid rgba(var(--v-theme-primary), 0.5);
  cursor: pointer;
}
.help__name:hover {
  background: rgba(var(--v-theme-primary), 0.2);
}
</style>
