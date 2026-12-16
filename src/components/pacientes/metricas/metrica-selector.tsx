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
import type { GrupoMetricas } from '@/types'

interface MetricaSelectorProps {
  grupos: GrupoMetricas[]
  /** La métrica que resolvió el servidor (la de la URL o la por defecto). */
  seleccionada: string
}

/**
 * Selector de la métrica de `/pacientes/[id]/metricas`.
 *
 * La URL (`?metrica=`) es la ÚNICA fuente de verdad: el componente solo navega y el
 * servidor vuelve a resolver. Lo local es lo elegido mientras la navegación está en
 * curso, igual que el selector de período de Estadísticas.
 */
export function MetricaSelector({ grupos, seleccionada }: MetricaSelectorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const [eleccion, setEleccion] = useState<string | null>(null)

  const valor = isPending && eleccion ? eleccion : seleccionada

  function cambiar(id: string) {
    setEleccion(id)
    startTransition(() => {
      router.replace(`${pathname}?metrica=${encodeURIComponent(id)}`, { scroll: false })
    })
  }

  return (
    // La fila entera (con el "Actualizando…") no se imprime: la métrica elegida ya es el
    // título de su card.
    <div className="flex flex-wrap items-center gap-3 print:hidden" aria-busy={isPending}>
      <Select value={valor} onValueChange={cambiar} disabled={isPending}>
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
