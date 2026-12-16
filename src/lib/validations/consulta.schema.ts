import * as z from 'zod'
import { rangoDeCarga } from '@/lib/parametros/catalogo'
import type { RangoCarga } from '@/types'

/**
 * Helper: campo numérico opcional que acepta string vacío (input HTML) y lo convierte a null.
 *
 * El rango sale del catálogo de parámetros (`lib/parametros/catalogo.ts`): es la misma
 * fuente que usa la página de Métricas. La etiqueta del mensaje de error sigue acá.
 */
function numericOptional({ min, max }: RangoCarga, label: string) {
  return z
    .union([
      z.coerce
        .number()
        .min(min, `${label}: valor mínimo ${min}`)
        .max(max, `${label}: valor máximo ${max}`),
      z.literal(''),
    ])
    .optional()
    .nullable()
}

export const consultaSchema = z
  .object({
    paciente_id: z.string().uuid(),

    fecha_hora: z.string().min(1, 'La fecha y hora son requeridas'),

    motivo_consulta: z
      .string()
      .min(3, 'El motivo de consulta es requerido (mínimo 3 caracteres)')
      .max(5000),

    anamnesis: z.string().max(10000).optional().nullable(),

    // Examen físico
    peso_kg:           numericOptional(rangoDeCarga('peso_kg'), 'Peso (kg)'),
    talla_cm:          numericOptional(rangoDeCarga('talla_cm'), 'Talla (cm)'),
    ta_sistolica:      numericOptional(rangoDeCarga('ta_sistolica'), 'TA Sistólica'),
    ta_diastolica:     numericOptional(rangoDeCarga('ta_diastolica'), 'TA Diastólica'),
    frecuencia_cardiaca: numericOptional(rangoDeCarga('frecuencia_cardiaca'), 'FC (lpm)'),
    temperatura:       numericOptional(rangoDeCarga('temperatura'), 'Temperatura (°C)'),

    // Parámetros metabólicos
    glucemia_ayunas:       numericOptional(rangoDeCarga('glucemia_ayunas'), 'Glucemia en ayunas'),
    glucemia_postprandial: numericOptional(rangoDeCarga('glucemia_postprandial'), 'Glucemia postprandial'),
    hba1c:                 numericOptional(rangoDeCarga('hba1c'), 'HbA1c (%)'),
    trigliceridos:         numericOptional(rangoDeCarga('trigliceridos'), 'Triglicéridos'),
    colesterol_ldl:        numericOptional(rangoDeCarga('colesterol_ldl'), 'Colesterol LDL'),
    colesterol_hdl:        numericOptional(rangoDeCarga('colesterol_hdl'), 'Colesterol HDL'),

    // Diagnóstico y plan
    diagnostico:      z.string().max(10000).optional().nullable(),
    plan_terapeutico: z.string().max(10000).optional().nullable(),
    medicacion_actual: z.string().max(10000).optional().nullable(),
    observaciones:    z.string().max(10000).optional().nullable(),

    // Seguimiento — la columna es TIMESTAMPTZ desde la migración 041, y el formulario
    // manda un ISO CON offset (lo compone `parseFechaHoraAR`, anclado en zona AR).
    // El refine sigue siendo deliberadamente laxo —un prefijo YYYY-MM-DD, SIN '$'—
    // para seguir aceptando los valores date-only que quedaron guardados de antes:
    // acá no se valida el formato exacto, solo se descarta la basura evidente.
    proximo_turno_sugerido: z
      .string()
      .optional()
      .nullable()
      .refine((v) => {
        if (!v || v.trim() === '') return true
        // Acepta YYYY-MM-DD o ISO datetime completo
        return /^\d{4}-\d{2}-\d{2}/.test(v)
      }, 'La fecha del próximo turno no tiene un formato válido.'),

    // Campos extra ad-hoc (examen físico / parámetros metabólicos), por consulta
    campos_extra: z
      .array(
        z.object({
          seccion: z.enum(['examen_fisico', 'parametros_metabolicos']),
          nombre: z.string().trim().min(1, 'El nombre del campo es requerido').max(60, 'Máximo 60 caracteres'),
          valor: z.string().max(500, 'Máximo 500 caracteres'),
        })
      )
      .max(20, 'Máximo 20 campos extra por consulta')
      .optional()
      .default([]),

    // Estado
    estado: z.enum(['borrador', 'finalizada']).default('borrador'),
  })
  .transform((data) => ({
    ...data,
    peso_kg:                data.peso_kg === '' ? null : data.peso_kg,
    talla_cm:               data.talla_cm === '' ? null : data.talla_cm,
    ta_sistolica:           data.ta_sistolica === '' ? null : data.ta_sistolica,
    ta_diastolica:          data.ta_diastolica === '' ? null : data.ta_diastolica,
    frecuencia_cardiaca:    data.frecuencia_cardiaca === '' ? null : data.frecuencia_cardiaca,
    temperatura:            data.temperatura === '' ? null : data.temperatura,
    glucemia_ayunas:        data.glucemia_ayunas === '' ? null : data.glucemia_ayunas,
    glucemia_postprandial:  data.glucemia_postprandial === '' ? null : data.glucemia_postprandial,
    hba1c:                  data.hba1c === '' ? null : data.hba1c,
    trigliceridos:          data.trigliceridos === '' ? null : data.trigliceridos,
    colesterol_ldl:         data.colesterol_ldl === '' ? null : data.colesterol_ldl,
    colesterol_hdl:         data.colesterol_hdl === '' ? null : data.colesterol_hdl,
    proximo_turno_sugerido: data.proximo_turno_sugerido === '' ? null : data.proximo_turno_sugerido,
  }))

export type ConsultaFormData  = z.infer<typeof consultaSchema>
export type ConsultaFormInput = z.input<typeof consultaSchema>
