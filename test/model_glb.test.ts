// The GLB three-live shows for the sample: run R1 recolors by its own materials, every mesh knows its run.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { modelGlbOf } from '../src/model_glb.ts'
import { ModelUsdz } from '../src/model_usdz.ts'

// GLTFExporter reads its Blob back with FileReader, which Node lacks.
;(globalThis as any).FileReader ??= class {
  result: ArrayBuffer | null = null
  onloadend: (() => void) | null = null
  readAsArrayBuffer(blob: Blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer
      this.onloadend?.()
    })
  }
}

const sample = () => ModelUsdz.fromBytes(new Uint8Array(readFileSync(new URL('../public/models/fence_colors.usdz', import.meta.url))))

function jsonOf(glb: ArrayBuffer): any {
  const view = new DataView(glb)
  assert.equal(view.getUint32(0, true), 0x46546c67) // "glTF"
  const length = view.getUint32(12, true)
  return JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, length)))
}

// sRGB-encoded, as three-live shows them.
const hexOf = ([r, g, b]: number[]) => '#' + new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace).getHexString()

test('the run is painted by materials of its own, colored per option', async () => {
  const { painted } = await modelGlbOf(sample())
  assert.equal(painted.length, 1) // every part of the sample's run looks the same
  for (const material of painted) {
    assert.equal(material.set, 'R1_color')
    assert.match(material.name, /^paint:R1_color:\d+$/)
    assert.equal(hexOf(material.colors.Cedar_stain), '#a0522d')
    assert.equal(hexOf(material.colors.Natural), '#c9a06b')
  }
})

test('the GLB names those materials and marks each mesh of the run', async () => {
  const { bytes, painted } = await modelGlbOf(sample())
  const gltf = jsonOf(bytes)
  const names = new Set(gltf.materials.map((m: any) => m.name))
  for (const material of painted) assert.ok(names.has(material.name), material.name)
  const marked = gltf.nodes.filter((n: any) => n.mesh !== undefined && n.extras?.choice === 'R1_color')
  assert.ok(marked.length > 0)
})

test('the GLB brings its own lights', async () => {
  const lights = jsonOf((await modelGlbOf(sample())).bytes).asset.extras.lights
  assert.deepEqual(lights.map((l: any) => l.type), ['ambient', 'hemisphere', 'directional', 'directional'])
})
