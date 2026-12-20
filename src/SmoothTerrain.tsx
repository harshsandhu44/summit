import { useEffect, useLayoutEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshStandardMaterial, PlaneGeometry } from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { Bvh } from '@react-three/drei'
import { BANDS, bandStep, type Terrain } from './terrain.ts'
import { HIDDEN_COLOR, WIDTH, bandColors, contourInterval, yScale } from './scene.ts'

function surface(t: Terrain) {
  const geo = new PlaneGeometry(WIDTH, WIDTH, t.size - 1, t.size - 1).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const s = yScale(t)
  for (let i = 0; i < pos.count; i++) pos.setY(i, (t.heights[i] - t.min) * s)
  geo.computeVertexNormals()
  return geo
}

/** Vertical walls from the edge of the surface down to the plinth. */
function skirt(t: Terrain) {
  const n = t.size, s = yScale(t), half = WIDTH / 2
  const at = (i: number) => (i / (n - 1)) * WIDTH - half
  // each side: k runs along the edge, returns [x, z, height index]
  const sides = [
    (k: number) => [at(k), -half, k],
    (k: number) => [half, at(k), k * n + n - 1],
    (k: number) => [at(n - 1 - k), half, (n - 1) * n + n - 1 - k],
    (k: number) => [-half, at(n - 1 - k), (n - 1 - k) * n],
  ]
  const verts: number[] = []
  for (const side of sides)
    for (let k = 0; k < n - 1; k++) {
      const [ax, az, ai] = side(k), [bx, bz, bi] = side(k + 1)
      const ay = (t.heights[ai] - t.min) * s, by = (t.heights[bi] - t.min) * s
      verts.push(ax, ay, az, ax, 0, az, bx, by, bz, bx, by, bz, ax, 0, az, bx, 0, bz)
    }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3))
  geo.computeVertexNormals()
  return geo
}

type Props = { terrain: Terrain; hidden: ReadonlySet<number>; onPointerMove: (e: ThreeEvent<PointerEvent>) => void; onPointerOut: () => void }

export default function SmoothTerrain({ terrain, hidden, onPointerMove, onPointerOut }: Props) {
  const geometries = useMemo(() => [surface(terrain), skirt(terrain)], [terrain])
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])

  const { material, uniforms } = useMemo(() => {
    const uniforms = {
      uColors: { value: Array.from({ length: BANDS }, () => new Color()) },
      uScale: { value: 1 },
      uStep: { value: 1 },
      uInterval: { value: 100 },
      uMin: { value: 0 },
    }
    const material = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vY;
          uniform vec3 uColors[${BANDS}];
          uniform float uScale, uStep, uInterval, uMin;`,
        )
        .replace(
          '#include <color_fragment>',
          `float above = vY / uScale;
          diffuseColor.rgb = uColors[clamp(int(above / uStep), 0, ${BANDS - 1})];
          float c = (above + uMin) / uInterval;
          float d = abs(fract(c - 0.5) - 0.5) / fwidth(c);
          diffuseColor.rgb *= mix(0.6, 1.0, clamp(d, 0.0, 1.0));`,
        )
    }
    return { material, uniforms }
  }, [])
  useEffect(() => () => material.dispose(), [material])

  useLayoutEffect(() => {
    uniforms.uScale.value = yScale(terrain)
    uniforms.uStep.value = bandStep(terrain)
    uniforms.uInterval.value = contourInterval(terrain)
    uniforms.uMin.value = terrain.min
    uniforms.uColors.value.forEach((c, i) => c.set(hidden.has(i) ? HIDDEN_COLOR : bandColors[i]))
  }, [terrain, hidden, uniforms])

  return (
    <Bvh firstHitOnly>
      {geometries.map((g) => (
        <mesh key={g.uuid} geometry={g} material={material} onPointerMove={onPointerMove} onPointerOut={onPointerOut} />
      ))}
    </Bvh>
  )
}
