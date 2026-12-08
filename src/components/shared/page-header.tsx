import React from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

/**
 * Hover y `aria-expanded` de los botones `outline` y `ghost` que van en `children`.
 *
 * ⚠ Esas dos variantes usan `hover:bg-muted` / `aria-expanded:bg-muted`, que sobre el
 * contenedor `bg-muted` de este encabezado no se ven. Acá pasan a `secondary`, el mismo
 * par del enlace "volver". `button.tsx` no se toca: fuera del encabezado siguen igual.
 *
 * ⚠ Solo aplica a los botones que CONSERVAN el `hover:bg-muted` de la variante
 * (`[class~='hover:bg-muted']`). Un botón que trae su propio hover —los destructivos,
 * con `hover:bg-destructive/10`— lo pierde al pasar por `cn` (tailwind-merge descarta
 * el que entra en conflicto), así que queda afuera por construcción y sigue en rojo.
 * Sin esa condición, estas reglas (más específicas) le pisarían el rojo.
 *
 * Se unen con `join` y NO con `cn`: no hay nada que resolver entre ellas, y no tiene
 * sentido pasarlas por tailwind-merge.
 *
 * El hover va bajo `@media (hover: hover)`, igual que el `hover:` de Tailwind v4 que
 * reemplaza: en pantallas táctiles un toque no deja el botón pintado.
 */
const HOVER_ACCIONES_SOBRE_MUTED = [
  "[@media(hover:hover)]:[&_:is([data-variant=outline],[data-variant=ghost])[class~='hover:bg-muted']:hover]:bg-secondary",
  "[@media(hover:hover)]:[&_:is([data-variant=outline],[data-variant=ghost])[class~='hover:bg-muted']:hover]:text-secondary-foreground",
  "[&_:is([data-variant=outline],[data-variant=ghost])[class~='hover:bg-muted'][aria-expanded=true]]:bg-secondary",
  "[&_:is([data-variant=outline],[data-variant=ghost])[class~='hover:bg-muted'][aria-expanded=true]]:text-secondary-foreground",
]

interface PageHeaderProps {
  title: string
  description?: string
  /**
   * Ruta del enlace "volver". Cuando está presente se renderiza a la IZQUIERDA
   * del bloque de título un <Link> con el ícono ChevronLeft.
   *
   * ⚠ Es una RUTA FIJA a propósito: no acepta navegación al historial
   * (`router.back()`). Un back-link que depende del historial no se puede
   * expresar acá y queda del lado de la página (ver RESPUESTA.md).
   *
   * Cuando NO se pasa, el encabezado queda exactamente como estaba antes de
   * existir esta prop: un único <div> con el h1 y la descripción.
   */
  backHref?: string
  /** Acciones del encabezado (botones, badges de estado). Van a la derecha. */
  children?: React.ReactNode
}

/**
 * Encabezado ÚNICO de las páginas del área autenticada (`src/app/(app)/**`).
 *
 * ⚠ No lleva ícono decorativo junto al título: es una decisión de producto, no
 * una limitación de la API. Si aparece la tentación de agregar uno, es un
 * cambio de producto, no un detalle de componente.
 */
export default function PageHeader({ title, description, backHref, children }: PageHeaderProps) {
  const tituloBloque = (
    <div>
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      {description && (
        <p className="text-sm text-muted-foreground mt-1">
          {description}
        </p>
      )}
    </div>
  )

  return (
    // Contenedor del encabezado: superficie `muted` con borde, radio de card.
    // ⚠ Envuelve al flex SIN modificarlo: la estructura de adentro es la misma de
    // antes. El alto extra lo absorben las páginas de pantalla completa (turnero,
    // historia clínica) porque su contenido es el hijo `flex-1` de la columna, no
    // un alto calculado contra el encabezado (CLAUDE.md, nota técnica 32).
    <div className="rounded-xl border border-border bg-muted px-4 py-3 sm:px-5 sm:py-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        {backHref ? (
          <div className="flex items-center gap-3 min-w-0">
            {/* ⚠ Hover en `secondary` y no en `muted`: el contenedor ya es `muted`
                y un hover del mismo color no se vería. */}
            <Link
              href={backHref}
              aria-label="Volver"
              title="Volver"
              className="shrink-0 p-2 -ml-2 rounded-full text-muted-foreground transition-colors hover:text-secondary-foreground hover:bg-secondary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            {tituloBloque}
          </div>
        ) : (
          tituloBloque
        )}
        {children && (
          <div className={['flex items-center gap-2', ...HOVER_ACCIONES_SOBRE_MUTED].join(' ')}>
            {children}
          </div>
        )}
      </div>
    </div>
  )
}
