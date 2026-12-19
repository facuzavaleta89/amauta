'use client'

import React, { useState, useCallback, useRef, useEffect, useSyncExternalStore } from 'react'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import dayGridPlugin from '@fullcalendar/daygrid'
import esLocale from '@fullcalendar/core/locales/es'
import type {
  CalendarApi,
  CalendarOptions,
  EventApi,
  EventSourceFuncArg,
  EventInput,
  DateSelectArg,
  DatesSetArg,
  EventClickArg,
  EventDropArg,
} from '@fullcalendar/core'
import type { DateClickArg, EventResizeDoneArg } from '@fullcalendar/interaction'
import { toast } from 'sonner'
import { Loader2, CalendarPlus, Ban, RefreshCw, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ControlSegmentado, type OpcionSegmentada } from '@/components/shared/control-segmentado'
import { cn } from '@/lib/utils'
import { formatFechaAR } from '@/lib/utils/format-date'
import type { BloqueoAgenda, TurnoConPaciente } from '@/types'

import { TurnoFormModal } from './turno-form'
import { BlockSlotModal } from './block-slot-modal'

// ── Categorías: etiqueta, ícono y clase de color, de la fuente compartida
// (`constants/turno-categorias.ts`). El formulario de turnos consume la MISMA.
import { CATEGORIA_STYLES, CATEGORIAS, categoriaStyle } from '@/constants/turno-categorias'
// ── Estados: etiqueta, ícono y si se marcan/apagan en la grilla (`constants/turno-estados.ts`).
import { estadoStyle, type EstadoStyle } from '@/constants/turno-estados'

const ALL_CATEGORIES: string[] = CATEGORIAS
const LS_FILTER_KEY = 'turnero_categoria_filter'

// ── Vistas ────────────────────────────────────────────────────
type VistaCalendario = 'timeGridDay' | 'timeGridWeek' | 'dayGridMonth'

/** Opciones del selector de vista del celular (en escritorio las ofrece la barra de FullCalendar). */
const VISTAS_MOVIL: readonly OpcionSegmentada<VistaCalendario>[] = [
  { valor: 'timeGridDay', etiqueta: 'Día' },
  { valor: 'timeGridWeek', etiqueta: 'Semana' },
  { valor: 'dayGridMonth', etiqueta: 'Mes' },
]

function esVistaCalendario(tipo: string): tipo is VistaCalendario {
  return VISTAS_MOVIL.some((o) => o.valor === tipo)
}

// ── Franjas ───────────────────────────────────────────────────
/** Renglón de la grilla de horas. Alimenta `slotDuration` y el chequeo de "un solo renglón". */
const SLOT_MINUTOS = 10
const SLOT_MS = SLOT_MINUTOS * 60 * 1000
/** Franja que proponen el toque y el botón creador: en el consultorio los turnos arrancan en :00 o :30 y casi todos duran 30. */
const MEDIA_HORA_MS = 30 * 60 * 1000
/** Último inicio posible del botón creador en el día (23:30), en minutos desde la medianoche. */
const ULTIMA_MEDIA_HORA_MIN = 23 * 60 + 30

type Slot = { start: string; end: string }

/**
 * ¿El gesto vino de una pantalla táctil?
 *
 * FullCalendar declara `jsEvent` como `MouseEvent`, pero en runtime pasa el evento
 * ORIGINAL del puntero (`pev.origEvent` en `@fullcalendar/interaction`): en un toque
 * es el `touchend` (o `touchcancel`) que cerró el gesto. La librería escucha eventos
 * `mouse*` y `touch*`, no Pointer Events, así que el `type` alcanza para distinguirlos
 * sin depender de que exista el constructor global `TouchEvent` (Safari de escritorio
 * no lo tiene). Recibe `Event` —supertipo de `MouseEvent`—, así que no hace falta castear.
 */
function esGestoTactil(ev: Event | null): boolean {
  return ev !== null && ev.type.startsWith('touch')
}

/** "HH:mm" a partir de minutos desde la medianoche. */
function minutosAHora(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/**
 * El día siguiente de un "YYYY-MM-DD". Aritmética de CALENDARIO pura: se construye en
 * UTC y se lee en UTC, así que no depende de ninguna zona horaria (mismo criterio que
 * `lib/estadisticas/periodo.ts`). ⚠ No es el antipatrón de la nota técnica 41: acá no
 * se deriva "hoy" de un instante.
 */
function diaSiguiente(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10)
}

