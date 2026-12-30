-- ============================================================================
-- Migration 055 — Finanzas: deudas y cuenta del paciente
-- ============================================================================
--
-- Tercera migración de "Finanzas". Hasta la 053, registrar una atención y
-- cobrarla eran una sola cosa. Desde acá una atención puede quedar pendiente,
-- pagarse en partes y pagarse otro día.
--
-- ── 1. CAMBIO DE MODELO: `cobro_aplicaciones` ───────────────────────────────
--   Antes cada cobro pertenecía a UN cargo (`cobros.cargo_id`). Ahora un cobro
--   es un PAGO, y una tabla intermedia dice a qué cargo se aplica y por cuánto:
--     cargos  ←  cobro_aplicaciones  →  cobros
--   · Lo pagado de un cargo = la suma de sus aplicaciones cuyo cobro está
--     vigente. Su saldo = lo que le toca al paciente menos lo pagado.
--   · Hoy cada cobro tiene una sola aplicación. La tabla intermedia es lo que
--     va a permitir, sin volver a cambiar el modelo: un pago que cubre varias
--     atenciones, el saldo a favor y lo que paguen las obras sociales.
--   · `inicial` marca la aplicación que nació JUNTO con su cargo (el paciente
--     pagó en el momento). De eso depende qué se anula al anular un cobro.
--   · Se hace ahora porque el consultorio real todavía no tiene cobros: los
--     que haya se pasan uno a uno (un cobro, una aplicación, `inicial`).
--   · `cobros.cargo_id` y su clave foránea se eliminan.
--   · Dos claves foráneas compuestas obligan a que la aplicación, su cobro y
--     su cargo sean del mismo consultorio y del mismo paciente.
--
-- ── 2. UN CARGO PUEDE NO TENER IMPORTE PARA EL PACIENTE ─────────────────────
--   Con obra social y sin coseguro, la atención se registra igual: el paciente
--   no debe nada. El CHECK `cargos_importe_positivo` pasa a admitir un cargo
--   en cero si tiene financiador (aunque no se sepa cuánto cubre).
--
-- ── 3. LECTURA: LAS TABLAS, SOLO CON `ver_finanzas` ─────────────────────────
--   La regla de quién ve qué dejó de caber en una política:
--   · con `ver_finanzas` (y el médico): todo;
--   · con solo `registrar_cobros`: la caja de HOY y lo que DEBE cada paciente,
--     de cualquier fecha; no el historial pagado ni los totales.
--   "Lo que debe" depende de sumar pagos, y una política que mira otra tabla
--   que a su vez la mira a ella no se puede escribir. Entonces:
--   · las tres tablas se leen directo SOLO con `ver_finanzas`;
--   · quien solo registra lee por tres funciones que corren como el dueño y
--     chequean ellas mismas: `caja_del_dia`, `cuenta_paciente` y
--     `estado_cobro_turno`.
--   ⚠ `caja_del_dia` pasa a SECURITY DEFINER por eso (un pago de hoy puede ser
--     de una atención de otro día, que la política vieja no dejaba ver). El
--     nombre del paciente lo devuelve solo a quien tiene `ver_pacientes`: antes
--     lo resolvía la RLS de `pacientes`; ahora lo chequea la función.
--
-- ── 4. FUNCIONES ────────────────────────────────────────────────────────────
--   Escriben (SECURITY DEFINER, con todos los chequeos adentro):
--   · `registrar_cargo(...)`   — la atención y, si paga algo ahora, su cobro.
--                                Puede pagar todo, una parte o nada.
--   · `registrar_pago(...)`    — un pago de una atención pendiente.
--   · `anular_cobro(id, motivo)` — anula el pago. Anula además la atención que
--                                nació con él, si no le queda otro pago. Si era
--                                el pago de una deuda vieja, la deuda vuelve.
--   · `anular_cargo(id, motivo)` — anula una atención SIN pagos vigentes.
--   Leen:
--   · `caja_del_dia(fecha)`      — los pagos del día y, nuevo, las atenciones
--                                de ese día que quedaron sin cobrar.
--   · `cuenta_paciente(paciente)` — el saldo y las atenciones con sus pagos.
--                                Sin `ver_finanzas`, solo lo pendiente y lo de hoy.
--   · `estado_cobro_turno(turno)` — sin registrar, pendiente, pagado o cubierto.
--   · `deudas_consultorio()`     — quién debe y cuánto. Solo con `ver_finanzas`.
--                                SECURITY INVOKER: la protegen las políticas.
--   Claves de error nuevas: `finanzas.pago_invalido`, `finanzas.pago_supera_saldo`,
--   `finanzas.cargo_no_encontrado`, `finanzas.cargo_ya_anulado`,
--   `finanzas.cargo_sin_saldo`, `finanzas.cargo_con_pagos`.
--
-- ── 5. COMPATIBILIDAD CON EL CÓDIGO YA DESPLEGADO ───────────────────────────
--   El código de la rama anterior llama a `registrar_cobro` (11 parámetros),
--   `turno_tiene_cobro` y `caja_del_dia`. Para que siga andando entre que se
--   aplica esta migración y se despliega el código nuevo:
--   · `registrar_cobro` queda como un envoltorio de `registrar_cargo` (paga todo);
--   · `turno_tiene_cobro` queda como estaba;
--   · `caja_del_dia` conserva en cada movimiento las claves de antes.
--   ⚠ Las dos primeras se BORRAN en la próxima migración de Finanzas.
--
-- ── ORDEN DE DESPLIEGUE ─────────────────────────────────────────────────────
--   Primero la migración, después el código. El código anterior sigue andando
--   con ella aplicada (punto 5); el nuevo, sin ella, no.
--
--   Todo en UNA transacción.
-- ============================================================================

