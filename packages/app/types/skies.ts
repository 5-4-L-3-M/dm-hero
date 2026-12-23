// Little skies: one small drawing per kind of weather and time of day. Plain SVG
// text, because the app and the OBS pages (without the app's code) both show them.
// Each drawing has a painted layer (shown when lit) and an outline (always there).

const CLOUD = 'M6 18 A5.5 5.5 0 0 1 6.5 7 A8 8 0 0 1 21.5 8.5 A4.8 4.8 0 0 1 21.5 18 Z'
const BOLT = 'M35 22 L27 32 H32 L29 41 L39 29 H34 L37 22 Z'
const MOON = 'M37 9 A12 12 0 1 0 45 28 A13 13 0 0 1 37 9 Z'
const HILLS = 'M0 37 Q16 28 32 34 T64 31 V46 H0 Z'

interface Shape { d: string, fill?: string, at?: string, line?: false }
const cloud = (x: number, y: number, s: number, fill = '#eef2f7'): Shape => ({ d: CLOUD, fill, at: `translate(${x} ${y}) scale(${s})` })
const ball = (x: number, y: number, r: number, fill?: string): Shape => ({ d: `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`, fill })
const rays = (x: number, y: number, r: number, from = 0, to = 360): Shape => {
  let d = ''
  for (let a = from; a < to; a += 45) {
    const [c, s] = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]
    d += `M${(x + c * (r + 3)).toFixed(1)} ${(y + s * (r + 3)).toFixed(1)} L${(x + c * (r + 6)).toFixed(1)} ${(y + s * (r + 6)).toFixed(1)} `
  }
  return { d }
}
const sun = (x: number, y: number, r: number): Shape[] => [ball(x, y, r, '#ffdc5e'), rays(x, y, r)]
const drops = (at: number[][], dx: number, dy: number): Shape => ({ d: at.map(([x, y]) => `M${x} ${y} l${dx} ${dy}`).join(' ') })
const flakes = (at: number[][], r = 2.2): Shape => ({ d: at.map(([x, y]) => `M${x! - r} ${y} h${r * 2} M${x} ${y! - r} v${r * 2}`).join(' ') })
const stars = (at: number[][], r = 2.4): Shape => ({ d: at.map(([x, y]) => `M${x} ${y! - r} L${x! + r * 0.3} ${y! - r * 0.3} L${x! + r} ${y} L${x! + r * 0.3} ${y! + r * 0.3} L${x} ${y! + r} L${x! - r * 0.3} ${y! + r * 0.3} L${x! - r} ${y} L${x! - r * 0.3} ${y! - r * 0.3} Z`).join(' '), fill: '#fff6cf' })
const hills = (fill: string): Shape => ({ d: HILLS, fill })

