// "View in your yard" on an iPhone or iPad: AR Quick Look, at real size (no pinch to scale). The file it opens is the
// USDZ itself while the runs keep the colors it opens in, so Quick Look shows the engine's own export; once a color
// has been changed here, a USDZ written from the 3D view's model as it now is.

import type * as THREE from 'three'
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js'

const kFixedScale = '#allowsContentScaling=0'

export async function openQuickLook(src: string, repainted: THREE.Object3D | null): Promise<void> {
  let href = new URL(src, location.href).href
  if (repainted) {
    const usdz = await new USDZExporter().parseAsync(repainted, {
      quickLookCompatible: true,
      ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } },
    })
    href = URL.createObjectURL(new Blob([usdz], { type: 'model/vnd.usdz+zip' }))
  }
  const link = document.createElement('a')
  link.rel = 'ar'
  link.href = href + kFixedScale
  // Safari opens Quick Look only for a link holding an image.
  link.append(document.createElement('img'))
  link.click()
}