/**
 * Franja que propone el botón "Nuevo turno" / "Nuevo bloqueo", siempre de 30 minutos.
 *
 * - Si HOY cae dentro del período que muestra el calendario: hoy, en la próxima media
 *   hora (10:12 → 10:30; 10:30 en punto → 10:30). **Borde de fin de día:** después de
 *   las 23:30 la próxima media hora sería las 24:00, o sea otro día —que puede ni estar
 *   en pantalla—; se propone 23:30–00:00, que sigue siendo hoy y el usuario edita.
 * - Si no: el primer día del período, a las 09:00 (la convención de la vista de mes).
 *
 * "Hoy" y "ahora" salen del canon de fechas (`formatFechaAR`, zona del consultorio), no
 * de la zona del navegador. Se formatea UN solo instante para que día y hora no queden
 * desfasados si el botón se toca justo a medianoche (por eso no se llama a `hoyAR()` y
 * después a otra lectura del reloj).
 *
 * El período es `currentStart`/`currentEnd` y no `activeStart`/`activeEnd`: en la vista
 * de mes el segundo incluye los días grises del mes anterior y el siguiente, y "el primer
 * día visible" sería, por ejemplo, el 30 de noviembre mirando diciembre.
 *
 * Formato: "YYYY-MM-DDTHH:mm", el mismo de la rama de mes de `handleDateSelect`.
 */
function slotDelBotonCreador(api: CalendarApi): Slot {
  const { currentStart, currentEnd } = api.view
  const primerDia = api.formatIso(currentStart, true)
  const finExclusivo = api.formatIso(currentEnd, true)

  const [hoy, hora] = formatFechaAR(new Date(), 'yyyy-MM-dd HH:mm').split(' ')

  if (hoy >= primerDia && hoy < finExclusivo) {
    const [h, m] = hora.split(':').map(Number)
    const inicio = Math.min(Math.ceil((h * 60 + m) / 30) * 30, ULTIMA_MEDIA_HORA_MIN)
    const fin = inicio + 30
    return {
      start: `${hoy}T${minutosAHora(inicio)}`,
      end: fin >= 24 * 60 ? `${diaSiguiente(hoy)}T00:00` : `${hoy}T${minutosAHora(fin)}`,
    }
  }
  return { start: `${primerDia}T09:00`, end: `${primerDia}T09:30` }
}

// ── Hook: detecta si es móvil ────────────────────────────────
// Usa useSyncExternalStore (React 19) en vez de useState + useEffect: es el patrón
// canónico para suscribirse a un store externo del navegador (aquí, un MediaQueryList).
// getServerSnapshot devuelve false y React lo usa TANTO en SSR COMO en el primer render
// de hidratación del cliente, así que no hay mismatch: la secuencia de valores es la
// misma que tenía el useState+useEffect (false → false → valor real tras montar).
function useIsMobile(breakpoint = 768) {
  const query = `(max-width: ${breakpoint - 1}px)`

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onStoreChange)
      return () => mq.removeEventListener('change', onStoreChange)
    },
    [query]
  )

  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query])
  const getServerSnapshot = () => false

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * Estado a mostrar en la grilla, o `null` si el evento no lo lleva.
 *
 * ⚠ Solo los turnos de categoría `turno_medico`: en cursos, personal, administrativo y
 * recordatorio el estado no significa nada para quien mira la agenda, y los bloqueos
 * no tienen estado. El estado se comunica con ícono y palabra, NUNCA con un color: el
 * color es de la categoría. La única variación es `apagado` (card neutra + tachado).
 */
function estadoEnCalendario(
  esBloqueo: boolean,
  categoria: string,
  estado: string | null | undefined,
): EstadoStyle | null {
  if (esBloqueo || categoria !== 'turno_medico') return null
  return estadoStyle(estado)
}

// ── Renderizado custom — vista semana/día ────────────────────
function TurnoEventContent({ event, creationMode }: { event: EventApi; creationMode: 'turno' | 'bloqueo' }) {
  const { type, raw } = event.extendedProps
  const isBloqueo = type === 'bloqueo' || (!type && creationMode === 'bloqueo')

  const fmt = (d: Date | null) =>
    d
      ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
      : ''

  const startTime = fmt(event.start)
  const endTime   = fmt(event.end)

  if (isBloqueo) {
    return (
      <div className="fc-event-custom fc-event-bloqueo">
        <div className="fc-event-accent" />
        <div className="fc-event-body">
          <span className="fc-event-time-label">
            <span className="fc-hora-inicio">{startTime}</span>
            <span className="fc-hora-fin"> – {endTime}</span>
          </span>
          <span className="fc-event-title-label">{event.title}</span>
        </div>
      </div>
    )
  }

  const categoria = raw?.categoria || 'turno_medico'
  const catStyle = categoriaStyle(categoria)
  const CatIcon = catStyle.icon

  const estado = estadoEnCalendario(false, categoria, raw?.estado)
  const EstadoIcon = estado?.icon
  // Inicio y fin en spans separados: en una columna angosta (semana en el celular) se
  // oculta el fin y el título, y queda solo la hora de inicio (container query en
  // `globals.css`, sección FULLCALENDAR).
  const horario = (
    <span className="fc-event-time-label">
      <span className="fc-hora-inicio">{startTime}</span>
      <span className="fc-hora-fin"> – {endTime}</span>
    </span>
  )

  return (
    <div
      className={cn(
        'fc-event-custom fc-event-turno',
        catStyle.claseCalendario,
        estado?.apagado && 'estado-apagado',
      )}
      title={estado ? `${event.title} · ${estado.label}` : undefined}
    >
      <div className="fc-event-accent" />
      <div className="fc-event-body">
        {/* El estado va en la MISMA línea que el horario: en un turno de 10 minutos
            esa es la única línea que se ve. Sin estado visible, el markup es el de antes. */}
        {estado?.mostrarEnCalendario && EstadoIcon ? (
          <div className="fc-event-head">
            {horario}
            <span className="fc-event-estado">
              <EstadoIcon className="fc-event-estado-icon" aria-hidden="true" />
              <span className="fc-event-estado-label">{estado.label}</span>
            </span>
          </div>
        ) : (
          horario
        )}
        <span className="fc-event-title-label">
          {categoria !== 'turno_medico' && <CatIcon className="fc-event-cat-icon" />}
          {event.title}
        </span>
      </div>
    </div>
  )
}

