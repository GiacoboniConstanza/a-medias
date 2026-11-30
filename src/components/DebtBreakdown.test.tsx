/**
 * @vitest-environment jsdom
 */
import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DebtBreakdownToggle } from './DebtBreakdown.tsx'
import type { DebtBreakdownView } from '../lib/debt-breakdown.ts'
import { formatMoney } from '../lib/format.ts'

afterEach(() => {
  cleanup()
})

const view: DebtBreakdownView = {
  title: 'Cómo calculamos el saldo de diciembre con Maru',
  transfers: {
    title: '1. Transferencias pendientes',
    note: 'sin contar devoluciones ni meses ya saldados',
    rows: [
      { label: 'Le pasaste', sign: '+', amount: 100 },
      { label: 'Te pasó', sign: '−', amount: 0 },
    ],
    subtotalLabel: 'Subtotal transferencias',
    subtotal: 100,
  },
  shared: {
    title: '2. Gastos compartidos de diciembre',
    note: `(total: ${formatMoney(50)})`,
    rows: [
      { label: 'Le tocaba a Maru (50%)', sign: '+', amount: 25 },
      { label: 'Pagó Maru', sign: '−', amount: 10 },
    ],
    subtotalLabel: 'Subtotal compartidos',
    subtotal: 15,
  },
  sumText: `${formatMoney(100)} + ${formatMoney(15)}`,
  total: 115,
  phrase: `Maru te debe ${formatMoney(115)}.`,
  signed: 115,
  amount: 115,
}

function Harness() {
  const [open, setOpen] = React.useState(false)
  return (
    <div>
      {!open ? <p data-testid="top-phrase">{view.phrase}</p> : null}
      <DebtBreakdownToggle view={view} open={open} onOpenChange={setOpen} />
    </div>
  )
}

describe('DebtBreakdownToggle', () => {
  it('arranca cerrado, se abre al tocar y oculta la frase de arriba', () => {
    Element.prototype.scrollIntoView = vi.fn()
    render(<Harness />)

    const button = screen.getByRole('button', { name: /Ver cómo se calcula/i })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByTestId('top-phrase')).toBeTruthy()
    expect(screen.queryByText(view.title)).toBeNull()

    fireEvent.click(button)

    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(screen.queryByTestId('top-phrase')).toBeNull()
    expect(screen.getByText(view.title)).toBeTruthy()
    expect(button.getAttribute('aria-controls')).toBeTruthy()
  })
})
