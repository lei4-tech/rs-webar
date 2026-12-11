// A run's colors as three.js materials, ready to swap in: the USDZ composed once per option index (every set at its
// i-th option), each set's meshes' materials kept by prim path. Picking a color then rebinds the run's meshes, as
// the file's VariantSet would, with nothing reloaded (also in AR).

import * as THREE from 'three'
import { type ModelUsdz, type Selections, pathOf } from '../model_usdz.ts'

type MeshMaterial = THREE.Material | THREE.Material[]

export class Paints {
  // set name → option name → mesh path → material
  private readonly bySet = new Map<string, Map<string, Map<string, MeshMaterial>>>()
  // set name → "<option it is like>|<hex>" → mesh path → material: the user's own colors, made once each
  private readonly customs = new Map<string, Map<string, Map<string, MeshMaterial>>>()
  private readonly usdz: ModelUsdz

  private constructor(usdz: ModelUsdz) {
    this.usdz = usdz
  }

  static async of(usdz: ModelUsdz, prepare: (material: THREE.Material) => void): Promise<Paints> {
    const paints = new Paints(usdz)
    const count = Math.max(0, ...usdz.sets.map((set) => set.options.length))
    for (let i = 0; i < count; i++) {
      const selections: Selections = {}
      for (const set of usdz.sets) if (set.options[i]) selections[set.name] = set.options[i].name
      const model = await usdz.compose(selections)
      model.traverse((object) => {
        const mesh = object as THREE.Mesh
        const set = mesh.isMesh ? usdz.setOf(mesh) : undefined
        const option = set && selections[set.name]
        if (!set || !option) return
        for (const material of [mesh.material].flat()) prepare(material)
        let options = paints.bySet.get(set.name)
        if (!options) paints.bySet.set(set.name, (options = new Map()))
        let meshes = options.get(option)
        if (!meshes) options.set(option, (meshes = new Map()))
        meshes.set(pathOf(mesh), mesh.material)
      })
    }
    return paints
  }

  /**
   * Paints `set`'s meshes in `model` a color of the user's own (sRGB "#rrggbb"): `like`'s materials, recolored, so the
   * finish (metal, paint, the mesh's cut-out) stays the option's. One copy per set and option, recolored in place, so
   * dragging across the color wheel costs nothing but the color.
   */
  custom(model: THREE.Object3D, set: string, like: string, hex: string): void {
    const base = this.bySet.get(set)?.get(like)
    if (!base) return
    let meshes = this.customs.get(set)?.get(like)
    if (!meshes) {
      const copies = new Map<THREE.Material, THREE.Material>()
      const copy = (material: THREE.Material) => {
        let made = copies.get(material)
        if (!made) copies.set(material, (made = recolorable(material)))
        return made
      }
      meshes = new Map([...base].map(([path, material]) => [path, Array.isArray(material) ? material.map(copy) : copy(material)]))
      let bySet = this.customs.get(set)
      if (!bySet) this.customs.set(set, (bySet = new Map()))
      bySet.set(like, meshes)
    }
    for (const material of [...meshes.values()].flat()) (material as THREE.MeshStandardMaterial).color?.set(hex)
    this.bind(model, set, meshes)
  }

  /** Paints `set`'s meshes in `model` with `option`. */
  apply(model: THREE.Object3D, set: string, option: string): void {
    const meshes = this.bySet.get(set)?.get(option)
    if (meshes) this.bind(model, set, meshes)
  }

  private bind(model: THREE.Object3D, set: string, meshes: Map<string, MeshMaterial>): void {
    model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh || this.usdz.setOf(mesh)?.name !== set) return
      const material = meshes.get(pathOf(mesh))
      if (material) mesh.material = material
    })
  }
}

/** A copy of `material` to recolor, keeping the shader changes the stage made to it (a screen's blending). */
export function recolorable(material: THREE.Material): THREE.Material {
  const made = material.clone()
  made.onBeforeCompile = material.onBeforeCompile
  made.customProgramCacheKey = material.customProgramCacheKey
  return made
}
