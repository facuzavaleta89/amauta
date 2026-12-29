-- ============================================================================
-- Migration 053 — Finanzas: cobros y caja del día
-- ============================================================================
--
-- Segunda migración de "Finanzas" (gestión del consultorio, NO contabilidad
-- formal ni facturación fiscal). Con esta se puede COBRAR.
--
-- ── LA IDEA ─────────────────────────────────────────────────────────────────
--   Se separa lo que se DEBE de lo que se COBRÓ:
--   · `cargos` — una atención o servicio prestado a un paciente, con lo que le
--     toca pagar al paciente y, si hay un tercero que cubre una parte (obra
--     social, prepaga, mutual: "financiador"), lo que cubre ese tercero.
--   · `cobros` — plata que entró: cuánto, cuándo y por qué medio. Cada cobro
--     pertenece a un cargo.
--   En esta rama los dos nacen juntos (el paciente paga su parte completa, de
--   una vez), pero quedan separados porque lo que viene —pagos parciales,
--   deudas, lo que debe una obra social— es justamente la diferencia entre uno
--   y otro.
--   Las tablas no saben de especialidades: sirven a cualquier profesional.
--
-- ── 1. `hoy_ar()` ───────────────────────────────────────────────────────────
--   "Hoy" del consultorio como fecha. Hoy es la zona de Argentina, fija; es el
--   ÚNICO lugar de la base donde está escrita para Finanzas. Cuando la zona
--   sea de cada profesional, cambia esta función y no las que la usan.
--   (Espeja a `hoyAR()` de `src/lib/utils/format-date.ts`.)
--
-- ── 2. `cargos` y `cobros` ──────────────────────────────────────────────────
--   · Importes `numeric(12,2)`, como `servicios.precio`.
--   · Lo que podría cambiar después se guarda COPIADO en el momento: el
--     concepto (nombre del servicio), el nombre del financiador y el medio de
--     pago son texto. Editar o desactivar un servicio no cambia lo ya cobrado.
--   · Nada se borra ni se edita: se ANULA (estado, quién, cuándo y por qué).
--     Un CHECK obliga a que la anulación esté completa o no esté.
--   · `ON DELETE RESTRICT` hacia `pacientes` y `servicios`: un paciente o un
--     servicio con cobros no se puede borrar (se archiva / se desactiva).
--     Hacia `turnos`, `SET NULL`: borrar el turno no borra el cobro.
--   · Un turno tiene como mucho UN cargo vigente (índice único parcial): es la
--     barrera contra el doble cobro por doble clic o por dos personas a la vez.
--   · `cobros` repite `medico_id` y `paciente_id` del cargo, y una FK
--     compuesta obliga a que coincidan: un cobro no puede quedar en otro
--     consultorio ni a nombre de otro paciente que su cargo.
--
-- ── 3. QUIÉN ESCRIBE: SOLO DOS FUNCIONES ────────────────────────────────────
--   `authenticated` NO tiene INSERT, UPDATE ni DELETE sobre estas tablas. La
--   plata se escribe únicamente por:
--   · `registrar_cobro(...)` — crea el cargo y su cobro, juntos o ninguno.
--   · `anular_cobro(id, motivo)` — anula el cobro y su cargo.
--   Son SECURITY DEFINER y hacen ellas mismas TODOS los chequeos: sesión,
--   consultorio, permiso, que el paciente / el servicio / el turno sean del
--   consultorio, importes, fecha. Los errores salen con una CLAVE estable en
--   el mensaje (`finanzas.algo`), que la app traduce a un texto.
--   Reglas:
--   · Registrar pide `registrar_cobros` Y `ver_pacientes` (no se le cobra a
--     alguien que no se puede ver). El médico pasa siempre.
--   · La fecha no puede ser futura. Sin `ver_finanzas`, solo hoy.
--   · Con obra social: el financiador se toma de la ficha del paciente.
--   · Anular: el médico, siempre. El asistente, solo lo que registró él y
--     solo el mismo día en que lo registró.
--
-- ── 4. QUIÉN LEE ────────────────────────────────────────────────────────────
--   RLS de SELECT, igual en las dos tablas: el propio consultorio y
--   · con `ver_finanzas`: todo;
--   · con solo `registrar_cobros`: ÚNICAMENTE lo de hoy.
--   (El médico pasa por `check_permiso`.) Lo decide la base, no la pantalla.
--   · `caja_del_dia(fecha)` — SECURITY INVOKER: corre con los permisos de
--     quien la llama, así que respeta esa RLS y la de `pacientes` (sin
--     `ver_pacientes`, el nombre del paciente llega NULL). Devuelve los
--     movimientos y los totales SUMADOS EN LA BASE (nota técnica 46: no se
--     hace aritmética de importes en JavaScript).
--   · `turno_tiene_cobro(turno)` — SECURITY DEFINER, devuelve solo sí/no. Hace
--     falta porque quien solo registra no ve los cobros de días anteriores y,
--     sin esto, un turno ya cobrado se le mostraría como "sin cobrar".
--
-- ── PRIVILEGIOS ─────────────────────────────────────────────────────────────
--   Tablas: los privilegios por defecto del esquema dan TODO a `anon` y
--   `authenticated`; se quitan y queda solo SELECT para `authenticated`.
--   Funciones: Postgres le da EXECUTE a PUBLIC por defecto; se quita y se le
--   da solo a `authenticated` (como `estadisticas_consultorio`).
--
-- ── ORDEN DE DESPLIEGUE ─────────────────────────────────────────────────────
--   ADITIVA: el código anterior sigue andando con ella aplicada. El código
--   nuevo, sin ella, falla al entrar a Finanzas y al abrir un turno con
--   paciente. Primero la migración, después el código.
--
--   Todo en UNA transacción.
-- ============================================================================

