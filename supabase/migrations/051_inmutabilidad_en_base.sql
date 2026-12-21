-- ============================================================================
-- Migration 051 — Inmutabilidad en la base: lo cerrado no se edita ni se borra
-- ============================================================================
--
-- ── QUÉ RESUELVE ────────────────────────────────────────────────────────────
--   Las reglas de conservación (reglas de negocio 1, 5 y 9) las respetaba la
--   APP, pero no la BASE. Como la base es alcanzable sin pasar por la app
--   (PostgREST con el token de cualquier usuario), "la app no lo ofrece" no
--   era una protección. Misma lección que la 050 (nota técnica 51): la RLS
--   decide QUÉ FILAS, no QUÉ COLUMNAS, y una política sin `WITH CHECK` reusa
--   el `USING` para la fila nueva.
--
-- ── 1. CONSULTAS ────────────────────────────────────────────────────────────
--   Antes: `consultas_update` no miraba el estado ni tenía `WITH CHECK`, así
--   que una consulta FINALIZADA se editaba por API directa (regla 1). Y
--   `consultas_insert` dejaba nacer una consulta finalizada con solo
--   `crear_consultas`; el PATCH de la app sí pedía `finalizar_consultas`.
--   Ahora:
--     · UPDATE: solo sobre un BORRADOR del propio consultorio (`USING`). La
--       fila resultante puede seguir en borrador (con `crear_consultas`) o
--       pasar a finalizada (con `finalizar_consultas`).
--     · INSERT: nacer finalizada exige `finalizar_consultas`.
--   ⚠ El `WITH CHECK` explícito NO es redundante y no hay que "simplificarlo":
--     sin él, Postgres aplica el `USING` (`estado = 'borrador'`) a la fila
--     NUEVA, y finalizar una consulta fallaría siempre.
--   `check_permiso` devuelve TRUE para el médico: no hace falta rama de rol.
--
-- ── 2. PACIENTES CON ACTUACIONES ────────────────────────────────────────────
--   Antes: `pacientes_delete` deja borrar al médico, y las FK de `consultas`,
--   `estudios` y `evoluciones` hacia `pacientes` eran ON DELETE CASCADE:
--   borrar el paciente se llevaba la historia clínica (Ley 26.529). La única
--   barrera era el conteo de `DELETE /api/pacientes/[id]`.
--   Ahora las tres son ON DELETE RESTRICT, como ya lo eran `pedidos`,
--   `certificados` y `recetas`. El conteo del endpoint se queda: es el que da
--   el mensaje amable; la FK es la segunda barrera.
--   ⚠ Quedan fuera, a propósito y sin cambios: `turnos` (SET NULL),
--     `difusion_envios` (SET NULL) e `historia_clinica` (CASCADE; tabla
--     dormida, su fila no cuenta como actuación).
--
-- ── 3. PEDIDOS Y CERTIFICADOS ───────────────────────────────────────────────
--   Antes: `pedidos_update` y `certificados_update` pedían `crear_*` y el
--   tenant, sin limitar columnas ni estado: un asistente podía reescribir un
--   documento emitido, des-anularlo o apuntar `pdf_path` a otro objeto.
--   Ahora lo único que un usuario le puede hacer a un documento emitido es
--   ANULARLO, y solo el médico:
--     · privilegio de UPDATE solo sobre `estado`;
--     · `USING`: estaba `emitido`, rol médico, paciente del consultorio;
--     · `WITH CHECK`: queda `revocado`. Un anulado no vuelve a emitido.
--   `pdf_path` y `pdf_generado_at` los escribe el servidor con el admin
--   client al congelar el PDF (`lib/pdf/documentos.ts`), que no depende de
--   estos privilegios. ⚠ El trigger `*_updated_at` sigue funcionando: los
--   privilegios por columna se chequean sobre el SET de la sentencia.
--
-- ── 4. PDF CONGELADO ────────────────────────────────────────────────────────
--   Antes: `documentos_objects_update` + `upload(..., { upsert: true })`
--   permitían pisar el PDF congelado de un documento. Ahora el bucket queda
--   con SELECT e INSERT, sin UPDATE (y sin DELETE, como siempre): el objeto
--   se sube una vez. La app ya sube con `upsert: false`.
--
-- ── 5. MENSAJES ─────────────────────────────────────────────────────────────
--   Antes: `mensajes_marcar_leido` (destinatario de un individual) no
--   limitaba columnas: quien recibía podía reescribir el asunto, el cuerpo o
--   el remitente. Ahora solo `leido` y `leido_at`, que es lo único que
--   escribe la app. `ultima_actividad_at` la mantiene el trigger
--   `bump_actividad_hilo` (SECURITY DEFINER, de `postgres`): no depende de
--   estos privilegios.
--
--   Todo va en UNA transacción: no existe un instante sin política.
--
-- ── VERIFICACIÓN PREVIA (2026-12-18, solo lectura, por el MCP) ──────────────
--   · Las políticas que se reemplazan existen con esos nombres, `TO
--     authenticated`, PERMISSIVE: consultas_update, consultas_insert,
--     pedidos_update, certificados_update y, en storage.objects,
--     documentos_objects_update.
--   · Las tres FK existen con esos nombres y hoy son ON DELETE CASCADE.
--   · `authenticated` y `anon` tienen UPDATE de TABLA en pedidos,
--     certificados y mensajes_internos, y NINGÚN privilegio por columna.
--   · Triggers: solo `*_updated_at` (BEFORE UPDATE) en consultas, pedidos y
--     certificados; `mensajes_actividad_trigger` (AFTER INSERT) en mensajes.
--   · CHECK de estado: consultas ∈ {borrador, finalizada}; pedidos y
--     certificados ∈ {emitido, revocado}.
--   · `check_permiso`, `get_medico_id` y `get_user_role(uuid)` son SECURITY
--     DEFINER de `postgres`.
--
-- ── CÓMO SE PRUEBA ──────────────────────────────────────────────────────────
--   Guion para el SQL Editor en el RESPUESTA.md de la rama
--   `fix/inmutabilidad-en-base`: simula al médico, al asistente y a un
--   visitante sin sesión sobre filas creadas dentro del propio guion, y no
--   deja ningún cambio. Se puede correr antes y después de aplicar esto.
-- ============================================================================

