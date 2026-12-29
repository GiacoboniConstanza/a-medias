import { Link, useLocation } from 'react-router'
import {
  financeGearAriaCurrent,
  financeTopBarLead,
  financeTopBarShowsModules,
} from '../lib/finance-nav.ts'
import type { FinanceHelpId } from '../lib/finance-help.ts'
import { AppIcon } from './AppIcon.tsx'
import { HelpButton } from './HelpButton.tsx'
import { NotificationBell } from './NotificationBell.tsx'
import { SectionHeader } from './SectionHeader.tsx'

/** Topbar de Finanzas: casita/saludo, campana, engranaje a Ajustes y (sin hub) módulos. */
export function FinanceTopBar({
  hub,
  name,
  helpId,
  partnerName = '',
  helpTitleOverride,
}: {
  hub: boolean
  name: string
  helpId?: FinanceHelpId
  partnerName?: string
  helpTitleOverride?: string
}) {
  const { pathname } = useLocation()
  const gearCurrent = financeGearAriaCurrent(pathname)

  return (
    <SectionHeader
      lead={financeTopBarLead(hub)}
      name={name}
      asideGap="4"
      aside={
        <>
          {helpId ? (
            <HelpButton helpId={helpId} partnerName={partnerName} titleOverride={helpTitleOverride} />
          ) : null}
          <NotificationBell />
          <Link
            to="/ajustes"
            aria-label="Ajustes"
            aria-current={gearCurrent}
            className="grid h-11 w-11 place-items-center text-tinta"
          >
            <AppIcon name="gear" />
          </Link>
          {financeTopBarShowsModules(hub) ? (
            <Link to="/modulos" aria-label="Mis módulos" className="grid h-11 w-11 place-items-center text-tinta">
              <AppIcon name="sliders" />
            </Link>
          ) : null}
        </>
      }
    />
  )
}
