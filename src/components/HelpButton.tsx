import { useRef, useState } from 'react'
import { AppIcon } from './AppIcon.tsx'
import { FinanceHelpSheet } from './FinanceHelpSheet.tsx'
import { financeHelpPartnerLabel, type FinanceHelpId } from '../lib/finance-help.ts'

export function HelpButton({
  helpId,
  partnerName,
  titleOverride,
  movementType,
  className = '',
}: {
  helpId: FinanceHelpId
  partnerName: string
  titleOverride?: string
  movementType?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  function close() {
    setOpen(false)
    queueMicrotask(() => triggerRef.current?.focus())
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Ayuda de esta pantalla"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`grid h-11 w-11 shrink-0 place-items-center text-tinta ${className}`}
        onClick={() => setOpen(true)}
      >
        <AppIcon name="circle-question" className="text-lg" />
      </button>
      <FinanceHelpSheet
        open={open}
        onClose={close}
        helpId={helpId}
        partnerName={financeHelpPartnerLabel(partnerName)}
        titleOverride={titleOverride}
        movementType={movementType}
      />
    </>
  )
}