BEGIN;

-- ── 1. "Hoy" del consultorio ────────────────────────────────────────────────
CREATE FUNCTION public.hoy_ar()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
$function$;

-- ── 2. Tablas ───────────────────────────────────────────────────────────────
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
  CONSTRAINT cargos_importe_positivo
    CHECK (importe_paciente + importe_financiador > 0),
  -- Sin financiador no hay importe ni obra social del financiador.
  CONSTRAINT cargos_financiador_coherente
    CHECK (financiador_nombre IS NOT NULL
           OR (importe_financiador = 0 AND financiador_obra_social_id IS NULL)),
  -- La anulación está completa o no está.
  CONSTRAINT cargos_anulacion_coherente
    CHECK ((estado = 'vigente' AND anulado_at IS NULL AND anulado_por IS NULL AND anulado_motivo IS NULL)
        OR (estado = 'anulado' AND anulado_at IS NOT NULL AND anulado_por IS NOT NULL
            AND char_length(btrim(anulado_motivo)) BETWEEN 3 AND 300)),
  -- Destino de la FK compuesta de `cobros`.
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
  cargo_id       uuid NOT NULL,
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
  -- El cobro es del mismo consultorio y del mismo paciente que su cargo.
  CONSTRAINT cobros_cargo_fkey
    FOREIGN KEY (cargo_id, medico_id, paciente_id)
    REFERENCES public.cargos (id, medico_id, paciente_id) ON DELETE RESTRICT,
  CONSTRAINT cobros_anulacion_coherente
    CHECK ((estado = 'vigente' AND anulado_at IS NULL AND anulado_por IS NULL AND anulado_motivo IS NULL)
        OR (estado = 'anulado' AND anulado_at IS NOT NULL AND anulado_por IS NOT NULL
            AND char_length(btrim(anulado_motivo)) BETWEEN 3 AND 300))
);
CREATE INDEX cobros_medico_fecha_idx ON public.cobros (medico_id, fecha);
CREATE INDEX cobros_cargo_idx        ON public.cobros (cargo_id);
CREATE INDEX cobros_paciente_idx     ON public.cobros (paciente_id);

-- Privilegios: fuera todo lo que viene por defecto; solo lectura para `authenticated`.
-- Se escribe únicamente por las funciones de más abajo.
ALTER TABLE public.cargos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cobros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cargos FROM anon, authenticated;
REVOKE ALL ON public.cobros FROM anon, authenticated;
GRANT SELECT ON public.cargos TO authenticated;
GRANT SELECT ON public.cobros TO authenticated;

CREATE POLICY "cargos_select" ON public.cargos
  FOR SELECT TO authenticated
  USING (
    medico_id = public.get_medico_id()
    AND (public.check_permiso(auth.uid(), 'ver_finanzas')
         OR (public.check_permiso(auth.uid(), 'registrar_cobros') AND fecha = public.hoy_ar()))
  );
CREATE POLICY "cobros_select" ON public.cobros
  FOR SELECT TO authenticated
  USING (
    medico_id = public.get_medico_id()
    AND (public.check_permiso(auth.uid(), 'ver_finanzas')
         OR (public.check_permiso(auth.uid(), 'registrar_cobros') AND fecha = public.hoy_ar()))
  );

