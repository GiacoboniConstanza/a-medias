/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReportsScreen } from './ReportsScreen.tsx'

vi.mock('../components/FinanceTopBar.tsx', () => ({
  FinanceTopBar: () => <div data-testid="topbar" />,
}))

vi.mock('../components/FinanceSecondTitle.tsx', () => ({
  FinanceSecondTitle: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

vi.mock('../components/MonthSwitcher.tsx', () => ({
  MonthSwitcher: () => <div data-testid="month-switcher" />,
}))

vi.mock('../components/AppIcon.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}))

vi.mock('../context/AuthProvider.tsx', () => ({
  useAuth: () => ({ profile: { id: 'coty', displayName: 'Coty' } }),
}))

vi.mock('../context/ModulesProvider.tsx', () => ({
  useModules: () => ({ enabled: ['finanzas'], ready: true, error: '' }),
}))

vi.mock('../context/FinanceProvider.tsx', () => ({
  useFinance: () => ({
    data: {
      names: { coty: 'Coty' },
      bases: { coty: 100_000 },
      splitPercents: { coty: 100 },
      splitEven: false,
      salaryHistory: [{ amount: 100_000, effectiveFrom: '2026-01-01' }],
      splitNotice: null,
      categories: [],
      monthExpenses: [],
      lastLoggedOn: null,
      extrasThisMonth: [],
      savings: [],
      savingMoves: [],
      fixed: [],
      settlement: null,
      inviteCode: 'ABCD',
    },
    loading: false,
    error: '',
    refresh: async () => {},
  }),
}))

vi.mock('../lib/transfers.ts', () => ({
  loadLoanMovements: async () => ({ loans: [], repayments: [] }),
  loanMonthEffect: () => ({ given: 0, collected: 0, received: 0, paid: 0, net: 0 }),
}))

vi.mock('../lib/api.ts', async () => {
  const actual = await vi.importActual<typeof import('../lib/api.ts')>('../lib/api.ts')
  return {
    ...actual,
    loadMonthlySavingGoal: async () => null,
  }
})

vi.mock('../lib/salary.ts', () => ({
  effectiveSalary: () => 100_000,
}))

vi.mock('../context/MonthProvider.tsx', () => ({
  useMonth: () => ({
    month: '2026-12-01',
    title: 'Diciembre',
    isCurrent: true,
    previous: () => undefined,
    next: () => undefined,
    goToday: () => undefined,
  }),
}))

vi.mock('./YearScreen.tsx', () => ({
  YearReportView: () => <div>Vista anual</div>,
}))

afterEach(() => {
  cleanup()
})

function renderReports(initialTab?: 'mensual' | 'anual', search = '') {
  return render(
    <MemoryRouter initialEntries={[`/informes${search}`]}>
      <Routes>
        <Route path="/informes" element={<ReportsScreen initialTab={initialTab} />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ReportsScreen', () => {
  it('arranca en Mensual y cambia a Anual al tocar la pestaña', () => {
    renderReports('mensual')
    const mensual = screen.getByRole('tab', { name: 'Mensual' })
    const anual = screen.getByRole('tab', { name: 'Anual' })
    expect(mensual.getAttribute('aria-selected')).toBe('true')
    expect(anual.getAttribute('aria-selected')).toBe('false')
    expect(screen.getByTestId('month-switcher')).toBeTruthy()
    expect(screen.queryByText('Vista anual')).toBeNull()

    fireEvent.click(anual)
    expect(anual.getAttribute('aria-selected')).toBe('true')
    expect(mensual.getAttribute('aria-selected')).toBe('false')
    expect(screen.getByText('Vista anual')).toBeTruthy()
  })

  it('con initialTab="anual" arranca en Anual', () => {
    renderReports('anual')
    expect(screen.getByRole('tab', { name: 'Anual' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Mensual' }).getAttribute('aria-selected')).toBe('false')
    expect(screen.getByText('Vista anual')).toBeTruthy()
  })
})
