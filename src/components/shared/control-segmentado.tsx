import { cn } from '@/lib/utils'

/** Una opción del control: el valor que se devuelve y el texto que se ve. */
export interface OpcionSegmentada<T extends string> {
  valor: T
  etiqueta: string
}

interface ControlSegmentadoProps<T extends string> {
  /** Nombre del grupo para lectores de pantalla ("Vista", "Agrupar por"). */
  etiqueta: string
  /**
   * ⚠ Solo las opciones VÁLIDAS: una que no aplica no se pasa (no se dibuja
   * deshabilitada). Es la regla del patrón en `DESIGN.md` → *Control segmentado*.
   */
  opciones: readonly OpcionSegmentada<T>[]
  /** Opción activa. `null` = ninguna marcada todavía (p. ej. antes de que el dueño del valor lo informe). */
  valor: T | null
  /** Se llama solo al tocar una opción distinta de la activa. */
  onCambiar: (valor: T) => void
  deshabilitado?: boolean
  /**
   * `normal`: el tamaño de Estadísticas ("Agrupar por").
   * `tactil`: botones de 40 px de alto y menos relleno lateral, para la barra del
   * turnero en el celular, donde tiene que entrar en un renglón junto a otro botón.
   */
  tamano?: 'normal' | 'tactil'
  className?: string
}

/**
 * Control segmentado: dos o tres opciones cortas y excluyentes (Día / Semana / Mes).
 * Patrón de `DESIGN.md` → *Control segmentado*: contenedor con borde y fondo de card,
 * la opción activa en primario sólido y las demás en texto secundario; botones con
 * `aria-pressed` dentro de un grupo con nombre.
 *
 * Nació para el turnero en el celular. ⚠ El grupo "Agrupar por" de
 * `components/estadisticas/periodo-selector.tsx` es la implementación ORIGINAL del
 * patrón y todavía la dibuja a mano: está listo para adoptar este componente con
 * `tamano="normal"` (mismas clases), pero no se tocó en la rama del turnero.
 *
 * Sin estado propio: el valor activo lo decide quien lo usa.
 */
export function ControlSegmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
  deshabilitado = false,
  tamano = 'normal',
  className,
}: ControlSegmentadoProps<T>) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5',
        className,
      )}
    >
      {opciones.map((opcion) => {
        const activa = opcion.valor === valor
        return (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={activa}
            disabled={deshabilitado}
            onClick={() => !activa && onCambiar(opcion.valor)}
            className={cn(
              'rounded-md text-sm transition-colors',
              tamano === 'tactil' ? 'h-10 px-2' : 'px-3 py-1',
              'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              'disabled:pointer-events-none disabled:opacity-60',
              activa
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {opcion.etiqueta}
          </button>
        )
      })}
    </div>
  )
}
