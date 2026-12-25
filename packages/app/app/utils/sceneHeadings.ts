const bare = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/^\s*the\s+/, '').replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "THE GILDED EEL" is the place called "Gilded Eel" */
export const samePlace = (a: string, b: string): boolean => bare(a) !== '' && bare(a) === bare(b)

/** "IF ADA TALKS" → "If Ada talks": capitals only where a sentence has them. Headings that aren't shouted stay as typed. */
export function headingCase(heading: string, names: Iterable<string> = []): string {
  if (heading !== heading.toUpperCase() || heading === heading.toLowerCase()) return heading
  let out = heading.toLowerCase().replace(/\p{L}/u, c => c.toUpperCase())
  for (const name of names) {
    const at = ` ${out.toLowerCase()} `.search(new RegExp(`(?<![\\p{L}\\p{N}])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u'))
    if (at > 0) out = out.slice(0, at - 1) + name + out.slice(at - 1 + name.length)
  }
  return out
}

/**
 * A scene's title without the filing marks some DMs put in front, for showing only:
 * "S9 · LF: The Gilded Eel (tavern)" → "The Gilded Eel" + "Tavern", "S9 · (if they go) The mill" → "The mill" + "If they go"
 */
export function sceneTitle(raw: string): { title: string, note: string } {
  const notes: string[] = []
  const keep = (n: string) => {
    notes.push(capital(n))
    return ''
  }
  const title = raw.replace(/^S(?:ession )?\d+\s*[·:|-]\s*/i, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/^\(([^)]+)\)\s*/, (_, n: string) => keep(n))
    .replace(/^[A-Z]{2,3}:\s*/, '')
    .replace(/\s*\(([^)]+)\)$/, (_, n: string) => keep(n)).trim()
  return title ? { title, note: notes.join(' · ') } : { title: raw, note: '' }
}
