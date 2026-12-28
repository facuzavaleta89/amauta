-- ============================================================================
-- Migration 052 — Finanzas: dos permisos nuevos y la lista de servicios
-- ============================================================================
--
-- Primera migración de la sección "Finanzas" (gestión del consultorio, NO
-- contabilidad formal ni facturación fiscal). No registra cobros todavía: deja
-- los permisos y el catálogo de servicios con su precio.
--
-- ── 1. DOS PERMISOS NUEVOS EN `profiles` ────────────────────────────────────
--   · `registrar_cobros` — el asistente podrá registrar cobros (rama que viene).
--   · `ver_finanzas`     — el asistente podrá ver totales y reportes.
--   Los dos `boolean NOT NULL DEFAULT false`, como los doce anteriores (mínimo
--   privilegio). El ADD COLUMN con DEFAULT constante no reescribe la tabla.
--   ⚠ Privilegios (migración 050, nota técnica 51): `authenticated` tiene
--     SELECT de TABLA sobre `profiles`, así que las columnas nuevas se leen
--     sin tocar nada; y el UPDATE es POR COLUMNA, limitado a siete datos
--     personales. Una columna nueva NO entra en ese GRANT: un asistente no
--     puede darse a sí mismo estos permisos. Los escribe solo el servidor,
--     con el cliente admin (`actualizarPermisosAsistente`).
--
-- ── 2. `check_permiso` ──────────────────────────────────────────────────────
--   La misma función, con dos ramas más (`registrar_cobros`, `ver_finanzas`).
--   Antes de escribir esto se comparó contra `pg_get_functiondef` de la base
--   (2026-12-28): el cuerpo es idéntico salvo esas dos ramas. CREATE OR
--   REPLACE conserva el dueño y los privilegios de EXECUTE.
--   Una clave desconocida sigue devolviendo FALSE para el asistente; el
--   médico sigue teniendo TRUE para todo.
--
-- ── 3. `servicios` ──────────────────────────────────────────────────────────
--   Lo que cobra cada profesional, con su precio. Los define cada uno: la
--   tabla no sabe de especialidades. La moneda NO es una columna: es un dato
--   de la app (`src/lib/finanzas/moneda.ts`).
--   · `nombre`: 1 a 120 caracteres sin contar espacios de los bordes, y
--     único por consultorio sin distinguir mayúsculas ni espacios de los
--     bordes (índice único sobre `lower(btrim(nombre))`).
--   · `precio`: numeric(12,2), cero o más. Hasta 9.999.999.999,99.
--   · `activo`: desactivar en vez de borrar cuando ya tenga cobros asociados
--     (la FK de cobros llegará con la rama que viene y dará 23503 al borrar).
--   · `medico_id` referencia `profiles(id)` sin ON DELETE: NO ACTION.
--   Privilegios: los por defecto del esquema dan TODO a `anon` y
--   `authenticated` sobre una tabla nueva; se quitan y se concede solo lo
--   necesario. UPDATE solo sobre `nombre`, `precio` y `activo`: `medico_id`
--   y las fechas no los cambia un usuario (`updated_at` lo pone el trigger;
--   los privilegios por columna se chequean sobre el SET de la sentencia).
--   RLS:
--     · SELECT: el propio consultorio, con `registrar_cobros` O
--       `ver_finanzas` (el médico pasa siempre por `check_permiso`).
--     · INSERT / UPDATE / DELETE: solo el médico, sobre lo suyo.
--   ⚠ El `WITH CHECK` del UPDATE es explícito a propósito (nota técnica 53).
--
--   Todo en UNA transacción.
--
-- ── ORDEN DE DESPLIEGUE ─────────────────────────────────────────────────────
--   Esta migración es ADITIVA: el código anterior sigue andando con ella
--   aplicada. Al revés NO: el código nuevo pide `registrar_cobros` y
--   `ver_finanzas` al cargar el perfil (layout de toda el área autenticada)
--   y sin la migración se rompe la app entera. Primero la migración, después
--   el código.
-- ============================================================================

BEGIN;

-- 1. Dos permisos nuevos para asistentes.
ALTER TABLE public.profiles
  ADD COLUMN registrar_cobros boolean NOT NULL DEFAULT false,
  ADD COLUMN ver_finanzas     boolean NOT NULL DEFAULT false;

-- 2. check_permiso: la misma función, con dos ramas más. Nada más cambia.
CREATE OR REPLACE FUNCTION public.check_permiso(user_id uuid, permiso text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_result boolean;
BEGIN
  -- Obtener el rol del usuario (evita recursión RLS al ser SECURITY DEFINER)
  SELECT role INTO v_role FROM public.profiles WHERE id = user_id;

  -- Médico siempre tiene acceso total
  IF v_role = 'medico' THEN
    RETURN TRUE;
  END IF;

  -- Para asistentes: verificar el permiso específico
  -- Usamos IF/ELSIF explícito para evitar SQL dinámico (seguridad)
  IF permiso = 'ver_pacientes' THEN
    SELECT ver_pacientes        INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'editar_pacientes' THEN
    SELECT editar_pacientes     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_historia_clinica' THEN
    SELECT ver_historia_clinica INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'crear_consultas' THEN
    SELECT crear_consultas      INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'finalizar_consultas' THEN
    SELECT finalizar_consultas  INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_turnos' THEN
    SELECT ver_turnos           INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'gestionar_turnos' THEN
    SELECT gestionar_turnos     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_pedidos' THEN
    SELECT ver_pedidos          INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'crear_pedidos' THEN
    SELECT crear_pedidos        INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_certificados' THEN
    SELECT ver_certificados     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'crear_certificados' THEN
    SELECT crear_certificados   INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'acceso_mensajeria' THEN
    SELECT acceso_mensajeria    INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'registrar_cobros' THEN
    SELECT registrar_cobros     INTO v_result FROM public.profiles WHERE id = user_id;
  ELSIF permiso = 'ver_finanzas' THEN
    SELECT ver_finanzas         INTO v_result FROM public.profiles WHERE id = user_id;
  ELSE
    RETURN FALSE;
  END IF;

  RETURN COALESCE(v_result, FALSE);
END;
$function$;

-- 3. Servicios: lo que cobra cada profesional, con su precio.
CREATE TABLE public.servicios (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medico_id  uuid NOT NULL REFERENCES public.profiles(id),
  nombre     text NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 120),
  precio     numeric(12,2) NOT NULL CHECK (precio >= 0),
  activo     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX servicios_medico_nombre_key
  ON public.servicios (medico_id, lower(btrim(nombre)));
CREATE TRIGGER servicios_updated_at
  BEFORE UPDATE ON public.servicios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Los privilegios por defecto del esquema le dan TODO a anon y authenticated sobre una
-- tabla nueva. Se quitan y se concede solo lo que hace falta.
ALTER TABLE public.servicios ENABLE ROW LEVEL SECURITY;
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

NOTIFY pgrst, 'reload schema';
COMMIT;
