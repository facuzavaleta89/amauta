import { redirect } from 'next/navigation'

// Por ahora la sección tiene una sola pantalla. En la rama que viene `/finanzas`
// pasa a ser la caja del día; hasta entonces, lleva a la lista de servicios
// (que hace su propia guarda de permisos).
export default function FinanzasPage() {
  redirect('/finanzas/servicios')
}
