import { applyCustom, type Custom } from '~~/types/looks'

/** The DM's own weather, conditions, colors and spacing, in place before the first page is drawn */
export default defineNuxtPlugin(async () => {
  const custom = useState<Custom>('customize', () => ({}))
  if (import.meta.server) custom.value = await $fetch<Custom>('/api/customize' as string).catch(() => ({}))
  applyCustom(custom.value)
  useHead({ htmlAttrs: { 'data-spacing': () => custom.value.spacing ?? 'normal' } })
  if (import.meta.client) watchEffect(() => window.electronAPI?.setZoom?.(custom.value.zoom ?? 1))
})
