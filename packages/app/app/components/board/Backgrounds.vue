<template>
  <!-- What a player board is made of: a material, or any picture -->
  <v-card width="420" max-width="94vw" border elevation="8" class="pa-3">
    <div class="backs">
      <button v-for="l in BOARD_LOOKS" :key="l" type="button" class="bare back" :class="{ 'back--on': !board.image && board.look === l }" :aria-pressed="!board.image && board.look === l" @click="$emit('change', { look: l })">
        <span class="back__pic"><span class="pb" :class="`pb--${l}`" /></span>{{ $t(`playerBoard.looks.${l}`) }}
      </button>
    </div>
    <h3>{{ $t('playerBoard.anyPicture') }}</h3>
    <div class="d-flex ga-2 mb-3">
      <v-text-field v-model="search" :placeholder="$t('playerBoard.findPicture')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable />
      <v-btn variant="tonal" color="primary" height="40" prepend-icon="mdi-image-plus" :loading="uploading" @click="files?.click()">{{ $t('playerBoard.upload') }}</v-btn>
    </div>
    <div class="backs backs--found">
      <button v-for="f in shown" :key="f.image" type="button" class="bare back" :class="{ 'back--on': board.image === f.image }" :aria-pressed="board.image === f.image" @click="$emit('change', { image: f.image })">
        <span class="back__pic"><img :src="`/uploads/${f.image}`" alt="" loading="lazy" /></span>{{ f.name }}
      </button>
      <span v-if="!shown.length && searched" class="backs__none">{{ $t('playerBoard.find.none') }}</span>
    </div>
    <input ref="files" type="file" accept="image/*" hidden @change="picked" />
  </v-card>
</template>

<script setup lang="ts">
import { BOARD_LOOKS, type PlayerBoard } from '~~/types/player-board'

const props = defineProps<{ board: PlayerBoard }>()
const emit = defineEmits<{ change: [patch: Partial<PlayerBoard>] }>()
interface Found { name: string, image: string }
const campaign = useCampaignStore()
const upload = useUploadPicture()

// Places and loose pictures: what a board could hang in, not everyone's portrait
const search = ref<string | null>('')
const found = ref<Found[]>([])
const searched = ref(false)
let asked = 0
async function look() {
  const mine = ++asked
  const ask = (kind: string) => $fetch<{ name: string, image: string | null }[]>('/api/player-board/find' as string, { query: { campaignId: campaign.activeCampaignIdNumber, kind, q: search.value || undefined } }).catch(() => [])
  const all = (await Promise.all([ask('place'), ask('picture')])).flat()
  if (mine !== asked) return
  const seen = new Set<string>()
  found.value = all.filter((f): f is Found => !!f.image && !seen.has(f.image) && !!seen.add(f.image)).slice(0, 40)
  searched.value = true
}
let wait: ReturnType<typeof setTimeout> | undefined
watch(search, () => {
  clearTimeout(wait)
  wait = setTimeout(look, 150)
})
onMounted(look)
onBeforeUnmount(() => clearTimeout(wait))
/** The one that's on comes first, also when it was uploaded and has no name anywhere */
const shown = computed(() => {
  const now = props.board.image
  if (!now || search.value) return found.value
  return [found.value.find(f => f.image === now) ?? { name: '', image: now }, ...found.value.filter(f => f.image !== now)]
})

const files = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
async function picked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  const image = await upload(file)
  uploading.value = false
  if (image) emit('change', { image })
}
</script>

<style scoped>
.backs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.backs--found {
  max-height: 214px;
  padding: 3px;
  overflow-y: auto;
}
.backs__none {
  grid-column: 1 / -1;
  opacity: 0.75;
}
.back {
  display: grid;
  gap: 4px;
  align-content: start;
  font-size: 12.5px;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
}
.back__pic {
  position: relative;
  display: block;
  height: 54px;
  overflow: hidden;
  border-radius: 9px;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.2);
}
.back__pic .pb {
  box-shadow: none;
}
.back__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.back:hover .back__pic,
.back:focus-visible .back__pic {
  box-shadow: 0 0 0 2px rgba(var(--v-theme-primary), 0.6);
}
.back--on .back__pic,
.back--on:hover .back__pic {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px rgb(var(--v-theme-primary));
}
h3 {
  margin: 16px 0 8px;
  font-size: 14px;
  font-weight: 700;
}
</style>
