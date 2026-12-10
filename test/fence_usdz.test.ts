// The sample the engine exported: run R1 of a wood privacy fence, Cedar stain of Natural and Cedar stain.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { FenceUsdz, pathOf } from '../src/fence_usdz.ts'

const sample = () => FenceUsdz.fromBytes(new Uint8Array(readFileSync(new URL('../public/models/fence_colors.usdz', import.meta.url))))

function colorsOf(model: THREE.Object3D): Set<string> {
  const colors = new Set<string>()
  model.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) colors.add((mesh.material as THREE.MeshStandardMaterial).color.getHexString())
  })
  return colors
}

test('a run offers its colours, labelled as 2D names them', () => {
  const [set, ...rest] = sample().sets
  assert.equal(rest.length, 0)
  assert.equal(set.name, 'R1_color')
  assert.equal(set.label, 'R1 color')
  assert.match(set.ownerPath, /^\/Root\/scene\/F_[^/]+\/R1$/)
  assert.deepEqual(set.options.map((o) => o.label).sort(), ['Cedar stain', 'Natural'])
  assert.equal(set.fileSelection, 'Cedar_stain')
})

test('each option shows the colour it paints', () => {
  const swatches = Object.fromEntries(sample().sets[0].options.map((o) => [o.name, o.swatch]))
  assert.equal(swatches.Cedar_stain, '#a0522d')
  assert.equal(swatches.Natural, '#c9a06b')
})

test('composing with a selection repaints the run', async () => {
  const usdz = sample()
  assert.deepEqual(colorsOf(await usdz.compose()), new Set(['a0522d']))
  assert.deepEqual(colorsOf(await usdz.compose({ R1_color: 'Natural' })), new Set(['c9a06b']))
})

test('anything under the run belongs to its set', async () => {
  const usdz = sample()
  let mesh: THREE.Object3D | undefined
  ;(await usdz.compose()).traverse((o) => (mesh ??= (o as THREE.Mesh).isMesh ? o : undefined))
  assert.ok(pathOf(mesh!).startsWith(usdz.sets[0].ownerPath + '/'))
  assert.equal(usdz.setOf(mesh!)?.name, 'R1_color')
})
