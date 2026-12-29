import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { isValidGs1Barcode, parseBarcodeInput, sanitizeBarcodeInput } from '../lib/barcode.ts'
import {
  getBarcodeDetector,
  openBarcodeCamera,
  setTorch,
  stopMediaStream,
} from '../lib/barcodeDetect.ts'
import { OFF_ATTR } from '../lib/meals.ts'
import { fetchOpenFoodFactsProduct, type OffProduct } from '../lib/openFoodFacts.ts'
import { AppIcon } from './AppIcon.tsx'
import { Sheet } from './Sheet.tsx'
import { Button, inputClass } from './ui.tsx'

type Phase =
  | { kind: 'closed' }
  | { kind: 'camera'; lookingUp?: string }
  | { kind: 'manual'; warning?: string }
  | { kind: 'notFound'; code: string; canRescan: boolean }
  | { kind: 'netError'; code: string; canRescan: boolean }

export function BarcodeScanButton({
  disabled,
  onClick,
}: {
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label="Escanear código de barras"
      disabled={disabled}
      onClick={onClick}
      className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl border-[1.5px] border-azul-ink bg-azul-claro text-tinta disabled:border-dashed disabled:bg-fondo-desactivado disabled:text-gris"
    >
      <AppIcon name="barcode" />
    </button>
  )
}

