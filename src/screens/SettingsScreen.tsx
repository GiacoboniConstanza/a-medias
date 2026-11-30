import { Link } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { FinanceSecondTitle } from '../components/FinanceSecondTitle.tsx'
import { FinanceTopBar } from '../components/FinanceTopBar.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import { FINANCE_SETTINGS_ROWS, financeHomeBackTo } from '../lib/finance-nav.ts'
import { isHubHome } from '../lib/modules.ts'

export function SettingsScreen() {
  const { profile } = useAuth()
  const { enabled } = useModules()
  const hub = isHubHome(enabled)
  const backTo = financeHomeBackTo(hub)

  return (
    <>
      <FinanceTopBar hub={hub} name={profile?.displayName ?? ''} />
      <FinanceSecondTitle backTo={backTo} title="Ajustes" />
      <div className="mt-2 overflow-hidden rounded-2xl border-2 border-azul-ink bg-tarjeta">
        {FINANCE_SETTINGS_ROWS.map((row) => (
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
        ))}
      </div>
    </>
  )
}
