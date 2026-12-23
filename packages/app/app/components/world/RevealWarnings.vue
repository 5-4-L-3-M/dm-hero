<template>
  <NuxtLink v-for="w in warnings" :key="w.id" :to="{ path: '/story', query: { tab: 'secrets', truth: w.id } }" class="reveal" :class="{ 'reveal--ripe': w.ripe }" @click.stop>
    <v-icon size="16">{{ w.ripe ? 'mdi-fruit-cherries' : 'mdi-eye-outline' }}</v-icon>
    <span>
      <strong>{{ w.title }}</strong>
      {{ w.ripe ? $t('bigWorld.reveal.ripe') : w.left ? $t('bigWorld.reveal.left', { n: w.left }, w.left) : $t('bigWorld.reveal.last') }}
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { revealWarnings } from '~~/types/bigWorld'

/** Before a scene is run: which secrets it moves someone closer to */
const props = defineProps<{ beatId: number }>()
const store = useWorldStore()
const campaign = useCampaignStore()
onMounted(() => store.load(campaign.activeCampaignIdNumber))
const warnings = computed(() => revealWarnings(props.beatId, store.truths))
</script>

<style scoped>
.reveal {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 6px 10px;
  font-size: 14px;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  border-left: 4px solid #9575cd;
  background: color-mix(in srgb, #9575cd 16%, transparent);
}
.reveal--ripe {
  border-left-color: #d19a2a;
  background: color-mix(in srgb, #d19a2a 18%, transparent);
}
</style>
