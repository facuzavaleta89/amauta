/**
 * Catálogo de parámetros clínicos: QUÉ se mide, en qué unidad, con qué rango de carga y
 * cómo se agrupa. Hoy hay uno solo, el del consultorio de diabetología.
 *
 * ⚠ Es el ÚNICO lugar del repo (junto con el resto de `lib/parametros/`) que nombra
 * parámetros concretos. Páginas y componentes recorren el catálogo; las funciones de
 * `metricas.ts` y `mediciones.ts` lo reciben como ARGUMENTO, para que mañana se les pueda
 * pasar el catálogo de otro profesional sin tocarlas.
 *
 * Módulo NEUTRO: sin imports de servidor, de React ni de íconos. Lo consumen Server
 * Components, Client Components y el schema de Zod de la consulta.
 */

import type {
  CatalogoParametros,
  MetricaCompuestaDef,
  ModuloParametros,
  ParametroDef,
  RangoCarga,
} from '@/types'

export const MODULOS = [
  { id: 'vitales', etiqueta: 'Signos vitales y antropometría', orden: 1 },
  { id: 'metabolico', etiqueta: 'Metabólico', orden: 2 },
] as const satisfies readonly ModuloParametros[]

/**
 * ⚠ Los `rango` son la validación con la que se GUARDAN consultas reales: los lee
 * `consulta.schema.ts`. Cambiar uno cambia qué acepta el formulario.
 *
 * El orden del array es el orden de presentación dentro de cada módulo.
 */
export const PARAMETROS = [
  // ── Signos vitales y antropometría ──────────────────────────────────────────
  {
    clave: 'peso_kg', modulo: 'vitales', etiqueta: 'Peso', unidad: 'kg', decimales: 1,
    rango: { min: 1, max: 400 }, graficable: true,
    origen: { tipo: 'columna', columna: 'peso_kg' },
  },
  {
    clave: 'talla_cm', modulo: 'vitales', etiqueta: 'Talla', unidad: 'cm', decimales: 1,
    rango: { min: 30, max: 250 }, graficable: false,
    origen: { tipo: 'columna', columna: 'talla_cm' },
  },
  {
    // Peso y talla de la MISMA consulta. Ver `calculos.ts`.
    clave: 'imc', modulo: 'vitales', etiqueta: 'IMC', unidad: 'kg/m²', decimales: 1,
    rango: null, graficable: true,
    origen: { tipo: 'calculado', formula: 'imc', entradas: ['peso_kg', 'talla_cm'] },
  },
  {
    clave: 'ta_sistolica', modulo: 'vitales', etiqueta: 'TA sistólica', unidad: 'mmHg', decimales: 0,
    rango: { min: 50, max: 300 }, graficable: true,
    origen: { tipo: 'columna', columna: 'ta_sistolica' },
  },
  {
    clave: 'ta_diastolica', modulo: 'vitales', etiqueta: 'TA diastólica', unidad: 'mmHg', decimales: 0,
    rango: { min: 20, max: 200 }, graficable: true,
    origen: { tipo: 'columna', columna: 'ta_diastolica' },
  },
  {
    clave: 'frecuencia_cardiaca', modulo: 'vitales', etiqueta: 'Frecuencia cardíaca', unidad: 'lpm', decimales: 0,
    rango: { min: 20, max: 300 }, graficable: true,
    origen: { tipo: 'columna', columna: 'frecuencia_cardiaca' },
  },
  {
    clave: 'temperatura', modulo: 'vitales', etiqueta: 'Temperatura', unidad: '°C', decimales: 1,
    rango: { min: 30, max: 45 }, graficable: false,
    origen: { tipo: 'columna', columna: 'temperatura' },
  },

  // ── Metabólico ──────────────────────────────────────────────────────────────
  {
    clave: 'glucemia_ayunas', modulo: 'metabolico', etiqueta: 'Glucemia en ayunas', unidad: 'mg/dL', decimales: 0,
    rango: { min: 10, max: 1000 }, graficable: true,
    origen: { tipo: 'columna', columna: 'glucemia_ayunas' },
  },
  {
    clave: 'glucemia_postprandial', modulo: 'metabolico', etiqueta: 'Glucemia postprandial', unidad: 'mg/dL', decimales: 0,
    rango: { min: 10, max: 1000 }, graficable: true,
    origen: { tipo: 'columna', columna: 'glucemia_postprandial' },
  },
  {
    clave: 'hba1c', modulo: 'metabolico', etiqueta: 'HbA1c', unidad: '%', decimales: 1,
    rango: { min: 2, max: 20 }, graficable: true,
    origen: { tipo: 'columna', columna: 'hba1c' },
  },
  {
    clave: 'trigliceridos', modulo: 'metabolico', etiqueta: 'Triglicéridos', unidad: 'mg/dL', decimales: 0,
    rango: { min: 10, max: 3000 }, graficable: true,
    origen: { tipo: 'columna', columna: 'trigliceridos' },
  },
  {
    clave: 'colesterol_ldl', modulo: 'metabolico', etiqueta: 'Colesterol LDL', unidad: 'mg/dL', decimales: 0,
    rango: { min: 10, max: 1000 }, graficable: true,
    origen: { tipo: 'columna', columna: 'colesterol_ldl' },
  },
  {
    clave: 'colesterol_hdl', modulo: 'metabolico', etiqueta: 'Colesterol HDL', unidad: 'mg/dL', decimales: 0,
    rango: { min: 5, max: 200 }, graficable: true,
    origen: { tipo: 'columna', columna: 'colesterol_hdl' },
  },
] as const satisfies readonly ParametroDef[]

