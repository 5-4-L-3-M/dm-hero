import type { PartyStatusEntry } from '~~/types/party-status'

/** Green above half, orange above a quarter, red below */
export function hpColor(s?: Pick<PartyStatusEntry, 'max_hp' | 'current_hp'> | null): string | undefined {
  if (!s?.max_hp) return undefined
  const f = (s.current_hp ?? s.max_hp) / s.max_hp
  return f > 0.5 ? 'success' : f > 0.25 ? 'warning' : 'error'
}
