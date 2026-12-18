-- ============================================================================
-- Migration 050 — `profiles`: lectura acotada al consultorio y escritura acotada
--                 a los datos personales
-- ============================================================================
--
-- ── QUÉ RESUELVE ────────────────────────────────────────────────────────────
--   Dos huecos de aislamiento en `public.profiles`, explotables por CUALQUIERA,
--   porque el registro como médico está abierto (`handle_new_user` toma el rol
--   de los metadatos del alta):
--
--   A. LECTURA. `profiles_select` tenía la rama
--        get_user_role(auth.uid()) = 'medico'
--      SIN filtro de tenant: todo médico leía el perfil de TODOS los usuarios
--      de la instalación —DNI, matrículas, firma_url, logo_url y los 12
--      permisos— con una llamada directa a PostgREST.
--
--   B. ESCRITURA. `profiles_update_own` era `USING (auth.uid() = id)` y
--      `authenticated` tenía UPDATE sobre TODAS las columnas. Un usuario podía
--      cambiarse `role`, `medico_id` y sus permisos: entrar como asistente con
--      todos los permisos al consultorio que quisiera, sin solicitud ni
--      aprobación.
--
-- ── POR QUÉ ASÍ ─────────────────────────────────────────────────────────────
--   A. La política nueva es la vieja SIN la rama del rol. Las cuatro ramas que
--      quedan cubren todo lo que la app lee con el cliente de sesión:
--        · auth.uid() = id                            → el propio perfil
--        · medico_id = auth.uid()                     → el médico lee a sus asistentes
--        · id = get_user_medico_id(auth.uid())        → el asistente lee a su médico
--        · medico_id = get_user_medico_id(auth.uid()) → el asistente lee a los demás
--      Las lecturas que cruzan consultorios (búsqueda de médico y solicitudes
--      en el onboarding, `api/solicitudes/[id]/info`, el snapshot del emisor de
--      `lib/pdf/documentos.ts`) ya usan el cliente ADMIN, que bypassa RLS.
--
--   B. La política sola no alcanza: la RLS decide QUÉ FILAS, no QUÉ COLUMNAS.
--      Se resuelve con privilegios por columna: UPDATE solo sobre los siete
--      datos personales. `role`, `medico_id` y los permisos los escribe SOLO
--      el cliente admin (aprobar una solicitud, desvincular, cambiar permisos
--      desde /perfil), que tiene sus propios privilegios y no se toca.
--      El `WITH CHECK` explícito no cambia nada (sin él Postgres reusa el
--      `USING`), pero deja escrito que la fila resultante tiene que seguir
--      siendo la propia.
--      ⚠ El trigger `profiles_updated_at` sigue funcionando: los privilegios
--      por columna se chequean sobre las columnas del SET de la sentencia, no
--      sobre lo que modifica un trigger BEFORE UPDATE.
--
--   Todo va en UNA transacción: no existe un instante sin política.
--
-- ── VERIFICACIÓN PREVIA (2026-12-16, solo lectura, por el MCP) ──────────────
--   · Sobre `profiles` hay exactamente DOS políticas, las de arriba, ambas
--     PERMISSIVE y `TO authenticated`. RLS activa y no forzada.
--   · `authenticated` y `anon` tienen privilegio de TABLA completo (SELECT,
--     INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) y
--     NINGÚN privilegio por columna.
--   · Un solo trigger: `profiles_updated_at` (BEFORE UPDATE, `set_updated_at`).
--   · Las funciones que leen `profiles` —`get_user_role`, `get_user_medico_id`,
--     `get_medico_id`, `check_permiso`, `handle_new_user`, `verificar_documento`—
--     son SECURITY DEFINER, de `postgres` (bypassa RLS), con `search_path`
--     fijo: no dependen de estas políticas ni de estos privilegios.
--   · Ninguna política de otra tabla ni ninguna vista lee `profiles`.
--   · Las columnas del GRANT existen: full_name, titulo, matriculas, dni,
--     firma_url, logo_url, avatar_url.
--
-- ── IMPACTO ─────────────────────────────────────────────────────────────────
--   En la app, ninguno en los flujos normales (relevamiento completo en el
--   RESPUESTA.md de la rama fix/seguridad-perfiles). Dos efectos visibles en
--   casos límite:
--     · Un médico deja de leer el perfil de un ex asistente (`medico_id` NULL o
--       de otro médico): en los mensajes viejos de ese asistente, su nombre
--       sale como "Desconocido" (la UI ya tenía ese texto de reemplazo). Al
--       2026-12-16 no hay ningún mensaje en esa situación.
--     · Mandarle un mensaje a alguien de otro consultorio sigue rechazado,
--       pero con "El destinatario no existe" en vez de "no pertenece al mismo
--       consultorio".
--
-- ── CÓMO REVERTIR ───────────────────────────────────────────────────────────
--   Restaura EXACTAMENTE el estado anterior (incluidos los dos huecos):
--
--     BEGIN;
--     DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
--     CREATE POLICY "profiles_select" ON public.profiles
--       FOR SELECT TO authenticated USING (
--         auth.uid() = id
--         OR public.get_user_role(auth.uid()) = 'medico'
--         OR medico_id = auth.uid()
--         OR id = public.get_user_medico_id(auth.uid())
--         OR medico_id = public.get_user_medico_id(auth.uid())
--       );
--     -- Revocar el UPDATE de tabla también revoca los de columna.
--     REVOKE UPDATE ON public.profiles FROM authenticated;
--     GRANT UPDATE ON public.profiles TO authenticated, anon;
--     DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
--     CREATE POLICY "profiles_update_own" ON public.profiles
--       FOR UPDATE TO authenticated
--       USING (auth.uid() = id);
--     NOTIFY pgrst, 'reload schema';
--     COMMIT;
-- ============================================================================

BEGIN;

-- A. Lectura: solo el propio perfil y los del propio consultorio
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated USING (
    auth.uid() = id
    OR medico_id = auth.uid()
    OR id = public.get_user_medico_id(auth.uid())
    OR medico_id = public.get_user_medico_id(auth.uid())
  );

-- B. Escritura: el propio perfil, y solo las columnas de datos personales
REVOKE UPDATE ON public.profiles FROM authenticated, anon;
GRANT UPDATE (full_name, titulo, matriculas, dni, firma_url, logo_url, avatar_url)
  ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

NOTIFY pgrst, 'reload schema';

COMMIT;
