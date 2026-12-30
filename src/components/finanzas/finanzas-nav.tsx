'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { usePermisos } from '@/contexts/permisos-context'

export type SeccionFinanzas = 'caja' | 'deudas' | 'servicios'

const SECCIONES: { clave: SeccionFinanzas; etiqueta: string; href: string }[] = [
  { clave: 'caja', etiqueta: 'Caja', href: '/finanzas' },
  { clave: 'deudas', etiqueta: 'Deudas', href: '/finanzas?seccion=deudas' },
  { clave: 'servicios', etiqueta: 'Servicios', href: '/finanzas?seccion=servicios' },
]

/**
 * Navegación de las pestañas de Finanzas (Caja / Deudas / Servicios). Son
 * ENLACES, no un control de estado: cada uno lleva a `/finanzas` con su
 * `?seccion=`, que es lo que lee la página. Tiene el aspecto del control
 * segmentado (DESIGN.md), con la pestaña actual en primario sólido y
 * `aria-current="page"`.
 *
 * "Deudas" se muestra solo a quien puede entrar (el médico o "Ver finanzas").
 * Client Component para leerlo del `PermisosProvider` sin consultar el perfil
 * (mismo criterio que `BotonCrearConPermiso`). Es solo comodidad: la página
 * vuelve a chequear al pedir esa pestaña, y la base también.
 */
export function FinanzasNav({ activa }: { activa: SeccionFinanzas }) {
  const { tienePermiso } = usePermisos()
  const visibles = SECCIONES.filter((s) => s.clave !== 'deudas' || tienePermiso('ver_finanzas'))

  return (
    <nav aria-label="Secciones de Finanzas">
      <ul className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
        {visibles.map((s) => {
          const actual = s.clave === activa
          return (
            <li key={s.clave}>
              <Link
                href={s.href}
                aria-current={actual ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 items-center rounded-md px-4 text-sm transition-colors md:h-8',
                  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  actual
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {s.etiqueta}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
