/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReminderSettingsSheet } from './ReminderSettingsSheet.tsx'
import { DEFAULT_REMINDER_PREFS, type ReminderPrefs } from '../lib/reminders.ts'

vi.mock('./AppIcon.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}))

vi.mock('./Adornos.tsx', () => ({
  SheetStar: () => <span data-testid="sheet-star" />,
}))

afterEach(() => {
  cleanup()
})

function prefs(partial: Partial<ReminderPrefs> = {}): ReminderPrefs {
  return {
    ...DEFAULT_REMINDER_PREFS,
    times: [...DEFAULT_REMINDER_PREFS.times],
    ...partial,
  }
}

function switchInSection(label: RegExp): HTMLElement {
  const section = screen.getByText(label).closest('section')
  if (!section) throw new Error('section not found')
  const toggle = section.querySelector('button[role="switch"]')
  if (!toggle) throw new Error('switch not found')
  return toggle as HTMLElement
}

describe('ReminderSettingsSheet', () => {
  it('muestra switches de gasto compartido y resumen del domingo', () => {
    render(
      <ReminderSettingsSheet
        open
        prefs={prefs({ notifyShared: true, sundaySummary: false })}
        partnerName="Maru"
        error=""
        onClose={() => undefined}
        onChange={() => undefined}
        onActivatePush={() => undefined}
      />,
    )

    expect(screen.getByText(/Cuando Maru carga un gasto compartido/i)).toBeTruthy()
    expect(screen.getByText(/Nunca ves sus gastos privados/i)).toBeTruthy()
    expect(screen.getByText(/Resumen del domingo/i)).toBeTruthy()
    expect(switchInSection(/Cuando Maru carga un gasto compartido/i).getAttribute('aria-checked')).toBe('true')
    expect(switchInSection(/Resumen del domingo/i).getAttribute('aria-checked')).toBe('false')
  })

  it('persiste notifyShared y sundaySummary al tocar los switches', () => {
    const onChange = vi.fn()
    render(
      <ReminderSettingsSheet
        open
        prefs={prefs({ notifyShared: true, sundaySummary: false })}
        partnerName="Maru"
        error=""
        onClose={() => undefined}
        onChange={onChange}
        onActivatePush={() => undefined}
      />,
    )

    fireEvent.click(switchInSection(/Cuando Maru carga un gasto compartido/i))
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ notifyShared: false })

    fireEvent.click(switchInSection(/Resumen del domingo/i))
    expect(onChange.mock.calls[1]?.[0]).toMatchObject({ sundaySummary: true })
  })
})
