'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FECHA_MINIMA_PERSONALIZADO } from '@/lib/utils/dias-calendario'

interface RangoPersonalizadoProps {
  /** Rango vigente (el que resolvió el servidor): siembra los inputs y define "sin cambios". */
  desdeVigente: string
  hastaVigente: string
  deshabilitado: boolean
  onAplicar: (desde: string, hasta: string) => void
}

/**
 * Dos `<input type="date">` ("Desde" y "Hasta", días inclusivos) y un botón "Aplicar",
 * dentro de un `<form>` (Enter = Aplicar). Lo usan los selectores de período de
 * Estadísticas y de Métricas del paciente: cada uno decide qué hacer con el rango en
 * `onAplicar` (los dos navegan).
 *
 * Quien lo usa le pone `key` con el rango vigente: al volver del servidor con otro rango,
 * los inputs se REMONTAN con los valores nuevos en vez de quedarse con los del montaje
 * anterior.
 *
 * ⚠ Los inputs NO navegan solos. Al tipear el año con el teclado, un input de fecha emite
 * fechas intermedias válidas (0002, 0020, 0202…): navegar en cada `onChange` mandaba esas
 * fechas al servidor, que las descartaba y caía al período por defecto, y los inputs se
 * desmontaban en mitad del tipeo. Ahora solo cambia el estado local.
 */
export function RangoPersonalizado({ desdeVigente, hastaVigente, deshabilitado, onAplicar }: RangoPersonalizadoProps) {
  const [desde, setDesde] = useState(desdeVigente)
  const [hasta, setHasta] = useState(hastaVigente)

  const completo = desde !== '' && hasta !== ''
  const invertido = completo && desde > hasta
  // Mismo criterio que los resolvedores de período: antes del piso, el servidor caería al
  // período por defecto.
  const antesDelPiso = desde !== '' && desde < FECHA_MINIMA_PERSONALIZADO
  const sinCambios = desde === desdeVigente && hasta === hastaVigente
  const puedeAplicar = completo && !invertido && !antesDelPiso && !sinCambios && !deshabilitado

  function aplicar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (puedeAplicar) onAplicar(desde, hasta)
  }

  return (
    <form onSubmit={aplicar} className="flex flex-wrap items-center gap-2">
      <Input
        type="date"
        aria-label="Desde"
        className="w-40"
        value={desde}
        min={FECHA_MINIMA_PERSONALIZADO}
        max={hasta || undefined}
        disabled={deshabilitado}
        aria-invalid={invertido || antesDelPiso || undefined}
        onChange={(e) => setDesde(e.target.value)}
      />
      <span className="text-sm text-muted-foreground">a</span>
      <Input
        type="date"
        aria-label="Hasta"
        className="w-40"
        value={hasta}
        min={desde || FECHA_MINIMA_PERSONALIZADO}
        disabled={deshabilitado}
        aria-invalid={invertido || undefined}
        onChange={(e) => setHasta(e.target.value)}
      />
      <Button type="submit" disabled={!puedeAplicar}>
        Aplicar
      </Button>
      {invertido && (
        <span className="text-xs text-destructive-strong">
          La fecha de inicio es posterior a la de fin.
        </span>
      )}
      {!invertido && antesDelPiso && (
        <span className="text-xs text-destructive-strong">
          La fecha de inicio no puede ser anterior al 1 de enero de 2000.
        </span>
      )}
    </form>
  )
}
