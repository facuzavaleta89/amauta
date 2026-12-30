'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useForm, useFormState } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, CalendarPlus, Trash2, FileText, UserPlus, Wallet, CheckCircle2 } from 'lucide-react'
import { CATEGORIA_STYLES, CATEGORIAS } from '@/constants/turno-categorias'
import { ESTADO_STYLES, ESTADOS } from '@/constants/turno-estados'
import { toast } from 'sonner'
import { TurnoFormData, turnoSchema } from '@/lib/validations/turno.schema'
import { estadoOcupaFranja } from '@/lib/agenda/estados'
import { formatFechaAR, formatParaInputAR, hoyAR, parseFechaHoraAR } from '@/lib/utils/format-date'
import { cn } from '@/lib/utils'
import { usePermisos } from '@/contexts/permisos-context'
import type { PacienteBusqueda, TurnoConPaciente, TurnoEstado } from '@/types'
import { AltaRapidaPaciente } from './alta-rapida-paciente'
import { CobroForm } from '@/components/finanzas/cobro-form'
import { PagoForm } from '@/components/finanzas/pago-form'
import { estadoCobroTurno } from '@/app/(app)/finanzas/actions'
import { formatMoneda } from '@/lib/finanzas/moneda'
import type { EstadoCobroTurno } from '@/types'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

// ── Estados del turno ─────────────────────────────────────────
// Etiquetas y orden salen de la fuente compartida `constants/turno-estados.ts`
// (la misma que usan el calendario y el dashboard).
// ⚠ Los estados NO llevan color en el selector, y es una DECISIÓN: se distinguen
// por su etiqueta. Si alguna vez se decide colorearlos, hay que resolver antes que
// `presente` y `reprogramado` quedaban visualmente pegados (los dos terminaban en
// el salvia de marca).
// ⚠ ESTADO ≠ CATEGORÍA: el estado es el ciclo de vida del turno (pendiente →
// confirmado → presente/ausente); la categoría es el tipo de evento y es la única
// que tiene su propio sistema de color (ver CATEGORIA_STYLES).

// ── Acciones rápidas de estado ────────────────────────────────
// Botones de un clic que mandan un PATCH con SOLO `{ estado }`. Dependen del estado
// GUARDADO del turno (`initialData.estado`), no del selector: describen qué se puede
// hacer con el turno tal como está en la base.

interface AccionEstado {
  estado: TurnoEstado
  label: string
  /** Toast de éxito, propio de cada acción. */
  exito: string
  /** "Cancelar turno": estilo outline destructivo suave. */
  destructiva?: boolean
}

/**
 * Qué acciones ofrece un turno según su estado guardado.
 *
 * - Si OCUPA la franja (criterio único de `lib/agenda/estados.ts`): confirmar, marcar
 *   llegada o ausencia, y cancelar. "Llegó" y "No vino" solo tienen sentido el día del
 *   turno o después (`esHoyOAnterior`).
 * - Si NO la ocupa (cancelado, ausente, reprogramado): solo reactivar. El servidor
 *   rechaza con 409 si la franja ya la tomó otro turno o un bloqueo.
 */
function accionesDeEstado(estadoGuardado: TurnoEstado, esHoyOAnterior: boolean): AccionEstado[] {
  if (!estadoOcupaFranja(estadoGuardado)) {
    return [{ estado: 'pendiente', label: 'Reactivar turno', exito: 'Turno reactivado' }]
  }
  const acciones: AccionEstado[] = []
  // Ni sobre `confirmado` (ya lo está) ni sobre `presente`: bajar de presente a confirmado
  // no tiene sentido. Para un presente, las correcciones son "No vino" y "Cancelar turno".
  if (estadoGuardado !== 'confirmado' && estadoGuardado !== 'presente') {
    acciones.push({ estado: 'confirmado', label: 'Confirmar', exito: 'Turno confirmado' })
  }
  if (esHoyOAnterior) {
    if (estadoGuardado !== 'presente') {
      acciones.push({ estado: 'presente', label: 'Llegó', exito: 'Paciente marcado como presente' })
    }
    acciones.push({ estado: 'ausente', label: 'No vino', exito: 'Turno marcado como ausente' })
  }
  acciones.push({ estado: 'cancelado', label: 'Cancelar turno', exito: 'Turno cancelado', destructiva: true })
  return acciones
}

/** Mismo outline destructivo suave que el botón "Bloquear horario" de `calendar-view.tsx`. */
const OUTLINE_DESTRUCTIVO =
  'text-destructive-strong border-destructive/30 hover:bg-destructive/5 hover:text-destructive-strong'

interface TurnoFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialDates: { start: string, end: string } | null
  initialData?: TurnoConPaciente // RAW event data
  onSaved: () => void
  onSwitchToBlock: () => void
  /**
   * "Agendar otro turno en este horario", desde un turno que ya NO ocupa la franja. El
   * padre pasa el modal de "editar ese turno" a "nuevo turno" con estas fechas, SIN
   * cerrarlo. Hace falta porque el turno apagado sigue dibujado en ese lugar y el clic
   * sobre el horario abre ese turno en vez de crear uno. Sin la prop, el botón no se ve.
   */
  onAgendarOtro?: (slot: { start: string; end: string }) => void
}

