-- ############################################################################
-- ⚠⚠  ESTE ARCHIVO ES DERIVADO. NO ES LA AUTORIDAD SOBRE EL ESQUEMA.
-- ############################################################################
--
--   LA AUTORIDAD ES `supabase/migrations/000_baseline.sql`. Ese archivo se generó
--   LEYENDO la base; éste se mantiene A MANO. Ante cualquier diferencia entre los
--   dos, MANDA EL BASELINE.
--
--   Y ante cualquier duda REAL —algo de lo que dependa una decisión, un diagnóstico
--   o un fix— MANDA LA BASE VIVA, no éste ni el baseline. Se consulta directo (hay
--   un MCP de Supabase de solo lectura conectado a Claude Code; ver CLAUDE.md →
--   "Acceso directo a la base").
--
--   ⚠ ESTE ARCHIVO SE MANTIENE A MANO Y POR ESO PUEDE TENER ERRORES. No es una
--     precaución teórica, ya pasó: hasta el pase de documentación del 2026-08-23
--     decía que el índice de `rate_limits` se llamaba `idx_rate_limits_window`
--     cuando en la base se llama `idx_rate_limits_window_start`, y describía
--     `recetas.fecha_vencimiento` sin default cuando la base tiene uno (ver el ⚠ de
--     esa tabla). Los dos se encontraron consultando la base, no leyendo el archivo.
--
--   PARA QUÉ SIRVE IGUAL: para leer el modelo de datos completo de corrido, con los
--   porqués al lado de cada objeto. Eso el baseline también lo tiene, pero acá está
--   más compacto. Úsalo para ENTENDER; no lo cites como prueba de que algo ES así.
--
-- ############################################################################


-- ============================================================================
-- schema.sql — SNAPSHOT CONSOLIDADO DEL ESQUEMA (Amauta)
-- ============================================================================
-- Este archivo es un SNAPSHOT del estado FINAL del esquema de la base de datos,
-- reconstruido a partir de las migraciones en supabase/migrations/ (001→047, hoy
-- archivadas en supabase/migrations/_historico/) MÁS la 048, que vive suelta al lado
-- del baseline y ya está aplicada a producción.
-- Sirve como referencia y lectura rápida del modelo de datos completo.
--
-- Migraciones recientes reflejadas: 022 (consultas.campos_extra), 023 (Realtime:
-- mensajes_internos en la publicación supabase_realtime — no cambia estructura de
-- tabla), 024 (pacientes.archivado_at + índice idx_pacientes_activos), 025
-- (endurecimiento de seguridad: verificar_documento sin datos sensibles + permisos,
-- drop de RLS huérfanas en consultas, drop de DELETE en pedidos/certificados,
-- search_path en log_turno_cambio), 026 (infraestructura de Storage: bucket privado
-- `estudios` con límite 10 MB y MIME acotado + 4 políticas RLS sobre storage.objects
-- aisladas por tenant; endurecimiento de las 4 políticas de la tabla `estudios` para
-- exigir check_permiso 'ver_historia_clinica' — ver sección STORAGE al final),
-- 027 (persistencia de PDFs: bucket privado `documentos` con límite 5 MB y MIME
-- solo application/pdf + 3 políticas RLS sobre storage.objects aisladas por tenant —
-- select/insert/update, SIN delete a propósito; ver sección STORAGE), 028 (columna
-- `emisor_snapshot JSONB` en pedidos y certificados: foto de los datos del médico
-- firmante al emitir, para que el documento sea fiel e inmutable),
-- 029 (corrección de DRIFT de seguridad en RLS: las políticas de la base habían sido
-- modificadas a mano hacia versiones más permisivas que las migraciones fuente —
-- recetas insert/update/delete, evoluciones update/delete e historia_delete vuelven a
-- exigir rol médico, normalizadas a TO authenticated; + migración del trigger
-- consultas_updated_at a set_updated_at() y drop de la duplicada
-- update_updated_at_column(); drop de get_user_role() sin argumentos; drop de la
-- política duplicada de notificaciones; fix del DEFAULT de profiles.role, que era
-- 'secretario' y violaba su propio CHECK), 030 (recreación de los objetos que existían
-- en la base SIN CREATE versionado: tablas `consultas` y `notificaciones` completas,
-- columnas turnos.categoria/origen/consulta_id + sus 3 CHECK, y columnas
-- profiles.titulo/matriculas/logo_url),
-- 031 (rate limiting efectivo: tabla `rate_limits` [fixed-window counter, RLS on SIN
-- políticas] + función `check_rate_limit` [SECURITY DEFINER, conteo atómico, EXECUTE
-- solo service_role/postgres]. Reemplaza el rate limiter en memoria, inútil en
-- serverless — ver sección RATE LIMITING al final),
-- 032 (REPLICA IDENTITY FULL en `mensajes_internos`: no cambia columnas ni datos,
-- solo la identidad de fila que viaja en la replicación lógica. Compañera de la 023;
-- ⚠ NO resolvió el problema de Realtime que la motivaba — ver sección REALTIME al
-- final y PENDIENTES.md → Bloque A),
-- 033 (RLS de la agenda: CREA `bloqueos_update`, la política que NUNCA existió —
-- editar/mover/redimensionar un bloqueo afectaba 0 filas en silencio y la UI mostraba
-- falso éxito—, espejando `turnos_update`; y REEMPLAZA `bloqueos_delete` y
-- `turnos_delete`, que eran solo-médico, por el mismo criterio de la agenda:
-- gestionar_turnos. Decisión de producto: la agenda es una unidad de permiso, y las
-- políticas de DELETE ahora coinciden con lo que los endpoints ya permitían),
-- 034 (solicitudes_asistente: la UNIQUE TOTAL (solicitante_id, medico_id) pasa a
-- ÍNDICE ÚNICO PARCIAL `WHERE estado = 'pendiente'`. La constraint vieja daba UNA fila
-- por par EN TODA LA HISTORIA, así que un asistente desvinculado o rechazado no podía
-- volver a solicitarle vinculación al mismo médico. ⚠ Es índice y no constraint porque
-- Postgres NO admite constraints UNIQUE parciales),
-- 035 (catálogo: IOSEP agregada a obras_sociales — carga de datos, no cambia estructura),
-- 036 (bloqueos_agenda: columna `updated_at` + trigger `bloqueos_updated_at`. Compañera
-- de la 033: recién desde que los bloqueos son editables de verdad tiene sentido
-- registrar cuándo se editaron. Las filas existentes se sembraron con su `created_at`,
-- no con now(), para no afirmar una edición que nunca ocurrió),
-- 037 (bloqueos_agenda: `bloqueos_select` pasa de TENANT-ONLY a exigir permiso
-- —`ver_turnos` OR `gestionar_turnos`— y las 4 políticas se normalizan a
-- TO authenticated. Cierra una lectura que nadie autorizaba: un asistente sin permisos
-- de agenda podía leer los bloqueos por PostgREST directo),
-- 038 (consultas: columna `creado_por` [autor, nullable, SIN backfill] y `consultas_delete`
-- reescrita —tenant + estado='borrador' + rol médico OR autor, TO authenticated—, que
-- habilita el descarte de borradores por su autor y deja a las consultas FINALIZADAS
-- imborrables desde la base; + índice único parcial `turnos_consulta_id_unico`, que
-- garantiza UN turno por consulta sin depender de ningún permiso),
-- 039 (`turnos_select` pasa de exigir solo `ver_turnos` a aceptar `ver_turnos` OR
-- `gestionar_turnos`, con el MISMO USING que la 037 le puso a `bloqueos_select`: las dos
-- tablas de la agenda quedan por fin con el mismo criterio de lectura. Cierra el falso
-- negativo de solapamiento del asistente con `gestionar_turnos` y SIN `ver_turnos`, que
-- escribía turnos que no podía leer. Es AMPLIACIÓN de acceso [A → A OR B]: nadie que hoy
-- lea turnos deja de leerlos. ⚠ Se hizo con ALTER POLICY, que preserva el rol, así que
-- `turnos_select` quedó en {public} — eso lo cerró después la 042),
-- 040 (`turnos_audit_log` registra también los DELETE: columna `medico_id` [tenant
-- DESNORMALIZADO, backfilleado, NOT NULL] + índice; `turno_id` pasa a NULLABLE y su FK de
-- ON DELETE CASCADE a ON DELETE SET NULL —el CASCADE borraba el historial completo del
-- turno—; `log_turno_cambio()` suma la rama DELETE [`turno_id` NULL, `detalle` =
-- to_jsonb(OLD), acción 'eliminado']; el trigger se recrea como AFTER INSERT OR UPDATE OR
-- DELETE, fijando la dirección de forma explícita y cerrando la discrepancia histórica
-- BEFORE/AFTER; y `audit_select` deja de resolver el tenant por JOIN al turno —que hacía
-- invisibles las filas huérfanas— para leer `medico_id` de la propia fila, normalizada a
-- TO authenticated),
-- 041 (`consultas.proximo_turno_sugerido` pasa de DATE a TIMESTAMPTZ: la columna truncaba
-- en silencio la hora del próximo control y todo se agendaba a las 09:00),
-- 042 (normalización de RLS: las 49 políticas del esquema `public` que NO declaraban
-- cláusula `TO` —o sea `{public}`, `anon` incluido— pasan a `TO authenticated`, en 18
-- tablas. Se hizo con ALTER POLICY, que cambia SOLO el rol: ninguna expresión se
-- reescribió, así que la lógica de autorización quedó idéntica. Cierra el seguimiento que
-- habían dejado abierto la 037 y la 039. Resultado: las 65 políticas de `public` quedan en
-- {authenticated}, cero en {public}. Defensa en profundidad, no un parche de urgencia: las
-- 49 ya colgaban de get_medico_id()/auth.uid(), que para `anon` no resuelven),
-- 043 (`pacientes.dni`: se dropea `pacientes_dni_key UNIQUE (dni)` y se crea
-- `pacientes_creado_por_dni_key UNIQUE (creado_por, dni)`. La unicidad GLOBAL era un bug de
-- modelo multi-tenant: impedía que dos médicos sin relación atendieran al mismo paciente.
-- `idx_pacientes_dni` se CONSERVA — desde acá es el único índice sobre `dni` solo),
-- 044 (`profiles.dni`: columna TEXT NULLABLE nueva + `profiles_dni_key UNIQUE (dni)`.
-- Unicidad GLOBAL, deliberadamente lo opuesto a la 043 — ver CLAUDE.md → nota técnica 27.
-- Opcional a nivel producto; se captura en la edición de perfil, no en el registro, y la
-- cargan médicos y asistentes por igual),
-- 045 (catálogo: se ELIMINA la fila 'Particular / Sin obra social' de obras_sociales, con
-- UPDATE previo que suelta la FK de los pacientes que la apuntaran. "Sin obra social" pasa
-- a modelarse como AUSENCIA. ⚠ En producción esa fila YA HABÍA SIDO BORRADA A MANO, sin
-- migración que lo registrara: la 045 es un no-op contra esa base y existe para que un
-- entorno nuevo no reviva la ambigüedad. Ver PENDIENTES.md → "Esquema sin migración
-- fuente", donde el episodio quedó como caso testigo del ítem de consolidación de baseline),
-- 046 (RLS de mensajería: las 4 políticas de `mensajes_internos` pasan a exigir
-- `check_permiso(auth.uid(), 'acceso_mensajeria')` —NINGUNA lo hacía: el permiso nació en la
-- 015, dos migraciones antes que la mensajería, y nadie lo cableó— y a aplicar el TENANT
-- donde faltaba: `mensajes_ver` solo lo pedía en la rama grupal, así que un mensaje
-- INDIVIDUAL sobrevivía a un cambio de médico. Hecha con ALTER POLICY (cambia solo las
-- expresiones; el rol ya era `authenticated` desde la 042). ⚠ La asimetría entre LEER y
-- BORRAR —el titular borra un individual entre asistentes pero NO lo lee— se revisó y se
-- DECIDIÓ CONSERVAR: es deliberada a partir de acá, no un descuido (CLAUDE.md → nota 29).
-- ⚠ `mensajes_lecturas` queda AFUERA a propósito: no tiene columna de tenant y sus dos
-- políticas ya acotan a `user_id = auth.uid()`. Incluye además `SET search_path = public`
-- en `get_medico_id()`, la única SECURITY DEFINER del esquema que no lo fijaba —y la más
-- usada—; el cuerpo no cambia ni un carácter),
-- 047 (`mensajes_internos.ultima_actividad_at` TIMESTAMPTZ NOT NULL DEFAULT now(), con
-- backfill por GREATEST(raíz, max(hijos)): la bandeja ordenaba por `created_at` de la RAÍZ,
-- así que un hilo viejo con una respuesta de hoy NO subía. La mantiene el trigger
-- `mensajes_actividad_trigger` (AFTER INSERT, WHEN parent_id IS NOT NULL) sobre
-- `bump_actividad_hilo()`, SECURITY DEFINER ⚠ porque `mensajes_marcar_leido` bloquearía su
-- UPDATE en 2 de los 3 casos —y en SILENCIO—; SIN rama de DELETE a propósito. Dos índices
-- PARCIALES nuevos: `mensajes_bandeja_idx` (orden + keyset de la paginación) y
-- `mensajes_parent_idx`, que cierra una carencia preexistente [3 consultas calientes
-- filtran por `parent_id` y ningún índice lo cubría]. Ver CLAUDE.md → nota 30),
--
-- ⚠ NO reemplaza al sistema de migraciones. Las migraciones reales — la fuente
--   de verdad para aplicar cambios — siguen viviendo en supabase/migrations/.
--   No apliques este archivo directamente sobre una base existente.
--
-- Reconstruido para reflejar la forma ACTUAL de cada tabla (con todas las
-- columnas agregadas en bloques posteriores), no la historia de migraciones.
--
-- ✅ Desde la migración 030 TODOS los objetos tienen su CREATE versionado en
--    supabase/migrations/ (ya no quedan objetos "sin migración fuente").
--
-- ⚠ LIMITACIÓN DE ORDEN DEL HISTORIAL (ya no bloquea: la resolvió el baseline).
--    La SECUENCIA 001→047 NO es ejecutable desde una base vacía. SEIS migraciones
--    —013, 014, 015, 022, 025 y 029— referencian DOS tablas que recién se crean en la
--    030: `public.consultas` (las seis) y `public.notificaciones` (la 029). Correr el
--    set desde cero falla en la 013, en
--    `ALTER TABLE public.consultas ENABLE ROW LEVEL SECURITY`.
--    ✅ Resuelto por `supabase/migrations/000_baseline.sql`, que recrea el esquema
--    completo en un solo archivo. Las 49 migraciones se archivaron en
--    supabase/migrations/_historico/ y siguen siendo consultables (su README explica
--    el corte). ⚠ El baseline está PENDIENTE DE VERIFICACIÓN — ver ese README.
-- ============================================================================


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ EXTENSIONES                                                                │
-- └──────────────────────────────────────────────────────────────────────────┘

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";   -- uuid_generate_v4()
-- gen_random_uuid() proviene de pgcrypto (disponible por defecto en Supabase).


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ TIPOS ENUM                                                                 │
-- └──────────────────────────────────────────────────────────────────────────┘

-- Estado de un turno en la agenda.
-- Verificado contra la base real: el ENUM tiene 7 valores e incluye
-- 'pendiente_confirmar' (usado por types/turno.ts y turno.schema.ts). No hay
-- desajuste entre el código y la base.
CREATE TYPE turno_estado AS ENUM (
  'pendiente',           -- Agendado, sin confirmar
  'confirmado',          -- Confirmado con el paciente
  'presente',            -- El paciente llegó al consultorio
  'ausente',             -- No se presentó (no-show)
  'cancelado',           -- Cancelado por cualquier parte
  'reprogramado',        -- Fue movido a otro horario
  'pendiente_confirmar'  -- A la espera de confirmación del paciente
);

-- Tipo de certificado médico.
CREATE TYPE certificado_tipo AS ENUM (
  'aptitud_fisica',
  'reposo',
  'diagnostico',
  'libre_deuda',
  'otro'
);

-- Estado de un post de difusión.
CREATE TYPE difusion_estado AS ENUM ('borrador', 'listo', 'enviado', 'archivado');

-- Canal de envío de difusión.
CREATE TYPE difusion_canal AS ENUM ('email', 'whatsapp', 'ambos');


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ TABLAS                                                                     │
-- └──────────────────────────────────────────────────────────────────────────┘

-- ── profiles ────────────────────────────────────────────────────────────────
-- Extiende auth.users. El médico es dueño del tenant (medico_id NULL); el
-- asistente apunta a su médico vía medico_id. Incluye datos de firma/sello y
-- los 12 permisos granulares (Bloque 3).
CREATE TABLE public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'asistente' CHECK (role IN ('medico', 'asistente')),
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Multi-tenancy: si es asistente, apunta al médico dueño del tenant.
  medico_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,

  -- Documento de identidad del USUARIO de la app (médico o asistente). Migración 044.
  -- ⚠ OPCIONAL a nivel producto y NULLABLE: los perfiles previos no lo tienen y la ley
  -- argentina no lo exige (el identificador legal del ejercicio es la matrícula). Se
  -- carga en la edición de perfil, nunca en el registro. NO es el DNI del paciente.
  dni         TEXT,

  -- Identidad profesional del médico (se estampan en los PDF).
  matricula   TEXT,                          -- @deprecated → usar matriculas (jsonb)
  firma_url   TEXT,                           -- Firma digitalizada (base64/URL)
  titulo      TEXT,                           -- migración 030 — Dr./Dra./Lic./...
  matriculas  JSONB DEFAULT '[]'::jsonb,      -- migración 030 — [{tipo:'MP'|'MN'|'ME', numero}]
  logo_url    TEXT,                           -- migración 030 — sello/logo (base64)

  -- Permisos legacy (Bloque 2). Reemplazados por los granulares de abajo.
  puede_ver_historias  BOOLEAN DEFAULT FALSE, -- @deprecated
  puede_editar_agenda  BOOLEAN DEFAULT FALSE, -- @deprecated

  -- Permisos granulares para asistentes (Bloque 3). Default FALSE = mínimo privilegio.
  ver_pacientes         BOOLEAN NOT NULL DEFAULT FALSE,
  editar_pacientes      BOOLEAN NOT NULL DEFAULT FALSE,  -- ⚠ es "editar_", NO "gestionar_"
  ver_historia_clinica  BOOLEAN NOT NULL DEFAULT FALSE,
  crear_consultas       BOOLEAN NOT NULL DEFAULT FALSE,
  finalizar_consultas   BOOLEAN NOT NULL DEFAULT FALSE,
  ver_turnos            BOOLEAN NOT NULL DEFAULT FALSE,
  gestionar_turnos      BOOLEAN NOT NULL DEFAULT FALSE,
  ver_pedidos           BOOLEAN NOT NULL DEFAULT FALSE,
  crear_pedidos         BOOLEAN NOT NULL DEFAULT FALSE,
  ver_certificados      BOOLEAN NOT NULL DEFAULT FALSE,
  crear_certificados    BOOLEAN NOT NULL DEFAULT FALSE,
  acceso_mensajeria     BOOLEAN NOT NULL DEFAULT FALSE,
  -- migración 052 — Finanzas. Los escribe solo el servidor con el cliente admin, como el
  -- resto: no entran en el GRANT de UPDATE por columna de la 050.
  registrar_cobros      BOOLEAN NOT NULL DEFAULT FALSE,
  ver_finanzas          BOOLEAN NOT NULL DEFAULT FALSE,

  -- migración 044 — unicidad GLOBAL del DNI, deliberadamente lo OPUESTO a la constraint
  -- por tenant de `pacientes` (mig. 043): `profiles` es la tabla de USUARIOS del sistema,
  -- no pertenece a ningún tenant, y una persona no debería tener dos cuentas.
  -- Los perfiles sin DNI conviven: en un índice único los NULL no se comparan entre sí.
  -- El porqué de la asimetría, en CLAUDE.md → nota técnica 27.
  CONSTRAINT profiles_dni_key UNIQUE (dni)
);
CREATE INDEX idx_profiles_medico ON public.profiles(medico_id);

