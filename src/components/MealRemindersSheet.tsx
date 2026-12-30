import { useCallback, useEffect, useId, useState } from 'react'
import { AppIcon } from './AppIcon.tsx'
import { Sheet } from './Sheet.tsx'
import { Button, ErrorText, Toggle } from './ui.tsx'
import { loadMealReminders, saveMealReminder } from '../lib/api.ts'
import {
  isValidMealReminderTime,
  mergeMealReminderSlots,
  type MealReminderSlot,
} from '../lib/meal-reminders.ts'
import { MEAL_ICON, MEAL_LABEL, type MealType } from '../lib/meals.ts'
import {
  isIosWithoutPwa,
  pushIsConfigured,
  subscribeToPush,
  type PushReadiness,
} from '../lib/push/permissions.ts'

const MEAL_TONE: Record<MealType, string> = {
  desayuno: 'bg-mostaza-claro text-tinta',
  almuerzo: 'bg-salvia-claro text-mostaza-ink',
  merienda: 'bg-rosa-claro text-rosa-texto',
  cena: 'bg-salvia-claro text-mostaza-ink',
  snack: 'bg-mostaza-claro text-tinta',
}

const timePill =
  'h-11 w-[88px] shrink-0 rounded-[18px] border-2 border-azul bg-sand-soft px-2 text-center font-display text-lg font-semibold tabular-nums text-mostaza-ink scheme-light'

type PushCardState =
  | 'loading'
  | 'prompt'
  | 'ready'
  | 'blocked'
  | 'unsupported'
  | 'ios'
  | 'not_configured'
  | 'error'

type SlotsState = 'loading' | 'ready' | 'error'

