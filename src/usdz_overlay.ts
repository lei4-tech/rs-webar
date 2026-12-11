// The USDZ AR Quick Look opens once colors were changed on the page: the engine's own file, whole, under a small
// layer of the page's choices, so Quick Look still offers every color to switch between. The layer selects each set's
// variant; a color of the user's own becomes one more variant, "Custom", that binds the same parts as the option it
// took its finish from to copies of that option's materials in the new color. For a file with no sets, the whole
// fence in the user's color, bound outright (Quick Look offered no colors for it before either).
//
// A USDZ is a zip, stored, each file's data 64-byte aligned, its first file the root layer.

import { zipSync } from 'three/examples/jsm/libs/fflate.module.js'
import type { ModelUsdz, Specs } from './model_usdz.ts'

export interface Choice {
  set: string
  /** The option chosen; for a color of the user's own, the option whose finish it takes. */
  option: string
  /** A color of the user's own, sRGB "#rrggbb". */
  custom?: string
}

/** For a file with no sets: the whole fence in a color of the user's own, if any. */
export interface WholeChoice {
  custom?: string
}

const kLayer = 'fence.usda'
const kCustom = 'Custom'

/** The USDZ, with `choices` (or for a file with no sets, `whole`) over the file's own. */
export function overlaidUsdz(model: ModelUsdz, choices: Choice[], whole?: WholeChoice): Uint8Array {
  return packUsdz({ [kLayer]: new TextEncoder().encode(overlayOf(model, choices, whole)), ...model.entries })
}

export function overlayOf(model: ModelUsdz, choices: Choice[], whole?: WholeChoice): string {
  const { specs } = model
  const head = specs['/']?.fields ?? {}
  const root = `/${head.defaultPrim ?? 'Root'}`
  const meta = [
    `defaultPrim = "${root.slice(1)}"`,
    head.metersPerUnit !== undefined && `metersPerUnit = ${head.metersPerUnit}`,
    head.upAxis && `upAxis = "${head.upAxis}"`,
    `subLayers = [\n        @${model.layerName}@\n    ]`,
  ].filter(Boolean)

  const selections: string[] = []
  const materials: string[] = []
  const variants: string[] = []
  const copied = new Set<string>()
  // A copy of `material` in `hex`, named for it and the set; the copy's path.
  const copyOf = (set: string, material: string, hex: string): string => {
    const name = identifier(`${set}_${material.split('/').pop()}`)
    if (!copied.has(name)) {
      copied.add(name)
      const shader = shaderOf(specs, material)
      materials.push(
        `def Material "${name}" (\n            prepend references = <${material}>\n        )\n        {` +
          (shader ? `\n            over "${shader}"\n            {\n                color3f inputs:diffuseColor = ${linearOf(hex)}\n            }` : '') +
          `\n        }`,
      )
    }
    return `${root}/CustomPaint/${name}`
  }

  for (const choice of choices) {
    if (!choice.custom) {
      selections.push(`string ${choice.set} = "${choice.option}"`)
      continue
    }
    selections.push(`string ${choice.set} = "${kCustom}"`)
    const bindings = bindingsOf(specs, `${root}/{${choice.set}=${choice.option}}`)
    const hex = choice.custom
    variants.push(variantSetOf(choice.set, [[kCustom, bindings.map(([prim, material]) => [prim, copyOf(choice.set, material, hex)])]]))
  }

  // The file binds its materials outside any variant, and a variant's opinion is weaker than that: the new colors are
  // bound in this layer outright, which outranks the file's.
  const local: string[] = []
  if (whole?.custom) {
    const hex = whole.custom
    const bindings = bindingsOf(specs, root).filter(([prim]) => !prim.includes('{'))
    local.push(oversOf(treeOf(bindings.map(([prim, material]) => [prim, copyOf('Color', material, hex)])), 1))
  }

  const rootMeta = [
    selections.length && `variants = {\n        ${selections.join('\n        ')}\n    }`,
  ].filter(Boolean)
  const body = [
    materials.length && `    def Scope "CustomPaint"\n    {\n        ${materials.join('\n\n        ')}\n    }`,
    ...local,
    ...variants,
  ].filter(Boolean)
  return `#usda 1.0
(
    ${meta.join('\n    ')}
)

over "${root.slice(1)}"${rootMeta.length ? ` (\n    ${rootMeta.join('\n    ')}\n)` : ''}
{
${body.join('\n\n')}
}
`
}

