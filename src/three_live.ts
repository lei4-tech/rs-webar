// The part of <three-live> this site uses. Its package's declarations point at sources it does not ship, so the
// members are declared here.

import type { Rgba } from './model_glb.ts'

export interface ThreeLiveMesh {
  name: string
  extras?: Record<string, any>
}

export interface ThreeLiveElement extends HTMLElement {
  loadModel(glb: ArrayBuffer): Promise<void>
  readonly model: {
    getMaterialByName(name: string): { pbrMetallicRoughness: { setBaseColorFactor(rgba: Rgba): void } } | null
  }
  readonly viewer: { meshes: ThreeLiveMesh[]; render(): void } | null
}

export interface MeshClickDetail {
  meshIndex: number
  meshName: string
}

export interface ArStatusDetail {
  status: 'session-started' | 'not-presenting' | 'failed'
}
