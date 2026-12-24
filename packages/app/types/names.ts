// The name bank: names as they stand in old parish records, and a check for
// names that look or sound like one that's already taken.

export const FIRST_NAMES = 'Abel Achsah Agnes Alditha Alban Amice Ambrose Anstice Aphra Asa Aveline Avice Barnaby Bartholomew Beatrix Benedicta Bennet Bess Blaise Bridget Cecily Chad Christian Clemence Clement Comfort Constance Crispin Cuthbert Damaris Deliverance Denzil Desire Dorcas Dunstan Ebbot Edith Edmund Eleazar Ellis Emmot Enoch Esdras Etheldred Eustace Everard Faith Felice Fulk Gamaliel Gervase Gilbert Giles Godfrey Goodeth Grace Griffith Grissel Guy Hamo Hawise Hepzibah Hester Hilary Honor Hopestill Hugh Humility Humphrey Idony Ingram Isolde Jacomine Jasper Jennet Jerome Joan Joscelin Joyce Juliana Keziah Kit Lambert Laurence Lettice Lucas Mabel Magnus Margery Marmaduke Martha Matilda Maudlin Mercy Merrill Miles Millicent Mordecai Nab Nathaniel Nicholas Obadiah Olave Osbert Osmund Oswin Parnell Patience Pentecost Perkin Petronel Philippa Piers Prudence Quintin Rafe Randal Remember Reynold Richenda Roger Rowland Sabina Sampson Scholastica Sibyl Silence Simon Solomon Swithin Tace Tamsin Temperance Thankful Theobald Theophilus Thurstan Tobias Tristram Unity Urban Ursula Valentine Walter Warin Wilfrid Winifred Wymond Zachary Zipporah'.split(' ')
export const LAST_NAMES = 'Arkwright Ashdown Barrow Birdsall Blackthorn Bramble Brewer Buckle Burnaby Chandler Cobbold Cooper Coppinger Cordwainer Crabtree Crowe Dampier Dyer Fairweather Farrow Fenwick Fletcher Forge Fuller Garland Glover Gotobed Greenleaf Hale Harbottle Hawthorn Hayward Hobday Holloway Inkpen Jessop Kettle Kindred Lackland Larkin Lightfoot Longstaff Makepeace Marsh Merriweather Midwinter Mudd Nettle Nightingale Oakes Orchard Paternoster Penhallow Pepper Pettibone Pickersgill Pike Quill Rainbird Redfern Rook Sallow Saltmarsh Sexton Shepherd Slaughter Sparrow Starling Strange Tallow Tanner Thatcher Thistlewood Tidewell Toller Turnbull Underhill Vane Wainwright Wakefield Webb Wheelwright Whitlock Wildgoose Winterbourne Woodruff Wren Yarrow'.split(' ')

const TITLES = /^(?:the|a|an|old|young|captain|sir|lady|lord|dame|sister|brother|mother|father|doctor|dr|mr|mrs|miss|master|mistress|aunt|uncle|widow|professor|madame?|king|queen|prince|princess|ser|admiral|sergeant|commander)\.?$/i
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z\s-]/g, '')
/** The part people are called by */
export const calledBy = (name: string): string => plain(name).split(/[\s-]+/).find(w => w && !TITLES.test(w)) ?? ''

/** What to call someone where there's little room: "Ada", but "Captain Brine" and "The Hush" */
export function firstName(name: string): string {
  const words = name.trim().split(/\s+/)
  const n = words.findIndex(w => !TITLES.test(w))
  return words.slice(0, n + 1).join(' ') || name
}

/** Roughly how it sounds: same-sounding letters written one way, vowels after the first dropped */
function sound(word: string): string {
  const s = word.replace(/ph/g, 'f').replace(/[ck]h?|q/g, 'k').replace(/[sz]h?/g, 's').replace(/th|d/g, 't').replace(/wh/g, 'w').replace(/g(?=[ei])|j/g, 'j').replace(/y/g, 'i').replace(/v/g, 'f').replace(/h/g, '')
  return (/^[aeiou]/.test(s) ? 'a' : s[0] ?? '') + s.slice(1).replace(/[aeiou]/g, '').replace(/(.)\1+/g, '$1')
}
/** Letters to change to turn one into the other */
function steps(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

/** Aldous and Aldith, Odo and Udo, Odo and Ivo: too close to keep apart at the table */
export function echoes(a: string, b: string): boolean {
  const [x, y] = [calledBy(a), calledBy(b)]
  if (!x || !y) return false
  if (x === y) return true
  const [short, long] = [Math.min(x.length, y.length), Math.max(x.length, y.length)]
  const off = steps(x, y)
  if (off <= 1 && short >= 3) return true
  if (off <= 2 && short >= 6) return true
  // Tiny names that open on a vowel and end alike blur together
  if (long <= 3 && x.at(-1) === y.at(-1) && /^[aeiou]/.test(x) && /^[aeiou]/.test(y)) return true
  if (short >= 4 && x.slice(0, 3) === y.slice(0, 3)) return true
  return short >= 4 && sound(x).length >= 3 && sound(x) === sound(y)
}
/** Names already taken that this one echoes */
export const echoesOf = (name: string, taken: string[]): string[] => taken.filter(t => echoes(name, t))

/** Some names from the bank that echo nobody, picked with `random` (0..1) */
export function freshNames(taken: string[], count: number, random: () => number = Math.random): string[] {
  const free = FIRST_NAMES.filter(n => !echoesOf(n, taken).length)
  const out: string[] = []
  while (out.length < count && free.length) {
    const first = free.splice(Math.floor(random() * free.length), 1)[0]!
    // Nor each other: they may all be used
    if (out.some(o => echoes(o, first))) continue
    const last = LAST_NAMES[Math.floor(random() * LAST_NAMES.length)]!
    out.push(`${first} ${last}`)
  }
  return out
}