-- ── obras_sociales ──────────────────────────────────────────────────────────
-- Catálogo de obras sociales. Lectura pública para autenticados.
-- NOTA: el catálogo NO tiene fila para "sin obra social", y es deliberado.
--   La seed de la 001 incluía 'Particular / Sin obra social' como registro real, que
--   convivía con una opción homónima hardcodeada en el formulario de pacientes. Las dos
--   se veían idénticas en el <Select> y guardaban cosas distintas (la del catálogo
--   escribía obra_social_id; la hardcodeada deja al paciente sin obra social), así que
--   dos pacientes igualmente particulares quedaban modelados distinto.
--   ✅ La migración 045 ELIMINÓ la fila del catálogo. Decisión de producto: "sin obra
--   social" se representa como AUSENCIA — obra_social_id IS NULL y sin texto libre —,
--   nunca como una fila. El literal quedó como valor de PRESENTACIÓN en la constante
--   SIN_OBRA_SOCIAL_LABEL. Ver CLAUDE.md → nota técnica 28.
-- NOTA: este archivo NO incluye el INSERT del catálogo (vive en las migraciones). El
--   contenido actual = las 13 filas de la seed de la 001, MENOS 'Particular / Sin obra
--   social' (borrada por la 045), MÁS 'IOSEP', agregada por la migración 035 (obra social
--   común en la zona del consultorio, que hasta entonces se venía cargando como texto
--   libre en pacientes.obra_social_otro).
--   ⚠ El id que ocupaba la fila borrada queda HUECO: SERIAL no reutiliza ids.
CREATE TABLE public.obras_sociales (
  id     SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE
);

-- ── pacientes ───────────────────────────────────────────────────────────────
-- Pacientes del consultorio. creado_por = UUID del médico dueño (tenant key).
CREATE TABLE public.pacientes (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  dni              TEXT NOT NULL,             -- ⚠ único POR TENANT, no global: ver la constraint de abajo (mig. 043)
  nombre_completo  TEXT NOT NULL,
  fecha_nacimiento DATE NOT NULL,
  sexo             TEXT NOT NULL CHECK (sexo IN ('masculino', 'femenino', 'otro')),
  telefono         TEXT,
  email            TEXT,
  provincia        TEXT,
  ciudad           TEXT,
  obra_social_id   INTEGER REFERENCES public.obras_sociales(id),
  obra_social_otro TEXT,                      -- Texto libre si no está en la lista
  numero_afiliado  TEXT,
  creado_por       UUID NOT NULL REFERENCES public.profiles(id),  -- tenant key
  archivado_at     TIMESTAMPTZ,                -- NULL = activo; con valor = archivado (Ley 26.529). Migración 024.
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- migración 043 — reemplazó a `pacientes_dni_key UNIQUE (dni)`, que era unicidad
  -- GLOBAL y por eso impedía que DOS médicos distintos atendieran al mismo paciente.
  -- Ahora el DNI es único DENTRO de cada tenant. ⚠ Contrastar con `profiles.dni`, que
  -- sí es único global y a propósito (ver esa tabla y CLAUDE.md → nota técnica 27).
  CONSTRAINT pacientes_creado_por_dni_key UNIQUE (creado_por, dni)
);
-- ⚠ idx_pacientes_dni NO es redundante desde la 043: el índice de la constraint es
-- (creado_por, dni) y no sirve para buscar por `dni` solo (no es prefijo izquierdo).
CREATE INDEX idx_pacientes_dni         ON public.pacientes(dni);
CREATE INDEX idx_pacientes_nombre      ON public.pacientes(nombre_completo);
CREATE INDEX idx_pacientes_obra_social ON public.pacientes(obra_social_id);
CREATE INDEX idx_pacientes_activos     ON public.pacientes(creado_por) WHERE archivado_at IS NULL;  -- listado de activos (migración 024)

-- ── historia_clinica ────────────────────────────────────────────────────────
-- Historia clínica base (modelo legacy 1:1 por paciente). Antecedentes y datos
-- iniciales. Las consultas cronológicas viven en la tabla `consultas`.
CREATE TABLE public.historia_clinica (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id               UUID NOT NULL UNIQUE REFERENCES public.pacientes(id) ON DELETE CASCADE,
  antecedentes_patologicos  TEXT,
  medicacion_diaria         TEXT,
  habitos_toxicos           TEXT,
  actividad_fisica          TEXT,
  actividad_laboral         TEXT,
  antecedentes_quirurgicos  TEXT,
  clinica_actual            TEXT,
  examen_fisico             TEXT,
  laboratorio               TEXT,
  estudios_complementarios  TEXT,
  conducta                  TEXT,
  proximo_control           TIMESTAMPTZ,      -- migración 016 lo pasó de DATE a TIMESTAMPTZ
  peso_inicial              NUMERIC(5,2),
  talla                     NUMERIC(5,2),
  perimetro_cintura         NUMERIC(5,2),
  creado_por    UUID NOT NULL REFERENCES public.profiles(id),
  updated_by    UUID REFERENCES public.profiles(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_historia_paciente ON public.historia_clinica(paciente_id);

-- ── consultas ───────────────────────────────────────────────────────────────
-- Versionada por la migración 030. Consultas cronológicas del nuevo modelo de HC
-- (Bloque 1), específicas para diabetología. medico_id = tenant key.
-- Tipos y nullability VERIFICADOS contra la base real (difieren de lo que este
-- archivo documentaba antes: talla_cm y temperatura tienen escala 1, y los cinco
-- parámetros metabólicos son (6,2), no (5,1); created_at/updated_at son NULLABLE).
CREATE TABLE public.consultas (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id            UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,  -- 051: antes CASCADE; un paciente con actuaciones no se borra
  medico_id              UUID NOT NULL REFERENCES public.profiles(id),  -- tenant key
  fecha_hora             TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Motivo y anamnesis
  motivo_consulta        TEXT,
  anamnesis              TEXT,
  -- Examen físico
  peso_kg                NUMERIC(5,2),
  talla_cm               NUMERIC(5,1),
  ta_sistolica           INTEGER,
  ta_diastolica          INTEGER,
  frecuencia_cardiaca    INTEGER,
  temperatura            NUMERIC(4,1),
  -- Parámetros metabólicos
  glucemia_ayunas        NUMERIC(6,2),
  glucemia_postprandial  NUMERIC(6,2),
  hba1c                  NUMERIC(4,2),
  trigliceridos          NUMERIC(6,2),
  colesterol_ldl         NUMERIC(6,2),
  colesterol_hdl         NUMERIC(6,2),
  -- Diagnóstico y plan
  diagnostico            TEXT,
  plan_terapeutico       TEXT,
  medicacion_actual      TEXT,
  observaciones          TEXT,
  -- Seguimiento
  -- migración 041 — pasó de DATE a TIMESTAMPTZ. Era DATE y truncaba en silencio la
  -- hora que el formulario mandaba ('2026-08-20T14:00' se guardaba '2026-08-20'), así
  -- que al reabrir un borrador la hora elegida volvía al default 09:00. Sin backfill:
  -- las filas previas quedaron en la medianoche UTC que produjo el cast (data de prueba).
  proximo_turno_sugerido TIMESTAMPTZ,
  -- Campos extra ad-hoc por consulta (migración 022): array [{ seccion, nombre, valor }],
  -- seccion ∈ 'examen_fisico' | 'parametros_metabolicos'. Preserva el orden de carga.
  campos_extra           JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Estado: 'finalizada' es inmutable desde la UI
  estado                 TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'finalizada')),
  -- migración 038 — AUTOR de la consulta (quien la creó). ⚠ NO es el tenant: eso es
  -- medico_id. Habilita la regla de descarte "el médico O el asistente que la creó"
  -- (ver la política consultas_delete). NULLABLE y SIN BACKFILL a propósito: a una
  -- consulta anterior a la 038 no se le puede inventar autor, y con NULL la comparación
  -- `creado_por = auth.uid()` da NULL → solo el médico puede descartarla.
  creado_por             UUID REFERENCES public.profiles(id),
  -- NULLABLE en la base (no NOT NULL), con default now()
  created_at             TIMESTAMPTZ DEFAULT now(),
  updated_at             TIMESTAMPTZ DEFAULT now()
);
-- Índices verificados contra pg_indexes de la base real; la migración 030 los crea
-- con estos mismos nombres y definiciones.
CREATE INDEX consultas_paciente_id_idx ON public.consultas(paciente_id);
CREATE INDEX consultas_medico_id_idx   ON public.consultas(medico_id);
CREATE INDEX consultas_fecha_hora_idx  ON public.consultas(fecha_hora DESC);

