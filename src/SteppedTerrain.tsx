import { useEffect, useMemo } from 'react'
import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { Bvh } from '@react-three/drei'
import { contours } from 'd3-contour'
import { BANDS, type Terrain } from './terrain.ts'
import { WIDTH, bandColors, bandRange, yScale } from './scene.ts'

const MIN_RING_CELLS = 4

/** Max-pool by 2, so peaks survive the downsample. */
function downsample({ heights, size }: Terrain) {
  const n = size >> 1
  const out = new Array<number>(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * 2 * size + x * 2
      out[y * n + x] = Math.max(heights[i], heights[i + 1], heights[i + size], heights[i + size + 1])
    }
  return { values: out, n }
}

const area = (ring: number[][]) =>
  Math.abs(ring.reduce((sum, [x, y], i) => {
    const [px, py] = ring.at(i - 1)!
    return sum + px * y - x * py
  }, 0)) / 2

function slabs(t: Terrain) {
  const { values, n } = downsample(t)
  const contour = contours().size([n, n])
  // Shape is drawn in XY and rotated flat, which maps shape y to -z. Row 0 is north (-z).
  const point = ([x, y]: number[]) => new Vector2((x / n - 0.5) * WIDTH, -(y / n - 0.5) * WIDTH)
  return Array.from({ length: BANDS }, (_, i) => {
    const [lo, hi] = bandRange(t, i)
    const polygons = contour.contour(values, lo).coordinates
    const largest = Math.max(...polygons.map((p) => area(p[0])))
    const shapes = polygons
      .filter(([outer]) => area(outer) >= Math.min(MIN_RING_CELLS, largest))
      .map(([outer, ...holes]) => {
        const shape = new Shape(outer.map(point))
        shape.holes = holes.filter((h) => area(h) >= MIN_RING_CELLS).map((h) => new Path(h.map(point)))
        return shape
      })
    return new ExtrudeGeometry(shapes, { depth: (hi - lo) * yScale(t), bevelEnabled: false }).rotateX(-Math.PI / 2)
  })
}

type Props = {
  terrain: Terrain; hidden: ReadonlySet<number>; gap: number
  onPointerMove: (e: ThreeEvent<PointerEvent>) => void; onPointerOut: () => void
}

export default function SteppedTerrain({ terrain, hidden, gap, onPointerMove, onPointerOut }: Props) {
  const geometries = useMemo(() => slabs(terrain), [terrain])
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])

  return (
    <Bvh firstHitOnly>
      {geometries.map((g, i) => (
        <mesh
          key={g.uuid}
          geometry={g}
          visible={!hidden.has(i)}
          position-y={(bandRange(terrain, i)[0] - terrain.min) * yScale(terrain) + i * gap}
          onPointerMove={hidden.has(i) ? undefined : onPointerMove}
          onPointerOut={onPointerOut}
        >
          <meshStandardMaterial attach="material-0" color={bandColors[i]} roughness={0.9} />
          <meshStandardMaterial attach="material-1" color={bandColors[i]} roughness={0.9} />
        </mesh>
      ))}
    </Bvh>
  )
}
