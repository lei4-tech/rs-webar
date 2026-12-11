// The sample fences, as the prototype's Samples screen: a row of material chips over a grid of cards, each a photo
// of the fence in the color picked under it. The grid widens with the screen (two columns on a phone, up to five on
// a desktop). On a desktop each card also carries the code a phone scans to open the sample there.

import { Popover, Result, Spin } from 'antd'
import qrcode from 'qrcode-generator'
import { useEffect, useMemo, useState } from 'react'
import { hrefOf, navigate } from './router.ts'
import { type Sample, kMaterials, loadSamples, materialLabelOf, phoneUrlOf, srcOf, thumbnailOf, titleOf } from './samples.ts'
import { Icon, PageBar, Shell, useWide } from './ui.tsx'

type Filter = 'all' | (typeof kMaterials)[number]

// A desktop's mouse: the device you'd scan a card's code from is another one, a phone.
const kDesktop = matchMedia('(pointer: fine)').matches

export function Samples() {
  const wide = useWide()
  const [samples, setSamples] = useState<Sample[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  useEffect(() => {
    loadSamples().then(setSamples, (e) => setError(String(e)))
  }, [])

  const shown = useMemo(() => (samples ?? []).filter((s) => filter === 'all' || s.material === filter), [samples, filter])
  const materials = useMemo(() => kMaterials.filter((m) => samples?.some((s) => s.material === m)), [samples])

  return (
    <Shell active="samples">
      <div className="samples">
        {wide ? (
          <div className="samples-head">
            <h1>Sample fences</h1>
            <p>Open one in 3D, try its colors, then view it in your yard.</p>
          </div>
        ) : (
          <PageBar title="Sample fences" right={samples && <span className="page-bar-meta">{shown.length} styles</span>} />
        )}
        <div className="chips" role="group" aria-label="Material">
          {(['all', ...materials] as Filter[]).map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={filter === m} onClick={() => setFilter(m)}>
              {m === 'all' ? 'All' : materialLabelOf(m)}
            </button>
          ))}
          {wide && samples && <span className="chips-meta">{shown.length} styles</span>}
        </div>
        {!samples && !error && (
          <div className="center-status">
            <Spin size="large" />
          </div>
        )}
        {error && <Result status="warning" title="Couldn’t load the samples." subTitle={error} />}
        <div className="sample-grid">
          {shown.map((sample) => (
            <SampleCard key={sample.file} sample={sample} showCode={kDesktop} />
          ))}
        </div>
      </div>
    </Shell>
  )
}

function SampleCard({ sample, showCode }: { sample: Sample; showCode: boolean }) {
  const [color, setColor] = useState(sample.color)
  const route = { page: 'fence' as const, src: srcOf(sample), color: color === sample.color ? null : color }
  const open = () => navigate(route)
  const count = sample.colors.length
  return (
    <article className="sample-card">
      <a
        className="sample-photo"
        href={hrefOf(route)}
        onClick={(e) => {
          e.preventDefault()
          open()
        }}
      >
        <img src={thumbnailOf(sample, color)} alt={`${titleOf(sample)} in ${color}`} loading="lazy" />
        <span className="sample-tag">{sample.height_ft} ft</span>
      </a>
      <div className="sample-body">
        <div className="sample-text">
          <button type="button" className="sample-name" onClick={open}>
            {titleOf(sample)}
          </button>
          <span className="sample-meta">
            {color} · {count} color{count === 1 ? '' : 's'}
          </span>
        </div>
        <div className="sample-foot">
          <div className="dots" role="group" aria-label="Color">
            {sample.colors.map((c) => (
              <button
                key={c.name}
                type="button"
                className="dot-button"
                aria-label={c.name}
                title={c.name}
                aria-pressed={c.name === color}
                style={{ background: c.swatch }}
                onClick={() => setColor(c.name)}
              />
            ))}
          </div>
          {showCode && <PhoneCode href={hrefOf(route)} title={titleOf(sample)} />}
        </div>
      </div>
    </article>
  )
}

function PhoneCode({ href, title }: { href: string; title: string }) {
  const url = phoneUrlOf(href)
  const svg = useMemo(() => {
    const code = qrcode(0, 'M')
    code.addData(url)
    code.make()
    return code.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
  }, [url])
  return (
    <Popover
      trigger="click"
      placement="top"
      content={
        <div className="phone-code">
          <div className="phone-code-svg" dangerouslySetInnerHTML={{ __html: svg }} />
          <b>{title}</b>
          <span>Scan with your phone to see it in your yard.</span>
        </div>
      }
    >
      <button type="button" className="code-button" aria-label="Open on your phone">
        <Icon name="qr" size={18} width={1.8} />
      </button>
    </Popover>
  )
}
