import { useTheme } from 'vuetify'

/** "#e9b949" → lightness 0..1, chroma 0..~0.3, hue in degrees (OKLCH) */
function toLch(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI]
}

/** A fixed colour in the theme's own tone: keeps its hue, takes the lightness and strength of the theme's main colour */
export function themed(color: string, primary: string): string {
  const [l, c, h] = toLch(color)
  const [tl, tc] = toLch(primary)
  // Its own lightness still counts a little, so rain and heavy rain stay apart
  const light = Math.min(0.92, Math.max(0.35, tl + (l - 0.7) * 0.35))
  const strength = Math.min(1.25, Math.max(0.45, tc / 0.13))
  return `oklch(${light.toFixed(3)} ${(c * strength).toFixed(3)} ${h.toFixed(1)})`
}

export function useThemeTone() {
  const theme = useTheme()
  return (color: string) => themed(color, String(theme.current.value.colors.primary))
}
