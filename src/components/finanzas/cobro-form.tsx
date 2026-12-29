'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertCircle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ControlSegmentado } from '@/components/shared/control-segmentado'
import { FINANCIADOR } from '@/lib/finanzas/financiador'
import { MEDIOS_PAGO } from '@/lib/finanzas/medios-pago'
import { formatMoneda, importeParaInput } from '@/lib/finanzas/moneda'
import { FECHA_MINIMA_PERSONALIZADO } from '@/lib/utils/dias-calendario'
import {
  COMPROBANTE_MAX,
  CONCEPTO_MAX,
  NOTAS_MAX,
  cobroSchema,
  esDiaDeCajaValido,
  importeFinanciadorSchema,
  importePacienteSchema,
} from '@/lib/validations/cobro.schema'
import { datosParaCobro, registrarCobro } from '@/app/(app)/finanzas/actions'
import type { CobroFormInput, DatosParaCobro } from '@/types'

// ============================================================================
// cobro-form.tsx — El formulario de cobro, SIN Dialog.
// ----------------------------------------------------------------------------
// Se usa de dos maneras, y por eso no trae su propio Dialog:
//  · envuelto en `CobroDialog` (la caja y la ficha del paciente);
//  · dentro del modal del turno, por INTERCAMBIO DE VISTA (como el alta rápida
//    de paciente, nota técnica 40): dos Dialog de Radix anidados traerían dos
//    overlays, dos trampas de foco y dos handlers de Escape.
// Lo único "de diálogo" que usa es `DialogFooter` como molde del pie: los dos
// lugares donde vive son el contenido de un Dialog.
//
// Los controles miden 40 px de alto en todos los tamaños (criterio del turnero
// en el celular): es un formulario que se llena con el paciente adelante, muchas
// veces desde el teléfono.
//
// ⚠ La validación que manda es la de la base (`registrar_cobro`). La de acá
// (`cobroSchema`, la misma que corre la acción de servidor) es para mostrar el
// motivo junto a cada campo antes de enviar.
// ============================================================================

/** Valor del select para "Otro concepto". No colisiona con un uuid. */
const OTRO_CONCEPTO = '__otro__'

type Atencion = 'particular' | 'financiador'

const OPCIONES_ATENCION = [
  { valor: 'particular', etiqueta: FINANCIADOR.opcionSin },
  { valor: 'financiador', etiqueta: FINANCIADOR.opcionCon },
] as const

const AYUDA_IMPORTE = 'Ejemplos: 40000, 40.000 o 40.000,50.'

/** Clases de error y de ayuda debajo de un campo. */
const TEXTO_ERROR = 'text-xs text-destructive-strong'
const TEXTO_AYUDA = 'text-xs text-muted-foreground'

export interface CobroFormProps {
  pacienteId: string
  /** El turno que se cobra (desde el turnero). */
  turnoId?: string | null
  /**
   * Día con el que arranca el campo Fecha, si el usuario puede elegirla (p. ej. el
   * día que se está mirando en la caja). Si no es válido, hoy.
   */
  fechaInicial?: string | null
  onRegistrado: () => void
  onCancelar: () => void
  /** Si viene, se ofrece "Cambiar" junto al nombre del paciente. */
  onCambiarPaciente?: () => void
  /** Avisa cuándo hay un envío en curso (para que el contenedor no se cierre a mitad). */
  onOcupadoChange?: (ocupado: boolean) => void
}

type Carga =
  | { clave: string; ok: true; datos: DatosParaCobro }
  | { clave: string; ok: false; error: string }

/**
 * Carga los datos del paciente (`datosParaCobro`) y muestra el formulario.
 * Mientras carga, un spinner; si falla, el motivo y "Reintentar".
 */
