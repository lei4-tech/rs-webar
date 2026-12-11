// A fence, opened from a link (?src=<a USDZ the ArcSite engine exports>): the fence in 3D, its runs and their colors
// (the file's, or any of the user's own), and "View in your yard". Laid out as the prototype: on a phone the 3D view
// over a sheet; on a tablet in landscape or a desktop the 3D view beside a side panel. The same three.js scene goes
// into AR on Android (WebXR); on iPhone and iPad Quick Look opens the USDZ, repainted when the colors changed.

import { App as AntApp, Alert, Button, Flex, Grid, Modal, Spin, Typography } from 'antd'
import { ExportOutlined, RedoOutlined } from '@ant-design/icons'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type ChoiceSet, ModelUsdz, type Selections } from '../model_usdz.ts'
import { type ArKind, type ArNote, arKind } from '../viewer/ar_support.ts'
import { overlaidUsdz } from '../usdz_overlay.ts'
import { openQuickLook } from '../viewer/quick_look.ts'
import { FenceStage } from '../viewer/stage.ts'
import { type XrPhase, XrSession } from '../viewer/xr_session.ts'
import { ArOverlay } from './ArOverlay.tsx'
import { type FenceInfo, colorSetsOf, fenceInfoOf, manifestOf } from './fence_info.ts'
import { FencePanel, Stats, type Target, isCustom, setsOf } from './FencePanel.tsx'
import { back } from './router.ts'
import { ArIcon, RoundButton } from './ui.tsx'

interface Loaded {
  src: string
  usdz: ModelUsdz
  /** The colors on offer: the file's sets, or one for the whole fence where it has none. */
  sets: ChoiceSet[]
  stage: FenceStage
  xr: XrSession
  info: FenceInfo
}

function useLandscape(): boolean {
  const [landscape, setLandscape] = useState(() => innerWidth > innerHeight)
  useEffect(() => {
    const update = () => setLandscape(innerWidth > innerHeight)
    addEventListener('resize', update)
    return () => removeEventListener('resize', update)
  }, [])
  return landscape
}

