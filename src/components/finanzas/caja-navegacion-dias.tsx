'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FECHA_MINIMA_PERSONALIZADO, sumarDias } from '@/lib/utils/dias-calendario'
import { esDiaDeCajaValido } from '@/lib/validations/cobro.schema'

interface Props {
  /** Día que se está mirando, "YYYY-MM-DD". */
  fecha: string
  /** Hoy en zona del consultorio. */
  hoy: string
}

/** URL de la caja de un día. Hoy va sin parámetro. */
function hrefDia(dia: string, hoy: string): string {
  return dia === hoy ? '/finanzas' : `/finanzas?fecha=${dia}`
}

/**
 * Navegación entre días de la caja: anterior, selector de fecha, siguiente y Hoy.
 * Solo la ve quien puede mirar otros días (el médico o con "Ver finanzas"); la
 * página valida el `?fecha=` de nuevo y la base vuelve a decidir.
 *
 * ⚠ El selector NO navega en `onChange`: un `<input type="date">` emite fechas
 * válidas a medio escribir el año (nota técnica 47). Navega al confirmar (Enter o
 * "Ir") o al salir del campo, y solo con un día válido. La página lo monta con
 * `key={fecha}`, así el campo vuelve a mostrar el día real tras navegar.
 */
export function CajaNavegacionDias({ fecha, hoy }: Props) {
  const router = useRouter()
  const [valor, setValor] = useState(fecha)

  const esHoy = fecha === hoy
  const anterior = sumarDias(fecha, -1)
  const hayAnterior = anterior >= FECHA_MINIMA_PERSONALIZADO

  function ir() {
    if (valor !== fecha && esDiaDeCajaValido(valor, hoy)) {
      router.push(hrefDia(valor, hoy))
    } else {
      setValor(fecha)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {hayAnterior ? (
        <Button asChild variant="outline" size="icon" className="size-10 md:size-8">
          <Link href={hrefDia(anterior, hoy)} aria-label="Día anterior" title="Día anterior">
            <ChevronLeft aria-hidden />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="icon" className="size-10 md:size-8" disabled aria-label="Día anterior">
          <ChevronLeft aria-hidden />
        </Button>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          ir()
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor="caja-fecha" className="sr-only">Día de la caja</label>
        <Input
          id="caja-fecha"
          type="date"
          value={valor}
          min={FECHA_MINIMA_PERSONALIZADO}
          max={hoy}
          onChange={(e) => setValor(e.target.value)}
          onBlur={ir}
          className="h-10 w-auto md:h-8"
        />
        <Button type="submit" variant="outline" className="h-10 md:h-8">
          Ir
        </Button>
      </form>

      {esHoy ? (
        <Button variant="outline" size="icon" className="size-10 md:size-8" disabled aria-label="Día siguiente">
          <ChevronRight aria-hidden />
        </Button>
      ) : (
        <Button asChild variant="outline" size="icon" className="size-10 md:size-8">
          <Link href={hrefDia(sumarDias(fecha, 1), hoy)} aria-label="Día siguiente" title="Día siguiente">
            <ChevronRight aria-hidden />
          </Link>
        </Button>
      )}

      {esHoy ? (
        <Button variant="outline" className="h-10 md:h-8" disabled>
          Hoy
        </Button>
      ) : (
        <Button asChild variant="outline" className="h-10 md:h-8">
          <Link href="/finanzas">Hoy</Link>
        </Button>
      )}
    </div>
  )
}
