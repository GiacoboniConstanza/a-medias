/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MonthlySavingGoalCard } from './MonthlySavingGoalCard.tsx'
import type { SavingGoalStatus } from '../lib/saving-goal.ts'

vi.mock('./AppIcon.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}))

afterEach(() => {
  cleanup()
})

const baseStatus = (partial: Partial<SavingGoalStatus> = {}): SavingGoalStatus => ({
  isEnabled: true,
  mode: 'percent',
  value: 15,
  targetAmount: 150_000,
  savedAmount: 45_000,
  remaining: 105_000,
  percent: 30,
  barPercent: 30,
  isMet: false,
  missingBaseSalary: false,
  ...partial,
})

describe('MonthlySavingGoalCard', () => {
  it('desactivada muestra Configurar y abre al tocar', () => {
    const onOpen = vi.fn()
    render(<MonthlySavingGoalCard status={baseStatus({ isEnabled: false })} onOpen={onOpen} />)
    expect(screen.getByText('Configurar')).toBeTruthy()
    fireEvent.click(screen.getByRole('button'))
    expect(onOpen).toHaveBeenCalled()
  })

  it('en progreso muestra avance y falta separar', () => {
    render(<MonthlySavingGoalCard status={baseStatus()} onOpen={() => undefined} />)
    expect(screen.getByText('30% de tu meta')).toBeTruthy()
    expect(screen.getByText(/Falta separar/i)).toBeTruthy()
  })

  it('cumplida muestra píldora Cumplida', () => {
    render(
      <MonthlySavingGoalCard
        status={baseStatus({ isMet: true, percent: 120, barPercent: 100, remaining: 0, savedAmount: 180_000 })}
        onOpen={() => undefined}
      />,
    )
    expect(screen.getByText('Cumplida')).toBeTruthy()
    expect(screen.getByText('120% de tu meta')).toBeTruthy()
  })
})
