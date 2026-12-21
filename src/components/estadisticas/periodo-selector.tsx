'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { RangoPersonalizado } from '@/components/shared/rango-personalizado'
import { cn } from '@/lib/utils/cn'
import {
  GRANULARIDAD_LABELS,
  GRANULARIDADES,
  PERIODO_LABELS,
  PERIODOS,
} from '@/lib/estadisticas/periodo'
import type { Granularidad, PeriodoClave } from '@/types'

interface PeriodoSelectorProps {
  /** Período efectivo que resolvió el servidor (no el crudo de la URL). */
  periodo: PeriodoClave
  desdeDia: string | null
  hastaDia: string
  granularidad: Granularidad
  granularidadesPermitidas: Granularidad[]
}

interface Destino {
  periodo: PeriodoClave
  desde?: string
  hasta?: string
  grano?: Granularidad
}

function urlDe(d: Destino): string {
  const sp = new URLSearchParams({ periodo: d.periodo })
  if (d.periodo === 'personalizado' && d.desde && d.hasta) {
    sp.set('desde', d.desde)
    sp.set('hasta', d.hasta)
  }
  if (d.grano) sp.set('grano', d.grano)
  return `/estadisticas?${sp.toString()}`
}

/**
 * Selector de período y granularidad de /estadisticas.
 *
 * La URL es la ÚNICA fuente de verdad: este componente no guarda el período en estado,
 * solo navega (`router.replace` dentro de `useTransition`) y el servidor vuelve a resolver
 * todo. Lo único local es lo que el servidor todavía no sabe: qué eligió el usuario
 * mientras la navegación está en curso.
 */
export function PeriodoSelector({
  periodo,
  desdeDia,
  hastaDia,
  granularidad,
  granularidadesPermitidas,
}: PeriodoSelectorProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [seleccion, setSeleccion] = useState<PeriodoClave | null>(null)

  // Mientras navega se muestra lo elegido; al terminar, lo que resolvió el servidor
  // (que puede ser el default si los parámetros eran inválidos).
  const periodoVisible = isPending && seleccion ? seleccion : periodo

  function navegar(destino: Destino) {
    startTransition(() => {
      router.replace(urlDe(destino), { scroll: false })
    })
  }

  function cambiarPeriodo(valor: string) {
    const nuevo = valor as PeriodoClave
    setSeleccion(nuevo)
    if (nuevo === 'personalizado') {
      // Arranca con el rango que se está viendo; después se ajusta con los dos inputs
      // y se aplica con el botón.
      navegar({ periodo: nuevo, desde: desdeDia ?? hastaDia, hasta: hastaDia })
    } else {
      // Sin `grano`: cada período arranca con su granularidad por defecto.
      navegar({ periodo: nuevo })
    }
  }

  function cambiarGranularidad(grano: Granularidad) {
    navegar({
      periodo,
      desde: desdeDia ?? undefined,
      hasta: hastaDia,
      grano,
    })
  }

  return (
    // La fila entera (con el "Actualizando…") no se imprime: el período ya está en la
    // descripción del encabezado y la agrupación, en la card del gráfico.
    <div
      className="flex flex-wrap items-center gap-3 print:hidden"
      aria-busy={isPending}
    >
      <Select value={periodoVisible} onValueChange={cambiarPeriodo} disabled={isPending}>
        <SelectTrigger className="w-48" aria-label="Período">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERIODOS.map((p) => (
            <SelectItem key={p} value={p}>
              {PERIODO_LABELS[p]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {periodoVisible === 'personalizado' && (
        <RangoPersonalizado
          // `key`: al volver del servidor con otro rango, los inputs se REMONTAN con los
          // valores nuevos en vez de quedarse con los del montaje anterior.
          key={`${desdeDia}|${hastaDia}`}
          desdeVigente={desdeDia ?? hastaDia}
          hastaVigente={hastaDia}
          deshabilitado={isPending}
          onAplicar={(desde, hasta) =>
            navegar({ periodo: 'personalizado', desde, hasta, grano: granularidad })
          }
        />
      )}

      <div
        role="group"
        aria-label="Agrupar por"
        className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5"
      >
        {GRANULARIDADES.filter((g) => granularidadesPermitidas.includes(g)).map((g) => {
          const activa = g === granularidad
          return (
            <button
              key={g}
              type="button"
              aria-pressed={activa}
              disabled={isPending}
              onClick={() => !activa && cambiarGranularidad(g)}
              className={cn(
                'rounded-md px-3 py-1 text-sm transition-colors',
                'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                'disabled:pointer-events-none disabled:opacity-60',
                activa
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {GRANULARIDAD_LABELS[g]}
            </button>
          )
        })}
      </div>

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
