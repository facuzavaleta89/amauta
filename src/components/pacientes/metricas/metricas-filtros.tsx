'use client'

import { useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { RangoPersonalizado } from '@/components/shared/rango-personalizado'
import {
  ETIQUETA_PERIODO_PERSONALIZADO,
  ETIQUETA_PERIODO_TODO,
  PERIODO_PERSONALIZADO,
  PERIODO_TODO,
} from '@/lib/parametros/periodo'
import type { GrupoMetricas, PreajustePeriodo } from '@/types'

interface MetricasFiltrosProps {
  /** Las métricas con datos en todo el historial; `registros` es la cantidad del PERÍODO. */
  grupos: GrupoMetricas[]
  /** La métrica que resolvió el servidor (la de la URL o la por defecto). */
  metrica: string
  /** Clave del período que resolvió el servidor: un preajuste, `todo` o `personalizado`. */
  periodo: string
  /** Los preajustes que se ofrecen, en orden. Los decide la página. */
  preajustes: readonly PreajustePeriodo[]
  /**
   * El rango que se está viendo: con un período, el suyo; con todo el historial, el de
   * los registros. Siembra "Desde" y "Hasta" al elegir Personalizado.
   */
  rangoVisible: { desdeDia: string; hastaDia: string }
  /** El rango del período en texto corto. `null` en todo el historial (no se muestra). */
  rangoTexto: string | null
}

interface Destino {
  metrica: string
  periodo: string
  desde?: string
  hasta?: string
}

/**
 * Barra de filtros de `/pacientes/[id]/metricas`: métrica, período y, en Personalizado,
 * "Desde" y "Hasta".
 *
 * La URL es la ÚNICA fuente de verdad (`?metrica=…&periodo=…`, y en personalizado
 * `&desde=…&hasta=…`): el componente solo navega y el servidor vuelve a resolver todo.
 * Cambiar el período conserva la métrica, y cambiar la métrica conserva el período. Lo
 * local es lo elegido mientras la navegación está en curso, con UNA sola transición y un
 * solo "Actualizando…" para toda la barra.
 *
 * La barra no se imprime: la métrica es el título de su card y el período sale en la
 * línea solo-impresión de la página.
 */
export function MetricasFiltros({
  grupos,
  metrica,
  periodo,
  preajustes,
  rangoVisible,
  rangoTexto,
}: MetricasFiltrosProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const [eleccion, setEleccion] = useState<{ metrica: string; periodo: string } | null>(null)

  // Mientras navega se muestra lo elegido; al terminar, lo que resolvió el servidor (que
  // puede ser "todo el historial" si los parámetros eran inválidos).
  const metricaVisible = isPending && eleccion ? eleccion.metrica : metrica
  const periodoVisible = isPending && eleccion ? eleccion.periodo : periodo

  // El rango del período vigente, para conservarlo al cambiar de métrica.
  const rangoVigente =
    periodo === PERIODO_PERSONALIZADO
      ? { desde: rangoVisible.desdeDia, hasta: rangoVisible.hastaDia }
      : {}

  function navegar(destino: Destino) {
    setEleccion({ metrica: destino.metrica, periodo: destino.periodo })
    const sp = new URLSearchParams({ metrica: destino.metrica })
    // Sin `?periodo=` es todo el historial.
    if (destino.periodo !== PERIODO_TODO) sp.set('periodo', destino.periodo)
    if (destino.periodo === PERIODO_PERSONALIZADO && destino.desde && destino.hasta) {
      sp.set('desde', destino.desde)
      sp.set('hasta', destino.hasta)
    }
    startTransition(() => {
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false })
    })
  }

  function cambiarMetrica(id: string) {
    navegar({ metrica: id, periodo, ...rangoVigente })
  }

  function cambiarPeriodo(nuevo: string) {
    if (nuevo === PERIODO_PERSONALIZADO) {
      // Arranca con el rango que se está viendo; después se ajusta con los dos campos y
      // se aplica con el botón.
      navegar({ metrica, periodo: nuevo, desde: rangoVisible.desdeDia, hasta: rangoVisible.hastaDia })
    } else {
      navegar({ metrica, periodo: nuevo })
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden" aria-busy={isPending}>
      <Select value={metricaVisible} onValueChange={cambiarMetrica} disabled={isPending}>
        <SelectTrigger className="w-full sm:w-72" aria-label="Métrica">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {grupos.map((g) => (
            <SelectGroup key={g.modulo.id}>
              <SelectLabel>{g.modulo.etiqueta}</SelectLabel>
              {g.metricas.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.etiqueta} ({m.registros})
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>

      <Select value={periodoVisible} onValueChange={cambiarPeriodo} disabled={isPending}>
        <SelectTrigger className="w-48" aria-label="Período">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {preajustes.map((p) => (
            <SelectItem key={p.clave} value={p.clave}>
              {p.etiqueta}
            </SelectItem>
          ))}
          <SelectItem value={PERIODO_TODO}>{ETIQUETA_PERIODO_TODO}</SelectItem>
          <SelectItem value={PERIODO_PERSONALIZADO}>{ETIQUETA_PERIODO_PERSONALIZADO}</SelectItem>
        </SelectContent>
      </Select>

      {periodoVisible === PERIODO_PERSONALIZADO && (
        <RangoPersonalizado
          // `key`: al volver del servidor con otro rango, los campos se REMONTAN con los
          // valores nuevos en vez de quedarse con los del montaje anterior.
          key={`${rangoVisible.desdeDia}|${rangoVisible.hastaDia}`}
          desdeVigente={rangoVisible.desdeDia}
          hastaVigente={rangoVisible.hastaDia}
          deshabilitado={isPending}
          onAplicar={(desde, hasta) =>
            navegar({ metrica, periodo: PERIODO_PERSONALIZADO, desde, hasta })
          }
        />
      )}

      {/* Mientras navega se oculta: sería el rango del período anterior. */}
      {rangoTexto && !isPending && (
        <span className="text-sm text-muted-foreground">{rangoTexto}</span>
      )}

      <span aria-live="polite" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {isPending && (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            Actualizando…
          </>
        )}
      </span>
    </div>
  )
}