export function CobroForm(props: CobroFormProps) {
  const { pacienteId, onCancelar } = props
  const [intento, setIntento] = useState(0)
  const [carga, setCarga] = useState<Carga | null>(null)
  const clave = `${pacienteId}:${intento}`

  useEffect(() => {
    let cancelado = false
    datosParaCobro(pacienteId)
      .then((r) => {
        if (cancelado) return
        setCarga(r.data ? { clave, ok: true, datos: r.data } : { clave, ok: false, error: r.error })
      })
      .catch(() => {
        if (!cancelado) {
          setCarga({ clave, ok: false, error: 'No se pudieron cargar los datos. Revisá la conexión.' })
        }
      })
    return () => {
      cancelado = true
    }
  }, [pacienteId, clave])

  // Lo cargado vale solo para ESTE paciente e intento: si cambian, vuelve el spinner.
  const actual = carga?.clave === clave ? carga : null

  if (!actual) {
    return (
      <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground" aria-live="polite">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Cargando los datos del paciente…
      </p>
    )
  }

  if (!actual.ok) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
          {actual.error}
        </p>
        <DialogFooter>
          <Button type="button" variant="outline" className="h-10" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="button" className="h-10" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Button>
        </DialogFooter>
      </div>
    )
  }

  return <FormularioCobro {...props} datos={actual.datos} />
}