export function MealRemindersSheet({
  open,
  userId,
  onClose,
}: {
  open: boolean
  userId: string
  onClose: () => void
}) {
  const [pushState, setPushState] = useState<PushCardState>('loading')
  const [slotsState, setSlotsState] = useState<SlotsState>('loading')
  const [slots, setSlots] = useState<MealReminderSlot[]>([])
  const [busy, setBusy] = useState(false)
  const [pushMessage, setPushMessage] = useState('')
  const [slotError, setSlotError] = useState('')

  const refreshPush = useCallback(async () => {
    setPushState('loading')
    setPushMessage('')
    if (!pushIsConfigured()) {
      setPushState('not_configured')
      return
    }
    if (isIosWithoutPwa()) {
      setPushState('ios')
      return
    }
    if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) {
      setPushState('unsupported')
      return
    }
    if (Notification.permission === 'denied') {
      setPushState('blocked')
      return
    }
    if (Notification.permission === 'granted') {
      const registration = await navigator.serviceWorker.ready
      const sub = await registration.pushManager.getSubscription()
      setPushState(sub ? 'ready' : 'prompt')
      return
    }
    setPushState('prompt')
  }, [])

  const refreshSlots = useCallback(async () => {
    setSlotsState('loading')
    setSlotError('')
    try {
      const rows = await loadMealReminders(userId)
      setSlots(mergeMealReminderSlots(rows))
      setSlotsState('ready')
    } catch {
      setSlots([])
      setSlotsState('error')
    }
  }, [userId])

  useEffect(() => {
    if (!open) return
    void refreshPush()
    void refreshSlots()
  }, [open, refreshPush, refreshSlots])

  async function activate() {
    setBusy(true)
    setPushMessage('')
    try {
      const readiness: PushReadiness = await subscribeToPush(userId)
      if (readiness === 'ios_needs_pwa') {
        setPushState('ios')
        return
      }
      if (readiness === 'denied') {
        setPushState('blocked')
        return
      }
      if (readiness === 'unsupported') {
        setPushState('unsupported')
        return
      }
      if (readiness === 'not_configured') {
        setPushState('not_configured')
        return
      }
      setPushState('ready')
    } catch {
      setPushMessage('No pude activar los avisos. Revisá la conexión y probá de nuevo.')
      setPushState('prompt')
    } finally {
      setBusy(false)
    }
  }

  async function persist(next: MealReminderSlot, previous: MealReminderSlot) {
    setSlotError('')
    setSlots((current) => current.map((slot) => (slot.mealType === next.mealType ? next : slot)))
    try {
      const saved = await saveMealReminder({
        userId,
        mealType: next.mealType,
        localTime: next.localTime,
        active: next.active,
        id: next.id,
      })
      setSlots((current) =>
        current.map((slot) =>
          slot.mealType === next.mealType
            ? { ...next, id: saved.id, localTime: saved.localTime, active: saved.active, saved: true }
            : slot,
        ),
      )
    } catch {
      setSlots((current) => current.map((slot) => (slot.mealType === previous.mealType ? previous : slot)))
      setSlotError('No pude guardar el recordatorio.')
    }
  }

  function onToggle(mealType: MealType) {
    const current = slots.find((slot) => slot.mealType === mealType)
    if (!current || slotsState !== 'ready') return
    void persist({ ...current, active: !current.active }, current)
  }

  function onTimeChange(mealType: MealType, value: string) {
    setSlotError('')
    setSlots((current) =>
      current.map((slot) => (slot.mealType === mealType ? { ...slot, localTime: value } : slot)),
    )
  }

  function onTimeBlur(mealType: MealType, previousValid: string, value: string) {
    const current = slots.find((slot) => slot.mealType === mealType)
    if (!current || slotsState !== 'ready') return
    if (!isValidMealReminderTime(value)) {
      setSlots((list) =>
        list.map((slot) => (slot.mealType === mealType ? { ...slot, localTime: previousValid } : slot)),
      )
      setSlotError('Elegí una hora válida.')
      return
    }
    if (value === previousValid) return
    const next = { ...current, localTime: value }
    setSlots((list) => list.map((slot) => (slot.mealType === mealType ? next : slot)))
    void persist(next, { ...current, localTime: previousValid })
  }

  return (
    <Sheet open={open} title="Recordatorios" onClose={onClose}>
      <PushStatusCard
        state={pushState}
        busy={busy}
        message={pushMessage}
        onActivate={() => void activate()}
        onRetry={() => void refreshPush()}
      />

      <p className="mb-1 mt-1 text-sm font-semibold text-muted">Solo te avisamos si falta anotar esa comida.</p>

      {slotsState === 'loading' ? <p className="py-3 text-sm font-semibold text-muted">Cargando…</p> : null}

      {slotsState === 'error' ? (
        <div className="py-3">
          <ErrorText>No pude leer tus horarios.</ErrorText>
          <Button type="button" variant="alt" className="mt-3" onClick={() => void refreshSlots()}>
            Probar de nuevo
          </Button>
        </div>
      ) : null}

      {slotsState === 'ready'
        ? slots.map((slot, index) => (
            <MealReminderRow
              key={slot.mealType}
              slot={slot}
              last={index === slots.length - 1}
              onToggle={() => onToggle(slot.mealType)}
              onTimeChange={(value) => onTimeChange(slot.mealType, value)}
              onTimeBlur={(previousValid, value) => onTimeBlur(slot.mealType, previousValid, value)}
            />
          ))
        : null}

      <ErrorText>{slotError}</ErrorText>
    </Sheet>
  )
}

