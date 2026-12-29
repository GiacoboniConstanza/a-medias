import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { FinanceSecondTitle } from '../components/FinanceSecondTitle.tsx'
import { FinanceTopBar } from '../components/FinanceTopBar.tsx'
import { SavingGoalSheet } from '../components/SavingGoalSheet.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useFinance } from '../context/FinanceProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import { useMonth } from '../context/MonthProvider.tsx'
import { loadMonthlySavingGoal, type MonthlySavingGoal } from '../lib/api.ts'
import { FINANCE_SETTINGS_ROWS, financeHomeBackTo } from '../lib/finance-nav.ts'
import { isHubHome } from '../lib/modules.ts'
import { savingGoalSettingsSubtitle } from '../lib/saving-goal.ts'
import { effectiveSalary } from '../lib/salary.ts'

export function SettingsScreen() {
  const { profile } = useAuth()
  const { data } = useFinance()
  const { enabled } = useModules()
  const { month } = useMonth()
  const hub = isHubHome(enabled)
  const backTo = financeHomeBackTo(hub)
  const [goalOpen, setGoalOpen] = useState(false)
  const [goal, setGoal] = useState<MonthlySavingGoal | null>(null)

  useEffect(() => {
    if (!profile) return
    let active = true
    loadMonthlySavingGoal(profile.id)
      .then((row) => {
        if (active) setGoal(row)
      })
      .catch(() => {
        if (active) setGoal(null)
      })
    return () => {
      active = false
    }
  }, [profile])

  if (!profile) return null

  const baseSalary = data ? effectiveSalary(data.salaryHistory, month) : 0
  const goalSubtitle = savingGoalSettingsSubtitle(goal)

  return (
    <>
      <FinanceTopBar hub={hub} name={profile.displayName ?? ''} />
      <FinanceSecondTitle backTo={backTo} title="Ajustes" />
      <div className="mt-2 overflow-hidden rounded-2xl border-2 border-azul-ink bg-tarjeta">
        {FINANCE_SETTINGS_ROWS.map((row) => {
          if ('to' in row) {
            return (
              <Link
                key={row.to}
                to={row.to}
                state={{ from: '/ajustes' }}
                className="grid min-h-[68px] grid-cols-[40px_1fr_24px] items-center gap-3 border-b border-dashed border-linea-punteada px-3.5 py-2.5 last:border-0"
              >
                <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-azul-ink bg-azul-claro text-tinta">
                  <AppIcon name={row.icon} />
                </span>
                <span className="font-display text-lg font-semibold text-tinta">{row.label}</span>
                <AppIcon name="chevron-right" className="justify-self-end text-tinta" />
              </Link>
            )
          }
          return (
            <button
              key={row.id}
              type="button"
              onClick={() => setGoalOpen(true)}
              className="grid min-h-[68px] w-full grid-cols-[40px_1fr_24px] items-center gap-3 border-b border-dashed border-linea-punteada px-3.5 py-2.5 text-left last:border-0"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-azul-ink bg-azul-claro text-tinta">
                <AppIcon name={row.icon} />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-lg font-semibold text-tinta">{row.label}</span>
                <span className="block text-sm font-semibold text-gris">{goalSubtitle}</span>
              </span>
              <AppIcon name="chevron-right" className="justify-self-end text-tinta" />
            </button>
          )
        })}
      </div>

      <SavingGoalSheet
        open={goalOpen}
        onClose={() => setGoalOpen(false)}
        userId={profile.id}
        goal={goal}
        baseSalary={baseSalary}
        onSaved={async (saved) => {
          setGoal(saved)
        }}
      />
    </>
  )
}
