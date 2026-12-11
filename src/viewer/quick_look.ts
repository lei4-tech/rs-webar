// "View in your yard" on an iPhone or iPad: AR Quick Look, at real size (no pinch to scale). The file it opens is the
// engine's own USDZ: as it is while the colors are the file's, else under a layer of the page's choices
// (usdz_overlay.ts), so that Quick Look opens in them and still offers every color.

const kFixedScale = '#allowsContentScaling=0'

/** Opens `src`, or in its place `file`, the same USDZ with the page's choices over it. */
export function openQuickLook(src: string, file: Uint8Array | null): void {
  const href = file
    ? URL.createObjectURL(new Blob([file as BlobPart], { type: 'model/vnd.usdz+zip' }))
    : new URL(src, location.href).href
  const link = document.createElement('a')
  link.rel = 'ar'
  link.href = href + kFixedScale
  // Safari opens Quick Look only for a link holding an image.
  link.append(document.createElement('img'))
  link.click()
}
