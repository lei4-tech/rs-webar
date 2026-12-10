// The GLB <three-live> shows for a USDZ. three-live draws glTF only, so the USDZ is composed with three and exported;
// the meshes under each VariantSet's prim get materials of their own, named, with the color every option paints them,
// so a pick recolors them in place (no reload, also in AR). Each such mesh carries its set's name in its glTF extras
// ("choice").
//
// three-live 1.5 shades in display space: it writes its result to the canvas without sRGB encoding (and samples
// textures undecoded), so a linear color factor, as glTF has it, shows too dark. Colors go in sRGB-encoded instead.

import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { type ChoiceSet, type ModelUsdz, type Selections, pathOf } from './model_usdz.ts'

export type Rgba = [number, number, number, number]

/** A material of one set's prim whose color follows the set's option. */
export interface PaintedMaterial {
  /** Its name in the GLB. */
  name: string
  set: string
  /** Base color per option name, sRGB-encoded for three-live. */
  colors: Record<string, Rgba>
}

export interface ModelGlb {
  bytes: ArrayBuffer
  painted: PaintedMaterial[]
  /** Of the model's bounding sphere, in meters. */
  radius: number
}

export async function modelGlbOf(usdz: ModelUsdz): Promise<ModelGlb> {
  const model = await usdz.compose()
  const optionModels = await optionModelsOf(usdz)
  const painted = new Map<string, PaintedMaterial & { material: THREE.Material }>()

  model.traverse((object) => {
    const mesh = object as THREE.Mesh
    const set = mesh.isMesh ? usdz.setOf(mesh) : undefined
    if (!set) return
    mesh.userData = { choice: set.name }
    const path = pathOf(mesh)
    const optionMeshes = optionModels.map(({ meshes }) => meshes.get(path))
    mesh.material = mapMaterials(mesh.material, (material, slot) => {
      const colors = colorsOf(set, optionModels, optionMeshes, slot)
      const key = `${set.name}|${lookOf(material)}|${JSON.stringify(colors)}`
      let entry = painted.get(key)
      if (!entry) {
        const own = material.clone()
        own.name = `paint:${set.name}:${painted.size}`
        entry = { name: own.name, set: set.name, colors, material: own }
        painted.set(key, entry)
      }
      return entry.material
    })
  })

  encodeColors(model)
  const glb = (await new GLTFExporter().parseAsync(model, { binary: true })) as ArrayBuffer
  return {
    bytes: withLights(glb, kLights),
    painted: [...painted.values()].map(({ name, set, colors }) => ({ name, set, colors })),
    radius: new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere()).radius,
  }
}

// ---- Options ----

interface OptionModel {
  selections: Selections
  /** Its meshes by path. */
  meshes: Map<string, THREE.Mesh>
}

// The model composed with every set at its i-th option, for i up to the longest set: every option of every set is
// in one of them.
async function optionModelsOf(usdz: ModelUsdz): Promise<OptionModel[]> {
  const count = Math.max(0, ...usdz.sets.map((set) => set.options.length))
  const models: OptionModel[] = []
  for (let i = 0; i < count; i++) {
    const selections: Selections = {}
    for (const set of usdz.sets) if (set.options[i]) selections[set.name] = set.options[i].name
    const meshes = new Map<string, THREE.Mesh>()
    ;(await usdz.compose(selections)).traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.set(pathOf(o), o as THREE.Mesh)))
    models.push({ selections, meshes })
  }
  return models
}

function colorsOf(
  set: ChoiceSet,
  optionModels: OptionModel[],
  optionMeshes: (THREE.Mesh | undefined)[],
  slot: number,
): Record<string, Rgba> {
  const colors: Record<string, Rgba> = {}
  optionModels.forEach(({ selections }, i) => {
    const option = selections[set.name]
    const mesh = optionMeshes[i]
    if (!option || !mesh) return
    const material = (Array.isArray(mesh.material) ? mesh.material[slot] : mesh.material) as THREE.MeshStandardMaterial
    if (!material?.color) return
    const { r, g, b } = material.color.clone().convertLinearToSRGB()
    colors[option] = [r, g, b, material.opacity]
  })
  return colors
}

// The composer gives every mesh a material of its own; the meshes of one set share one when they look the same.
function lookOf(material: THREE.Material): string {
  const { type, roughness, metalness, opacity, map } = material as THREE.MeshStandardMaterial
  return JSON.stringify([type, roughness, metalness, opacity, map?.source.uuid ?? null])
}

function mapMaterials(
  material: THREE.Material | THREE.Material[],
  map: (material: THREE.Material, slot: number) => THREE.Material,
): THREE.Material | THREE.Material[] {
  return Array.isArray(material) ? material.map(map) : map(material, 0)
}

function encodeColors(model: THREE.Object3D): void {
  const materials = new Set<THREE.Material>()
  model.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) for (const material of [mesh.material].flat()) materials.add(material)
  })
  for (const material of materials) (material as THREE.MeshStandardMaterial).color?.convertLinearToSRGB()
}

// ---- Lights ----

// A little ambient, a sky-and-ground fill, a sun and a softer light from the other side: a model's faces show about
// their own color, both sides. three-live reads them from the GLB's asset extras, in world space.
const kLights = [
  { type: 'ambient', color: [1, 1, 1], intensity: 0.15, worldSpace: true },
  { type: 'hemisphere', color: [1, 1, 1], groundColor: [0.62, 0.58, 0.52], intensity: 0.8, position: [0, 1, 0], worldSpace: true },
  { type: 'directional', color: [1, 0.97, 0.92], intensity: 0.7, direction: [0.4, 1, 0.6], worldSpace: true },
  { type: 'directional', color: [0.92, 0.95, 1], intensity: 0.25, direction: [-0.4, 0.6, -0.6], worldSpace: true },
]

// The GLB with its JSON chunk's asset.extras.lights set.
function withLights(glb: ArrayBuffer, lights: object[]): ArrayBuffer {
  const view = new DataView(glb)
  const jsonLength = view.getUint32(12, true)
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, jsonLength)))
  gltf.asset.extras = { ...gltf.asset.extras, lights }
  let json = new TextEncoder().encode(JSON.stringify(gltf))
  const padded = new Uint8Array(Math.ceil(json.length / 4) * 4).fill(0x20)
  padded.set(json)
  json = padded
  const rest = new Uint8Array(glb, 20 + jsonLength)
  const out = new Uint8Array(20 + json.length + rest.length)
  const header = new DataView(out.buffer)
  out.set(new Uint8Array(glb, 0, 12))
  header.setUint32(8, out.length, true)
  header.setUint32(12, json.length, true)
  header.setUint32(16, 0x4e4f534a, true) // "JSON"
  out.set(json, 20)
  out.set(rest, 20 + json.length)
  return out.buffer
}
