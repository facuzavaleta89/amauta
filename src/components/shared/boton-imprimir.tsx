'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Botón "Imprimir" de las páginas imprimibles (`data-pagina-imprimible`, nota técnica 48).
 * Solo abre el diálogo del navegador: lo que sale en el papel lo deciden las reglas de
 * impresión de `globals.css` y las clases `print:` de la página, igual que con Ctrl+P.
 *
 * ⚠ No se oculta a sí mismo al imprimir: lo hace el contenedor de acciones de cada página
 * (`print:hidden`), que ya agrupa los botones que no salen en el papel.
 */
export function BotonImprimir() {
  return (
    <Button variant="outline" onClick={() => window.print()}>
      <Printer aria-hidden />
      Imprimir
    </Button>
  )
}
