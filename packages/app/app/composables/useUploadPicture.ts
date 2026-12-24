/** Any picture file into the uploads folder; hands back its name there, or null after saying what went wrong */
export function useUploadPicture() {
  const snackbar = useSnackbarStore()
  const { t } = useI18n()
  return async (file: File): Promise<string | null> => {
    try {
      const body = new FormData()
      body.append('image', file)
      return (await $fetch<{ image_url: string }>('/api/documents/upload-image', { method: 'POST', body })).image_url
    }
    catch {
      snackbar.error(t('playerBoard.uploadError'))
      return null
    }
  }
}
