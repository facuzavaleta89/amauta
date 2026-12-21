/**
 * De un catálogo de parámetros a las métricas que se eligen en `/pacientes/[id]/metricas`,
 * y de las mediciones a lo que muestra cada métrica.
 *
 * ⚠ Ninguna función importa el catálogo: lo reciben como argumento, para que mañana se
 * les pueda pasar el de cada profesional.
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos.
 */

import type {
  CatalogoParametros,
  GrupoMetricas,
  Medicion,
  MetricaConDatos,
  MetricaDef,
  ParametroDef,
  SerieMetrica,
} from '@/types'

function aSerie(p: ParametroDef): SerieMetrica {
  return { clave: p.clave, etiqueta: p.etiqueta, unidad: p.unidad, decimales: p.decimales }
}

/**
 * Métricas del catálogo, en orden de catálogo (módulo, y dentro del módulo, el orden de
 * los parámetros).
 *
 * Regla general: todo parámetro graficable es una métrica de una sola serie, SALVO que
 * pertenezca a una compuesta. La compuesta ocupa el lugar de su primer parámetro y lleva
 * solo sus parámetros graficables, en el orden que ella declara.
 */
export function armarMetricas(catalogo: CatalogoParametros): MetricaDef[] {
  const porClave = new Map(catalogo.parametros.map((p) => [p.clave, p]))
  const ordenModulo = new Map(catalogo.modulos.map((m) => [m.id, m.orden]))

  const compuestaDe = new Map<string, CatalogoParametros['compuestas'][number]>()
  for (const c of catalogo.compuestas) {
    for (const clave of c.claves) compuestaDe.set(clave, c)
  }

  const metricas: MetricaDef[] = []
  const compuestasEmitidas = new Set<string>()

  for (const p of catalogo.parametros) {
    if (!p.graficable) continue
    const compuesta = compuestaDe.get(p.clave)
    if (!compuesta) {
      metricas.push({ id: p.clave, etiqueta: p.etiqueta, modulo: p.modulo, series: [aSerie(p)] })
      continue
    }
    if (compuestasEmitidas.has(compuesta.id)) continue
    compuestasEmitidas.add(compuesta.id)
    const miembros = compuesta.claves
      .map((clave) => porClave.get(clave))
      .filter((m): m is ParametroDef => m !== undefined && m.graficable)
    metricas.push({
      id: compuesta.id,
      etiqueta: compuesta.etiqueta,
      modulo: miembros[0].modulo,
      series: miembros.map(aSerie),
    })
  }

  // Orden estable por módulo: si el catálogo no viene agrupado, igual sale agrupado.
  return metricas
    .map((m, i) => ({ m, i }))
    .sort((a, b) =>
      (ordenModulo.get(a.m.modulo) ?? Infinity) - (ordenModulo.get(b.m.modulo) ?? Infinity) || a.i - b.i,
    )
    .map(({ m }) => m)
}

function tieneValor(medicion: Medicion, metrica: MetricaDef): boolean {
  return metrica.series.some((s) => medicion.valores[s.clave] !== undefined)
}

/** Las mediciones con al menos un valor de la métrica, en el orden en que llegan. */
export function medicionesDeMetrica(mediciones: readonly Medicion[], metrica: MetricaDef): Medicion[] {
  return mediciones.filter((m) => tieneValor(m, metrica))
}

/**
 * Las mismas métricas, con la cantidad de mediciones que tienen algún valor de cada una.
 * No descarta las que dan 0: sirve para contar un período sobre la lista del historial.
 */
export function contarRegistros(
  metricas: readonly MetricaDef[],
  mediciones: readonly Medicion[],
): MetricaConDatos[] {
  return metricas.map((m) => ({ ...m, registros: mediciones.filter((med) => tieneValor(med, m)).length }))
}

/** Solo las métricas con al menos un registro, con su cantidad. Conserva el orden. */
export function metricasConDatos(
  metricas: readonly MetricaDef[],
  mediciones: readonly Medicion[],
): MetricaConDatos[] {
  return contarRegistros(metricas, mediciones).filter((m) => m.registros > 0)
}

/** La primera con dos o más registros; si ninguna llega a dos, la primera con uno. */
export function metricaPorDefecto(metricas: readonly MetricaConDatos[]): MetricaConDatos | null {
  return metricas.find((m) => m.registros >= 2) ?? metricas.find((m) => m.registros >= 1) ?? null
}

/**
 * La métrica que se muestra, de la lista del historial (`metricasConDatos` sobre todas
 * las mediciones):
 *  1. la de la URL, si es una de esa lista (aunque no tenga registros en el período);
 *  2. si no, la por defecto según los conteos del PERÍODO (`enPeriodo`, la misma lista
 *     contada con `contarRegistros` sobre las mediciones del período);
 *  3. si en el período no hay ningún registro, la por defecto sobre todo el historial.
 * Sin período, `enPeriodo` es la misma lista y los pasos 2 y 3 coinciden.
 */
export function resolverMetrica(
  historial: readonly MetricaConDatos[],
  id: string | undefined,
  enPeriodo: readonly MetricaConDatos[] = historial,
): MetricaConDatos | null {
  const pedida = historial.find((m) => m.id === id)
  if (pedida) return pedida
  const idPorDefecto = (metricaPorDefecto(enPeriodo) ?? metricaPorDefecto(historial))?.id
  return historial.find((m) => m.id === idPorDefecto) ?? null
}

/** Agrupa por módulo, en el orden de los módulos del catálogo. Omite los grupos vacíos. */
export function agruparPorModulo(
  metricas: readonly MetricaConDatos[],
  catalogo: Pick<CatalogoParametros, 'modulos'>,
): GrupoMetricas[] {
  return [...catalogo.modulos]
    .sort((a, b) => a.orden - b.orden)
    .map((modulo) => ({
      modulo: { id: modulo.id, etiqueta: modulo.etiqueta },
      metricas: metricas.filter((m) => m.modulo === modulo.id),
    }))
    .filter((g) => g.metricas.length > 0)
}

export interface PuntoSerie {
  valor: number
  fecha: string
}

export interface ResumenSerie {
  serie: SerieMetrica
  cantidad: number
  ultimo: PuntoSerie
  /** Solo si hay dos o más valores. */
  primero: PuntoSerie | null
}

/**
 * Último valor y primer valor de una serie. Las mediciones tienen que venir en orden
 * ascendente de fecha (como las devuelve la página). `null` si la serie no tiene valores.
 */
export function resumenSerie(mediciones: readonly Medicion[], serie: SerieMetrica): ResumenSerie | null {
  const puntos: PuntoSerie[] = []
  for (const m of mediciones) {
    const valor = m.valores[serie.clave]
    if (valor !== undefined) puntos.push({ valor, fecha: m.fecha })
  }
  if (puntos.length === 0) return null
  return {
    serie,
    cantidad: puntos.length,
    ultimo: puntos[puntos.length - 1],
    primero: puntos.length >= 2 ? puntos[0] : null,
  }
}
