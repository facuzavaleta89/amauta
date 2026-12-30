'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatMoneda, importeParaInput } from '@/lib/finanzas/moneda'
import { SERVICIO_NOMBRE_MAX, importeSchema } from '@/lib/validations/servicio.schema'
import { actualizarServicio, crearServicio } from '@/app/(app)/finanzas/servicios-actions'
import type { Servicio } from '@/types'

interface Props {
  /** `null` = servicio nuevo. */
  servicio: Servicio | null
  onClose: () => void
}

/**
 * Alta y edición de un servicio (nombre y precio). Se monta solo cuando está
 * abierto, así cada apertura arranca con el estado limpio.
 *
 * El precio se lee con el mismo `importeSchema` que valida el servidor: debajo
 * del campo se muestra cómo va a quedar guardado, o por qué no es válido,
 * antes de enviar. La validación que manda es la del servidor.
 */
export function ServicioFormDialog({ servicio, onClose }: Props) {
  const esNuevo = servicio === null
  const [nombre, setNombre] = useState(servicio?.nombre ?? '')
  const [precio, setPrecio] = useState(servicio ? importeParaInput(servicio.precio) : '')
  const [precioTocado, setPrecioTocado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const lectura = importeSchema.safeParse(precio)
  const ayudaPrecio = lectura.success
    ? `Se guarda como ${formatMoneda(lectura.data)}.`
    : precioTocado || precio !== ''
      ? lectura.error.issues[0].message
      : 'Ejemplos: 40000, 40.000 o 40.000,50.'
  const precioInvalido = !lectura.success && (precioTocado || precio !== '')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPrecioTocado(true)
    if (!nombre.trim() || !lectura.success) return

    setGuardando(true)
    setError(null)
    try {
      const datos = { nombre, precio }
      const { error: err } = esNuevo
        ? await crearServicio(datos)
        : await actualizarServicio(servicio.id, datos)
      if (err) {
        setError(err)
        return
      }
      toast.success(esNuevo ? 'Servicio creado' : 'Servicio guardado')
      onClose()
    } catch {
      setError('No se pudo guardar. Revisá la conexión e intentá de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto && !guardando) onClose() }}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{esNuevo ? 'Nuevo servicio' : 'Editar servicio'}</DialogTitle>
          <DialogDescription>
            {esNuevo
              ? 'Por ejemplo, una consulta, un control o una práctica, con lo que cobrás por ella.'
              : 'El precio nuevo vale desde ahora.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="servicio-nombre">Nombre</Label>
            <Input
              id="servicio-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={SERVICIO_NOMBRE_MAX}
              autoComplete="off"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="servicio-precio">Precio</Label>
            <Input
              id="servicio-precio"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              onBlur={() => setPrecioTocado(true)}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={precioInvalido || undefined}
              aria-describedby="servicio-precio-ayuda"
              required
            />
            <p
              id="servicio-precio-ayuda"
              className={precioInvalido ? 'text-xs text-destructive-strong' : 'text-xs text-muted-foreground'}
            >
              {ayudaPrecio}
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={guardando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando || !nombre.trim() || !lectura.success}>
              {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {esNuevo ? 'Crear servicio' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
