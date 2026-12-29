import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { AppIcon } from './AppIcon.tsx'
import { Sheet } from './Sheet.tsx'
import { resolveFinanceHelp, type FinanceHelpId } from '../lib/finance-help.ts'

export function FinanceHelpSheet({
  open,
  onClose,
  helpId,
  partnerName,
  titleOverride,
  movementType,
}: {
  open: boolean
  onClose: () => void
  helpId: FinanceHelpId
  partnerName: string
  titleOverride?: string
  movementType?: string
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const bodyRef = useRef<HTMLDivElement>(null)
  const content = resolveFinanceHelp(helpId, partnerName, { movementType, titleOverride })

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const scroller = bodyRef.current?.closest('.overflow-y-auto')
      if (scroller instanceof HTMLElement) scroller.scrollTop = 0
    })
    return () => cancelAnimationFrame(frame)
  }, [open, helpId])

  function goHowItWorks() {
    onClose()
    navigate('/reparto/ayuda', { state: { from: pathname } })
  }

  return (
    <Sheet open={open} title={content.title} onClose={onClose}>
      <div ref={bodyRef} className="space-y-[18px] text-tinta">
        <p className="text-[15px] font-medium leading-[1.45] text-tinta">{content.intro}</p>

        {content.whatYouSee.length > 0 ? (
          <section>
            <h3 className="mb-3 font-display text-base font-semibold text-azul-ink">Qué ves acá</h3>
            <ul className="space-y-3">
              {content.whatYouSee.map((item) => (
                <li key={`${item.icon}-${item.label}`} className="grid grid-cols-[32px_1fr] items-start gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-azul-ink bg-azul-claro text-azul-ink">
                    <AppIcon name={item.icon} className="text-[14px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-tinta">{item.label}</p>
                    <p className="mt-0.5 text-[15px] font-medium leading-[1.45] text-tinta">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {content.subsections?.map((sub) => (
          <section key={sub.title}>
            <h3 className="mb-3 font-display text-base font-semibold text-azul-ink">{sub.title}</h3>
            <ul className="space-y-3">
              {sub.items.map((item) => (
                <li key={item.text} className="grid grid-cols-[32px_1fr] items-start gap-3">
                  <span className="grid h-8 w-8 place-items-center" aria-hidden>
                    <span className="h-[7px] w-[7px] rounded-full bg-azul-ink" />
                  </span>
                  <p className="text-[15px] font-medium leading-[1.45] text-tinta">{item.text}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {content.steps && content.steps.length > 0 ? (
          <section>
            <h3 className="mb-3 font-display text-base font-semibold text-azul-ink">Qué podés hacer</h3>
            <ol className="space-y-3">
              {content.steps.map((step, index) => (
                <li key={step} className="grid grid-cols-[32px_1fr] items-start gap-3">
                  <span className="grid h-8 w-8 place-items-center">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-azul-ink text-[14px] font-bold text-crema">
                      {index + 1}
                    </span>
                  </span>
                  <p className="text-[15px] font-medium leading-[1.45] text-tinta">{step}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {content.example ? (
          <section className="rounded-2xl border-[1.5px] border-azul-ink bg-tarjeta p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-azul-ink">
              <AppIcon name="book-open" />
              Ejemplo
            </p>
            <p className="text-sm font-medium leading-[1.45] text-tinta tabular-nums">{content.example}</p>
          </section>
        ) : null}

        {content.tip ? (
          <section className="rounded-2xl bg-azul-claro p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-azul-ink">
              <AppIcon name="lightbulb" />
              Tip
            </p>
            <p className="text-sm font-medium leading-[1.45] text-tinta">{content.tip}</p>
          </section>
        ) : null}

        {content.howItWorksLink ? (
          <button
            type="button"
            onClick={goHowItWorks}
            className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border-[1.5px] border-azul-ink bg-tarjeta px-4 text-left text-[15px] font-bold text-azul-ink"
          >
            Cómo funciona
            <AppIcon name="chevron-right" />
          </button>
        ) : null}
      </div>
    </Sheet>
  )
}
