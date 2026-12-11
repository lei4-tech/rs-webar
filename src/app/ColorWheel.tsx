// A color of the user's own, picked on a round palette: hue around the wheel, from white at its middle to full color at
// its rim, a brightness slider beside it, a row of colors fences often come in, and the color's code. The color
// changes as the finger moves, so the fence repaints under it.

import { useEffect, useRef, useState } from 'react'

interface Hsv {
  /** 0..360 */
  h: number
  s: number
  v: number
}

interface Props {
  /** sRGB "#rrggbb". */
  value: string
  onChange(hex: string): void
  presets: string[]
}

const kWheel = 168

export function ColorWheel({ value, onChange, presets }: Props) {
  const [hsv, setHsv] = useState(() => hsvOf(value))
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pending = useRef<string | null>(null)
  const frame = useRef(0)
  const hex = hexOf(hsv)

  // Another color from outside (a preset, another run): the wheel shows it.
  useEffect(() => {
    if (value.toLowerCase() !== hexOf(hsv)) setHsv(hsvOf(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  // The wheel at the brightness chosen.
  useEffect(() => {
    const canvas = canvasRef.current!
    const n = Math.round(kWheel * Math.min(devicePixelRatio || 1, 2))
    canvas.width = canvas.height = n
    const context = canvas.getContext('2d')!
    const image = context.createImageData(n, n)
    const r = n / 2
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = x + 0.5 - r
        const dy = y + 0.5 - r
        const d = Math.hypot(dx, dy)
        const alpha = Math.min(1, Math.max(0, r - d + 0.5))
        if (!alpha) continue
        const [red, green, blue] = rgbOf({ h: (Math.atan2(dy, dx) * 180) / Math.PI + 360, s: Math.min(1, d / r), v: hsv.v })
        const i = (y * n + x) * 4
        image.data[i] = red
        image.data[i + 1] = green
        image.data[i + 2] = blue
        image.data[i + 3] = alpha * 255
      }
    }
    context.putImageData(image, 0, 0)
  }, [hsv.v])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // At most one repaint a frame however fast the finger moves.
  const change = (next: Hsv) => {
    setHsv(next)
    pending.current = hexOf(next)
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      if (pending.current) onChange(pending.current)
    })
  }

  const pickAt = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const dx = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2)
    const dy = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2)
    change({ h: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(dx, dy)), v: hsv.v })
  }

  const angle = (hsv.h * Math.PI) / 180
  const thumb = { left: `${50 + Math.cos(angle) * hsv.s * 50}%`, top: `${50 + Math.sin(angle) * hsv.s * 50}%` }
  const bright = hexOf({ ...hsv, v: 1 })

  return (
    <div className="wheel">
      <div className="wheel-disc" style={{ width: kWheel, height: kWheel }}>
        <canvas
          ref={canvasRef}
          aria-label="Color wheel"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            pickAt(e)
          }}
          onPointerMove={(e) => e.buttons && pickAt(e)}
        />
        <span className="wheel-thumb" style={{ ...thumb, background: hex }} />
      </div>
      <div className="wheel-side">
        <div className="wheel-code">
          <span className="wheel-chip" style={{ background: hex }} />
          {hex.toUpperCase()}
        </div>
        <label className="wheel-value">
          <span>Brightness</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(hsv.v * 100)}
            onChange={(e) => change({ ...hsv, v: Number(e.target.value) / 100 })}
            style={{ background: `linear-gradient(to right, #000, ${bright})` }}
          />
        </label>
        <div className="wheel-presets" role="group" aria-label="Popular fence colors">
          {presets.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={color}
              aria-pressed={color.toLowerCase() === hex}
              style={{ background: color }}
              onClick={() => {
                setHsv(hsvOf(color))
                onChange(color.toLowerCase())
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function hsvOf(hex: string): Hsv {
  const n = parseInt(hex.replace('#', ''), 16) || 0
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255)
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  let h = 0
  if (delta) {
    if (max === r) h = ((g - b) / delta) % 6
    else if (max === g) h = (b - r) / delta + 2
    else h = (r - g) / delta + 4
  }
  return { h: (h * 60 + 360) % 360, s: max ? delta / max : 0, v: max }
}

function rgbOf({ h, s, v }: Hsv): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
  }
  return [f(5), f(3), f(1)]
}

function hexOf(hsv: Hsv): string {
  return `#${rgbOf(hsv)
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('')}`
}
