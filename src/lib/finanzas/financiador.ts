// ============================================================================
// financiador.ts — Cómo se le NOMBRA al usuario el tercero que paga.
// ----------------------------------------------------------------------------
// En el código, los tipos y la base, el tercero que cubre una parte de una
// atención se llama "financiador": sirve para una obra social, una prepaga o
// una mutual. "Obra social" es solo el texto que ve el usuario hoy, y vive
// ÚNICAMENTE acá. Si mañana un profesional trabaja con prepagas o con otro
// nombre, cambia este archivo y no los que lo usan.
//
// Módulo NEUTRO y PURO (lo usan el formulario, la caja y los mensajes de error).
// ============================================================================

/** Textos del financiador para la pantalla. */
export const FINANCIADOR = {
  /** Sustantivo en minúscula, para armar frases: "la obra social". */
  nombre: 'obra social',
  /** Como rótulo, con mayúscula inicial: "Obra social". */
  etiqueta: 'Obra social',
  /** Opción del control "Cómo se atendió" cuando paga un tercero. */
  opcionCon: 'Con obra social',
  /** Opción del control cuando paga solo el paciente. */
  opcionSin: 'Particular',
} as const
