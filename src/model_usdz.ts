// A USDZ the ArcSite engine exports, read for its choices: the VariantSets on its default prim, each owned by the
// prim whose customData names it (arcsite.variant_set), its variants labelled as 2D names them (variant_labels) and
// shown by the color of the material they bind. Composed into three.js with any selection, the file's by default.

import * as THREE from 'three'
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { USDComposer } from 'three/examples/jsm/loaders/usd/USDComposer.js'
import { USDCParser } from './vendor/USDCParser.js'

export interface VariantOption {
  /** The variant's name in the file ("Cedar_stain"). */
  name: string
  /** As 2D names it ("Cedar stain"). */
  label: string
  /** The color it paints, sRGB "#rrggbb"; null when it binds no colored material. */
  swatch: string | null
}

export interface ChoiceSet {
  /** The set's name in the file ("R1_color"). */
  name: string
  /** As Quick Look shows it ("R1 color"). */
  label: string
  /** The prim it belongs to ("/Root/scene/F_…/R1"): tapping anything under it offers this set. */
  ownerPath: string
  options: VariantOption[]
  /** The file's own selection. */
  fileSelection: string
}

export type Selections = Record<string, string>

export interface Spec {
  fields: Record<string, any>
}
export type Specs = Record<string, Spec>

const kRoot = '/Root'

export class ModelUsdz {
  readonly sets: ChoiceSet[]
  /** The file as it came, its entries by name, and the name of its root layer among them. */
  readonly entries: Record<string, Uint8Array>
  readonly layerName: string
  /** The root layer's specs by path ("/Root/{Color=White}scene/….material:binding"). */
  readonly specs: Specs
  private readonly rootLayer: unknown
  private readonly assets: Record<string, unknown>

  private constructor(zip: Record<string, Uint8Array>, layerName: string, rootLayer: unknown, assets: Record<string, unknown>) {
    this.entries = zip
    this.layerName = layerName
    this.rootLayer = rootLayer
    this.assets = assets
    this.specs = (rootLayer as { specsByPath: Specs }).specsByPath
    this.sets = choiceSetsOf(this.specs)
  }

  static async load(url: string): Promise<ModelUsdz> {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
    return ModelUsdz.fromBytes(new Uint8Array(await response.arrayBuffer()))
  }

  static fromBytes(bytes: Uint8Array): ModelUsdz {
    const zip = unzipSync(bytes)
    const names = Object.keys(zip)
    const layerName = names.find((name) => /\.usdc?$/i.test(name))
    if (!layerName) throw new Error('not a USDZ: no USD layer')
    const parser = new USDCParser()
    const assets: Record<string, unknown> = {}
    let rootLayer: unknown
    for (const name of names) {
      const data = zip[name]
      if (/\.(png|jpe?g|avif)$/i.test(name)) assets[name] = data
      else if (/\.usdc?$/i.test(name)) {
        const parsed = parser.parseData(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
        assets[name] = parsed
        if (name === layerName) rootLayer = parsed
      }
    }
    return new ModelUsdz(zip, layerName, rootLayer, assets)
  }

  /** The model with `selections` over the file's own, in meters, y up. */
  async compose(selections: Selections = {}): Promise<THREE.Group> {
    const composer = new USDComposer()
    const group: THREE.Group = composer.compose(this.rootLayer, this.assets, selections, '')
    await Promise.all(composer.texturePromises)
    return group
  }

  /** The set `object` (a composed model's) belongs to, if any. */
  setOf(object: THREE.Object3D): ChoiceSet | undefined {
    const path = pathOf(object)
    return this.sets.find((set) => path === set.ownerPath || path.startsWith(set.ownerPath + '/'))
  }
}

/** The prim path of a composed object: its names up from the composer's unnamed top. */
export function pathOf(object: THREE.Object3D): string {
  const names: string[] = []
  for (let o: THREE.Object3D | null = object; o && o.name; o = o.parent) names.unshift(o.name)
  return '/' + names.join('/')
}

// ---- Reading the specs ----

function choiceSetsOf(specs: Specs): ChoiceSet[] {
  const root = specs[kRoot]?.fields ?? {}
  const names: string[] = root.variantSetChildren ?? []
  const fileSelections: Selections = root.variantSelection ?? {}
  return names.map((name) => {
    const ownerPath = ownerOf(specs, name)
    const labels: Record<string, string> = (ownerPath && specs[ownerPath]?.fields.customData?.variant_labels) ?? {}
    const options = variantNamesOf(specs, name).map((variant) => ({
      name: variant,
      label: labels[variant] ?? variant.replace(/_/g, ' '),
      swatch: swatchOf(specs, name, variant),
    }))
    return {
      name,
      label: name.replace(/_/g, ' '),
      ownerPath: ownerPath ?? kRoot,
      options,
      fileSelection: fileSelections[name] ?? options[0]?.name ?? '',
    }
  })
}

// The prim naming the set in its customData; else, for a file without it, the prim named as the set before "_color".
function ownerOf(specs: Specs, set: string): string | undefined {
  for (const [path, spec] of Object.entries(specs))
    if (!path.includes('{') && spec.fields?.customData?.arcsite?.variant_set === set) return path
  const base = set.replace(/_color$/, '')
  return Object.keys(specs).find((path) => !path.includes('{') && !path.includes('.') && path.endsWith('/' + base))
}

// In the file's order.
function variantNamesOf(specs: Specs, set: string): string[] {
  const prefix = `${kRoot}/{${set}=`
  const names: string[] = []
  for (const path of Object.keys(specs)) {
    if (!path.startsWith(prefix)) continue
    const name = path.slice(prefix.length, path.indexOf('}', prefix.length))
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

// The diffuse color of the first material the variant binds, as sRGB.
function swatchOf(specs: Specs, set: string, variant: string): string | null {
  const prefix = `${kRoot}/{${set}=${variant}}/`
  for (const [path, spec] of Object.entries(specs)) {
    if (!path.startsWith(prefix) || !path.endsWith('.material:binding')) continue
    const material: string | undefined = spec.fields?.targetPaths?.[0]
    const color = material && diffuseColorOf(specs, material)
    if (color) return color
  }
  return null
}

function diffuseColorOf(specs: Specs, material: string): string | null {
  for (const [path, spec] of Object.entries(specs)) {
    if (!path.startsWith(material + '/') || !path.endsWith('.inputs:diffuseColor')) continue
    const linear = spec.fields?.default
    if (Array.isArray(linear) && linear.length >= 3)
      return '#' + new THREE.Color().setRGB(linear[0], linear[1], linear[2], THREE.LinearSRGBColorSpace).getHexString()
  }
  return null
}
