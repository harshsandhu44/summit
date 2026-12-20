import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bandOf, decodeTerrarium, metresPerPixel, sample } from './terrain.ts'

test('terrarium decode', () => {
  assert.equal(decodeTerrarium(128, 0, 0), 0)
  assert.equal(decodeTerrarium(162, 145, 128), 8849.5)
})

test('mercator scale shrinks with latitude', () => {
  assert.ok(Math.abs(metresPerPixel(60, 10) - metresPerPixel(0, 10) / 2) < 1e-9)
})

test('bands clamp at both ends', () => {
  const m = { size: 2, min: 1000, max: 2200, metresPerSample: 1, summit: [0, 0] as [number, number] }
  assert.deepEqual([999, 1000, 1100, 2200].map((h) => bandOf(m, h)), [0, 0, 1, 11])
})

test('bilinear sample: u is east, v is south', () => {
  const g = { size: 2, heights: Int16Array.from([0, 10, 20, 30]) }
  assert.equal(sample(g, 1, 0), 10)
  assert.equal(sample(g, 0, 1), 20)
  assert.equal(sample(g, 0.5, 0.5), 15)
})
