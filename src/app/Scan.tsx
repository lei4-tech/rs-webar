// Reading a fence code with the camera, as the prototype's Scan screen: the camera under a framed square, a sweep
// while it looks, the torch where the phone has one, and a code from a photo instead. A code that opens a fence
// brings up a sheet naming it; any other code says so and keeps looking.

import { useEffect, useRef, useState } from 'react'
import { manifestOf } from './fence_info.ts'
import { readQr, readQrFromFile } from './qr.ts'
import { type Route, back, fenceRouteOfLink, navigate } from './router.ts'
import { titleOf } from './samples.ts'
import { ArIcon, Icon, RouteLink } from './ui.tsx'

type Found = { route: Extract<Route, { page: 'fence' }>; title: string; meta: string; swatches: { name: string; swatch: string }[] }

export function Scan() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [torch, setTorch] = useState<boolean | null>(null) // null: the camera has none
  const [found, setFound] = useState<Found | null>(null)
  const [notFence, setNotFence] = useState(false)
  const foundRef = useRef(false)

  // The camera, for as long as the page is open.
  useEffect(() => {
    let stream: MediaStream | null = null
    let stopped = false
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()
        const track = stream.getVideoTracks()[0]
        trackRef.current = track
        const capabilities = (track.getCapabilities?.() ?? {}) as { torch?: boolean }
        setTorch(capabilities.torch ? false : null)
      } catch (e) {
        setCameraError(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'Camera access is off for this page. Allow it in your browser, or open the code from a photo.'
            : 'No camera is available here. Open the code from a photo, or paste the link.',
        )
      }
    })()
    return () => {
      stopped = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  // Look at a frame every few hundred milliseconds until a fence's code turns up.
  useEffect(() => {
    let timer = 0
    let alive = true
    const look = async () => {
      const video = videoRef.current
      if (alive && !foundRef.current && video && video.readyState >= 2) {
        const text = await readQr(video).catch(() => null)
        if (text) await take(text)
      }
      if (alive) timer = window.setTimeout(look, 250)
    }
    timer = window.setTimeout(look, 400)
    return () => {
      alive = false
      clearTimeout(timer)
    }
    // `take` only sets state, so the first render's is as good as any.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function take(text: string): Promise<void> {
    const route = fenceRouteOfLink(text)
    if (!route || route.page !== 'fence') {
      setNotFence(true)
      return
    }
    foundRef.current = true
    navigator.vibrate?.(40)
    const manifest = (await manifestOf(route.src)) as (Parameters<typeof titleOf>[0] & { height_ft?: number; colors?: Found['swatches'] }) | null
    setFound({
      route,
      title: manifest ? titleOf(manifest) : 'Your fence',
      meta: manifest?.height_ft ? `${manifest.height_ft} ft` : 'Ready to open',
      swatches: manifest?.colors ?? [],
    })
  }

  async function fromPhoto(file: File | undefined): Promise<void> {
    if (!file) return
    const text = await readQrFromFile(file).catch(() => null)
    if (text) await take(text)
    else setNotFence(true)
  }

  async function toggleTorch(): Promise<void> {
    const track = trackRef.current
    if (!track || torch === null) return
    await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).catch(() => {})
    setTorch(!torch)
  }

  return (
    <div className="scan">
      <video ref={videoRef} className="scan-video" playsInline muted />
      <div className="scan-shade" />
      <div className={`scan-frame${found ? ' found' : ''}`}>{!found && !cameraError && <span className="scan-sweep" />}</div>

      <header className="scan-bar">
        <button type="button" className="round-button dark" aria-label="Close" onClick={back}>
          <Icon name="close" color="#F5F6F2" />
        </button>
        <span className="scan-title">Scan fence code</span>
        {torch !== null ? (
          <button type="button" className={`round-button dark${torch ? ' lit' : ''}`} aria-label="Flashlight" aria-pressed={torch} onClick={toggleTorch}>
            <Icon name="torch" color={torch ? '#121614' : '#F5F6F2'} />
          </button>
        ) : (
          <span className="round-spacer" />
        )}
      </header>
      <p className="scan-hint">{cameraError ?? (notFence ? 'That code isn’t a fence. Try the code on your quote or sample card.' : 'Point at the QR code on your quote, sample card or yard sign.')}</p>

      {!found && (
        <div className="scan-actions">
          <div className="scan-row">
            <RouteLink to={{ page: 'link' }} className="scan-ghost">
              <Icon name="link" size={18} />
              Paste a link
            </RouteLink>
            <label className="scan-ghost">
              <Icon name="photo" size={18} />
              From photos
              <input type="file" accept="image/*" hidden onChange={(e) => fromPhoto(e.target.files?.[0])} />
            </label>
          </div>
        </div>
      )}

      {found && (
        <div className="found-sheet">
          <span className="grabber" />
          <div className="found-head">
            <span className="found-check">
              <Icon name="check" size={26} width={2.2} />
            </span>
            <div className="found-text">
              <b>{found.title}</b>
              <span>{found.meta}</span>
            </div>
          </div>
          {found.swatches.length > 0 && (
            <div className="found-colors">
              {found.swatches.map((c) => (
                <span key={c.name} className="color-pill">
                  <i style={{ background: c.swatch }} />
                  {c.name}
                </span>
              ))}
            </div>
          )}
          <button type="button" className="cta-dark" onClick={() => navigate(found.route, true)}>
            <ArIcon />
            Open this fence
          </button>
          <button
            type="button"
            className="cta-text"
            onClick={() => {
              foundRef.current = false
              setFound(null)
              setNotFence(false)
            }}
          >
            Scan another code
          </button>
        </div>
      )}
    </div>
  )
}
