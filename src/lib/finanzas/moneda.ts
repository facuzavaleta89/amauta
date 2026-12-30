// ============================================================================
// moneda.ts — Casa ÚNICA de la moneda y de los importes en la app.
// ----------------------------------------------------------------------------
// Módulo NEUTRO y PURO (sin servidor, sin React, sin I/O): lo usan Server
// Components, Client Components y los schemas de Zod.
//
// ── LA MONEDA ES UN DATO ────────────────────────────────────────────────────
// Hoy, peso argentino con formato es-AR, porque es el único consultorio real.
// Pero la app va camino a otras profesiones y quizás otros países: nadie fuera
// de este archivo escribe "ARS", "es-AR", "$", el punto de miles ni la coma
// decimal. Cuando la moneda sea de cada profesional, cambia de dónde sale
// `MONEDA`, no los que la usan.
//
// ── SIN ARITMÉTICA DE IMPORTES EN JAVASCRIPT ────────────────────────────────
// ⚠ Este módulo convierte texto ↔ número y formatea. Nadie debería sumar,
// restar ni multiplicar importes con `number` en JS: 0.1 + 0.2 no da 0.3. Los
// totales y los saldos se calculan EN LA BASE (numeric, que es decimal exacto),
// igual que las estadísticas (nota técnica 46).
//
// ÚNICA EXCEPCIÓN: `restarImportesParaMostrar`, para el "Queda debiendo" del
// formulario de cobro, que se muestra antes de guardar. Resta en centavos
// enteros (exacto para importes de dos decimales) y es SOLO para mostrar: lo
// que se guarda lo calcula la base. No agregar otra.
//
// ── POR QUÉ ALCANZA UN `number` PARA GUARDAR UN IMPORTE ─────────────────────
// Un importe con 2 decimales como máximo y hasta 12 dígitos (lo que entra en
// `numeric(12,2)`) tiene menos de 15 cifras significativas, así que el `number`
// de JS lo representa sin ambigüedad y `JSON.stringify` lo serializa con su
// escritura decimal exacta ("40000.5"). Postgres lo recibe como numeric.
// ============================================================================

/** La moneda de la app, como datos. Un solo lugar. */
export const MONEDA = {
  /** Código ISO 4217. */
  codigo: 'ARS',
  /** Locale con el que se formatea. */
  locale: 'es-AR',
  /** Símbolo que se acepta (opcional) al principio de un importe tipeado. */
  simbolo: '$',
  /** Separador de miles de este formato. */
  separadorMiles: '.',
  /** Separador decimal de este formato. */
  separadorDecimal: ',',
} as const

/** Decimales que admite un importe. Va atado al `numeric(12,2)` de la base. */
export const DECIMALES_IMPORTE = 2

/**
 * El mayor importe que entra en `numeric(12,2)`: 10 dígitos enteros y 2
 * decimales. ⚠ Si cambia la precisión de la columna, cambia esto.
 */
export const IMPORTE_MAXIMO = 9_999_999_999.99

const formatoConCentavos = new Intl.NumberFormat(MONEDA.locale, {
  style: 'currency',
  currency: MONEDA.codigo,
  minimumFractionDigits: DECIMALES_IMPORTE,
  maximumFractionDigits: DECIMALES_IMPORTE,
})

