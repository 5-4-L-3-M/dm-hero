export interface RunSession { id: number, session_number: number | null, title: string, date: string | null }
export interface SessionRun<S extends RunSession = RunSession> {
  /** What to show as "#10"; null when sessions have no numbers */
  number: number | null
  /** Its record, once there is one */
  session: S | null
}

/** A game that runs past midnight still belongs to the evening before */
const LATE = 6 * 3_600_000

/**
 * The session the run sheet is for. Sessions are often written down after the game,
 * so once the newest one is over, the list is for the one after it.
 */
export function runOf<S extends RunSession>(sessions: S[], now = new Date()): SessionRun<S> | null {
  const newest = [...sessions].sort((a, b) => (b.session_number ?? 0) - (a.session_number ?? 0) || b.id - a.id)[0]
  if (!newest) return null
  const d = new Date(now.getTime() - LATE)
  const today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  if (!newest.date || newest.date.slice(0, 10) >= today) return { number: newest.session_number, session: newest }
  return { number: newest.session_number === null ? null : newest.session_number + 1, session: null }
}
