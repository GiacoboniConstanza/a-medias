import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { FinanceSecondTitle } from '../components/FinanceSecondTitle.tsx'
import { FinanceTopBar } from '../components/FinanceTopBar.tsx'
import { Card } from '../components/ui.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useFinance } from '../context/FinanceProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import { useMonth } from '../context/MonthProvider.tsx'
import { monthDebt, partnerId } from '../lib/derive.ts'
import { helpBackTo } from '../lib/finance-nav.ts'
import { isHubHome } from '../lib/modules.ts'
import { monthName } from '../lib/month.ts'
import { splitHelpCards } from '../lib/split-help.ts'
import { loadTransfers, type Transfer } from '../lib/transfers.ts'

function ExampleBox({ children }: { children: ReactNode }) {
  return <div className="mt-3 rounded-2xl bg-sand p-3 text-sm font-semibold leading-[1.45] text-title">{children}</div>
}

export function SplitHelpScreen() {
  const location = useLocation()
  const { profile } = useAuth()
  const { data } = useFinance()
  const { month } = useMonth()
  const { enabled } = useModules()
  const hub = isHubHome(enabled)
  const from = (location.state as { from?: string } | null)?.from
  const backTo = helpBackTo(from)
  const meId = profile?.id
  const otherId = data && meId ? partnerId(data, meId) : null
  const partnerName = (otherId && data?.names[otherId]) || null
  const [transfers, setTransfers] = useState<Transfer[]>([])

  useEffect(() => {
    let active = true
    loadTransfers()
      .then((rows) => {
        if (active) setTransfers(rows)
      })
      .catch(() => {
        if (active) setTransfers([])
      })
    return () => {
      active = false
    }
  }, [data])

  const debtInput =
    data && meId && otherId
      ? {
          meId,
          monthLabel: monthName(month),
          debt: monthDebt({ meId, partnerId: otherId, month, data, transfers }),
        }
      : null
  const cards = splitHelpCards(partnerName, debtInput)
  const icons = ['chart-pie', 'scale-balanced', 'right-left'] as const

  return (
    <>
      <FinanceTopBar hub={hub} name={profile?.displayName ?? ''} />
      <FinanceSecondTitle backTo={backTo} title="¿Cómo funciona?" />

      {cards.map((card, index) => (
        <Card key={card.title}>
          <h2 className="inline-flex items-center gap-2 font-display text-[17px] font-semibold text-title">
            <AppIcon name={icons[index] ?? 'circle-info'} className="text-mostaza-ink" />
            {card.title}
          </h2>
          {card.body ? <p className="mt-3 text-sm font-semibold leading-[1.45] text-title">{card.body}</p> : null}
          {card.breakdown ? (
            <div className="mt-3 space-y-1.5 text-sm font-semibold leading-[1.45] text-title">
              {card.breakdown.map((line, lineIndex) => (
                <p
                  key={`${line.kind}-${lineIndex}`}
                  className={
                    line.kind === 'title' || line.kind === 'section' || line.kind === 'conclusion'
                      ? 'font-bold'
                      : undefined
                  }
                >
                  {line.text}
                </p>
              ))}
            </div>
          ) : null}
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
