'use client'

import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { BuscadorPacientes, type PacienteElegido } from './buscador-pacientes'
import { CobroForm } from './cobro-form'

interface CobroDialogProps {
  /** Paciente ya elegido (desde la ficha). Sin él, primero se busca (desde la caja). */
  pacienteId?: string
  /** Día con el que arranca el campo Fecha, si el usuario puede elegirla. */
  fechaInicial?: string | null
  /** El aviso de deuda lleva "Ver cuenta"; se apaga desde la propia cuenta. */
  enlaceCuenta?: boolean
  onClose: () => void
}

/**
 * Diálogo de cobro: envuelve `CobroForm`. Se monta SOLO mientras está abierto, así
 * cada apertura arranca limpia (mismo criterio que `ServicioFormDialog`).
 *
 * Desde la caja no hay paciente: hay un paso previo de búsqueda, y ya en el
 * formulario se puede volver a cambiarlo. Es un cambio de paso dentro del mismo
 * `DialogContent`, no un segundo Dialog.
 */
export function CobroDialog({ pacienteId, fechaInicial = null, enlaceCuenta = true, onClose }: CobroDialogProps) {
  const conBusqueda = !pacienteId
  const [elegido, setElegido] = useState<PacienteElegido | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const idPaciente = pacienteId ?? elegido?.id ?? null

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto && !ocupado) onClose() }}>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Wallet className="h-4 w-4 text-primary" aria-hidden />
            </div>
            <div>
              <DialogTitle>Registrar cobro</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">
                {idPaciente
                  ? 'Se registra la atención y, si paga algo ahora, el cobro.'
                  : 'Buscá al paciente al que le vas a cobrar.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {idPaciente ? (
          <CobroForm
            key={idPaciente}
            pacienteId={idPaciente}
            fechaInicial={fechaInicial}
            onRegistrado={onClose}
            onCancelar={onClose}
            onCambiarPaciente={conBusqueda ? () => setElegido(null) : undefined}
            onOcupadoChange={setOcupado}
            enlaceCuenta={enlaceCuenta}
          />
        ) : (
          <>
            <BuscadorPacientes onElegir={setElegido} />
            <DialogFooter>
              <Button type="button" variant="outline" className="h-10" onClick={onClose}>
                Cancelar
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

interface BotonCobrarProps {
  /** Sin paciente, el diálogo arranca con la búsqueda. */
  pacienteId?: string
  fechaInicial?: string | null
  etiqueta?: string
  variant?: 'default' | 'outline'
  /** Se dibuja apagado, con el motivo en el `title`. */
  motivoDeshabilitado?: string | null
  /** El aviso de deuda lleva "Ver cuenta"; se apaga desde la propia cuenta. */
  enlaceCuenta?: boolean
}

/**
 * Botón que abre el diálogo de cobro. Client Component para poder usarlo desde
 * páginas de servidor (la caja y la ficha del paciente).
 *
 * Es solo comodidad: quien decide si se puede cobrar es `registrar_cargo`.
 */
export function BotonCobrar({
  pacienteId,
  fechaInicial = null,
  etiqueta = 'Cobrar',
  variant = 'outline',
  motivoDeshabilitado = null,
  enlaceCuenta = true,
}: BotonCobrarProps) {
  const [abierto, setAbierto] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant={variant}
        className="gap-2"
        disabled={!!motivoDeshabilitado}
        title={motivoDeshabilitado ?? undefined}
        onClick={() => setAbierto(true)}
      >
        <Wallet className="h-4 w-4" aria-hidden />
        {etiqueta}
      </Button>
      {abierto && (
        <CobroDialog
          pacienteId={pacienteId}
          fechaInicial={fechaInicial}
          enlaceCuenta={enlaceCuenta}
          onClose={() => setAbierto(false)}
        />
      )}
    </>
  )
}
