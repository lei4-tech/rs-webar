import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { defineConfig, type Connect, type Plugin } from 'vite'

// Quick Look takes a model for what its Content-Type says.
const usdzType: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split('?')[0].endsWith('.usdz')) res.setHeader('Content-Type', 'model/vnd.usdz+zip')
  next()
}
const serveUsdzType: Plugin = {
  name: 'usdz-content-type',
  configureServer: (server) => void server.middlewares.use(usdzType),
  configurePreviewServer: (server) => void server.middlewares.use(usdzType),
}

// The samples page lists public/models/samples as it is now: each USDZ with the manifest the fence3d test wrote beside it.
const kSamples = new URL('./public/models/samples/', import.meta.url)
const kSampleList = 'models/samples/index.json'
const sampleListJson = (): string =>
  JSON.stringify(
    readdirSync(kSamples)
      .filter((file) => file.endsWith('.json') && file !== 'index.json')
      .map((file) => ({ file: file.replace(/\.json$/, '.usdz'), ...JSON.parse(readFileSync(new URL(file, kSamples), 'utf8')) })),
  )
const sampleList: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split('?')[0] !== `/${kSampleList}`) return next()
  res.setHeader('Content-Type', 'application/json')
  res.end(sampleListJson())
}
const serveSampleList: Plugin = {
  name: 'sample-list',
  configureServer: (server) => void server.middlewares.use(sampleList),
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: kSampleList, source: sampleListJson() })
  },
}

// The address a phone on the same Wi-Fi reaches this Mac at, for the codes on the samples page.
function lanHost(): string {
  const addresses = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, address: a.address })))
  return (addresses.find((a) => a.name === 'en0') ?? addresses[0])?.address ?? 'localhost'
}

// WebXR needs a secure page: the dev server serves https with a self-signed certificate, so an Android phone on the
// same Wi-Fi can open it (accept the warning once). HTTP=1 serves plain http instead, for iPhone: Quick Look may
// refuse a model behind a certificate it does not trust.
// A build is published (GitHub Pages), where its codes open the page's own address: no LAN address goes in it.
export default defineConfig(({ command }) => ({
  base: './',
  define: { __LAN_HOST__: JSON.stringify(command === 'serve' ? lanHost() : '') },
  plugins: process.env.HTTP ? [react(), serveUsdzType, serveSampleList] : [react(), serveUsdzType, serveSampleList, basicSsl()],
  build: { rollupOptions: { input: ['index.html', 'samples.html'] } },
}))
