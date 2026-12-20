import { useEffect, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Object3D, type PerspectiveCamera } from 'three'
import SmoothTerrain from './SmoothTerrain.tsx'
import SteppedTerrain from './SteppedTerrain.tsx'
import { mountains } from './mountains.ts'
import { BANDS, bandOf, loadTerrain, sample, type Terrain } from './terrain.ts'
import { WIDTH, bandColors, bandRange, contourInterval, yScale } from './scene.ts'

type View = 'smooth' | 'stepped'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const metres = (m: number) => `${Math.round(m).toLocaleString('en-US')} m`

function fromUrl() {
  const q = new URLSearchParams(location.search)
  return {
    id: mountains.find((m) => m.id === q.get('m'))?.id ?? mountains[0].id,
    view: (q.get('view') === 'stepped' ? 'stepped' : 'smooth') as View,
  }
}

/** Keeps a DOM label over a point in the scene. drei's <Html> loses its content under React 19. */
function Anchor({ position, label }: { position: [number, number, number]; label: RefObject<HTMLDivElement | null> }) {
  const ref = useRef<Object3D>(null)
  useFrame(({ camera, size }) => {
    if (!ref.current || !label.current) return
    camera.updateMatrixWorld()
    const p = ref.current.getWorldPosition(ref.current.userData.world ??= ref.current.position.clone()).project(camera)
    label.current.style.transform = `translate(${((p.x + 1) / 2) * size.width}px, ${((1 - p.y) / 2) * size.height}px)`
  })
  return <object3D ref={ref} position={position} />
}

/** Zooms out on narrow screens so the whole model stays in view. */
function FitWidth() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  useEffect(() => {
    camera.zoom = Math.min(1, aspect / 1.4)
    camera.updateProjectionMatrix()
  }, [camera, aspect])
  return null
}

