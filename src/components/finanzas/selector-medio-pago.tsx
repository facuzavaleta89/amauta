'use client'

import { cn } from '@/lib/utils'
import { MEDIOS_PAGO } from '@/lib/finanzas/medios-pago'

interface SelectorMedioPagoProps {
  /** Prefijo de los ids del rótulo y del error. */
  id: string
  /** `''` = sin elegir. */
  valor: string
  onCambiar: (medio: string) => void
  deshabilitado?: boolean
  /** Error para mostrar junto al campo (ya filtrado por "después del primer intento"). */
  error?: string
}

/**
 * "Medio de pago": una fila de opciones que baja a dos renglones si no entra.
 * NINGUNA viene marcada (la caja por medio solo sirve si el medio es el real);
 * la elegida va en el color primario. Botones de 40 px de alto.
 *
 * Lo comparten el formulario de cobro y el de pago de una atención pendiente.
 */
export function SelectorMedioPago({ id, valor, onCambiar, deshabilitado = false, error }: SelectorMedioPagoProps) {
  const idRotulo = `${id}-label`
  const idError = `${id}-error`
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium" id={idRotulo}>Medio de pago</p>
      <div
        role="group"
        aria-labelledby={idRotulo}
        aria-describedby={error ? idError : undefined}
        className="flex flex-wrap gap-2"
      >
        {MEDIOS_PAGO.map((m) => {
          const activo = valor === m
          return (
            <button
              key={m}
              type="button"
              aria-pressed={activo}
              disabled={deshabilitado}
              onClick={() => onCambiar(m)}
              className={cn(
                'h-10 rounded-lg border px-3 text-sm transition-colors',
                'focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                'disabled:pointer-events-none disabled:opacity-50',
                activo
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted',
                !activo && error && 'border-destructive'
              )}
            >
              {m}
            </button>
          )
        })}
      </div>
      {error && <p id={idError} className="text-xs text-destructive-strong">{error}</p>}
    </div>
  )
}
