import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { ExpenseLine } from '../components/ExpenseLine.tsx'
import { FinanceSecondTitle } from '../components/FinanceSecondTitle.tsx'
import { FinanceTopBar } from '../components/FinanceTopBar.tsx'
import { MonthSwitcher } from '../components/MonthSwitcher.tsx'
import { MovementForm } from '../components/MovementForm.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { Button, Card, Toast } from '../components/ui.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useFinance } from '../context/FinanceProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import { useMonth } from '../context/MonthProvider.tsx'
import { loadMonthlySavingGoal, type ExpenseItem, type MonthlySavingGoal } from '../lib/api.ts'
import { partnerId } from '../lib/derive.ts'
import { financeHomeBackTo } from '../lib/finance-nav.ts'
import { formatMoney, normalizeMoney } from '../lib/format.ts'
import { iconSurface } from '../lib/icons.ts'
import { isHubHome } from '../lib/modules.ts'
import {
  buildMonthlyReport,
  categoryExpenseCountLabel,
  formatBreakdownAmount,
  formatReportPct,
  type MonthlyBarTone,
  type MonthlyCategoryRow,
  type MonthlyReport,
} from '../lib/monthly-report.ts'
import { savingGoalStatus, type SavingGoalStatus } from '../lib/saving-goal.ts'
import { effectiveSalary } from '../lib/salary.ts'
import { loadLoanMovements, loanMonthEffect, type PeriodLoan, type PeriodRepayment } from '../lib/transfers.ts'
import { YearReportView } from './YearScreen.tsx'

export type ReportsTab = 'mensual' | 'anual'

const TABS: { id: ReportsTab; label: string }[] = [
  { id: 'mensual', label: 'Mensual' },
  { id: 'anual', label: 'Anual' },
]

const BAR_TONE: Record<MonthlyBarTone, string> = {
  azul: 'bg-azul',
  rosa: 'bg-rosa',
  ciruela: 'bg-ciruela',
  salvia: 'bg-salvia',
  menta: 'bg-cat-menta',
}

const DOT_TONE: Record<MonthlyBarTone, string> = {
  azul: 'bg-azul',
  rosa: 'bg-rosa',
  ciruela: 'bg-ciruela',
  salvia: 'bg-salvia',
  menta: 'bg-cat-menta',
}

function tabFromSearch(value: string | null): ReportsTab | null {
  if (value === 'anual' || value === 'mensual') return value
  return null
}