// The parts a variant (or, for `prefix` the root itself, the file outside any variant) binds a material to: each
// part's path below the root, and the material's.
function bindingsOf(specs: Specs, prefix: string): [string, string][] {
  const out: [string, string][] = []
  for (const [path, spec] of Object.entries(specs)) {
    if (!path.startsWith(prefix + (prefix.endsWith('}') ? '' : '/')) || !path.endsWith('.material:binding')) continue
    const material = spec.fields?.targetPaths?.[0]
    if (typeof material !== 'string') continue
    const prim = path.slice(prefix.length, -'.material:binding'.length).replace(/^\//, '')
    if (prim) out.push([prim, material])
  }
  return out
}

// The variant set `set` with each variant's bindings, as nested overs below the root.
function variantSetOf(set: string, variants: [string, [string, string][]][]): string {
  const blocks = variants.map(([name, bindings]) => `        "${name}" {\n${oversOf(treeOf(bindings), 3)}        }`)
  return `    variantSet "${set}" = {\n${blocks.join('\n')}\n    }`
}

type Tree = Map<string, Tree | string>

// Prim paths below the root, each with the material to bind, as a tree of their names.
function treeOf(bindings: [string, string][]): Tree {
  const tree: Tree = new Map()
  for (const [prim, material] of bindings) {
    let node = tree
    for (const part of prim.split('/')) {
      if (!node.has(part)) node.set(part, new Map())
      node = node.get(part) as Tree
    }
    node.set('\0', material)
  }
  return tree
}

function oversOf(tree: Tree, depth: number): string {
  const pad = '    '.repeat(depth)
  let out = ''
  for (const [name, child] of tree) {
    if (name === '\0') out += `${pad}rel material:binding = <${child}>\n`
    else out += `${pad}over "${name}"\n${pad}{\n${oversOf(child as Tree, depth + 1)}${pad}}\n`
  }
  return out
}

// The name below `material` of the shader with its diffuse color ("PreviewSurface").
function shaderOf(specs: Specs, material: string): string | null {
  for (const path of Object.keys(specs))
    if (path.startsWith(material + '/') && path.endsWith('.inputs:diffuseColor'))
      return path.slice(material.length + 1, path.indexOf('.', material.length + 1))
  return null
}

function linearOf(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16)
  const linear = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return `(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => linear(c).toFixed(6)).join(', ')})`
}

function identifier(text: string): string {
  return text.replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1')
}

/** Zips `files` as a USDZ: stored, in order, each file's data starting on a multiple of 64 bytes. */
export function packUsdz(files: Record<string, Uint8Array>): Uint8Array {
  const entries: Record<string, Uint8Array | [Uint8Array, { extra: Record<number, Uint8Array> }]> = {}
  let offset = 0
  for (const [name, data] of Object.entries(files)) {
    // A local header is 30 bytes and the name; an extra field adds 4 and its data.
    const bare = offset + 30 + new TextEncoder().encode(name).length
    let extra = 0
    if (bare % 64) {
      const pad = (64 - ((bare + 4) % 64)) % 64
      entries[name] = [data, { extra: { 0x1986: new Uint8Array(pad) } }]
      extra = 4 + pad
    } else entries[name] = data
    offset = bare + extra + data.length
  }
  return zipSync(entries as Parameters<typeof zipSync>[0], { level: 0 })
}
