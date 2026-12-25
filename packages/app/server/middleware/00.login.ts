import { Socket } from 'node:net'
import { DISPLAY_COOKIE, SESSION_COOKIE, bearerOk, createGuard, displayKey, newSession, onlineLock, safeNext, same, sessionOk } from '../utils/onlineLogin'
import { LOGIN_PAGE } from '../utils/loginPage'

/**
 * Asks for the password when DM Hero runs on a server (see utils/onlineLogin.ts). Runs before every
 * other middleware ("00."), and does nothing in the desktop app.
 *   GET/POST /login            the sign-in page
 *   POST     /logout
 *   GET      /api/online/obs   the key for the OBS pages: /display/…?key=
 */
const guard = createGuard()

export default defineEventHandler(async (event) => {
  const lock = onlineLock()
  if (!lock) return event.path === '/api/online/obs' ? { key: '' } : undefined
  // A page being drawn on the server asks the API without a network connection. The page itself was let in already.
  if (!(event.node.req.socket instanceof Socket)) return

  const path = event.path.split('?')[0]!
  setResponseHeaders(event, { 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex' })
  if (path === '/healthz') return { ok: true }
  if (lock === 'unset') throw createError({ statusCode: 503, message: 'DM Hero is online without a password (at least 12 characters). Set DM_HERO_PASSWORD first.' })

  const secure = getRequestProtocol(event, { xForwardedProto: true }) === 'https'
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' }

  if (path === '/login') {
    const next = safeNext(getQuery(event).next)
    if (event.method === 'POST') {
      if (guard.closed()) return page(event, 429, 'Too many tries. Wait 15 minutes.')
      const body = await readBody<{ password?: unknown }>(event)
      if (!same(String(body?.password ?? ''), lock.password)) {
        guard.miss()
        return page(event, 401, 'That isn\'t the password.')
      }
      guard.clear()
      const session = newSession(lock)
      setCookie(event, SESSION_COOKIE, session.value, { ...cookie, maxAge: session.maxAge })
      return sendRedirect(event, next, 303)
    }
    return page(event, 200, '')
  }

  if (sessionOk(lock, getCookie(event, SESSION_COOKIE)) || bearerOk(lock, getRequestHeader(event, 'authorization'))) {
    if (path === '/logout' && event.method === 'POST') {
      deleteCookie(event, SESSION_COOKIE, cookie)
      return sendRedirect(event, '/login', 303)
    }
    if (path === '/api/online/obs') return { key: displayKey(lock) }
    return
  }

  // OBS: the key in the address opens the stream pages and the pictures on them, nothing else
  const given = getQuery(event).key
  const byKey = typeof given === 'string' && same(given, displayKey(lock))
  if (byKey || same(getCookie(event, DISPLAY_COOKIE) ?? '', displayKey(lock))) {
    const picture = event.method === 'GET' && /^\/uploads\/[^/]+\.(?:png|jpe?g|webp|gif)$/i.test(path)
    if (path.startsWith('/display/') || picture) {
      if (byKey) setCookie(event, DISPLAY_COOKIE, displayKey(lock), { ...cookie, maxAge: 400 * 86_400 })
      return
    }
  }

  if (event.method === 'GET' && getRequestHeader(event, 'accept')?.includes('text/html')) {
    return sendRedirect(event, `/login?next=${encodeURIComponent(event.path)}`, 302)
  }
  throw createError({ statusCode: 401, message: 'Sign in first' })
})

function page(event: Parameters<typeof setResponseStatus>[0], status: number, message: string) {
  setResponseStatus(event, status)
  setResponseHeaders(event, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  return LOGIN_PAGE(message)
}
