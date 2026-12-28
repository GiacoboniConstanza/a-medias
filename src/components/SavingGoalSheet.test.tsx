/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SavingGoalSheet } from './SavingGoalSheet.tsx'
import type { MonthlySavingGoal } from '../lib/saving-goal.ts'

const upsert = vi.fn()

vi.mock('./AppIcon.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}))

vi.mock('./Adornos.tsx', () => ({
  SheetStar: () => <span data-testid="sheet-star" />,
}))

vi.mock('../lib/api.ts', () => ({
  upsertMonthlySavingGoal: (...args: unknown[]) => upsert(...args),
}))

afterEach(() => {
  cleanup()
  upsert.mockReset()
})

const goal: MonthlySavingGoal = {
  userId: 'coty',
  enabled: true,
  mode: 'percent',
  value: 15,
  updatedAt: '2026-12-01T00:00:00.000Z',
}

describe('SavingGoalSheet', () => {
  it('muestra equivalencia con sueldo base en modo %', () => {
    render(
      <SavingGoalSheet
        open
        onClose={() => undefined}
        userId="coty"
        goal={goal}
        baseSalary={1_000_000}
        onSaved={async () => undefined}
      />,
    )
    expect(screen.getByText(/Con tu sueldo actual/i)).toBeTruthy()
    expect(screen.getByText(/Sueldo base vigente/i)).toBeTruthy()
    expect(screen.getByText(/Es 100% personal/i)).toBeTruthy()
    expect(screen.getByText(/Ahorros y en Informe del mes/i)).toBeTruthy()
  })

  it('guarda enabled false cuando el toggle está apagado', async () => {
    upsert.mockResolvedValue({ ...goal, enabled: false })
    const onSaved = vi.fn()
    const onClose = vi.fn()
    render(
      <SavingGoalSheet
        open
        onClose={onClose}
        userId="coty"
        goal={goal}
        baseSalary={1_000_000}
        onSaved={onSaved}
      />,
    )

    fireEvent.click(screen.getByRole('switch', { name: /Activar meta mensual/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(upsert).toHaveBeenCalled())
    expect(upsert.mock.calls[0]?.[1]).toMatchObject({ enabled: false })
    expect(onSaved).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })
})
