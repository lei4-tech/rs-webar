// What the page says of the fence: a title and a few sizes. From the manifest the fence3d test writes beside a sample
// (<name>.json), where there is one; else from the model's own bounds.

import type * as THREE from 'three'
import type { ChoiceSet } from '../model_usdz.ts'
import { kWholeFence } from '../viewer/stage.ts'

export interface FenceInfo {
  title: string
  subtitle: string
  stats: { label: string; value: string }[]
}

interface Manifest {
  material: string
  style: string
  height_ft: number
  section_width_in?: number
  /** The color it was made in, and those its style comes in. */
  color?: string
  colors?: { name: string; swatch: string }[]
}

/** The one option of a fence whose file offers no colors: the color it was made in. */
export const kAsMade = 'as-made'

/**
 * The colors the page offers for a fence: the file's sets, or for a file with none, one set that stands for the whole
 * fence, in the color it was made in, so that a color of the user's own can still be put on it.
 */
export function colorSetsOf(sets: ChoiceSet[], manifest: Manifest | null): ChoiceSet[] {
  if (sets.length) return sets
  const label = manifest?.color ?? 'As made'
  const swatch = manifest?.colors?.find((c) => c.name === manifest.color)?.swatch ?? null
  return [{ name: kWholeFence, label: 'Color', ownerPath: '', options: [{ name: kAsMade, label, swatch }], fileSelection: kAsMade }]
}

const kFoot = 0.3048

export async function manifestOf(src: string): Promise<Manifest | null> {
  try {
    const response = await fetch(src.replace(/\.usdz(\?.*)?$/i, '.json'))
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null
    return (await response.json()) as Manifest
  } catch {
    return null
  }
}

export function fenceInfoOf(manifest: Manifest | null, size: THREE.Vector3, runs: number): FenceInfo {
  const feet = (meters: number) => `${Math.round(meters / kFoot)} ft`
  const height = manifest ? `${manifest.height_ft} ft` : feet(size.y)
  const length = feet(Math.max(size.x, size.z))
  const stats = [
    { label: 'Height', value: height },
    { label: 'Length', value: length },
  ]
  if (manifest?.section_width_in) stats.push({ label: 'Section', value: `${Math.round(manifest.section_width_in / 12)} ft` })
  else stats.push({ label: 'Runs', value: String(Math.max(runs, 1)) })
  const title = manifest ? capitalized(`${manifest.material} ${manifest.style.replace(/-/g, ' ')}`) : 'Your fence'
  return { title, subtitle: [height, length].join(' · '), stats }
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
