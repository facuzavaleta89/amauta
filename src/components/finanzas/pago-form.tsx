'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoneda, importeParaInput } from '@/lib/finanzas/moneda'
import { diaCorto } from '@/lib/utils/dias-calendario'
import { importePagaAhoraSchema, pagoSchema } from '@/lib/validations/cobro.schema'
import { datosParaPago, registrarPago } from '@/app/(app)/finanzas/actions'
import { SelectorMedioPago } from './selector-medio-pago'
import type { DatosParaPago, PagoFormInput } from '@/types'

// ============================================================================
// pago-form.tsx — El pago de una atención pendiente, SIN Dialog.
// ----------------------------------------------------------------------------
// Mismo criterio que `cobro-form.tsx`: lo envuelve `PagoDialog` (la caja y la
// cuenta del paciente) y lo usa el modal del turno por INTERCAMBIO DE VISTA,
// sin anidar un segundo Dialog (nota técnica 40).
//
// Carga la atención con `datosParaPago` (lo que debe AHORA, recién leído), y
// registra con `registrar_pago`. Controles de 40 px.
//
// ⚠ No hace cuentas con importes: compara lo que paga con lo que debe (comparar
// no es aritmética), pero no muestra "lo que sigue debiendo". La única resta
// permitida fuera de la base es la del formulario de cobro (nota técnica 55).
// ============================================================================

const TEXTO_ERROR = 'text-xs text-destructive-strong'
const TEXTO_AYUDA = 'text-xs text-muted-foreground'

export interface PagoFormProps {
  pacienteId: string
  cargoId: string
  onRegistrado: () => void
  onCancelar: () => void
  /** Avisa cuándo hay un envío en curso (para que el contenedor no se cierre a mitad). */
  onOcupadoChange?: (ocupado: boolean) => void
}

type Carga =
  | { clave: string; ok: true; datos: DatosParaPago }
  | { clave: string; ok: false; error: string }

