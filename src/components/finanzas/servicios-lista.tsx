'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  PowerOff,
  ReceiptText,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatMoneda } from '@/lib/finanzas/moneda'
import { cambiarEstadoServicio, eliminarServicio } from '@/app/(app)/finanzas/servicios-actions'
import type { Servicio } from '@/types'
import { ServicioFormDialog } from './servicio-form-dialog'

interface Props {
  servicios: Servicio[]
  /** Solo el médico titular crea, edita, desactiva y elimina. */
  esMedico: boolean
  /** La consulta falló: se avisa en vez de mostrar el estado vacío. */
  errorCarga: boolean
}

/** Activos primero; dentro de cada grupo, por nombre. */
function ordenar(servicios: Servicio[]): Servicio[] {
  return [...servicios].sort((a, b) => {
    if (a.activo !== b.activo) return a.activo ? -1 : 1
    return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
  })
}

/**
 * Lista de servicios con su precio. La lista sale de la prop del servidor en cada
 * render (no se copia a un estado): las acciones revalidan la ruta y la prop
 * nueva trae el cambio.
 */
export function ServiciosLista({ servicios, esMedico, errorCarga }: Props) {
  const [editando, setEditando] = useState<Servicio | 'nuevo' | null>(null)
  const [aEliminar, setAEliminar] = useState<Servicio | null>(null)
  const [pendienteId, setPendienteId] = useState<string | null>(null)
  const [eliminando, startEliminar] = useTransition()

  const lista = ordenar(servicios)
  const inactivos = servicios.filter((s) => !s.activo).length

  async function cambiarEstado(servicio: Servicio) {
    setPendienteId(servicio.id)
    try {
      const { error } = await cambiarEstadoServicio(servicio.id, !servicio.activo)
      if (error) toast.error(error)
      else toast.success(servicio.activo ? 'Servicio desactivado' : 'Servicio reactivado')
    } catch {
      toast.error('No se pudo guardar. Revisá la conexión e intentá de nuevo.')
    } finally {
      setPendienteId(null)
    }
  }

  function confirmarEliminar() {
    if (!aEliminar) return
    const servicio = aEliminar
    startEliminar(async () => {
      try {
        const { error } = await eliminarServicio(servicio.id)
        if (error) {
          toast.error(error)
        } else {
          toast.success('Servicio eliminado')
        }
      } catch {
        toast.error('No se pudo eliminar. Revisá la conexión e intentá de nuevo.')
      } finally {
        setAEliminar(null)
      }
    })
  }

  if (errorCarga) {
    return (
      <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
        <p className="text-sm text-warning-strong">
          No se pudieron cargar los servicios. Recargá la página o intentá más tarde.
        </p>
      </div>
    )
  }

  return (
    <>
      {lista.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 border border-dashed rounded-xl bg-card">
          <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-4">
            <ReceiptText className="h-7 w-7 text-muted-foreground" aria-hidden />
          </div>
          <h2 className="text-lg font-semibold">Todavía no hay servicios</h2>
          <p className="text-sm text-muted-foreground mt-1 text-center max-w-sm">
            {esMedico
              ? 'Cargá lo que cobrás —una consulta, un control, una práctica— con su precio. Es la base para registrar cobros más adelante.'
              : 'Acá se ven los servicios del consultorio con su precio. Los carga el titular.'}
          </p>
          {esMedico && (
            <Button className="mt-4" onClick={() => setEditando('nuevo')}>
              <Plus className="h-4 w-4" aria-hidden />
              Crear el primer servicio
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {lista.length === 1 ? '1 servicio' : `${lista.length} servicios`}
              {inactivos > 0 && ` · ${inactivos === 1 ? '1 inactivo' : `${inactivos} inactivos`}`}
            </p>
            {esMedico && (
              <Button onClick={() => setEditando('nuevo')} className="shrink-0">
                <Plus className="h-4 w-4" aria-hidden />
                Nuevo servicio
              </Button>
            )}
          </div>

          <ul className="divide-y divide-border rounded-lg border border-border bg-card overflow-hidden">
            {lista.map((servicio) => {
              const pendiente = pendienteId === servicio.id
              return (
                <li
                  key={servicio.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div
                    className={cn(
                      'min-w-0 flex-1 flex items-center gap-2',
                      !servicio.activo && 'opacity-60'
                    )}
                  >
                    <span className="font-medium text-foreground truncate">{servicio.nombre}</span>
                    {!servicio.activo && (
                      <Badge variant="outline" className="shrink-0">Inactivo</Badge>
                    )}
                  </div>
                  <span
                    className={cn(
                      'shrink-0 tabular-nums text-sm font-medium text-foreground',
                      !servicio.activo && 'opacity-60'
                    )}
                  >
                    {formatMoneda(servicio.precio)}
                  </span>

                  {esMedico && (
                    // `modal={false}`: los ítems abren un Dialog / AlertDialog. Con el menú
                    // modal, Radix puede dejar el `body` sin eventos de puntero al cerrar.
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="shrink-0"
                          disabled={pendiente}
                          aria-label={`Acciones de ${servicio.nombre}`}
                        >
                          {pendiente
                            ? <Loader2 className="animate-spin" aria-hidden />
                            : <MoreHorizontal aria-hidden />}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onSelect={() => setEditando(servicio)}>
                          <Pencil aria-hidden />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => cambiarEstado(servicio)}>
                          {servicio.activo ? <PowerOff aria-hidden /> : <Power aria-hidden />}
                          {servicio.activo ? 'Desactivar' : 'Reactivar'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setAEliminar(servicio)}
                        >
                          <Trash2 aria-hidden />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              )
            })}
          </ul>

          {esMedico && inactivos > 0 && (
            <p className="text-xs text-muted-foreground">
              Un servicio inactivo se conserva, pero no se ofrece al registrar un cobro.
            </p>
          )}
        </div>
      )}

      {esMedico && editando !== null && (
        <ServicioFormDialog
          servicio={editando === 'nuevo' ? null : editando}
          onClose={() => setEditando(null)}
        />
      )}

      <AlertDialog
        open={aEliminar !== null}
        onOpenChange={(abierto) => { if (!abierto && !eliminando) setAEliminar(null) }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive-strong">
              <AlertTriangle className="h-5 w-5" aria-hidden />
              ¿Eliminar este servicio?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se elimina <strong>{aEliminar?.nombre}</strong> de la lista.{' '}
              <strong>Esta acción no se puede deshacer.</strong> Si solo querés dejar de
              ofrecerlo, desactivalo: se conserva y lo podés reactivar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                // Sin esto el diálogo se cierra antes de que termine la acción.
                e.preventDefault()
                confirmarEliminar()
              }}
              disabled={eliminando}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {eliminando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Eliminar servicio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