/**
 * Métricas de varias series. Todo parámetro graficable que NO esté acá es una métrica por
 * sí solo (`armarMetricas`), así que un parámetro nuevo aparece en el selector sin tocar
 * esta lista.
 */
export const COMPUESTAS = [
  { id: 'presion_arterial', etiqueta: 'Presión arterial', claves: ['ta_sistolica', 'ta_diastolica'] },
  { id: 'glucemia', etiqueta: 'Glucemia', claves: ['glucemia_ayunas', 'glucemia_postprandial'] },
  { id: 'colesterol', etiqueta: 'Colesterol', claves: ['colesterol_ldl', 'colesterol_hdl'] },
] as const satisfies readonly MetricaCompuestaDef[]

/** El catálogo vigente, armado. Es lo que la página le pasa a las funciones de métricas. */
export const CATALOGO_PARAMETROS: CatalogoParametros = {
  modulos: MODULOS,
  parametros: PARAMETROS,
  compuestas: COMPUESTAS,
}

/** Claves del catálogo que tienen rango de carga (los calculados no tienen). */
export type ClaveConRango = Extract<(typeof PARAMETROS)[number], { rango: RangoCarga }>['clave']

/**
 * Rango de carga de un parámetro del catálogo vigente. La firma solo acepta claves que
 * tienen rango, así que el `throw` es inalcanzable mientras compile.
 */
export function rangoDeCarga(clave: ClaveConRango): RangoCarga {
  const parametro = PARAMETROS.find((p) => p.clave === clave)
  if (!parametro?.rango) throw new Error(`Parámetro sin rango de carga: ${clave}`)
  return parametro.rango
}

/**
 * Problemas de consistencia de un catálogo: claves o ids repetidos, módulos inexistentes,
 * compuestas o entradas que apuntan a claves que no existen. No corre en producción: lo
 * usan las pruebas, y va a hacer falta cuando un catálogo venga de datos y no del código.
 */
export function validarCatalogo(catalogo: CatalogoParametros): string[] {
  const problemas: string[] = []
  const claves = new Set<string>()
  const modulos = new Set(catalogo.modulos.map((m) => m.id))

  for (const p of catalogo.parametros) {
    if (claves.has(p.clave)) problemas.push(`Clave repetida: ${p.clave}`)
    claves.add(p.clave)
    if (!modulos.has(p.modulo)) problemas.push(`${p.clave}: módulo inexistente ${p.modulo}`)
    if (p.rango && p.rango.min > p.rango.max) problemas.push(`${p.clave}: rango invertido`)
  }
  for (const p of catalogo.parametros) {
    if (p.origen.tipo === 'calculado') {
      for (const e of p.origen.entradas) {
        if (!claves.has(e)) problemas.push(`${p.clave}: entrada inexistente ${e}`)
      }
    }
  }
  const idsMetricas = new Set<string>()
  for (const c of catalogo.compuestas) {
    if (claves.has(c.id) || idsMetricas.has(c.id)) problemas.push(`Id de compuesta repetido: ${c.id}`)
    idsMetricas.add(c.id)
    for (const k of c.claves) {
      if (!claves.has(k)) problemas.push(`${c.id}: clave inexistente ${k}`)
    }
  }
  return problemas
}
