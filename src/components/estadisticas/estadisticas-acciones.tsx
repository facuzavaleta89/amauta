'use client'

import { Printer, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useBloquesEstadisticas } from '@/hooks/use-bloques-estadisticas'
import { BLOQUE_LABELS, BLOQUES_ESTADISTICAS } from '@/lib/estadisticas/bloques'

/**
 * "Personalizar" e "Imprimir", en el encabezado de /estadisticas. El contenedor no se
 * imprime (`print:hidden`).
 */
export function EstadisticasAcciones() {
  const { estaVisible, cambiarVisible, mostrarTodo, ocultos } = useBloquesEstadisticas()

  return (
    <div className="flex items-center gap-2 print:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            <SlidersHorizontal aria-hidden />
            Personalizar
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Bloques visibles</DropdownMenuLabel>
          {BLOQUES_ESTADISTICAS.map((id) => (
            <DropdownMenuCheckboxItem
              key={id}
              checked={estaVisible(id)}
              onCheckedChange={(valor) => cambiarVisible(id, valor === true)}
              // Sin esto el menú se cierra en cada tilde: se pueden cambiar varios seguidos.
              onSelect={(e) => e.preventDefault()}
            >
              {BLOQUE_LABELS[id]}
            </DropdownMenuCheckboxItem>
          ))}
          {ocultos.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={mostrarTodo}>Mostrar todo</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Button variant="outline" onClick={() => window.print()}>
        <Printer aria-hidden />
        Imprimir
      </Button>
    </div>
  )
}