function MealReminderRow({
  slot,
  last,
  onToggle,
  onTimeChange,
  onTimeBlur,
}: {
  slot: MealReminderSlot
  last: boolean
  onToggle: () => void
  onTimeChange: (value: string) => void
  onTimeBlur: (previousValid: string, value: string) => void
}) {
  const labelId = useId()
  const [focusTime, setFocusTime] = useState(slot.localTime)
  return (
    <div
      className={`flex min-h-16 items-center gap-3 py-2 ${last ? '' : 'border-b border-line'}`}
    >
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${MEAL_TONE[slot.mealType]}`}>
        <AppIcon name={MEAL_ICON[slot.mealType]} />
      </span>
      <p id={labelId} className="min-w-0 flex-1 text-base font-bold text-title">
        {MEAL_LABEL[slot.mealType]}
      </p>
      <input
        type="time"
        aria-label={`Hora de ${MEAL_LABEL[slot.mealType]}`}
        value={slot.localTime}
        onFocus={() => setFocusTime(slot.localTime)}
        onChange={(event) => onTimeChange(event.target.value)}
        onBlur={(event) => onTimeBlur(focusTime, event.currentTarget.value)}
        className={timePill}
      />
      <Toggle labelledBy={labelId} checked={slot.active} onClick={onToggle} />
    </div>
  )
}

function PushStatusCard({
  state,
  busy,
  message,
  onActivate,
  onRetry,
}: {
  state: PushCardState
  busy: boolean
  message: string
  onActivate: () => void
  onRetry: () => void
}) {
  if (state === 'loading') {
    return (
      <section className="mb-3 rounded-2xl bg-sand px-4 py-4">
        <p className="text-sm font-semibold text-muted">Cargando…</p>
      </section>
    )
  }

  if (state === 'blocked') {
    return (
      <section className="mb-3 rounded-2xl bg-sand px-4 py-4">
        <p className="text-base font-bold text-title">Están bloqueados</p>
        <p className="mt-1 text-sm font-semibold text-muted">
          El navegador no deja que la app te avise. Se cambia en el navegador, no acá.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm font-semibold">
          <li>Tocá el candado de la barra de direcciones.</li>
          <li>Permisos › Notificaciones › Permitir.</li>
          <li>Si instalaste la app: mantené apretado el ícono › Información › Notificaciones.</li>
        </ol>
        <Button type="button" variant="alt" className="mt-4 w-full" onClick={onRetry}>
          Ya lo cambié
        </Button>
      </section>
    )
  }

  if (state === 'ios') {
    return (
      <section className="mb-3 rounded-2xl bg-sand px-4 py-4">
        <p className="text-base font-bold text-title">Primero, instalá la app</p>
        <p className="mt-1 text-sm font-semibold text-muted">
          Los avisos llegan solo si abrís A Medias desde la pantalla de inicio, no desde Safari.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm font-semibold">
          <li>Tocá Compartir.</li>
          <li>Elegí «Agregar a inicio».</li>
          <li>Abrí A Medias desde el ícono nuevo.</li>
        </ol>
        <p className="mt-3 text-sm font-semibold text-muted">Hace falta iOS 16.4 o más nuevo.</p>
      </section>
    )
  }

  if (state === 'unsupported') {
    return (
      <section className="mb-3 rounded-2xl bg-sand px-4 py-4">
        <p className="text-base font-bold text-title">Este navegador no avisa</p>
        <p className="mt-1 text-sm font-semibold text-muted">No puede recibir avisos con la app cerrada.</p>
        <p className="mt-2 text-sm font-semibold text-muted">
          Probá Chrome o Edge en Android, o Safari en iPhone con la app en inicio.
        </p>
      </section>
    )
  }

  if (state === 'not_configured') {
    return (
      <section className="mb-3 rounded-2xl bg-sand px-4 py-4">
        <p className="text-base font-bold text-title">Los avisos todavía no están listos</p>
      </section>
    )
  }

  return (
    <section className="mb-3 rounded-2xl bg-sand px-4 py-4">
      <p className="text-base font-bold text-title">Activar notificaciones en el celu</p>
      <p className="mt-1 text-sm font-semibold text-muted">Si el celular no está configurado, no enviamos nada.</p>
      {message ? (
        <p className="mt-2 text-sm font-bold text-tinta" role="alert">
          {message}
        </p>
      ) : null}
      <Button type="button" className="mt-3" onClick={onActivate} disabled={busy || state === 'ready'}>
        {busy ? 'Activando…' : state === 'ready' ? 'Activadas' : 'Activar'}
      </Button>
    </section>
  )
}
