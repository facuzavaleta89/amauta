'use client'

import { useEffect, useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { PacienteBusqueda } from '@/types'

/** Lo que devuelve el buscador al elegir: alcanza con el id y el nombre. */
export interface PacienteElegido {
  id: string
  nombre_completo: string
}

interface Props {
  onElegir: (paciente: PacienteElegido) => void
}

/** Mínimo de caracteres para buscar: el mismo que el buscador del turnero. */
const MINIMO = 3

type Estado =
  | { tipo: 'inactivo' }
  | { tipo: 'buscando' }
  | { tipo: 'resultados'; pacientes: PacienteBusqueda[] }
  | { tipo: 'error'; mensaje: string }

/**
 * Buscador de pacientes por nombre o DNI, con `GET /api/pacientes?q=` (que exige
 * `ver_pacientes` y no devuelve archivados).
 *
 * ⚠ Hoy el buscador está escrito TRES veces más, cada uno a su manera
 * (`turnero/turno-form.tsx`, `pedidos/pedido-form.tsx` y
 * `certificados/certificado-form.tsx`). Este nació para el diálogo de cobro y
 * SOLO se usa ahí: unificar los otros tres es otra tarea.
 *
 * Una búsqueda que FALLA no se muestra como "sin resultados" (lección del
 * turnero): el error se dice tal cual.
 */
export function BuscadorPacientes({ onElegir }: Props) {
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState<Estado>({ tipo: 'inactivo' })

  const termino = texto.trim()
  const buscable = termino.length >= MINIMO

  useEffect(() => {
    if (!buscable) return
    // `cancelado`: si el usuario sigue tecleando mientras un fetch ya salió, esa
    // respuesta no debe pisar la de una búsqueda más nueva.
    let cancelado = false
    const espera = setTimeout(async () => {
      setEstado({ tipo: 'buscando' })
      try {
        const res = await fetch(`/api/pacientes?q=${encodeURIComponent(termino)}`)
        const cuerpo: { data?: PacienteBusqueda[]; error?: string } = await res
          .json()
          .catch(() => ({}))
        if (cancelado) return
        if (!res.ok) {
          setEstado({ tipo: 'error', mensaje: cuerpo.error || 'No se pudo buscar pacientes.' })
          return
        }
        setEstado({ tipo: 'resultados', pacientes: cuerpo.data ?? [] })
      } catch {
        if (!cancelado) {
          setEstado({ tipo: 'error', mensaje: 'No se pudo buscar. Revisá la conexión e intentá de nuevo.' })
        }
      }
    }, 400)
    return () => {
      cancelado = true
      clearTimeout(espera)
    }
  }, [termino, buscable])

  // Con menos de 3 letras no se muestra nada de una búsqueda anterior.
  const visible: Estado = buscable ? estado : { tipo: 'inactivo' }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="cobro-buscar-paciente">Paciente</Label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="cobro-buscar-paciente"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por nombre o DNI"
            autoComplete="off"
            className="h-10 pl-8"
            aria-describedby="cobro-buscar-ayuda"
          />
        </div>
        <p id="cobro-buscar-ayuda" className="text-xs text-muted-foreground">
          Escribí al menos {MINIMO} letras o números. No aparecen los pacientes archivados.
        </p>
      </div>

      <div aria-live="polite">
        {visible.tipo === 'buscando' && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Buscando…
          </p>
        )}
        {visible.tipo === 'error' && (
          <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive-strong">
            {visible.mensaje}
          </p>
        )}
        {visible.tipo === 'resultados' && visible.pacientes.length === 0 && (
          <p className="text-sm text-muted-foreground">No se encontraron pacientes.</p>
        )}
        {visible.tipo === 'resultados' && visible.pacientes.length > 0 && (
          <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {visible.pacientes.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onElegir({ id: p.id, nombre_completo: p.nombre_completo })}
                  className="flex min-h-10 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                >
                  <span className="min-w-0 truncate font-medium text-foreground">{p.nombre_completo}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">DNI {p.dni || 'S/N'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
