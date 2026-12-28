/** Without accents and capitals, so "Selune" finds "Selûne" */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036F]/g, '').toLowerCase()

/** What a name is filed under: "The Hollow King" is under H, like in a library */
const filed = (name: string) => name.trim().replace(/^the\s+(?=\S)/i, '')

/** A to Z; two that are filed alike keep their full names in order */
export const byName = (a: string, b: string) => filed(a).localeCompare(filed(b), undefined, { numeric: true }) || a.localeCompare(b)

/** Every typed word is somewhere in the text, in any order */
export function finds(text: string, typed: string | null | undefined) {
  const all = plain(text)
  return plain(typed ?? '').split(/\s+/).every(word => all.includes(word))
}