export function TurnoFormModal({ open, onOpenChange, initialDates, initialData, onSaved, onSwitchToBlock, onAgendarOtro }: TurnoFormModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  // Acción rápida en curso (el estado destino), para el spinner de SU botón.
  const [accionEnCurso, setAccionEnCurso] = useState<TurnoEstado | null>(null)
  // Mientras corre un guardado, un borrado o una acción rápida, se deshabilitan la fila
  // de acciones y TODOS los botones del pie.
  const ocupado = isLoading || accionEnCurso !== null

  // Solo UX: sin el permiso, el atajo a la historia clínica se muestra apagado en vez
  // de rebotar contra /sin-acceso. La protección real es server-side y no cambia.
  const { tienePermiso } = usePermisos()
  const puedeVerHistoria = tienePermiso('ver_historia_clinica')
  // Alta rápida de paciente desde el buscador. ⚠ También es SOLO UX: la autorización real
  // la hacen `POST /api/pacientes` (403) y la RLS `pacientes_insert`, que exigen el mismo
  // permiso. Acá solo se decide si el botón se ve habilitado o apagado.
  // ⚠ No existe un permiso `crear_pacientes`: el alta usa `editar_pacientes`.
  const puedeCrearPaciente = tienePermiso('editar_pacientes')
  // Acciones rápidas de estado. ⚠ SOLO UX, igual que los dos de arriba: el PATCH y la RLS
  // `turnos_update` ya exigen `gestionar_turnos`. Sin el permiso la fila se ve apagada.
  const puedeGestionarTurnos = tienePermiso('gestionar_turnos')
  // Cobrar el turno. ⚠ A diferencia de los de arriba, sin los permisos el bloque NO se
  // dibuja (quien no cobra no tiene por qué verlo). Son los dos que piden
  // `registrar_cargo` y `registrar_pago` en la base, que es la que decide. No depende de
  // `gestionar_turnos` ni del estado del turno.
  const puedeCobrar = tienePermiso('registrar_cobros') && tienePermiso('ver_pacientes')

  // Vista activa del modal. ⚠ Es un INTERCAMBIO DE VISTA dentro del mismo DialogContent, no
  // un Dialog anidado: dos <Dialog> de Radix traerían dos overlays, dos trampas de foco y
  // dos handlers de Escape, y habría sido el primer anidamiento del proyecto. Como
  // `TurnoFormModal` no se desmonta y `shouldUnregister` es false por defecto en RHF, el
  // formulario del turno conserva fecha, hora, motivo y notas mientras se da de alta.
  const [modoAlta, setModoAlta] = useState(false)
  const [nombreParaAlta, setNombreParaAlta] = useState('')
  // Tercera vista del modal: registrar la atención del turno ('cargo') o pagar lo que
  // quedó debiendo ('pago'). Mismo mecanismo que el alta: el formulario del turno se
  // desmonta y conserva lo tipeado en su `useForm`.
  const [vistaCobro, setVistaCobro] = useState<'cargo' | 'pago' | null>(null)
  const modoCobro = vistaCobro !== null
  // Hay un cobro enviándose: el modal no se cierra a mitad.
  const [cobroOcupado, setCobroOcupado] = useState(false)
  // Estado del cobro del turno (`estado_cobro_turno`). Se guarda con el id del turno al
  // que corresponde, así una respuesta vieja nunca se lee como la de otro turno.
  // `estado: null` = no hay nada que mostrar; `ok: false` = no se pudo consultar.
  const [estadoCobro, setEstadoCobro] = useState<
    | { turnoId: string; ok: true; estado: EstadoCobroTurno | null }
    | { turnoId: string; ok: false }
    | null
  >(null)
  // Sube para volver a consultar (después de registrar, o al reintentar).
  const [consultaCobro, setConsultaCobro] = useState(0)

  const form = useForm<TurnoFormData>({
    resolver: zodResolver(turnoSchema),
    defaultValues: {
      paciente_id: undefined,
      paciente_nombre_libre: '',
      fecha_inicio: initialDates ? formatParaInputAR(initialDates.start) : '',
      fecha_fin: initialDates ? formatParaInputAR(initialDates.end) : '',
      motivo: '',
      notas: '',
      estado: 'pendiente',
      categoria: 'turno_medico',
      origen: 'manual',
      consulta_id: undefined
    }
  })

  const [searchTerm, setSearchTerm] = useState('')
  const [pacientes, setPacientes] = useState<PacienteBusqueda[]>([])
  const [searching, setSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Watch categoria to drive conditional fields
  const categoriaActual = form.watch('categoria')
  const esTurnoMedico = categoriaActual === 'turno_medico'

  // Nombre a MOSTRAR en el campo Paciente cuando `paciente_nombre_libre` está vacío. Los
  // turnos `desde_hc` (y algunos manuales viejos) guardan `paciente_id` SIN ese campo: su
  // nombre solo llega por el join `paciente` de GET /api/turnero. Es solo presentación:
  // NO se escribe en el formulario, así que el PATCH no le agrega el nombre a la fila
  // (nota técnica 22) y abrir el turno no lo deja dirty. Vale mientras el `paciente_id`
  // siga siendo el guardado; tipear lo pone en null y el fallback desaparece.
  const pacienteIdActual = form.watch('paciente_id')
  const nombrePacienteGuardado =
    initialData?.paciente_id && pacienteIdActual === initialData.paciente_id
      ? initialData.paciente?.nombre_completo ?? ''
      : ''

  // ¿Hay cambios sin guardar? Con `useFormState` (hook con su propia suscripción) y no
  // leyendo `form.formState` en el render, que el React Compiler podría memoizar.
  // ⚠ Abrir un turno NO lo deja dirty: el efecto de apertura hace `form.reset(valores)`,
  // que redefine los defaults y baja el flag, y los `setValue` sin `shouldDirty` no lo
  // recalculan. Por eso los `setValue` que SÍ son un cambio del usuario (elegir paciente
  // del dropdown, volver del alta rápida) llevan `shouldDirty: true`.
  const { isDirty } = useFormState({ control: form.control })

  // Lo GUARDADO, no lo que muestra el formulario: las acciones rápidas y el diálogo de
  // borrado describen el turno tal como está en la base.
  const estadoGuardado: TurnoEstado = initialData?.estado ?? 'pendiente'
  const ocupaGuardado = estadoOcupaFranja(estadoGuardado)
  const esTurnoMedicoGuardado = (initialData?.categoria ?? 'turno_medico') === 'turno_medico'
  // "Llegó" / "No vino": solo si el DÍA del turno, en zona AR, es hoy o anterior. Strings
  // "YYYY-MM-DD": la comparación lexicográfica es cronológica.
  const turnoEsHoyOAnterior = initialData
    ? formatFechaAR(initialData.fecha_inicio, 'yyyy-MM-dd') <= hoyAR()
    : false
  const accionesRapidas = initialData && esTurnoMedicoGuardado
    ? accionesDeEstado(estadoGuardado, turnoEsHoyOAnterior)
    : []
  const accionesDeshabilitadas = ocupado || !puedeGestionarTurnos || isDirty

  // ── Cobro del turno ──────────────────────────────────────────
  // Se cobra al paciente GUARDADO del turno (`initialData`), no al que esté elegido en
  // el formulario: con cambios sin guardar el botón va apagado.
  const turnoGuardadoId = initialData?.id ?? null
  const pacienteGuardadoId = initialData?.paciente_id ?? null
  const muestraCobro =
    turnoGuardadoId !== null && esTurnoMedicoGuardado && !!pacienteGuardadoId && puedeCobrar
  // `null` = consultando.
  const cobro = estadoCobro && estadoCobro.turnoId === turnoGuardadoId ? estadoCobro : null
  // La base no devuelve nada que mostrar: el bloque no se dibuja.
  const cobroSinNada = cobro !== null && cobro.ok && cobro.estado === null

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Al abrir un turno cobrable, ¿en qué estado está su cobro? Un error se muestra como
  // tal (con "Reintentar"): suponer "sin cobrar" ofrecería registrar una atención que
  // quizá ya existe (la base lo rechazaría igual).
  useEffect(() => {
    if (!open || !muestraCobro || turnoGuardadoId === null) return
    let cancelado = false
    estadoCobroTurno(turnoGuardadoId)
      .then((r) => {
        if (!cancelado) setEstadoCobro({ turnoId: turnoGuardadoId, ...r })
      })
      .catch(() => {
        if (!cancelado) setEstadoCobro({ turnoId: turnoGuardadoId, ok: false })
      })
    return () => {
      cancelado = true
    }
  }, [open, muestraCobro, turnoGuardadoId, consultaCobro])

  /** Vuelve de la vista de cobro y consulta de nuevo el estado. */
  function volverDeCobro(registrado: boolean) {
    setVistaCobro(null)
    if (registrado) {
      setEstadoCobro(null)
      setConsultaCobro((n) => n + 1)
    }
  }

  useEffect(() => {
    // `cancelled` cubre lo que `clearTimeout` NO puede: ese solo cancela el timeout
    // pendiente, pero si el usuario sigue tecleando mientras un fetch YA salió, esa
    // respuesta (o su error) llegaría igual y pisaría el resultado de una búsqueda más
    // nueva — o dispararía un toast por un tecleo que el usuario ya abandonó. Mismo
    // patrón que el efecto de `changeView` en `calendar-view.tsx`.
    let cancelled = false

    const delayDebounceFn = setTimeout(async () => {
      if (searchTerm.trim().length >= 3) {
        setSearching(true)
        try {
          const res = await fetch(`/api/pacientes?q=${encodeURIComponent(searchTerm)}`)
          if (!res.ok) {
            const errorData = await res.json()
            throw new Error(errorData.error || 'No se pudo buscar pacientes')
          }
          const data = await res.json()
          if (cancelled) return
          setPacientes(data.data || [])
          setShowDropdown(true)
        } catch (e) {
          if (cancelled) return
          // ⚠ Una búsqueda que FALLA no es una búsqueda SIN RESULTADOS. Antes las dos
          // terminaban igual —lista vacía y dropdown abierto—, así que un 403 por
          // permisos o un 429 por rate limit se leían como "no existe ese paciente".
          // Cerrar el dropdown evita esa lectura falsa; el aviso dice qué pasó de verdad.
          setPacientes([])
          setShowDropdown(false)
          const description = e instanceof Error ? e.message : 'Error inesperado'
          // ⚠ `id` fijo para NO apilar avisos: el efecto corre con debounce en cada
          // tecleo, así que con la API caída habría un toast por letra. Con un id
          // repetido, Sonner REEMPLAZA el que ya está abierto en vez de sumar otro.
          toast.error('Error al buscar pacientes', { description, id: 'busqueda-pacientes' })
        } finally {
          if (!cancelled) setSearching(false)
        }
      } else {
        setPacientes([])
        setShowDropdown(false)
      }
    }, 400)

    return () => {
      cancelled = true
      clearTimeout(delayDebounceFn)
    }
  }, [searchTerm])

  // On open/close: reset form and clear search state
  React.useEffect(() => {
    if (open) {
      if (initialData) {
        form.reset({
          paciente_id: initialData.paciente_id,
          paciente_nombre_libre: initialData.paciente_nombre_libre || '',
          fecha_inicio: formatParaInputAR(initialData.fecha_inicio),
          fecha_fin: formatParaInputAR(initialData.fecha_fin),
          motivo: initialData.motivo || '',
          notas: initialData.notas || '',
          estado: initialData.estado || 'pendiente',
          categoria: initialData.categoria || 'turno_medico',
          origen: initialData.origen || 'manual',
          consulta_id: initialData.consulta_id || undefined
        })
        // ⚠ `searchTerm` vacío, NO precargado con el nombre. `searchTerm` es la búsqueda
        // que TECLEÓ el usuario: solo lo escribe el `onChange` del input, y todo lo demás lo
        // pone en ''. Precargarlo disparaba la búsqueda y abría el dropdown al abrir el
        // turno, sin que nadie escribiera. El nombre del paciente se MUESTRA en el campo
        // igual: ver `nombrePacienteGuardado` (cubre los turnos que no tienen
        // `paciente_nombre_libre`, como los `desde_hc`).
        setSearchTerm('')
      } else if (initialDates) {
        form.reset({
          paciente_id: undefined,
          paciente_nombre_libre: '',
          fecha_inicio: formatParaInputAR(initialDates.start),
          fecha_fin: formatParaInputAR(initialDates.end),
          motivo: '',
          notas: '',
          estado: 'pendiente',
          categoria: 'turno_medico',
          origen: 'manual',
          consulta_id: undefined
        })
      }
    } else {
      // Cleanup search state when closing
      setSearchTerm('')
      setPacientes([])
      setShowDropdown(false)
      // ⚠ Sin esto, cerrar el modal estando en el alta y volver a abrirlo lo dejaría en la
      // vista de alta en vez del formulario del turno.
      setModoAlta(false)
      setNombreParaAlta('')
      // Idem con el cobro; y lo consultado se descarta, para volver a preguntarlo al abrir.
      setVistaCobro(null)
      setEstadoCobro(null)
    }
  }, [initialDates, initialData, open, form])

  // When category changes away from turno_medico, clear patient fields
  //
  // ⚠⚠ Los dos campos se limpian con `null`, NUNCA con `undefined` ni con `''`, y no es
  // estilo: `JSON.stringify` —el submit— **DESCARTA las claves `undefined`**, así que con
  // `undefined` la clave nunca viaja en el request y el endpoint no recibe la orden de
  // limpiar: el `paciente_id` viejo SOBREVIVE en la base. Es una diferencia semántica real
  // entre "no mandes este campo" (`undefined`) y "poneló en null" (`null`), y acá lo que se
  // quiere decir es lo segundo.
  //
  // Los síntomas que producía, los tres verificados en el navegador: el evento del
  // calendario seguía mostrando el nombre del paciente tras pasar a `personal` (el join de
  // `GET /api/turnero` seguía resolviendo), volver a `turno_medico` dejaba el campo Paciente
  // vacío pero la fila con su id viejo, y `paciente_nombre_libre` quedaba guardado como `''`.
  //
  // Mismo motivo por el que `patient-form.tsx` manda `obra_social_id: null` explícito al
  // soltar la obra social — ver el comentario de `paciente.schema.ts`.
  useEffect(() => {
    if (!esTurnoMedico) {
      form.setValue('paciente_id', null)
      form.setValue('paciente_nombre_libre', null)
      setSearchTerm('')
      setPacientes([])
      setShowDropdown(false)
    }
  }, [esTurnoMedico, form])

  /**
   * Vuelta del alta rápida con un paciente disponible (recién creado, o el que ya existía
   * y se encontró por DNI). Replica exactamente lo que hace el clic en una sugerencia del
   * dropdown, y además sale del modo alta.
   *
   * ⚠ NO llama a `onSaved()` ni a `onOpenChange(false)`: eso cerraría el modal y perdería
   * lo que el usuario ya cargó del turno. Crear un paciente **no** es guardar un turno —
   * son dos acciones separadas y el turno se agenda en un segundo paso.
   *
   * ⚠ Tampoco mete al paciente en el estado `pacientes`: está tipado `PacienteBusqueda[]`
   * y exige campos que el POST no devuelve (el join `obras_sociales`). No hace falta — el
   * dropdown ya se cerró y el turnero solo necesita el id y el nombre.
   */
  function onPacienteCreado(nuevo: { id: string; nombre_completo: string }) {
    // `shouldDirty`: es un cambio del usuario y tiene que apagar las acciones rápidas.
    form.setValue('paciente_id', nuevo.id, { shouldDirty: true })
    form.setValue('paciente_nombre_libre', nuevo.nombre_completo, { shouldDirty: true })
    form.clearErrors('paciente_id')
    form.clearErrors('paciente_nombre_libre')
    setSearchTerm('')
    setShowDropdown(false)
    setModoAlta(false)
  }

  async function onDelete() {
    if (!initialData) return
    setIsLoading(true)
    try {
      const response = await fetch(`/api/turnero/${initialData.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || 'Error al eliminar')
      }
      toast.success('Turno eliminado')
      onSaved()
      onOpenChange(false)
    } catch (e) {
      const description = e instanceof Error ? e.message : 'Error inesperado'
      toast.error('Error al eliminar', { description })
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Acción rápida: PATCH con SOLO `{ estado }`. El servidor decide con el estado efectivo
   * (nota técnica 23): pasar a uno que no ocupa no chequea solapamiento, y reactivar sobre
   * una franja ocupada responde 409 con su propio mensaje, que se muestra tal cual.
   * ⚠ Manda solo el estado: por eso la fila se apaga con cambios sin guardar.
   */
  async function cambiarEstado(accion: AccionEstado) {
    if (!initialData) return
    setAccionEnCurso(accion.estado)
    try {
      const response = await fetch(`/api/turnero/${initialData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: accion.estado })
      })
      if (!response.ok) {
        const errorData: { error?: string } = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'No se pudo cambiar el estado')
      }
      toast.success(accion.exito)
      onSaved()
      onOpenChange(false)
    } catch (error) {
      // El modal queda abierto: el usuario ve el motivo y decide.
      const description = error instanceof Error ? error.message : 'Error inesperado'
      toast.error('No se pudo cambiar el estado', { description })
    } finally {
      setAccionEnCurso(null)
    }
  }

  /**
   * "Agendar otro turno en este horario": el padre pasa el modal a modo NUEVO con las
   * fechas de este turno (el efecto de apertura hace el reset). Acá solo se limpia el
   * buscador, que vive fuera del `useForm` y el reset no toca: así el turno nuevo arranca
   * sin búsqueda ni dropdown, aunque `searchTerm` hubiera quedado con algo.
   */
  function agendarOtro() {
    if (!initialData || !onAgendarOtro) return
    setSearchTerm('')
    setPacientes([])
    setShowDropdown(false)
    onAgendarOtro({ start: initialData.fecha_inicio, end: initialData.fecha_fin })
  }

  async function onSubmit(data: TurnoFormData) {
    setIsLoading(true)
    try {
      const payload = {
        ...data,
        fecha_inicio: parseFechaHoraAR(data.fecha_inicio).toISOString(),
        fecha_fin: parseFechaHoraAR(data.fecha_fin).toISOString()
      }

      const method = initialData ? 'PATCH' : 'POST'
      const url = initialData ? `/api/turnero/${initialData.id}` : '/api/turnero'
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Error al guardar')
      }

      toast.success(initialData ? 'Turno actualizado' : 'Turno agendado correctamente')
      form.reset()
      onSaved()
      onOpenChange(false)
    } catch (error) {
      const description = error instanceof Error ? error.message : 'Error inesperado'
      toast.error('Error al guardar turno', { description })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(abierto) => { if (abierto || !cobroOcupado) onOpenChange(abierto) }}>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
              {modoAlta
                ? <UserPlus className="h-4 w-4 text-primary" />
                : modoCobro
                  ? <Wallet className="h-4 w-4 text-primary" />
                  : <CalendarPlus className="h-4 w-4 text-primary" />}
            </div>
            <div>
              {/* El encabezado refleja en qué vista está el modal: es el único indicio de
                  que el formulario del turno sigue vivo detrás. */}
              <DialogTitle>
                {modoAlta
                  ? 'Nuevo paciente'
                  : vistaCobro === 'pago'
                    ? 'Registrar pago'
                    : vistaCobro === 'cargo'
                    ? 'Registrar cobro'
                    : initialData ? 'Editar Evento' : 'Nuevo Evento'}
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {modoAlta
                  ? 'Cargá los datos mínimos. Después volvés al turno con el paciente seleccionado.'
                  : vistaCobro === 'pago'
                    ? 'El pago se aplica a la atención de este turno. Después volvés al turno.'
                    : vistaCobro === 'cargo'
                    ? 'La atención queda asociada a este turno. Después volvés al turno.'
                    : initialData
                    ? 'Modificá los detalles del evento.'
                    : 'Completá los datos del evento.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Cobro del turno: al paciente GUARDADO y con el id del turno. Al registrar o
            cancelar, vuelve a la vista del turno (no lo cierra ni lo guarda). */}
        {vistaCobro === 'cargo' && turnoGuardadoId && pacienteGuardadoId && (
          <CobroForm
            pacienteId={pacienteGuardadoId}
            turnoId={turnoGuardadoId}
            onRegistrado={() => volverDeCobro(true)}
            onCancelar={() => volverDeCobro(false)}
            onOcupadoChange={setCobroOcupado}
          />
        )}
        {vistaCobro === 'pago' && pacienteGuardadoId && cobro?.ok && cobro.estado?.cargo_id && (
          <PagoForm
            pacienteId={pacienteGuardadoId}
            cargoId={cobro.estado.cargo_id}
            onRegistrado={() => volverDeCobro(true)}
            onCancelar={() => volverDeCobro(false)}
            onOcupadoChange={setCobroOcupado}
          />
        )}

        {modoAlta && (
          <AltaRapidaPaciente
            nombreInicial={nombreParaAlta}
            onCreado={onPacienteCreado}
            onCancelar={() => setModoAlta(false)}
          />
        )}

        {!modoAlta && !initialData && (
          <div className="flex justify-start -mt-1">
            <Button type="button" variant="link" className="px-0 h-auto text-xs text-muted-foreground" onClick={onSwitchToBlock}>
              ¿Necesitás bloquear este horario?
            </Button>
          </div>
        )}

        {/* ── Acciones rápidas de estado (solo turno_medico guardado, al editar) ──
            Fuera del <form> a propósito: son acciones propias, no un submit. El selector
            "Estado" del formulario sigue abajo, sin cambios. */}
        {!modoAlta && !modoCobro && accionesRapidas.length > 0 && (
          <div className="space-y-2 rounded-lg border p-3">
            <p className="text-xs font-medium text-muted-foreground">Acciones rápidas</p>
            <div className="flex flex-wrap gap-2">
              {accionesRapidas.map((accion) => {
                const Icon = ESTADO_STYLES[accion.estado].icon
                return (
                  <Button
                    key={accion.estado}
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn('gap-1.5', accion.destructiva && OUTLINE_DESTRUCTIVO)}
                    disabled={accionesDeshabilitadas}
                    onClick={() => cambiarEstado(accion)}
                  >
                    {accionEnCurso === accion.estado
                      ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      : <Icon className="h-3.5 w-3.5" />}
                    {accion.label}
                  </Button>
                )
              })}
              {!ocupaGuardado && onAgendarOtro && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={accionesDeshabilitadas}
                  onClick={agendarOtro}
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Agendar otro turno en este horario
                </Button>
              )}
            </div>
            {!puedeGestionarTurnos ? (
              <p className="text-xs text-muted-foreground">
                Requiere permiso para gestionar turnos.
              </p>
            ) : isDirty ? (
              <p className="text-xs text-muted-foreground">
                Guardá o descartá los cambios para usar las acciones rápidas.
              </p>
            ) : null}
          </div>
        )}

        {/* ── Cobro (turno_medico guardado, con paciente registrado y con permisos) ──
            Debajo de las acciones rápidas y, como ellas, fuera del <form>. */}
        {!modoAlta && !modoCobro && muestraCobro && !cobroSinNada && (
          <div className="space-y-2 rounded-lg border p-3">
            <p className="text-xs font-medium text-muted-foreground">Cobro</p>
            {cobro === null ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Consultando el cobro…
              </p>
            ) : !cobro.ok ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs text-muted-foreground">No se pudo consultar el cobro.</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-10 md:h-8"
                  onClick={() => {
                    setEstadoCobro(null)
                    setConsultaCobro((n) => n + 1)
                  }}
                >
                  Reintentar
                </Button>
              </div>
            ) : cobro.estado?.estado === 'pagado' ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-success/20 bg-success/10 px-2 py-1 text-sm font-medium text-success-strong">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Cobrado
              </span>
            ) : cobro.estado?.estado === 'cubierto' ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted px-2 py-1 text-sm text-muted-foreground">
                Registrado, sin cobro al paciente
              </span>
            ) : cobro.estado ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {cobro.estado.estado === 'pendiente' && cobro.estado.saldo !== null && (
                    <span className="inline-flex items-center rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-sm font-medium tabular-nums text-warning-strong">
                      Debe {formatMoneda(cobro.estado.saldo)}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    disabled={ocupado || isDirty}
                    onClick={() => setVistaCobro(cobro.estado?.estado === 'pendiente' ? 'pago' : 'cargo')}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Cobrar
                  </Button>
                </div>
                {isDirty && (
                  <p className="text-xs text-muted-foreground">
                    Guardá o descartá los cambios para cobrar.
                  </p>
                )}
              </>
            ) : null}
          </div>
        )}

        {/* ⚠ El formulario del turno se DESMONTA del DOM mientras se da de alta, pero sus
            valores NO se pierden: viven en el `useForm` de este componente, que sigue
            montado, y `shouldUnregister` es `false` por defecto en RHF. Por eso el alta
            rápida puede ser un intercambio de vista y no un Dialog anidado. */}
        {!modoAlta && !modoCobro && (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">

            {/* ── Categoría ──────────────────────────────── */}
            <FormField
              control={form.control}
              name="categoria"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo de evento</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccioná una categoría" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CATEGORIAS.map((value) => {
                        const config = CATEGORIA_STYLES[value]
                        const Icon = config.icon
                        return (
                          <SelectItem key={value} value={value}>
                            <span className="flex items-center gap-2">
                              {/* El color sale de la MISMA variable CSS que pinta
                                  el evento en el calendario (globals.css →
                                  `--categoria-*`), no de una clase de Tailwind
                                  que replique el valor. */}
                              <Icon
                                className="w-3.5 h-3.5"
                                style={{ color: `var(${config.varColor})` }}
                              />
                              <span>{config.label}</span>
                            </span>
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* ── Paciente (solo turno_medico) ───────────────────── */}
            {esTurnoMedico && (
              <FormField
                control={form.control}
                name="paciente_nombre_libre"
                render={({ field }) => (
                  <FormItem className="relative" ref={wrapperRef}>
                    <div className="flex items-center justify-between">
                      <FormLabel>Paciente <span className="text-destructive-strong">*</span></FormLabel>
                      {initialData?.paciente_id && (
                        puedeVerHistoria ? (
                          <Link
                            href={`/pacientes/${initialData.paciente_id}/historia`}
                            className="text-xs text-primary hover:underline font-medium flex items-center gap-1"
                            target="_blank"
                          >
                            <FileText className="h-3 w-3" />
                            Ver historia clínica
                          </Link>
                        ) : (
                          /* Sin permiso: mismo texto, apagado y sin navegación.
                             ⚠ Acá NO se usa <Button disabled> como en los otros sitios: este
                             atajo es un LINK DE TEXTO dentro de la fila del label, y meterle un
                             botón rompería el bloque. El equivalente visual de "deshabilitado"
                             para un link de texto es texto muted sin hover ni underline. */
                          <span
                            aria-disabled="true"
                            className="text-xs text-muted-foreground/50 font-medium flex items-center gap-1 cursor-not-allowed select-none"
                          >
                            <FileText className="h-3 w-3" />
                            Ver historia clínica
                          </span>
                        )
                      )}
                    </div>
                    <FormControl>
                      <Input
                        placeholder="Buscar por nombre..."
                        {...field}
                        value={field.value || nombrePacienteGuardado}
                        onChange={(e) => {
                            field.onChange(e)
                            // Tipear DESVINCULA el paciente elegido.
                            // ⚠ `null`, no `undefined`: `JSON.stringify` descarta las claves
                            // `undefined`, así que con `undefined` la desvinculación no viaja
                            // en el request y el `paciente_id` viejo sobrevive en la base.
                            // Ver el comentario del efecto que limpia por categoría.
                            form.setValue('paciente_id', null)
                            setSearchTerm(e.target.value)
                        }}
                        onFocus={() => { if(pacientes.length > 0 || searchTerm.trim().length >= 3) setShowDropdown(true) }}
                      />
                    </FormControl>
                    {showDropdown && (
                      <div className="absolute top-[4.2rem] left-0 w-full bg-popover text-popover-foreground border rounded-lg shadow-lg z-50 max-h-56 overflow-y-auto">
                        {searching ? (
                          <div className="p-3 text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin"/> Buscando...</div>
                        ) : pacientes.length > 0 ? (
                          <ul className="py-1">
                            {pacientes.map(p => (
                              <li
                                key={p.id}
                                className="px-3 py-2 text-sm hover:bg-muted cursor-pointer flex justify-between items-center"
                                onClick={() => {
                                  // `shouldDirty`: elegir un paciente es un cambio del usuario.
                                  // Un `setValue` sin el flag no recalcula `isDirty`, y la fila
                                  // de acciones rápidas (PATCH de solo `{ estado }`) podría
                                  // quedar habilitada y descartar el paciente elegido.
                                  form.setValue('paciente_id', p.id, { shouldDirty: true })
                                  form.setValue('paciente_nombre_libre', p.nombre_completo, { shouldDirty: true })
                                  form.clearErrors('paciente_id')
                                  form.clearErrors('paciente_nombre_libre')
                                  setSearchTerm('')
                                  setShowDropdown(false)
                                }}
                              >
                                <span className="font-medium">{p.nombre_completo}</span>
                                <span className="text-xs text-muted-foreground">DNI: {p.dni || 'S/N'}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          /* Estado vacío del dropdown: la búsqueda FUNCIONÓ y no encontró a
                             nadie. ⚠ Un fallo del fetch NO llega acá — el catch del efecto
                             cierra el dropdown a propósito, para que un 403 no se lea como
                             "no existe". Por eso el botón de alta aparece solo cuando de
                             verdad no hay resultados. */
                          <div className="p-3 space-y-2">
                            <p className="text-sm text-muted-foreground">
                              No se encontraron pacientes.
                            </p>
                            {/* Sin `editar_pacientes` el botón va DESHABILITADO, no oculto:
                                mismo criterio que `BotonCrearConPermiso`. No se importa ese
                                componente porque su API está atada a un `href` + `<Link>` y
                                acá no se navega — se cambia de vista dentro del modal. */}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-full gap-1.5"
                              disabled={!puedeCrearPaciente}
                              title={puedeCrearPaciente ? undefined : 'Requiere permiso para dar de alta pacientes'}
                              onClick={() => {
                                setNombreParaAlta(searchTerm)
                                setShowDropdown(false)
                                setModoAlta(true)
                              }}
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Dar de alta
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* ── Fechas ─────────────────────────────────────────── */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fecha_inicio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Inicio</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" step={600} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="fecha_fin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fin</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" step={600} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* ── Motivo / Título ──────────────────────────────────── */}
            <FormField
              control={form.control}
              name="motivo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {esTurnoMedico
                      ? <>Motivo de consulta <span className="text-muted-foreground font-normal">(opcional)</span></>
                      : <>Título / descripción <span className="text-destructive-strong">*</span></>
                    }
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder={esTurnoMedico
                        ? 'Control general, guardia, seguimiento...'
                        : 'Ej: Congreso de cardiología, Reunión administrativa...'
                      }
                      {...field}
                      value={field.value || ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* ── Estado (solo edición) ────────────────────────────── */}
            {initialData && (
              <FormField
                control={form.control}
                name="estado"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estado</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccioná un estado" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ESTADOS.map((value) => (
                          <SelectItem key={value} value={value}>
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                              {ESTADO_STYLES[value].label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="notas"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas internas <span className="text-muted-foreground font-normal">(opcional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Observaciones para el médico..." className="resize-none" rows={2} {...field} value={field.value || ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-4 border-t flex justify-between w-full sm:justify-between items-center gap-2">
              {initialData ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    {/* En turno_medico "Eliminar" pasa a SECUNDARIO: la acción habitual es
                        "Cancelar turno", que deja registro. Las demás categorías, como antes. */}
                    <Button
                      type="button"
                      variant={esTurnoMedicoGuardado ? 'ghost' : 'destructive'}
                      size="sm"
                      disabled={ocupado}
                      className={cn(
                        'gap-1.5',
                        esTurnoMedicoGuardado &&
                          'text-muted-foreground hover:bg-destructive/5 hover:text-destructive-strong'
                      )}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>¿Eliminar este turno?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {!esTurnoMedicoGuardado
                          ? 'Esta acción no se puede deshacer. El turno será eliminado permanentemente de la agenda.'
                          : ocupaGuardado
                            ? 'Si el paciente canceló, usá «Cancelar turno»: queda registrado y libera el horario. «Eliminar» es para turnos cargados por error: lo quita de la agenda y no se puede deshacer.'
                            : `Este turno ya liberó el horario y queda registrado como «${ESTADO_STYLES[estadoGuardado].label}». «Eliminar» es para turnos cargados por error: lo quita de la agenda y no se puede deshacer.`}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      {/* En turno_medico, "Volver": un "Cancelar" al lado de la explicación
                          de «Cancelar turno» sería la misma confusión que se corrige en el pie. */}
                      <AlertDialogCancel>{esTurnoMedicoGuardado ? 'Volver' : 'Cancelar'}</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90 hover:text-destructive-foreground"
                        onClick={onDelete}
                      >
                        Sí, eliminar
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                {/* "Cerrar" y no "Cancelar": solo cierra el modal, y no debe confundirse con
                    la acción rápida «Cancelar turno». */}
                <Button variant="outline" type="button" disabled={ocupado} onClick={() => onOpenChange(false)}>
                  Cerrar
                </Button>
                <Button type="submit" disabled={ocupado} className="min-w-32">
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (initialData ? 'Guardar Cambios' : 'Guardar Evento')}
                </Button>
              </div>
            </DialogFooter>

          </form>
        </Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
