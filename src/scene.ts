import { Color } from 'three'
import { BANDS, bandStep, type Terrain } from './terrain.ts'

export const WIDTH = 10 // terrain side in scene units
export const EXAGGERATION = 1 // vertical; 1 = true scale

/** Scene units per metre of elevation. */
export const yScale = (t: Terrain) => (WIDTH / (t.size * t.metresPerSample)) * EXAGGERATION

export const contourInterval = (t: Terrain) => (t.max - t.min > 3000 ? 200 : 100)

export const bandRange = (t: Terrain, i: number) =>
  [t.min + i * bandStep(t), t.min + (i + 1) * bandStep(t)] as const

// valley moss, scrub, scree, rock, snow
const stops = ['#24382f', '#46604a', '#7d8460', '#8f7a5c', '#77716c', '#a6aaad', '#f1f3f4']

export const bandColors = Array.from({ length: BANDS }, (_, i) => {
  const t = (i / (BANDS - 1)) * (stops.length - 1)
  const k = Math.min(Math.floor(t), stops.length - 2)
  return `#${new Color(stops[k]).lerp(new Color(stops[k + 1]), t - k).getHexString()}`
})

export const HIDDEN_COLOR = '#2a2d31'
