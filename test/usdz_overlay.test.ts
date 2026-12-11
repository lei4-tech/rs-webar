// The USDZ Quick Look opens once colors changed: the engine's file whole, under a layer of the page's choices.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { ModelUsdz } from '../src/model_usdz.ts'
import { overlaidUsdz, overlayOf } from '../src/usdz_overlay.ts'

const load = (name: string) =>
  ModelUsdz.fromBytes(new Uint8Array(readFileSync(new URL(`../public/models/samples/${name}.usdz`, import.meta.url))))

// Each entry's data offset, from its local header.
function dataOffsets(zip: Uint8Array): [string, number][] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const out: [string, number][] = []
  for (let at = 0; view.getUint32(at, true) === 0x04034b50; ) {
    const size = view.getUint32(at + 18, true)
    const nameLength = view.getUint16(at + 26, true)
    const extraLength = view.getUint16(at + 28, true)
    const name = new TextDecoder().decode(zip.subarray(at + 30, at + 30 + nameLength))
    const data = at + 30 + nameLength + extraLength
    out.push([name, data])
    at = data + size
  }
  return out
}

test('a preset color only selects its variant over the file', () => {
  const layer = overlayOf(load('wood-picket'), [{ set: 'Color', option: 'Natural' }])
  assert.match(layer, /subLayers = \[\s*@root\.usdc@\s*\]/)
  assert.match(layer, /string Color = "Natural"/)
  assert.doesNotMatch(layer, /variantSet "Color"/)
})

test('a color of your own is one more variant, binding copies of the finish it took', () => {
  const model = load('wood-picket')
  const layer = overlayOf(model, [{ set: 'Color', option: 'White', custom: '#2f5d3a' }])
  assert.match(layer, /string Color = "Custom"/)
  assert.match(layer, /variantSet "Color" = \{\s*"Custom" \{/)
  assert.match(layer, /prepend references = <\/Root\/Materials\/wood_picket_main_White_wood>/)
  assert.match(layer, /color3f inputs:diffuseColor = \(0\.028426, 0\.109462, 0\.042311\)/)
  // Every part the White variant binds.
  const white = Object.keys(model.specs).filter((p) => p.startsWith('/Root/{Color=White}') && p.endsWith('.material:binding'))
  assert.equal(layer.match(/rel material:binding = <\/Root\/CustomPaint\//g)?.length, white.length)
})

test('a fence with no colors of its own is painted outright', () => {
  const layer = overlayOf(load('wood-split-rail'), [], { custom: '#3b4a5a' })
  assert.doesNotMatch(layer, /variantSet/)
  assert.match(layer, /rel material:binding = <\/Root\/CustomPaint\/Color_wood_split_main_Natural_wood>/)
})

test('the package is the layer first, then the file, stored and 64-byte aligned', () => {
  const model = load('chainlink-privacy-slats')
  const set = model.sets[0]
  const zip = overlaidUsdz(model, [{ set: set.name, option: set.fileSelection, custom: '#7a2e2a' }])
  const offsets = dataOffsets(zip)
  assert.deepEqual(
    offsets.map(([name]) => name),
    ['fence.usda', ...Object.keys(model.entries)],
  )
  for (const [name, offset] of offsets) assert.equal(offset % 64, 0, name)
  const files = unzipSync(zip)
  for (const [name, data] of Object.entries(model.entries)) assert.deepEqual(files[name], data, name)
})
