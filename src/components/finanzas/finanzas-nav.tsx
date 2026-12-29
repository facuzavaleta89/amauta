import Link from 'next/link'
import { cn } from '@/lib/utils'

type SeccionFinanzas = 'caja' | 'servicios'

const SECCIONES: { clave: SeccionFinanzas; etiqueta: string; href: string }[] = [
  { clave: 'caja', etiqueta: 'Caja', href: '/finanzas' },
  { clave: 'servicios', etiqueta: 'Servicios', href: '/finanzas/servicios' },
]

/**
 * Navegación de la sección Finanzas (Caja / Servicios), compartida por las dos
 * páginas. Son ENLACES, no un control de estado: cada uno lleva a su ruta.
 * Tiene el aspecto del control segmentado (DESIGN.md), con la sección actual en
 * primario sólido y `aria-current="page"`.
 */
export function FinanzasNav({ activa }: { activa: SeccionFinanzas }) {
  return (
    <nav aria-label="Secciones de Finanzas">
      <ul className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5">
        {SECCIONES.map((s) => {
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
