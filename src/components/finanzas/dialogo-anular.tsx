'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Ban, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { MOTIVO_MAX, motivoAnulacionSchema } from '@/lib/validations/cobro.schema'

interface DialogoAnularProps {
  /** "¿Anular este cobro?" */
  titulo: string
  /** Qué se anula y qué pasa después. Termina en "no se puede deshacer". */
  descripcion: React.ReactNode
  /** Texto del botón destructivo: "Anular cobro". */
  etiquetaAccion: string
  /** Aviso al terminar bien: "Cobro anulado". */
  mensajeExito: string
  /** Llama a la acción de servidor. El error que devuelva queda dentro del diálogo. */
  onConfirmar: (motivo: string) => Promise<{ error: string | null }>
  onClose: () => void
}

/**
 * Confirmación de una anulación de Finanzas (un cobro o una atención): el molde
 * destructivo de la app más un campo Motivo obligatorio. Lo comparten la caja y
 * la cuenta del paciente.
 *
 * Se monta solo mientras está abierto: cada apertura arranca con el motivo vacío.
 * No se cierra mientras se envía.
 */
export function DialogoAnular({
  titulo,
  descripcion,
  etiquetaAccion,
  mensajeExito,
  onConfirmar,
  onClose,
}: DialogoAnularProps) {
  const [motivo, setMotivo] = useState('')
  const [tocado, setTocado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [anulando, setAnulando] = useState(false)

  const lectura = motivoAnulacionSchema.safeParse(motivo)
  const errorMotivo = tocado && !lectura.success ? lectura.error.issues[0].message : null

  async function confirmar() {
    setTocado(true)
    if (!lectura.success) return
    setAnulando(true)
    setError(null)
    try {
      const { error: err } = await onConfirmar(motivo)
      if (err) {
        setError(err)
        return
      }
      toast.success(mensajeExito)
      onClose()
    } catch {
      setError('No se pudo anular. Revisá la conexión e intentá de nuevo.')
    } finally {
      setAnulando(false)
    }
  }

  return (
    <AlertDialog open onOpenChange={(abierto) => { if (!abierto && !anulando) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive-strong">
            <AlertTriangle className="h-5 w-5" aria-hidden />
            {titulo}
          </AlertDialogTitle>
          <AlertDialogDescription>{descripcion}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <Label htmlFor="anular-motivo">Motivo</Label>
          <Textarea
            id="anular-motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            onBlur={() => setTocado(true)}
            maxLength={MOTIVO_MAX}
            rows={2}
            className="resize-none"
            placeholder="Por ejemplo, se cargó dos veces"
            disabled={anulando}
            aria-invalid={!!errorMotivo || undefined}
            aria-describedby={errorMotivo ? 'anular-motivo-error' : undefined}
          />
          {errorMotivo && (
            <p id="anular-motivo-error" className="text-xs text-destructive-strong">{errorMotivo}</p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={anulando} className="h-10">Volver</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              // Sin esto el diálogo se cierra antes de que termine la acción.
              e.preventDefault()
              confirmar()
            }}
            disabled={anulando}
            className="h-10 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {anulando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {etiquetaAccion}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** "Anular": botón de texto en el color destructivo, en la fila (caja y cuenta). */
export function BotonAnular({ onClick, etiqueta = 'Anular' }: { onClick: () => void; etiqueta?: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-10 gap-1.5 text-destructive-strong hover:bg-destructive/10 hover:text-destructive-strong md:h-7"
      onClick={onClick}
    >
      <Ban aria-hidden />
      {etiqueta}
    </Button>
  )
}