/** Carga la atención y muestra el formulario. Mientras carga, un spinner; si falla, el motivo. */
export function PagoForm(props: PagoFormProps) {
  const { pacienteId, cargoId, onCancelar } = props
  const [intento, setIntento] = useState(0)
  const [carga, setCarga] = useState<Carga | null>(null)
  const clave = `${pacienteId}:${cargoId}:${intento}`

  useEffect(() => {
    let cancelado = false
    datosParaPago(pacienteId, cargoId)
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
  }, [pacienteId, cargoId, clave])

  const actual = carga?.clave === clave ? carga : null

  if (!actual) {
    return (
      <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground" aria-live="polite">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Cargando la atención…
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

  return <FormularioPago {...props} datos={actual.datos} />
}

function FormularioPago({
  datos,
  onRegistrado,
  onCancelar,
  onOcupadoChange,
}: PagoFormProps & { datos: DatosParaPago }) {
  const { atencion, hoy } = datos

  // Viene con todo lo que debe: el caso más común es saldarla.
  const [importe, setImporte] = useState(importeParaInput(atencion.saldo))
  const [medio, setMedio] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [intentado, setIntentado] = useState(false)
  const [errorServidor, setErrorServidor] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const input: PagoFormInput = {
    cargo_id: atencion.cargo_id,
    paciente_id: atencion.paciente_id,
    importe,
    medio_pago: medio,
    // `null` = hoy (lo resuelve la base).
    fecha: datos.puede_elegir_fecha && fecha !== hoy ? fecha : null,
  }

  const errores: Partial<Record<keyof PagoFormInput, string>> = {}
  const validacion = pagoSchema.safeParse(input)
  if (!validacion.success) {
    for (const issue of validacion.error.issues) {
      const campo = issue.path[0] as keyof PagoFormInput
      errores[campo] ??= issue.message
    }
  }
  const lectura = importePagaAhoraSchema.safeParse(importe)
  // No más que lo que debe. Comparar dos importes no es aritmética.
  if (lectura.success && lectura.data > atencion.saldo) {
    errores.importe ??= `No puede ser más que lo que debe (${formatMoneda(atencion.saldo)}).`
  }
  if (datos.puede_elegir_fecha && fecha < atencion.fecha) {
    errores.fecha ??= 'La fecha del pago no puede ser anterior a la de la atención.'
  }
  const hayErrores = Object.keys(errores).length > 0

  const errorImporte = errores.importe ?? null
  const ayudaImporte = errorImporte
    ? errorImporte
    : lectura.success
      ? `Se guarda como ${formatMoneda(lectura.data)}.`
      : 'Ejemplos: 40000, 40.000 o 40.000,50.'

  const errorDe = (campo: keyof PagoFormInput) => (intentado ? errores[campo] : undefined)

  function setOcupado(valor: boolean) {
    setEnviando(valor)
    onOcupadoChange?.(valor)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIntentado(true)
    setErrorServidor(null)
    if (hayErrores) return

    setOcupado(true)
    try {
      const { error } = await registrarPago(input)
      if (error) {
        setErrorServidor(error)
        return
      }
      toast.success('Pago registrado')
      onRegistrado()
    } catch {
      setErrorServidor('No se pudo registrar el pago. Revisá la conexión e intentá de nuevo.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* ── La atención ────────────────────────────────────────── */}
      <div className="space-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2">
        <p className="text-sm font-medium text-foreground">{atencion.concepto}</p>
        <p className={TEXTO_AYUDA}>Atención del {diaCorto(atencion.fecha)}</p>
        <p className="text-sm text-warning-strong">
          Debe <span className="font-semibold tabular-nums">{formatMoneda(atencion.saldo)}</span>
          {atencion.pagado > 0 && (
            <span className="text-muted-foreground"> de {formatMoneda(atencion.importe_paciente)}</span>
          )}
        </p>
      </div>

      {/* ── Paga ahora ─────────────────────────────────────────── */}
      <div className="space-y-2">
        <Label htmlFor="pago-importe">Paga ahora</Label>
        <Input
          id="pago-importe"
          value={importe}
          onChange={(e) => setImporte(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          className="h-10 tabular-nums"
          disabled={enviando}
          aria-invalid={!!errorImporte || undefined}
          aria-describedby="pago-importe-ayuda"
        />
        <p id="pago-importe-ayuda" className={errorImporte ? TEXTO_ERROR : TEXTO_AYUDA}>
          {ayudaImporte}
        </p>
      </div>

      <SelectorMedioPago
        id="pago-medio"
        valor={medio}
        onCambiar={setMedio}
        deshabilitado={enviando}
        error={errorDe('medio_pago')}
      />

      {/* ── Fecha: solo el médico o con "Ver finanzas" ─────────── */}
      {datos.puede_elegir_fecha && (
        <div className="space-y-2">
          <Label htmlFor="pago-fecha">Fecha</Label>
          <Input
            id="pago-fecha"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            min={atencion.fecha}
            max={hoy}
            className="h-10 w-auto"
            disabled={enviando}
            aria-invalid={!!errorDe('fecha') || undefined}
            aria-describedby={errorDe('fecha') ? 'pago-fecha-error' : undefined}
          />
          {errorDe('fecha') && <p id="pago-fecha-error" className={TEXTO_ERROR}>{errorDe('fecha')}</p>}
        </div>
      )}

      {errorServidor && (
        <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
          {errorServidor}
        </p>
      )}
      {intentado && hayErrores && !errorServidor && (
        <p role="alert" className={TEXTO_ERROR}>Revisá los campos marcados.</p>
      )}

      <DialogFooter className="flex-col sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Entra a la caja:{' '}
          <span className="font-semibold tabular-nums text-foreground">
            {lectura.success && !errorImporte ? formatMoneda(lectura.data) : '—'}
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
          <Button type="submit" className="h-10 flex-1 sm:flex-none" disabled={enviando}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Registrar pago
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
