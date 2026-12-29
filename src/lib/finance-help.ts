/** Textos de ayuda del botón «?» en Finanzas (aprobados). */

export type FinanceHelpSeeItem = { icon: string; label: string; text: string }
export type FinanceHelpBullet = { text: string }
export type FinanceHelpSubsection = { title: string; items: FinanceHelpBullet[] }
export type FinanceHelpContent = {
  title: string
  intro: string
  whatYouSee: FinanceHelpSeeItem[]
  subsections?: FinanceHelpSubsection[]
  steps?: string[]
  example?: string
  tip?: string
  howItWorksLink?: boolean
}

export type FinanceHelpId =
  | 'resumen'
  | 'movimientos'
  | 'ahorros'
  | 'ahorro-detalle'
  | 'informes-mensual'
  | 'informes-anual'
  | 'comparar-meses'
  | 'presupuesto'
  | 'planes'
  | 'gastos-fijos'
  | 'sueldos'
  | 'reparto'
  | 'categorias'
  | 'cargar-paso1'
  | 'cargar-paso2'
  | 'subir-resumen'
  | 'gasto-fijo-form'

export const FINANCE_HELP_IDS: readonly FinanceHelpId[] = [
  'resumen',
  'movimientos',
  'ahorros',
  'ahorro-detalle',
  'informes-mensual',
  'informes-anual',
  'comparar-meses',
  'presupuesto',
  'planes',
  'gastos-fijos',
  'sueldos',
  'reparto',
  'categorias',
  'cargar-paso1',
  'cargar-paso2',
  'subir-resumen',
  'gasto-fijo-form',
] as const

const PARTNER_TOKEN = '{compañera}'

export function financeHelpPartnerLabel(name: string | null | undefined): string {
  const trimmed = name?.trim()
  return trimmed || 'tu compañera'
}

function replacePartner(text: string, partnerName: string): string {
  return text.split(PARTNER_TOKEN).join(partnerName)
}

function mapSee(items: FinanceHelpSeeItem[], partnerName: string): FinanceHelpSeeItem[] {
  return items.map((item) => ({
    icon: item.icon,
    label: replacePartner(item.label, partnerName),
    text: replacePartner(item.text, partnerName),
  }))
}

function mapSubsections(
  subsections: FinanceHelpSubsection[] | undefined,
  partnerName: string,
): FinanceHelpSubsection[] | undefined {
  if (!subsections) return undefined
  return subsections.map((sub) => ({
    title: replacePartner(sub.title, partnerName),
    items: sub.items.map((item) => ({ text: replacePartner(item.text, partnerName) })),
  }))
}

function mapSteps(steps: string[] | undefined, partnerName: string): string[] | undefined {
  if (!steps) return undefined
  return steps.map((step) => replacePartner(step, partnerName))
}

function resolveContent(content: FinanceHelpContent, partnerName: string): FinanceHelpContent {
  return {
    title: replacePartner(content.title, partnerName),
    intro: replacePartner(content.intro, partnerName),
    whatYouSee: mapSee(content.whatYouSee, partnerName),
    subsections: mapSubsections(content.subsections, partnerName),
    steps: mapSteps(content.steps, partnerName),
    example: content.example != null ? replacePartner(content.example, partnerName) : undefined,
    tip: content.tip != null ? replacePartner(content.tip, partnerName) : undefined,
    howItWorksLink: content.howItWorksLink,
  }
}

type CargarPaso2Type = 'gasto' | 'ingreso' | 'transferencia' | 'ahorro' | 'fijo' | 'cuotas' | 'plan'

const CARGAR_PASO2_TYPE_LINES: Record<CargarPaso2Type, string> = {
  gasto:
    'Gasto: prendé «¿Es compartido?» si lo pagan entre las dos y marcá «¿Quién pagó?». Elegí una «Categoría (opcional)». Si tenés el PDF, también podés usar «O subí un resumen de Mercado Pago».',
  ingreso:
    'Ingreso: en «¿Qué es?», elegí «Algo puntual» o «Sueldo». Si es «Sueldo», se suma a tus sueldos de ese mes.',
  transferencia:
    'Transferencia: en «¿Quién le pasó a quién?», elegí «Le pasé a {compañera}» o «{compañera} me pasó». Cambia tu «Te quedan» y el saldo entre ustedes.',
  ahorro:
    'Ahorro: elegí «Aportar» o «Retirar» y después el ahorro. El aporte sale de tu «Te quedan» y el retiro vuelve. No entra en el reparto.',
  fijo: 'Gasto fijo: poné el «Día de vencimiento» (del 1 al 28) y, si querés, prendé el aviso. Se repite todos los meses.',
  cuotas:
    'Cuotas: poné la «Cantidad» de cuotas y en «Va por la cuota» cuál estás pagando. Si sabés el total, ponelo en «Total (opcional)» y la app calcula la cuota.',
  plan: 'Plan: poné el «Importe» y, si querés, una «Etiqueta». Prendé «Privado» si es solo tuyo.',
}

