import type { ReactNode } from 'react'
import { AppIcon } from '../components/AppIcon.tsx'
import { SectionHeader } from '../components/SectionHeader.tsx'
import { Card } from '../components/ui.tsx'

function ExampleBox({ children }: { children: ReactNode }) {
  return <div className="mt-3 rounded-2xl bg-sand p-3 text-sm font-semibold leading-[1.45] text-title">{children}</div>
}

export function SplitHelpScreen() {
  return (
    <>
      <SectionHeader lead="back" backTo="/reparto" title="¿Cómo funciona?" screenTitle />

      <Card>
        <h2 className="inline-flex items-center gap-2 font-display text-[17px] font-semibold text-title">
          <AppIcon name="chart-pie" className="text-mostaza-ink" />
          El reparto
        </h2>
        <p className="mt-3 text-sm font-semibold leading-[1.45] text-title">
          El reparto dice qué parte de los gastos compartidos te toca a vos y qué parte a Maru. No se usa para tus gastos
          personales. Hay tres modos: según los sueldos (se suman los sueldos del mes y se parte en esa proporción; si
          este mes cargaste $ 600.000,00 y Maru $ 400.000,00, te toca el 60 % de cada gasto compartido); en partes
          iguales (siempre 50 y 50, aunque una cobre más); porcentaje a mano (ustedes eligen, por ejemplo 70 % y 30 %, y
          queda así hasta que lo cambien). Si un mes falta el sueldo de una o de las dos y eligieron «según los sueldos»,
          se reparte en partes iguales hasta que lo carguen. Si eligieron partes iguales o un porcentaje a mano, se
          respeta eso aunque falte el sueldo.
        </p>
      </Card>

      <Card>
        <h2 className="inline-flex items-center gap-2 font-display text-[17px] font-semibold text-title">
          <AppIcon name="right-left" className="text-mostaza-ink" />
          Las transferencias
        </h2>
        <p className="mt-3 text-sm font-semibold leading-[1.45] text-title">
          Una transferencia es plata que una le pasa a la otra, por ejemplo por Mercado Pago. Se carga en Cargar, como «Le
          pasé a Maru» o «Maru me pasó». Ejemplo: si le pasaste $ 20.000,00 a Maru, en tu «Te quedan» se descuentan $
          20.000,00 y en el de ella se suman. «Te quedan» es lo que cobraste, menos lo que gastaste (lo tuyo y lo
          compartido que pagaste vos), más o menos lo que se pasaron en el mes. También entra lo que pusiste o sacaste de
          ahorros. El porcentaje del reparto no entra en esa cuenta.
        </p>
        <p className="mt-3 text-sm font-semibold leading-[1.45] text-title">
          Las transferencias abiertas también entran en el saldo entre ustedes: se netean con lo que cada una puso de más
          o de menos en los gastos compartidos del mes. Si ya le pasaste tu parte, el saldo lo tiene en cuenta.
        </p>
      </Card>

      <Card>
        <h2 className="inline-flex items-center gap-2 font-display text-[17px] font-semibold text-title">
          <AppIcon name="receipt" className="text-mostaza-ink" />
          Un gasto con plata de la otra
        </h2>
        <p className="text-sm font-semibold leading-[1.45] text-title">
          Son dos cargas distintas: primero la transferencia, después el gasto. La app no las une sola. No hay un tipo de
          movimiento «gasto pagado con la transferencia».
        </p>
        <ExampleBox>
          <p className="text-sm font-bold text-azul-ink">Ejemplo, un gasto personal</p>
          <p className="mt-2">
            Coty le pasó $ 15.000,00 a Maru. Maru se compró un libro de $ 15.000,00, que es de ella. 1) Coty (o Maru)
            carga una transferencia: «Le pasé a Maru», $ 15.000,00. 2) Maru carga un gasto que no es compartido, de $
            15.000,00. El reparto no se mueve. En «Te quedan», a Coty se le descontaron $ 15.000,00 y a Maru le quedó
            igual: recibió la plata y la gastó.
          </p>
        </ExampleBox>
        <ExampleBox>
          <p className="text-sm font-bold text-azul-ink">Ejemplo, un gasto compartido</p>
          <p className="mt-2">
            Coty le pasó $ 108.000,00 a Maru para el alquiler. Maru pagó el alquiler compartido de $ 180.000,00. El
            reparto de este mes es 60 / 40, así que a Coty le tocan $ 108.000,00 y a Maru $ 72.000,00. 1) Se carga la
            transferencia de $ 108.000,00. 2) Maru carga el alquiler como gasto compartido y en «¿Quién pagó?» pone que
            pagó ella. El saldo suma esa transferencia con el reparto: como Coty ya pasó su parte, quedan a mano en ese
            tramo. Al saldar el mes, si no hay otro pendiente, no hace falta registrar otra transferencia. Si prefieren
            no adelantar la plata, Maru carga el alquiler como lo pagó ella y, al saldar, la app puede registrar ahí la
            transferencia de la parte de Coty.
          </p>
        </ExampleBox>
      </Card>
    </>
  )
}
