// The fence samples the fence3d test exports, each with a QR code a phone scans to open it in index.html. Served
// from this Mac, the code is for an iPhone on the same Wi-Fi, over plain http: Quick Look may refuse a model behind a
// certificate it does not trust. Published, it is the page's own address.

import qrcode from 'qrcode-generator'
import './samples.css'

declare const __LAN_HOST__: string

const kPhonePort = 5181 // the http server (npm run dev:http)

interface Sample {
  file: string
  material: string
  style: string
  height_ft: number
  color: string
  colors: { name: string; swatch: string }[]
}

function viewerUrlOf(sample: Sample): string {
  return `./?src=models/samples/${encodeURIComponent(sample.file)}`
}

function phoneUrlOf(sample: Sample): string {
  if (!__LAN_HOST__) return new URL(viewerUrlOf(sample), location.href).href
  const port = location.protocol === 'http:' && location.port ? location.port : String(kPhonePort)
  return `http://${__LAN_HOST__}:${port}/${viewerUrlOf(sample).slice(2)}`
}

function qrSvgOf(url: string): string {
  const code = qrcode(0, 'M')
  code.addData(url)
  code.make()
  return code.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
}

function swatchesOf(sample: Sample): HTMLElement {
  const list = document.createElement('ul')
  list.className = 'swatches'
  for (const color of sample.colors) {
    const item = document.createElement('li')
    item.classList.toggle('chosen', color.name === sample.color)
    item.innerHTML = `<i style="background:${color.swatch}"></i>`
    item.append(color.name)
    list.append(item)
  }
  return list
}

function cardOf(sample: Sample): HTMLElement {
  const url = phoneUrlOf(sample)
  const card = document.createElement('article')
  card.className = 'card'
  card.innerHTML = `<div class="qr">${qrSvgOf(url)}</div>`
  const info = document.createElement('div')
  info.className = 'info'
  const title = document.createElement('h2')
  title.textContent = `${sample.material} · ${sample.style}`
  const meta = document.createElement('p')
  meta.className = 'meta'
  meta.textContent = `${sample.height_ft} ft · ${sample.colors.length} color${sample.colors.length === 1 ? '' : 's'}`
  const link = document.createElement('a')
  link.href = viewerUrlOf(sample)
  link.textContent = sample.file
  info.append(title, meta, swatchesOf(sample), link)
  card.append(info)
  return card
}

async function main(): Promise<void> {
  const status = document.querySelector<HTMLElement>('.status')!
  try {
    const response = await fetch('models/samples/index.json')
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
    const samples: Sample[] = await response.json()
    samples.sort((a, b) => a.file.localeCompare(b.file))
    document.querySelector('.list')!.append(...samples.map(cardOf))
    if (__LAN_HOST__) document.querySelector('.target')!.textContent = `Codes open http://${__LAN_HOST__}:${kPhonePort}.`
    status.hidden = true
  } catch (error) {
    status.textContent = `Couldn't list the samples. ${error instanceof Error ? error.message : error}`
  }
}

void main()