const CARGAR_PASO2_TYPE_ORDER: CargarPaso2Type[] = [
  'gasto',
  'ingreso',
  'transferencia',
  'ahorro',
  'fijo',
  'cuotas',
  'plan',
]

function isCargarPaso2Type(value: string | undefined): value is CargarPaso2Type {
  return value != null && value in CARGAR_PASO2_TYPE_LINES
}

const HELP: Record<FinanceHelpId, FinanceHelpContent> = {
  resumen: {
    title: 'Resumen',
    intro:
      'Acá ves de un vistazo cómo viene tu mes: cuánto te queda, cómo está el saldo con {compañera} y cómo va tu presupuesto.',
    whatYouSee: [
      {
        icon: 'scale-balanced',
        label: 'Saldo compartidos',
        text: 'quién le debe a quién por los gastos compartidos y las transferencias del mes, con la marca «Saldado» o «Sin saldar». Tocá «Ver el detalle» para abrir el saldo.',
      },
      {
        icon: 'wallet',
        label: 'Te quedan',
        text: 'lo que te queda del mes. Sale de «Cobraste» menos «Gastaste», los ahorros que pusiste o sacaste y las transferencias con {compañera}.',
      },
      {
        icon: 'calendar-day',
        label: 'Gastos fijos estimados y margen',
        text: 'lo que todavía falta pagar de tus gastos fijos del mes (en los compartidos, solo tu parte) y cuánto te quedaría después.',
      },
      {
        icon: 'sliders',
        label: 'Tu presupuesto',
        text: 'tus topes por categoría, con una barra de avance. Lleva la marca «Solo vos».',
      },
      {
        icon: 'chart-pie',
        label: 'Informes',
        text: 'accesos a esas pantallas.',
      },
      {
        icon: 'couch',
        label: 'Planes',
        text: 'accesos a esas pantallas.',
      },
    ],
    steps: [
      'Cambiá de mes con las flechas del selector. Si mirás otro mes, tocá «Hoy» para volver al actual.',
      'Tocá «Ver el detalle» en Saldo compartidos para ver cómo se calcula y usar «Saldar mes» cuando cierren el mes.',
      'Tocá «Cambiar el reparto» para elegir cómo se parten los gastos compartidos.',
      'Tocá «Editar topes» para cambiar tu presupuesto, o entrá a Informes o Planes desde sus tarjetas.',
      'Tocá «Cargar» (el botón +) para sumar un movimiento.',
    ],
    example:
      'Si cobraste $ 1.000.000, gastaste $ 600.000 y pusiste $ 100.000 en ahorros, «Te quedan» muestra $ 300.000. Si además tenés $ 80.000 de gastos fijos sin pagar, el «Margen estimado» es $ 220.000.',
    tip: '«Gastaste» cuenta lo que pagaste vos: tus gastos privados y los compartidos que pagaste enteros. Por eso puede no coincidir con lo que te toca según el reparto.',
    howItWorksLink: true,
  },
  movimientos: {
    title: 'Movimientos',
    intro:
      'Es la lista de todo lo que pasó en el mes: gastos, ingresos, transferencias y movimientos de ahorro, ordenados por día.',
    whatYouSee: [
      {
        icon: 'list',
        label: 'Las pestañas de tipo',
        text: '«Todos», «Gastos», «Ingresos», «Transferencias» y «Ahorros».',
      },
      {
        icon: 'receipt',
        label: 'Cada movimiento',
        text: 'su nombre, un detalle (por ejemplo, quién pagó), el monto y, si es privado, la marca «Privado». En los compartidos aparece «Te toca», que es tu parte.',
      },
      {
        icon: 'wallet',
        label: 'Saldo',
        text: 'el número chico debajo del monto. Es cuánta plata te quedaba después de ese movimiento, contando desde el principio del mes.',
      },
      {
        icon: 'chart-column',
        label: 'Los totales',
        text: 'según la pestaña, «Entró» y «Salió», «Total de gastos», «Total de ingresos» o «Pusiste» y «Sacaste».',
      },
      {
        icon: 'file-export',
        label: 'Al final de la lista',
        text: '«Subir resumen de Mercado Pago» y «Exportar a planilla».',
      },
    ],
    steps: [
      'Tocá un movimiento para abrirlo, cambiarlo o eliminarlo.',
      'Tocá «Filtros» para ver solo lo compartido o lo privado, lo que pagó cada una, algunas categorías o algunos días. Con «Ver movimientos» aplicás, y con «Limpiar» volvés a ver todo.',
      'Tocá «Seleccionar» para elegir varios movimientos y eliminarlos juntos con «Eliminar». Ojo: no se puede deshacer.',
      'Tocá «Exportar a planilla» y elegí «Este mes» o «Todo el historial» para bajar un archivo CSV.',
      'Tocá «Subir resumen de Mercado Pago» para cargar varios movimientos de una vez desde el PDF.',
    ],
    example: 'Si el mes arrancó con tu sueldo de $ 500.000 y después pagaste $ 50.000, ese gasto muestra «Saldo $ 450.000».',
    tip: 'El «Saldo» se calcula siempre sobre el mes completo, aunque tengas filtros puestos. Los compartidos que pagó {compañera} no lo mueven, porque esa plata no salió de tu bolsillo: ahí ves «Te toca».',
  },
  ahorros: {
    title: 'Ahorros',
    intro: 'Acá juntás plata para lo que quieras, sola o con {compañera}, y seguís tu meta mensual de ahorro.',
    whatYouSee: [
      {
        icon: 'bullseye',
        label: 'Meta mensual de ahorro',
        text: 'cuánto separaste este mes de lo que te propusiste, con una barra y «Falta separar». Si llegaste, aparece «Cumplida». Si está desactivada, ves la fila «Configurar».',
      },
      {
        icon: 'user-group',
        label: 'Con {compañera}',
        text: 'los ahorros compartidos. Cada uno muestra lo juntado entre las dos y «Lo tuyo».',
      },
      {
        icon: 'lock',
        label: 'Solo vos',
        text: 'tus ahorros personales, que {compañera} no ve.',
      },
      {
        icon: 'bullseye',
        label: 'La meta de cada ahorro',
        text: 'si le pusiste una, ves una barra con el porcentaje y, si tiene fecha, cuánto conviene sumar por mes.',
      },
      {
        icon: 'box-archive',
        label: 'Archivados',
        text: 'los ahorros que archivaste, con el botón «Restaurar».',
      },
    ],
    steps: [
      'Tocá «Nuevo ahorro», ponele un nombre y elegí «Con {compañera}» o «Solo yo». Si querés, sumá una «Meta (opcional)» y «Para cuándo (opcional)».',
      'Tocá la tarjeta «Meta mensual de ahorro», prendé «Activar meta mensual» y elegí «% de tu sueldo» o «Monto fijo». Después tocá «Guardar».',
      'Tocá un ahorro para ver su detalle y cargar aportes o retiros.',
      'Cambiá de mes con el selector para ver cómo iba tu meta mensual en otro mes.',
    ],
    example:
      'Si tu meta es $ 300.000 y este mes separaste $ 200.000, la tarjeta muestra «$ 200.000 de $ 300.000» y «Falta separar $ 100.000».',
    tip: 'La meta mensual cuenta lo que aportaste vos en el mes, en todos tus ahorros, menos lo que retiraste. Es 100 % personal: {compañera} no ve tu meta.',
  },
  'ahorro-detalle': {
    title: '',
    intro: 'Acá ves cuánto hay en este ahorro, cómo va su meta y todos sus movimientos.',
    whatYouSee: [
      {
        icon: 'piggy-bank',
        label: 'Juntaron o Hay',
        text: 'el total del ahorro. Arriba, la marca «Con {compañera}» o «Solo vos».',
      },
      {
        icon: 'bullseye',
        label: 'La meta',
        text: 'si tiene, una barra con el porcentaje, la fecha y una frase de ritmo, como «Separá $ 50.000 por mes para llegar.»',
      },
      {
        icon: 'user-group',
        label: 'Cuánto puso cada una',
        text: 'solo en los compartidos. Muestra lo que puso cada una y su porcentaje.',
      },
      {
        icon: 'list',
        label: 'Historial',
        text: 'los aportes y retiros agrupados por mes, y al final el «Saldo inicial» («Lo que ya había»).',
      },
    ],
    steps: [
      'Tocá el botón + para cargar un aporte o un retiro en este ahorro.',
      'Tocá «Ver meses anteriores» para ver movimientos más viejos.',
      'Tocá «Editar ahorro» para cambiar el nombre, el ícono, la meta o la fecha.',
      'Desde «Editar ahorro», tocá «Archivar ahorro» cuando ya no lo uses. Para archivarlo, primero tiene que quedar en cero.',
    ],
    example: 'Si la meta es $ 600.000 y juntaron $ 300.000, la barra muestra «50 % de $ 600.000».',
    tip: 'En un ahorro compartido solo podés retirar lo que pusiste vos. Para cambiar si es compartido o personal, hay que crear otro ahorro.',
  },
  'informes-mensual': {
    title: 'Informes · Mensual',
    intro: 'Te muestra a dónde fue tu plata este mes y en qué categorías gastaste.',
    whatYouSee: [
      {
        icon: 'sack-dollar',
        label: 'A dónde fue tu sueldo',
        text: 'tus «Ingresos del mes · sueldo y extras» y una barra de colores que los reparte.',
      },
      {
        icon: 'list',
        label: 'Las filas',
        text: '«Gastos fijos», «Gastos variables», «Te deben del reparto» o «Debés del reparto» (si corresponde) y «Ahorro», cada una con su porcentaje de tus ingresos.',
      },
      {
        icon: 'bullseye',
        label: 'Ahorro',
        text: 'si tenés la meta mensual prendida, muestra cuánto llevás de tu meta y una barra.',
      },
      {
        icon: 'circle-check',
        label: 'Libre o Te pasaste',
        text: 'lo que te quedó de los ingresos, o cuánto te pasaste.',
      },
      {
        icon: 'chart-pie',
        label: 'En qué categorías se fue',
        text: 'cada categoría con tu costo real y su porcentaje.',
      },
    ],
    steps: [
      'Cambiá de mes con el selector.',
      'Tocá «Anual» arriba para ver el año completo.',
      'Tocá una categoría para ver sus gastos.',
      'Tocá un gasto de esa lista para abrirlo y corregirlo.',
    ],
    example:
      'Si tus ingresos fueron $ 1.000.000 y entre gastos, ahorro y reparto se fueron $ 850.000, «Libre» muestra $ 150.000, «15 % de tus ingresos».',
    tip: 'En las categorías cuenta tu costo real: tus gastos privados enteros y, de los compartidos, solo tu parte. «Te deben del reparto» es lo que adelantaste por {compañera} y todavía no volvió.',
  },
  'informes-anual': {
    title: 'Informes · Anual',
    intro: 'Te muestra cómo fue tu año: ingresos, gastos y cuánto ahorraste, mes por mes y categoría por categoría.',
    whatYouSee: [
      {
        icon: 'lock',
        label: 'Solo vos',
        text: 'esta vista es personal.',
      },
      {
        icon: 'chart-column',
        label: 'Resumen',
        text: '«Ingresos», «Gastos» y «Ahorraste» del año.',
      },
      {
        icon: 'calendar-days',
        label: 'Mes por mes',
        text: 'cada mes con lo que ahorraste. Al tocarlo se abre con «Sueldo», «Extras», «Gastos» y «Ahorro», y abajo está el «Total del año».',
      },
      {
        icon: 'chart-pie',
        label: 'Categoría por categoría',
        text: 'cuánto se fue en cada categoría en el año, con el enlace «Comparar meses».',
      },
      {
        icon: 'piggy-bank',
        label: 'Ahorros y momentos',
        text: 'los «Extras del año», el saldo de cada ahorro y algunas frases destacadas del año.',
      },
    ],
    steps: [
      'Cambiá de año con las flechas.',
      'Tocá un mes para ver su detalle.',
      'Tocá una categoría para ver cómo fue mes a mes y sus gastos.',
      'Tocá «Comparar meses» para poner dos meses lado a lado.',
    ],
    example:
      'Si en el año tuviste $ 12.000.000 de ingresos y $ 10.000.000 de gastos, «Ahorraste» muestra $ 2.000.000.',
    tip: '«Ahorraste» es lo que te sobró: ingresos menos gastos. No es lo mismo que lo que pusiste en tus ahorros. En «Gastos» cuenta lo que te toca: tus privados y tu parte de los compartidos.',
  },
  'comparar-meses': {
    title: 'Comparar meses',
    intro: 'Poné dos meses lado a lado para ver qué cambió en tus ingresos, tus gastos y tus categorías.',
    whatYouSee: [
      {
        icon: 'calendar-day',
        label: 'Los dos meses',
        text: '«Mes que mirás» contra «Mes con el que comparás», y el año con sus flechas.',
      },
      {
        icon: 'scale-balanced',
        label: 'Cómo te fue',
        text: '«Ingresos», «Gastos» y «Ahorraste» de cada mes, con la diferencia en plata y en porcentaje.',
      },
      {
        icon: 'star',
        label: 'La frase destacada',
        text: 'la categoría que más cambió entre los dos meses.',
      },
      {
        icon: 'chart-pie',
        label: 'Categoría por categoría',
        text: 'cada categoría con el monto del mes que mirás, la diferencia y el monto del otro mes. Primero aparece la que más cambió en plata.',
      },
    ],
    steps: [
      'Tocá el mes de la izquierda o el de la derecha para elegir otro.',
      'Cambiá de año con las flechas.',
      'Tocá una categoría para ver su detalle.',
      'Volvé con la flecha «‹» a Informes, en la vista Anual.',
    ],
    example: 'Si en Súper gastaste $ 250.000 en noviembre y $ 200.000 en octubre, la diferencia es de $ 50.000 más.',
    tip: 'En «Gastos», gastar menos aparece en verde. En «Ingresos» y «Ahorraste», es al revés: más es mejor. Esta vista es «Solo vos».',
  },
  presupuesto: {
    title: 'Tus topes',
    intro: 'Ponele un techo a lo que gastás en cada categoría, así llegás a fin de mes sin sorpresas.',
    whatYouSee: [
      {
        icon: 'sliders',
        label: 'Tus topes',
        text: 'cada categoría con su tope, por ejemplo «$ 200.000 por mes». Tocala para editarla.',
      },
      {
        icon: 'lock',
        label: 'Solo vos',
        text: 'tus topes son personales.',
      },
      {
        icon: 'rotate-right',
        label: 'La aclaración de arriba',
        text: '«Se repiten todos los meses hasta que los cambies.»',
      },
      {
        icon: 'chart-column',
        label: 'El avance',
        text: 'las barras con lo que llevás gastado se ven en «Tu presupuesto», en Resumen. Desde el 80 % aparece «Cerca del tope», y si te pasás, «Te pasaste por…».',
      },
    ],
    steps: [
      'Tocá «Agregar un tope».',
      'Elegí una categoría. Si no la ves, tocá «Ver todas».',
      'Escribí el «Tope por mes» y tocá «Guardar tope».',
      'Para cambiarlo, tocá la categoría y usá «Guardar cambios». Para sacarlo, tocá «Borrar tope».',
    ],
    example: 'Si en Súper ponés $ 200.000 y llevás $ 150.000, te quedan $ 50.000 para ese rubro.',
    tip: 'Cuenta lo que te toca de cada categoría: tus gastos privados y tu parte de los compartidos. {compañera} no ve tus topes. Si borrás un tope, tus gastos no cambian.',
  },
  planes: {
    title: 'Planes',
    intro: 'Anotá lo que querés comprar más adelante y fijate si te alcanza antes de gastar.',
    whatYouSee: [
      {
        icon: 'wallet',
        label: 'Te queda',
        text: 'lo que te quedaría si comprás lo que elegiste. Abajo ves «Te quedan» (lo mismo que en Resumen) y «Elegidos», que es lo que suman los ítems elegidos.',
      },
      {
        icon: 'user-group',
        label: 'El estado de {compañera}',
        text: 'si hay compañera, una línea como «{compañera}: alcanza» o «{compañera}: no alcanza», sin mostrar sus montos.',
      },
      {
        icon: 'tag',
        label: 'Las etiquetas',
        text: 'si usaste etiquetas, aparecen arriba para filtrar la lista.',
      },
      {
        icon: 'list',
        label: 'La lista',
        text: 'cada ítem con su importe. Si es compartido, muestra cuánto pone cada una; si es tuyo, la marca «Privado».',
      },
      {
        icon: 'check',
        label: 'Comprados',
        text: 'los ítems que ya compraste, en un grupo que se abre y se cierra.',
      },
    ],
    steps: [
      'Cargá un ítem desde «Cargar» (el botón +) y elegí «Plan».',
      'Tildá el casillero de un ítem para elegirlo y ver cómo cambia «Te queda».',
      'Tocá un ítem para editarlo, borrarlo o marcarlo como comprado con «Ya lo compré» o «Ya lo compramos».',
      'Al marcarlo como comprado, se abre el gasto ya completo para que lo revises y guardes.',
    ],
    example:
      'Si «Te quedan» es $ 300.000 y elegiste un sillón donde tu parte es $ 100.000, «Te queda» muestra $ 200.000.',
    tip: 'Los ítems compartidos se parten según el reparto, así que en «Elegidos» solo cuenta tu parte. Los privados cuentan enteros.',
  },
  'gastos-fijos': {
    title: 'Gastos fijos',
    intro: 'Acá seguís lo que pagás todos los meses o en cuotas, y configurás tus recordatorios.',
    whatYouSee: [
      {
        icon: 'clock',
        label: 'El reloj (arriba a la derecha)',
        text: 'abre «Mis recordatorios».',
      },
      {
        icon: 'calendar-day',
        label: 'Los vencimientos',
        text: 'agrupados en «Hoy», «Esta semana» y «Más adelante».',
      },
      {
        icon: 'sack-dollar',
        label: 'Total del mes',
        text: 'la suma de tus gastos fijos, con lo ya pagado y los que están sin monto.',
      },
      {
        icon: 'check',
        label: 'Ya pagados y En pausa',
        text: 'dos grupos que se abren y se cierran.',
      },
      {
        icon: 'sliders',
        label: 'Filtros y las pestañas',
        text: '«Todos», «Compartidos» y «Privados».',
      },
    ],
    subsections: [
      {
        title: 'Qué ves en “Mis recordatorios”',
        items: [
          {
            text: '«¿Gastaste algo hoy?»: te pregunta a los horarios que elijas si anotaste algo.',
          },
          {
            text: '«Vencimientos»: te avisa antes de que venza un gasto fijo. Elegís cuántos días antes.',
          },
          {
            text: '«Cuando {compañera} carga un gasto compartido»: te avisa si carga uno o varios. Nunca ves sus gastos privados. De noche no suena: lo que pasa entre las 22 y las 9 llega a las 9.',
          },
          {
            text: '«Resumen del domingo»: los domingos a las 20 h te manda lo que gastaste en la semana, los compartidos y el saldo con {compañera}. Al tocarlo se abre Informes.',
          },
          {
            text: '«Si no anoto en 3 días»: te escribe si pasaron unos días sin anotar nada.',
          },
          {
            text: '«Presupuesto»: aparece si tenés topes. Te avisa al llegar al 80 % y al pasarte.',
          },
        ],
      },
    ],
    steps: [
      'Tocá un gasto fijo para abrirlo y marcarlo como pagado, editarlo o pausarlo.',
      'En «Ya pagados», tocá «Deshacer» si marcaste uno por error.',
      'Tocá el reloj para prender o apagar cada recordatorio. Si hace falta, tocá «Activar» en «Activar notificaciones en el celu».',
      'Tocá «Vaciar montos de…» si querés volver a completar los montos de ese mes. Los que ya están pagados no se tocan.',
      'Cargá un gasto fijo nuevo desde «Cargar» (el botón +).',
    ],
    tip: 'Cuando marcás un gasto fijo como pagado, se anota como gasto del mes. Por eso, para borrarlo, se deshace desde acá.',
  },
  sueldos: {
    title: 'Mi sueldo',
    intro:
      'Cargá tu sueldo base de cada mes. Es la base de «Te quedan» y, si reparten según los sueldos, del porcentaje del reparto.',
    whatYouSee: [
      {
        icon: 'sack-dollar',
        label: 'Sueldos de [mes]',
        text: 'cada sueldo que cargaste ese mes, con su nombre o «Sueldo».',
      },
      {
        icon: 'chart-column',
        label: 'Total del mes',
        text: 'la suma de tus sueldos del mes.',
      },
      {
        icon: 'plus',
        label: 'Agregar un sueldo',
        text: 'el botón para sumar uno.',
      },
      {
        icon: 'scale-balanced',
        label: 'Cómo se reparte con {compañera}',
        text: 'acceso a Reparto.',
      },
    ],
    steps: [
      'Elegí el mes con el selector.',
      'Tocá «Agregar un sueldo», escribí el monto y, si querés, un «Nombre (opcional)», como «Oficina» o «Clases».',
      'En «¿De qué mes?», elegí «Este mes» o «El mes que viene», y tocá «Guardar».',
      'Tocá un sueldo para editarlo, o «Eliminar» para sacarlo.',
    ],
    example:
      'Si cargás $ 800.000 de «Oficina» y $ 200.000 de «Clases», el «Total del mes» es $ 1.000.000.',
    tip: 'El sueldo vale solo para ese mes: no se copia solo al que viene. Los ingresos puntuales, como un regalo o una venta, se cargan como «Ingreso» y no cuentan como sueldo base.',
  },
  reparto: {
    title: 'Reparto',
    intro: 'Elegí cómo se parten los gastos compartidos entre vos y {compañera}.',
    whatYouSee: [
      {
        icon: 'user-group',
        label: 'Las dos',
        text: 'el reparto vale para las dos, hasta que lo cambien. Los gastos personales no se parten.',
      },
      {
        icon: 'scale-balanced',
        label: 'Las tres opciones',
        text: '«Según los sueldos», «En partes iguales» (siempre 50 y 50) y «Porcentaje a mano».',
      },
      {
        icon: 'pen',
        label: 'Tu parte',
        text: 'si elegís «Porcentaje a mano», escribís tu porcentaje y la app calcula el de {compañera}.',
      },
      {
        icon: 'chart-pie',
        label: 'La vista previa',
        text: 'cuánto te toca este mes, con el sueldo de cada una y una barra.',
      },
    ],
    steps: [
      'Elegí una de las tres opciones.',
      'Si es «Porcentaje a mano», escribí «Tu parte».',
      'Mirá la vista previa para confirmar cómo queda.',
      'Tocá «Guardar».',
    ],
    example:
      'Si repartieran según los sueldos y una cobra $ 600.000 y la otra $ 400.000, a la primera le tocaría el 60 % y a la segunda el 40 %.',
    tip: 'Si eligen «Según los sueldos» y falta el sueldo de alguna, ese mes se reparte en partes iguales hasta que lo carguen. Los ingresos puntuales no entran en el porcentaje.',
    howItWorksLink: true,
  },
  categorias: {
    title: 'Categorías',
    intro: 'Ordená tus gastos con categorías, para después ver en qué se va la plata.',
    whatYouSee: [
      {
        icon: 'plus',
        label: 'Nueva',
        text: 'el botón para crear una categoría.',
      },
      {
        icon: 'tag',
        label: 'La lista',
        text: 'todas las categorías, ordenadas por nombre, cada una con su ícono.',
      },
    ],
    steps: [
      'Tocá «Nueva», escribí el «Nombre», elegí un «Ícono» y tocá «Guardar».',
      'Tocá una categoría para cambiarle el nombre o el ícono.',
      'Para sacarla, abrila y tocá «Borrar».',
      'Si tiene gastos, elegí a qué categoría pasan en «Sus gastos pasan a:» y confirmá con «Borrar».',
    ],
    tip: 'Las categorías son del hogar: las usan las dos. El nombre puede tener hasta 24 caracteres, y no puede haber dos con el mismo nombre.',
  },
  'cargar-paso1': {
    title: 'Cargar',
    intro: 'Elegí qué querés cargar y en el paso siguiente completás los datos.',
    whatYouSee: [
      {
        icon: 'receipt',
        label: 'Este mes',
        text: '«Gasto» (ya lo pagaste), «Ingreso» (plata que te entró), «Transferencia» (entre ustedes) y «Ahorro» (aportar o retirar).',
      },
      {
        icon: 'calendar-day',
        label: 'Se repite o tiene plazo',
        text: '«Gasto fijo» (cada mes) y «Cuotas» (tiene un plazo).',
      },
      {
        icon: 'bag-shopping',
        label: 'Más adelante',
        text: '«Plan» (lo quiero comprar).',
      },
      {
        icon: 'clock-rotate-left',
        label: 'Último',
        text: 'la marca en el tipo que cargaste la última vez.',
      },
    ],
    steps: [
      'Tocá el tipo que corresponda.',
      'Completá el formulario del paso 2 y tocá «Guardar».',
      'Si te equivocaste de tipo, volvé con la flecha «‹» y elegí otro.',
    ],
    tip: 'Usá «Gasto» para algo que ya pagaste y «Gasto fijo» para algo que se repite todos los meses, como el alquiler. Un «Plan» todavía no es un gasto: queda en tu lista de Planes hasta que lo compres.',
  },
  'cargar-paso2': {
    title: 'Nuevo movimiento',
    intro: 'Completá los datos de lo que estás cargando y guardalo.',
    whatYouSee: [
      {
        icon: 'pen',
        label: 'Nombre (opcional)',
        text: 'para reconocer el movimiento después.',
      },
      {
        icon: 'sack-dollar',
        label: 'Monto',
        text: 'lo único obligatorio en casi todos los tipos.',
      },
      {
        icon: 'list',
        label: 'Los datos propios de cada tipo',
        text: 'compartido, categoría, ahorro, etc.',
      },
      {
        icon: 'calendar-day',
        label: 'Más opciones',
        text: 'el «Período», la «Fecha» y una «Observación (opcional)».',
      },
    ],
    steps: [
      'Escribí el monto y, si querés, un nombre.',
      'Completá los datos del tipo (mirá abajo).',
      'Si es de otro día o de otro mes, abrí «Más opciones».',
      'Tocá «Guardar». Después vas a ver cómo quedó «Te quedan», y podés tocar «Cargar otro» o «Listo».',
    ],
    subsections: [
      {
        title: 'Según el tipo',
        items: CARGAR_PASO2_TYPE_ORDER.map((type) => ({ text: CARGAR_PASO2_TYPE_LINES[type] })),
      },
    ],
    tip: 'En un gasto compartido, marcá quién pagó de verdad. De eso depende el saldo con {compañera}.',
  },
  'subir-resumen': {
    title: 'Subir resumen',
    intro: 'Cargá varios movimientos juntos desde el PDF «Resumen de cuenta en pesos» de Mercado Pago.',
    whatYouSee: [
      {
        icon: 'file-arrow-up',
        label: 'Elegir PDF',
        text: 'el botón para elegir el archivo. El archivo se lee en tu celular: no se sube ni se guarda.',
      },
      {
        icon: 'list',
        label: 'La revisión',
        text: 'los movimientos agrupados por día, cada uno con su casillero para tildarlo o destildarlo.',
      },
      {
        icon: 'user-group',
        label: '{compañera}',
        text: 'si hay transferencias, elegís qué nombre del resumen es {compañera}, para cargarlas como transferencias entre ustedes.',
      },
      {
        icon: 'sack-dollar',
        label: 'Abajo',
        text: 'cuántos movimientos vas a cargar, «Salen» y «Entran», y el botón «Cargar».',
      },
    ],
    steps: [
      'Tocá «Elegir PDF» y elegí el «Resumen de cuenta en pesos».',
      'Si aparece, tocá «Elegir» al lado de {compañera} y marcá su nombre, o «Ninguno es {compañera}».',
      'Destildá lo que no quieras cargar. Tocá un movimiento para revisar su nombre, su categoría y si es «Compartido» o «Privado».',
      'Tocá «Cargar» con la cantidad de movimientos.',
    ],
    tip: 'Si ya cargaste a mano movimientos de esos días, borralos antes: la app no compara por fecha ni por monto, y quedarían dos veces. Los que dicen «Ya está cargado» vienen de un resumen anterior y no se duplican. Los comprobantes sueltos y el resumen en dólares no sirven acá.',
  },
  'gasto-fijo-form': {
    title: 'Editar gasto fijo',
    intro: 'Acá cambiás un gasto fijo o unas cuotas, y lo marcás como pagado cuando lo pagás.',
    whatYouSee: [
      {
        icon: 'calendar-day',
        label: 'Gasto fijo o Cuotas',
        text: 'el tipo, arriba. Para cambiarlo, hay que eliminarlo y cargarlo de nuevo.',
      },
      {
        icon: 'pen',
        label: 'Los datos',
        text: '«Nombre», «Monto», «Categoría (opcional)» y «¿Es compartido?».',
      },
      {
        icon: 'clock',
        label: 'Gasto fijo',
        text: 'el «Día de vencimiento» y el aviso, por ejemplo «Avisarme 1 día antes».',
      },
      {
        icon: 'calendar-days',
        label: 'Cuotas',
        text: 'la «Cantidad», «Va por la cuota» y «Total (opcional)».',
      },
    ],
    steps: [
      'Cambiá lo que necesites y tocá «Guardar». Si cambiaste el monto de un gasto fijo, elegí en «¿Desde cuándo aplica?»: «Este mes» o «El mes que viene».',
      'Tocá «Marcar como pagado» cuando lo pagues. Se anota como gasto del mes.',
      'Si ya está pagado, tocá «Deshacer» para volver atrás.',
      'Tocá «Pausar» si un mes no lo pagás, y «Reactivar» cuando vuelva. En cuotas, «Pagué el resto» anota las cuotas que faltan y termina el plan.',
      'Tocá «Eliminar» para borrar el recordatorio. Los gastos ya anotados quedan.',
    ],
    tip: 'Si el monto cambió, por ejemplo porque aumentó la luz, elegí bien desde cuándo aplica, así los meses anteriores quedan como estaban.',
  },
}

export function resolveFinanceHelp(
  id: FinanceHelpId,
  partnerName: string,
  opts?: { movementType?: string; titleOverride?: string },
): FinanceHelpContent {
  const base = HELP[id]
  let content: FinanceHelpContent = base

  if (id === 'cargar-paso2') {
    const movementType = opts?.movementType
    const typeLines = isCargarPaso2Type(movementType)
      ? [CARGAR_PASO2_TYPE_LINES[movementType]]
      : CARGAR_PASO2_TYPE_ORDER.map((type) => CARGAR_PASO2_TYPE_LINES[type])
    content = {
      ...base,
      title: opts?.titleOverride ?? 'Nuevo movimiento',
      subsections: [
        {
          title: 'Según el tipo',
          items: typeLines.map((text) => ({ text })),
        },
      ],
    }
  } else if (id === 'ahorro-detalle' || id === 'gasto-fijo-form') {
    if (opts?.titleOverride) {
      content = { ...base, title: opts.titleOverride }
    }
  }

  return resolveContent(content, partnerName)
}
