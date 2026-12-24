/** Runs something in OBS and says so when OBS won't */
export function useStreamAction() {
  const snackbar = useSnackbarStore()
  const { t } = useI18n()
  return async (action: Promise<unknown>) => {
    try {
      await action
    }
    catch (e) {
      snackbar.error(t('stream.failed', { why: (e as Error).message }))
    }
  }
}
