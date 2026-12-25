import { createHash, createHmac, scryptSync, timingSafeEqual } from 'node:crypto'

/**
 * The lock for a DM Hero that runs on a server. The desktop app never sets these, so nothing changes there:
 *   DM_HERO_ONLINE=1       this copy is on the internet: refuse everything until a password is set
 *   DM_HERO_PASSWORD       what the DM types to get in
 *   DM_HERO_KEY            optional, for Claude's connector ("Authorization: Bearer …")
 */
export interface OnlineLock { password: string, key: string, secret: Buffer }

export const SESSION_COOKIE = 'dmhero_login'
export const DISPLAY_COOKIE = 'dmhero_display'
const SESSION_DAYS = 90
const MIN_LENGTH = 12

let made: { from: string, lock: OnlineLock } | null = null

/** null = no lock wanted (desktop app), 'unset' = online but not safely set up */
export function onlineLock(env: NodeJS.ProcessEnv = process.env): OnlineLock | 'unset' | null {
  const password = env.DM_HERO_PASSWORD ?? ''
  if (!password && env.DM_HERO_ONLINE !== '1') return null
  if (password.length < MIN_LENGTH) return 'unset'
  const key = env.DM_HERO_KEY ?? ''
  if (key && key.length < 24) return 'unset'
  const from = `${password}\n${key}`
  // Slow on purpose, so it is done once: changing the password signs everyone out
  if (made?.from !== from) made = { from, lock: { password, key, secret: scryptSync(password, 'dm-hero-online', 32) } }
  return made.lock
}

const digest = (text: string) => createHash('sha256').update(text).digest()
export const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))

const sign = (lock: OnlineLock, text: string) => createHmac('sha256', lock.secret).update(text).digest('base64url')

export function newSession(lock: OnlineLock, now = Date.now()) {
  const until = String(now + SESSION_DAYS * 86_400_000)
  return { value: `${until}.${sign(lock, `session:${until}`)}`, maxAge: SESSION_DAYS * 86_400 }
}

export function sessionOk(lock: OnlineLock, value: string | undefined, now = Date.now()) {
  const [until = '', mark = ''] = (value ?? '').split('.')
  return /^\d+$/.test(until) && Number(until) > now && same(mark, sign(lock, `session:${until}`))
}

/** Opens the OBS pages and nothing else, so it can sit in a browser source's address */
export const displayKey = (lock: OnlineLock) => sign(lock, 'display').slice(0, 32)

export function bearerOk(lock: OnlineLock, header: string | undefined) {
  const given = /^Bearer (.+)$/.exec(header ?? '')?.[1]
  return !!lock.key && !!given && same(given, lock.key)
}

/** Only a path on this site: never another one ("//evil.example", "/\evil.example") */
export function safeNext(next: unknown) {
  const path = typeof next === 'string' ? next : ''
  return /^\/(?![/\\])[^\s\\]*$/.test(path) ? path : '/'
}

/** Wrong passwords, counted for everyone together: there is one person to let in, and addresses are easy to change */
export function createGuard(limit = 10, windowMs = 15 * 60_000) {
  let misses: number[] = []
  const recent = (now: number) => (misses = misses.filter(at => now - at < windowMs))
  return {
    closed: (now = Date.now()) => recent(now).length >= limit,
    miss: (now = Date.now()) => { recent(now).push(now) },
    clear: () => { misses = [] },
  }
}
