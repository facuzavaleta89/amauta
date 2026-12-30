'use client'

import { useState } from 'react'
import { Wallet } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PagoForm } from './pago-form'

interface PagoDialogProps {
  pacienteId: string
  cargoId: string
  onClose: () => void
}

/**
 * Diálogo de pago de una atención pendiente: envuelve `PagoForm`. Se monta SOLO
 * mientras está abierto (cada apertura arranca limpia) y no se cierra mientras
 * se envía. Lo usan la caja ("Sin cobrar") y la cuenta del paciente.
 */
export function PagoDialog({ pacienteId, cargoId, onClose }: PagoDialogProps) {
  const [ocupado, setOcupado] = useState(false)

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto && !ocupado) onClose() }}>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Wallet className="h-4 w-4 text-primary" aria-hidden />
            </div>
            <div>
              <DialogTitle>Registrar pago</DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">
                El pago se aplica a esta atención y entra a la caja del día.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <PagoForm
          pacienteId={pacienteId}
          cargoId={cargoId}
          onRegistrado={onClose}
          onCancelar={onClose}
          onOcupadoChange={setOcupado}
        />
      </DialogContent>
    </Dialog>
  )
}
