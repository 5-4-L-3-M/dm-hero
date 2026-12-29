import type { PartyStatusEntry } from '~~/types/party-status'

/** Puts a player on the stream's party strip, or takes them off it */
export function useOnStream() {
  const party = usePartyStore()
  const snackbar = useSnackbarStore()
  const { t } = useI18n()
  return async (pc: PartyStatusEntry) => {
    if (!await party.change(pc.id, { off_stream: !pc.off_stream })) snackbar.error(t('stream.players.failed'))
  }
}
