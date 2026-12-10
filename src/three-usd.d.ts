// three's USD internals ship without types.

declare module 'three/examples/jsm/loaders/usd/USDComposer.js' {
  import type { Group, LoadingManager } from 'three'
  export class USDComposer {
    constructor(manager?: LoadingManager)
    texturePromises: Promise<unknown>[]
    compose(parsed: unknown, assets: Record<string, unknown>, variantSelections: Record<string, string>, basePath: string): Group
  }
}

declare module '*/vendor/USDCParser.js' {
  export class USDCParser {
    parseData(buffer: ArrayBuffer): { specsByPath: Record<string, { fields: Record<string, any> }> }
  }
}