export default function App() {
  const label = useRef<HTMLDivElement>(null)
  const [initial] = useState(fromUrl)
  const [id, setId] = useState(initial.id)
  const [view, setView] = useState<View>(initial.view)
  const [explode, setExplode] = useState(0)
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set())
  const [loaded, setLoaded] = useState<{ id: string; terrain: Terrain }>()
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [hover, setHover] = useState<number>()

  const mountain = mountains.find((m) => m.id === id)!
  const terrain = loaded?.id === id ? loaded.terrain : undefined

  useEffect(() => {
    history.replaceState(null, '', `?m=${id}&view=${view}`)
  }, [id, view])

  useEffect(() => {
    const abort = new AbortController()
    setError(undefined)
    setHover(undefined)
    loadTerrain(id, abort.signal)
      .then((t) => setLoaded({ id, terrain: t }))
      .catch((e: Error) => abort.signal.aborted || setError(e.message))
    return () => abort.abort()
  }, [id, attempt])

  const clearHover = () => setHover(undefined)
  const gap = explode * 0.35
  const shrink = view === 'stepped' ? 1 / (1 + explode * 0.45) : 1 // keeps the separated stack in frame

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    const p = e.object.worldToLocal(e.point.clone())
    setHover(sample(terrain!, p.x / WIDTH + 0.5, p.z / WIDTH + 0.5))
  }

  let summit: [number, number, number] | undefined
  if (terrain) {
    const [col, row] = terrain.summit
    const h = terrain.heights[row * terrain.size + col]
    const band = bandOf(terrain, h)
    const top = view === 'smooth' ? h : bandRange(terrain, band)[1]
    summit = [
      (col / (terrain.size - 1) - 0.5) * WIDTH,
      (top - terrain.min) * yScale(terrain) + (view === 'stepped' ? band * gap : 0),
      (row / (terrain.size - 1) - 0.5) * WIDTH,
    ]
  }

  const toggleBand = (i: number) => {
    const next = new Set(hidden)
    if (!next.delete(i)) next.add(i)
    setHidden(next)
  }

  return (
    <main>
      <div className="stage">
        <Canvas flat camera={{ position: [0, 8, 13], fov: 40 }} onPointerMissed={clearHover}>
          <FitWidth />
          <color attach="background" args={['#0d0e10']} />
          <hemisphereLight args={['#dfe6ee', '#1a1714', 1.3]} />
          <directionalLight position={[-6, 8, -4]} intensity={2.2} />
          <directionalLight position={[6, 3, 8]} intensity={0.5} />
          <group scale={shrink} position-y={-1.2 - (view === 'stepped' ? explode * 1.4 : 0)}>
            <mesh position-y={-0.26}>
              <boxGeometry args={[WIDTH + 0.3, 0.5, WIDTH + 0.3]} />
              <meshStandardMaterial color="#17191c" roughness={0.6} />
            </mesh>
            {terrain && view === 'smooth' && (
              <SmoothTerrain key={id} terrain={terrain} hidden={hidden} onPointerMove={onPointerMove} onPointerOut={clearHover} />
            )}
            {terrain && view === 'stepped' && (
              <SteppedTerrain key={id} terrain={terrain} hidden={hidden} gap={gap} onPointerMove={onPointerMove} onPointerOut={clearHover} />
            )}
            {summit && <Anchor position={summit} label={label} />}
          </group>
          <OrbitControls
            makeDefault
            enableDamping={!reducedMotion}
            enablePan={false}
            minDistance={4}
            maxDistance={30}
            maxPolarAngle={Math.PI * 0.49}
          />
        </Canvas>

        {terrain && (
          <div className="anchor" ref={label}>
            <div className="summit">
              <span>{mountain.name}</span>
            </div>
          </div>
        )}
        {!terrain && (
          <div className="status" role="status">
            {error ? (
              <>
                <p>Could not load {mountain.name}. {error}</p>
                <button onClick={() => setAttempt(attempt + 1)}>Try again</button>
              </>
            ) : (
              <p>Loading {mountain.name}</p>
            )}
          </div>
        )}
        {hover !== undefined && <output className="hover">{metres(hover)}</output>}
      </div>

      <aside className="panel left">
        <h1>{mountain.name}</h1>
        <dl>
          <div><dt>Height</dt><dd>{metres(mountain.height)}</dd></div>
          <div><dt>Range</dt><dd>{mountain.range}</dd></div>
          <div><dt>Country</dt><dd>{mountain.country}</dd></div>
          <div><dt>Model width</dt><dd>{mountain.sizeKm} km</dd></div>
        </dl>
        <nav aria-label="Mountains">
          {mountains.map((m) => (
            <button key={m.id} aria-pressed={m.id === id} onClick={() => setId(m.id)}>
              {m.name}
            </button>
          ))}
        </nav>
      </aside>

      <aside className="panel right">
        <div className="segmented" role="group" aria-label="View">
          {(['smooth', 'stepped'] as const).map((v) => (
            <button key={v} aria-pressed={v === view} onClick={() => { setView(v); setHover(undefined) }}>
              {v === 'smooth' ? 'Smooth' : 'Stepped'}
            </button>
          ))}
        </div>
        {view === 'stepped' && (
          <label className="explode">
            Separate layers
            <input type="range" min="0" max="1" step="0.01" value={explode} onChange={(e) => setExplode(+e.target.value)} />
          </label>
        )}
        <h2>Elevation layers</h2>
        <ul>
          {terrain &&
            Array.from({ length: BANDS }, (_, k) => BANDS - 1 - k).map((i) => (
              <li key={i}>
                <button aria-pressed={!hidden.has(i)} onClick={() => toggleBand(i)}>
                  <i style={{ background: bandColors[i] }} />
                  {Math.round(bandRange(terrain, i)[0])} to {metres(bandRange(terrain, i)[1])}
                </button>
              </li>
            ))}
        </ul>
        {terrain && view === 'smooth' && <p>Contour lines every {contourInterval(terrain)} m.</p>}
        <details>
          <summary>Terrain data credits</summary>
          <p>
            Mapzen Terrain Tiles. SRTM, 3DEP and GMTED2010 data courtesy of the U.S. Geological Survey. Produced using
            Copernicus data and information funded by the European Union - EU-DEM layers. ArcticDEM: DEM(s) were created
            from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and
            1542736.
          </p>
        </details>
      </aside>
    </main>
  )
}
