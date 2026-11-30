import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { SectionHeader } from '../components/SectionHeader.tsx'
import { Card } from '../components/ui.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useFinance } from '../context/FinanceProvider.tsx'
import { partnerId } from '../lib/derive.ts'
import { helpBackTo } from '../lib/finance-nav.ts'
import { splitHelpCards } from '../lib/split-help.ts'

function ExampleBox({ children }: { children: ReactNode }) {
  return <div className="mt-3 rounded-2xl bg-sand p-3 text-sm font-semibold leading-[1.45] text-title">{children}</div>
}

export function SplitHelpScreen() {
  const location = useLocation()
  const { profile } = useAuth()
  const { data } = useFinance()
  const from = (location.state as { from?: string } | null)?.from
  const backTo = helpBackTo(from)
  const meId = profile?.id
  const otherId = data && meId ? partnerId(data, meId) : null
  const partnerName = (otherId && data?.names[otherId]) || null
  const cards = splitHelpCards(partnerName)
  const icons = ['chart-pie', 'scale-balanced', 'right-left'] as const

  return (
    <>
      <SectionHeader lead="back" backTo={backTo} title="¿Cómo funciona?" screenTitle />

      {cards.map((card, index) => (
        <Card key={card.title}>
          <h2 className="inline-flex items-center gap-2 font-display text-[17px] font-semibold text-title">
            <AppIcon name={icons[index] ?? 'circle-info'} className="text-mostaza-ink" />
            {card.title}
          </h2>
          <p className="mt-3 text-sm font-semibold leading-[1.45] text-title">{card.body}</p>
          {card.example ? (
            <ExampleBox>
              <p className="text-sm font-bold text-azul-ink">Ejemplo</p>
              <p className="mt-2">{card.example}</p>
            </ExampleBox>
          ) : null}
        </Card>
      ))}
    </>
  )
}
