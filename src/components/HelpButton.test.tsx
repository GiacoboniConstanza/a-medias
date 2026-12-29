/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HelpButton } from './HelpButton.tsx'
import { FINANCE_HELP_IDS } from '../lib/finance-help.ts'

vi.mock('./AppIcon.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}))

vi.mock('./Adornos.tsx', () => ({
  SheetStar: () => <span data-testid="sheet-star" />,
}))

afterEach(() => {
  cleanup()
})

describe('HelpButton + FinanceHelpSheet', () => {
  it('cubre una entrada de ayuda por pantalla listada', () => {
    expect(FINANCE_HELP_IDS).toHaveLength(17)
  })

  it('abre la hoja con título, Ejemplo y Tip, y vuelve el foco al cerrar', async () => {
    render(
      <MemoryRouter>
        <HelpButton helpId="resumen" partnerName="Maru" />
      </MemoryRouter>,
    )

    const trigger = screen.getByRole('button', { name: 'Ayuda de esta pantalla' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    fireEvent.click(trigger)

    expect(await screen.findByText('Resumen')).toBeTruthy()
    expect(screen.getByText('Ejemplo')).toBeTruthy()
    expect(screen.getByText('Tip')).toBeTruthy()
    expect(screen.getByText(/Cómo funciona/)).toBeTruthy()

    const dialog = screen.getByRole('dialog')
    const close = dialog.querySelector('[aria-label="Cerrar"]')
    expect(close).toBeTruthy()
    fireEvent.click(close!)
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger)
    })
  })
})
