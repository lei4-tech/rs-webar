// Photographs every sample fence in every color for the samples page: public/models/samples/thumbs/<name>--<color>.webp.
// Run it after the samples change, with the dev server up:
//   npm run dev            (in another terminal)
//   npm run thumbnails     (or: node scripts/thumbnails.mjs https://localhost:5173)
// It drives headless Chrome (CHROME=/path/to/chrome to pick another) on the app's ?thumb= page, which draws the
// fence alone on the stage, framed for a card.

import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const base = (process.argv[2] ?? 'https://localhost:5173').replace(/\/$/, '')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const samplesDir = new URL('../public/models/samples/', import.meta.url)
const outDir = new URL('thumbs/', samplesDir)
const [width, height] = [640, 480]

const slugOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const samples = readdirSync(samplesDir)
  .filter((f) => f.endsWith('.json') && f !== 'index.json')
  .map((f) => ({ file: f.replace(/\.json$/, '.usdz'), ...JSON.parse(readFileSync(new URL(f, samplesDir), 'utf8')) }))

const profile = join(tmpdir(), `fence-thumbs-${process.pid}`)
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--ignore-certificate-errors', '--use-angle=metal', '--enable-gpu', `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const browserWs = await new Promise((resolve, reject) => {
  let text = ''
  browser.stderr.on('data', (chunk) => {
    text += chunk
    const match = text.match(/DevTools listening on (ws:\/\/\S+)/)
    if (match) resolve(match[1])
  })
  browser.on('exit', () => reject(new Error(`Chrome exited:\n${text}`)))
})
const port = new URL(browserWs).port
const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
const ws = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl)
let id = 0
const pending = new Map()
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
ws.onmessage = (m) => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) } }
await new Promise((resolve) => (ws.onopen = resolve))
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
let count = 0
try {
  for (const sample of samples) {
    for (const color of sample.colors) {
      const url = `${base}/?thumb=${encodeURIComponent('models/samples/' + sample.file)}&color=${encodeURIComponent(color.name)}`
      await send('Page.navigate', { url })
      let ready = false
      for (let t = 0; t < 80 && !ready; t++) {
        await sleep(250)
        ready = await evaluate('!!window.thumbReady')
      }
      if (!ready) throw new Error(`${sample.file} in ${color.name} never drew`)
      await sleep(300)
      const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 82 })
      const name = `${sample.file.replace(/\.usdz$/, '')}--${slugOf(color.name)}.webp`
      writeFileSync(new URL(name, outDir), Buffer.from(shot.result.data, 'base64'))
      count++
      console.log(name)
    }
  }
} finally {
  ws.close()
  const exited = new Promise((resolve) => browser.once('exit', resolve))
  browser.kill()
  await exited
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
console.log(`${count} thumbnails in public/models/samples/thumbs/`)
