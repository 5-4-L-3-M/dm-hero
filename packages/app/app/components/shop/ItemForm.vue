<template>
  <!-- Add or change one thing a shop has -->
  <v-dialog v-model="open" max-width="600" scrollable>
    <v-card :title="form.id ? $t('shop.editItem') : $t('shop.addItem')">
      <v-card-text class="pt-2">
        <v-btn-toggle v-model="kind" mandatory divided variant="outlined" color="primary" class="kinds mb-4">
          <v-btn v-for="k in KINDS" :key="k.key" :value="k.key" :prepend-icon="k.icon" size="small">{{ $t(`shop.kinds.${k.key}`) }}</v-btn>
        </v-btn-toggle>
        <v-autocomplete
          v-if="!form.id && kind !== 'reminder'"
          v-model="copyFromItemId"
          :items="availableItems"
          item-title="name"
          item-value="id"
          :label="$t('shop.fromItems')"
          :hint="$t('shop.fromItemsHint')"
          persistent-hint
          prepend-inner-icon="mdi-treasure-chest"
          clearable
          variant="outlined"
          density="comfortable"
          class="mb-4"
          @update:model-value="copyFromItem"
        />
        <div class="d-flex ga-3">
          <button type="button" class="bare form-art" :aria-label="$t('icons.change')" @click="iconOpen = true">
            <ShopArt :icon="iconShown" :image="form.icon ? null : form.image" :size="38" class="form-art__pic" />
            <v-tooltip activator="parent" location="top">{{ $t('icons.change') }}</v-tooltip>
          </button>
          <v-text-field v-model="form.name" :label="$t('shop.fields.name')" variant="outlined" density="comfortable" class="flex-grow-1" />
        </div>
        <v-textarea
          v-model="form.description"
          :label="$t('shop.fields.description')"
          rows="2"
          auto-grow
          variant="outlined"
          density="comfortable"
        />
        <v-row v-if="kind === 'wanted'" dense>
          <v-col cols="6"><v-text-field v-model.number="form.extra" :label="$t('shop.wanted.extra')" :hint="$t('shop.wanted.extraHint')" persistent-hint suffix="%" type="number" min="0" :disabled="form.priceAmount !== null && form.priceAmount !== ('' as unknown)" variant="outlined" density="comfortable" /></v-col>
          <v-col cols="4"><v-text-field v-model.number="form.priceAmount" :label="$t('shop.wanted.fixed')" type="number" min="0" variant="outlined" density="comfortable" /></v-col>
          <v-col cols="2"><v-select v-model="form.priceCode" :items="coinCodes" variant="outlined" density="comfortable" /></v-col>
        </v-row>
        <v-row v-if="!form.part" dense>
          <v-col cols="6">
            <v-select
              v-model="form.category"
              :items="categoryOptions"
              :label="$t('shop.fields.category')"
              clearable
              variant="outlined"
              density="comfortable"
            />
          </v-col>
          <v-col cols="6">
            <v-text-field
              v-model.number="form.weight"
              :label="$t('shop.fields.weight')"
              :suffix="weightUnit"
              type="number"
              min="0"
              step="0.1"
              variant="outlined"
              density="comfortable"
            />
          </v-col>
          <v-col cols="4">
            <v-text-field
              v-model.number="form.priceAmount"
              :label="$t('shop.fields.cost')"
              type="number"
              min="0"
              variant="outlined"
              density="comfortable"
            />
          </v-col>
          <v-col cols="3">
            <v-select v-model="form.priceCode" :items="coinCodes" variant="outlined" density="comfortable" />
          </v-col>
          <v-col cols="5">
            <v-text-field
              v-model="form.priceNote"
              :label="$t('shop.fields.priceNote')"
              :placeholder="$t('shop.fields.priceNoteHint')"
              variant="outlined"
              density="comfortable"
            />
          </v-col>
          <v-col cols="6">
            <v-text-field
              v-model.number="form.stock"
              :label="$t('shop.fields.stock')"
              :hint="$t('shop.fields.stockHint')"
              persistent-hint
              type="number"
              min="0"
              variant="outlined"
              density="comfortable"
            />
          </v-col>
        </v-row>

        <div v-if="form.id && kind === 'goods'" class="mt-3"><SharedQuestItemPick :item-id="form.item_id" :shop-id="form.id" @item="form.item_id = $event" /></div>
        <!-- Under the counter, and what it takes to buy -->
        <template v-if="!form.part">
          <v-switch v-model="form.secret" color="primary" density="compact" hide-details class="mt-2" prepend-icon="mdi-incognito" :label="$t('shop.blackMarket.switch')" />
          <v-text-field
            v-model="form.requirement"
            :label="$t('shop.requirement.label')"
            :placeholder="$t('shop.requirement.placeholder')"
            prepend-inner-icon="mdi-lock-outline"
            variant="outlined"
            density="comfortable"
            clearable
            class="mt-3"
          />
          <div class="text-body-small text-medium-emphasis mb-1">{{ $t('shop.requirement.repLock') }}</div>
          <v-row dense>
            <v-col cols="7">
              <v-autocomplete
                v-model="form.reqSubjectId"
                :items="repSubjects"
                item-title="name"
                item-value="id"
                :label="$t('shop.requirement.who')"
                variant="outlined"
                density="comfortable"
                clearable
                hide-details
              >
                <template #item="{ props: itemProps, item }">
                  <v-list-item v-bind="itemProps" :subtitle="$t(`reputation.types.${item.type}`)" />
                </template>
              </v-autocomplete>
            </v-col>
            <v-col cols="5">
              <v-select
                v-model="form.reqTier"
                :items="tierOptions"
                :label="$t('shop.requirement.atLeast')"
                :disabled="!form.reqSubjectId"
                variant="outlined"
                density="comfortable"
                hide-details
              />
            </v-col>
          </v-row>
        </template>
      </v-card-text>
      <v-card-actions>
        <v-btn v-if="form.id" variant="text" color="error" prepend-icon="mdi-delete" @click="remove">{{ $t(sure ? 'shop.reallyDelete' : 'common.delete') }}</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" :disabled="!form.name.trim()" @click="save">
          {{ $t('common.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>

    <SharedGameIconPicker v-model="iconOpen" :item-name="form.name" :current="form.icon" :guess="iconGuess" @pick="form.icon = $event" />
  </v-dialog>
</template>

<script setup lang="ts">
import { bestUnit, toBaseUnits, type Denomination } from '~~/types/coins'
import { isShopCategory, SHOP_CATEGORIES, WANTED_EXTRA, type ShopCategory, type ShopItem, type ShopPart } from '~~/types/shop'
import { guessShopIcon } from '~~/types/shopIcons'
import { tiersFor, type RepSubjectType } from '~~/types/reputation'

const props = defineProps<{ locationId: number, /** null = a new one */ row: ShopItem | null, secret?: boolean, denominations: Denomination[], currencies: { id: number, code: string }[] }>()
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()
const entitiesStore = useEntitiesStore()
const snackbarStore = useSnackbarStore()
const { weightUnit, weightToDisplay, weightFromDisplay } = useUnits()

const coinCodes = computed(() => props.denominations.map(d => d.code))
const mainCode = computed(() => props.denominations.find(d => d.isDefault)?.code ?? coinCodes.value[0] ?? 'GP')
const categoryOptions = computed(() => SHOP_CATEGORIES.map(c => ({ value: c, title: t(`shop.categories.${c}`) })))
const availableItems = computed(() =>
  (entitiesStore.items ?? [])
    .filter(i => !i.archived_at)
    .map(i => ({ id: i.id, name: i.name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const saving = ref(false)
const sure = ref(false)
const copyFromItemId = ref<number | null>(null)
const form = ref(blankForm())
/** For sale, something they do, something they need, or words for yourself */
const KINDS = [{ key: 'goods', icon: 'mdi-package-variant-closed' }, { key: 'service', icon: 'mdi-hand-heart' }, { key: 'wanted', icon: 'mdi-star' }, { key: 'reminder', icon: 'mdi-note-text-outline' }] as const
const kind = computed({
  get: () => form.value.part ?? (form.value.isService ? 'service' : 'goods'),
  set: (k) => {
    form.value.part = k === 'wanted' || k === 'reminder' ? k : null
    form.value.isService = k === 'service'
    if (!form.value.part) form.value.service = form.value.isService
  },
})
const iconOpen = ref(false)
const iconGuess = computed(() => (props.row && !props.row.icon && props.row.name === form.value.name ? props.row.icon_shown : guessShopIcon(form.value.name, form.value.category)))
const iconShown = computed(() => form.value.icon ?? iconGuess.value)

function blankForm() {
  return {
    id: null as number | null,
    item_id: null as number | null,
    name: '',
    description: '',
    category: null as ShopCategory | null,
    weight: null as number | null,
    priceAmount: null as number | null,
    priceCode: 'GP',
    priceNote: '',
    stock: null as number | null,
    secret: false,
    requirement: '' as string | null,
    reqSubjectId: null as number | null,
    reqTier: null as string | null,
    icon: null as string | null,
    image: null as string | null,
    service: null as boolean | null,
    isService: false,
    part: null as ShopPart | null,
    extra: WANTED_EXTRA as number | null,
  }
}

function fill(row: ShopItem) {
  const price = row.price_cp === null ? null : bestUnit(row.price_cp, props.denominations)
  form.value = {
    id: row.id,
    item_id: row.item_id,
    name: row.name,
    description: row.description ?? '',
    category: row.category,
    weight: weightToDisplay(row.weight),
    priceAmount: price?.amount ?? null,
    priceCode: price?.code ?? mainCode.value,
    priceNote: row.price_note ?? '',
    stock: row.stock,
    secret: row.secret,
    requirement: row.requirement ?? '',
    reqSubjectId: row.req_subject_id,
    reqTier: row.req_tier,
    icon: row.icon,
    image: row.item_image,
    service: row.service,
    isService: row.is_service,
    part: row.part,
    extra: row.extra_pct ?? WANTED_EXTRA,
  }
}

watch(open, (on) => {
  if (!on) return
  sure.value = false
  copyFromItemId.value = null
  if (props.row) fill(props.row)
  else form.value = { ...blankForm(), priceCode: mainCode.value, secret: !!props.secret }
})

function copyFromItem(id: number | null) {
  const item = (entitiesStore.items ?? []).find(i => i.id === id)
  if (!item) {
    form.value.item_id = null
    return
  }
  const meta = (item.metadata ?? {}) as Record<string, unknown>
  const currency = props.currencies.find(c => c.id === meta.currency_id)
  const firstParagraph = (item.description ?? '').split(/\n\s*\n/)[0]?.trim() ?? ''
  form.value = {
    ...form.value,
    item_id: item.id,
    image: (item as { image_url?: string | null }).image_url ?? null,
    name: item.name,
    description: firstParagraph.length > 240 ? `${firstParagraph.slice(0, 237)}...` : firstParagraph,
    category: isShopCategory(meta.rarity) ? meta.rarity : 'gear',
    weight: typeof meta.weight === 'number' ? weightToDisplay(meta.weight) : form.value.weight,
    priceAmount: typeof meta.value === 'number' ? meta.value : form.value.priceAmount,
    priceCode: currency?.code ?? mainCode.value,
  }
}

function numberOrNull(value: unknown): number | null {
  return value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
}

async function save() {
  const f = form.value
  const amount = numberOrNull(f.priceAmount)
  const body = {
    name: f.name,
    description: f.description,
    category: f.category,
    weight: weightFromDisplay(numberOrNull(f.weight)),
    price_cp: amount === null || f.part === 'reminder' ? null : toBaseUnits(amount, f.priceCode, props.denominations),
    price_note: f.priceNote,
    stock: numberOrNull(f.stock),
    item_id: f.item_id,
    secret: f.part ? false : f.secret,
    requirement: f.requirement ?? null,
    req_subject_id: f.reqSubjectId,
    req_tier: f.reqSubjectId ? f.reqTier : null,
    icon: f.icon,
    service: f.service,
    part: f.part,
    extra_pct: f.part === 'wanted' ? numberOrNull(f.extra) : null,
  }
  saving.value = true
  try {
    if (f.id) await $fetch(`/api/shop-items/${f.id}`, { method: 'PATCH', body })
    else await $fetch(`/api/locations/${props.locationId}/shop`, { method: 'POST', body })
    open.value = false
    emit('saved')
  }
  catch (error) {
    console.error('Failed to save shop item:', error)
    snackbarStore.error(t('shop.saveError'))
  }
  finally {
    saving.value = false
  }
}

/** Asks once on the button itself */
async function remove() {
  if (!sure.value) {
    sure.value = true
    return
  }
  try {
    await $fetch(`/api/shop-items/${form.value.id}`, { method: 'DELETE' })
    open.value = false
    emit('saved')
  }
  catch {
    snackbarStore.error(t('shop.saveError'))
  }
}

// ---- Reputation lock: who, and how much they must like the party ----
const story = useStoryBoardStore()
const repSubjects = computed(() => story.entities
  .filter(e => e.type === 'NPC' || e.type === 'Faction' || e.type === 'Location')
  .map(e => ({ id: e.id, name: e.name, type: e.type as RepSubjectType })))
const tierOptions = computed(() => {
  const subj = repSubjects.value.find(x => x.id === form.value.reqSubjectId)
  return subj ? tiersFor(subj.type).map(tier => ({ value: tier.key, title: t(`reputation.tiers.${tier.key}`) })).slice(1) : []
})
watch(() => form.value.reqSubjectId, () => {
  if (form.value.reqSubjectId && !tierOptions.value.some(o => o.value === form.value.reqTier)) form.value.reqTier = tierOptions.value.find(o => ['friendly', 'liked'].includes(o.value))?.value ?? null
})

onMounted(() => {
  const campaignId = useCampaignStore().activeCampaignIdNumber
  story.load(campaignId)
  if (campaignId) entitiesStore.fetchItems(campaignId)
})
</script>

<style scoped>
.kinds {
  width: 100%;
}
.kinds > * {
  flex: 1;
  letter-spacing: 0;
}
.form-art {
  flex: none;
  height: 48px;
}
.form-art__pic {
  width: 48px;
  height: 48px;
}
.form-art:hover {
  filter: brightness(1.2);
}
</style>