/** Campos y envío. Se monta con los datos ya cargados: los estados arrancan de ahí. */
function FormularioCobro({
  datos,
  pacienteId,
  turnoId = null,
  fechaInicial = null,
  onRegistrado,
  onCancelar,
  onCambiarPaciente,
  onOcupadoChange,
}: CobroFormProps & { datos: DatosParaCobro }) {
  const { paciente, servicios, hoy } = datos
  const financiador = paciente.financiador_nombre
  const hayServicios = servicios.length > 0

  const [seleccion, setSeleccion] = useState('')
  const [concepto, setConcepto] = useState('')
  // Con obra social en la ficha, arranca marcado "Con obra social".
  const [atencion, setAtencion] = useState<Atencion>(financiador ? 'financiador' : 'particular')
  const [importePaciente, setImportePaciente] = useState('')
  // El último valor que puso el autocompletado: mientras el campo lo conserve, se
  // considera "sin tocar" y se puede reemplazar o limpiar.
  const [autocompletado, setAutocompletado] = useState<string | null>(null)
  const [importeFinanciador, setImporteFinanciador] = useState('')
  const [medio, setMedio] = useState('')
  const [fecha, setFecha] = useState(
    fechaInicial && esDiaDeCajaValido(fechaInicial, hoy) ? fechaInicial : hoy
  )
  const [comprobante, setComprobante] = useState('')
  const [notas, setNotas] = useState('')

  const [importeTocado, setImporteTocado] = useState(false)
  const [intentado, setIntentado] = useState(false)
  const [errorServidor, setErrorServidor] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const conFinanciador = financiador !== null && atencion === 'financiador'
  const servicioElegido = servicios.find((s) => s.id === seleccion) ?? null
  const usaConceptoLibre = !hayServicios || seleccion === OTRO_CONCEPTO

  // ── Lo que se va a mandar, y su validación en cada render ──────────────────
  const input: CobroFormInput = {
    paciente_id: pacienteId,
    servicio_id: servicioElegido?.id ?? null,
    concepto: usaConceptoLibre ? concepto : '',
    importe_paciente: importePaciente,
    con_financiador: conFinanciador,
    // El campo no se ve en Particular: lo tipeado se conserva, pero no se manda.
    importe_financiador: conFinanciador ? importeFinanciador : '',
    medio_pago: medio,
    // `null` = hoy (lo resuelve la base). Solo se manda un día si se eligió otro.
    fecha: datos.puede_elegir_fecha && fecha !== hoy ? fecha : null,
    turno_id: turnoId,
    nro_comprobante: comprobante,
    notas,
  }
  const validacion = cobroSchema.safeParse(input)
  const errores: Partial<Record<keyof CobroFormInput | 'servicio', string>> = {}
  if (!validacion.success) {
    for (const issue of validacion.error.issues) {
      const campo = issue.path[0] as keyof CobroFormInput
      errores[campo] ??= issue.message
    }
  }
  // Con servicios, hay que elegir uno u "Otro concepto": el schema no lo ve,
  // porque sin servicio solo sabe que el concepto es libre.
  if (hayServicios && seleccion === '') {
    errores.servicio = 'Elegí un servicio u «Otro concepto».'
  }
  const hayErrores = Object.keys(errores).length > 0

  const lecturaImporte = importePacienteSchema.safeParse(importePaciente)
  const mostrarErrorImporte = !lecturaImporte.success && (importeTocado || intentado || importePaciente !== '')
  const ayudaImporte = lecturaImporte.success
    ? `Se guarda como ${formatMoneda(lecturaImporte.data)}.`
    : mostrarErrorImporte
      ? lecturaImporte.error.issues[0].message
      : AYUDA_IMPORTE

  const lecturaFinanciador = importeFinanciadorSchema.safeParse(importeFinanciador)
  const ayudaFinanciador = !lecturaFinanciador.success
    ? lecturaFinanciador.error.issues[0].message
    : lecturaFinanciador.data === null
      ? 'Si no lo sabés, dejalo vacío.'
      : `Se guarda como ${formatMoneda(lecturaFinanciador.data)}.`

  // ── Autocompletado del importe con el precio del servicio ──────────────────
  const sinTocar = (valor: string) => valor === '' || valor === autocompletado

  function autocompletar(texto: string) {
    setImportePaciente(texto)
    setAutocompletado(texto)
  }

  function limpiarAutocompletado() {
    if (autocompletado !== null && importePaciente === autocompletado) {
      setImportePaciente('')
      setAutocompletado(null)
    }
  }

  function elegirServicio(valor: string) {
    setSeleccion(valor)
    const servicio = servicios.find((s) => s.id === valor)
    // Solo en Particular, y sin pisar lo que tipeó el usuario. Un precio en cero no
    // se carga: no es un importe que se pueda cobrar.
    if (!conFinanciador && servicio && servicio.precio > 0 && sinTocar(importePaciente)) {
      autocompletar(importeParaInput(servicio.precio))
    } else if (!servicio) {
      // "Otro concepto": el precio del servicio anterior ya no corresponde.
      limpiarAutocompletado()
    }
  }

  function cambiarAtencion(valor: Atencion) {
    setAtencion(valor)
    if (valor === 'financiador') {
      // Con obra social el paciente no paga el arancel completo: no se autocompleta,
      // y un valor autocompletado sin tocar se limpia.
      limpiarAutocompletado()
    } else if (servicioElegido && servicioElegido.precio > 0 && importePaciente === '') {
      autocompletar(importeParaInput(servicioElegido.precio))
    }
  }

  function setOcupado(valor: boolean) {
    setEnviando(valor)
    onOcupadoChange?.(valor)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIntentado(true)
    setErrorServidor(null)
    if (hayErrores || paciente.archivado) return

    setOcupado(true)
    try {
      const { error } = await registrarCobro(input)
      if (error) {
        setErrorServidor(error)
        return
      }
      toast.success('Cobro registrado')
      onRegistrado()
    } catch {
      setErrorServidor('No se pudo registrar. Revisá la conexión e intentá de nuevo.')
    } finally {
      setOcupado(false)
    }
  }

  /** Error de un campo: se muestra después del primer intento de envío. */
  const errorDe = (campo: keyof typeof errores) => (intentado ? errores[campo] : undefined)

  const bloqueado = enviando || paciente.archivado

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* ── Paciente ───────────────────────────────────────────── */}
      <div className="space-y-1">
        <p className="text-sm font-medium">Paciente</p>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm text-foreground">{paciente.nombre_completo}</p>
          {onCambiarPaciente && (
            <Button
              type="button"
              variant="link"
              className="h-10 shrink-0 px-0"
              onClick={onCambiarPaciente}
              disabled={enviando}
            >
              Cambiar
            </Button>
          )}
        </div>
      </div>

      {paciente.archivado && (
        <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <p className="text-sm text-warning-strong">
            El paciente está archivado. Reactivalo para registrarle un cobro.
          </p>
        </div>
      )}

      {/* ── Servicio / concepto ───────────────────────────────── */}
      {hayServicios && (
        <div className="space-y-2">
          <Label htmlFor="cobro-servicio">Servicio</Label>
          <Select value={seleccion || undefined} onValueChange={elegirServicio} disabled={bloqueado}>
            <SelectTrigger
              id="cobro-servicio"
              className="data-[size=default]:h-10"
              aria-invalid={!!errorDe('servicio') || undefined}
              aria-describedby={errorDe('servicio') ? 'cobro-servicio-error' : undefined}
            >
              <SelectValue placeholder="Elegí un servicio" />
            </SelectTrigger>
            <SelectContent>
              {servicios.map((s) => (
                <SelectItem key={s.id} value={s.id} className="min-h-10">
                  <span className="truncate">{s.nombre}</span>
                  <span className="text-muted-foreground tabular-nums">{formatMoneda(s.precio)}</span>
                </SelectItem>
              ))}
              <SelectItem value={OTRO_CONCEPTO} className="min-h-10">Otro concepto</SelectItem>
            </SelectContent>
          </Select>
          {errorDe('servicio') && (
            <p id="cobro-servicio-error" className={TEXTO_ERROR}>{errorDe('servicio')}</p>
          )}
        </div>
      )}

      {usaConceptoLibre && (
        <div className="space-y-2">
          <Label htmlFor="cobro-concepto">Concepto</Label>
          <Input
            id="cobro-concepto"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            maxLength={CONCEPTO_MAX}
            autoComplete="off"
            placeholder="Por ejemplo, una práctica o un control"
            className="h-10"
            disabled={bloqueado}
            aria-invalid={!!errorDe('concepto') || undefined}
            aria-describedby={errorDe('concepto') ? 'cobro-concepto-error' : undefined}
          />
          {errorDe('concepto') && (
            <p id="cobro-concepto-error" className={TEXTO_ERROR}>{errorDe('concepto')}</p>
          )}
          {!hayServicios && datos.es_medico && (
            <p className={TEXTO_AYUDA}>
              Todavía no hay servicios cargados.{' '}
              <Link href="/finanzas/servicios" className="font-medium text-primary hover:underline">
                Cargá tus servicios y aranceles
              </Link>{' '}
              para elegirlos de una lista.
            </p>
          )}
        </div>
      )}

      {/* ── Cómo se atendió: solo si la ficha tiene obra social ───── */}
      {financiador && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Cómo se atendió</p>
          <ControlSegmentado
            etiqueta="Cómo se atendió"
            opciones={OPCIONES_ATENCION}
            valor={atencion}
            onCambiar={cambiarAtencion}
            deshabilitado={bloqueado}
            tamano="tactil"
            className="w-full [&>button]:flex-1 [&>button]:px-3"
          />
          <p className={TEXTO_AYUDA}>
            {FINANCIADOR.etiqueta} de la ficha:{' '}
            <span className="font-medium text-foreground">{financiador}</span>
          </p>
        </div>
      )}

      {/* ── Importes ──────────────────────────────────────────── */}
      <div className="space-y-2">
        <Label htmlFor="cobro-importe">Paga el paciente</Label>
        <Input
          id="cobro-importe"
          value={importePaciente}
          onChange={(e) => setImportePaciente(e.target.value)}
          onBlur={() => setImporteTocado(true)}
          inputMode="decimal"
          autoComplete="off"
          className="h-10 tabular-nums"
          disabled={bloqueado}
          aria-invalid={mostrarErrorImporte || undefined}
          aria-describedby="cobro-importe-ayuda"
        />
        <p id="cobro-importe-ayuda" className={mostrarErrorImporte ? TEXTO_ERROR : TEXTO_AYUDA}>
          {ayudaImporte}
        </p>
      </div>

      {conFinanciador && (
        <div className="space-y-2">
          <Label htmlFor="cobro-importe-financiador">
            Cubre {financiador}{' '}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="cobro-importe-financiador"
            value={importeFinanciador}
            onChange={(e) => setImporteFinanciador(e.target.value)}
            inputMode="decimal"
            autoComplete="off"
            className="h-10 tabular-nums"
            disabled={bloqueado}
            aria-invalid={!lecturaFinanciador.success || undefined}
            aria-describedby="cobro-importe-financiador-ayuda"
          />
          <p
            id="cobro-importe-financiador-ayuda"
            className={lecturaFinanciador.success ? TEXTO_AYUDA : TEXTO_ERROR}
          >
            {ayudaFinanciador}
          </p>
        </div>
      )}

      {/* ── Medio de pago: sin valor por defecto ──────────────── */}
      <div className="space-y-2">
        <p className="text-sm font-medium" id="cobro-medio-label">Medio de pago</p>
        <div
          role="group"
          aria-labelledby="cobro-medio-label"
          aria-describedby={errorDe('medio_pago') ? 'cobro-medio-error' : undefined}
          className="flex flex-wrap gap-2"
        >
          {MEDIOS_PAGO.map((m) => {
            const activo = medio === m
            return (
              <button
                key={m}
                type="button"
                aria-pressed={activo}
                disabled={bloqueado}
                onClick={() => setMedio(m)}
                className={cn(
                  'h-10 rounded-lg border px-3 text-sm transition-colors',
                  'focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  'disabled:pointer-events-none disabled:opacity-50',
                  activo
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted',
                  !activo && errorDe('medio_pago') && 'border-destructive'
                )}
              >
                {m}
              </button>
            )
          })}
        </div>
        {errorDe('medio_pago') && (
          <p id="cobro-medio-error" className={TEXTO_ERROR}>{errorDe('medio_pago')}</p>
        )}
      </div>

      {/* ── Fecha: solo el médico o con "Ver finanzas" ─────────── */}
      {datos.puede_elegir_fecha && (
        <div className="space-y-2">
          <Label htmlFor="cobro-fecha">Fecha</Label>
          <Input
            id="cobro-fecha"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            min={FECHA_MINIMA_PERSONALIZADO}
            max={hoy}
            className="h-10 w-auto"
            disabled={bloqueado}
            aria-invalid={!!errorDe('fecha') || undefined}
            aria-describedby={errorDe('fecha') ? 'cobro-fecha-error' : undefined}
          />
          {errorDe('fecha') && (
            <p id="cobro-fecha-error" className={TEXTO_ERROR}>{errorDe('fecha')}</p>
          )}
        </div>
      )}

      {/* ── Comprobante y nota ────────────────────────────────── */}
      <div className="space-y-2">
        <Label htmlFor="cobro-comprobante">
          N° de comprobante <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Input
          id="cobro-comprobante"
          value={comprobante}
          onChange={(e) => setComprobante(e.target.value)}
          maxLength={COMPROBANTE_MAX}
          autoComplete="off"
          className="h-10"
          disabled={bloqueado}
        />
        {errorDe('nro_comprobante') && <p className={TEXTO_ERROR}>{errorDe('nro_comprobante')}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="cobro-notas">
          Nota <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea
          id="cobro-notas"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          maxLength={NOTAS_MAX}
          rows={2}
          className="resize-none"
          disabled={bloqueado}
        />
        {errorDe('notas') && <p className={TEXTO_ERROR}>{errorDe('notas')}</p>}
      </div>

      {errorServidor && (
        <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
          {errorServidor}
        </p>
      )}
      {intentado && hayErrores && !errorServidor && (
        <p role="alert" className={TEXTO_ERROR}>Revisá los campos marcados.</p>
      )}

      {/* ── Pie ───────────────────────────────────────────────── */}
      <DialogFooter className="flex-col sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Entra a la caja:{' '}
          <span className="font-semibold tabular-nums text-foreground">
            {lecturaImporte.success ? formatMoneda(lecturaImporte.data) : '—'}
          </span>
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 flex-1 sm:flex-none"
            onClick={onCancelar}
            disabled={enviando}
          >
            Cancelar
          </Button>
          <Button type="submit" className="h-10 flex-1 sm:flex-none" disabled={bloqueado}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Registrar cobro
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
