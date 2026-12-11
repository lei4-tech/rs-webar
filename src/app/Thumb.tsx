// A fence alone on the stage, in one color, framed for a sample card: what scripts/thumbnails.mjs photographs. Sets
// window.thumbReady once the frame is drawn.

import { useEffect, useRef } from 'react'
import { ModelUsdz } from '../model_usdz.ts'
import { FenceStage } from '../viewer/stage.ts'

export function Thumb({ src, color }: { src: string; color: string | null }) {
  const hostRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let stage: FenceStage | null = null
    void (async () => {
      const usdz = await ModelUsdz.load(src)
      stage = await FenceStage.load(hostRef.current!, usdz, () => {})
      const wanted = color?.toLowerCase()
      for (const set of usdz.sets) {
        const option = wanted && set.options.find((o) => o.label.toLowerCase() === wanted || o.name.toLowerCase() === wanted)
        if (option) stage.setColor(set.name, option.name)
      }
      stage.resetView()
      stage.frameTightly()
      requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(window, { thumbReady: true })))
    })()
    return () => stage?.dispose()
  }, [src, color])
  return <div ref={hostRef} style={{ position: 'fixed', inset: 0, background: '#ECEBE5' }} />
}
