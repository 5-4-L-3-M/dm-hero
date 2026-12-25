import { describe, it, expect } from 'vitest'
import { bearerOk, createGuard, displayKey, newSession, onlineLock, safeNext, sessionOk, type OnlineLock } from '../../server/utils/onlineLogin'

const password = 'a long enough password'
const key = 'k'.repeat(32)
const lock = () => onlineLock({ DM_HERO_PASSWORD: password, DM_HERO_KEY: key }) as OnlineLock

describe('when there is a lock', () => {
  it('leaves the desktop app alone', () => expect(onlineLock({})).toBeNull())
  it('stays shut online without a proper password or with a weak key', () => {
    expect(onlineLock({ DM_HERO_ONLINE: '1' })).toBe('unset')
    expect(onlineLock({ DM_HERO_PASSWORD: 'short' })).toBe('unset')
    expect(onlineLock({ DM_HERO_PASSWORD: password, DM_HERO_KEY: 'weak' })).toBe('unset')
  })
})

describe('staying signed in', () => {
  it('works until it runs out, and not when changed by hand', () => {
    const { value, maxAge } = newSession(lock(), 1000)
    expect(sessionOk(lock(), value, 2000)).toBe(true)
    expect(sessionOk(lock(), value, 1000 + maxAge * 1000 + 1)).toBe(false)
    expect(sessionOk(lock(), `9${value}`, 2000)).toBe(false)
    expect(sessionOk(lock(), undefined)).toBe(false)
  })
  it('ends for everyone when the password changes', () => {
    const { value } = newSession(lock())
    expect(sessionOk(onlineLock({ DM_HERO_PASSWORD: 'another long password' }) as OnlineLock, value)).toBe(false)
  })
})

describe('keys', () => {
  it('lets the connector in with its own key only', () => {
    expect(bearerOk(lock(), `Bearer ${key}`)).toBe(true)
    expect(bearerOk(lock(), `Bearer ${displayKey(lock())}`)).toBe(false)
    expect(bearerOk(onlineLock({ DM_HERO_PASSWORD: password }) as OnlineLock, 'Bearer ')).toBe(false)
  })
})

it('only goes on to pages of this site', () => {
  expect(safeNext('/npcs?id=3')).toBe('/npcs?id=3')
  for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', undefined]) expect(safeNext(bad)).toBe('/')
})

it('stops guessing after too many misses, for a while', () => {
  const guard = createGuard(2, 1000)
  guard.miss(0)
  expect(guard.closed(1)).toBe(false)
  guard.miss(1)
  expect(guard.closed(2)).toBe(true)
  expect(guard.closed(1500)).toBe(false)
})