export function FencePage({ src, color }: { src: string; color: string | null }) {
  const { message } = AntApp.useApp()
  const screens = Grid.useBreakpoint()
  const landscape = useLandscape()
  const wide = !!(screens.lg || (screens.md && landscape))

  const viewerRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selections, setSelections] = useState<Selections>({})
  // For a run in a color of the user's own: the option whose finish it took.
  const [bases, setBases] = useState<Selections>({})
  // The run whose colors are open; 'all' for every run.
  const [target, setTarget] = useState<Target>('all')
  // In AR the colors stay put away until the brush badge brings them up.
  const [arPaint, setArPaint] = useState(false)
  const [ar, setAr] = useState<ArKind | ArNote | null>(null)
  const [note, setNote] = useState<ArNote | null>(null)
  const [phase, setPhase] = useState<XrPhase | null>(null)

  // Load once: the model, the stage, the AR session it may go into.
  useEffect(() => {
    let stage: FenceStage | null = null
    const onPick = (set: ChoiceSet | null) => setTarget(set ? set.name : 'all')
    void (async () => {
      try {
        const [usdz, manifest] = await Promise.all([ModelUsdz.load(src), manifestOf(src)])
        stage = await FenceStage.load(viewerRef.current!, usdz, onPick)
        const xr = new XrSession(stage, overlayRef.current!, {
          onPhase: (p) => {
            setPhase(p)
            if (p !== 'placed') setArPaint(false)
            // Looking for the ground, or placing it again: no run picked.
            if (p === 'seeking' || p === 'aiming') setTarget('all')
          },
          onPick,
          onMiss: () => {
            setTarget('all')
            setArPaint(false)
          },
          onPaint: (set) => {
            setTarget(set ? set.name : 'all')
            setArPaint(true)
          },
          onNote: setNote,
        })
        if (import.meta.env.DEV) Object.assign(window, { stage, xr })
        // Opened in a color (from the samples page, say): every run that offers it, in it.
        const sets = colorSetsOf(usdz.sets, manifest)
        const initial: Selections = Object.fromEntries(sets.map((set) => [set.name, set.fileSelection]))
        if (color) {
          const wanted = color.toLowerCase()
          for (const set of usdz.sets) {
            const option = set.options.find((o) => o.label.toLowerCase() === wanted || o.name.toLowerCase() === wanted)
            if (option && option.name !== initial[set.name]) {
              initial[set.name] = option.name
              stage.setColor(set.name, option.name)
            }
          }
        }
        const info = fenceInfoOf(manifest, stage.size, usdz.sets.length)
        setSelections(initial)
        setLoaded({ src, usdz, sets, stage, xr, info })
        const kind = await arKind()
        setAr(kind)
        if (typeof kind === 'object') setNote(kind)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => stage?.dispose()
    // The page is keyed by its fence: a new one mounts a new page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The open run is outlined in the view; every run at once, none. In AR, only while the badges are up, to show
  // the run they act on: never over the colors as they change.
  useEffect(() => {
    if (!loaded) return
    const set = target !== 'all' && !arPaint ? loaded.usdz.sets.find((s) => s.name === target) ?? null : null
    loaded.stage.outline(set)
  }, [loaded, target, arPaint])

  const paint = useCallback(
    (option: string) => {
      if (!loaded) return
      const next = { ...selections }
      for (const set of setsOf(loaded.sets, target)) {
        if (!set.options.some((o) => o.name === option)) continue
        next[set.name] = option
        loaded.stage.setColor(set.name, option)
      }
      setSelections(next)
    },
    [loaded, selections, target],
  )

  // A color of the user's own, in the finish of the option the run had: stain stays stain, powder coat stays metal.
  const paintCustom = useCallback(
    (hex: string) => {
      if (!loaded) return
      const next = { ...selections }
      const nextBases = { ...bases }
      for (const set of setsOf(loaded.sets, target)) {
        const like = isCustom(selections[set.name]) ? bases[set.name] ?? set.fileSelection : selections[set.name]
        nextBases[set.name] = like
        next[set.name] = hex
        loaded.stage.setCustomColor(set.name, like, hex)
      }
      setBases(nextBases)
      setSelections(next)
    },
    [loaded, selections, bases, target],
  )

  const viewInYard = useCallback(() => {
    if (!loaded) return
    setNote(null)
    if (ar === 'webxr') void loaded.xr.start()
    else if (ar === 'quick-look') {
      try {
        openQuickLook(loaded.src, quickLookFileOf(loaded, selections, bases))
      } catch (e) {
        message.error(`AR: ${e}`)
      }
    }
  }, [loaded, ar, selections, bases, message])

  const share = useCallback(async () => {
    const data = { title: loaded?.info.title ?? 'Your fence', url: location.href }
    if (navigator.share) await navigator.share(data).catch(() => {})
    else {
      await navigator.clipboard.writeText(data.url)
      message.success('Link copied')
    }
  }, [loaded, message])

  const sets = loaded?.sets ?? []
  const info = loaded?.info
  const canAr = ar === 'webxr' || ar === 'quick-look'
  const panel = loaded && (
    <FencePanel
      layout={wide ? 'aside' : 'sheet'}
      sets={sets}
      selections={selections}
      target={target}
      onTarget={setTarget}
      onColor={paint}
      onCustom={paintCustom}
    />
  )
  const yardButton = (
    <Button type="primary" size="large" block disabled={!loaded || !canAr} onClick={viewInYard} className="yard">
      <ArIcon />
      View in your yard
    </Button>
  )

  return (
    <>
      <div className={`page ${wide ? 'wide' : 'phone'}`}>
        <div className="viewer">
          <div ref={viewerRef} className="canvas-host" />
          {!wide && info && (
            <Flex align="center" gap={12} className="viewer-head">
              <RoundButton icon="back" label="Back" onClick={back} />
              <Flex vertical style={{ flexGrow: 1, minWidth: 0 }}>
                <span className="title">{info.title}</span>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {info.subtitle}
                </Typography.Text>
              </Flex>
              <RoundButton icon="share" label="Share" onClick={share} />
            </Flex>
          )}
          {wide && (
            <div className="viewer-back">
              <RoundButton icon="back" label="Back" onClick={back} />
            </div>
          )}
          {note && (
            <Alert
              className="viewer-note"
              type="info"
              showIcon
              closable
              onClose={() => setNote(null)}
              message={note.text}
              description={
                (note.link || note.reload) && (
                  <Flex gap={12} align="center" wrap>
                    {note.link && (
                      <a href={note.link.href} target="_blank" rel="noopener noreferrer">
                        {note.link.label}
                      </a>
                    )}
                    {note.reload && (
                      <Button size="small" onClick={() => location.reload()}>
                        Reload
                      </Button>
                    )}
                  </Flex>
                )
              }
            />
          )}
          {loaded && (
            <Flex gap={8} className="viewer-foot">
              <span className="pill">Drag to turn · pinch to zoom{loaded.usdz.sets.length > 1 ? ' · tap a run' : ''}</span>
              <Button shape="round" icon={<RedoOutlined />} onClick={() => loaded.stage.resetView()} aria-label="Reset view" />
            </Flex>
          )}
          {!loaded && !error && (
            <Flex className="viewer-status" justify="center" align="center" vertical gap={12}>
              <Spin size="large" />
              <Typography.Text type="secondary">Loading your fence…</Typography.Text>
            </Flex>
          )}
          {error && (
            <Flex className="viewer-status" justify="center" align="center">
              <Alert type="error" showIcon message="Couldn’t open this fence." description={error} />
            </Flex>
          )}
        </div>
        <aside className="panel">
          {wide && info && (
            <Flex vertical gap={4}>
              <h1 className="title-lg">{info.title}</h1>
              <Typography.Text type="secondary">
                {info.subtitle}
                {sets.length > 1 ? ` · ${sets.length} runs` : ''}
              </Typography.Text>
            </Flex>
          )}
          {panel}
          {info && <Stats stats={info.stats} />}
          <Flex vertical gap={10} className="actions">
            {yardButton}
            {wide && (
              <Button size="large" block onClick={share} icon={<ExportOutlined />}>
                Share
              </Button>
            )}
          </Flex>
        </aside>
      </div>
      <div ref={overlayRef} className={`ar-overlay ${phase && phase !== 'starting' ? 'on' : ''}`}>
        {loaded && (
          <ArOverlay
            phase={phase}
            title={info?.title ?? ''}
            sets={sets}
            selections={selections}
            target={target}
            paintOpen={arPaint}
            onTarget={setTarget}
            onColor={paint}
            onCustom={paintCustom}
            onExit={() => loaded.xr.end()}
            onMove={() => loaded.xr.replace()}
            onClose={() => setArPaint(false)}
          />
        )}
      </div>
      <Modal
        open={phase === 'starting'}
        closable={false}
        centered
        width={320}
        footer={<Button onClick={() => loaded?.xr.cancel()}>Cancel</Button>}
      >
        <Flex vertical align="center" gap={14} style={{ padding: '12px 0' }}>
          <Spin size="large" />
          <span>Starting AR…</span>
          <Typography.Text type="secondary" style={{ textAlign: 'center', fontSize: 13 }}>
            If your phone asks to install or update Google Play Services for AR, do that first.
          </Typography.Text>
        </Flex>
      </Modal>
    </>
  )
}

// What Quick Look opens: null for the file as it is, while every color is the file's own; else the file under the
// page's choices.
function quickLookFileOf(loaded: Loaded, selections: Selections, bases: Selections): Uint8Array | null {
  if (loaded.sets.every((set) => selections[set.name] === set.fileSelection)) return null
  if (!loaded.usdz.sets.length) {
    const [whole] = loaded.sets
    const selection = selections[whole.name]
    return isCustom(selection) ? overlaidUsdz(loaded.usdz, [], { custom: selection }) : null
  }
  return overlaidUsdz(
    loaded.usdz,
    loaded.usdz.sets.map((set) => {
      const selection = selections[set.name] ?? set.fileSelection
      return isCustom(selection)
        ? { set: set.name, option: bases[set.name] ?? set.fileSelection, custom: selection }
        : { set: set.name, option: selection }
    }),
  )
}