// ── Renderizado custom — vista mes ───────────────────────────
function DayGridEventContent({ event, creationMode }: { event: EventApi; creationMode: 'turno' | 'bloqueo' }) {
  const { type, raw } = event.extendedProps
  const isBloqueo = type === 'bloqueo' || (!type && creationMode === 'bloqueo')
  const startTime = event.start
    ? event.start.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
    : ''

  const categoria = raw?.categoria || 'turno_medico'
  const catStyle = categoriaStyle(categoria)
  const CatIcon = catStyle.icon

  const estado = estadoEnCalendario(isBloqueo, categoria, raw?.estado)
  const EstadoIcon = estado?.icon

  // El envoltorio es el CONTENEDOR de la container query de la pill (`globals.css`):
  // una container query no puede cambiar el relleno del propio contenedor, y en una
  // celda angosta (mes en el celular) hay que achicar el de la pill.
  return (
    <div className="fc-daygrid-contenedor">
      <div
        className={cn(
          `fc-daygrid-event-custom`,
          isBloqueo ? 'fc-daygrid-bloqueo' : `fc-daygrid-turno ${catStyle.claseCalendario}`,
          estado?.apagado && 'estado-apagado',
        )}
        title={estado ? `${event.title} · ${estado.label}` : undefined}
      >
        <span className="fc-daygrid-dot-custom" />
        <span className="fc-daygrid-time-custom">{startTime}</span>
        <span className="fc-daygrid-title-custom">
          {!isBloqueo && categoria !== 'turno_medico' && <CatIcon className="inline-block w-3 h-3 mr-0.5 opacity-70" />}
          {event.title}
        </span>
        {/* En la pill no entra la palabra: solo el ícono, con su nombre para lectores de pantalla. */}
        {estado?.mostrarEnCalendario && EstadoIcon && (
          <span className="fc-daygrid-estado" role="img" aria-label={estado.label}>
            <EstadoIcon aria-hidden="true" />
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * Evento seleccionado en el calendario. Espeja exactamente lo que `fetchEvents` siembra en
 * `extendedProps` (`{ type, raw }`), porque un MISMO estado alimenta los dos modales y cada
 * uno lee campos disjuntos: la discriminante `type` es lo que permite entregarle a cada modal
 * solo su variante, en vez de pasarles el mismo `any` a los dos.
 */
type SelectedEvent =
  | { type: 'turno'; raw: TurnoConPaciente }
  | { type: 'bloqueo'; raw: BloqueoAgenda }

export function CalendarView() {
  const calendarRef = useRef<FullCalendar>(null)
  const isMobile = useIsMobile()

  const [loading, setLoading] = useState(false)
  const [turnoModalOpen, setTurnoModalOpen] = useState(false)
  const [blockModalOpen, setBlockModalOpen] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<SelectedEvent | null>(null)
  const [creationMode, setCreationMode] = useState<'turno' | 'bloqueo'>('turno')
  // Vista que el CALENDARIO informa en `datesSet`. No es un estado paralelo que decida
  // nada: es el eco de FullCalendar, que es el dueño de la vista. El selector del
  // celular lo lee para marcar la opción activa y, al tocarlo, le pide el cambio al
  // calendario (`changeView`), que vuelve a informar por `datesSet`.
  const [vistaActual, setVistaActual] = useState<VistaCalendario | null>(null)
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const filterPanelRef = useRef<HTMLDivElement>(null)

  // ── Filtros de categoría (persistidos en localStorage) ──
  const [activeCategories, setActiveCategories] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set(ALL_CATEGORIES)
    try {
      const saved = localStorage.getItem(LS_FILTER_KEY)
      if (saved) return new Set(JSON.parse(saved))
    } catch {}
    return new Set(ALL_CATEGORIES)
  })

  const toggleCategory = (cat: string) => {
    setActiveCategories(prev => {
      const next = new Set(prev)
      if (next.has(cat)) {
        if (next.size === 1) return prev // siempre al menos una activa
        next.delete(cat)
      } else {
        next.add(cat)
      }
      try { localStorage.setItem(LS_FILTER_KEY, JSON.stringify([...next])) } catch {}
      return next
    })
  }

  // Cerrar panel al hacer click fuera
  useEffect(() => {
    if (!showFilterPanel) return
    const handler = (e: MouseEvent) => {
      if (filterPanelRef.current && !filterPanelRef.current.contains(e.target as Node)) {
        setShowFilterPanel(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showFilterPanel])

  // Vista POR DEFECTO según el ancho: día en el celular, semana en escritorio.
  // ⚠ Solo corre al montar y cuando `isMobile` CAMBIA (cruzar los 768 px, incluido el
  // salto false → true de la hidratación en un celular): no pisa la vista que el usuario
  // eligió con el selector o con la barra de FullCalendar mientras siga del mismo lado
  // del corte. Al montar, en la práctica no hace nada: `initialView` ya es la correcta.
  useEffect(() => {
    const targetView = isMobile ? 'timeGridDay' : 'timeGridWeek'

    // Diferimos changeView a un microtask: FullCalendar usa flushSync internamente, y
    // llamarlo síncronamente desde el efecto puede caer mientras React todavía renderiza
    // (React avisa con "flushSync was called from inside a lifecycle method"). El microtask
    // garantiza que corra después del render en curso. El flag `cancelled` evita actuar
    // sobre un calendario ya desmontado.
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      const api = calendarRef.current?.getApi()
      if (!api) return
      if (api.view.type !== targetView) {
        api.changeView(targetView)
      }
    })

    return () => { cancelled = true }
  }, [isMobile])

  const fetchEvents = useCallback(
    async (
      info: EventSourceFuncArg,
      successCallback: (events: EventInput[]) => void,
      failureCallback: (error: Error) => void
    ) => {
      setLoading(true)
      try {
        const res = await fetch(`/api/turnero?start=${info.startStr}&end=${info.endStr}`)
        const data = await res.json()

        if (!res.ok) throw new Error(data.error)

        const savedCategories = activeCategories

        const turnosMap = data.turnos
          .filter((t: TurnoConPaciente) => {
            const cat = t.categoria || 'turno_medico'
            return savedCategories.has(cat)
          })
          .map((t: TurnoConPaciente) => ({
            id: t.id,
            title: t.paciente
              ? t.paciente.nombre_completo
              : t.motivo || t.paciente_nombre_libre || 'Turno Libre',
            start: t.fecha_inicio,
            end: t.fecha_fin,
            allDay: false,
            extendedProps: { type: 'turno', raw: t },
          }))

        const bloqueosMap = data.bloqueos.map((b: BloqueoAgenda) => ({
          id: `block-${b.id}`,
          title: b.motivo || 'Bloqueado',
          start: b.fecha_inicio,
          end: b.fecha_fin,
          extendedProps: { type: 'bloqueo', raw: b },
        }))

        successCallback([...turnosMap, ...bloqueosMap])
      } catch (error) {
        // Un solo Error para las dos salidas: el toast y el failureCallback de
        // FullCalendar, cuya firma exige Error (no unknown).
        const err = error instanceof Error ? error : new Error('Error inesperado')
        toast.error('Error al cargar agenda', { description: err.message })
        failureCallback(err)
      } finally {
        setLoading(false)
      }
    },
    [activeCategories],
  )

  // Refetch cuando cambian los filtros
  useEffect(() => {
    calendarRef.current?.getApi().refetchEvents()
  }, [activeCategories])

  /** Abre el modal del modo vigente (turno o bloqueo) en modo NUEVO, con esa franja. */
  const abrirModalNuevo = (slot: Slot) => {
    setSelectedEvent(null)
    setSelectedSlot(slot)
    if (creationMode === 'bloqueo') {
      setBlockModalOpen(true)
    } else {
      setTurnoModalOpen(true)
    }
  }

  const handleDateSelect = (selectInfo: DateSelectArg) => {
    // ── Un gesto, un modal ──
    // En táctil, un toque LARGO sin arrastrar dispara las dos cosas: `select` (de un
    // solo renglón, o un solo día en el mes) y después `dateClick`. Orden verificado en
    // `@fullcalendar/interaction` 6.1.20: en el `touchend`, DateSelecting emite `select`
    // SÍNCRONO dentro de su `pointerup`, mientras que DateClicking emite `dateClick` en
    // su `dragend`, que `FeaturefulElementDragging.tryStopDrag` difiere con
    // `setTimeout(…, 0)` (`ElementMirror.stop`). O sea: `select` primero, `dateClick` un
    // tick después. Esa selección mínima se descarta acá y la resuelve `dateClick`, que
    // además la lleva a la media hora. La selección táctil de VARIOS renglones (apretar y
    // arrastrar) no produce `dateClick` —el toque terminó en otra celda— y sigue acá.
    // Con mouse nada de esto aplica: `dateClick` no hace nada y manda `select`, como antes.
    if (esGestoTactil(selectInfo.jsEvent)) {
      const unaUnidad = selectInfo.allDay
        ? selectInfo.endStr === diaSiguiente(selectInfo.startStr)
        : selectInfo.end.getTime() - selectInfo.start.getTime() <= SLOT_MS
      if (unaUnidad) {
        selectInfo.view.calendar.unselect()
        return
      }
    }

    if (selectInfo.allDay) {
      // Vista mes: la selección es de día completo (sin hora). Proponemos el día
      // clickeado a las 09:00–09:30, editable (09:00 igual que la HC).
      const dia = selectInfo.startStr.slice(0, 10) // "YYYY-MM-DD"
      abrirModalNuevo({ start: `${dia}T09:00`, end: `${dia}T09:30` })
    } else {
      // Vistas semana/día: respetar exactamente la franja marcada.
      abrirModalNuevo({ start: selectInfo.startStr, end: selectInfo.endStr })
    }
    selectInfo.view.calendar.unselect()
  }

  // ── Un toque crea (solo táctil) ──
  // En táctil, `select` exige mantener apretado (`selectLongPressDelay`, que cae a
  // `longPressDelay`: 1000 ms) y un toque corto no selecciona nada. `dateClick`, en
  // cambio, sale con cualquier toque que no haya sido un scroll (DateClicking descarta
  // los gestos con `wasTouchScroll`). Con mouse se ignora: ahí ya manda `select`.
  const handleDateClick = (arg: DateClickArg) => {
    if (!esGestoTactil(arg.jsEvent)) return

    // Mes: el toque no crea, lleva a ese día. Crear sobre una celda de 40 px sin hora
    // propondría siempre las 09:00; en la vista de día se elige la hora con un toque.
    if (arg.view.type === 'dayGridMonth') {
      arg.view.calendar.changeView('timeGridDay', arg.dateStr)
      return
    }

    // Vistas de horas: la MEDIA HORA que contiene el punto tocado (10:10 o 10:20 →
    // 10:00–10:30). La zona de toque son tres renglones de 10 minutos. El redondeo es
    // en la zona del calendario —la misma en la que dibuja la grilla—, y la franja se
    // serializa con `formatIso`, igual que el `startStr` de `select`.
    const inicio = new Date(arg.date)
    inicio.setMinutes(inicio.getMinutes() < 30 ? 0 : 30, 0, 0)
    const fin = new Date(inicio.getTime() + MEDIA_HORA_MS)
    const { calendar } = arg.view
    abrirModalNuevo({ start: calendar.formatIso(inicio), end: calendar.formatIso(fin) })
  }

  // ── Botón creador ──
  const handleNuevo = () => {
    const api = calendarRef.current?.getApi()
    if (!api) return
    abrirModalNuevo(slotDelBotonCreador(api))
  }

  // Eco de la vista para el selector del celular (ver `vistaActual`).
  const handleDatesSet = (arg: DatesSetArg) => {
    const tipo = arg.view.type
    setVistaActual(esVistaCalendario(tipo) ? tipo : null)
  }

  const cambiarVista = (vista: VistaCalendario) => {
    calendarRef.current?.getApi().changeView(vista)
  }

  const handleEventClick = (clickInfo: EventClickArg) => {
    // Único punto donde el dato vuelve a entrar sin tipo: `extendedProps` es
    // `Record<string, any>` por diseño de FullCalendar. La aserción no inventa nada —
    // describe el objeto que nosotros mismos sembramos en `fetchEvents` (`{ type, raw }`).
    // La aserción va sobre el objeto ENTERO y no sobre `type`/`raw` por separado:
    // destructurar primero rompe la correlación entre la discriminante y el payload.
    const evento = clickInfo.event.extendedProps as SelectedEvent
    setSelectedEvent(evento)
    setSelectedSlot(null)
    if (evento.type === 'turno') setTurnoModalOpen(true)
    else if (evento.type === 'bloqueo') setBlockModalOpen(true)
  }

  // Extrae el UUID real del ID de un bloqueo (que tiene el prefijo "block-")
  const bloqueoId = (fcId: string) => fcId.replace(/^block-/, '')

  const handleEventDrop = async (dropInfo: EventDropArg) => {
    const event = dropInfo.event
    const isBloqueo = event.extendedProps.type === 'bloqueo'

    try {
      if (isBloqueo) {
        // Mover bloqueo → PATCH /api/turnero/bloqueos/{id}
        const res = await fetch(`/api/turnero/bloqueos/${bloqueoId(event.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fecha_inicio: event.startStr,
            fecha_fin: event.endStr,
          }),
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error)
        }
        toast.success('Bloqueo reprogramado')
        calendarRef.current?.getApi().refetchEvents()
      } else {
        // Mover turno (cualquier categoría) → PATCH /api/turnero/{id}
        const wasAllDay = dropInfo.oldEvent.allDay
        const isNowTimed = !event.allDay
        const newEstado = (wasAllDay && isNowTimed) ? 'confirmado' : undefined

        const res = await fetch(`/api/turnero/${event.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fecha_inicio: event.startStr,
            fecha_fin: event.endStr,
            ...(newEstado ? { estado: newEstado } : {}),
          }),
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error)
        }
        toast.success(newEstado ? 'Turno confirmado y reprogramado' : 'Turno reprogramado')
        calendarRef.current?.getApi().refetchEvents()
      }
    } catch (error) {
      const description = error instanceof Error ? error.message : 'Error inesperado'
      toast.error('Error al reprogramar', { description })
      dropInfo.revert()
    }
  }

  const handleEventResize = async (resizeInfo: EventResizeDoneArg) => {
    const event = resizeInfo.event
    const isBloqueo = event.extendedProps.type === 'bloqueo'

    try {
      if (isBloqueo) {
        // Redimensionar bloqueo → PATCH /api/turnero/bloqueos/{id}
        const res = await fetch(`/api/turnero/bloqueos/${bloqueoId(event.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fecha_inicio: event.startStr,
            fecha_fin: event.endStr,
          }),
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error)
        }
        toast.success('Duración del bloqueo actualizada')
      } else {
        // Redimensionar turno (cualquier categoría) → PATCH /api/turnero/{id}
        const res = await fetch(`/api/turnero/${event.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fecha_inicio: event.startStr, fecha_fin: event.endStr }),
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error)
        }
        toast.success('Duración actualizada')
      }
    } catch (error) {
      const description = error instanceof Error ? error.message : 'Error inesperado'
      toast.error('Error al actualizar duración', { description })
      resizeInfo.revert()
    }
  }

  const refreshAction = () => {
    calendarRef.current?.getApi().refetchEvents()
  }

  // ── Barra de FullCalendar ────────────────────────────────────
  // En escritorio, exactamente la de siempre. En el celular las vistas las ofrece el
  // selector propio de la barra de acciones (no entran junto a ‹ › Hoy y el título).
  const headerToolbar = isMobile
    ? {
        left: 'prev,next',
        center: 'title',
        right: 'today',
      }
    : {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,timeGridWeek,timeGridDay',
      }

  // ── Opciones por vista ───────────────────────────────────────
  // En el celular (≈40 px por columna en semana y mes) los títulos se acortan para que
  // entren en un renglón junto a ‹ › y Hoy a 360 px, la semana lleva el encabezado en
  // dos líneas y el mes muestra un solo renglón de eventos por día.
  const views: CalendarOptions['views'] = isMobile
    ? {
        timeGridDay: {
          // "vie, 18 dic"
          titleFormat: { weekday: 'short', day: 'numeric', month: 'short' },
        },
        timeGridWeek: {
          // "14 – 20 dic" / "28 dic – 3 ene"
          titleFormat: { day: 'numeric', month: 'short' },
          dayHeaderContent: (arg) => {
            const { calendar } = arg.view
            return (
              <span className="fc-encabezado-dos-lineas">
                <span>{calendar.formatDate(arg.date, { weekday: 'short' })}</span>
                <span className="fc-encabezado-numero">{calendar.formatDate(arg.date, { day: 'numeric' })}</span>
              </span>
            )
          },
        },
        dayGridMonth: {
          // ⚠ `dayMaxEventRows` y NO `dayMaxEvents`: acá el "+N" SÍ ocupa el renglón.
          // Con 1, cada día muestra UNA línea: la pill del único turno, o "+N" si hay
          // dos o más (el toque abre la lista del día). Es lo que entra sin scroll en
          // una pantalla de 640 px de alto — la cuenta está en RESPUESTA.md.
          // `dayMaxEvents` tiene prioridad en FullCalendar: no hay que pasarlo acá.
          dayMaxEventRows: 1,
          moreLinkContent: (arg) => arg.shortText, // "+3"
        },
      }
    : {
        // Con `true` el límite dependía del alto de la ventana: en una notebook se veían
        // 1 o 2 turnos por día, porque además el "+N más" consumía un renglón. Con un
        // número fijo se muestran hasta 4 y el enlace no cuenta.
        dayGridMonth: { dayMaxEvents: 4 },
      }

  const allCatsActive = ALL_CATEGORIES.every(c => activeCategories.has(c))

  // Alto de los controles de la barra: 40 px en el celular (zona de toque), 32 en escritorio como siempre.
  const altoControl = 'h-10 md:h-8'

  return (
    // Columna de alto DEFINIDO (`h-full` de la card, que ya lo tiene: ver el comentario de
    // `turnero/page.tsx`). La barra toma su alto natural —uno o dos renglones— y el
    // calendario, `flex-1 min-h-0`, el resto. Antes era `h-[calc(100%-3rem)]`, que daba
    // por hecho una barra de un renglón: con dos, el calendario se pasaba del alto de la
    // card (`overflow-hidden`) y se cortaba abajo.
    <div className="h-full flex flex-col">
      {/* ── Toolbar de acciones ───────────────────────────────
          Celular (360 px): renglón 1 = creador + selector de vista; renglón 2 = modos +
          categorías + actualizar (el `w-full` del grupo fuerza el salto).
          Escritorio: un renglón; el grupo se estira y "Actualizar" queda a la derecha. */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={handleNuevo}
          className={cn(
            "gap-1.5 text-xs font-semibold transition-all border-transparent",
            altoControl,
            creationMode === 'turno'
              ? "bg-success text-success-foreground hover:bg-success/90"
              : "bg-destructive text-destructive-foreground hover:bg-destructive/90 hover:text-destructive-foreground"
          )}
        >
          {creationMode === 'turno' ? (
            <CalendarPlus className="w-3.5 h-3.5" />
          ) : (
            <Ban className="w-3.5 h-3.5" />
          )}
          {creationMode === 'turno' ? 'Nuevo turno' : 'Nuevo bloqueo'}
        </Button>

        <ControlSegmentado
          etiqueta="Vista del calendario"
          opciones={VISTAS_MOVIL}
          valor={vistaActual}
          onCambiar={cambiarVista}
          tamano="tactil"
          className="ml-auto md:hidden"
        />

        {/* Separa la acción del selector de modo en escritorio (en el celular van en renglones distintos). */}
        <span aria-hidden="true" className="hidden md:block h-5 w-px bg-border" />

        <div className="flex w-full items-center gap-2 md:w-auto md:flex-1 md:flex-wrap">
          <Button
            size="sm"
            variant={creationMode === 'turno' ? 'default' : 'outline'}
            aria-pressed={creationMode === 'turno'}
            onClick={() => {
              setCreationMode('turno')
              toast.info('Modo Turno activo. Tocá o hacé clic en la agenda para agendar un turno, o usá "Nuevo turno".')
            }}
            className={cn(
              "gap-1.5 text-xs font-semibold transition-all",
              altoControl,
              creationMode === 'turno' && "bg-success text-success-foreground hover:bg-success/90 border-transparent"
            )}
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Turno
          </Button>
          <Button
            size="sm"
            variant={creationMode === 'bloqueo' ? 'default' : 'outline'}
            aria-pressed={creationMode === 'bloqueo'}
            onClick={() => {
              setCreationMode('bloqueo')
              toast.info('Modo Bloquear horario activo. Tocá o hacé clic en la agenda para bloquear un horario, o usá "Nuevo bloqueo".')
            }}
            className={cn(
              "gap-1.5 text-xs font-semibold transition-all",
              altoControl,
              creationMode === 'bloqueo'
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90 border-transparent hover:text-destructive-foreground"
                : "text-destructive-strong border-destructive/30 hover:bg-destructive/5 hover:text-destructive-strong"
            )}
          >
            <Ban className="w-3.5 h-3.5" />
            Bloquear<span className="hidden md:inline"> horario</span>
          </Button>

          {/* ── Filtro de categorías ──────────────────── */}
          <div className="relative" ref={filterPanelRef}>
            {/* En el celular, solo el ícono: el nombre va en `aria-label` y el contador de
                filtros activos pasa a ser una insignia en la esquina, para no ensanchar el botón. */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowFilterPanel(p => !p)}
              aria-label={allCatsActive ? 'Categorías' : `Categorías, ${activeCategories.size} activas`}
              className={cn(
                "relative gap-1.5 text-xs font-semibold transition-all min-w-10 md:min-w-0",
                altoControl,
                !allCatsActive && "border-primary text-primary"
              )}
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Categorías</span>
              {!allCatsActive && (
                <span className="absolute -top-1.5 -right-1.5 md:static md:ml-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold w-4 h-4 flex items-center justify-center">
                  {activeCategories.size}
                </span>
              )}
            </Button>
            {showFilterPanel && (
              // En el celular se alinea a la DERECHA del botón: alineado a la izquierda se
              // saldría de la card, que recorta (`overflow-hidden`).
              <div className="absolute top-11 right-0 md:top-10 md:right-auto md:left-0 z-50 bg-popover border rounded-lg shadow-lg p-3 min-w-[200px]">
                <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Filtrar por tipo</p>
                <div className="space-y-1">
                  {Object.entries(CATEGORIA_STYLES).map(([cat, style]) => {
                    const Icon = style.icon
                    const isActive = activeCategories.has(cat)
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors",
                          isActive
                            ? "bg-primary/10 text-primary font-medium"
                            : "text-muted-foreground hover:bg-muted"
                        )}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{style.label}</span>
                        {isActive && (
                          <span className="ml-auto text-primary text-xs">✓</span>
                        )}
                      </button>
                    )
                  })}
                </div>
                {!allCatsActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategories(new Set(ALL_CATEGORIES))
                      try { localStorage.setItem(LS_FILTER_KEY, JSON.stringify(ALL_CATEGORIES)) } catch {}
                    }}
                    className="mt-2 w-full text-xs text-center text-primary hover:underline"
                  >
                    Ver todas
                  </button>
                )}
              </div>
            )}
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={refreshAction}
            disabled={loading}
            aria-label={loading ? 'Cargando' : 'Actualizar'}
            className={cn("ml-auto gap-1.5 text-xs text-muted-foreground min-w-10 sm:min-w-0", altoControl)}
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{loading ? 'Cargando...' : 'Actualizar'}</span>
          </Button>
        </div>
      </div>

      {/* `flex-1 min-h-0`: el alto que deja la barra, sea uno o dos renglones. El `height="100%"`
          de FullCalendar resuelve contra este alto porque es un ítem flex de una columna de alto
          definido. `md:pb-1` conserva en escritorio el alto exacto que daba el viejo
          `h-[calc(100%-3rem)]` (barra de 2rem + `mb-3` = 2.75rem; quedaban 0.25rem libres abajo). */}
      <div className={cn("calendar-container min-h-0 flex-1 w-full md:pb-1", creationMode === 'bloqueo' ? 'mode-bloqueo' : 'mode-turno')}>
        <FullCalendar
          ref={calendarRef}
          plugins={[timeGridPlugin, interactionPlugin, dayGridPlugin]}
          initialView={isMobile ? 'timeGridDay' : 'timeGridWeek'}
          headerToolbar={headerToolbar}
          locales={[esLocale]}
          locale="es"
          views={views}
          buttonText={{
            today: 'Hoy',
            month: 'Mes',
            week: 'Semana',
            day: 'Día',
            prev: '‹',
            next: '›',
          }}
          // ── Grupo A: Vista 24h, 7 días, slots de 10 min ──
          slotMinTime="00:00:00"
          slotMaxTime="24:00:00"
          scrollTime="07:00:00"
          scrollTimeReset={false}
          slotDuration={{ minutes: SLOT_MINUTOS }}
          slotLabelInterval="01:00:00"
          slotLabelContent={(arg) => {
            const hh = String(arg.date.getHours()).padStart(2, '0')
            // Semana en el celular: solo la hora ("07"), para dejarle ancho a las siete
            // columnas. En el resto de las vistas, como siempre.
            if (isMobile && arg.view.type === 'timeGridWeek') return hh
            return `${hh}:00 hs`
          }}
          allDaySlot={false}
          // Dos eventos que se pisan se reparten el ancho en columnas limpias, cada
          // uno completo. Con el default (`true`) FullCalendar le DUPLICA el ancho a
          // cada columna, así que el segundo evento arranca a mitad de franja y queda
          // encimado sobre el primero: es el "bloqueo dibujado a media franja".
          // ⚠ El solapamiento es un estado LEGÍTIMO —el servidor lo permite cuando el
          // turno de abajo está en un estado que libera la franja— así que hay que
          // dibujarlo bien, no impedirlo. NO confundir con `eventOverlap`, que es de
          // interacción (limita el arrastre) y no de dibujo.
          slotEventOverlap={false}
          selectable={true}
          editable={!isMobile}
          selectMirror={true}
          events={fetchEvents}
          select={handleDateSelect}
          dateClick={handleDateClick}
          datesSet={handleDatesSet}
          eventClick={handleEventClick}
          eventDrop={handleEventDrop}
          eventResize={handleEventResize}
          eventDisplay="block"
          displayEventEnd={true}
          eventTimeFormat={{
            hour: 'numeric',
            minute: '2-digit',
            meridiem: false,
            hour12: false,
          }}
          height="100%"
          eventContent={(arg) => {
            if (arg.view.type === 'dayGridMonth') {
              return <DayGridEventContent event={arg.event} creationMode={creationMode} />
            }
            return <TurnoEventContent event={arg.event} creationMode={creationMode} />
          }}
        />
      </div>

      <TurnoFormModal
        open={turnoModalOpen}
        onOpenChange={setTurnoModalOpen}
        initialDates={selectedSlot}
        initialData={selectedEvent?.type === 'turno' ? selectedEvent.raw : undefined}
        onSaved={refreshAction}
        onSwitchToBlock={() => {
          setTurnoModalOpen(false)
          setBlockModalOpen(true)
        }}
        // Desde un turno apagado (cancelado/ausente/reprogramado): el modal pasa de
        // "editar ese turno" a "nuevo turno" con sus fechas, SIN cerrarse. Las dos
        // actualizaciones se aplican en el mismo render, así que el efecto de apertura del
        // formulario ve `initialData` undefined + `initialDates` y resetea a modo nuevo.
        onAgendarOtro={(slot) => {
          setSelectedEvent(null)
          setSelectedSlot(slot)
        }}
      />

      <BlockSlotModal
        open={blockModalOpen}
        onOpenChange={setBlockModalOpen}
        initialDates={selectedSlot}
        initialData={selectedEvent?.type === 'bloqueo' ? selectedEvent.raw : undefined}
        onSaved={refreshAction}
      />
    </div>
  )
}
