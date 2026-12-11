// Reading a QR code from a camera frame or a photo: the browser's BarcodeDetector where it has one (Chrome on
// Android), else jsQR (Safari on iPhone and iPad), loaded only then.

type Source = HTMLVideoElement | HTMLImageElement | ImageBitmap

interface Detector {
  detect(source: Source): Promise<{ rawValue: string }[]>
}

let detector: Promise<Detector | null> | null = null

async function nativeDetector(): Promise<Detector | null> {
  const Native = (globalThis as { BarcodeDetector?: any }).BarcodeDetector
  if (!Native) return null
  try {
    const formats: string[] = await Native.getSupportedFormats()
    return formats.includes('qr_code') ? new Native({ formats: ['qr_code'] }) : null
  } catch {
    return null
  }
}

const canvas = document.createElement('canvas')

/** The text of the first QR code in `source`, or null. */
export async function readQr(source: Source): Promise<string | null> {
  detector ??= nativeDetector()
  const native = await detector
  if (native) {
    const codes = await native.detect(source).catch(() => [])
    return codes[0]?.rawValue ?? null
  }
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height
  if (!width || !height) return null
  // Scanned at most 800 px across: enough for a code filling part of the frame, and quick on a phone.
  const scale = Math.min(1, 800 / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const { default: jsQR } = await import('jsqr')
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data ?? null
}

/** The text of the QR code in a photo the user picked. */
export async function readQrFromFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file)
  try {
    return await readQr(bitmap)
  } finally {
    bitmap.close()
  }
}
