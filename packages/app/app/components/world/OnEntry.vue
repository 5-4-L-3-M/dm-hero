<template>
  <div v-if="secrets.length || kept.length || songs.length || canMark" class="on">
    <SharedMark v-if="canMark" :id="entityId" target="entity" class="on__mark" />
    <NuxtLink v-for="t in secrets" :key="t.id" :to="{ path: '/story', query: { tab: 'secrets', truth: t.id } }" class="on__secret" :class="{ 'on__secret--ripe': isRipe(t) }">
      <v-icon size="15">{{ t.revealed ? 'mdi-eye' : 'mdi-eye-off' }}</v-icon>{{ t.title }}
    </NuxtLink>
    <NuxtLink v-for="s in songs" :key="s.id" :to="{ path: '/songs', query: { song: s.id } }" class="on__secret on__song"><v-icon size="15">mdi-music-note</v-icon>{{ s.title }}</NuxtLink>
    <GodsHolds v-if="canMark" :entity-id="entityId" :place="place" class="on__gods" />
    <div v-for="h in kept" :key="h.id" class="on__kept">
      <v-icon size="15" color="success">mdi-sprout</v-icon>
      <span>{{ h.text }} <small v-if="h.session_number">{{ $t('bigWorld.harvest.fromSession', { n: h.session_number }) }}</small></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { isRipe } from '~~/types/bigWorld'

/** On an entry's page: its mark, the secrets it's part of, and what was made up about it at the table */
const props = defineProps<{ entityId: number, canMark?: boolean, place?: boolean }>()
const store = useWorldStore()
const campaign = useCampaignStore()
onMounted(() => store.load(campaign.activeCampaignIdNumber))
const secrets = computed(() => store.truths.filter(t => t.entity_ids.includes(props.entityId) || t.knows.some(k => k.entity_id === props.entityId)))
const songs = computed(() => store.songs.filter(s => s.entity_ids.includes(props.entityId)))
const kept = computed(() => store.harvest.filter(h => h.state === 'kept' && h.entity_id === props.entityId))
</script>

<style scoped>
.on {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}
.on__secret {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  font-size: 13px;
  border-radius: 12px;
  color: inherit;
  text-decoration: none;
  background: color-mix(in srgb, #9575cd 22%, transparent);
}
.on__secret:hover {
  background: color-mix(in srgb, #9575cd 40%, transparent);
}
.on__secret--ripe {
  outline: 2px solid #d19a2a;
}
.on__song {
  background: color-mix(in srgb, #2fa8b5 22%, transparent);
}
.on__song:hover {
  background: color-mix(in srgb, #2fa8b5 40%, transparent);
}
.on__kept {
  display: flex;
  gap: 6px;
  width: 100%;
  font-size: 14px;
  line-height: 1.45;
}
.on__kept small {
  opacity: 0.6;
}
</style>
