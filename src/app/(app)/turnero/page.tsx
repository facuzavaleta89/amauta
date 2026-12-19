import { verificarPermiso } from '@/lib/utils/verificar-permiso'
import { CalendarView } from '@/components/turnero/calendar-view'
import PageHeader from '@/components/shared/page-header'

export const metadata = {
  title: 'Mi Agenda',
}

export default async function TurnosPage() {
  // Guard: redirige a /sin-acceso si el asistente no tiene ver_turnos
  await verificarPermiso('ver_turnos')

  return (
    // Página de PANTALLA COMPLETA. `h-full` = el alto del wrapper de contenido del
    // shell (padding ya descontado); de ahí para abajo el reparto es por flex.
    // `gap-6` = el mismo 1.5rem que `space-y-6`, en su forma flex.
    //
    // ⚠ El `h-full` es un PORCENTAJE y solo funciona porque el wrapper del shell tiene
    // alto DEFINIDO. Todo el dimensionado del calendario cuelga de eso: la card, el
    // `h-full` de la columna de `CalendarView` (barra de acciones + `.calendar-container`
    // con `flex-1 min-h-0`) y el `height="100%"` de FullCalendar son alturas encadenadas,
    // y contra un contenedor de alto `auto` caen a `auto` — el calendario se dibuja con
    // alto 0 y la página se ve VACÍA. El tramo flex no cambia eso: un ítem flex de una
    // columna de alto definido también tiene alto definido.
    // Ver el comentario del <main> en `layout-shell.tsx` antes de tocar cualquier punta.
    //
    // La card va con `p-3` en el celular (8 px más de ancho para la barra de acciones a
    // 360 px) y `p-4` desde `md`, como siempre.
    <div className="h-full flex flex-col gap-6">
      <PageHeader
        title="Agenda"
        description="Gestioná tus turnos, bloqueos de horarios y reprogramaciones."
      />

      <div className="flex-1 bg-card rounded-xl border shadow-sm p-3 md:p-4 h-full relative overflow-hidden">
        <CalendarView />
      </div>
    </div>
  )
}