export function BarcodeScannerFlow({
  open,
  online,
  onClose,
  onProduct,
  onSearchByName,
  onManual,
  onNewRecipe,
}: {
  open: boolean
  online: boolean
  onClose: () => void
  onProduct: (product: OffProduct) => void
  onSearchByName: () => void
  onManual: () => void
  onNewRecipe?: () => void
}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'closed' })
  const [torchOn, setTorchOn] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [manualError, setManualError] = useState('')
  const [manualBusy, setManualBusy] = useState(false)
  const [manualNetError, setManualNetError] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const canRescanRef = useRef(false)
  const lookupAbort = useRef<AbortController | null>(null)
  const scanningRef = useRef(false)
  const openRef = useRef(open)
  openRef.current = open

  function releaseCamera() {
    scanningRef.current = false
    stopMediaStream(streamRef.current)
    streamRef.current = null
    trackRef.current = null
    setTorchOn(false)
    setTorchSupported(false)
    if (videoRef.current) videoRef.current.srcObject = null
  }

  function abortLookup() {
    lookupAbort.current?.abort()
    lookupAbort.current = null
  }

  function resetManualForm(code = '') {
    setManualCode(code)
    setManualError('')
    setManualBusy(false)
    setManualNetError(false)
  }

  function closeAll() {
    abortLookup()
    releaseCamera()
    setPhase({ kind: 'closed' })
    onClose()
  }

  async function startCamera() {
    abortLookup()
    releaseCamera()
    const result = await openBarcodeCamera()
    if (!openRef.current) {
      if (result.ok) stopMediaStream(result.stream)
      return
    }
    if (!result.ok) {
      canRescanRef.current = false
      resetManualForm()
      setPhase({ kind: 'manual', warning: result.message })
      return
    }
    canRescanRef.current = true
    streamRef.current = result.stream
    trackRef.current = result.track
    setTorchSupported(result.torch)
    setPhase({ kind: 'camera' })
  }

  useEffect(() => {
    if (!open) {
      abortLookup()
      releaseCamera()
      setPhase({ kind: 'closed' })
      return
    }
    void startCamera()
    return () => {
      abortLookup()
      releaseCamera()
    }
    // Solo al abrir/cerrar el flujo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (phase.kind !== 'camera') return
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return
    video.srcObject = stream
    void video.play().catch(() => undefined)

    let cancelled = false
    let frame = 0
    scanningRef.current = true

    async function loop() {
      if (cancelled || !scanningRef.current || phase.kind !== 'camera' || phase.lookingUp) return
      try {
        const detector = await getBarcodeDetector()
        if (cancelled || !video || video.readyState < 2) {
          frame = window.setTimeout(() => void loop(), 250)
          return
        }
        const codes = await detector.detect(video)
        const hit = codes.find((item) => isValidGs1Barcode(sanitizeBarcodeInput(item.rawValue)))
        if (hit && scanningRef.current) {
          const code = sanitizeBarcodeInput(hit.rawValue)
          scanningRef.current = false
          navigator.vibrate?.(40)
          releaseCameraKeepFrame(video)
          setPhase({ kind: 'camera', lookingUp: code })
          void lookupFromCamera(code)
          return
        }
      } catch {
        // Reintento en el próximo frame.
      }
      frame = window.setTimeout(() => void loop(), 280)
    }

    frame = window.setTimeout(() => void loop(), 320)
    return () => {
      cancelled = true
      window.clearTimeout(frame)
    }
  }, [phase])

  function releaseCameraKeepFrame(video: HTMLVideoElement) {
    // Congela el último cuadro: el stream se corta; el video queda en pausa.
    try {
      video.pause()
    } catch {
      // ignore
    }
    stopMediaStream(streamRef.current)
    streamRef.current = null
    trackRef.current = null
    setTorchOn(false)
  }

  async function lookupFromCamera(code: string) {
    abortLookup()
    const controller = new AbortController()
    lookupAbort.current = controller
    const result = await fetchOpenFoodFactsProduct(code, { signal: controller.signal })
    if (controller.signal.aborted || !openRef.current) return
    if (!result.ok) {
      setPhase({ kind: 'netError', code, canRescan: canRescanRef.current })
      return
    }
    if (!result.product) {
      setPhase({ kind: 'notFound', code, canRescan: canRescanRef.current })
      return
    }
    setPhase({ kind: 'closed' })
    onProduct(result.product)
    onClose()
  }

  async function lookupFromManual() {
    if (!online) {
      setManualNetError(false)
      setManualError('Necesitás internet para buscar este código.')
      return
    }
    const parsed = parseBarcodeInput(manualCode)
    if (!parsed.ok) {
      if (parsed.reason === 'incomplete' || parsed.reason === 'empty') return
      setManualError('Revisá los números: el código parece incompleto o mal tipeado.')
      return
    }
    setManualError('')
    setManualNetError(false)
    setManualBusy(true)
    abortLookup()
    const controller = new AbortController()
    lookupAbort.current = controller
    const result = await fetchOpenFoodFactsProduct(parsed.code, { signal: controller.signal })
    if (controller.signal.aborted || !openRef.current) return
    setManualBusy(false)
    if (!result.ok) {
      setManualNetError(true)
      return
    }
    if (!result.product) {
      setPhase({ kind: 'notFound', code: parsed.code, canRescan: canRescanRef.current })
      return
    }
    setPhase({ kind: 'closed' })
    onProduct(result.product)
    onClose()
  }

  async function toggleTorch() {
    const track = trackRef.current
    if (!track || !torchSupported) return
    const next = !torchOn
    const ok = await setTorch(track, next)
    if (ok) setTorchOn(next)
  }

  const [netBusy, setNetBusy] = useState(false)

  async function retryNetError(code: string) {
    abortLookup()
    const controller = new AbortController()
    lookupAbort.current = controller
    setNetBusy(true)
    const result = await fetchOpenFoodFactsProduct(code, { signal: controller.signal })
    if (controller.signal.aborted || !openRef.current) return
    lookupAbort.current = null
    setNetBusy(false)
    if (!result.ok) {
      setPhase({ kind: 'netError', code, canRescan: canRescanRef.current })
      return
    }
    if (!result.product) {
      setPhase({ kind: 'notFound', code, canRescan: canRescanRef.current })
      return
    }
    setPhase({ kind: 'closed' })
    onProduct(result.product)
    onClose()
  }

  if (!open && phase.kind === 'closed') return null

  const cameraOpen = phase.kind === 'camera'
  const manualOpen = phase.kind === 'manual'
  const notFoundOpen = phase.kind === 'notFound'
  const netErrorOpen = phase.kind === 'netError'
  const lookingUp = phase.kind === 'camera' ? phase.lookingUp : undefined
  const parsedManual = parseBarcodeInput(manualCode)
  const canSubmitManual = online && parsedManual.ok && !manualBusy

  return (
    <>
      {cameraOpen
        ? createPortal(
            <CameraScreen
              videoRef={videoRef}
              lookingUp={lookingUp}
              torchSupported={torchSupported}
              torchOn={torchOn}
              onToggleTorch={() => void toggleTorch()}
              onClose={() => {
                abortLookup()
                closeAll()
              }}
              onManual={() => {
                abortLookup()
                releaseCamera()
                resetManualForm()
                setPhase({ kind: 'manual' })
              }}
            />,
            document.body,
          )
        : null}

      <Sheet
        open={manualOpen}
        title="Código de barras"
        onClose={closeAll}
      >
        {phase.kind === 'manual' && phase.warning ? (
          <p
            role="status"
            className="mb-4 grid grid-cols-[20px_minmax(0,1fr)] gap-2.5 rounded-2xl border-[1.5px] border-mostaza-ink bg-mostaza-claro px-3.5 py-3 text-sm font-semibold leading-snug text-tinta"
          >
            <AppIcon name="circle-info" className="mt-0.5 text-mostaza-ink" />
            <span>{phase.warning}</span>
          </p>
        ) : null}
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-tinta">Número debajo de las barras</span>
          <span className="relative block">
            <AppIcon
              name="barcode"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-azul-ink"
            />
            <input
              value={manualCode}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              aria-label="Número debajo de las barras"
              onChange={(event) => {
                setManualCode(sanitizeBarcodeInput(event.target.value))
                setManualError('')
                setManualNetError(false)
              }}
              className={`${inputClass} border-2 border-azul-ink bg-card pl-11 font-bold tracking-wide tabular-nums`}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            />
          </span>
        </label>
        <p className="mt-1.5 text-sm font-semibold text-muted">Tiene 8, 12 o 13 números.</p>
        {manualError ? (
          <p role="status" className="mt-2 text-sm font-bold text-rosa-texto">
            {manualError}
          </p>
        ) : null}
        {manualNetError ? (
          <p role="status" className="mt-2 text-sm font-bold text-tinta">
            No pudimos consultar Open Food Facts. Probá de nuevo en un momento.
          </p>
        ) : null}
        {!online ? (
          <p role="status" className="mt-2 text-sm font-bold text-tinta">
            Necesitás internet para buscar este código.
          </p>
        ) : null}
        <Button
          className="mt-4"
          disabled={!canSubmitManual}
          aria-busy={manualBusy || undefined}
          onClick={() => void lookupFromManual()}
        >
          <span className="inline-flex items-center justify-center gap-2">
            <AppIcon name="magnifying-glass" />
            {manualBusy ? 'Buscando…' : 'Buscar producto'}
          </span>
        </Button>
        <p className="mt-3 text-center text-sm font-medium text-muted">{OFF_ATTR}</p>
      </Sheet>

      <Sheet
        open={notFoundOpen}
        title="No encontramos este paquete"
        onClose={closeAll}
      >
        {phase.kind === 'notFound' ? (
          <NotFoundBody
            code={phase.code}
            canRescan={phase.canRescan}
            showNewRecipe={Boolean(onNewRecipe)}
            onSearchByName={() => {
              closeAll()
              onSearchByName()
            }}
            onManual={() => {
              closeAll()
              onManual()
            }}
            onNewRecipe={
              onNewRecipe
                ? () => {
                    closeAll()
                    onNewRecipe()
                  }
                : undefined
            }
            onRescan={() => {
              if (phase.canRescan) void startCamera()
              else {
                resetManualForm(phase.code)
                setPhase({ kind: 'manual' })
              }
            }}
          />
        ) : null}
      </Sheet>

      <Sheet
        open={netErrorOpen}
        title="No pudimos consultar Open Food Facts"
        onClose={closeAll}
      >
        {phase.kind === 'netError' ? (
          <NetErrorBody
            code={phase.code}
            busy={netBusy}
            onRetry={() => void retryNetError(phase.code)}
            onRescan={() => {
              setNetBusy(false)
              void startCamera()
            }}
          />
        ) : null}
      </Sheet>
    </>
  )
}

