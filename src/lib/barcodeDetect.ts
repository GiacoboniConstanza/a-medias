/** Detector de código de barras: BarcodeDetector nativo o ponyfill WASM (D7). */

const FORMATS = ['ean_13', 'ean_8', 'upc_a'] as const

export type BarcodeHit = { rawValue: string; format: string }

type Detector = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string; format: string }>>
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => Detector
  }
}

let detectorPromise: Promise<Detector> | null = null

async function loadFallbackDetector(): Promise<Detector> {
  const [{ BarcodeDetector, prepareZXingModule }, wasmUrl] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url').then((mod) => mod.default as string),
  ])
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : `${prefix}${path}`),
    },
  })
  return new BarcodeDetector({ formats: [...FORMATS] })
}

async function createDetector(): Promise<Detector> {
  const Native = typeof window !== 'undefined' ? window.BarcodeDetector : undefined
  if (Native) {
    try {
      return new Native({ formats: [...FORMATS] })
    } catch {
      // Safari/Chromium a veces exponen la clase sin soportar estos formatos.
    }
  }
  return loadFallbackDetector()
}

export function getBarcodeDetector(): Promise<Detector> {
  detectorPromise ??= createDetector()
  return detectorPromise
}

export type CameraOpenResult =
  | { ok: true; stream: MediaStream; track: MediaStreamTrack; torch: boolean }
  | {
      ok: false
      reason: 'unsupported' | 'denied' | 'notFound' | 'busy' | 'other'
      message: string
    }

const MANUAL_MESSAGES = {
  unsupported: 'Este dispositivo no tiene cámara disponible. Escribí el número del paquete acá abajo.',
  denied: 'El permiso de cámara está bloqueado. Escribí el número del paquete acá abajo.',
  notFound: 'Este dispositivo no tiene cámara disponible. Escribí el número del paquete acá abajo.',
  busy: 'No pudimos abrir la cámara. Escribí el número del paquete acá abajo.',
  other: 'No pudimos abrir la cámara. Escribí el número del paquete acá abajo.',
} as const

export function manualWarningForCameraFailure(reason: keyof typeof MANUAL_MESSAGES): string {
  return MANUAL_MESSAGES[reason]
}

export async function openBarcodeCamera(): Promise<CameraOpenResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { ok: false, reason: 'unsupported', message: MANUAL_MESSAGES.unsupported }
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    })
    const track = stream.getVideoTracks()[0]
    if (!track) {
      stream.getTracks().forEach((item) => item.stop())
      return { ok: false, reason: 'notFound', message: MANUAL_MESSAGES.notFound }
    }
    const caps = track.getCapabilities?.() as { torch?: boolean } | undefined
    return { ok: true, stream, track, torch: Boolean(caps?.torch) }
  } catch (error) {
    const name = error instanceof DOMException ? error.name : ''
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return { ok: false, reason: 'denied', message: MANUAL_MESSAGES.denied }
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      return { ok: false, reason: 'notFound', message: MANUAL_MESSAGES.notFound }
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return { ok: false, reason: 'busy', message: MANUAL_MESSAGES.busy }
    }
    return { ok: false, reason: 'other', message: MANUAL_MESSAGES.other }
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((track) => track.stop())
}

export async function setTorch(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  try {
    await track.applyConstraints({
      advanced: [{ torch: on } as unknown as MediaTrackConstraintSet],
    })
    return true
  } catch {
    return false
  }
}
