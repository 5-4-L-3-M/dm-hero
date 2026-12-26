import type { CombatResources } from './encounter'
import { applyHpChange, type PartyStatusEntry } from './party-status'

type Rester = Pick<PartyStatusEntry, 'max_hp' | 'current_hp' | 'temp_hp' | 'resources'>
export type RestPatch = Partial<Pick<PartyStatusEntry, 'current_hp' | 'temp_hp' | 'resources'>>

const copy = (r: CombatResources): CombatResources => ({
  slots: Object.fromEntries(Object.entries(r.slots).map(([k, v]) => [k, { ...v }])),
  uses: Object.fromEntries(Object.entries(r.uses).map(([k, v]) => [k, { ...v }])),
})
const isSpent = (r: CombatResources) => [...Object.values(r.slots), ...Object.values(r.uses)].some(v => v.used > 0)

/** What a long rest changes: full HP, no temp HP, every slot and use back. Conditions stay. Empty = already rested */
export function longRestPatch(pc: Rester): RestPatch {
  const out: RestPatch = {}
  if (pc.max_hp && ((pc.current_hp ?? pc.max_hp) !== pc.max_hp || pc.temp_hp)) Object.assign(out, { current_hp: pc.max_hp, temp_hp: 0 })
  if (isSpent(pc.resources)) {
    out.resources = copy(pc.resources)
    for (const v of [...Object.values(out.resources.slots), ...Object.values(out.resources.uses)]) v.used = 0
  }
  return out
}

/** What a short rest changes: HP rolled on hit dice, and how many of each use come back */
export function shortRestPatch(pc: Rester, heal: number, back: Record<string, number>): RestPatch {
  const out: RestPatch = {}
  const hp = heal > 0 ? applyHpChange(pc, Math.round(heal)) : null
  if (hp && hp.current_hp !== (pc.current_hp ?? pc.max_hp)) out.current_hp = hp.current_hp
  const resources = copy(pc.resources)
  let changed = false
  for (const [name, n] of Object.entries(back)) {
    const use = resources.uses[name]
    if (!use || n <= 0 || !use.used) continue
    use.used = Math.max(0, use.used - n)
    changed = true
  }
  if (changed) out.resources = resources
  return out
}

/** The values a rest is about to change, as they are now: putting these back undoes it */
export function beforeRest(pc: Rester, patch: RestPatch): RestPatch {
  const out: RestPatch = {}
  if (patch.current_hp !== undefined) out.current_hp = pc.current_hp ?? pc.max_hp
  if (patch.temp_hp !== undefined) out.temp_hp = pc.temp_hp
  if (patch.resources) out.resources = copy(pc.resources)
  return out
}

const flat = (r: CombatResources) => [r.slots, r.uses].flatMap(l => Object.entries(l).map(([k, v]) => `${k}:${v.used}/${v.max}`)).sort().join('|')
/** Still exactly as the rest left them: only then is undoing safe */
export function sameAsRest(pc: Rester, patch: RestPatch): boolean {
  return (patch.current_hp === undefined || pc.current_hp === patch.current_hp)
    && (patch.temp_hp === undefined || pc.temp_hp === patch.temp_hp)
    && (!patch.resources || flat(pc.resources) === flat(patch.resources))
}
