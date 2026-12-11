// The sample fences the fence3d test exports into public/models/samples, each USDZ with a manifest beside it; the dev
// server (and the build) lists them in models/samples/index.json.

declare const __LAN_HOST__: string

export interface SampleColor {
  name: string
  swatch: string
}

export interface Sample {
  file: string
  material: string
  style: string
  height_ft: number
  section_width_in?: number
  color: string
  colors: SampleColor[]
}

export const kSampleDir = 'models/samples/'

export const kMaterials = ['wood', 'vinyl', 'composite', 'chainlink', 'ornamental'] as const

const kMaterialLabels: Record<string, string> = {
  wood: 'Wood',
  vinyl: 'Vinyl',
  composite: 'Composite',
  chainlink: 'Chain link',
  ornamental: 'Ornamental',
}

export function materialLabelOf(material: string): string {
  return kMaterialLabels[material] ?? material
}

/** "Wood privacy lattice". */
export function titleOf(sample: Pick<Sample, 'material' | 'style'>): string {
  const style = sample.style.replace(/-/g, ' ')
  const material = materialLabelOf(sample.material)
  return style.toLowerCase() === sample.material ? material : `${material} ${style}`
}

export function srcOf(sample: Sample): string {
  return kSampleDir + sample.file
}

/** The photo scripts/thumbnails.mjs took of the sample in `color`. */
export function thumbnailOf(sample: Sample, color: string): string {
  return `${kSampleDir}thumbs/${sample.file.replace(/\.usdz$/, '')}--${slugOf(color)}.webp`
}

export function slugOf(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

let loading: Promise<Sample[]> | null = null

export function loadSamples(): Promise<Sample[]> {
  loading ??= fetch(kSampleDir + 'index.json')
    .then((response) => {
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
      return response.json() as Promise<Sample[]>
    })
    .then((samples) =>
      samples.sort(
        (a, b) =>
          kMaterials.indexOf(a.material as (typeof kMaterials)[number]) -
            kMaterials.indexOf(b.material as (typeof kMaterials)[number]) || a.style.localeCompare(b.style),
      ),
    )
    .catch((e) => {
      loading = null
      throw e
    })
  return loading
}

const kPhonePort = 5181 // the http server (npm run dev:http), for an iPhone: Quick Look may refuse a self-signed https

/** The address a phone scanning this page's code opens: served from this Mac, its LAN address; published, the page's. */
export function phoneUrlOf(viewerHref: string): string {
  const url = new URL(viewerHref, location.href)
  if (!__LAN_HOST__) return url.href
  const port = location.protocol === 'http:' && location.port ? location.port : String(kPhonePort)
  return `http://${__LAN_HOST__}:${port}${url.pathname}${url.search}`
}