-- ── estudios ────────────────────────────────────────────────────────────────
-- Archivos de estudios complementarios (bucket privado "estudios") por paciente.
CREATE TABLE public.estudios (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id   UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,  -- 051: antes CASCADE; un paciente con actuaciones no se borra
  nombre        TEXT NOT NULL,
  tipo          TEXT,
  fecha_estudio DATE,
  descripcion   TEXT,
  storage_path  TEXT NOT NULL,
  file_name     TEXT NOT NULL,
  file_size     INTEGER,
  mime_type     TEXT DEFAULT 'application/pdf',
  subido_por    UUID NOT NULL REFERENCES public.profiles(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_estudios_paciente ON public.estudios(paciente_id);
CREATE INDEX idx_estudios_fecha    ON public.estudios(fecha_estudio);

-- ── evoluciones ─────────────────────────────────────────────────────────────
-- Series temporales de laboratorio/antropometría (modelo legacy, para gráficos).
CREATE TABLE public.evoluciones (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id   UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,  -- 051: antes CASCADE; un paciente con actuaciones no se borra
  fecha         DATE NOT NULL DEFAULT CURRENT_DATE,
  peso               NUMERIC(5,2),
  perimetro_cintura  NUMERIC(5,2),
  hba1c              NUMERIC(4,2),
  glucemia_ayunas    NUMERIC(5,1),
  insulina_basal     NUMERIC(6,2),
  homa_ir            NUMERIC(5,2),
  colesterol_total   NUMERIC(5,1),
  hdl                NUMERIC(5,1),
  ldl                NUMERIC(5,1),
  trigliceridos      NUMERIC(5,1),
  got_ast            NUMERIC(6,2),
  gpt_alt            NUMERIC(6,2),
  ggt                NUMERIC(6,2),
  fosfatasa_alcalina NUMERIC(6,2),
  tension_sistolica  INTEGER,
  tension_diastolica INTEGER,
  frecuencia_cardiaca INTEGER,
  observaciones      TEXT,
  registrado_por UUID NOT NULL REFERENCES public.profiles(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_evoluciones_paciente_fecha ON public.evoluciones(paciente_id, fecha);

-- ── turnos ──────────────────────────────────────────────────────────────────
-- Agenda de turnos. medico_id = tenant key. Las columnas categoria/origen/
-- consulta_id son del Bloque 4 y las versionó la migración 030 (junto con sus
-- tres CHECK, incluido check_paciente_id_required_for_turno_medico).
-- ⚠ La migración 048 DROPEÓ la columna `color` (TEXT DEFAULT '#3B82F6'). No la
--   leía nadie: el color de un evento se deriva enteramente de `categoria`. No
--   volver a agregarla — ver CLAUDE.md → nota técnica 36.
CREATE TABLE public.turnos (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id   UUID REFERENCES public.pacientes(id) ON DELETE SET NULL,
  paciente_nombre_libre TEXT,
  fecha_inicio  TIMESTAMPTZ NOT NULL,
  fecha_fin     TIMESTAMPTZ NOT NULL,
  motivo        TEXT,
  notas         TEXT,
  estado        turno_estado NOT NULL DEFAULT 'pendiente',
  recordatorio_enviado BOOLEAN DEFAULT false,
  medico_id     UUID NOT NULL REFERENCES public.profiles(id),  -- tenant key
  agendado_por  UUID NOT NULL REFERENCES public.profiles(id),
  -- Bloque 4 (versionadas por la migración 030). Nombres reales de los CHECK:
  --   check_turnos_categoria · turnos_origen_check · check_paciente_id_required_for_turno_medico
  categoria     TEXT NOT NULL DEFAULT 'turno_medico'
                CONSTRAINT check_turnos_categoria
                CHECK (categoria IN ('turno_medico','curso','personal','administrativo','recordatorio')),
  origen        TEXT NOT NULL DEFAULT 'manual'
                CONSTRAINT turnos_origen_check CHECK (origen IN ('manual','desde_hc')),
  consulta_id   UUID REFERENCES public.consultas(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Un turno de categoría 'turno_medico' exige paciente asociado.
  CONSTRAINT check_paciente_id_required_for_turno_medico
    CHECK (categoria <> 'turno_medico' OR paciente_id IS NOT NULL)
);
CREATE INDEX idx_turnos_fecha    ON public.turnos(fecha_inicio);
CREATE INDEX idx_turnos_rango    ON public.turnos(fecha_inicio, fecha_fin);
CREATE INDEX idx_turnos_paciente ON public.turnos(paciente_id);
CREATE INDEX idx_turnos_estado   ON public.turnos(estado);
CREATE INDEX idx_turnos_medico   ON public.turnos(medico_id);
-- migración 038 — UN turno por consulta. Lo único que evitaba el duplicado era un SELECT
-- previo en el código de los endpoints de consultas, que pasa por `turnos_select` y por lo
-- tanto dependía de los permisos de lectura: un asistente sin ellos recibía `null` aunque
-- el turno existiera e insertaba un duplicado. El índice lo cierra en la base, sin depender
-- de ningún permiso. Es PARCIAL porque los turnos manuales —la mayoría— tienen
-- consulta_id NULL. (La 039 cerró aparte el lado de los permisos; son dos garantías
-- distintas: ésta cubre el duplicado por consulta, aquélla el solapamiento.)
-- ⚠ Por eso mismo NO alcanza a ningún turno con consulta_id NULL. El único camino que los
--   creaba fuera del flujo de consultas era POST /api/pacientes/[id]/historia (HC vieja),
--   DADO DE BAJA en 2026-08-11 junto con la tabla `historia_clinica`, que quedó dormida.
CREATE UNIQUE INDEX turnos_consulta_id_unico ON public.turnos(consulta_id) WHERE consulta_id IS NOT NULL;

-- ── bloqueos_agenda ─────────────────────────────────────────────────────────
-- Bloqueos de horario (vacaciones, almuerzo, etc.). medico_id = tenant key.
CREATE TABLE public.bloqueos_agenda (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fecha_inicio  TIMESTAMPTZ NOT NULL,
  fecha_fin     TIMESTAMPTZ NOT NULL,
  motivo        TEXT NOT NULL DEFAULT 'No disponible',
  es_recurrente BOOLEAN DEFAULT false,
  recurrencia_fin DATE,
  dias_semana   INTEGER[],                    -- 0=Dom … 6=Sáb
  medico_id     UUID NOT NULL REFERENCES public.profiles(id),  -- tenant key
  creado_por    UUID NOT NULL REFERENCES public.profiles(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- migración 036 — compañera de la 033: recién desde que existe `bloqueos_update` los
  -- bloqueos son editables de verdad, así que tiene sentido registrar CUÁNDO. Lo mantiene
  -- el trigger `bloqueos_updated_at` (ver TRIGGERS). ⚠ Registra el cuándo, NO el quién ni
  -- el qué: no hay un equivalente de `turnos_audit_log` para bloqueos.
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_bloqueos_medico ON public.bloqueos_agenda(medico_id);

-- ── turnos_audit_log ────────────────────────────────────────────────────────
-- Log automático (vía trigger) de cambios en turnos. Desde la migración 040 cubre
-- también los DELETE (antes el borrado no dejaba ningún rastro).
CREATE TABLE public.turnos_audit_log (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- migración 040 — NULLABLE, y la FK pasó de ON DELETE CASCADE a ON DELETE SET NULL.
  -- ⚠ Los dos cambios son el corazón de esa migración: con CASCADE, borrar un turno
  -- borraba TODO su historial de auditoría, así que auditar el DELETE habría sido
  -- escribir una fila que se autodestruye en el mismo statement.
  -- Hay DOS caminos que dejan esta columna en NULL:
  --   1. el SET NULL de la FK, que preserva las filas históricas del turno borrado;
  --   2. la propia fila 'eliminado', que NACE con NULL — en un trigger AFTER DELETE el
  --      turno ya no existe y un INSERT que lo referenciara violaría la FK y abortaría
  --      el borrado entero. El id del turno queda dentro de `detalle` (to_jsonb(OLD)).
  turno_id    UUID REFERENCES public.turnos(id) ON DELETE SET NULL,
  -- migración 040 — TENANT DESNORMALIZADO (backfilleado desde turnos, luego NOT NULL).
  -- Es lo que hace visibles las filas cuyo turno ya no existe: `audit_select` filtra por
  -- esta columna en vez de hacer JOIN contra `turnos`.
  medico_id   UUID NOT NULL,
  usuario_id  UUID NOT NULL REFERENCES public.profiles(id),
  accion      TEXT NOT NULL,                  -- 'creado' | 'modificado' | 'cancelado' | 'reprogramado' | 'eliminado'
  detalle     JSONB,                          -- {antes, despues} · en 'creado'/'eliminado': la fila entera
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_turno   ON public.turnos_audit_log(turno_id);
CREATE INDEX idx_audit_usuario ON public.turnos_audit_log(usuario_id);
-- migración 040 — la RLS nueva filtra por medico_id en cada SELECT.
CREATE INDEX idx_turnos_audit_medico ON public.turnos_audit_log(medico_id);

-- ── pedidos ─────────────────────────────────────────────────────────────────
-- Pedidos de estudios complementarios con PDF y verificación por QR.
CREATE TABLE public.pedidos (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id  UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
  paciente_nombre    TEXT NOT NULL,           -- snapshot al emitir
  paciente_dni       TEXT NOT NULL,
  paciente_dob       DATE NOT NULL,
  obra_social_nombre TEXT,
  numero_afiliado    TEXT,
  diagnostico        TEXT NOT NULL,
  estudios_pedidos   TEXT NOT NULL,
  fecha_pedido       DATE NOT NULL DEFAULT CURRENT_DATE,
  indicaciones       TEXT,
  pdf_path           TEXT,            -- ruta del PDF congelado en el bucket `documentos` (migración 027)
  pdf_generado_at    TIMESTAMPTZ,
  -- migración 028: foto del médico firmante al emitir. Shape (= prop `medico` de la
  -- plantilla PDF): { full_name, titulo, matriculas:[{tipo,numero}], firma_url, logo_url }.
  -- El preview HTML y la regeneración del PDF leen de acá, no de `profiles` en vivo.
  emisor_snapshot    JSONB,
  firmado_por        UUID NOT NULL REFERENCES public.profiles(id),
  codigo_verificacion TEXT UNIQUE NOT NULL DEFAULT upper(substring(md5(random()::text) from 1 for 12)),
  estado             TEXT NOT NULL DEFAULT 'emitido' CHECK (estado IN ('emitido', 'revocado')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pedidos_paciente ON public.pedidos(paciente_id);
CREATE INDEX idx_pedidos_fecha    ON public.pedidos(fecha_pedido);

-- ── certificados ────────────────────────────────────────────────────────────
-- Certificados médicos con PDF y verificación por QR.
CREATE TABLE public.certificados (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id  UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
  paciente_nombre    TEXT NOT NULL,           -- snapshot al emitir
  paciente_dni       TEXT NOT NULL,
  paciente_dob       DATE NOT NULL,
  obra_social_nombre TEXT,
  numero_afiliado    TEXT,
  tipo               certificado_tipo,        -- migración 017: nullable, sin default
  tipo_descripcion   TEXT,
  contenido          TEXT NOT NULL,
  dias_reposo        INTEGER,
  fecha_inicio_reposo DATE,
  fecha_certificado  DATE NOT NULL DEFAULT CURRENT_DATE,
  valido_hasta       DATE,                    -- si < hoy → "expirado" (lógica de display)
  pdf_path           TEXT,            -- ruta del PDF congelado en el bucket `documentos` (migración 027)
  pdf_generado_at    TIMESTAMPTZ,
  -- migración 028: foto del médico firmante al emitir. Shape (= prop `medico` de la
  -- plantilla PDF): { full_name, titulo, matriculas:[{tipo,numero}], firma_url, logo_url }.
  -- El preview HTML y la regeneración del PDF leen de acá, no de `profiles` en vivo.
  emisor_snapshot    JSONB,
  firmado_por        UUID NOT NULL REFERENCES public.profiles(id),
  codigo_verificacion TEXT UNIQUE NOT NULL DEFAULT upper(substring(md5(random()::text) from 1 for 12)),
  estado             TEXT NOT NULL DEFAULT 'emitido' CHECK (estado IN ('emitido', 'revocado')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_certificados_paciente ON public.certificados(paciente_id);
CREATE INDEX idx_certificados_fecha    ON public.certificados(fecha_certificado);

-- ── recetas ─────────────────────────────────────────────────────────────────
-- Recetas digitales (estructura lista; emisión bloqueada hasta cumplir ANMAT).
-- Solo el médico puede crear/modificar; los asistentes solo pueden ver.
CREATE TABLE public.recetas (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paciente_id  UUID NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
  paciente_nombre    TEXT NOT NULL,
  paciente_dni       TEXT NOT NULL,
  paciente_dob       DATE NOT NULL,
  obra_social_nombre TEXT,
  numero_afiliado    TEXT,
  diagnostico        TEXT NOT NULL,
  medicacion         TEXT NOT NULL,
  fecha_receta       DATE NOT NULL DEFAULT CURRENT_DATE,
  -- ⚠ EN LA BASE ESTA COLUMNA TIENE UN DEFAULT QUE ACÁ NO SE PUEDE ESCRIBIR:
  --   `(fecha_receta + '30 days'::interval)`, o sea una referencia a OTRA COLUMNA de
  --   la misma fila. Postgres NO permite crear eso por DDL, así que ni este archivo ni
  --   el baseline pueden reproducirlo. Es el CUARTO caso de cambio hecho a mano sobre
  --   la base sin migración que lo registre (la 009 crea la columna sin default).
  --   Inocuo hoy: la emisión de recetas está bloqueada por ANMAT y nadie inserta filas.
  --   Ver CLAUDE.md → nota técnica 31 y PENDIENTES.md → Bloque A.
  fecha_vencimiento  DATE,
  numero_receta      TEXT UNIQUE,
  firma_digital_ref  TEXT,
  pdf_path           TEXT,
  pdf_generado_at    TIMESTAMPTZ,
  firmado_por  UUID NOT NULL REFERENCES public.profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_recetas_paciente ON public.recetas(paciente_id);
CREATE INDEX idx_recetas_fecha    ON public.recetas(fecha_receta);
CREATE INDEX idx_recetas_numero   ON public.recetas(numero_receta);

-- ── difusion_posts ──────────────────────────────────────────────────────────
-- Posts de difusión/comunicación. medico_id = tenant key.
CREATE TABLE public.difusion_posts (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  titulo       TEXT NOT NULL,
  contenido    TEXT NOT NULL,
  estado       difusion_estado NOT NULL DEFAULT 'borrador',
  canal        difusion_canal DEFAULT 'email',
  asunto_email TEXT,
  imagen_path  TEXT,
  medico_id    UUID NOT NULL REFERENCES public.profiles(id),  -- tenant key
  creado_por   UUID NOT NULL REFERENCES public.profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_difusion_estado  ON public.difusion_posts(estado);
CREATE INDEX idx_difusion_created ON public.difusion_posts(created_at DESC);
CREATE INDEX idx_difusion_medico  ON public.difusion_posts(medico_id);

-- ── difusion_envios ─────────────────────────────────────────────────────────
-- Historial de envíos de un post de difusión. EN USO desde la tanda de difusión por
-- email (2026-07-27): la puebla POST /api/difusion/enviar con UNA FILA POR DESTINATARIO
-- (enviado_ok, error_msg, enviado_at, enviado_por, email_destino, canal='email').
-- Además de log, es la fuente de dos cosas: el conteo del TOPE DIARIO de 100 emails por
-- tenant (filas con enviado_at dentro del día) y el resumen de envío + lista de fallidos
-- del detalle del comunicado. tel_destino sigue sin uso (canal WhatsApp no implementado).
CREATE TABLE public.difusion_envios (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id      UUID NOT NULL REFERENCES public.difusion_posts(id) ON DELETE CASCADE,
  paciente_id  UUID REFERENCES public.pacientes(id) ON DELETE SET NULL,
  email_destino TEXT,
  tel_destino   TEXT,
  canal         difusion_canal NOT NULL,
  enviado_ok   BOOLEAN DEFAULT false,
  error_msg    TEXT,
  enviado_at   TIMESTAMPTZ,
  enviado_por  UUID NOT NULL REFERENCES public.profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_envios_post     ON public.difusion_envios(post_id);
CREATE INDEX idx_envios_paciente ON public.difusion_envios(paciente_id);

-- ── solicitudes_asistente ───────────────────────────────────────────────────
-- Workflow de vinculación asistente ↔ médico (onboarding).
CREATE TABLE public.solicitudes_asistente (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  solicitante_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  medico_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  estado          TEXT NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  mensaje         TEXT,
  respondido_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
  -- ⚠ La UNIQUE(solicitante_id, medico_id) que la 010 declaraba acá YA NO EXISTE: la
  --   migración 034 la dropeó y la reemplazó por el índice único PARCIAL de abajo.
);
CREATE INDEX idx_solicitudes_medico      ON public.solicitudes_asistente(medico_id);
CREATE INDEX idx_solicitudes_solicitante ON public.solicitudes_asistente(solicitante_id);
CREATE INDEX idx_solicitudes_estado      ON public.solicitudes_asistente(estado);
-- migración 034 — una sola solicitud PENDIENTE por par, en vez de una sola en toda la
-- historia. La constraint anterior no contemplaba `estado`, así que la fila vieja
-- ('aprobada' tras una desvinculación, o 'rechazada') ocupaba el cupo del par para siempre
-- y el asistente quedaba sin poder reingresar con ese médico.
-- ⚠ Es un ÍNDICE y no una CONSTRAINT porque Postgres NO admite constraints UNIQUE parciales
--   (no existe `ADD CONSTRAINT … UNIQUE (…) WHERE …`). Por eso el objeto aparece en
--   pg_indexes / pg_index y NO en pg_constraint; a efectos de integridad es equivalente
--   (mismo SQLSTATE 23505, que es el que la app ya traducía).
CREATE UNIQUE INDEX solicitudes_asistente_solicitante_medico_pendiente_key
  ON public.solicitudes_asistente(solicitante_id, medico_id) WHERE estado = 'pendiente';

-- ── notas ───────────────────────────────────────────────────────────────────
-- Notas personales por usuario (cualquier rol). RLS personal por user_id.
CREATE TABLE public.notas (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo     TEXT        NOT NULL CHECK (char_length(titulo) BETWEEN 1 AND 200),
  cuerpo     TEXT        NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notas_user_id_idx      ON public.notas(user_id);
CREATE INDEX notas_user_created_idx ON public.notas(user_id, created_at DESC);

-- ── servicios ────────────────────────────────────────────────────────────
-- Migración 052 (diciembre de 2026). Primera tabla de la sección FINANZAS: lo que cobra
-- cada profesional, con su precio. Ver CLAUDE.md → regla de negocio 18 y nota técnica 55.
--   · Los define cada profesional: no hay lista fija ni supuestos de especialidad.
--   · `precio` es el VIGENTE. Cada cobro guarda su propio importe y su propio concepto.
--   · Un servicio usado se DESACTIVA (`activo = false`), no se borra.
--   · El nombre es único por consultorio sin distinguir mayúsculas ni espacios.
CREATE TABLE public.servicios (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id  UUID NOT NULL REFERENCES public.profiles(id),  -- tenant key
  nombre     TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 120),
  precio     NUMERIC(12,2) NOT NULL CHECK (precio >= 0),
  activo     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX servicios_medico_nombre_key
  ON public.servicios (medico_id, lower(btrim(nombre)));
CREATE TRIGGER servicios_updated_at
  BEFORE UPDATE ON public.servicios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── cargos, cobros y cobro_aplicaciones ─────────────────────────────────────
-- Migraciones 053 y 055 (diciembre de 2026). EL DINERO. Ver CLAUDE.md → regla de negocio
-- 18 y notas técnicas 56 y 58.
--   · `cargos`: lo que se DEBE por una atención, repartido entre el paciente y un tercero
--     que paga ("financiador": obra social, prepaga, mutual).
--   · `cobros`: lo que ENTRÓ, con fecha y medio de pago.
--   · `cobro_aplicaciones` (mig. 055): qué parte de un cobro paga qué cargo. Es lo que
--     permite pagar una atención en partes y otro día. `inicial` marca la aplicación que
--     nació junto con su cargo (el paciente pagó en el momento).
--   · ⚠ LO QUE SE DEBE NO SE GUARDA: se calcula (importe del cargo menos sus aplicaciones
--     de cobros vigentes). Ver la función `finanzas_pagado`.
--   · ⚠ NADIE ESCRIBE DIRECTO: los usuarios solo leen, y solo con `ver_finanzas`. Se
--     escriben únicamente con las funciones `registrar_cargo`, `registrar_pago`,
--     `anular_cobro` y `anular_cargo` (sección FUNCIONES).
--   · Nada se edita ni se borra: se ANULA. Un CHECK obliga a que la anulación esté completa.
--   · Lo que puede cambiar se guarda COPIADO: concepto, nombre del financiador, medio de pago.
--   · Un turno, como mucho un cargo vigente (índice único parcial): la barrera contra el
--     doble cobro, también el simultáneo.
--   · Una aplicación es del mismo consultorio y del mismo paciente que su cobro y que su
--     cargo (dos FK compuestas).
--   · Un cargo puede tener importe cero para el paciente si lo cubre un financiador (055).
--   · ON DELETE RESTRICT hacia pacientes y servicios; SET NULL hacia turnos y obras sociales.
CREATE TABLE public.cargos (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id                  uuid NOT NULL REFERENCES public.profiles(id),
  paciente_id                uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
  fecha                      date NOT NULL,
  servicio_id                uuid REFERENCES public.servicios(id) ON DELETE RESTRICT,
  concepto                   text NOT NULL CHECK (char_length(btrim(concepto)) BETWEEN 1 AND 120),
  importe_paciente           numeric(12,2) NOT NULL CHECK (importe_paciente >= 0),
  importe_financiador        numeric(12,2) NOT NULL DEFAULT 0 CHECK (importe_financiador >= 0),
  financiador_obra_social_id integer REFERENCES public.obras_sociales(id) ON DELETE SET NULL,
  financiador_nombre         text CHECK (financiador_nombre IS NULL
                                         OR char_length(btrim(financiador_nombre)) BETWEEN 1 AND 120),
  turno_id                   uuid REFERENCES public.turnos(id) ON DELETE SET NULL,
  nro_comprobante            text CHECK (nro_comprobante IS NULL
                                         OR char_length(btrim(nro_comprobante)) BETWEEN 1 AND 40),
  notas                      text CHECK (notas IS NULL OR char_length(btrim(notas)) BETWEEN 1 AND 500),
  estado                     text NOT NULL DEFAULT 'vigente' CHECK (estado IN ('vigente', 'anulado')),
  anulado_at                 timestamptz,
  anulado_por                uuid REFERENCES public.profiles(id),
  anulado_motivo             text,
  creado_por                 uuid NOT NULL REFERENCES public.profiles(id),
  created_at                 timestamptz NOT NULL DEFAULT now(),
  -- Cero para el paciente solo si hay financiador (migración 055).
  CONSTRAINT cargos_importe_positivo
    CHECK (importe_paciente + importe_financiador > 0 OR financiador_nombre IS NOT NULL),
  -- Sin financiador no hay importe ni obra social del financiador.
  CONSTRAINT cargos_financiador_coherente
    CHECK (financiador_nombre IS NOT NULL
           OR (importe_financiador = 0 AND financiador_obra_social_id IS NULL)),
  -- La anulación está completa o no está.
  CONSTRAINT cargos_anulacion_coherente
    CHECK ((estado = 'vigente' AND anulado_at IS NULL AND anulado_por IS NULL AND anulado_motivo IS NULL)
        OR (estado = 'anulado' AND anulado_at IS NOT NULL AND anulado_por IS NOT NULL
            AND char_length(btrim(anulado_motivo)) BETWEEN 3 AND 300)),
  -- Destino de la FK compuesta de `cobro_aplicaciones`.
  CONSTRAINT cargos_id_medico_paciente_key UNIQUE (id, medico_id, paciente_id)
);
CREATE INDEX cargos_medico_fecha_idx ON public.cargos (medico_id, fecha);
CREATE INDEX cargos_paciente_idx     ON public.cargos (paciente_id);
CREATE INDEX cargos_servicio_idx     ON public.cargos (servicio_id) WHERE servicio_id IS NOT NULL;
-- Un turno, como mucho un cargo vigente.
CREATE UNIQUE INDEX cargos_turno_vigente_key
  ON public.cargos (turno_id) WHERE turno_id IS NOT NULL AND estado = 'vigente';

CREATE TABLE public.cobros (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id      uuid NOT NULL REFERENCES public.profiles(id),
  paciente_id    uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
  fecha          date NOT NULL,
  importe        numeric(12,2) NOT NULL CHECK (importe > 0),
  medio_pago     text NOT NULL CHECK (char_length(btrim(medio_pago)) BETWEEN 1 AND 40),
  estado         text NOT NULL DEFAULT 'vigente' CHECK (estado IN ('vigente', 'anulado')),
  anulado_at     timestamptz,
  anulado_por    uuid REFERENCES public.profiles(id),
  anulado_motivo text,
  registrado_por uuid NOT NULL REFERENCES public.profiles(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cobros_anulacion_coherente
    CHECK ((estado = 'vigente' AND anulado_at IS NULL AND anulado_por IS NULL AND anulado_motivo IS NULL)
        OR (estado = 'anulado' AND anulado_at IS NOT NULL AND anulado_por IS NOT NULL
            AND char_length(btrim(anulado_motivo)) BETWEEN 3 AND 300)),
  -- Destino de la FK compuesta de `cobro_aplicaciones` (migración 055).
  CONSTRAINT cobros_id_medico_paciente_key UNIQUE (id, medico_id, paciente_id)
);
CREATE INDEX cobros_medico_fecha_idx ON public.cobros (medico_id, fecha);
CREATE INDEX cobros_paciente_idx     ON public.cobros (paciente_id);

CREATE TABLE public.cobro_aplicaciones (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id   uuid NOT NULL REFERENCES public.profiles(id),
  paciente_id uuid NOT NULL REFERENCES public.pacientes(id) ON DELETE RESTRICT,
  cobro_id    uuid NOT NULL,
  cargo_id    uuid NOT NULL,
  importe     numeric(12,2) NOT NULL CHECK (importe > 0),
  -- La aplicación nació junto con su cargo (el paciente pagó en el momento).
  inicial     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cobro_aplicaciones_cobro_fkey
    FOREIGN KEY (cobro_id, medico_id, paciente_id)
    REFERENCES public.cobros (id, medico_id, paciente_id) ON DELETE RESTRICT,
  CONSTRAINT cobro_aplicaciones_cargo_fkey
    FOREIGN KEY (cargo_id, medico_id, paciente_id)
    REFERENCES public.cargos (id, medico_id, paciente_id) ON DELETE RESTRICT,
  CONSTRAINT cobro_aplicaciones_cobro_cargo_key UNIQUE (cobro_id, cargo_id)
);
CREATE INDEX cobro_aplicaciones_cargo_idx    ON public.cobro_aplicaciones (cargo_id);
CREATE INDEX cobro_aplicaciones_paciente_idx ON public.cobro_aplicaciones (paciente_id);

-- ── mensajes_internos ───────────────────────────────────────────────────────
-- Mensajería interna asíncrona (individual o grupal). medico_id = tenant key.
-- ⚠ Esta tabla tiene REPLICA IDENTITY FULL (migración 032) y está en la publicación
--   `supabase_realtime` (migración 023). Ver la sección REALTIME al final.
CREATE TABLE public.mensajes_internos (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  remitente_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destinatario_id UUID        REFERENCES auth.users(id) ON DELETE CASCADE,  -- NULL si es_grupal
  es_grupal       BOOLEAN     NOT NULL DEFAULT false,
  asunto          TEXT        NOT NULL CHECK (char_length(asunto) BETWEEN 1 AND 200),
  cuerpo          TEXT        NOT NULL DEFAULT '',
  leido           BOOLEAN     NOT NULL DEFAULT false,
  leido_at        TIMESTAMPTZ,
  parent_id       UUID        REFERENCES public.mensajes_internos(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- migración 047. Fecha del último mensaje del HILO. Solo es significativa en los
  -- mensajes RAÍZ (parent_id IS NULL), que son los que lista la bandeja: en una respuesta
  -- vale su propio created_at y NO SE LEE NUNCA. La mantiene el trigger
  -- `mensajes_actividad_trigger` (ver TRIGGERS). ⚠ NO se recalcula al borrar, a propósito.
  -- ⚠ No se llama `updated_at` a propósito: acá significa "pasó algo en el HILO", no "se
  -- modificó esta fila" — el nombre convencional invitaría a colgarle set_updated_at().
  ultima_actividad_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT mensajes_destinatario_check
    CHECK (es_grupal = true OR destinatario_id IS NOT NULL)
);
CREATE INDEX mensajes_destinatario_idx  ON public.mensajes_internos(destinatario_id, created_at DESC);
CREATE INDEX mensajes_remitente_idx     ON public.mensajes_internos(remitente_id, created_at DESC);
CREATE INDEX mensajes_medico_grupal_idx ON public.mensajes_internos(medico_id, es_grupal, created_at DESC);
-- migración 047 — los dos PARCIALES:
--   · bandeja: tenant primero (igualdad) y columna de orden después, así sirve al WHERE y al
--     ORDER BY de una sola pasada, y la paginación por keyset lo recorre directo.
--   · parent : cierra una carencia PREEXISTENTE — filtran por `parent_id` el paso 3 de
--     `obtenerBandeja`, `obtenerHilo` y el borrado de respuestas de `eliminarMensaje`, y
--     ninguno de los 3 índices de arriba lo cubría.
CREATE INDEX mensajes_bandeja_idx ON public.mensajes_internos(medico_id, ultima_actividad_at DESC)
  WHERE parent_id IS NULL;
CREATE INDEX mensajes_parent_idx  ON public.mensajes_internos(parent_id, created_at)
  WHERE parent_id IS NOT NULL;

-- ── mensajes_lecturas ───────────────────────────────────────────────────────
-- Registro de lecturas de mensajes grupales (uno por usuario que leyó).
CREATE TABLE public.mensajes_lecturas (
  mensaje_id  UUID        NOT NULL REFERENCES public.mensajes_internos(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leido_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (mensaje_id, user_id)
);
CREATE INDEX mensajes_lecturas_user_idx ON public.mensajes_lecturas(user_id);


-- ── notificaciones ──────────────────────────────────────────────────────────
-- Versionada por la migración 030. Avisos del sistema para el médico.
-- Referencias en el código:
--   · SELECT  → src/app/(app)/notificaciones/page.tsx        (.eq('medico_id', ...))
--   · INSERT  → src/app/api/turnero/route.ts                 (turno agendado por asistente)
--   · INSERT  → src/app/api/cron/recordatorios/route.ts      (recordatorio 24hs enviado)
CREATE TABLE public.notificaciones (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id  UUID        NOT NULL REFERENCES public.profiles(id),
  titulo     TEXT        NOT NULL,
  mensaje    TEXT        NOT NULL,
  tipo       TEXT        NOT NULL,
  leida      BOOLEAN     DEFAULT false,
  payload    JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
-- Índices verificados contra pg_indexes de la base real; la migración 030 los crea
-- con estos mismos nombres y definiciones.
CREATE INDEX idx_notificaciones_medico  ON public.notificaciones(medico_id);
CREATE INDEX idx_notificaciones_leida   ON public.notificaciones(medico_id, leida);
CREATE INDEX idx_notificaciones_created ON public.notificaciones(created_at DESC);

ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;

-- RLS de notificaciones (el médico solo ve/gestiona las propias).
-- ⚠ ASIMETRÍA INTENCIONAL: el INSERT usa get_medico_id() y los otros tres auth.uid().
--   Es a propósito: un ASISTENTE inserta la notificación EN NOMBRE de su médico al
--   agendar un turno (src/app/api/turnero/route.ts) → get_medico_id() resuelve al id
--   del médico del tenant y el WITH CHECK lo permite. Con auth.uid() ese insert
--   fallaría. Los select/update/delete sí usan auth.uid(): solo el propio médico lee
--   y gestiona sus notificaciones.
--   (La migración 029 dropeó la política duplicada "Medicos ven sus propias
--    notificaciones", redundante con notificaciones_select.)
CREATE POLICY "notificaciones_select" ON public.notificaciones
  FOR SELECT TO authenticated USING (medico_id = auth.uid());
CREATE POLICY "notificaciones_insert" ON public.notificaciones
  FOR INSERT TO authenticated WITH CHECK (medico_id = get_medico_id());
CREATE POLICY "notificaciones_update" ON public.notificaciones
  FOR UPDATE TO authenticated USING (medico_id = auth.uid());
CREATE POLICY "notificaciones_delete" ON public.notificaciones
  FOR DELETE TO authenticated USING (medico_id = auth.uid());


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ FUNCIONES                                                                  │
-- └──────────────────────────────────────────────────────────────────────────┘

-- Trigger genérico: setea updated_at = now() en cada UPDATE.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Trigger en auth.users: crea el profile automáticamente al registrarse.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    LEFT(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), NEW.email, 'Usuario'), 100),
    CASE
      WHEN NEW.raw_user_meta_data->>'role' IN ('medico', 'asistente') THEN NEW.raw_user_meta_data->>'role'
      ELSE 'asistente'
    END
  );
  RETURN NEW;
END;
$$;

-- Resuelve el tenant key del usuario actual: su id si es médico, su medico_id si
-- es asistente. Base de casi todas las políticas RLS multi-tenant.
-- ⚠ `SET search_path = public` desde la migración 046: era la ÚNICA SECURITY DEFINER del
--   esquema sin fijarlo —y la más usada—. Riesgo de comportamiento nulo: el cuerpo no
--   cambió y ya calificaba `public.profiles`. Mismo criterio que la 025 aplicó a
--   verificar_documento() y log_turno_cambio().
CREATE OR REPLACE FUNCTION public.get_medico_id()
RETURNS uuid AS $$
  SELECT CASE
    WHEN role = 'medico'    THEN id
    WHEN role = 'asistente' THEN medico_id
    ELSE NULL
  END
  FROM public.profiles WHERE id = auth.uid()
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Helpers SECURITY DEFINER para evitar recursión RLS en profiles.
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
RETURNS text AS $$
  SELECT role FROM public.profiles WHERE id = user_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_user_medico_id(user_id uuid)
RETURNS uuid AS $$
  SELECT medico_id FROM public.profiles WHERE id = user_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Verificación genérica de permisos: TRUE si es médico, o si es asistente con el
-- permiso booleano correspondiente. Usa IF/ELSIF explícito (sin SQL dinámico).
CREATE OR REPLACE FUNCTION public.check_permiso(user_id uuid, permiso text)
RETURNS boolean AS $$
DECLARE
  v_role text;
  v_result boolean;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = user_id;
  IF v_role = 'medico' THEN RETURN TRUE; END IF;

  IF    permiso = 'ver_pacientes'        THEN SELECT ver_pacientes        INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'editar_pacientes'     THEN SELECT editar_pacientes     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_historia_clinica' THEN SELECT ver_historia_clinica INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'crear_consultas'      THEN SELECT crear_consultas      INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'finalizar_consultas'  THEN SELECT finalizar_consultas  INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_turnos'           THEN SELECT ver_turnos           INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'gestionar_turnos'     THEN SELECT gestionar_turnos     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_pedidos'          THEN SELECT ver_pedidos          INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'crear_pedidos'        THEN SELECT crear_pedidos        INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_certificados'     THEN SELECT ver_certificados     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'crear_certificados'   THEN SELECT crear_certificados   INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'acceso_mensajeria'    THEN SELECT acceso_mensajeria    INTO v_result FROM public.profiles WHERE id = user_id;
  -- migración 052 — las dos ramas de Finanzas. El resto de la función no cambió.
  ELSIF permiso = 'registrar_cobros'     THEN SELECT registrar_cobros     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_finanzas'         THEN SELECT ver_finanzas         INTO v_result FROM public.profiles WHERE id = user_id;
  ELSE RETURN FALSE;
  END IF;

  RETURN COALESCE(v_result, FALSE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public;

-- Wrappers legacy (delegan en check_permiso).
CREATE OR REPLACE FUNCTION public.check_asistente_ver_hc(user_id uuid)
RETURNS boolean AS $$ SELECT public.check_permiso(user_id, 'ver_historia_clinica'); $$
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

CREATE OR REPLACE FUNCTION public.check_asistente_editar_agenda(user_id uuid)
RETURNS boolean AS $$ SELECT public.check_permiso(user_id, 'ver_turnos'); $$
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Trigger: registra en turnos_audit_log cada alta/cambio/BORRADO de un turno.
-- SECURITY DEFINER con search_path fijo (migración 025).
-- Reescrita por la migración 040: se sumó la rama DELETE y la columna `medico_id` a los
-- tres INSERT (es NOT NULL: sin ella el trigger fallaría en la primera alta). Las ramas
-- INSERT y UPDATE conservan su semántica EXACTA (mismo actor, mismo CASE, mismo detalle).
CREATE OR REPLACE FUNCTION public.log_turno_cambio()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.turnos_audit_log (turno_id, medico_id, usuario_id, accion, detalle)
    VALUES (NEW.id, NEW.medico_id, NEW.agendado_por, 'creado', to_jsonb(NEW));
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.turnos_audit_log (turno_id, medico_id, usuario_id, accion, detalle)
    VALUES (
      NEW.id,
      NEW.medico_id,
      COALESCE(auth.uid(), NEW.agendado_por),
      CASE
        WHEN NEW.estado = 'cancelado'             THEN 'cancelado'
        WHEN OLD.fecha_inicio <> NEW.fecha_inicio THEN 'reprogramado'
        ELSE 'modificado'
      END,
      jsonb_build_object('antes', to_jsonb(OLD), 'despues', to_jsonb(NEW))
    );
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    -- ⚠ `turno_id` va NULL, NO `OLD.id`: en un trigger AFTER DELETE el turno ya no
    -- existe, y un INSERT que lo referencie viola la FK y aborta el borrado entero.
    -- `ON DELETE SET NULL` gobierna las filas hijas que YA existen; no habilita insertar
    -- una hija nueva apuntando a un padre que se fue. El id del turno queda en `detalle`.
    INSERT INTO public.turnos_audit_log (turno_id, medico_id, usuario_id, accion, detalle)
    VALUES (
      NULL,
      OLD.medico_id,
      -- Red de seguridad: si el borrado lo hace el admin client (service_role, sin
      -- sesión), auth.uid() es NULL y usuario_id es NOT NULL → el INSERT fallaría y se
      -- llevaría puesto el DELETE. Cae en quien agendó el turno. Mismo patrón que UPDATE.
      COALESCE(auth.uid(), OLD.agendado_por),
      'eliminado',
      to_jsonb(OLD)
    );
    -- En un trigger AFTER el retorno se ignora, pero por corrección devuelve OLD.
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger: sube `mensajes_internos.ultima_actividad_at` de la RAÍZ cuando entra una
-- respuesta. Migración 047.
--
-- ⚠⚠ POR QUÉ ES SECURITY DEFINER, Y DE QUÉ DEPENDE ESO
--   Hace un UPDATE sobre `mensajes_internos`, así que tiene que atravesar
--   `mensajes_marcar_leido`, la ÚNICA política de UPDATE de la tabla
--   (NOT es_grupal AND destinatario_id = auth.uid()). Evaluada contra la RAÍZ, esa política
--   BLOQUEA 2 de los 3 casos: raíz grupal (NOT es_grupal = FALSE) y raíz individual
--   respondida por su REMITENTE original (el destinatario de la raíz es el otro). Solo pasa
--   el caso "me escribieron y contesto".
--   ⚠ Y bloquearía EN SILENCIO: un UPDATE cuyas filas no pasan el USING no da error, afecta
--   0 filas (la lección de la 033 aplicada a un trigger). SECURITY DEFINER lo hace correr
--   como el owner, que bypassa RLS — igual que log_turno_cambio() (040).
--   ⚠⚠ ESO EXIGE QUE LA TABLA NO TENGA `FORCE ROW LEVEL SECURITY`. Hoy NINGUNA tabla del
--   esquema la declara. Si alguna vez se activara sobre `mensajes_internos`, ESTE TRIGGER
--   DEJARÍA DE ACTUALIZAR LA RAÍZ, EN SILENCIO, y el orden de la bandeja se congelaría sin
--   que nadie lo note. No hay forma de que la base avise.
--
-- ⚠ RECURSIÓN: no la hay porque es AFTER INSERT y ejecuta un UPDATE (un UPDATE no dispara
--   un trigger de INSERT). Agregarle `OR UPDATE` al trigger SÍ la introduciría.
CREATE OR REPLACE FUNCTION public.bump_actividad_hilo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Las tres condiciones importan:
  --   1. id = NEW.parent_id                  → la raíz del hilo.
  --   2. medico_id = NEW.medico_id           → GUARDA DE TENANT. La FK garantiza que el
  --      padre exista, no que sea del mismo consultorio: sin esto, una respuesta con
  --      `parent_id` de otro tenant subiría el hilo ajeno al tope de su bandeja.
  --   3. ultima_actividad_at < NEW.created_at → MONOTONÍA. Un insert con fecha vieja
  --      (importación, backdating) no puede BAJAR la actividad; y es la red anti-recursión.
  -- ⚠ Si ninguna fila coincide NO PASA NADA y el INSERT sigue: el trigger no debe abortar
  -- el envío de un mensaje válido por una anomalía de parentesco. Falla silenciosa POR
  -- DISEÑO, al revés que el NOT NULL de la columna.
  UPDATE public.mensajes_internos
  SET    ultima_actividad_at = NEW.created_at
  WHERE  id                  = NEW.parent_id
    AND  medico_id           = NEW.medico_id
    AND  ultima_actividad_at < NEW.created_at;

  RETURN NEW;   -- en un trigger AFTER el retorno se ignora
END;
$$;

-- Verificación pública de documentos (QR). SECURITY DEFINER: la usa el
-- admin client (service_role) en /verificar/[codigo] sin login.
-- Endurecida en la migración 025 (Ley 25.326, minimización de datos sensibles):
--   · Fija SET search_path = public.
--   · NO expone DNI completo ni contenido clínico. Devuelve el DNI enmascarado
--     (paciente_dni_masked: solo los últimos 3 dígitos) y omite el contenido.
--   · EXECUTE revocado de PUBLIC; solo service_role y postgres pueden invocarla.
CREATE OR REPLACE FUNCTION public.verificar_documento(codigo text)
RETURNS TABLE (
  id uuid, tipo_documento text, fecha_emision date,
  medico_nombre text, medico_titulo text, medico_matriculas jsonb,
  paciente_nombre text, paciente_dni_masked text,
  estado text, valido_hasta date
) SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT c.id, 'certificado'::text, c.fecha_certificado,
         p.full_name, p.titulo, p.matriculas,
         c.paciente_nombre,
         CASE
           WHEN c.paciente_dni IS NULL      THEN NULL
           WHEN length(c.paciente_dni) <= 3 THEN repeat('•', length(c.paciente_dni))
           ELSE repeat('•', length(c.paciente_dni) - 3) || right(c.paciente_dni, 3)
         END::text,
         c.estado, c.valido_hasta
  FROM public.certificados c
  JOIN public.profiles p ON c.firmado_por = p.id
  WHERE c.codigo_verificacion = codigo
  UNION ALL
  SELECT ped.id, 'pedido'::text, ped.fecha_pedido,
         p.full_name, p.titulo, p.matriculas,
         ped.paciente_nombre,
         CASE
           WHEN ped.paciente_dni IS NULL      THEN NULL
           WHEN length(ped.paciente_dni) <= 3 THEN repeat('•', length(ped.paciente_dni))
           ELSE repeat('•', length(ped.paciente_dni) - 3) || right(ped.paciente_dni, 3)
         END::text,
         ped.estado, NULL::date
  FROM public.pedidos ped
  JOIN public.profiles p ON ped.firmado_por = p.id
  WHERE ped.codigo_verificacion = codigo;
END;
$$ LANGUAGE plpgsql;

-- Solo el servidor (admin client / service_role) puede ejecutarla. Ver migración 025.
REVOKE EXECUTE ON FUNCTION public.verificar_documento(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.verificar_documento(text) TO service_role;
GRANT  EXECUTE ON FUNCTION public.verificar_documento(text) TO postgres;

-- Agregados de la sección /estadisticas. Migración 049 (aplicada el 2026-12-14).
--   · La ÚNICA función que la app llama como RPC con el cliente de SESIÓN.
--   · SECURITY INVOKER a propósito: la RLS de `turnos`, `consultas` y `turnos_audit_log`
--     sigue aplicando, y además cada consulta filtra `medico_id = auth.uid()`.
--   · Solo el médico titular: cualquier otro rol recibe 42501. EXECUTE revocado de PUBLIC
--     y de anon; solo `authenticated`.
--   · Devuelve UN `jsonb` de conteos; los cocientes los arma la app
--     (`src/lib/estadisticas/metricas.ts`). Qué cuenta cada número: CLAUDE.md → regla 16.
--   · ⚠ La sesión de Postgres es UTC: todo agrupamiento va sobre
--     `columna AT TIME ZONE 'America/Argentina/Buenos_Aires'`.
--   · ⚠ `v_piso` (año 2000) va atada a `FECHA_MINIMA_PERSONALIZADO` de
--     `src/lib/estadisticas/periodo.ts`. Ver CLAUDE.md → nota técnica 47.
--   · ⚠ NO está en `000_baseline.sql`: es posterior. Entorno nuevo = baseline + 049.
--   El encabezado completo, con los porqués, está en el archivo de la migración.
CREATE OR REPLACE FUNCTION public.estadisticas_consultorio(
  p_desde        timestamptz,
  p_hasta        timestamptz,
  p_granularidad text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_medico     uuid := auth.uid();
  v_tz         constant text := 'America/Argentina/Buenos_Aires';
  -- Piso de "todo el historial": ver el encabezado (dato corrupto del año 0006).
  v_piso       constant timestamptz := '2000-01-01 00:00:00+00';
  v_desde      timestamptz := p_desde;
  v_trunc      text;
  v_paso       interval;
  v_ini        timestamp;   -- inicio (local AR) del primer intervalo
  v_fin        timestamp;   -- inicio (local AR) del último intervalo
  v_intervalos integer;
  v_resultado  jsonb;
BEGIN
  -- ── Autorización ──────────────────────────────────────────────────────────
  IF v_medico IS NULL OR public.get_user_role(v_medico) IS DISTINCT FROM 'medico' THEN
    RAISE EXCEPTION 'Solo el médico titular puede ver las estadísticas'
      USING ERRCODE = '42501';
  END IF;

  -- ── Validaciones ──────────────────────────────────────────────────────────
  IF p_granularidad IS NULL OR p_granularidad NOT IN ('dia', 'semana', 'mes') THEN
    RAISE EXCEPTION 'Granularidad inválida: %', p_granularidad
      USING ERRCODE = '22023';
  END IF;

  IF p_hasta IS NULL THEN
    RAISE EXCEPTION 'p_hasta es obligatorio' USING ERRCODE = '22004';
  END IF;

  v_trunc := CASE p_granularidad WHEN 'dia' THEN 'day' WHEN 'semana' THEN 'week' ELSE 'month' END;
  v_paso  := CASE p_granularidad WHEN 'dia' THEN interval '1 day'
                                 WHEN 'semana' THEN interval '1 week'
                                 ELSE interval '1 month' END;

  -- ── p_desde NULL = todo el historial ──────────────────────────────────────
  -- El instante más antiguo entre los turnos médicos y las consultas finalizadas
  -- del tenant. Solo se miran filas ANTERIORES a p_hasta: un tenant cuyos únicos
  -- datos son turnos futuros no tiene historial que mostrar en este período.
  -- Y solo filas desde v_piso: una fecha corrupta (año 0006) no fija el inicio.
  IF v_desde IS NULL THEN
    SELECT min(x) INTO v_desde
    FROM (
      SELECT min(t.fecha_inicio) AS x
      FROM public.turnos t
      WHERE t.medico_id = v_medico
        AND t.categoria = 'turno_medico'
        AND t.fecha_inicio < p_hasta
        AND t.fecha_inicio >= v_piso
      UNION ALL
      SELECT min(c.fecha_hora)
      FROM public.consultas c
      WHERE c.medico_id = v_medico
        AND c.estado = 'finalizada'
        AND c.fecha_hora < p_hasta
        AND c.fecha_hora >= v_piso
    ) s;

    -- Sin datos: ceros y serie vacía. `desde` va NULL (no hay instante efectivo).
    IF v_desde IS NULL THEN
      RETURN jsonb_build_object(
        'desde', NULL,
        'hasta', p_hasta,
        'granularidad', p_granularidad,
        'turnos', jsonb_build_object('total', 0, 'por_estado', '[]'::jsonb, 'reprogramados', 0),
        'consultas', jsonb_build_object('total', 0),
        'pacientes', jsonb_build_object(
          'atendidos', 0, 'nuevos', 0, 'recurrentes', 0, 'una_vez', 0, 'mas_de_una', 0
        ),
        'serie', '[]'::jsonb
      );
    END IF;
  END IF;

  IF v_desde >= p_hasta THEN
    RAISE EXCEPTION 'El período es vacío: desde debe ser anterior a hasta'
      USING ERRCODE = '22023';
  END IF;

  -- ── Tope de intervalos ────────────────────────────────────────────────────
  -- Se calcula aritméticamente ANTES de generar la serie, para no materializar
  -- un generate_series enorme solo para rechazarlo.
  v_ini := date_trunc(v_trunc, v_desde AT TIME ZONE v_tz);
  v_fin := date_trunc(v_trunc, (p_hasta - interval '1 microsecond') AT TIME ZONE v_tz);

  v_intervalos := CASE p_granularidad
    WHEN 'dia'    THEN (v_fin::date - v_ini::date) + 1
    WHEN 'semana' THEN (v_fin::date - v_ini::date) / 7 + 1
    ELSE ((extract(year FROM v_fin) - extract(year FROM v_ini)) * 12
          + (extract(month FROM v_fin) - extract(month FROM v_ini)))::integer + 1
  END;

  IF v_intervalos > 400 THEN
    RAISE EXCEPTION 'El período tiene % intervalos; el máximo es 400', v_intervalos
      USING ERRCODE = '22023';
  END IF;

  -- ── Cálculo ───────────────────────────────────────────────────────────────
  -- ⚠ El bloque entre los marcadores es UNA sola consulta que solo depende de
  -- v_medico, v_desde, p_hasta, p_granularidad, v_trunc, v_paso y v_tz. Se
  -- validó contra la base sustituyendo esas variables por literales.
  -- >>> CALCULO
  WITH
  t AS (
    SELECT t.estado::text AS estado,
           t.fecha_inicio < now() AS pasado,
           date_trunc(v_trunc, t.fecha_inicio AT TIME ZONE v_tz)::date AS intervalo
    FROM public.turnos t
    WHERE t.medico_id = v_medico
      AND t.categoria = 'turno_medico'
      AND t.fecha_inicio >= v_desde
      AND t.fecha_inicio <  p_hasta
  ),
  c AS (
    SELECT c.paciente_id,
           date_trunc(v_trunc, c.fecha_hora AT TIME ZONE v_tz)::date AS intervalo
    FROM public.consultas c
    WHERE c.medico_id = v_medico
      AND c.estado = 'finalizada'
      AND c.fecha_hora >= v_desde
      AND c.fecha_hora <  p_hasta
  ),
  por_estado AS (
    SELECT coalesce(
             jsonb_agg(jsonb_build_object('estado', estado, 'pasado', pasado, 'cantidad', cantidad)
                       ORDER BY estado, pasado),
             '[]'::jsonb) AS lista
    FROM (SELECT estado, pasado, count(*)::integer AS cantidad
          FROM t GROUP BY estado, pasado) x
  ),
  reprog AS (
    SELECT count(DISTINCT a.detalle -> 'antes' ->> 'id')::integer AS n
    FROM public.turnos_audit_log a
    WHERE a.medico_id = v_medico
      AND a.accion = 'reprogramado'
      AND a.detalle -> 'despues' ->> 'categoria' = 'turno_medico'
      AND (a.detalle -> 'antes' ->> 'fecha_inicio')::timestamptz >= v_desde
      AND (a.detalle -> 'antes' ->> 'fecha_inicio')::timestamptz <  p_hasta
      AND ((a.detalle -> 'antes'   ->> 'fecha_inicio')::timestamptz AT TIME ZONE v_tz)::date
       <> ((a.detalle -> 'despues' ->> 'fecha_inicio')::timestamptz AT TIME ZONE v_tz)::date
  ),
  historia AS (
    -- Una fila por paciente con alguna consulta finalizada en toda la historia.
    SELECT h.paciente_id,
           min(h.fecha_hora) AS primera,
           count(*) FILTER (WHERE h.fecha_hora < p_hasta) AS hasta_fin,
           bool_or(h.fecha_hora >= v_desde AND h.fecha_hora < p_hasta) AS en_periodo
    FROM public.consultas h
    WHERE h.medico_id = v_medico
      AND h.estado = 'finalizada'
    GROUP BY h.paciente_id
  ),
  pac AS (
    SELECT count(*) FILTER (WHERE en_periodo)::integer AS atendidos,
           count(*) FILTER (WHERE en_periodo AND primera >= v_desde)::integer AS nuevos,
           count(*) FILTER (WHERE en_periodo AND hasta_fin = 1)::integer AS una_vez,
           count(*) FILTER (WHERE en_periodo AND hasta_fin >= 2)::integer AS mas_de_una
    FROM historia
  ),
  intervalos AS (
    SELECT gs::date AS intervalo
    FROM generate_series(
      date_trunc(v_trunc, v_desde AT TIME ZONE v_tz),
      date_trunc(v_trunc, (p_hasta - interval '1 microsecond') AT TIME ZONE v_tz),
      v_paso
    ) gs
  ),
  serie AS (
    SELECT coalesce(
             jsonb_agg(jsonb_build_object(
               -- El primer intervalo puede empezar antes del período (una semana
               -- que arranca el lunes anterior): se etiqueta con el día en que
               -- el período empieza de verdad.
               'desde', to_char(greatest(i.intervalo, (v_desde AT TIME ZONE v_tz)::date), 'YYYY-MM-DD'),
               'turnos', coalesce(tn.n, 0),
               'consultas', coalesce(cn.n, 0)
             ) ORDER BY i.intervalo),
             '[]'::jsonb) AS lista
    FROM intervalos i
    LEFT JOIN (SELECT intervalo, count(*)::integer AS n FROM t GROUP BY intervalo) tn
           ON tn.intervalo = i.intervalo
    LEFT JOIN (SELECT intervalo, count(*)::integer AS n FROM c GROUP BY intervalo) cn
           ON cn.intervalo = i.intervalo
  )
  SELECT jsonb_build_object(
    'desde', v_desde,
    'hasta', p_hasta,
    'granularidad', p_granularidad,
    'turnos', jsonb_build_object(
      'total', (SELECT count(*)::integer FROM t),
      'por_estado', (SELECT lista FROM por_estado),
      'reprogramados', (SELECT n FROM reprog)
    ),
    'consultas', jsonb_build_object('total', (SELECT count(*)::integer FROM c)),
    'pacientes', (
      SELECT jsonb_build_object(
        'atendidos', atendidos,
        'nuevos', nuevos,
        'recurrentes', atendidos - nuevos,
        'una_vez', una_vez,
        'mas_de_una', mas_de_una
      ) FROM pac
    ),
    'serie', (SELECT lista FROM serie)
  )
  -- <<< CALCULO
  INTO v_resultado;

  RETURN v_resultado;
END;
$$;

COMMENT ON FUNCTION public.estadisticas_consultorio(timestamptz, timestamptz, text) IS
  'Agregados de la sección /estadisticas (solo médico titular). Período semiabierto [p_desde, p_hasta); p_desde NULL = todo el historial. Agrupa en zona America/Argentina/Buenos_Aires. Migración 049.';

REVOKE EXECUTE ON FUNCTION public.estadisticas_consultorio(timestamptz, timestamptz, text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.estadisticas_consultorio(timestamptz, timestamptz, text) TO authenticated;


-- ── Finanzas: las funciones del dinero ──────────────────────────────────────
-- Migraciones 053 y 055 (la 055, aplicada el 2026-12-29). Ver CLAUDE.md → notas técnicas
-- 56 y 58.
--   · `hoy_ar()`: "hoy" del consultorio. El ÚNICO lugar de la base donde está escrita la
--     zona horaria para Finanzas.
--   · ESCRIBIR — `registrar_cargo`, `registrar_pago`, `anular_cobro`, `anular_cargo`:
--     SECURITY DEFINER. Son la única forma de escribir `cargos`, `cobros` y
--     `cobro_aplicaciones`, y hacen ellas mismas TODOS los chequeos. Rechazan con una clave
--     estable en el mensaje (`finanzas.algo`), que la app traduce a un texto.
--   · LEER — `cuenta_paciente`, `estado_cobro_turno` y `caja_del_dia`: SECURITY DEFINER.
--     Quien solo registra cobros no lee las tablas: lee por estas funciones, que aplican
--     ellas el alcance (lo pendiente y lo de hoy) y ocultan el nombre del paciente a quien
--     no tiene `ver_pacientes`. `deudas_consultorio`: SECURITY INVOKER, exige `ver_finanzas`.
--   · `finanzas_pagado`: uso interno; no se concede a nadie.
--   · ⚠ COMPATIBILIDAD: `registrar_cobro` (envoltorio de `registrar_cargo`) y
--     `turno_tiene_cobro` ya no las llama la app. Se borran en la próxima migración de
--     Finanzas.
--   · ⚠ Una función nueva nace ejecutable por PUBLIC: al final se le quita y se le da solo
--     a `authenticated`.
--   · ⚠ NO están en `000_baseline.sql`: son posteriores.
CREATE FUNCTION public.hoy_ar()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
$function$;

-- ── Lo pagado de un cargo ────────────────────────────────────────────────
-- Uso interno de las funciones de abajo (no se concede a nadie): la suma de las
-- aplicaciones cuyo cobro está vigente. No filtra consultorio: lo hace quien llama.
CREATE FUNCTION public.finanzas_pagado(p_cargo_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(sum(a.importe), 0)
    FROM public.cobro_aplicaciones a
    JOIN public.cobros c ON c.id = a.cobro_id
   WHERE a.cargo_id = p_cargo_id AND c.estado = 'vigente'
$function$;

-- ── Registrar una atención, con o sin pago ───────────────────────────────
-- Devuelve el id del cargo.
--   p_importe_paciente = lo que le corresponde pagar al paciente (puede ser 0
--     solo con obra social).
--   p_importe_pagado   = lo que paga ahora. NULL = todo. 0 = nada (queda debiendo).
--   p_medio_pago       = obligatorio si paga algo ahora; si no, se ignora.
CREATE FUNCTION public.registrar_cargo(
  p_paciente_id         uuid,
  p_servicio_id         uuid,
  p_concepto            text,
  p_importe_paciente    numeric,
  p_importe_pagado      numeric,
  p_con_obra_social     boolean,
  p_importe_financiador numeric,
  p_medio_pago          text,
  p_fecha               date,
  p_turno_id            uuid,
  p_nro_comprobante     text,
  p_notas               text
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_maximo   constant numeric := 9999999999.99;   -- lo que entra en numeric(12,2)
  c_fecha_minima constant date := '2000-01-01';
  v_uid      uuid := auth.uid();
  v_medico   uuid;
  v_hoy      date := public.hoy_ar();
  v_fecha    date := coalesce(p_fecha, v_hoy);
  v_con_os   boolean := coalesce(p_con_obra_social, false);
  v_imp_fin  numeric := coalesce(p_importe_financiador, 0);
  v_pagado   numeric := coalesce(p_importe_pagado, p_importe_paciente);
  v_medio    text := btrim(coalesce(p_medio_pago, ''));
  v_nro      text := nullif(btrim(coalesce(p_nro_comprobante, '')), '');
  v_notas    text := nullif(btrim(coalesce(p_notas, '')), '');
  v_concepto text;
  v_archivado timestamptz;
  v_pac_os_id integer;
  v_pac_os_nombre text;
  v_os_id    integer;
  v_os_nombre text;
  v_cargo    uuid;
  v_cobro    uuid;
BEGIN
  -- ── Quién ─────────────────────────────────────────────────────────────────
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.check_permiso(v_uid, 'registrar_cobros')
          AND public.check_permiso(v_uid, 'ver_pacientes')) THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;

  -- ── Paciente: del consultorio y activo ────────────────────────────────────
  SELECT p.archivado_at, p.obra_social_id,
         coalesce(os.nombre, nullif(btrim(p.obra_social_otro), ''))
    INTO v_archivado, v_pac_os_id, v_pac_os_nombre
    FROM public.pacientes p
    LEFT JOIN public.obras_sociales os ON os.id = p.obra_social_id
   WHERE p.id = p_paciente_id AND p.creado_por = v_medico;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'finanzas.paciente_no_encontrado';
  END IF;
  IF v_archivado IS NOT NULL THEN
    RAISE EXCEPTION 'finanzas.paciente_archivado';
  END IF;

  -- ── Concepto: un servicio activo del consultorio, o texto libre ───────────
  IF p_servicio_id IS NOT NULL THEN
    SELECT s.nombre INTO v_concepto
      FROM public.servicios s
     WHERE s.id = p_servicio_id AND s.medico_id = v_medico AND s.activo;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'finanzas.servicio_no_disponible';
    END IF;
  ELSE
    v_concepto := btrim(coalesce(p_concepto, ''));
    IF char_length(v_concepto) NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'finanzas.concepto_invalido';
    END IF;
  END IF;

  -- ── Importes: no se redondea en silencio ──────────────────────────────────
  -- Lo que le toca al paciente: cero solo si lo cubre una obra social.
  IF p_importe_paciente IS NULL OR p_importe_paciente < 0 OR p_importe_paciente > c_maximo
     OR p_importe_paciente <> round(p_importe_paciente, 2)
     OR (p_importe_paciente = 0 AND NOT v_con_os) THEN
    RAISE EXCEPTION 'finanzas.importe_invalido';
  END IF;
  IF v_imp_fin < 0 OR v_imp_fin > c_maximo OR v_imp_fin <> round(v_imp_fin, 2) THEN
    RAISE EXCEPTION 'finanzas.importe_financiador_invalido';
  END IF;
  -- Lo que paga ahora: entre nada y todo lo que le toca.
  IF v_pagado < 0 OR v_pagado > p_importe_paciente OR v_pagado <> round(v_pagado, 2) THEN
    RAISE EXCEPTION 'finanzas.pago_invalido';
  END IF;

  -- ── Financiador: el de la ficha del paciente ──────────────────────────────
  IF v_con_os THEN
    IF v_pac_os_nombre IS NULL THEN
      RAISE EXCEPTION 'finanzas.paciente_sin_obra_social';
    END IF;
    v_os_id := v_pac_os_id;
    v_os_nombre := left(v_pac_os_nombre, 120);
  ELSIF v_imp_fin <> 0 THEN
    RAISE EXCEPTION 'finanzas.importe_financiador_sin_obra_social';
  END IF;

  -- ── Medio de pago (solo si paga algo ahora) y textos ──────────────────────
  IF v_pagado > 0 AND char_length(v_medio) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'finanzas.medio_pago_invalido';
  END IF;
  IF char_length(v_nro) > 40 OR char_length(v_notas) > 500 THEN
    RAISE EXCEPTION 'finanzas.texto_demasiado_largo';
  END IF;

  -- ── Fecha: ni futura ni absurda; sin `ver_finanzas`, solo hoy ─────────────
  IF v_fecha > v_hoy OR v_fecha < c_fecha_minima THEN
    RAISE EXCEPTION 'finanzas.fecha_invalida';
  END IF;
  IF v_fecha <> v_hoy AND NOT public.check_permiso(v_uid, 'ver_finanzas') THEN
    RAISE EXCEPTION 'finanzas.fecha_solo_hoy' USING ERRCODE = '42501';
  END IF;

  -- ── Turno: del consultorio, de ese paciente, y sin cargo vigente ──────────
  IF p_turno_id IS NOT NULL THEN
    PERFORM 1 FROM public.turnos t
     WHERE t.id = p_turno_id AND t.medico_id = v_medico
       AND t.paciente_id = p_paciente_id AND t.categoria = 'turno_medico';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'finanzas.turno_no_corresponde';
    END IF;
    IF EXISTS (SELECT 1 FROM public.cargos c
                WHERE c.turno_id = p_turno_id AND c.estado = 'vigente') THEN
      RAISE EXCEPTION 'finanzas.turno_ya_cobrado';
    END IF;
  END IF;

  -- ── Escritura: todo o nada ────────────────────────────────────────────────
  BEGIN
    INSERT INTO public.cargos (
      medico_id, paciente_id, fecha, servicio_id, concepto,
      importe_paciente, importe_financiador, financiador_obra_social_id, financiador_nombre,
      turno_id, nro_comprobante, notas, creado_por
    ) VALUES (
      v_medico, p_paciente_id, v_fecha, p_servicio_id, v_concepto,
      p_importe_paciente, v_imp_fin, v_os_id, v_os_nombre,
      p_turno_id, v_nro, v_notas, v_uid
    ) RETURNING id INTO v_cargo;
  EXCEPTION WHEN unique_violation THEN
    -- Dos registros del mismo turno al mismo tiempo: gana el primero.
    RAISE EXCEPTION 'finanzas.turno_ya_cobrado';
  END;

  IF v_pagado > 0 THEN
    INSERT INTO public.cobros (
      medico_id, paciente_id, fecha, importe, medio_pago, registrado_por
    ) VALUES (
      v_medico, p_paciente_id, v_fecha, v_pagado, v_medio, v_uid
    ) RETURNING id INTO v_cobro;

    INSERT INTO public.cobro_aplicaciones (medico_id, paciente_id, cobro_id, cargo_id, importe, inicial)
    VALUES (v_medico, p_paciente_id, v_cobro, v_cargo, v_pagado, true);
  END IF;

  RETURN v_cargo;
END;
$function$;

-- ── Registrar el pago de una atención pendiente ──────────────────────────
-- Devuelve el id del cobro. p_fecha NULL = hoy.
CREATE FUNCTION public.registrar_pago(
  p_cargo_id   uuid,
  p_importe    numeric,
  p_medio_pago text,
  p_fecha      date
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid      uuid := auth.uid();
  v_medico   uuid;
  v_hoy      date := public.hoy_ar();
  v_fecha    date := coalesce(p_fecha, v_hoy);
  v_medio    text := btrim(coalesce(p_medio_pago, ''));
  v_paciente uuid;
  v_estado   text;
  v_debe     numeric;
  v_fecha_cargo date;
  v_saldo    numeric;
  v_cobro    uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.check_permiso(v_uid, 'registrar_cobros')
          AND public.check_permiso(v_uid, 'ver_pacientes')) THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE: dos pagos de la misma atención a la vez van de a uno, y el
  -- segundo calcula el saldo con el primero ya adentro.
  SELECT g.paciente_id, g.estado, g.importe_paciente, g.fecha
    INTO v_paciente, v_estado, v_debe, v_fecha_cargo
    FROM public.cargos g
   WHERE g.id = p_cargo_id AND g.medico_id = v_medico
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'finanzas.cargo_no_encontrado';
  END IF;
  IF v_estado <> 'vigente' THEN
    RAISE EXCEPTION 'finanzas.cargo_ya_anulado';
  END IF;

  v_saldo := v_debe - public.finanzas_pagado(p_cargo_id);
  IF v_saldo <= 0 THEN
    RAISE EXCEPTION 'finanzas.cargo_sin_saldo';
  END IF;
  IF p_importe IS NULL OR p_importe <= 0 OR p_importe <> round(p_importe, 2) THEN
    RAISE EXCEPTION 'finanzas.importe_invalido';
  END IF;
  IF p_importe > v_saldo THEN
    RAISE EXCEPTION 'finanzas.pago_supera_saldo';
  END IF;
  IF char_length(v_medio) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'finanzas.medio_pago_invalido';
  END IF;

  -- Ni futura ni anterior a la atención; sin `ver_finanzas`, solo hoy.
  IF v_fecha > v_hoy OR v_fecha < v_fecha_cargo THEN
    RAISE EXCEPTION 'finanzas.fecha_invalida';
  END IF;
  IF v_fecha <> v_hoy AND NOT public.check_permiso(v_uid, 'ver_finanzas') THEN
    RAISE EXCEPTION 'finanzas.fecha_solo_hoy' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.cobros (medico_id, paciente_id, fecha, importe, medio_pago, registrado_por)
  VALUES (v_medico, v_paciente, v_fecha, p_importe, v_medio, v_uid)
  RETURNING id INTO v_cobro;

  INSERT INTO public.cobro_aplicaciones (medico_id, paciente_id, cobro_id, cargo_id, importe, inicial)
  VALUES (v_medico, v_paciente, v_cobro, p_cargo_id, p_importe, false);

  RETURN v_cobro;
END;
$function$;

-- ── Anular un cobro ──────────────────────────────────────────────────────
-- Anula el pago. Y anula la atención que NACIÓ con ese pago, si no le queda
-- ningún otro pago vigente. Si era el pago de una deuda, la deuda vuelve a figurar.
CREATE FUNCTION public.anular_cobro(p_cobro_id uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_tz      constant text := 'America/Argentina/Buenos_Aires';
  v_uid     uuid := auth.uid();
  v_medico  uuid;
  v_motivo  text := btrim(coalesce(p_motivo, ''));
  v_estado  text;
  v_quien   uuid;
  v_creado  timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  IF NOT public.check_permiso(v_uid, 'registrar_cobros') THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_motivo) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'finanzas.motivo_invalido';
  END IF;

  -- FOR UPDATE: dos anulaciones a la vez no pasan las dos.
  SELECT c.estado, c.registrado_por, c.created_at
    INTO v_estado, v_quien, v_creado
    FROM public.cobros c
   WHERE c.id = p_cobro_id AND c.medico_id = v_medico
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'finanzas.cobro_no_encontrado';
  END IF;
  IF v_estado <> 'vigente' THEN
    RAISE EXCEPTION 'finanzas.cobro_ya_anulado';
  END IF;

  -- El asistente: solo lo que registró él, y solo el mismo día.
  IF public.get_user_role(v_uid) IS DISTINCT FROM 'medico'
     AND (v_quien <> v_uid OR (v_creado AT TIME ZONE c_tz)::date <> public.hoy_ar()) THEN
    RAISE EXCEPTION 'finanzas.anular_solo_propio_del_dia' USING ERRCODE = '42501';
  END IF;

  UPDATE public.cobros
     SET estado = 'anulado', anulado_at = now(), anulado_por = v_uid, anulado_motivo = v_motivo
   WHERE id = p_cobro_id;

  -- Las atenciones que nacieron con este pago y quedaron sin ningún pago vigente.
  UPDATE public.cargos g
     SET estado = 'anulado', anulado_at = now(), anulado_por = v_uid, anulado_motivo = v_motivo
   WHERE g.estado = 'vigente'
     AND g.id IN (SELECT a.cargo_id FROM public.cobro_aplicaciones a
                   WHERE a.cobro_id = p_cobro_id AND a.inicial)
     AND NOT EXISTS (SELECT 1 FROM public.cobro_aplicaciones a2
                       JOIN public.cobros c2 ON c2.id = a2.cobro_id
                      WHERE a2.cargo_id = g.id AND c2.estado = 'vigente');
END;
$function$;

-- ── Anular una atención sin pagos ────────────────────────────────────────
CREATE FUNCTION public.anular_cargo(p_cargo_id uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_tz      constant text := 'America/Argentina/Buenos_Aires';
  v_uid     uuid := auth.uid();
  v_medico  uuid;
  v_motivo  text := btrim(coalesce(p_motivo, ''));
  v_estado  text;
  v_quien   uuid;
  v_creado  timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  IF NOT public.check_permiso(v_uid, 'registrar_cobros') THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_motivo) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'finanzas.motivo_invalido';
  END IF;

  SELECT g.estado, g.creado_por, g.created_at
    INTO v_estado, v_quien, v_creado
    FROM public.cargos g
   WHERE g.id = p_cargo_id AND g.medico_id = v_medico
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'finanzas.cargo_no_encontrado';
  END IF;
  IF v_estado <> 'vigente' THEN
    RAISE EXCEPTION 'finanzas.cargo_ya_anulado';
  END IF;

  -- El asistente: solo lo que registró él, y solo el mismo día.
  IF public.get_user_role(v_uid) IS DISTINCT FROM 'medico'
     AND (v_quien <> v_uid OR (v_creado AT TIME ZONE c_tz)::date <> public.hoy_ar()) THEN
    RAISE EXCEPTION 'finanzas.anular_solo_propio_del_dia' USING ERRCODE = '42501';
  END IF;

  -- Con pagos vigentes no: primero se anulan los pagos.
  IF public.finanzas_pagado(p_cargo_id) > 0 THEN
    RAISE EXCEPTION 'finanzas.cargo_con_pagos';
  END IF;

  UPDATE public.cargos
     SET estado = 'anulado', anulado_at = now(), anulado_por = v_uid, anulado_motivo = v_motivo
   WHERE id = p_cargo_id;
END;
$function$;

-- ── Cómo está cobrado un turno ───────────────────────────────────────────
-- { estado, cargo_id, importe_paciente, saldo }. estado:
--   'sin_registrar' · 'pendiente' (debe algo) · 'pagado' · 'cubierto' (al
--   paciente no le tocaba pagar). NULL si quien pregunta no puede saberlo.
CREATE FUNCTION public.estado_cobro_turno(p_turno_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid    uuid := auth.uid();
  v_medico uuid := public.get_medico_id();
  v_cargo  uuid;
  v_debe   numeric;
  v_saldo  numeric;
BEGIN
  IF v_uid IS NULL OR v_medico IS NULL
     OR NOT (public.check_permiso(v_uid, 'registrar_cobros')
             OR public.check_permiso(v_uid, 'ver_finanzas')) THEN
    RETURN NULL;
  END IF;

  SELECT g.id, g.importe_paciente INTO v_cargo, v_debe
    FROM public.cargos g
   WHERE g.turno_id = p_turno_id AND g.estado = 'vigente' AND g.medico_id = v_medico;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('estado', 'sin_registrar', 'cargo_id', NULL,
                              'importe_paciente', NULL, 'saldo', NULL);
  END IF;

  v_saldo := v_debe - public.finanzas_pagado(v_cargo);
  RETURN jsonb_build_object(
    'estado', CASE WHEN v_saldo > 0 THEN 'pendiente'
                   WHEN v_debe = 0 THEN 'cubierto'
                   ELSE 'pagado' END,
    'cargo_id', v_cargo,
    'importe_paciente', v_debe,
    'saldo', v_saldo);
END;
$function$;

-- ── La cuenta de un paciente ────────────────────────────────────────────
-- El saldo y las atenciones con sus pagos, de la más nueva a la más vieja.
--   alcance 'completo'  (con `ver_finanzas`): todo, anuladas incluidas.
--   alcance 'pendiente' (solo `registrar_cobros`): las que deben algo, de
--     cualquier fecha, y las de hoy.
-- `saldo` y `pendientes` cuentan siempre TODO lo que debe el paciente.
CREATE FUNCTION public.cuenta_paciente(p_paciente_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid       uuid := auth.uid();
  v_medico    uuid;
  v_hoy       date := public.hoy_ar();
  v_completo  boolean;
  v_resultado jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  v_completo := public.check_permiso(v_uid, 'ver_finanzas');
  IF NOT ((v_completo OR public.check_permiso(v_uid, 'registrar_cobros'))
          AND public.check_permiso(v_uid, 'ver_pacientes')) THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.pacientes p WHERE p.id = p_paciente_id AND p.creado_por = v_medico;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'finanzas.paciente_no_encontrado';
  END IF;

  WITH g AS (
    SELECT c.*, public.finanzas_pagado(c.id) AS pagado
      FROM public.cargos c
     WHERE c.medico_id = v_medico AND c.paciente_id = p_paciente_id
  ),
  visibles AS (
    SELECT * FROM g
     WHERE v_completo
        OR (g.estado = 'vigente' AND (g.importe_paciente > g.pagado OR g.fecha = v_hoy))
  )
  SELECT jsonb_build_object(
    'paciente_id', p_paciente_id,
    'alcance', CASE WHEN v_completo THEN 'completo' ELSE 'pendiente' END,
    'saldo', (SELECT coalesce(sum(importe_paciente - pagado), 0) FROM g
               WHERE estado = 'vigente' AND importe_paciente > pagado),
    'pendientes', (SELECT count(*)::integer FROM g
                    WHERE estado = 'vigente' AND importe_paciente > pagado),
    'atenciones', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'cargo_id', v.id,
               'fecha', to_char(v.fecha, 'YYYY-MM-DD'),
               'concepto', v.concepto,
               'importe_paciente', v.importe_paciente,
               'pagado', v.pagado,
               'saldo', CASE WHEN v.estado = 'vigente' THEN v.importe_paciente - v.pagado ELSE 0 END,
               'importe_financiador', v.importe_financiador,
               'financiador_nombre', v.financiador_nombre,
               'turno_id', v.turno_id,
               'nro_comprobante', v.nro_comprobante,
               'notas', v.notas,
               'estado', CASE WHEN v.estado = 'anulado' THEN 'anulada'
                              WHEN v.importe_paciente = 0 THEN 'cubierta'
                              WHEN v.pagado >= v.importe_paciente THEN 'pagada'
                              WHEN v.pagado > 0 THEN 'parcial'
                              ELSE 'pendiente' END,
               'anulado_motivo', v.anulado_motivo,
               'creado_por', v.creado_por,
               'creado_at', v.created_at,
               'pagos', (
                 SELECT coalesce(jsonb_agg(jsonb_build_object(
                          'cobro_id', co.id,
                          'fecha', to_char(co.fecha, 'YYYY-MM-DD'),
                          'importe', a.importe,
                          'medio_pago', co.medio_pago,
                          'estado', co.estado,
                          'anulado_motivo', co.anulado_motivo,
                          'inicial', a.inicial,
                          'registrado_por', co.registrado_por,
                          'registrado_at', co.created_at
                        ) ORDER BY co.created_at, co.id), '[]'::jsonb)
                   FROM public.cobro_aplicaciones a
                   JOIN public.cobros co ON co.id = a.cobro_id
                  WHERE a.cargo_id = v.id
               )
             ) ORDER BY v.fecha DESC, v.created_at DESC, v.id), '[]'::jsonb)
        FROM visibles v
    )
  ) INTO v_resultado;

  RETURN v_resultado;
END;
$function$;

-- ── Quién debe ──────────────────────────────────────────────────────────
-- SECURITY INVOKER: corre con los permisos de quien la llama. Las políticas de
-- las tablas ya exigen `ver_finanzas`; el nombre del paciente sale de la RLS de
-- `pacientes` (sin `ver_pacientes` llega NULL).
CREATE FUNCTION public.deudas_consultorio()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid       uuid := auth.uid();
  v_medico    uuid;
  v_resultado jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  IF NOT public.check_permiso(v_uid, 'ver_finanzas') THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;

  WITH g AS (
    SELECT c.id, c.paciente_id, c.fecha,
           c.importe_paciente - coalesce((
             SELECT sum(a.importe)
               FROM public.cobro_aplicaciones a
               JOIN public.cobros co ON co.id = a.cobro_id
              WHERE a.cargo_id = c.id AND co.estado = 'vigente'), 0) AS saldo
      FROM public.cargos c
     WHERE c.medico_id = v_medico AND c.estado = 'vigente'
  ),
  por_paciente AS (
    SELECT g.paciente_id, count(*)::integer AS atenciones, min(g.fecha) AS desde, sum(g.saldo) AS saldo
      FROM g WHERE g.saldo > 0
     GROUP BY g.paciente_id
  )
  SELECT jsonb_build_object(
    'total', (SELECT coalesce(sum(saldo), 0) FROM por_paciente),
    'cantidad', (SELECT count(*)::integer FROM por_paciente),
    'pacientes', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'paciente_id', pp.paciente_id,
               'paciente_nombre', pa.nombre_completo,
               'atenciones', pp.atenciones,
               'desde', to_char(pp.desde, 'YYYY-MM-DD'),
               'saldo', pp.saldo
             ) ORDER BY pp.saldo DESC, pp.desde, pp.paciente_id), '[]'::jsonb)
        FROM por_paciente pp
        LEFT JOIN public.pacientes pa ON pa.id = pp.paciente_id
    )
  ) INTO v_resultado;

  RETURN v_resultado;
END;
$function$;

-- ── La caja de un día ───────────────────────────────────────────────────
-- Pasa a SECURITY DEFINER (ver el encabezado, punto 3). Sin `ver_finanzas`, solo hoy.
-- Cada movimiento es un PAGO. `atenciones` dice a qué se aplicó; las claves sueltas
-- (concepto, importe_financiador, turno_id…) son las de antes y salen de la primera.
-- `anula_atencion`: anular este pago anularía también una atención.
-- `sin_cobrar`: las atenciones de ese día que todavía deben algo.
CREATE FUNCTION public.caja_del_dia(p_fecha date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid       uuid := auth.uid();
  v_medico    uuid;
  v_hoy       date := public.hoy_ar();
  v_fecha     date := coalesce(p_fecha, v_hoy);
  v_nombres   boolean;
  v_resultado jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'finanzas.no_autenticado' USING ERRCODE = '42501';
  END IF;
  v_medico := public.get_medico_id();
  IF v_medico IS NULL THEN
    RAISE EXCEPTION 'finanzas.sin_consultorio' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.check_permiso(v_uid, 'ver_finanzas')
          OR public.check_permiso(v_uid, 'registrar_cobros')) THEN
    RAISE EXCEPTION 'finanzas.sin_permiso' USING ERRCODE = '42501';
  END IF;
  IF v_fecha <> v_hoy AND NOT public.check_permiso(v_uid, 'ver_finanzas') THEN
    RAISE EXCEPTION 'finanzas.fecha_solo_hoy' USING ERRCODE = '42501';
  END IF;
  -- El nombre del paciente, solo a quien puede ver pacientes.
  v_nombres := public.check_permiso(v_uid, 'ver_pacientes');

  WITH ap AS (
    -- Las aplicaciones de los pagos de ese día, con su atención.
    SELECT a.cobro_id, a.importe AS aplicado, a.inicial, a.created_at AS aplicado_at,
           ca.id AS cargo_id, ca.fecha AS cargo_fecha, ca.concepto, ca.estado AS cargo_estado,
           ca.importe_financiador, ca.financiador_nombre, ca.turno_id, ca.nro_comprobante, ca.notas,
           a.inicial AND NOT EXISTS (
             SELECT 1 FROM public.cobro_aplicaciones a2
               JOIN public.cobros c2 ON c2.id = a2.cobro_id
              WHERE a2.cargo_id = ca.id AND c2.estado = 'vigente' AND c2.id <> a.cobro_id
           ) AS anula
      FROM public.cobro_aplicaciones a
      JOIN public.cobros co ON co.id = a.cobro_id
      JOIN public.cargos ca ON ca.id = a.cargo_id
     WHERE co.medico_id = v_medico AND co.fecha = v_fecha
  ),
  m AS (
    SELECT co.id, co.created_at, co.importe, co.medio_pago, co.estado,
           co.anulado_motivo, co.registrado_por, co.paciente_id,
           CASE WHEN v_nombres THEN pa.nombre_completo END AS paciente_nombre,
           pr.full_name AS registrado_por_nombre,
           (SELECT coalesce(jsonb_agg(jsonb_build_object(
                     'cargo_id', ap.cargo_id,
                     'fecha', to_char(ap.cargo_fecha, 'YYYY-MM-DD'),
                     'concepto', ap.concepto,
                     'importe', ap.aplicado,
                     'inicial', ap.inicial,
                     'importe_financiador', ap.importe_financiador,
                     'financiador_nombre', ap.financiador_nombre,
                     'turno_id', ap.turno_id,
                     'nro_comprobante', ap.nro_comprobante,
                     'notas', ap.notas
                   ) ORDER BY ap.aplicado_at, ap.cargo_id), '[]'::jsonb)
              FROM ap WHERE ap.cobro_id = co.id) AS atenciones,
           coalesce((SELECT bool_or(ap.anula) FROM ap WHERE ap.cobro_id = co.id), false) AS anula_atencion
      FROM public.cobros co
      LEFT JOIN public.pacientes pa ON pa.id = co.paciente_id
      LEFT JOIN public.profiles pr ON pr.id = co.registrado_por AND (pr.id = v_medico OR pr.medico_id = v_medico)
     WHERE co.medico_id = v_medico AND co.fecha = v_fecha
  ),
  s AS (
    -- Las atenciones de ese día que todavía deben algo.
    SELECT g.id, g.created_at, g.paciente_id, g.concepto, g.importe_paciente, g.turno_id,
           public.finanzas_pagado(g.id) AS pagado,
           CASE WHEN v_nombres THEN pa.nombre_completo END AS paciente_nombre
      FROM public.cargos g
      LEFT JOIN public.pacientes pa ON pa.id = g.paciente_id
     WHERE g.medico_id = v_medico AND g.fecha = v_fecha AND g.estado = 'vigente'
  )
  SELECT jsonb_build_object(
    'fecha', to_char(v_fecha, 'YYYY-MM-DD'),
    'total', (SELECT coalesce(sum(importe), 0) FROM m WHERE estado = 'vigente'),
    'cantidad', (SELECT count(*)::integer FROM m WHERE estado = 'vigente'),
    'por_medio', (
      SELECT coalesce(
               jsonb_agg(jsonb_build_object('medio_pago', medio_pago, 'total', total, 'cantidad', cantidad)
                         ORDER BY total DESC, medio_pago),
               '[]'::jsonb)
        FROM (SELECT medio_pago, sum(importe) AS total, count(*)::integer AS cantidad
                FROM m WHERE estado = 'vigente' GROUP BY medio_pago) x
    ),
    'movimientos', (
      SELECT coalesce(
               jsonb_agg(jsonb_build_object(
                 'cobro_id', id,
                 'registrado_at', created_at,
                 'paciente_id', paciente_id,
                 'paciente_nombre', paciente_nombre,
                 'medio_pago', medio_pago,
                 'importe', importe,
                 'estado', estado,
                 'anulado_motivo', anulado_motivo,
                 'registrado_por', registrado_por,
                 'registrado_por_nombre', registrado_por_nombre,
                 'atenciones', atenciones,
                 'anula_atencion', anula_atencion,
                 -- Las claves de antes, de la primera atención:
                 'concepto', coalesce(atenciones -> 0 ->> 'concepto', ''),
                 'importe_financiador', coalesce((atenciones -> 0 ->> 'importe_financiador')::numeric, 0),
                 'financiador_nombre', atenciones -> 0 ->> 'financiador_nombre',
                 'turno_id', atenciones -> 0 ->> 'turno_id',
                 'nro_comprobante', atenciones -> 0 ->> 'nro_comprobante',
                 'notas', atenciones -> 0 ->> 'notas'
               ) ORDER BY created_at, id),
               '[]'::jsonb)
        FROM m
    ),
    'sin_cobrar', (
      SELECT coalesce(
               jsonb_agg(jsonb_build_object(
                 'cargo_id', id,
                 'paciente_id', paciente_id,
                 'paciente_nombre', paciente_nombre,
                 'concepto', concepto,
                 'importe_paciente', importe_paciente,
                 'pagado', pagado,
                 'saldo', importe_paciente - pagado,
                 'turno_id', turno_id
               ) ORDER BY created_at, id),
               '[]'::jsonb)
        FROM s WHERE importe_paciente > pagado
    ),
    'sin_cobrar_total', (SELECT coalesce(sum(importe_paciente - pagado), 0) FROM s WHERE importe_paciente > pagado)
  ) INTO v_resultado;

  RETURN v_resultado;
END;
$function$;

-- ── Compatibilidad con el código ya desplegado ──────────────────────────
-- `registrar_cobro` (11 parámetros) queda como envoltorio: paga todo. Se borra,
-- junto con `turno_tiene_cobro`, en la próxima migración de Finanzas.
CREATE FUNCTION public.registrar_cobro(
  p_paciente_id         uuid,
  p_servicio_id         uuid,
  p_concepto            text,
  p_importe_paciente    numeric,
  p_con_obra_social     boolean,
  p_importe_financiador numeric,
  p_medio_pago          text,
  p_fecha               date,
  p_turno_id            uuid,
  p_nro_comprobante     text,
  p_notas               text
)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT public.registrar_cargo(
    p_paciente_id, p_servicio_id, p_concepto, p_importe_paciente, p_importe_paciente,
    p_con_obra_social, p_importe_financiador, p_medio_pago, p_fecha, p_turno_id,
    p_nro_comprobante, p_notas)
$function$;

-- ── Compatibilidad: ¿el turno ya tiene un cobro? (migración 053) ────────────
-- Solo sí/no. La app usa `estado_cobro_turno`. Se borra en la próxima migración de Finanzas.
CREATE FUNCTION public.turno_tiene_cobro(p_turno_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.cargos c
     WHERE c.turno_id = p_turno_id
       AND c.estado = 'vigente'
       AND c.medico_id = public.get_medico_id()
       AND (public.check_permiso(auth.uid(), 'registrar_cobros')
            OR public.check_permiso(auth.uid(), 'ver_finanzas'))
  )
$function$;

REVOKE ALL ON FUNCTION public.hoy_ar() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finanzas_pagado(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_cargo(uuid, uuid, text, numeric, numeric, boolean, numeric, text, date, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_pago(uuid, numeric, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.anular_cobro(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.anular_cargo(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.estado_cobro_turno(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cuenta_paciente(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.deudas_consultorio() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.caja_del_dia(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.turno_tiene_cobro(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hoy_ar() TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_cargo(uuid, uuid, text, numeric, numeric, boolean, numeric, text, date, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pago(uuid, numeric, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.anular_cobro(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.anular_cargo(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.estado_cobro_turno(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cuenta_paciente(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deudas_consultorio() TO authenticated;
GRANT EXECUTE ON FUNCTION public.caja_del_dia(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.turno_tiene_cobro(uuid) TO authenticated;



-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ TRIGGERS                                                                   │
-- └──────────────────────────────────────────────────────────────────────────┘

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

CREATE TRIGGER profiles_updated_at        BEFORE UPDATE ON public.profiles             FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER pacientes_updated_at       BEFORE UPDATE ON public.pacientes            FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER historia_updated_at        BEFORE UPDATE ON public.historia_clinica     FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER consultas_updated_at       BEFORE UPDATE ON public.consultas            FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER evoluciones_updated_at     BEFORE UPDATE ON public.evoluciones          FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER turnos_updated_at          BEFORE UPDATE ON public.turnos               FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER bloqueos_updated_at        BEFORE UPDATE ON public.bloqueos_agenda      FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();  -- migración 036
CREATE TRIGGER pedidos_updated_at         BEFORE UPDATE ON public.pedidos              FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER certificados_updated_at    BEFORE UPDATE ON public.certificados         FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER recetas_updated_at         BEFORE UPDATE ON public.recetas              FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER difusion_updated_at        BEFORE UPDATE ON public.difusion_posts       FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER solicitudes_updated_at     BEFORE UPDATE ON public.solicitudes_asistente FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();
CREATE TRIGGER set_notas_updated_at       BEFORE UPDATE ON public.notas                FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ✅ LA DISCREPANCIA BEFORE/AFTER QUEDÓ CERRADA (migración 040). Durante años este
--   archivo y la migración fuente `005_turnos.sql:176` no coincidían con lo observado en
--   la base. La 040 hace DROP + CREATE del trigger, así que **fija la dirección de forma
--   explícita**: es AFTER, y ya no depende de a quién se le crea. `005_turnos.sql` NO se
--   toca (es historia ya aplicada).
-- ⚠ Que sea AFTER es lo que obligó a la forma de la rama DELETE: con la fila ya borrada,
--   la de auditoría no puede referenciar el turno (ver `log_turno_cambio` más arriba).
CREATE TRIGGER turno_audit_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.turnos
  FOR EACH ROW EXECUTE FUNCTION public.log_turno_cambio();

-- migración 047. ⚠ La condición va EN EL TRIGGER y no dentro de la función: con un IF
-- adentro, Postgres invocaría plpgsql para CADA raíz nueva y recién ahí saldría sin hacer
-- nada. ⚠ SOLO INSERT: `OR UPDATE` introduciría recursión infinita, y la ausencia de
-- `OR DELETE` es una decisión de producto (borrar la última respuesta NO recalcula, para
-- que la lista no se reordene bajo el cursor del usuario). Ver `bump_actividad_hilo()`.
CREATE TRIGGER mensajes_actividad_trigger
  AFTER INSERT ON public.mensajes_internos
  FOR EACH ROW
  WHEN (NEW.parent_id IS NOT NULL)
  EXECUTE FUNCTION public.bump_actividad_hilo();


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ ROW LEVEL SECURITY                                                         │
-- └──────────────────────────────────────────────────────────────────────────┘
-- Modelo: tenant aislado por médico. get_medico_id() resuelve el tenant del
-- usuario actual; check_permiso() valida permisos granulares de asistentes
-- (el médico siempre obtiene TRUE). Refleja el estado final tras la migración 021.

ALTER TABLE public.profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_sociales        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pacientes             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historia_clinica      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultas             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estudios              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evoluciones           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turnos                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bloqueos_agenda       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turnos_audit_log      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificados          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recetas               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.difusion_posts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.difusion_envios       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitudes_asistente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notas                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mensajes_internos     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mensajes_lecturas     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servicios             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cargos                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cobros                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cobro_aplicaciones    ENABLE ROW LEVEL SECURITY;
-- notificaciones: su ENABLE RLS y sus políticas viven en su propio bloque
-- autocontenido más arriba (tabla sin migración fuente).

-- ── profiles ────────────────────────────────────────────────────────────────
-- Migración 050 (diciembre de 2026). Dos reglas, y las dos importan:
--   · LECTURA: solo el propio perfil y los del propio consultorio. Antes había una rama
--     "si sos médico, ves todo", sin filtro de tenant. Lo que cruza consultorios (búsqueda
--     de médico, solicitudes, firmante de un documento) va por el cliente ADMIN.
--   · ESCRITURA: la política deja tocar solo la fila propia, y los PRIVILEGIOS POR COLUMNA
--     dejan tocar solo los datos personales. `role`, `medico_id` y los permisos los escribe
--     solo el servidor, con el cliente admin. ⚠ La RLS decide qué filas, no qué columnas.
--   Ver CLAUDE.md → nota técnica 51.
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated USING (
    auth.uid() = id
    OR medico_id = auth.uid()
    OR id = public.get_user_medico_id(auth.uid())
    OR medico_id = public.get_user_medico_id(auth.uid())
  );
REVOKE UPDATE ON public.profiles FROM authenticated, anon;
GRANT UPDATE (full_name, titulo, matriculas, dni, firma_url, logo_url, avatar_url)
  ON public.profiles TO authenticated;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ── obras_sociales ──────────────────────────────────────────────────────────
CREATE POLICY "obras_sociales_select_all" ON public.obras_sociales
  FOR SELECT TO authenticated USING (auth.role() = 'authenticated');

-- ── pacientes ───────────────────────────────────────────────────────────────
CREATE POLICY "pacientes_select" ON public.pacientes
  FOR SELECT TO authenticated USING (creado_por = get_medico_id() AND public.check_permiso(auth.uid(), 'ver_pacientes'));
CREATE POLICY "pacientes_insert" ON public.pacientes
  FOR INSERT TO authenticated WITH CHECK (creado_por = get_medico_id() AND public.check_permiso(auth.uid(), 'editar_pacientes'));
CREATE POLICY "pacientes_update" ON public.pacientes
  FOR UPDATE TO authenticated USING (creado_por = get_medico_id() AND public.check_permiso(auth.uid(), 'editar_pacientes'));
CREATE POLICY "pacientes_delete" ON public.pacientes
  FOR DELETE TO authenticated USING (creado_por = auth.uid() AND public.get_user_role(auth.uid()) = 'medico');

-- ── historia_clinica ────────────────────────────────────────────────────────
CREATE POLICY "historia_select" ON public.historia_clinica
  FOR SELECT TO authenticated USING (public.check_permiso(auth.uid(), 'ver_historia_clinica')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = historia_clinica.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "historia_insert" ON public.historia_clinica
  FOR INSERT TO authenticated WITH CHECK (public.check_permiso(auth.uid(), 'ver_historia_clinica')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = historia_clinica.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "historia_update" ON public.historia_clinica
  FOR UPDATE TO authenticated USING (public.check_permiso(auth.uid(), 'ver_historia_clinica')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = historia_clinica.paciente_id AND creado_por = get_medico_id()));
-- Restaurada por la migración 029 (la base había perdido el chequeo de rol médico).
-- Borrar una HC es exclusivo del médico: la Ley 26.529 obliga a conservarla.
CREATE POLICY "historia_delete" ON public.historia_clinica
  FOR DELETE TO authenticated USING (
    public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = historia_clinica.paciente_id AND creado_por = public.get_medico_id()));

-- ── consultas ───────────────────────────────────────────────────────────────
-- ⚠ La migración 025 dropeó dos políticas huérfanas (medico_full_access,
--   asistente_access) que existían solo en la base (no en migraciones) y daban a
--   cualquier asistente acceso ALL a las consultas del tenant, salteando
--   check_permiso(). Las cuatro políticas de abajo son las únicas correctas.
CREATE POLICY "consultas_select" ON public.consultas
  FOR SELECT TO authenticated USING (public.check_permiso(auth.uid(), 'ver_historia_clinica') AND medico_id = get_medico_id());
-- consultas_insert y consultas_update: REESCRITAS por la migración 051 (diciembre de 2026).
--   · Nacer finalizada exige `finalizar_consultas` (antes alcanzaba con `crear_consultas`).
--   · Solo un BORRADOR admite UPDATE. La fila nueva puede seguir en borrador (con
--     `crear_consultas`) o pasar a finalizada (con `finalizar_consultas`).
--   ⚠ El WITH CHECK del UPDATE no es redundante: sin él Postgres aplica el USING
--     (`estado = 'borrador'`) a la fila NUEVA y finalizar fallaría siempre.
--   `check_permiso` devuelve TRUE para el médico. Ver CLAUDE.md → nota técnica 53.
CREATE POLICY "consultas_insert" ON public.consultas
  FOR INSERT TO authenticated
  WITH CHECK (
    medico_id = public.get_medico_id()
    AND public.check_permiso(auth.uid(), 'crear_consultas')
    AND (estado = 'borrador' OR public.check_permiso(auth.uid(), 'finalizar_consultas'))
  );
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
-- consultas_delete: REESCRITA por la migración 038 (antes solo-médico:
-- `get_user_role(auth.uid()) = 'medico' AND medico_id = auth.uid()`). Habilita el descarte
-- de BORRADORES por su autor, con tres condiciones:
--   · tenant  → get_medico_id(). Reemplaza al `medico_id = auth.uid()` anterior, que era
--     correcto solo para el médico: para un asistente auth.uid() NUNCA es el medico_id de
--     la fila, así que el predicado viejo lo excluía por construcción.
--   · estado = 'borrador' → DEFENSA EN PROFUNDIDAD de la regla de negocio 1 y de la Ley
--     26.529: una consulta FINALIZADA es imborrable desde la base, para todos los roles y
--     por cualquier vía (endpoint, PostgREST directo, un script futuro).
--   · rol médico OR creado_por = auth.uid() → la regla de producto.
-- ⚠ Con `creado_por IS NULL` (consultas anteriores a la 038) la comparación da NULL, o sea
--   NO pasa: esas solo las descarta el médico. La regla "sin autor → solo el médico" NO
--   necesita cláusula propia, cae sola de la lógica ternaria de SQL.
CREATE POLICY "consultas_delete" ON public.consultas
  FOR DELETE TO authenticated USING (
    medico_id = get_medico_id()
    AND estado = 'borrador'
    AND (
      public.get_user_role(auth.uid()) = 'medico'
      OR creado_por = auth.uid()
    ));

-- ── estudios ────────────────────────────────────────────────────────────────
-- Endurecidas en la migración 026: select/insert/update exigen ahora
-- check_permiso 'ver_historia_clinica' (antes cualquier asistente del tenant
-- accedía — mismo hueco que tenía consultas antes de la 025). El delete queda
-- exclusivo del médico. El predicado de tenant usa get_medico_id() en las cuatro.
CREATE POLICY "estudios_select" ON public.estudios
  FOR SELECT TO authenticated USING (public.check_permiso(auth.uid(), 'ver_historia_clinica')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = estudios.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "estudios_insert" ON public.estudios
  FOR INSERT TO authenticated WITH CHECK (public.check_permiso(auth.uid(), 'ver_historia_clinica')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = estudios.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "estudios_update" ON public.estudios
  FOR UPDATE TO authenticated USING (public.check_permiso(auth.uid(), 'ver_historia_clinica')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = estudios.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "estudios_delete" ON public.estudios
  FOR DELETE TO authenticated USING (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = estudios.paciente_id AND creado_por = get_medico_id()));

-- ── evoluciones ─────────────────────────────────────────────────────────────
CREATE POLICY "evoluciones_select" ON public.evoluciones
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.pacientes WHERE id = evoluciones.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "evoluciones_insert" ON public.evoluciones
  FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.pacientes WHERE id = evoluciones.paciente_id AND creado_por = get_medico_id()));
-- update/delete restaurados por la migración 029 (la base había perdido el chequeo
-- de rol médico): modificar/eliminar evoluciones es exclusivo del médico.
CREATE POLICY "evoluciones_update" ON public.evoluciones
  FOR UPDATE TO authenticated
  USING (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = evoluciones.paciente_id AND creado_por = public.get_medico_id()))
  WITH CHECK (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = evoluciones.paciente_id AND creado_por = public.get_medico_id()));
CREATE POLICY "evoluciones_delete" ON public.evoluciones
  FOR DELETE TO authenticated
  USING (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = evoluciones.paciente_id AND creado_por = public.get_medico_id()));

-- ── turnos ──────────────────────────────────────────────────────────────────
-- ⚠ turnos_select YA NO EXIGE SOLO `ver_turnos` (migración 039): acepta CUALQUIERA de los
--   dos permisos de agenda, con el MISMO USING que la 037 le puso a `bloqueos_select`. Las
--   dos tablas de la agenda quedan con el mismo criterio de lectura — que era exactamente
--   la diferencia que quedaba abierta.
--   El motivo concreto: los 12 permisos son booleanos INDEPENDIENTES, así que un asistente
--   con `gestionar_turnos` y SIN `ver_turnos` es configurable desde /perfil, y ese asistente
--   ESCRIBÍA TURNOS QUE NO PODÍA LEER. Consecuencia peor que los 404 falsos: el helper
--   `src/lib/agenda/solapamiento.ts` consulta con el cliente de SESIÓN, así que pasaba por
--   esta política, recibía [] y concluía que la franja estaba LIBRE → dejaba crear un turno
--   ENCIMA de otro. Unificar el criterio en el helper no cerraba esto (solo concentraba el
--   bug); se cierra acá, en la base.
--   Es AMPLIACIÓN de acceso (A → A OR B): nadie que ya leyera turnos dejó de leerlos.
-- ✅ ROL: la 039 usó ALTER POLICY (cambia el USING EN EL LUGAR, sin el instante en que la
--   política no existe) y `ALTER POLICY` sin `TO` PRESERVA el rol, así que esta política
--   quedó un tiempo en {public} mientras las 4 de bloqueos_agenda ya estaban en
--   `authenticated` desde la 037. Nunca fue explotable (cuelga de get_medico_id(), que para
--   `anon` no resuelve), y la 042 cerró la diferencia: las 4 de `turnos` están en
--   `TO authenticated`, igual que las 65 del esquema `public`.
CREATE POLICY "turnos_select" ON public.turnos
  FOR SELECT TO authenticated USING (
    medico_id = get_medico_id()
    AND (
      public.check_permiso(auth.uid(), 'ver_turnos')
      OR public.check_permiso(auth.uid(), 'gestionar_turnos')
    )
  );
CREATE POLICY "turnos_insert" ON public.turnos
  FOR INSERT TO authenticated WITH CHECK (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'));
CREATE POLICY "turnos_update" ON public.turnos
  FOR UPDATE TO authenticated USING (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'));
-- ⚠ turnos_delete YA NO es solo-médico (migración 033): la agenda es una unidad de
-- permiso, así que el asistente con gestionar_turnos también borra. Antes era
-- `medico_id = auth.uid() AND get_user_role(auth.uid()) = 'medico'`, y como el endpoint
-- DELETE sí dejaba pasar al asistente, el borrado le fallaba en silencio (0 filas + 200).
CREATE POLICY "turnos_delete" ON public.turnos
  FOR DELETE TO authenticated USING (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'));

-- ── bloqueos_agenda ─────────────────────────────────────────────────────────
-- Las tres de escritura comparten el mismo criterio (tenant + gestionar_turnos) desde
-- la migración 033. Las CUATRO están en `TO authenticated` desde la 037 (antes ninguna
-- declaraba TO, o sea que se evaluaban para {public}, `anon` incluido).
--
-- ⚠ bloqueos_select YA NO ES TENANT-ONLY (migración 037): exige permiso, y acepta
--   CUALQUIERA de los dos permisos de agenda. Es deliberado: los 12 permisos son booleanos
--   INDEPENDIENTES y nada obliga a que `gestionar_turnos` implique `ver_turnos`, así que un
--   asistente con `gestionar_turnos` y SIN `ver_turnos` es configurable hoy. Con un USING
--   que pidiera solo `ver_turnos`, a ese asistente se le romperían los endpoints de edición
--   y borrado, que hacen fetch previo y `.select()` de verificación sobre esta misma tabla
--   (src/app/api/turnero/bloqueos/[id]/route.ts). El OR neutraliza ese riesgo por diseño.
-- ✅ `turnos_select` YA ESPEJA ESTE CRITERIO (migración 039): durante dos migraciones esta
--   política y la de `turnos` tuvieron criterios distintos, y ese hueco quedó cerrado. Las
--   dos tablas de la agenda leen con el mismo USING. ✅ Y desde la 042 tampoco las diferencia
--   el ROL: las 4 de acá lo tenían desde la 037 y las 4 de `turnos` se normalizaron ahí. Las
--   dos tablas de la agenda son hoy idénticas en criterio de lectura y en rol.
CREATE POLICY "bloqueos_select" ON public.bloqueos_agenda
  FOR SELECT TO authenticated USING (
    medico_id = get_medico_id()
    AND (
      public.check_permiso(auth.uid(), 'ver_turnos')
      OR public.check_permiso(auth.uid(), 'gestionar_turnos')
    ));
CREATE POLICY "bloqueos_insert" ON public.bloqueos_agenda
  FOR INSERT TO authenticated WITH CHECK (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'));
-- bloqueos_update: CREADA por la 033. Nunca existió desde la 005 — ese era el bug raíz
-- (editar un bloqueo no persistía nada y la UI daba falso éxito). Espeja turnos_update.
-- WITH CHECK omitido a propósito, como en turnos_update: en Postgres el USING oficia de
-- check para la fila nueva, así que nadie puede mover un bloqueo a otro tenant.
CREATE POLICY "bloqueos_update" ON public.bloqueos_agenda
  FOR UPDATE TO authenticated USING (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'));
-- bloqueos_delete: REEMPLAZADA por la 033 (antes solo-médico, con un subquery inline a
-- profiles en vez de get_user_role(); mismo falso positivo que turnos_delete).
CREATE POLICY "bloqueos_delete" ON public.bloqueos_agenda
  FOR DELETE TO authenticated USING (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'));

-- ── turnos_audit_log ────────────────────────────────────────────────────────
-- SELECT permitido al tenant; el INSERT lo hace el trigger (SECURITY DEFINER),
-- no hay política de INSERT para clientes (revocada en la migración 014).
-- ⚠ REESCRITA por la migración 040. Antes resolvía el tenant CON UN JOIN al turno
--   (`EXISTS (SELECT 1 FROM turnos WHERE id = turnos_audit_log.turno_id …)`), así que una
--   fila cuyo turno ya no existe quedaba INVISIBLE PARA TODOS — justo las filas que la 040
--   crea al auditar los DELETE. Ahora lee `medico_id` de la propia fila (desnormalizado).
--   Normalizada además a TO authenticated, siguiendo lo que la 037 hizo con bloqueos_agenda
--   (la política vieja no declaraba TO, o sea que se evaluaba para {public}).
CREATE POLICY "audit_select" ON public.turnos_audit_log
  FOR SELECT TO authenticated USING (medico_id = get_medico_id());

-- ── pedidos ─────────────────────────────────────────────────────────────────
CREATE POLICY "pedidos_select" ON public.pedidos
  FOR SELECT TO authenticated USING (public.check_permiso(auth.uid(), 'ver_pedidos')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = pedidos.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "pedidos_insert" ON public.pedidos
  FOR INSERT TO authenticated WITH CHECK (public.check_permiso(auth.uid(), 'crear_pedidos')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = pedidos.paciente_id AND creado_por = get_medico_id()));
-- pedidos_update: REESCRITA por la migración 051. Lo único que un usuario le puede hacer a un
-- documento emitido es ANULARLO, y solo el médico. El privilegio de UPDATE es solo sobre
-- `estado`; `pdf_path` y `pdf_generado_at` los escribe el servidor con el cliente admin.
-- Un anulado no vuelve a emitido (el USING exige `emitido`).
REVOKE UPDATE ON public.pedidos FROM authenticated, anon;
GRANT UPDATE (estado) ON public.pedidos TO authenticated;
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
-- Sin política de DELETE: los pedidos NO se borran, solo se anulan (regla de negocio 5).
-- La política pedidos_delete fue dropeada en la migración 025 (sin DELETE, RLS lo niega).

-- ── certificados ────────────────────────────────────────────────────────────
CREATE POLICY "certificados_select" ON public.certificados
  FOR SELECT TO authenticated USING (public.check_permiso(auth.uid(), 'ver_certificados')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = certificados.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "certificados_insert" ON public.certificados
  FOR INSERT TO authenticated WITH CHECK (public.check_permiso(auth.uid(), 'crear_certificados')
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = certificados.paciente_id AND creado_por = get_medico_id()));
-- certificados_update: REESCRITA por la migración 051. Lo único que un usuario le puede hacer a un
-- documento emitido es ANULARLO, y solo el médico. El privilegio de UPDATE es solo sobre
-- `estado`; `pdf_path` y `pdf_generado_at` los escribe el servidor con el cliente admin.
-- Un anulado no vuelve a emitido (el USING exige `emitido`).
REVOKE UPDATE ON public.certificados FROM authenticated, anon;
GRANT UPDATE (estado) ON public.certificados TO authenticated;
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
-- Sin política de DELETE: los certificados NO se borran, solo se anulan (regla de negocio 5).
-- La política certificados_delete fue dropeada en la migración 025 (sin DELETE, RLS lo niega).

-- ── recetas ─────────────────────────────────────────────────────────────────
-- Los asistentes solo pueden VER; crear/modificar/eliminar es exclusivo del médico.
-- insert/update/delete restaurados por la migración 029 (la base había perdido el
-- chequeo de rol médico). Con la emisión bloqueada por ANMAT y sin endpoint de
-- escritura, la RLS es la ÚNICA defensa de esta tabla.
CREATE POLICY "recetas_select" ON public.recetas
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.pacientes WHERE id = recetas.paciente_id AND creado_por = get_medico_id()));
CREATE POLICY "recetas_insert" ON public.recetas
  FOR INSERT TO authenticated
  WITH CHECK (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = recetas.paciente_id AND creado_por = public.get_medico_id()));
CREATE POLICY "recetas_update" ON public.recetas
  FOR UPDATE TO authenticated
  USING (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = recetas.paciente_id AND creado_por = public.get_medico_id()))
  WITH CHECK (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = recetas.paciente_id AND creado_por = public.get_medico_id()));
CREATE POLICY "recetas_delete" ON public.recetas
  FOR DELETE TO authenticated
  USING (public.get_user_role(auth.uid()) = 'medico'
    AND EXISTS (SELECT 1 FROM public.pacientes WHERE id = recetas.paciente_id AND creado_por = public.get_medico_id()));

-- ── difusion_posts ──────────────────────────────────────────────────────────
-- ⚠ PERMISIVAS A PROPÓSITO (decisión de producto, NO es un error de documentación).
--   Las cuatro políticas validan SOLO el tenant: cualquier miembro del tenant
--   (incluidos los asistentes) puede ver, crear, EDITAR y ELIMINAR posts. Los posts de
--   difusión son comunicación del consultorio, no datos clínicos, y el código de la app
--   ya lo asume: src/app/api/difusion/[id]/route.ts (PATCH y DELETE) valida únicamente
--   la pertenencia al tenant, sin chequear rol.
--   Por eso la migración 029 —que restauró el rol médico en recetas/evoluciones/
--   historia_clinica— NO tocó difusión deliberadamente. Si alguna vez se quisiera
--   restringir, hay que agregar un permiso granular de difusión (hoy no existe).
CREATE POLICY "difusion_select" ON public.difusion_posts
  FOR SELECT TO authenticated USING (medico_id = get_medico_id());
CREATE POLICY "difusion_insert" ON public.difusion_posts
  FOR INSERT TO authenticated WITH CHECK (medico_id = get_medico_id());
CREATE POLICY "difusion_update" ON public.difusion_posts
  FOR UPDATE TO authenticated USING (medico_id = get_medico_id());
CREATE POLICY "difusion_delete" ON public.difusion_posts
  FOR DELETE TO authenticated USING (medico_id = get_medico_id());

-- ── difusion_envios ─────────────────────────────────────────────────────────
CREATE POLICY "envios_select" ON public.difusion_envios
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.difusion_posts WHERE id = difusion_envios.post_id AND medico_id = get_medico_id()));
CREATE POLICY "envios_insert" ON public.difusion_envios
  FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.difusion_posts WHERE id = difusion_envios.post_id AND medico_id = get_medico_id()));

-- ── solicitudes_asistente ───────────────────────────────────────────────────
CREATE POLICY "solicitudes_select" ON public.solicitudes_asistente
  FOR SELECT TO authenticated USING (solicitante_id = auth.uid() OR medico_id = auth.uid());
CREATE POLICY "solicitudes_insert" ON public.solicitudes_asistente
  FOR INSERT TO authenticated WITH CHECK (solicitante_id = auth.uid());
CREATE POLICY "solicitudes_update" ON public.solicitudes_asistente
  FOR UPDATE TO authenticated USING (medico_id = auth.uid());

-- ── notas ───────────────────────────────────────────────────────────────────
CREATE POLICY "notas_select_own" ON public.notas FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notas_insert_own" ON public.notas FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "notas_update_own" ON public.notas FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notas_delete_own" ON public.notas FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ── servicios ────────────────────────────────────────────────────────────
-- Migración 052. ⚠ Una tabla nueva nace con TODOS los privilegios para `anon` y
-- `authenticated` (privilegios por defecto del esquema). Por eso se revoca todo y se
-- concede solo lo necesario; el UPDATE es por columna, así nadie cambia el consultorio
-- de un servicio. ES EL MOLDE para toda tabla nueva (CLAUDE.md → nota técnica 55).
--   · Leer: el consultorio propio, con `registrar_cobros` o `ver_finanzas`.
--   · Escribir: solo el médico titular, sobre lo suyo.
REVOKE ALL ON public.servicios FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.servicios TO authenticated;
GRANT UPDATE (nombre, precio, activo) ON public.servicios TO authenticated;
CREATE POLICY "servicios_select" ON public.servicios
  FOR SELECT TO authenticated
  USING (
    medico_id = public.get_medico_id()
    AND (public.check_permiso(auth.uid(), 'registrar_cobros')
         OR public.check_permiso(auth.uid(), 'ver_finanzas'))
  );
CREATE POLICY "servicios_insert" ON public.servicios
  FOR INSERT TO authenticated
  WITH CHECK (medico_id = auth.uid() AND public.get_user_role(auth.uid()) = 'medico');
CREATE POLICY "servicios_update" ON public.servicios
  FOR UPDATE TO authenticated
  USING (medico_id = auth.uid() AND public.get_user_role(auth.uid()) = 'medico')
  WITH CHECK (medico_id = auth.uid() AND public.get_user_role(auth.uid()) = 'medico');
CREATE POLICY "servicios_delete" ON public.servicios
  FOR DELETE TO authenticated
  USING (medico_id = auth.uid() AND public.get_user_role(auth.uid()) = 'medico');

-- ── cargos, cobros y cobro_aplicaciones ─────────────────────────────────────
-- Migraciones 053 y 055. Solo lectura para los usuarios, y UNA política por tabla:
-- el consultorio propio y `ver_finanzas`.
--   · ⚠ Quien solo tiene `registrar_cobros` NO lee estas tablas (hasta la 055 leía lo de
--     hoy). Lee por las funciones `cuenta_paciente`, `estado_cobro_turno` y `caja_del_dia`,
--     que corren como el dueño. "Ve las deudas de cualquier fecha" no se puede escribir
--     como política: la regla cruza tablas y las políticas se llamarían entre sí.
-- No hay políticas de escritura porque no hay privilegio de escritura: escriben las
-- funciones de Finanzas, que corren como el dueño.
REVOKE ALL ON public.cargos FROM anon, authenticated;
REVOKE ALL ON public.cobros FROM anon, authenticated;
REVOKE ALL ON public.cobro_aplicaciones FROM anon, authenticated;
GRANT SELECT ON public.cargos TO authenticated;
GRANT SELECT ON public.cobros TO authenticated;
GRANT SELECT ON public.cobro_aplicaciones TO authenticated;

CREATE POLICY "cargos_select" ON public.cargos
  FOR SELECT TO authenticated
  USING (medico_id = public.get_medico_id() AND public.check_permiso(auth.uid(), 'ver_finanzas'));
CREATE POLICY "cobros_select" ON public.cobros
  FOR SELECT TO authenticated
  USING (medico_id = public.get_medico_id() AND public.check_permiso(auth.uid(), 'ver_finanzas'));
CREATE POLICY "cobro_aplicaciones_select" ON public.cobro_aplicaciones
  FOR SELECT TO authenticated
  USING (medico_id = public.get_medico_id() AND public.check_permiso(auth.uid(), 'ver_finanzas'));

-- ── mensajes_internos ───────────────────────────────────────────────────────
-- Las CUATRO reescritas por la migración 046 (con ALTER POLICY: cambió solo la expresión,
-- el rol ya era `authenticated` desde la 042). Dos cambios transversales:
--   · TODAS exigen ahora `check_permiso(auth.uid(), 'acceso_mensajeria')` — ninguna lo hacía.
--     ⚠ NO deja afuera al titular: check_permiso() corta con TRUE si el rol es 'medico',
--     antes de leer una sola columna de permiso.
--   · El TENANT se aplica al mensaje entero y no solo a la rama grupal.
CREATE POLICY "mensajes_ver" ON public.mensajes_internos
  FOR SELECT TO authenticated USING (
    public.check_permiso(auth.uid(), 'acceso_mensajeria')
    AND medico_id = get_medico_id()
    AND (
      remitente_id = auth.uid()
      OR (NOT es_grupal AND destinatario_id = auth.uid())
      OR es_grupal));
CREATE POLICY "mensajes_insertar" ON public.mensajes_internos
  FOR INSERT TO authenticated WITH CHECK (
    public.check_permiso(auth.uid(), 'acceso_mensajeria')
    AND remitente_id = auth.uid()
    AND medico_id = get_medico_id());
-- ⚠ El `NOT es_grupal` se CONSERVA y no hay que "arreglarlo": los grupales no admiten UPDATE
-- por diseño (su lectura se registra en `mensajes_lecturas`, una fila por usuario).
CREATE POLICY "mensajes_marcar_leido" ON public.mensajes_internos
  FOR UPDATE TO authenticated
  USING (
    public.check_permiso(auth.uid(), 'acceso_mensajeria')
    AND medico_id = get_medico_id()
    AND NOT es_grupal
    AND destinatario_id = auth.uid())
  WITH CHECK (
    public.check_permiso(auth.uid(), 'acceso_mensajeria')
    AND medico_id = get_medico_id()
    AND NOT es_grupal
    AND destinatario_id = auth.uid());
-- Migración 051: la política decide QUÉ FILAS; estas dos líneas, QUÉ COLUMNAS. Quien recibe
-- un mensaje solo puede marcarlo como leído. `ultima_actividad_at` la escribe el trigger
-- `bump_actividad_hilo`, que es SECURITY DEFINER y no depende de este privilegio.
REVOKE UPDATE ON public.mensajes_internos FROM authenticated, anon;
GRANT UPDATE (leido, leido_at) ON public.mensajes_internos TO authenticated;
-- ⚠ `medico_id = auth.uid()` se conserva TAL CUAL y NO se cambia por get_medico_id(): con
-- auth.uid() entra SOLO el médico titular; con get_medico_id() entrarían sus asistentes, que
-- resuelven al mismo tenant. Es lo que restringe el borrado al titular (regla de la 020).
-- ⚠⚠ ASIMETRÍA DELIBERADA (desde la 046): el titular PUEDE BORRAR un individual entre dos de
-- sus asistentes pero NO PUEDE LEERLO (`mensajes_ver` solo deja ver los individuales a
-- remitente y destinatario). Hasta la 046 era accidental; ahora es una decisión de producto
-- sobre privacidad. NO "corregirlo" sin tomarla explícitamente. Ver CLAUDE.md → nota 29,
-- que documenta también su consecuencia sobre un `DELETE … RETURNING`.
CREATE POLICY "mensajes_borrar" ON public.mensajes_internos
  FOR DELETE TO authenticated USING (
    public.check_permiso(auth.uid(), 'acceso_mensajeria')
    AND (remitente_id = auth.uid() OR medico_id = auth.uid()));

-- ── mensajes_lecturas ───────────────────────────────────────────────────────
-- ⚠ Estas DOS quedaron FUERA de la migración 046, a propósito: la tabla no tiene columna de
-- tenant (mensaje_id, user_id, leido_at) y ya acotan a `user_id = auth.uid()`, o sea que un
-- usuario solo ve SUS PROPIAS lecturas — no hay fuga. Aplicarles el criterio pediría un
-- EXISTS contra `mensajes_internos` (patrón `estudios`), y se decide aparte.
-- ⚠ Sigue sin política de UPDATE: los upserts van con `ignoreDuplicates`.
CREATE POLICY "lecturas_select_own" ON public.mensajes_lecturas
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "lecturas_insert_own" ON public.mensajes_lecturas
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ STORAGE — buckets privados `estudios` (mig. 026) y `documentos` (mig. 027) │
-- └──────────────────────────────────────────────────────────────────────────┘
-- Dos buckets creados por migración. El bucket `difusion` (imágenes de posts) NO
-- existe todavía (ver PENDIENTES.md → Bloque A).
--
-- ── Bucket `estudios` (migración 026) ───────────────────────────────────────
-- Bucket PRIVADO (public = false): los objetos solo se acceden vía RLS / proxy del
-- servidor, nunca por URL pública. Límite 10 MB por archivo; MIME acotado a
-- pdf/jpeg/png/webp (validado también en el bucket, no solo en la app).
--   Ruta de los objetos: {medico_id}/{paciente_id}/{uuid}.{ext}
--   El medico_id va PRIMERO a propósito: las políticas aíslan por tenant comparando
--   la primera carpeta contra get_medico_id(), sin JOIN contra `pacientes`.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('estudios', 'estudios', false, 10485760,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Políticas RLS sobre storage.objects (bucket `estudios`), rol authenticated.
-- select/insert/update: dentro del tenant + con permiso ver_historia_clinica.
-- delete: solo el MÉDICO dueño del tenant. NO se usa auth.role()='authenticated' a
-- secas (eso dejaría a cualquier tenant descargar conociendo el path).
-- storage.foldername(name)[1] es el medico_id (primer segmento de la ruta).
CREATE POLICY "estudios_objects_select" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'estudios'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND public.check_permiso(auth.uid(), 'ver_historia_clinica'));
CREATE POLICY "estudios_objects_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'estudios'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND public.check_permiso(auth.uid(), 'ver_historia_clinica'));
CREATE POLICY "estudios_objects_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'estudios'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND public.check_permiso(auth.uid(), 'ver_historia_clinica'))
  WITH CHECK (
    bucket_id = 'estudios'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND public.check_permiso(auth.uid(), 'ver_historia_clinica'));
CREATE POLICY "estudios_objects_delete" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'estudios'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND public.get_user_role(auth.uid()) = 'medico');


-- ── Bucket `documentos` (migración 027) ─────────────────────────────────────
-- PDFs CONGELADOS de pedidos y certificados. El PDF se genera una sola vez al
-- emitir y se sube acá; las descargas sirven ese objeto tal cual (documento fiel e
-- inmutable). Bucket PRIVADO, límite 5 MB, MIME solo application/pdf.
--   Ruta de los objetos: {medico_id}/{tipo}/{documento_id}.pdf, con tipo ∈ {pedido,
--   certificado}. Path DETERMINÍSTICO (sin UUID aleatorio): regenerar pisa el mismo
--   objeto vía upsert. El medico_id va PRIMERO: las políticas aíslan por tenant
--   comparando la primera carpeta contra get_medico_id().
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('documentos', 'documentos', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Políticas RLS sobre storage.objects (bucket `documentos`), rol authenticated.
-- select: tenant + (ver_pedidos OR ver_certificados). La autorización fina la hace
-- el endpoint: consulta la fila con el cliente de sesión (RLS de la tabla exige el
-- permiso específico) antes de bajar el objeto, así que conocer el path ya implica
-- tener el permiso correcto. insert/update: tenant + (crear_pedidos OR crear_certificados).
-- (Hasta la migración 051 había además una política de UPDATE, porque la subida usaba
-- upsert:true sobre el path determinístico. Ver más abajo.)
CREATE POLICY "documentos_objects_select" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'documentos'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND (public.check_permiso(auth.uid(), 'ver_pedidos')
      OR public.check_permiso(auth.uid(), 'ver_certificados')));
CREATE POLICY "documentos_objects_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'documentos'
    AND (storage.foldername(name))[1] = public.get_medico_id()::text
    AND (public.check_permiso(auth.uid(), 'crear_pedidos')
      OR public.check_permiso(auth.uid(), 'crear_certificados')));
-- Sin política de UPDATE (la migración 051 dropeó `documentos_objects_update`) ni de DELETE:
-- el PDF congelado se sube UNA vez, con `upsert: false`, y no se pisa ni se borra.
-- ⚠ NO hay política de DELETE para `documentos`, Y ES DELIBERADO (regla de negocio 5):
--   los documentos emitidos no se borran nunca, solo se anulan (estado='revocado').
--   Sin política, RLS niega el DELETE por defecto para `authenticated`. Difiere de
--   `estudios`, que sí permite DELETE al médico (un adjunto se pudo subir por error;
--   un instrumento firmado ya circuló).
--   Nota operativa: los objetos de Storage NO se borran por SQL directo — un trigger
--   de protección (storage.protect_delete) bloquea DELETE FROM storage.objects. Se
--   borran por la API de Storage o el Dashboard.


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ RATE LIMITING — tabla `rate_limits` + función (migración 031)              │
-- └──────────────────────────────────────────────────────────────────────────┘
-- Rate limiter respaldado por Postgres: reemplaza al que vivía en un Map en memoria
-- del proceso, que en Vercel serverless no compartía contadores entre instancias (el
-- login quedaba sin protección real de fuerza bruta). El módulo src/lib/rate-limit.ts
-- llama a check_rate_limit con el ADMIN CLIENT (service role), porque el login ocurre
-- SIN sesión. Fail-open en la app: si la RPC falla/tarda, se permite el request.
--
-- Fixed-window counter: una fila por (key, window_start), no una por request.
CREATE TABLE public.rate_limits (
  key          TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,   -- floor del epoch al tamaño de ventana
  count        INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
-- Índice para la limpieza barata de ventanas viejas (la hace el cron de recordatorios:
-- DELETE FROM rate_limits WHERE window_start < now() - interval '1 hour').
CREATE INDEX idx_rate_limits_window_start ON public.rate_limits(window_start);

-- ⚠ RLS habilitado SIN políticas, A PROPÓSITO (mismo criterio que la ausencia de DELETE
--   en el bucket `documentos`): sin políticas, RLS deniega por defecto todo acceso de
--   `anon`/`authenticated` por PostgREST, así nadie lee las keys de otros ni resetea su
--   propio contador. El único acceso es vía la función SECURITY DEFINER de abajo.
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Conteo atómico + decisión. SECURITY DEFINER + search_path fijo. El incremento y la
-- lectura ocurren en UN solo statement (INSERT ... ON CONFLICT DO UPDATE ... RETURNING),
-- bajo el row-lock de la fila → evita el TOCTOU de "SELECT count(); luego INSERT", donde
-- dos requests concurrentes leen ambos un valor bajo el límite y ambos pasan.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key TEXT, p_limit INT, p_window_secs INT
)
RETURNS TABLE(allowed BOOLEAN, retry_after_secs INT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_window_start TIMESTAMPTZ := to_timestamp(
    floor(extract(epoch FROM now()) / p_window_secs) * p_window_secs);
  v_count INT;
BEGIN
  INSERT INTO public.rate_limits AS rl (key, window_start, count)
  VALUES (p_key, v_window_start, 1)
  ON CONFLICT (key, window_start) DO UPDATE SET count = rl.count + 1
  RETURNING rl.count INTO v_count;

  IF v_count > p_limit THEN
    RETURN QUERY SELECT FALSE, GREATEST(
      CEIL(extract(epoch FROM (v_window_start + make_interval(secs => p_window_secs)) - now()))::INT, 0);
  ELSE
    RETURN QUERY SELECT TRUE, 0;
  END IF;
END;
$$;

-- La función escribe en una tabla de control de acceso → solo el servidor la invoca.
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, INT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, INT) TO service_role;
GRANT  EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, INT) TO postgres;


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ REALTIME — publicación `supabase_realtime` (migs. 023 y 032)               │
-- └──────────────────────────────────────────────────────────────────────────┘
-- Estado de la replicación lógica que alimenta el Realtime de Supabase.
-- NO se declara con CREATE acá: la publicación `supabase_realtime` la administra
-- Supabase y las migraciones solo le AGREGAN tablas. Esta sección documenta el
-- estado verificado contra la base, no una estructura a recrear.
--
-- Tablas en la publicación:
--   · public.mensajes_internos  → agregada por la migración 023 (solo INSERT).
--     Verificado en la base: aparece en pg_publication_tables con pubname =
--     'supabase_realtime' y pubinsert = true.
--
-- REPLICA IDENTITY:
--   · public.mensajes_internos → FULL (migración 032). Verificado: pg_class.
--     relreplident = 'f' (antes 'd' = DEFAULT, solo PK).
--     Motivo: el canal de la campanita se suscribe filtrando por `medico_id`, que
--     NO es la PK; con identidad DEFAULT la fila replicada no lleva esa columna y
--     el filtro no se puede evaluar. Costo aceptado: UPDATE/DELETE escriben la fila
--     vieja completa en el WAL (volumen despreciable en esta tabla).
--   · El resto de las tablas conserva REPLICA IDENTITY DEFAULT.
--
-- ⚠ ESTADO FUNCIONAL: el Realtime de `mensajes_internos` NO ENTREGA EVENTOS.
--   La 032 se aplicó y su efecto en la base es el esperado ('f'), pero la hipótesis
--   que la motivaba —que el filtro por `medico_id` era lo que descartaba el evento—
--   quedó REFUTADA: con la migración aplicada el evento sigue sin llegar, y tampoco
--   llega sin filtro ni con una policy permisiva USING(true). El diagnóstico descartó
--   por experimento todo lo que depende de la base (publicación, replica identity,
--   RLS, GRANTs, persistencia de la tabla, forma del INSERT), así que la causa quedó
--   acotada a INFRAESTRUCTURA del servicio Realtime del proyecto, fuera de este
--   esquema y fuera del código de la app. Trabajo DIFERIDO — detalle completo,
--   lista de descartes y próximo paso en PENDIENTES.md → Bloque A.
--
--   No revertir la 032 por esto: deja la tabla en el estado que el filtro necesita
--   cuando el servicio vuelva a entregar. Reversible con
--   `ALTER TABLE public.mensajes_internos REPLICA IDENTITY DEFAULT;`.
--
-- Verificación:
--   SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
--   SELECT relname, relreplident FROM pg_class WHERE relname = 'mensajes_internos';


-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ PRIVILEGIOS — lo que se quitó porque nadie lo usaba (migración 054)        │
-- └──────────────────────────────────────────────────────────────────────────┘
-- Aplicada el 2026-12-28. Ver CLAUDE.md → nota técnica 57. ⚠ Requiere Postgres 17.
--   · Sin sesión (`anon`): NINGÚN privilegio sobre tablas ni secuencias de `public`. La
--     app no hace nada sin sesión contra las tablas.
--   · Con sesión (`authenticated`): solo SELECT, INSERT, UPDATE y DELETE, donde la RLS lo
--     deje. Fuera TRUNCATE (no pasa por RLS), REFERENCES, TRIGGER y MAINTAIN.
--   · Las funciones auxiliares de las políticas: solo con sesión y para el servidor.
--   · `rate_limits`: ningún usuario. `turnos_audit_log`: solo lectura.
--   · Los privilegios POR DEFECTO de lo que cree `postgres` en `public`: igual de acotados.
--     ⚠ Para las funciones no hay equivalente por esquema: cada migración le quita PUBLIC
--     a las que crea.
--   · ⚠ Las sentencias de abajo van AL FINAL a propósito: valen sobre todo lo que este
--     archivo crea más arriba. Los GRANT puntuales de cada tabla (servicios, cargos,
--     cobros, cobro_aplicaciones, los UPDATE por columna) no se pisan.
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


-- ============================================================================
-- FIN DEL SNAPSHOT
-- ============================================================================
