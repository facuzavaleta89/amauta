-- ============================================================================
-- Migration 054 — Quitar privilegios que nadie usa
-- ============================================================================
--
-- No cambia datos, tablas, políticas ni el cuerpo de ninguna función. Solo
-- quita permisos que estaban dados de más. Lo que hace la app con un usuario
-- con sesión queda igual.
--
-- ── POR QUÉ ─────────────────────────────────────────────────────────────────
--   Postgres y Supabase reparten permisos por defecto, pensados para que una
--   tabla recién creada "ande" por la API sin más:
--   · una FUNCIÓN nueva la puede ejecutar cualquiera (PUBLIC), con sesión o sin;
--   · una TABLA nueva del esquema `public` nace con TODOS los privilegios para
--     `anon` (sin sesión) y `authenticated` (con sesión).
--   En esta app nada se hace sin sesión contra el esquema `public`: el ingreso y
--   el registro van por Auth, y la verificación pública de documentos y el cron
--   usan la clave de servicio. Y todas las políticas son `TO authenticated`
--   (migración 042), así que `anon` hoy no lee ni escribe ninguna fila. Pero:
--
--   1. Cinco funciones auxiliares se podían ejecutar SIN SESIÓN, y contestan
--      sobre CUALQUIER usuario cuyo id se les pase: su rol (`get_user_role`), a
--      qué consultorio pertenece (`get_user_medico_id`) y qué permisos tiene
--      (`check_permiso` y las dos `check_asistente_*`). Gravedad baja —los ids
--      no son públicos—, pero es información que no tiene por qué salir.
--   2. `anon` conservaba todos los privilegios sobre 21 tablas. La RLS lo
--      frenaba; es una sola barrera donde puede haber dos.
--   3. `authenticated` y `anon` tenían TRUNCATE, que NO pasa por RLS, además de
--      REFERENCES, TRIGGER y MAINTAIN. La API no los expone; no hacen falta.
--
-- ── QUÉ HACE ────────────────────────────────────────────────────────────────
--   1. Funciones auxiliares (`get_medico_id`, `get_user_role`,
--      `get_user_medico_id`, `check_permiso`, `check_asistente_ver_hc`,
--      `check_asistente_editar_agenda`): fuera PUBLIC y `anon`; quedan para
--      `authenticated` (las usan las políticas RLS y las funciones que corren
--      con los permisos de quien llama) y `service_role`.
--      ⚠ Las funciones de TRIGGER (`set_updated_at`, `log_turno_cambio`,
--        `handle_new_user`, `bump_actividad_hilo`) NO se tocan: la API no
--        expone funciones que devuelven `trigger`, y `handle_new_user` la
--        dispara el servicio de Auth al registrarse alguien.
--      ⚠ Las dos `check_asistente_*` ya no las usa ninguna política ni función
--        (son anteriores a los permisos granulares). Se les quita lo mismo que
--        a las demás; borrarlas queda para otra migración.
--   2. `anon`: fuera TODO sobre las tablas y secuencias de `public`.
--   3. `authenticated`: fuera TRUNCATE, REFERENCES, TRIGGER y MAINTAIN de todas
--      las tablas. SELECT, INSERT, UPDATE y DELETE quedan como estaban (decide
--      la RLS), igual que los UPDATE por columna.
--   4. Dos tablas que un usuario nunca escribe, y que ya no tenían política que
--      lo permitiera:
--      · `rate_limits`: fuera todo (la usan `check_rate_limit` y el cron, con
--        la clave de servicio);
--      · `turnos_audit_log`: queda solo lectura (lo escribe el trigger).
--   5. Los privilegios POR DEFECTO de las tablas y secuencias que cree
--      `postgres` en `public` de ahora en más: `anon` no recibe nada, y
--      `authenticated` solo SELECT, INSERT, UPDATE y DELETE.
--      ⚠ Esto NO releva de la regla de la nota técnica 55: una tabla nueva
--        sigue teniendo que activar RLS y conceder solo lo necesario.
--      ⚠ El "ejecutable por cualquiera" de las FUNCIONES nuevas no se puede
--        quitar por esquema: cada migración que cree una función le tiene que
--        quitar PUBLIC a mano (nota técnica 56).
--
-- ── LO QUE NO RESUELVE ──────────────────────────────────────────────────────
--   Un usuario CON sesión puede seguir preguntando por el rol o los permisos de
--   otro usuario si conoce su id: las políticas necesitan ejecutar esas
--   funciones. Cerrarlo es cambiar su cuerpo (que solo contesten sobre el propio
--   consultorio) y queda anotado aparte.
--
-- ── REQUIERE POSTGRES 17 ────────────────────────────────────────────────────
--   MAINTAIN existe desde la 17 (la base de producción es 17.6).
--
-- ── ORDEN DE DESPLIEGUE ─────────────────────────────────────────────────────
--   No lleva código. Se aplica sola.
--
-- ── CÓMO REVERTIR, SI ALGO DEJARA DE ANDAR ──────────────────────────────────
--   Lo único que puede afectar a un usuario con sesión es el punto 1. Se
--   deshace con:
--     GRANT EXECUTE ON FUNCTION public.get_medico_id(), public.get_user_role(uuid),
--       public.get_user_medico_id(uuid), public.check_permiso(uuid, text),
--       public.check_asistente_ver_hc(uuid),
--       public.check_asistente_editar_agenda(uuid) TO PUBLIC;
--   Y lo de `anon` (puntos 2 y 5), si hiciera falta, tabla por tabla con GRANT.
--
--   Todo en UNA transacción.
-- ============================================================================

BEGIN;

-- ── 1. Funciones auxiliares: solo con sesión ────────────────────────────────
REVOKE ALL ON FUNCTION public.get_medico_id()                      FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_role(uuid)                  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_medico_id(uuid)             FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_permiso(uuid, text)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_asistente_ver_hc(uuid)         FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_asistente_editar_agenda(uuid)  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_medico_id()                     TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid)                 TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_medico_id(uuid)            TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_permiso(uuid, text)           TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_asistente_ver_hc(uuid)        TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_asistente_editar_agenda(uuid) TO authenticated, service_role;

-- ── 2. Sin sesión: nada en `public` ─────────────────────────────────────────
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- ── 3. Con sesión: fuera lo que la API nunca usa (TRUNCATE no pasa por RLS) ──
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON ALL TABLES IN SCHEMA public FROM authenticated;

-- ── 4. Tablas que un usuario nunca escribe ──────────────────────────────────
REVOKE ALL ON public.rate_limits FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.turnos_audit_log FROM authenticated;

-- ── 5. Lo que se cree de ahora en más ───────────────────────────────────────
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES FROM authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
