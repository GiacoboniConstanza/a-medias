/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FinanceTopBar } from './FinanceTopBar.tsx'

vi.mock('./AppIcon.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}))

vi.mock('./NotificationBell.tsx', () => ({
  NotificationBell: () => <button type="button" aria-label="Notificaciones" />,
}))

vi.mock('./Adornos.tsx', () => ({
  SheetStar: () => <span data-testid="sheet-star" />,
}))

vi.mock('../context/ModulesProvider.tsx', () => ({
  useModules: () => ({ enabled: { finanzas: true } }),
}))

afterEach(() => {
  cleanup()
})

describe('FinanceTopBar · botón de ayuda', () => {
  it('muestra el ? cuando hay helpId', () => {
    render(
      <MemoryRouter>
        <FinanceTopBar hub={false} name="Coty" helpId="movimientos" partnerName="Maru" />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Ayuda de esta pantalla' })).toBeTruthy()
  })

  it('no muestra el ? en Ajustes (sin helpId)', () => {
    render(
      <MemoryRouter initialEntries={['/ajustes']}>
        <FinanceTopBar hub={false} name="Coty" />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: 'Ayuda de esta pantalla' })).toBeNull()
  })
})
