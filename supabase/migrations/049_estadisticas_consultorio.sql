-- ============================================================================
-- Migration 049 — Función `estadisticas_consultorio` (sección Estadísticas)
-- ============================================================================
--
-- ── QUÉ RESUELVE ────────────────────────────────────────────────────────────
--   La sección /estadisticas muestra la actividad del consultorio en un período:
--   turnos médicos por estado, reprogramaciones, consultas finalizadas, pacientes
--   atendidos (nuevos / recurrentes, una vez / más de una) y una serie temporal
--   por día, semana o mes.
--
--   Todo eso se calcula ACÁ, en UNA llamada, y vuelve como un único `jsonb` de
--   agregados. La alternativa —traer las filas al servidor de Next y contar en
--   JS— movería historia clínica por la red para tirarla después, y obligaría a
--   repetir en JS el agrupamiento por día AR que acá es un `AT TIME ZONE`.
--
-- ── POR QUÉ ASÍ ─────────────────────────────────────────────────────────────
--   · SECURITY INVOKER, a propósito: la RLS de `turnos`, `consultas` y
--     `turnos_audit_log` SIGUE aplicando. Además, cada consulta filtra
--     `medico_id = v_medico` de forma EXPLÍCITA: el tenant no depende solo de
--     la política.
--   · Solo el médico titular (`get_user_role(auth.uid()) = 'medico'`): cualquier
--     otro rol recibe 42501. `v_medico := auth.uid()` es el tenant porque el
--     médico es dueño de su tenant (su `id` es el tenant key).
--   · ⚠ ZONA HORARIA: la sesión de Postgres es UTC (verificado a nivel de
--     cluster). Todo agrupamiento por día, semana o mes va sobre
--     `columna AT TIME ZONE 'America/Argentina/Buenos_Aires'`, NUNCA sobre el
--     `timestamptz` directo: si no, un turno de las 22:00 AR caería en el día
--     siguiente. Semana = lunes a domingo (`date_trunc('week')`).
--   · Período semiabierto [desde, hasta), mismo criterio que la agenda.
--   · `reprogramados` sale de `turnos_audit_log` y cuenta turnos DISTINTOS por
--     `detalle->'antes'->>'id'` — NO por `turno_id`, que queda NULL cuando el
--     turno se borra (migración 040). Solo cuenta un cambio de DÍA (en zona AR):
--     mover la hora dentro del mismo día no es reprogramar.
--   · PISO DE "TODO EL HISTORIAL" (`v_piso` = 2000-01-01 UTC). Con `p_desde` NULL
--     el inicio es el dato más antiguo del tenant, y en producción hay al menos un
--     turno médico con fecha en el año 0006 (dato corrupto de carga). Sin piso,
--     ese único registro estira el período ~2000 años y la función rechaza por
--     superar los 400 intervalos: el tenant se queda sin "todo el historial".
--     El piso SOLO afecta la búsqueda del inicio en esa rama: las filas anteriores
--     a 2000 no cuentan para elegir `v_desde`, y como `v_desde` queda >= v_piso,
--     el filtro del período ya las deja afuera del cálculo. Un `p_desde` explícito
--     NO se toca (la app no manda personalizados anteriores a 2000: ver
--     `FECHA_MINIMA_PERSONALIZADO` en `lib/estadisticas/periodo.ts`).
--
-- ── IMPACTO ─────────────────────────────────────────────────────────────────
--   Ninguno sobre datos: solo LEE. No crea tablas, índices ni triggers.
--   Expuesta por PostgREST como `rpc/estadisticas_consultorio`, solo para
--   `authenticated` (se revoca de PUBLIC y anon).
--
-- ── CÓMO REVERTIR ───────────────────────────────────────────────────────────
--   DROP FUNCTION public.estadisticas_consultorio(timestamptz, timestamptz, text);
--   NOTIFY pgrst, 'reload schema';
-- ============================================================================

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

NOTIFY pgrst, 'reload schema';
