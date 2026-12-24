/** What a fight changes on the stream. Everything else stays the DM's to click. */
export type FightWhen = 'fight' | 'calm'
export interface SourceRule { scene: string, source: string, when: FightWhen }
export interface FightRules {
  /** Shown when a fight starts */
  fightScene: string | null
  /** Shown when it ends; without one it goes back to what was on before */
  calmScene: string | null
  sources: SourceRule[]
}

export const hasRules = (r: FightRules) => !!(r.fightScene || r.calmScene || r.sources.length)

/** What to do when a fight starts or ends */
export function fightChanges(rules: FightRules, fighting: boolean, current: string, before: string | null) {
  // Only leave the fight scene by itself if it's still on: the DM may have moved on already
  const back = current === rules.fightScene ? rules.calmScene ?? before : null
  const scene = fighting ? rules.fightScene : rules.fightScene ? back : rules.calmScene
  return {
    scene: scene && scene !== current ? scene : null,
    sources: rules.sources.map(s => ({ scene: s.scene, source: s.source, on: (s.when === 'fight') === fighting })),
  }
}

/** By hand, then only in fights, then only between them */
export const nextWhen = (w: FightWhen | null): FightWhen | null => (w === null ? 'fight' : w === 'fight' ? 'calm' : null)

export interface StreamPage { key: string, path: string, icon: string, width: number, height: number }
export const STREAM_PAGES: StreamPage[] = [
  { key: 'player', path: '/display/player', icon: 'mdi-bulletin-board', width: 1920, height: 1080 },
  { key: 'initiative', path: '/display/initiative', icon: 'mdi-sword-cross', width: 420, height: 900 },
  { key: 'log', path: '/display/log', icon: 'mdi-script-text-outline', width: 420, height: 600 },
  { key: 'world', path: '/display/world', icon: 'mdi-weather-partly-cloudy', width: 420, height: 300 },
  { key: 'party', path: '/display/party', icon: 'mdi-account-group', width: 1600, height: 200 },
]

/** Is this the page a browser source shows? Same page, campaign and board; look settings may differ. */
export function sameStreamPage(a: string, b: string): boolean {
  try {
    const [x, y] = [new URL(a), new URL(b)]
    const local = (h: string) => (h === 'localhost' ? '127.0.0.1' : h)
    return local(x.hostname) === local(y.hostname) && x.port === y.port && x.pathname === y.pathname
      && ['campaign', 'board'].every(k => (x.searchParams.get(k) ?? '') === (y.searchParams.get(k) ?? ''))
  }
  catch {
    return false
  }
}

const KIND_ICONS: [RegExp, string][] = [
  [/browser/, 'mdi-web'], [/dshow|v4l2|av_capture|camera/, 'mdi-video'], [/image|slideshow/, 'mdi-image'], [/text/, 'mdi-format-text'],
  [/monitor|display|screen/, 'mdi-monitor'], [/window|game/, 'mdi-application-outline'], [/wasapi|audio|pulse/, 'mdi-volume-high'],
  [/ffmpeg|media|vlc/, 'mdi-play-box-outline'], [/color/, 'mdi-palette'],
]
export const sourceIcon = (kind: string | null) => KIND_ICONS.find(([re]) => kind && re.test(kind))?.[1] ?? 'mdi-layers-outline'
