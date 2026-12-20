export const BANDS = 12

export type Meta = {
  size: number // samples per side
  min: number
  max: number
  metresPerSample: number
  summit: [col: number, row: number]
}
export type Terrain = Meta & { heights: Int16Array }

export const decodeTerrarium = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768

/** Web Mercator ground metres per pixel for 256px tiles. */
export const metresPerPixel = (lat: number, zoom: number) =>
  (156543.034 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom

export const bandStep = (m: Meta) => (m.max - m.min) / BANDS

export const bandOf = (m: Meta, h: number) =>
  Math.max(0, Math.min(BANDS - 1, Math.floor((h - m.min) / bandStep(m))))

/** Bilinear elevation at u (west to east) and v (north to south), both 0..1. */
export function sample({ heights, size }: Pick<Terrain, 'heights' | 'size'>, u: number, v: number) {
  const clamp = (t: number) => Math.max(0, Math.min(size - 1, t * (size - 1)))
  const x = clamp(u), y = clamp(v)
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const x1 = Math.min(x0 + 1, size - 1), y1 = Math.min(y0 + 1, size - 1)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const at = (i: number, j: number) => heights[j * size + i]
  return lerp(lerp(at(x0, y0), at(x1, y0), x - x0), lerp(at(x0, y1), at(x1, y1), x - x0), y - y0)
}

export async function loadTerrain(id: string, signal: AbortSignal): Promise<Terrain> {
  const get = async (file: string) => {
    const res = await fetch(`${import.meta.env.BASE_URL}terrain/${file}`, { signal })
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`)
    return res
  }
  const [meta, bin] = await Promise.all([
    get(`${id}.json`).then((r) => r.json() as Promise<Meta>),
    get(`${id}.bin`).then((r) => r.arrayBuffer()),
  ])
  if (bin.byteLength !== meta.size ** 2 * 2) throw new Error(`${id}: terrain file is truncated`)
  return { ...meta, heights: new Int16Array(bin) }
}