BEGIN;

-- 1. Consultas: solo un borrador se edita; finalizar exige su permiso.
DROP POLICY IF EXISTS "consultas_update" ON public.consultas;
CREATE POLICY "consultas_update" ON public.consultas
  FOR UPDATE TO authenticated
  USING (
    medico_id = public.get_medico_id()
    AND estado = 'borrador'
    AND (public.check_permiso(auth.uid(), 'crear_consultas')
         OR public.check_permiso(auth.uid(), 'finalizar_consultas'))
  )
  WITH CHECK (
    medico_id = public.get_medico_id()
    AND (
      (estado = 'borrador' AND public.check_permiso(auth.uid(), 'crear_consultas'))
      OR (estado = 'finalizada' AND public.check_permiso(auth.uid(), 'finalizar_consultas'))
    )
  );

DROP POLICY IF EXISTS "consultas_insert" ON public.consultas;
CREATE POLICY "consultas_insert" ON public.consultas
  FOR INSERT TO authenticated
  WITH CHECK (
    medico_id = public.get_medico_id()
    AND public.check_permiso(auth.uid(), 'crear_consultas')
    AND (estado = 'borrador' OR public.check_permiso(auth.uid(), 'finalizar_consultas'))
  );

-- 2. Un paciente con actuaciones no se borra: la FK lo frena, no solo el endpoint.
ALTER TABLE public.consultas
  DROP CONSTRAINT consultas_paciente_id_fkey,
  ADD CONSTRAINT consultas_paciente_id_fkey
    FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE RESTRICT;
ALTER TABLE public.estudios
  DROP CONSTRAINT estudios_paciente_id_fkey,
  ADD CONSTRAINT estudios_paciente_id_fkey
    FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE RESTRICT;
ALTER TABLE public.evoluciones
  DROP CONSTRAINT evoluciones_paciente_id_fkey,
  ADD CONSTRAINT evoluciones_paciente_id_fkey
    FOREIGN KEY (paciente_id) REFERENCES public.pacientes(id) ON DELETE RESTRICT;

-- 3. Pedidos y certificados: lo único que un usuario puede hacerle a uno emitido es anularlo, y solo el médico.
REVOKE UPDATE ON public.pedidos FROM authenticated, anon;
GRANT UPDATE (estado) ON public.pedidos TO authenticated;
DROP POLICY IF EXISTS "pedidos_update" ON public.pedidos;
CREATE POLICY "pedidos_update" ON public.pedidos
  FOR UPDATE TO authenticated
  USING (
    estado = 'emitido'
    AND public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes
                WHERE pacientes.id = pedidos.paciente_id
                  AND pacientes.creado_por = public.get_medico_id())
  )
  WITH CHECK (
    estado = 'revocado'
    AND public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes
                WHERE pacientes.id = pedidos.paciente_id
                  AND pacientes.creado_por = public.get_medico_id())
  );

REVOKE UPDATE ON public.certificados FROM authenticated, anon;
GRANT UPDATE (estado) ON public.certificados TO authenticated;
DROP POLICY IF EXISTS "certificados_update" ON public.certificados;
CREATE POLICY "certificados_update" ON public.certificados
  FOR UPDATE TO authenticated
  USING (
    estado = 'emitido'
    AND public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes
                WHERE pacientes.id = certificados.paciente_id
                  AND pacientes.creado_por = public.get_medico_id())
  )
  WITH CHECK (
    estado = 'revocado'
    AND public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes
                WHERE pacientes.id = certificados.paciente_id
                  AND pacientes.creado_por = public.get_medico_id())
  );

-- 4. El PDF congelado se sube una vez y no se pisa.
DROP POLICY IF EXISTS "documentos_objects_update" ON storage.objects;

-- 5. Mensajes: quien recibe solo puede marcar como leído.
REVOKE UPDATE ON public.mensajes_internos FROM authenticated, anon;
GRANT UPDATE (leido, leido_at) ON public.mensajes_internos TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