export function ReportsScreen({ initialTab = 'mensual' }: { initialTab?: ReportsTab }) {
  const { profile } = useAuth()
  const { data } = useFinance()
  const { enabled } = useModules()
  const hub = isHubHome(enabled)
  const [params, setParams] = useSearchParams()
  const fromQuery = tabFromSearch(params.get('vista'))
  const [tab, setTab] = useState<ReportsTab>(fromQuery ?? initialTab)
  const otherId = profile && data ? partnerId(data, profile.id) : null
  const partnerName = (otherId && data?.names[otherId]) || ''

  useEffect(() => {
    const next = tabFromSearch(params.get('vista'))
    if (next) setTab(next)
  }, [params])

  function selectTab(next: ReportsTab) {
    setTab(next)
    const current = new URLSearchParams(params)
    if (next === 'anual') current.set('vista', 'anual')
    else current.delete('vista')
    setParams(current, { replace: true })
  }

  if (!profile) return null

  return (
    <>
      <FinanceTopBar
        hub={hub}
        name={profile.displayName}
        helpId={tab === 'anual' ? 'informes-anual' : 'informes-mensual'}
        partnerName={partnerName}
      />
      <FinanceSecondTitle backTo={financeHomeBackTo(hub)} title="Informes" />

      <div className="mb-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Vista del informe">
        {TABS.map((option) => {
          const selected = tab === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] px-3 text-sm ${
                selected
                  ? 'border-azul-ink bg-azul-claro font-bold text-tinta'
                  : 'border-azul-ink bg-tarjeta font-semibold text-tinta'
              }`}
              onClick={() => selectTab(option.id)}
            >
              {selected ? <AppIcon name="check" /> : null}
              {option.label}
            </button>
          )
        })}
      </div>

      {tab === 'mensual' ? <MonthlyReportView /> : <YearReportView />}
    </>
  )
}

function MonthlyReportView() {
  const { profile } = useAuth()
  const { month } = useMonth()
  const { data, loading, refresh } = useFinance()
  const [transferMoves, setTransferMoves] = useState<{ loans: PeriodLoan[]; repayments: PeriodRepayment[] }>({
    loans: [],
    repayments: [],
  })
  const [goal, setGoal] = useState<MonthlySavingGoal | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [editing, setEditing] = useState<ExpenseItem | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!profile) return
    let active = true
    loadLoanMovements()
      .then((rows) => {
        if (active) setTransferMoves(rows)
      })
      .catch(() => {
        if (active) setTransferMoves({ loans: [], repayments: [] })
      })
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
  }, [profile, data])

  const meId = profile?.id ?? ''
  const report = useMemo(() => {
    if (!data || !meId) return null
    const base = effectiveSalary(data.salaryHistory, month)
    const extras = data.extrasThisMonth.reduce((sum, extra) => sum + extra.amount, 0)
    const mySavingMoves = data.savingMoves.filter(
      (row) => row.userId === meId && row.period.slice(0, 7) === month.slice(0, 7),
    )
    const savedIn = mySavingMoves.filter((row) => row.kind === 'aporte').reduce((sum, row) => sum + row.amount, 0)
    const savedOut = mySavingMoves.filter((row) => row.kind === 'retiro').reduce((sum, row) => sum + row.amount, 0)
    const transferEffect = loanMonthEffect(meId, month, transferMoves.loans, transferMoves.repayments)
    return buildMonthlyReport({
      meId,
      base,
      extras,
      expenses: data.monthExpenses,
      fixed: data.fixed,
      splitPercents: data.splitPercents,
      savedIn,
      savedOut,
      transferEffect,
      categories: data.categories,
    })
  }, [data, meId, month, transferMoves])

  const goalStatus = useMemo(() => {
    if (!data || !meId) return savingGoalStatus(null, 0, 0)
    const base = effectiveSalary(data.salaryHistory, month)
    const mySavingMoves = data.savingMoves.filter(
      (row) => row.userId === meId && row.period.slice(0, 7) === month.slice(0, 7),
    )
    const savedIn = mySavingMoves.filter((row) => row.kind === 'aporte').reduce((sum, row) => sum + row.amount, 0)
    const savedOut = mySavingMoves.filter((row) => row.kind === 'retiro').reduce((sum, row) => sum + row.amount, 0)
    return savingGoalStatus(goal, base, normalizeMoney(savedIn - savedOut))
  }, [data, meId, month, goal])

  if (!profile) return null
  if (loading && !data) {
    return <div className="h-40 animate-pulse rounded-2xl bg-tarjeta" aria-busy="true" />
  }
  if (!data || !report) {
    return (
      <Card className="mb-0">
        <p className="font-semibold text-tinta">No pudimos armar el informe del mes. Probá de nuevo en un rato.</p>
        <Button type="button" variant="alt" className="mt-3" onClick={() => void refresh()}>
          Reintentar
        </Button>
      </Card>
    )
  }

  const selected = report.categories.find((row) => row.id === categoryId) ?? null
  const selectedExpenses = selected
    ? data.monthExpenses.filter((expense) => selected.expenseIds.includes(expense.id))
    : []
  const otherId = partnerId(data, meId)
  const partnerName = (otherId && data.names[otherId]) || ''

  return (
    <>
      <MonthSwitcher heading={false} />
      <SalaryDestinationCard report={report} goalStatus={goalStatus} />
      <CategoriesCard report={report} onOpen={setCategoryId} />

      <Sheet
        open={selected !== null}
        title={selected?.name ?? 'Categoría'}
        onClose={() => setCategoryId(null)}
        footer={
          <Button type="button" variant="alt" onClick={() => setCategoryId(null)}>
            Cerrar
          </Button>
        }
      >
        {selected ? (
          <MonthCategoryDetail
            category={selected}
            expenses={selectedExpenses}
            meId={meId}
            splitPercents={data.splitPercents}
            partnerName={partnerName}
            onOpen={setEditing}
          />
        ) : null}
      </Sheet>
      <Toast onDone={() => setToast('')}>{toast}</Toast>
      {editing ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-crema">
          <MovementForm
            expense={editing}
            onClose={() => setEditing(null)}
            onDone={async () => {
              setEditing(null)
              setToast('Cambios guardados')
              await refresh()
            }}
          />
        </div>
      ) : null}
    </>
  )
}

function SalaryDestinationCard({
  report,
  goalStatus,
}: {
  report: MonthlyReport
  goalStatus: SavingGoalStatus
}) {
  const visibleRows = report.rows.filter((row) => !row.hidden)
  const libre = report.libreBlock
  const showGoal = goalStatus.isEnabled && goalStatus.targetAmount > 0
  return (
    <section className="mb-3 rounded-2xl border-2 border-azul-ink bg-tarjeta px-4 py-[18px] text-tinta">
      <h2 className="font-display text-lg font-semibold text-tinta">A dónde fue tu sueldo</h2>
      <p className="mt-1 text-sm font-semibold text-gris">Ingresos del mes · sueldo y extras</p>
      <p className="mt-2 whitespace-nowrap font-display text-[34px] font-semibold leading-none tabular-nums">
        {formatMoney(report.ingresos)}
      </p>

      <div className="mt-4 flex h-3.5 overflow-hidden rounded-full border-[1.5px] border-tinta">
        {report.bar
          .filter((segment) => segment.ratio > 0)
          .map((segment, index, list) => (
            <span
              key={segment.id}
              className={`${BAR_TONE[segment.tone]} h-full ${index < list.length - 1 ? 'border-r-[1.5px] border-tinta' : ''}`}
              style={{ width: `${segment.ratio * 100}%` }}
              title={segment.label}
            />
          ))}
      </div>

      <ul className="mt-4 space-y-3">
        {visibleRows.map((row) => {
          const goalNote =
            row.id === 'ahorro' && showGoal
              ? `${goalStatus.percent}% de tu meta (${formatMoney(goalStatus.targetAmount)})`
              : null
          const note = goalNote ?? row.note
          return (
            <li key={row.id} className="grid grid-cols-[12px_minmax(0,1fr)_auto] items-start gap-x-2 gap-y-0.5">
              <span
                className={`mt-1 h-[11px] w-[11px] rounded-full border-[1.5px] border-tinta ${DOT_TONE[row.tone]}`}
                aria-hidden
              />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-tinta">{row.label}</p>
                {note ? <p className="text-sm font-semibold text-gris">{note}</p> : null}
                {row.id === 'ahorro' && showGoal ? (
                  <div className="mt-1.5 h-2 max-w-[180px] overflow-hidden rounded-full border-[1.5px] border-tinta bg-azul-claro">
                    <div className="h-full bg-salvia" style={{ width: `${goalStatus.barPercent}%` }} />
                  </div>
                ) : null}
              </div>
              <div className="flex items-baseline gap-2 justify-self-end">
                <span className="min-w-[34px] text-right text-sm font-semibold tabular-nums text-gris">
                  {formatReportPct(row.pct)}
                </span>
                <span className="min-w-[86px] text-right font-display text-base font-semibold tabular-nums text-tinta">
                  {formatBreakdownAmount(row)}
                </span>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="my-4 border-t-[1.5px] border-dashed border-[rgba(27,36,46,0.3)]" />

      {libre.kind === 'libre' ? (
        <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-salvia-ink bg-salvia-claro px-3 py-3">
          <span className="h-[11px] w-[11px] shrink-0 rounded-full border-[1.5px] border-tinta bg-cat-menta" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[17px] font-semibold text-tinta">{libre.label}</p>
            <p className="text-sm font-semibold text-tinta">{libre.caption}</p>
          </div>
          <p className="shrink-0 whitespace-nowrap font-display text-2xl font-semibold tabular-nums text-tinta">
            {formatMoney(libre.amount)}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-rosa-texto bg-rosa-claro px-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-display text-[17px] font-semibold text-tinta">{libre.label}</p>
            <p className="text-sm font-semibold text-tinta">{libre.caption}</p>
          </div>
          <p className="shrink-0 whitespace-nowrap font-display text-2xl font-semibold tabular-nums text-tinta">
            {formatMoney(libre.amount)}
          </p>
        </div>
      )}
    </section>
  )
}

function CategoriesCard({
  report,
  onOpen,
}: {
  report: MonthlyReport
  onOpen: (id: string) => void
}) {
  return (
    <section className="mb-3 rounded-2xl border-2 border-azul-ink bg-tarjeta text-tinta">
      <div className="px-4 pt-[18px]">
        <h2 className="font-display text-lg font-semibold text-tinta">En qué categorías se fue</h2>
        <p className="mt-1 text-sm font-semibold text-gris">Costo real · % de tus ingresos</p>
      </div>
      {report.categories.length === 0 ? (
        <p className="px-4 py-6 text-sm font-semibold text-gris">Este mes no hay gastos en categorías.</p>
      ) : (
        <ul>
          {report.categories.map((row, index) => {
            const surface = iconSurface(row.icon)
            return (
              <li
                key={row.id}
                className={
                  index === 0
                    ? 'border-t-[1.5px] border-dashed border-[rgba(27,36,46,0.3)]'
                    : 'border-t-[1.5px] border-dashed border-[rgba(27,36,46,0.3)]'
                }
              >
                <button
                  type="button"
                  className="grid min-h-[62px] w-full grid-cols-[40px_minmax(0,1fr)_auto_14px] items-center gap-2.5 px-4 py-2 text-left"
                  onClick={() => onOpen(row.id)}
                >
                  <span
                    className="grid h-10 w-10 place-items-center rounded-full border-2 text-base"
                    style={{ background: surface.background, color: surface.color, borderColor: surface.border }}
                  >
                    <AppIcon name={row.icon} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-bold text-tinta">{row.name}</span>
                    <span className="block text-sm font-semibold text-gris">{categoryExpenseCountLabel(row.count)}</span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="font-display text-base font-semibold tabular-nums text-tinta">
                      {formatMoney(row.realCost)}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-azul-ink">{formatReportPct(row.pct)}</span>
                  </span>
                  <AppIcon name="chevron-right" className="justify-self-end text-sm text-gris" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function MonthCategoryDetail({
  category,
  expenses,
  meId,
  splitPercents,
  partnerName,
  onOpen,
}: {
  category: MonthlyCategoryRow
  expenses: ExpenseItem[]
  meId: string
  splitPercents: Readonly<Record<string, number>>
  partnerName: string
  onOpen: (expense: ExpenseItem) => void
}) {
  return (
    <>
      <p className="mb-3 font-display text-2xl font-semibold">{formatMoney(category.realCost)}</p>
      {expenses.length === 0 ? (
        <p className="text-sm font-semibold text-gris">No hay movimientos en esta categoría.</p>
      ) : (
        <ul className="border-t border-dashed border-line">
          {expenses.map((expense) => (
            <li key={expense.id} className="border-b border-dashed border-line last:border-0">
              <ExpenseLine
                expense={expense}
                categoryName={category.name}
                categoryIcon={category.icon}
                meId={meId}
                splitPercents={splitPercents}
                whoPaid={expense.isShared ? (expense.payerId === meId ? 'me' : 'partner') : null}
                personName={partnerName}
                onOpen={() => onOpen(expense)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