function NetErrorBody({
  code,
  busy,
  onRetry,
  onRescan,
}: {
  code: string
  busy: boolean
  onRetry: () => void
  onRescan: () => void
}) {
  return (
    <div>
      <p className="inline-flex items-center gap-2 text-sm font-semibold text-muted">
        <AppIcon name="barcode" className="text-azul-ink" />
        <span>
          Código leído: <span className="font-bold tracking-wide text-tinta tabular-nums">{code}</span>
        </span>
      </p>
      <p className="mt-3 text-sm font-semibold text-muted">Probá de nuevo en un momento.</p>
      <div className="mt-4 space-y-2.5">
        <Button disabled={busy} aria-busy={busy || undefined} onClick={onRetry}>
          {busy ? 'Buscando…' : 'Reintentar'}
        </Button>
        <Button variant="alt" disabled={busy} onClick={onRescan}>
          <span className="inline-flex items-center justify-center gap-2">
            <AppIcon name="rotate-right" /> Volver a escanear
          </span>
        </Button>
      </div>
    </div>
  )
}

function NotFoundBody({
  code,
  canRescan,
  showNewRecipe,
  onSearchByName,
  onManual,
  onNewRecipe,
  onRescan,
}: {
  code: string
  canRescan: boolean
  showNewRecipe: boolean
  onSearchByName: () => void
  onManual: () => void
  onNewRecipe?: () => void
  onRescan: () => void
}) {
  return (
    <div>
      <p className="inline-flex items-center gap-2 text-sm font-semibold text-muted">
        <AppIcon name="barcode" className="text-azul-ink" />
        <span>
          Código leído: <span className="font-bold tracking-wide text-tinta tabular-nums">{code}</span>
        </span>
      </p>
      <p className="mt-3 text-sm font-semibold text-muted">
        Este código no está en Open Food Facts. Elegí cómo seguir:
      </p>
      <div className="mt-4 flex flex-col gap-2.5">
        <Button onClick={onSearchByName}>
          <span className="inline-flex items-center justify-center gap-2">
            <AppIcon name="box-open" /> Buscar por nombre en envasados
          </span>
        </Button>
        <Button variant="alt" onClick={onManual}>
          <span className="inline-flex items-center justify-center gap-2">
            <AppIcon name="pen" /> Cargarlo a mano
          </span>
        </Button>
        {showNewRecipe && onNewRecipe ? (
          <Button variant="alt" onClick={onNewRecipe}>
            <span className="inline-flex items-center justify-center gap-2">
              <AppIcon name="book-open" /> Armar una receta nueva
            </span>
          </Button>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onRescan}
        className="mt-1.5 flex min-h-11 w-full items-center justify-center gap-2 text-sm font-bold text-azul-ink"
      >
        <AppIcon name={canRescan ? 'rotate-right' : 'keyboard'} />
        {canRescan ? 'Volver a escanear' : 'Corregir el número'}
      </button>
      <p className="mt-2.5 text-center text-sm font-medium text-muted">{OFF_ATTR}</p>
    </div>
  )
}

function CameraScreen({
  videoRef,
  lookingUp,
  torchSupported,
  torchOn,
  onToggleTorch,
  onClose,
  onManual,
}: {
  videoRef: RefObject<HTMLVideoElement>
  lookingUp?: string
  torchSupported: boolean
  torchOn: boolean
  onToggleTorch: () => void
  onClose: () => void
  onManual: () => void
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      root?.removeAttribute('inert')
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [onClose])

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col outline-none"
      style={{ background: '#141A21', color: '#FFFAF3' }}
    >
      <header
        className="grid items-center gap-2 px-4 pb-3 pt-4"
        style={{ gridTemplateColumns: '44px minmax(0,1fr) 44px' }}
      >
        <button
          type="button"
          aria-label="Cerrar escáner"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] text-lg"
          style={{ background: '#26303D', borderColor: '#96A4BE', color: '#FFFAF3' }}
        >
          <AppIcon name="xmark" />
        </button>
        <h1 id={titleId} className="text-center font-display text-[22px] font-semibold leading-tight">
          Escanear paquete
        </h1>
        {torchSupported ? (
          <button
            type="button"
            aria-label={torchOn ? 'Apagar linterna' : 'Prender linterna'}
            aria-pressed={torchOn}
            onClick={onToggleTorch}
            className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] text-lg"
            style={{ background: '#26303D', borderColor: '#96A4BE', color: '#FFFAF3' }}
          >
            <AppIcon name="bolt" />
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 pb-7 pt-5">
        <div
          className="relative flex items-center justify-center overflow-hidden rounded-2xl border-[1.5px]"
          style={{ width: 310, height: 176, background: '#1F2936', borderColor: '#596880' }}
          role="img"
          aria-label="Visor de cámara para código de barras"
        >
          <video
            ref={videoRef}
            muted
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
          <Corner className="left-[-2px] top-[-2px] rounded-tl-2xl border-l-[3px] border-t-[3px]" />
          <Corner className="right-[-2px] top-[-2px] rounded-tr-2xl border-r-[3px] border-t-[3px]" />
          <Corner className="bottom-[-2px] left-[-2px] rounded-bl-2xl border-b-[3px] border-l-[3px]" />
          <Corner className="bottom-[-2px] right-[-2px] rounded-br-2xl border-b-[3px] border-r-[3px]" />
          {!lookingUp ? (
            <span
              className="relative z-10 h-0.5 w-[254px] rounded-full"
              style={{ background: 'rgba(230,169,64,0.7)' }}
              aria-hidden="true"
            />
          ) : null}
        </div>
        {lookingUp ? (
          <p role="status" className="mt-6 text-center text-base font-semibold" style={{ color: '#FFFAF3' }}>
            Buscando el código {lookingUp}…
          </p>
        ) : (
          <>
            <p className="mt-6 text-center text-base font-semibold" style={{ color: '#FFFAF3' }}>
              Apuntá al código de barras del paquete.
            </p>
            <p className="mt-1.5 text-center text-sm font-medium" style={{ color: '#D5DCE6' }}>
              Se lee solo, sin tocar nada.
            </p>
          </>
        )}
      </main>

      <footer
        className="flex flex-col items-center gap-3 border-t px-4 pb-7 pt-4"
        style={{ background: '#1B242E', borderColor: '#394657' }}
      >
        <button
          type="button"
          onClick={onManual}
          disabled={Boolean(lookingUp)}
          className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full border-[1.5px] text-base font-bold disabled:opacity-60"
          style={{ background: '#2B3645', borderColor: '#A8B5D1', color: '#FFFAF3' }}
        >
          <AppIcon name="keyboard" />
          Escribir el código a mano
        </button>
        <p className="text-center text-sm font-medium" style={{ color: '#D5DCE6' }}>
          {OFF_ATTR}
        </p>
      </footer>
    </div>
  )
}

function Corner({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 h-[26px] w-[26px] border-mostaza ${className}`}
    />
  )
}