BEGIN;

-- ── 1. La tabla intermedia ──────────────────────────────────────────────────
ALTER TABLE public.cobros
  ADD CONSTRAINT cobros_id_medico_paciente_key UNIQUE (id, medico_id, paciente_id);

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

-- Los cobros que ya existen: un cobro, una aplicación, nacida con su cargo.
INSERT INTO public.cobro_aplicaciones (medico_id, paciente_id, cobro_id, cargo_id, importe, inicial, created_at)
SELECT medico_id, paciente_id, id, cargo_id, importe, true, created_at
  FROM public.cobros;

ALTER TABLE public.cobros DROP CONSTRAINT cobros_cargo_fkey;
ALTER TABLE public.cobros DROP COLUMN cargo_id;

-- ── 2. Un cargo en cero, si lo cubre un financiador ─────────────────────────
ALTER TABLE public.cargos DROP CONSTRAINT cargos_importe_positivo;
ALTER TABLE public.cargos ADD CONSTRAINT cargos_importe_positivo
  CHECK (importe_paciente + importe_financiador > 0 OR financiador_nombre IS NOT NULL);

-- ── 3. Privilegios y políticas: las tablas, solo con `ver_finanzas` ─────────
ALTER TABLE public.cobro_aplicaciones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cobro_aplicaciones FROM anon, authenticated;
GRANT SELECT ON public.cobro_aplicaciones TO authenticated;

DROP POLICY "cargos_select" ON public.cargos;
DROP POLICY "cobros_select" ON public.cobros;
CREATE POLICY "cargos_select" ON public.cargos
  FOR SELECT TO authenticated
  USING (medico_id = public.get_medico_id() AND public.check_permiso(auth.uid(), 'ver_finanzas'));
CREATE POLICY "cobros_select" ON public.cobros
  FOR SELECT TO authenticated
  USING (medico_id = public.get_medico_id() AND public.check_permiso(auth.uid(), 'ver_finanzas'));
CREATE POLICY "cobro_aplicaciones_select" ON public.cobro_aplicaciones
  FOR SELECT TO authenticated
  USING (medico_id = public.get_medico_id() AND public.check_permiso(auth.uid(), 'ver_finanzas'));

-- ── 4. Lo pagado de un cargo ────────────────────────────────────────────────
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

-- ── 5. Registrar una atención, con o sin pago ───────────────────────────────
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

-- ── 6. Registrar el pago de una atención pendiente ──────────────────────────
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

-- ── 7. Anular un cobro ──────────────────────────────────────────────────────
-- Anula el pago. Y anula la atención que NACIÓ con ese pago, si no le queda
-- ningún otro pago vigente. Si era el pago de una deuda, la deuda vuelve a figurar.
CREATE OR REPLACE FUNCTION public.anular_cobro(p_cobro_id uuid, p_motivo text)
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

-- ── 8. Anular una atención sin pagos ────────────────────────────────────────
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

-- ── 9. Cómo está cobrado un turno ───────────────────────────────────────────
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

-- ── 10. La cuenta de un paciente ────────────────────────────────────────────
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

-- ── 11. Quién debe ──────────────────────────────────────────────────────────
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

-- ── 12. La caja de un día ───────────────────────────────────────────────────
-- Pasa a SECURITY DEFINER (ver el encabezado, punto 3). Sin `ver_finanzas`, solo hoy.
-- Cada movimiento es un PAGO. `atenciones` dice a qué se aplicó; las claves sueltas
-- (concepto, importe_financiador, turno_id…) son las de antes y salen de la primera.
-- `anula_atencion`: anular este pago anularía también una atención.
-- `sin_cobrar`: las atenciones de ese día que todavía deben algo.
CREATE OR REPLACE FUNCTION public.caja_del_dia(p_fecha date)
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

-- ── 13. Compatibilidad con el código ya desplegado ──────────────────────────
-- `registrar_cobro` (11 parámetros) queda como envoltorio: paga todo. Se borra,
-- junto con `turno_tiene_cobro`, en la próxima migración de Finanzas.
DROP FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text);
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

-- ── 14. Privilegios de las funciones: fuera PUBLIC, solo `authenticated` ────
REVOKE ALL ON FUNCTION public.finanzas_pagado(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_cargo(uuid, uuid, text, numeric, numeric, boolean, numeric, text, date, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_pago(uuid, numeric, text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.anular_cargo(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.estado_cobro_turno(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cuenta_paciente(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.deudas_consultorio() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_cargo(uuid, uuid, text, numeric, numeric, boolean, numeric, text, date, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pago(uuid, numeric, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.anular_cargo(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.estado_cobro_turno(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cuenta_paciente(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deudas_consultorio() TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_cobro(uuid, uuid, text, numeric, boolean, numeric, text, date, uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
