// Downloads AWS Terrain Tiles and writes public/terrain/<id>.{bin,json}. Run: npm run bake [id...]
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { mountains, type Mountain } from '../src/mountains.ts'
import { decodeTerrarium, metresPerPixel, type Meta } from '../src/terrain.ts'

const SIZE = 512
const OUT = new URL('../public/terrain/', import.meta.url)

async function tile(z: number, x: number, y: number, sources: Set<string>, tries = 4): Promise<PNG> {
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
    for (const s of res.headers.get('x-amz-meta-x-imagery-sources')?.split(',') ?? []) sources.add(s.trim().split('/')[0])
    return PNG.sync.read(Buffer.from(await res.arrayBuffer()))
  } catch (e) {
    if (tries <= 1) throw e // S3 drops the odd connection
    return tile(z, x, y, sources, tries - 1)
  }
}

async function bake(m: Mountain) {
  const metres = m.sizeKm * 1000
  const zoom = Math.min(13, Math.ceil(Math.log2(metresPerPixel(m.lat, 0) / (metres / SIZE))))
  const world = 256 * 2 ** zoom
  const rad = (m.lat * Math.PI) / 180
  const cx = ((m.lon + 180) / 360) * world
  const cy = ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * world
  const span = metres / metresPerPixel(m.lat, zoom) // crop width in source pixels
  const x0 = cx - span / 2, y0 = cy - span / 2

  const sources = new Set<string>()
  const tiles = new Map<string, Promise<PNG>>()
  for (let ty = Math.floor((y0 - 1) / 256); ty <= Math.floor((y0 + span + 1) / 256); ty++)
    for (let tx = Math.floor((x0 - 1) / 256); tx <= Math.floor((x0 + span + 1) / 256); tx++)
      tiles.set(`${tx},${ty}`, tile(zoom, tx, ty, sources))
  const png = new Map(await Promise.all([...tiles].map(async ([k, p]) => [k, await p] as const)))

  const pixel = (x: number, y: number) => {
    const t = png.get(`${Math.floor(x / 256)},${Math.floor(y / 256)}`)!
    const i = ((y % 256) * 256 + (x % 256)) * 4
    return decodeTerrarium(t.data[i], t.data[i + 1], t.data[i + 2])
  }

  const heights = new Int16Array(SIZE * SIZE)
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const x = x0 + ((col + 0.5) / SIZE) * span - 0.5
      const y = y0 + ((row + 0.5) / SIZE) * span - 0.5
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
      heights[row * SIZE + col] = Math.round(
        (pixel(ix, iy) * (1 - fx) + pixel(ix + 1, iy) * fx) * (1 - fy) +
          (pixel(ix, iy + 1) * (1 - fx) + pixel(ix + 1, iy + 1) * fx) * fy,
      )
    }

  // Summit: highest sample within 500 m of the configured coordinates.
  const metresPerSample = metres / SIZE
  const radius = 500 / metresPerSample
  let min = Infinity, max = -Infinity, best = -Infinity
  let summit: Meta['summit'] = [SIZE / 2, SIZE / 2]
  heights.forEach((h, i) => {
    const col = i % SIZE, row = Math.floor(i / SIZE)
    min = Math.min(min, h)
    max = Math.max(max, h)
    if (h > best && Math.hypot(col - SIZE / 2, row - SIZE / 2) <= radius) {
      best = h
      summit = [col, row]
    }
  })

  const meta: Meta = { size: SIZE, min, max, metresPerSample, summit }
  writeFileSync(new URL(`${m.id}.bin`, OUT), Buffer.from(heights.buffer))
  writeFileSync(new URL(`${m.id}.json`, OUT), JSON.stringify(meta))
  console.log(`${m.id}: z${zoom} min ${min} max ${max} summit ${best} (official ${m.height}) sources ${[...sources].join(' ')}`)
}

const only = process.argv.slice(2)
for (const m of mountains) if (!only.length || only.includes(m.id)) await bake(m)
