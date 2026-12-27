import type { CastPick, SessionCast, StoryBeat } from '~~/types/story'

type Scene = Pick<StoryBeat, 'id' | 'entities'>

/**
 * Who's in the coming session: the people linked to its scenes themselves (not to those scenes' whole stories),
 * plus who the DM added, minus who they took off. Skipped scenes count: their people may still turn up. Taking someone off holds for the scenes
 * they were in: in a new scene they are back. Someone added stays as long as one of the scenes from then is planned.
 */
export function sessionPeople(scenes: Scene[], cast: SessionCast): number[] {
  const off = new Map(cast.off.map(p => [p.id, new Set(p.scenes)]))
  const ids = new Set<number>()
  for (const s of scenes) {
    for (const e of s.entities) if (e.type === 'NPC' && !off.get(e.id)?.has(s.id)) ids.add(e.id)
  }
  const now = new Set(scenes.map(s => s.id))
  for (const p of cast.add) if (!p.scenes.length || p.scenes.some(id => now.has(id))) ids.add(p.id)
  return [...ids]
}

/** The DM puts someone on the list or takes them off. Picks from sessions long gone drop out. */
export function setSessionPerson(cast: SessionCast, scenes: Scene[], id: number, on: boolean): SessionCast {
  const now = scenes.map(s => s.id)
  const current = (list: CastPick[]) => list.filter(p => p.id !== id && (!p.scenes.length || p.scenes.some(s => now.includes(s))))
  const next = { add: current(cast.add), off: current(cast.off) }
  if (on) {
    if (!sessionPeople(scenes, next).includes(id)) next.add.push({ id, scenes: now })
  }
  else {
    const theirs = scenes.filter(s => s.entities.some(e => e.type === 'NPC' && e.id === id)).map(s => s.id)
    if (theirs.length) next.off.push({ id, scenes: theirs })
  }
  return next
}