const DRAWN: Record<string, Shape[]> = {
  sunny: sun(32, 22, 9),
  partlyCloudy: [...sun(25, 16, 7), cloud(22, 14, 1.15)],
  cloudy: [cloud(8, 5, 1, '#cfd7e0'), cloud(23, 13, 1.25)],
  rain: [cloud(15, 3, 1.25), drops([[23, 30], [31, 30], [39, 30], [27, 36], [35, 36]], -2, 4)],
  heavyRain: [cloud(5, 2, 1, '#b7c2cf'), cloud(18, 2, 1.35, '#cbd4de'), drops([[15, 28], [22, 29], [29, 30], [36, 30], [43, 30], [50, 28], [18, 35], [26, 36], [33, 36], [40, 36]], -3, 6)],
  thunderstorm: [cloud(14, 1, 1.35, '#c9c3dd'), { d: BOLT, fill: '#ffdc5e' }, drops([[21, 31], [46, 31]], -2, 5)],
  snow: [cloud(15, 3, 1.25), flakes([[22, 32], [32, 35], [42, 32]])],
  heavySnow: [cloud(5, 2, 1, '#dfe8ef'), cloud(18, 2, 1.3), flakes([[13, 29], [22, 32], [31, 30], [40, 33], [50, 29], [18, 39], [35, 39], [46, 40]])],
  fog: [cloud(16, 1, 1.15, '#dfe4e8'), { d: 'M9 27 q6 -4 12 0 t12 0 t12 0 t10 0 M14 33 q6 -4 12 0 t12 0 t12 0 M9 39 q6 -4 12 0 t12 0 t12 0 t10 0' }],
  windy: [{ d: 'M8 18 H36 a5.5 5.5 0 1 0 -5.5 -5.5 M8 25 H47 a5 5 0 1 1 -5 5 M14 32 H31 a4 4 0 1 1 -4 4' }],
  hail: [cloud(15, 2, 1.3), ball(22, 32, 2.4, '#f4fbff'), ball(32, 36, 2.4, '#f4fbff'), ball(42, 31, 2.4, '#f4fbff')],
  // Not on the list from the start: drawings for weather of the DM's own
  ash: [cloud(14, 2, 1.35, '#8d8580'), { d: 'M20 30 l2 2 M28 33 l-2 2 M36 29 l2 2 M44 33 l-2 2 M24 39 l-2 1 M39 38 l2 2' }, ball(32, 38, 1.4, '#ff8a4c'), ball(47, 28, 1.2, '#ff8a4c')],
  sandstorm: [{ d: 'M0 46 V38 Q14 30 28 37 T64 33 V46 Z', fill: '#e2bd7c' }, { d: 'M8 12 q8 -5 16 0 t16 0 t15 0 M4 19 q8 -5 16 0 t16 0 t16 0 M12 26 q8 -5 16 0 t16 0 t14 0' }],
  aurora: [{ d: 'M8 30 Q14 10 22 18 T38 14 T56 8 V22 Q48 20 40 28 T24 31 T8 40 Z', fill: '#8df0c4' }, { d: 'M16 17 V32 M24 19 V31 M33 17 V30 M42 13 V26 M50 10 V22' }, stars([[12, 9], [35, 7]])],
  magicStorm: [cloud(14, 2, 1.35, '#d9c2f2'), stars([[22, 33], [33, 37], [43, 32]], 4)],
  bloodMoon: [ball(32, 21, 12, '#e4574c'), { d: 'M26 17 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0 M34 26 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 M36 15 v.1 M28 27 v.1' }],
  eclipse: [ball(32, 22, 10, '#22202c'), rays(32, 22, 10)],
  dawn: [ball(32, 34, 9, '#ffc46b'), rays(32, 34, 9, 180, 361), hills('#7d6a86')],
  morning: [...sun(18, 20, 7), cloud(34, 6, 0.8), hills('#8fb585')],
  midday: [...sun(32, 14, 7), hills('#8fb585')],
  afternoon: [...sun(47, 18, 7), cloud(9, 9, 0.8), hills('#b79a6a')],
  dusk: [ball(46, 32, 8, '#ff9a62'), stars([[14, 11], [27, 17]]), hills('#5b4a72')],
  night: [{ d: MOON, fill: '#fff2c4' }, stars([[14, 12], [20, 25], [54, 13]]), hills('#2c3a63')],
}
/** Every drawing there is, weather first */
export const SKIES = Object.keys(DRAWN)

const layer = (shapes: Shape[], lines: boolean) => shapes.map(s => (lines
  ? `<path d="${s.d}"${s.at ? ` transform="${s.at}"` : ''} vector-effect="non-scaling-stroke"/>`
  : s.fill ? `<path d="${s.d}"${s.at ? ` transform="${s.at}"` : ''} fill="${s.fill}"/>` : '')).join('')

/** The drawing's inside, for an <svg viewBox="0 0 64 46"> */
export function skyArt(key: string): { paint: string, lines: string } {
  const shapes = DRAWN[key] ?? DRAWN.cloudy!
  return { paint: layer(shapes, false), lines: layer(shapes, true) }
}