const formatoSinCentavos = new Intl.NumberFormat(MONEDA.locale, {
  style: 'currency',
  currency: MONEDA.codigo,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/**
 * Importe para mostrar: "$ 40.000,50", o "$ 40.000" si no tiene centavos.
 *
 * Decisión: un importe redondo no muestra ",00" (los aranceles casi siempre lo
 * son y se leen mejor así); si tiene centavos, van siempre los dos dígitos
 * ("$ 40.000,50", nunca "$ 40.000,5").
 *
 * ⚠ Entre el símbolo y el número va el espacio que pone `Intl` (un espacio duro,
 * U+00A0), para que no se separen en dos renglones.
 */
export function formatMoneda(importe: number): string {
  const centavos = Math.round(importe * 100)
  return centavos % 100 === 0
    ? formatoSinCentavos.format(centavos / 100)
    : formatoConCentavos.format(importe)
}

/**
 * Lee un importe tipeado. Devuelve un número con 2 decimales como máximo, o
 * `null` si el texto no es un importe.
 *
 * Acepta: "40000", "40.000", "40.000,5", "40.000,50", "40000,50", "40000.50",
 * espacios en cualquier lugar y el símbolo de la moneda al principio
 * ("$ 40.000"). No acepta signo: un importe negativo no es un importe.
 *
 * Cómo se desambigua el punto (formato es-AR):
 * · Con punto Y coma: el punto es de miles y la coma, decimal ("1.500,25").
 *   Al revés ("1,500.25", formato inglés) es `null`: no se adivina.
 * · Solo coma: es decimal ("1500,5"). Más de una coma, `null`.
 * · Solo puntos:
 *   - si cada punto va seguido de exactamente 3 dígitos, son de MILES:
 *     "1.500" → 1500 y "1.500.000" → 1500000. Es lo que significa en es-AR;
 *   - si hay UN punto seguido de 1 o 2 dígitos, es DECIMAL: "40000.50" → 40000.5
 *     (alguien que tipea con el teclado numérico o pega de otro lado);
 *   - cualquier otra cosa ("1.5000", "1.50.000") es `null`.
 * · Los grupos de miles se validan: el primero de 1 a 3 dígitos y los demás de
 *   exactamente 3 ("40.00,5" es `null`).
 * · Más de 2 decimales es `null`, no se redondea: "1,505" no es 1,50 ni 1505
 *   (en formato inglés sería mil quinientos cinco; mejor no adivinar).
 *
 * No aplica el tope de `numeric(12,2)`: eso lo hace la validación
 * (`IMPORTE_MAXIMO`), que puede decir por qué no.
 */
export function parseImporte(texto: string): number | null {
  // Fuera espacios de todo tipo (incluido el duro que pone `formatMoneda`).
  let t = texto.replace(/\s/g, '')
  if (t.startsWith(MONEDA.simbolo)) t = t.slice(MONEDA.simbolo.length)
  if (t === '') return null

  const miles = MONEDA.separadorMiles
  const decimal = MONEDA.separadorDecimal
  // Solo dígitos y los dos separadores.
  if (![...t].every((c) => (c >= '0' && c <= '9') || c === miles || c === decimal)) {
    return null
  }

  let entera: string
  let fraccion = ''

  const partesDecimal = t.split(decimal)
  if (partesDecimal.length > 2) return null

  if (partesDecimal.length === 2) {
    // Hay separador decimal: lo de la izquierda puede llevar separadores de miles.
    ;[entera, fraccion] = partesDecimal
    if (fraccion === '') return null
  } else {
    // Sin separador decimal. Si hay UN separador de miles seguido de 1 o 2
    // dígitos, se lee como punto decimal ("40000.50").
    const grupos = t.split(miles)
    const ultimo = grupos[grupos.length - 1]
    if (grupos.length === 2 && ultimo.length >= 1 && ultimo.length <= DECIMALES_IMPORTE) {
      ;[entera, fraccion] = grupos
    } else {
      entera = t
    }
  }

  if (fraccion.length > DECIMALES_IMPORTE) return null
  if (!/^\d*$/.test(fraccion)) return null

  // Parte entera: dígitos solos, o grupos de miles bien formados.
  if (entera.includes(miles)) {
    const grupos = entera.split(miles)
    const [primero, ...resto] = grupos
    if (!/^\d{1,3}$/.test(primero) || !resto.every((g) => /^\d{3}$/.test(g))) return null
    entera = grupos.join('')
  }
  if (!/^\d+$/.test(entera)) return null

  const valor = Number(fraccion ? `${entera}.${fraccion}` : entera)
  return Number.isFinite(valor) ? valor : null
}

/**
 * ¿El número tiene 2 decimales como máximo? Se mira su escritura decimal
 * (`String`), no `valor * 100`, que con importes grandes arrastra error de
 * punto flotante. Hasta `IMPORTE_MAXIMO` `String` nunca usa notación exponencial.
 */
export function tieneDecimalesValidos(valor: number): boolean {
  return /^\d+(\.\d{1,2})?$/.test(String(valor))
}

/**
 * Valor para precargar un campo de importe al editar: "40000,5" → sin separador
 * de miles, con la coma decimal del formato. `parseImporte` lo lee de vuelta.
 */
export function importeParaInput(importe: number): string {
  return String(importe).replace('.', MONEDA.separadorDecimal)
}

/**
 * `minuendo - sustraendo`, para MOSTRAR antes de guardar ("Queda debiendo: $ Y").
 *
 * ⚠ Es la ÚNICA cuenta con importes permitida fuera de la base (ver el
 * encabezado). Resta en centavos ENTEROS: con importes de dos decimales como
 * máximo, `Math.round(x * 100)` da el entero exacto y la resta entre enteros no
 * pierde nada. Lo que se guarda (el saldo real) lo calcula la base.
 */
export function restarImportesParaMostrar(minuendo: number, sustraendo: number): number {
  return (Math.round(minuendo * 100) - Math.round(sustraendo * 100)) / 100
}
