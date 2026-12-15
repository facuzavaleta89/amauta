import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { EstadisticasConsultorio } from '@/types'
import { ListaBarras } from './lista-barras'

export function PacientesResumen({ datos }: { datos: EstadisticasConsultorio }) {
  const p = datos.pacientes

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Pacientes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-medium text-foreground">Nuevos y recurrentes</h3>
            <p className="text-xs text-muted-foreground">
              Nuevo: su primera consulta finalizada fue en este período.
            </p>
          </div>
          <ListaBarras
            total={p.atendidos}
            filas={[
              { clave: 'nuevos', etiqueta: 'Nuevos', cantidad: p.nuevos },
              { clave: 'recurrentes', etiqueta: 'Recurrentes', cantidad: p.recurrentes },
            ]}
          />
        </section>
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-medium text-foreground">Cuántas veces se atendieron</h3>
            <p className="text-xs text-muted-foreground">
              Todas sus consultas finalizadas hasta el final del período.
            </p>
          </div>
          <ListaBarras
            total={p.atendidos}
            filas={[
              { clave: 'una-vez', etiqueta: 'Una vez', cantidad: p.una_vez },
              { clave: 'mas-de-una', etiqueta: 'Más de una vez', cantidad: p.mas_de_una },
            ]}
          />
        </section>
      </CardContent>
    </Card>
  )
}