-- ── 3. Registrar un cobro ───────────────────────────────────────────────────
-- Crea el cargo y su cobro. Devuelve el id del cobro.
--   p_servicio_id NULL = concepto libre (va en p_concepto). Con servicio,
--     p_concepto se ignora y el concepto es el nombre del servicio.
--   p_importe_paciente = lo que paga el paciente ahora (entra a la caja).
--   p_con_obra_social  = el financiador se toma de la ficha del paciente.
--   p_importe_financiador = lo que cubre el financiador (NULL o 0 si no se sabe).
--   p_fecha NULL = hoy.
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
  v_imp_fin  numeric := coalesce(p_importe_financiador, 0);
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
  IF p_importe_paciente IS NULL OR p_importe_paciente <= 0 OR p_importe_paciente > c_maximo
     OR p_importe_paciente <> round(p_importe_paciente, 2) THEN
    RAISE EXCEPTION 'finanzas.importe_invalido';
  END IF;
  IF v_imp_fin < 0 OR v_imp_fin > c_maximo OR v_imp_fin <> round(v_imp_fin, 2) THEN
    RAISE EXCEPTION 'finanzas.importe_financiador_invalido';
  END IF;

  -- ── Financiador: el de la ficha del paciente ──────────────────────────────
  IF coalesce(p_con_obra_social, false) THEN
    IF v_pac_os_nombre IS NULL THEN
      RAISE EXCEPTION 'finanzas.paciente_sin_obra_social';
    END IF;
    v_os_id := v_pac_os_id;
    v_os_nombre := left(v_pac_os_nombre, 120);
  ELSIF v_imp_fin <> 0 THEN
    RAISE EXCEPTION 'finanzas.importe_financiador_sin_obra_social';
  END IF;

  -- ── Medio de pago y textos ────────────────────────────────────────────────
  IF char_length(v_medio) NOT BETWEEN 1 AND 40 THEN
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

  -- ── Turno: del consultorio, de ese paciente, y sin cobro vigente ──────────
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

  -- ── Escritura: los dos o ninguno ──────────────────────────────────────────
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
    -- Dos cobros del mismo turno al mismo tiempo: gana el primero.
    RAISE EXCEPTION 'finanzas.turno_ya_cobrado';
  END;

  INSERT INTO public.cobros (
    medico_id, cargo_id, paciente_id, fecha, importe, medio_pago, registrado_por
  ) VALUES (
    v_medico, v_cargo, p_paciente_id, v_fecha, p_importe_paciente, v_medio, v_uid
  ) RETURNING id INTO v_cobro;

  RETURN v_cobro;
END;
$function$;

-- ── 4. Anular un cobro ──────────────────────────────────────────────────────
-- Anula el cobro y su cargo (si no le queda otro cobro vigente).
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
  v_cargo   uuid;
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
  SELECT c.cargo_id, c.estado, c.registrado_por, c.created_at
    INTO v_cargo, v_estado, v_quien, v_creado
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

  UPDATE public.cargos g
     SET estado = 'anulado', anulado_at = now(), anulado_por = v_uid, anulado_motivo = v_motivo
   WHERE g.id = v_cargo AND g.estado = 'vigente'
     AND NOT EXISTS (SELECT 1 FROM public.cobros x
                      WHERE x.cargo_id = v_cargo AND x.estado = 'vigente');
END;
$function$;

-- ── 5. ¿El turno ya tiene un cobro? ─────────────────────────────────────────
-- Solo sí/no. SECURITY DEFINER porque quien solo registra no ve los cobros de
-- días anteriores; no devuelve importes ni nada más.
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

-- ── 6. La caja de un día ────────────────────────────────────────────────────
-- SECURITY INVOKER: corre con los permisos de quien la llama (RLS de `cobros`,
-- `cargos`, `pacientes` y `profiles`). Los totales cuentan solo lo vigente.
CREATE FUNCTION public.caja_del_dia(p_fecha date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid       uuid := auth.uid();
  v_medico    uuid;
  v_hoy       date := public.hoy_ar();
  v_fecha     date := coalesce(p_fecha, v_hoy);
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
  -- La RLS ya devolvería vacío; se avisa en vez de mostrar un día en cero.
  IF v_fecha <> v_hoy AND NOT public.check_permiso(v_uid, 'ver_finanzas') THEN
    RAISE EXCEPTION 'finanzas.fecha_solo_hoy' USING ERRCODE = '42501';
  END IF;

  WITH m AS (
    SELECT co.id, co.created_at, co.importe, co.medio_pago, co.estado,
           co.anulado_motivo, co.registrado_por, co.paciente_id,
           ca.concepto, ca.importe_financiador, ca.financiador_nombre,
           ca.turno_id, ca.nro_comprobante, ca.notas,
           pa.nombre_completo AS paciente_nombre,
           pr.full_name AS registrado_por_nombre
      FROM public.cobros co
      JOIN public.cargos ca ON ca.id = co.cargo_id
      LEFT JOIN public.pacientes pa ON pa.id = co.paciente_id
      LEFT JOIN public.profiles pr ON pr.id = co.registrado_por
     WHERE co.medico_id = v_medico AND co.fecha = v_fecha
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
                 'concepto', concepto,
                 'medio_pago', medio_pago,
                 'importe', importe,
                 'importe_financiador', importe_financiador,
                 'financiador_nombre', financiador_nombre,
                 'turno_id', turno_id,
                 'nro_comprobante', nro_comprobante,
                 'notas', notas,
                 'estado', estado,
                 'anulado_motivo', anulado_motivo,
                 'registrado_por', registrado_por,
                 'registrado_por_nombre', registrado_por_nombre
               ) ORDER BY created_at, id),
               '[]'::jsonb)
        FROM m
    )
  ) INTO v_resultado;

  RETURN v_resultado;
END;
$function$;

-- Privilegios de las funciones: fuera PUBLIC (lo que da Postgres por defecto),
-- solo `authenticated`.
REVOKE ALL ON FUNCTION public.hoy_ar() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.anular_cobro(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.turno_tiene_cobro(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.caja_del_dia(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hoy_ar() TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.anular_cobro(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.turno_tiene_cobro(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.caja_del_dia(date) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
