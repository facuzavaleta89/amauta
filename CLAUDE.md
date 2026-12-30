# CLAUDE.md

Instrucciones maestras para la IA que trabaja en este repo. Conciso a propósito:
el detalle vive en los documentos referenciados al final.

> ⚠ **Next.js 16 no es el que conocés.** Hay breaking changes respecto a versiones
> previas (APIs, convenciones, estructura). Ante la duda, leé la guía en
> `node_modules/next/dist/docs/` antes de escribir código. Ver también `AGENTS.md`.

---

## Descripción

**Amauta** — app web de gestión médica para un consultorio de diabetología
unipersonal. Gestiona pacientes, historia clínica, turnos, pedidos, certificados,
difusión, notas y mensajería interna. Dos roles (médico titular y asistentes) con
permisos granulares. **Estado: v1.0 deployada y funcional** (faltan pulidos finales,
ver `PENDIENTES.md`).

> ⚠⚠ **LA BASE DE PRODUCCIÓN TIENE PACIENTES REALES desde septiembre de 2026** (confirmado
> el 2026-12-08). Tres consecuencias para cualquier trabajo sobre el repo:
> - **No hay un proyecto Supabase de desarrollo separado** (verificado el 2026-12-03: la
>   organización tiene un solo proyecto `amauta`). Toda prueba manual va con una **cuenta y
>   un paciente de prueba**, y una consulta **finalizada no se puede borrar** (regla 1).
> - **Toda migración toca historia clínica real**: verificación previa de solo lectura,
>   siempre.
> - **La migración de región sigue pendiente** y era el bloqueante previo a cargar pacientes
>   reales: ver `PENDIENTES.md` → Bloque B → *Residencia de datos*.
>
> **Qué es real y qué no (aclarado el 2026-12-14):** los datos reales son los de **un solo
> consultorio**, el del único médico que hoy usa la app de verdad. **Los demás consultorios
> (tenants) son cuentas de prueba** de desarrollo, y conviven en la misma base. Dos
> consecuencias: un conteo **global** mezcla datos reales y de prueba (para dimensionar algo
> real hay que filtrar por ese consultorio), y un dato raro en otro tenant es casi seguro una
> prueba, no un problema de un médico.
>
> **Datos de prueba generados (2026-12-16):** en el consultorio de prueba principal de
> desarrollo hay **19 consultas finalizadas inventadas**, en dos pacientes, con valores que
> evolucionan entre junio de 2025 y diciembre de 2026. Se cargaron por SQL para poder probar
> Métricas, a pedido expreso y solo en ese consultorio. Se reconocen por la observación
> `DATO DE PRUEBA generado el 2026-12-16 para probar Métricas.` y se pueden borrar filtrando
> por ella. ⚠ Fue una **excepción puntual**: la regla sigue siendo que la base se consulta en
> solo lectura y que las migraciones las corre una persona en el SQL Editor.
>
> **Hoja de ruta vigente (diciembre de 2026):** 1) estética y funciones chicas —✅ hecho—,
> 2) secciones nuevas —✅ Estadísticas; ✅ Métricas del paciente, con períodos;
> ✅ cerrados los dos huecos de `profiles` (migración 050); ✅ el turnero en el celular;
> ✅ la base obliga la conservación de lo cerrado (migración 051); ✅ fuera los privilegios
> que nadie usaba (migración 054); 🔶 Finanzas en curso
> (migraciones 052, 053 y 055: permisos, servicios, cobros, caja del día, deudas y cuenta
> del paciente; **el consultorio real ya la usa desde el 2026-12-29**; sigue el pago de
> varias atenciones juntas)—, 3) generalización a otras profesiones de la salud. El detalle está en
> `PENDIENTES.md` → *Hoja de ruta*.

---

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js **16.2.1** (App Router) + React **19.2.4** |
| Lenguaje | TypeScript 5 (strict) |
| UI | shadcn/ui (Radix) + Tailwind CSS **v4** + `tw-animate-css` |
| DB / Auth | Supabase (PostgreSQL) + `@supabase/ssr` 0.9 |
| Formularios | React Hook Form 7 + Zod **4** |
| Calendario | FullCalendar 6 |
| Fechas | date-fns 4 + **`date-fns-tz` 3** (formateo en zona AR en el servidor — ver nota 18) |
| Gráficos | Recharts 3 |
| Drag & drop | `@dnd-kit` |
| PDF | `@react-pdf/renderer` 4 + jsPDF 4 |
| Email | Resend 6 (✅ envío de difusión conectado; requiere `RESEND_API_KEY`) |
| Tablas | TanStack Table 8 · **Toasts** Sonner 2 · **QR** `qrcode` |
| Build | Babel React Compiler habilitado (`reactCompiler: true`) |

Node LTS 20+. Tailwind v4 se configura en `src/app/globals.css` con `@theme`
(el `tailwind.config.ts` de la raíz está **vacío** a propósito).

---

## Estructura de carpetas

```
/src
  /app
    /(auth)          → login, registro, callback (Server Actions en actions.ts)
    /(app)           → layout autenticado con sidebar + header
      layout.tsx     → guard: getUser() → carga profile → onboarding si falta medico_id
      /dashboard /pacientes /turnero /pedidos /certificados /difusion
      /recetas /perfil /notas /mensajes /notificaciones /sin-acceso
      /estadisticas  → solo médico, solo lectura (regla 16)
      /finanzas      → UNA sola ruta con tres pestañas por `?seccion=`: Caja (por defecto),
                       Deudas y Servicios (regla 18, nota 58). No tiene subcarpetas.
      /pacientes/[id]/cuenta → la cuenta del paciente: lo que debe y sus pagos (regla 18)
      /pacientes/[id]/metricas → evolución de los parámetros del paciente (regla 17)
    /api             → Route Handlers (CRUD, PDF, cron, difusión)
    /onboarding      → flujo de vinculación de asistentes
    /verificar/[codigo] → verificación pública de documentos por QR (sin login)
    layout.tsx       → layout raíz (html, fuente Inter, Toaster, metadata)
  /components
    /ui              → shadcn/ui (button, card, dialog, form, table, tabs…)
    /layout          → layout-shell, sidebar, header, breadcrumb, notificaciones
    /shared          → reutilizables (qr-verificacion, page-header, grafico-comun, control-segmentado…)
    /pacientes /turnero /pedidos /certificados /difusion /perfil
    /mensajes /notas /notificaciones /dashboard /recetas /estadisticas /finanzas
    /pacientes/metricas → selector, resumen, gráfico y tabla de Métricas
  /constants         → nav-items.ts (navegación por rol+permiso),
                       turno-categorias.ts (fuente única de etiqueta/ícono/color de categoría),
                       turno-estados.ts (fuente única de etiqueta/ícono de ESTADO del turno — regla 15),
                       difusion.ts (DIFUSION_LIMITE_DIARIO, compartida cliente/servidor)
  /contexts          → permisos-context.tsx (+ MensajesContext para badge no leídos)
  /hooks             → use-view-mode.ts (preferencia mosaico/lista; los 4 stubs se eliminaron),
                       use-bloques-estadisticas.ts (bloques ocultos de /estadisticas — nota 49)
  /lib
    /supabase        → client.ts (browser) · server.ts (RSC/actions) · admin.ts (service role, bypass RLS)
    /agenda          → solapamiento.ts (criterio ÚNICO de "franja ocupada" — ver nota 23)
                       estados.ts (módulo NEUTRO: qué estados ocupan la franja — ver nota 23)
    /estadisticas    → periodo.ts (de la URL a los instantes AR del período) ·
                       metricas.ts (cocientes y filas que muestra la pantalla) — regla 16 ·
                       bloques.ts (ids y etiquetas de los bloques de la página)
    /parametros      → ⚠ el CATÁLOGO de parámetros clínicos y lo único que los nombra
                       (regla 17, nota 50): catalogo.ts · calculos.ts · mediciones.ts ·
                       metricas.ts · formato.ts · periodo.ts y preajustes.ts (períodos de
                       Métricas, nota 54)
    /finanzas        → moneda.ts (la moneda como dato, formateo y lectura de importes — nota 55) ·
                       medios-pago.ts (la lista de medios de pago, como dato) · financiador.ts
                       (el único lugar donde está escrito "obra social") · errores.ts (de la
                       clave de error de la base a un texto — nota 56)
    /utils           → format-date.ts (zona AR: formateo y conversión, notas 18 y 41) ·
                       dias-calendario.ts (aritmética de días y rangos, nota 54) · cn.ts ·
                       verificar-permiso.ts
    /pdf /email /whatsapp /validations (schemas Zod) · rate-limit.ts
  /types             → tipos por dominio + index.ts (barrel). Ver sección Tipos.
  proxy.ts           → middleware de Next (⚠ NO crear middleware.ts, ver nota 8)
```

---

## Modelo de datos

Resumen; el esquema completo (columnas, constraints, funciones, triggers, RLS) está en
**`supabase/migrations/000_baseline.sql`**, que es la **autoridad**. `schema.sql` sigue
existiendo como lectura cómoda pero es **derivado**: ante una diferencia manda el baseline,
y ante una duda real manda **la base viva** (ver *Acceso directo a la base*). Tenant key:
`pacientes.creado_por` = UUID del médico; el resto usa `medico_id`. `get_medico_id()`
resuelve el tenant del usuario actual.

| Tabla | Qué es | Tenant |
|---|---|---|
| `profiles` | Extiende `auth.users`: rol, `medico_id`, firma/sello, 14 permisos, `dni` (opcional, único **global** — mig. 044, nota 27) | — |
| `obras_sociales` | Catálogo (lectura pública autenticada). ⚠ **No tiene fila para "sin obra social"**: eso se modela como AUSENCIA (la homónima del seed se eliminó en la mig. **045** — nota 28) | — |
| `pacientes` | Pacientes (DNI único **por tenant** desde la mig. 043 — nota 27). `archivado_at` → archivar en vez de borrar | `creado_por` |
| `historia_clinica` | ⚠ **DORMIDA** (modelo viejo de HC: documento único de antecedentes 1:1). **La app ya no la lee ni la escribe**: se dio de baja el endpoint `POST /api/pacientes/[id]/historia` y el insert de fila vacía del alta de pacientes. **La tabla NO se dropeó** (Ley 26.529) y conserva sus filas históricas | vía `pacientes` |
| `consultas` | Consultas cronológicas de HC (Bloque 1, diabetología). `campos_extra` (JSONB) ad-hoc. `creado_por` = **autor** (mig. 038; ⚠ **NULL** en las anteriores, y **no** es el tenant) | `medico_id` |
| `estudios` | Archivos adjuntos por paciente (subir/ver/descargar/borrar **implementado**). Bucket privado `estudios` (migración 026), ruta `{medico_id}/{paciente_id}/{uuid}.{ext}` | vía `pacientes` |
| `evoluciones` | Series de laboratorio/antropometría (legacy, gráficos) | vía `pacientes` |
| `turnos` | Agenda. `categoria`, `origen`, `consulta_id` (Bloque 4). Índice único **parcial** `turnos_consulta_id_unico` (mig. 038): **un turno por consulta** | `medico_id` |
| `bloqueos_agenda` | Bloqueos de horario. `updated_at` + trigger (mig. 036); RLS con permiso y a `authenticated` (mig. 037) | `medico_id` |
| `turnos_audit_log` | Log de cambios de turnos (trigger `turno_audit_trigger`, **AFTER INSERT/UPDATE/DELETE**). Desde la mig. **040 audita también los BORRADOS**: `medico_id` desnormalizado (es el tenant real — la RLS ya **no** hace JOIN al turno), `turno_id` **nullable** con FK `ON DELETE SET NULL` (antes `CASCADE` borraba el historial entero). La fila `'eliminado'` nace con `turno_id NULL` y el id del turno queda en `detalle` | `medico_id` |
| `pedidos` | Pedidos de estudios + PDF + QR (`codigo_verificacion`, `estado`). PDF **congelado al emitir** en bucket `documentos` (`pdf_path`), + `emisor_snapshot` (JSONB, mig. 028) | vía `pacientes` |
| `certificados` | Certificados + PDF + QR + `valido_hasta`. PDF **congelado al emitir** en bucket `documentos` (`pdf_path`), + `emisor_snapshot` (JSONB, mig. 028) | vía `pacientes` |
| `recetas` | Estructura lista; emisión **bloqueada** (ANMAT pendiente) | vía `pacientes` |
| `difusion_posts` / `difusion_envios` | Comunicación y su historial de envíos. `difusion_envios` es el **log de envíos**: una fila por destinatario, la escribe `POST /api/difusion/enviar` | `medico_id` |
| `solicitudes_asistente` | Workflow de vinculación (onboarding). Unicidad **parcial** (`WHERE estado='pendiente'`, mig. 034): el historial ya no bloquea una solicitud nueva | — |
| `notas` | Notas personales por usuario | `user_id` |
| `servicios` | Lo que cobra cada profesional, con su precio (mig. **052**). Primera tabla de Finanzas. Nombre único por consultorio sin distinguir mayúsculas ni espacios. Se **desactiva** en vez de borrarse cuando ya se usó (regla 18) | `medico_id` |
| `cargos` / `cobros` / `cobro_aplicaciones` | El dinero (mig. **053** y **055**). `cargos`: lo que se **debe** por una atención, repartido entre el paciente y un tercero que paga ("financiador": obra social, prepaga, mutual). `cobros`: lo que **entró**, con fecha y medio de pago. `cobro_aplicaciones`: qué parte de un cobro paga qué cargo; es lo que permite pagar en partes y otro día. ⚠ **Lo que se debe no se guarda: se calcula** (el importe del cargo menos sus aplicaciones de cobros vigentes). ⚠ **Nadie escribe directo**: `authenticated` solo tiene lectura, y se escriben únicamente con las funciones `registrar_cargo`, `registrar_pago`, `anular_cobro` y `anular_cargo`. No se editan ni se borran: se **anulan**. Lectura directa: **solo con `ver_finanzas`**; quien solo registra cobros lee a través de funciones (regla 18, notas 56 y 58) | `medico_id` |
| `mensajes_internos` / `mensajes_lecturas` | Mensajería interna (individual/grupal). `ultima_actividad_at` (mig. **047**) es la columna por la que ORDENA y PAGINA la bandeja; la mantiene el trigger `mensajes_actividad_trigger` (ver nota 30). Sus 4 políticas exigen `acceso_mensajeria` + tenant desde la mig. **046** (ver nota 29). En la publicación `supabase_realtime` (mig. 023) y con `REPLICA IDENTITY FULL` (mig. 032), pero ⚠ la entrega en vivo **NO funciona y quedó DIFERIDA** — causa acotada a infraestructura de Supabase (ver `PENDIENTES.md` → Bloque A y `schema.sql` → REALTIME). ⚠ `mensajes_lecturas` **quedó FUERA de la 046 a propósito** (nota 29) y **no tiene política de UPDATE**: los upserts van con `ignoreDuplicates` | `medico_id` / `user_id` |
| `notificaciones` | Avisos del sistema para el médico (turno agendado, recordatorio enviado). Estructura verificada y reconstruida en `schema.sql`; ⚠ **sigue sin migración fuente** | `medico_id` |

Funciones SQL clave: `get_medico_id()`, `get_user_role()`, `get_user_medico_id()`,
`check_permiso(user_id, permiso)`, `verificar_documento(codigo)`, `set_updated_at()`,
`handle_new_user()`, `log_turno_cambio()`, y **`estadisticas_consultorio(p_desde, p_hasta,
p_granularidad)`** (migración 049): la **única** función que la app llama como RPC con el
cliente de **sesión** — ver regla de negocio 16 y nota técnica 46.

---

## Auth y roles

- Sesión gestionada por `@supabase/ssr` vía `src/proxy.ts`. `publicRoutes` en proxy:
  `/login`, `/registro`, `/callback`, `/verificar`. Todo lo demás requiere auth.
- `(app)/layout.tsx` (Server Component): `getUser()` → si no hay usuario, `/login`;
  carga `profile`; si es asistente sin `medico_id` → `/onboarding`.
- **Médico:** `role='medico'`, `medico_id=NULL` (dueño del tenant, su `id` es el tenant key).
- **Asistente:** `role='asistente'`, `medico_id`=UUID del médico vinculado.
- Acceso al usuario: **Server** → `createClient()` de `@/lib/supabase/server` +
  `getUser()`. **Client** → recibe `profile` por props. RLS usa `auth.uid()`.

**Permisos granulares (14 booleanos en `profiles`, default FALSE):**
`ver_pacientes`, `editar_pacientes` · `ver_historia_clinica`, `crear_consultas`,
`finalizar_consultas` · `ver_turnos`, `gestionar_turnos` · `ver_pedidos`,
`crear_pedidos` · `ver_certificados`, `crear_certificados` · `acceso_mensajeria` ·
`registrar_cobros`, `ver_finanzas` (los dos últimos, desde la migración 052 — regla 18).

> ⚠ **Para sumar un permiso hay que tocar NUEVE lugares, y `tsc` solo avisa de algunos**
> (relevado al agregar los de Finanzas, 2026-12-28):
> la columna en `profiles` y la rama en `check_permiso()` (migración); en `types/roles.ts`,
> el tipo, los valores por defecto, las etiquetas y los grupos del panel; el `select` y el
> mapeo de `(app)/layout.tsx`; el `select` de `resolverAcceso`; el `select`, el mapeo y la
> **lista blanca** de `(app)/perfil/actions.ts`; y el mapeo de `(app)/perfil/page.tsx`.
> Lo que `tsc` **no** ve son los `select` escritos como texto y la lista blanca: si falta
> uno, el permiso se guarda pero no tiene efecto. El panel de `/perfil` y el contexto de
> permisos recorren los grupos, así que toman los nuevos solos.

> ⚠ **`registrar_cobros` no alcanza solo: necesita también `ver_pacientes`** (migración 053).
> No se le cobra a alguien que no se puede ver. Lo exigen las funciones de Finanzas en la
> base, y la etiqueta del permiso en `/perfil` lo avisa. Es el primer permiso que depende
> de otro.

> ⚠ La columna se llama **`editar_pacientes`** (no `gestionar_pacientes`).
> El RLS valida con `check_permiso()`, que retorna TRUE para `role='medico'`
> (los médicos siempre tienen acceso total). Fuente: migración `015_permisos_granulares.sql`.

> ⚠ **Agenda — `gestionar_turnos` incluye BORRAR (desde la migración `033`, 2026-08-06).**
> El asistente con ese permiso puede **crear, editar y eliminar** turnos y bloqueos. Antes el
> **borrado** era **solo-médico en la base** (`turnos_delete` / `bloqueos_delete`) aunque los
> endpoints ya dejaban pasar al asistente: esa discrepancia le devolvía un falso éxito. La 033
> alineó las dos políticas al criterio de la agenda (tenant + `gestionar_turnos`) y creó
> `bloqueos_update`, que **nunca había existido**. Es el único dominio donde el borrado no está
> reservado al médico (contrastar con pacientes → regla 9, estudios → regla 10, documentos →
> regla 5).

> ⚠ **Agenda — LEER exige permiso en las DOS tablas, con el MISMO criterio
> (`bloqueos_agenda` desde la migración `037`; `turnos` desde la `039`).** Ambas piden
> **`ver_turnos` OR `gestionar_turnos`**. **El `OR` es deliberado:** los permisos son
> **independientes**, así que un asistente con `gestionar_turnos` y **sin** `ver_turnos` es
> configurable desde `/perfil`, y con un `USING` que pidiera solo `ver_turnos` se le romperían los
> endpoints de edición y borrado, que hacen fetch previo sobre esas mismas tablas.
> **Lo que cerró la `039`** (el hueco que quedaba en `turnos`): ese asistente **escribía turnos que
> no podía leer**, lo que además de 404 falsos producía **falsos negativos de solapamiento** — el
> helper de solapamiento consulta con el **cliente de sesión**, recibía `[]` y daba la franja por
> libre, dejando crear un turno encima de otro (ver **nota técnica 23**).
> ✅ **Y desde la migración `042` tampoco las diferencia el ROL.** Durante dos migraciones sí: las 4
> de `bloqueos_agenda` estaban en `TO authenticated` (037) y las de `turnos` seguían en `{public}`,
> porque la 039 usó `ALTER POLICY`, que **preserva el rol**. Nunca fue explotable (las políticas
> cuelgan de `get_medico_id()`, que para `anon` no resuelve), y la **042 lo cerró barriendo el
> proyecto entero**: las **49** políticas de `public` que no declaraban `TO` —en **18 tablas**, no
> solo la agenda— pasaron a `TO authenticated`, otra vez con `ALTER POLICY` para tocar **solo el rol**
> y no reescribir una sola expresión. Hoy las **65** políticas del esquema `public` están en
> `{authenticated}` y **ninguna** en `{public}`. Las dos tablas de la agenda son idénticas en criterio
> de lectura y en rol.

> ⚠ **Mensajería — `acceso_mensajeria` se EXIGE EN LA BASE desde la migración `046`.** Hasta ahí
> **ninguna** de las 4 políticas de `mensajes_internos` lo miraba: el permiso nació en la `015`, dos
> migraciones ANTES que la mensajería (`017`), y cuando llegó ese "uso futuro" nadie lo cableó a la
> RLS — un asistente con el permiso en FALSE que le pegara a PostgREST directo leía, escribía y
> borraba igual. Era el **tercer y último** caso del mismo hueco en el esquema (`consultas` → `025`,
> `estudios` → `026`); con la 046 no queda ninguna tabla en esa situación.
> La 046 aplicó además el **tenant donde faltaba**: `mensajes_ver` lo pedía **solo** en la rama
> grupal, así que un mensaje **individual sobrevivía a un cambio de médico**. Desde acá el tenant
> manda también sobre los individuales, y un usuario que cambia de médico **pierde** acceso a los
> mensajes del anterior. ⚠ **La asimetría entre LEER y BORRAR es DELIBERADA** —el titular puede
> borrar un individual entre dos asistentes pero no leerlo—: ver **nota técnica 29**.

---

## Convenciones de código

- **Archivos de componentes:** kebab-case. **Componentes/Tipos:** PascalCase.
  **Server Actions / helpers:** camelCase.
- **Patrón de datos:** Server Components hacen el fetch y pasan props a Client
  Components. Mutaciones vía **Server Actions** (`'use server'`) o Route Handlers;
  convención de retorno `{ error: string | null }`. Validar **también** en el
  servidor (nunca confiar solo en el cliente); schemas Zod en `lib/validations/`.
- **Sin stores globales de cliente** (no Zustand/Redux): estado con `useState`
  local y Context puntual (`permisos-context`, `MensajesContext`).
- **Cliente Supabase:** `server.ts` en RSC/Actions · `client.ts` en browser ·
  `admin.ts` (service role, **bypass RLS**) solo server y solo cuando es imprescindible.
- **Tipar el RESULTADO de una query de supabase-js: `overrideTypes` / `.single<T>()`, nunca `any`.**
  El proyecto **no tiene tipos generados de `Database`** (ni `server.ts` ni `admin.ts` pasan el
  genérico), así que **el `data` de toda query llega como `any`** y `tsc` no valida ninguna forma de
  fila: cada tipo que se aplica acá es una **aserción de la forma real**, no algo que el compilador
  pueda verificar contra la base. Formas vigentes:
  - **Varias filas:** `.overrideTypes<MiTipo[], { merge: false }>()` al final de la cadena.
    ⚠ **`.returns<T>()` está DEPRECADA** en la versión instalada de `postgrest-js` — su propio JSDoc
    remite a `overrideTypes`. No estrenar código sobre ella.
  - **Una fila:** `.single<MiTipo>()` (el genérico de `single`, sin cast).
  - **Parámetros que reciben el cliente:** `Awaited<ReturnType<typeof createClient>>`, **no** el
    `SupabaseClient` de `@supabase/supabase-js` — el factory lo construye con `@supabase/ssr`, y
    anotarlo con el tipo de otro paquete lo ata a una dependencia que no es la que lo produce.
  - ⚠ **Verificar que el tipado se APLICÓ**, no solo que compila: sobre un cliente sin genérico es
    fácil que quede en `any` en silencio y `tsc` pase igual. La sonda barata es leer a propósito un
    campo que la query **no** proyecta y confirmar que el compilador lo rechaza.
- **Fechas para el usuario en el servidor:** en Server Components y Route Handlers, formatear
  **siempre** con `formatFechaAR` (`src/lib/utils/format-date.ts`), **nunca** con `format()` de
  date-fns ni `toLocaleString()` a secas — esos renderizan en la zona del **runtime**, que en
  Vercel es UTC. Ver **nota técnica 18**. (En Client Components no aplica: el navegador ya está
  en la zona del usuario.)
- **`catch`: nunca anotar `any`.** Si el cuerpo **no usa** la variable, va **optional catch binding**
  —`} catch {`, sin paréntesis— que además evita el `no-unused-vars`; ya es el patrón del repo
  (`hooks/use-view-mode.ts`, `(app)/notificaciones/actions.ts`, los Route Handlers de la tanda L1) y
  compila con el `target: ES2017` actual. Si **sí** la usa, `catch (error)` a secas: queda tipada
  `unknown`, y **`console.error(...)` la acepta sin narrowing** — no agregar `instanceof Error` de
  adorno. El narrowing se justifica solo cuando se **lee una propiedad** (`.message`, `.code`), y ahí
  ⚠ **cuidado con supabase-js: `instanceof Error` puede fallar en silencio.** El patrón
  `const { error } = await supabase…; if (error) throw error` —usado en Server Actions como
  `(app)/perfil/actions.ts`— relanza **el objeto plano de `JSON.parse`**, no una instancia de `Error`:
  supabase-js solo construye `PostgrestError` (que sí extiende `Error`) cuando se llama
  **`.throwOnError()`**, y estos llamados no lo hacen. Como el **tipo declarado** sí es `Error`,
  **`tsc` compila un `instanceof Error` sin una queja y el fallo aparece recién en producción**, con
  todos los errores de base cayendo al mensaje genérico. En ese caso el narrowing va **por forma**
  (duck-typing sobre `.message`), no por prototipo: ver `mensajeDeError` en `perfil/actions.ts`.
  Si el error lo construye la app (`throw new Error(...)` tras un `fetch`, como en el turnero),
  `instanceof Error` **sí** es correcto.
- **Handlers de FullCalendar: tipar con los tipos de la librería, nunca `any`.** `EventApi`,
  `DateSelectArg`, `EventClickArg`, `EventDropArg`, `EventSourceFuncArg`, `EventInput` salen de
  **`@fullcalendar/core`**; ⚠ **`EventResizeDoneArg` NO está en `core`** — vive en
  **`@fullcalendar/interaction`** (perder tiempo buscándolo en `core` es el error fácil). Dos
  trampas más: **no** tipar la función de `events` como `EventSourceFunc` —es un **union type**
  (callback o promesa) y resolverlo a través de `useCallback` es frágil: tipá los **parámetros
  individualmente**—; y tener presente que **`event.extendedProps` es `Record<string, any>` por
  diseño**, así que tipar el handler **no** tipa el payload de la app que viaja ahí adentro (eso
  necesita un tipo de dominio propio).
- **Hook que se suscribe a un store del navegador (`matchMedia`, `localStorage`, `online/offline`…):
  `useSyncExternalStore`, no `useState` + `useEffect`.** Sembrar el valor inicial con un `setState`
  síncrono dentro del efecto dispara `react-hooks/set-state-in-effect` y provoca un render en cascada.
  El patrón canónico de React 19 es `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`,
  con **`getServerSnapshot` devolviendo el valor neutro** (`false`, en el caso de "¿es móvil?"): React
  lo usa en SSR **y también en el render de hidratación**, así que **no hay mismatch** y la secuencia
  de valores es la misma que tenía el `useState + useEffect`. Dos detalles: `subscribe` va memoizada
  (`useCallback`) o React re-suscribe en cada render, y `getSnapshot` debe devolver un **primitivo**
  (o un valor estable) para que la comparación por `Object.is` no cicle. Ejemplo vivo: `useIsMobile`
  en `components/turnero/calendar-view.tsx`. ⚠ **No sirve derivar en render** en estos casos: `window`
  no existe en SSR. Y si el hook alimenta una llamada imperativa a una librería, ver la **nota
  técnica 21**.
- **`useForm` con un schema que tiene `.transform()` o `z.coerce`: van los TRES genéricos.**
  Cuando `z.input` ≠ `z.output`, el tipo del resolver no calza con
  `useForm<TFieldValues>` y aparece la tentación del `as any`. La forma correcta es
  **`useForm<z.input, unknown, z.output>({ resolver: zodResolver(schema) })`** — el tercer genérico
  es el tipo **de salida**. Ejemplo vivo: `consultas/consulta-detail.tsx` con
  `consultaSchema` (`useForm<ConsultaFormInput, unknown, ConsultaFormData>`).
  ⚠ **`z.coerce.number()` hace que el INPUT sea `unknown`** (acepta cualquier cosa, y en una unión
  `unknown` absorbe al otro miembro), así que `field.value` de esos campos es `unknown` y **leerlo
  exige conversión explícita** (`field.value == null ? '' : String(field.value)` — el `== null`
  primero, o `String(null)` da `"null"`). Ese `unknown` **viene del schema, no del componente**: no
  se arregla en el formulario.
  ⚠ Y ojo: el tercer genérico **solo tipa `handleSubmit`**. Si el submit es manual
  (`trigger()` + `getValues()`, como en ese componente), `getValues()` devuelve el **input crudo**,
  **no** el output transformado — la normalización queda del lado del servidor, donde se hace el
  `safeParse`.
- **⚠⚠ Para LIMPIAR un campo de un formulario va `null`, NUNCA `undefined`: `JSON.stringify`
  DESCARTA las claves `undefined`.** Un `form.setValue(campo, undefined)` **no llega nunca al
  endpoint** —la clave no viaja en el body—, así que el servidor no recibe ninguna orden y **el
  valor viejo sobrevive en la base**. Es una diferencia **semántica** real, no de estilo: `undefined`
  dice *"no mandes este campo"* (lo correcto en un PATCH parcial) y `null` dice *"poneló en NULL"*
  (lo correcto para **desvincular**). Los schemas tienen que declarar esos campos `.nullable()` para
  aceptarlo.
  **No es teórico:** fue la causa de **tres síntomas distintos** al editar turnos —el evento del
  calendario seguía mostrando el paciente tras pasar la categoría a `personal`, volver a
  `turno_medico` dejaba el campo vacío pero la fila con su id viejo, y `paciente_nombre_libre`
  quedaba guardado como `''`—. Mismo motivo por el que `patient-form.tsx` manda
  `obra_social_id: null` explícito al soltar la obra social.
  ⚠ Corolario del lado del servidor: `''` **tampoco es `NULL`**. Un `<input>` en blanco manda cadena
  vacía, que **pasa** las validaciones de `.optional()` y **no la atrapan** los fallbacks `??` río
  abajo. Donde importe, normalizar en la escritura con `(valor ?? '').trim() || null`.
- **Imports:** alias `@/` → `src/`. Agrupar externas → componentes → lib → types.
  Preferí importar tipos desde `@/types` (barrel `index.ts`).
- Al tocar tipos, mantené la organización por dominio existente (no consolidar en
  un archivo). Valores fijos como uniones de literales, no `string`.
- **Se arregla ahora o muere ahora.** Un hallazgo colateral **inofensivo** —un comentario que miente,
  un import huérfano, un nombre que dice lo contrario de lo que hace— se **resuelve en el momento** o
  se **descarta**: no se anota en `PENDIENTES.md` "para después". **Anotar queda reservado para lo
  importante que no entra en la tanda actual** (lo que cambia comportamiento, necesita una decisión
  de producto, o pide su propia verificación). El motivo es concreto: los ítems chicos anotados
  envejecen mal y terminan **mintiendo** —el comentario del PATCH de bloqueos figuró como pendiente
  meses después de estar arreglado—, y un `PENDIENTES.md` con ruido esconde lo que sí importa.

---

## Reglas de negocio críticas

1. **HC inmutable:** una `consulta` en estado `finalizada` no se edita desde la UI.
   Solo el médico finaliza (el asistente con permiso puede crear en `borrador`).
   La **consulta** es la unidad de actuación clínica. ⚠ La tabla `historia_clinica` es el
   **modelo viejo** y quedó **dormida**: ya no se crea una fila por paciente, y las que
   quedan (históricas) **no** cuentan como actuación. Un `borrador`, en cambio, **sí se
   puede descartar** — ver regla 13.
2. **Médico = acceso total.** Los asistentes solo acceden a lo habilitado explícitamente.
3. **Tenant aislado:** ninguna data se comparte entre médicos distintos.
4. **Matrículas:** MP (provincial), MN (nacional), ME (especialidad). Varias posibles,
   en `profiles.matriculas` (JSONB `[{tipo, numero}]`). `matricula` (TEXT) está deprecado.
5. **Documentos:** pedidos y certificados llevan logo, matrícula(s) y título del médico
   en el PDF. `estado ∈ {emitido, revocado}`; anular es irreversible y solo del médico.
   **No se borran nunca — solo se anulan** (el borrado físico se quitó de app: endpoints
   y UI). Certificados: si `valido_hasta < hoy` → "expirado" (solo display, no cambia
   `estado`). Cada uno tiene `codigo_verificacion` para la página pública `/verificar/[codigo]`.
   **El PDF se congela al emitir:** se genera **una vez** y se persiste en el bucket privado
   `documentos` (`pdf_path`); las descargas sirven ese objeto **inmutable** (no se regenera
   con los datos actuales del médico). El **estado vive en la base**, no en el PDF: anular
   solo cambia `estado='revocado'` (nunca toca el PDF congelado), y quien escanea el QR ve el
   estado actual en `/verificar/[codigo]`. Al descargar un documento revocado, la UI **avisa**
   con un diálogo (el PDF servido es el original, sin marca de anulación). Los datos del médico
   del documento salen del **`emisor_snapshot`** (ver regla 11), no de `profiles` en vivo.
   ⚠ **`certificados.tipo` es hoy un campo MUERTO en la práctica, y conviene saberlo antes de
   tocarlo** (verificado 2026-08-25): **ningún formulario lo carga**, el schema lo declara
   **opcional y de redacción libre**, y **todos los certificados existentes lo tienen en NULL**.
   Consecuencia: la **etiqueta de tipo nunca se imprime** — la plantilla PDF la resuelve con su
   mapa privado `TIPO_LABELS`, que con un `tipo` nulo devuelve cadena vacía. Por eso el mapa
   exportado `CERTIFICADO_TIPO_LABELS` se pudo eliminar sin que cambiara nada de lo que ve el
   paciente. **Si alguna vez se habilita la carga del tipo desde la UI, hay que decidir primero
   qué texto lee el paciente**: el mapa vivo de la plantilla y el que existía en el schema **no
   decían lo mismo** (`reposo` → "Reposo Médico" vs "Reposo"; `otro` → "Certificado Médico" vs
   "Otro"). Eso lo define el médico, no una limpieza de código.
6. **Firma:** solo el médico tiene `firma_url`; los asistentes no pueden firmar.
7. **Recetas:** solo el médico las ve; la creación está bloqueada (ANMAT pendiente).
8. **Asistente sin vínculo** → redirigido a onboarding, no puede usar la app.
9. **Pacientes se archivan, no se borran** (Ley 26.529 — conservación de la HC). Archivar
   (`archivado_at`) los saca de listados y bloquea escritura (editar, emitir documentos,
   **crear consultas** y **agendarle turnos**), pero la HC queda de **solo lectura**.
   **Desde la migración 051 la base misma impide borrar un paciente con consultas, estudios
   o evoluciones** (antes se iban en cascada y solo lo frenaba el endpoint). Ver nota 53.
   ⚠ **Los turnos entraron en ese conjunto el 2026-09-04** y con el mismo criterio que pedidos,
   certificados y consultas: ni al **crear** (`POST /api/turnero` → 409) ni al **reasignar** un
   turno existente a un paciente archivado (`PATCH /api/turnero/[id]` → 409). Hasta entonces el
   turnero era el **único** endpoint de la familia que no lo chequeaba.
   ⚠⚠ **Lo que NO bloquea: administrar los turnos que el paciente YA tenía.** Mover la hora o
   cambiar el estado de un turno de un paciente archivado **sigue permitido** — la regla prohíbe
   turnos **nuevos**, no congela la agenda pasada. De ahí la asimetría del PATCH descrita en la
   **nota técnica 42**. El borrado físico real es la
   **excepción**: solo pacientes sin **ninguna** actuación (consultas, estudios, evoluciones,
   turnos, pedidos, certificados, recetas — la fila dormida de `historia_clinica`, si la
   hay, no cuenta). Archivar / desarchivar /
   eliminar es **exclusivo del médico** (validado en el endpoint, no solo por RLS).
   Criterio exacto: `DELETE /api/pacientes/[id]` (conteo con admin client).
10. **Estudios (archivos adjuntos):** subir/ver/descargar requieren `ver_historia_clinica`
    (médico siempre; asistente solo con el permiso). **Borrar es exclusivo del médico**
    (chequeo de rol en el endpoint + RLS). Bucket privado `estudios` (migración 026); la
    descarga se sirve por **proxy** del endpoint (`GET /api/estudios/[id]`, `?disposition=
    inline|attachment`), sin exponer la URL de Storage al navegador. La subida va por **Route
    Handler + FormData** (no Server Action: tope de ~1 MB). Los estudios **cuentan como
    actuación** (regla 9: un paciente con estudios no se puede borrar físicamente). En
    paciente **archivado** se ven y descargan, pero **no** se suben ni borran (regla 9).
11. **`emisor_snapshot` (foto del emisor):** al emitir un pedido o certificado se guarda en
    `emisor_snapshot` (JSONB) una **foto de los datos del médico firmante** en ese momento —
    `{ full_name, titulo, matriculas, firma_url, logo_url }`, el mismo shape que consume la
    prop `medico` de las plantillas PDF. El **preview HTML** de `/pedidos/[id]` y
    `/certificados/[id]` y la **regeneración del PDF** leen de ahí, **no** de `profiles` en
    vivo, para que preview y PDF **coincidan siempre** y el documento sea reconstruible fiel
    aunque se pierda el objeto de Storage (resuelve el problema de la *"firma viva"*). El
    snapshot es **obligatorio al emitir**: si no se puede cargar el médico, el documento **no
    se emite** (500) — a diferencia del congelado del PDF, que es best-effort (un Storage caído
    no impide emitir; el documento queda con `pdf_path` NULL y se regenera al vuelo desde el
    snapshot). Un documento **sin snapshot es un bug**: el preview muestra un aviso ámbar (no
    cae a `profiles`) y la regeneración del PDF **falla explícita**. **No hay backfill:** el GET
    nunca escribe `pdf_path` ni `emisor_snapshot`. `recetas` **no** tiene la columna (emisión
    bloqueada por ANMAT); habrá que sumarla cuando se habilite.
12. **Envío de difusión por email:** lo puede disparar **cualquier miembro del tenant** (no hay
    permiso granular de difusión — ver nota 14). Un post solo se envía **una vez**: si ya está en
    `enviado`, el POST responde 409. **Tope de 100 emails por día y por tenant** (free tier de
    Resend): el endpoint cuenta los `difusion_envios` del día en curso y, si el envío lo superara,
    **rechaza con 429 sin enviar un solo email** — es todo-o-nada, no envía hasta el tope y corta.
    El envío es **parcialmente tolerante a fallos**: un error de un destinatario no corta el loop,
    queda registrado en su fila de `difusion_envios` (`enviado_ok=false`, `error_msg`) y se
    devuelve en `errores[]`; con **al menos un** envío exitoso el post pasa a `enviado`.
    ⚠ **Sin opt-out (Ley 25.326):** hoy no existe mecanismo de baja ni registro de consentimiento
    del paciente; el pie de la plantilla tiene el `TODO` marcado. Es un **bloqueante de go-live**
    para el envío a pacientes reales (ver `PENDIENTES.md`).
13. **Descartar un borrador de consulta:** una `consulta` en `borrador` se **elimina físicamente y
    sin rastro** — no hay archivado ni log, contraste **deliberado** con pacientes (regla 9, que se
    archivan por la Ley 26.529). Se pudo hacer así porque `consultas` **no tiene trigger de
    auditoría**: "sin rastro" se cumple solo. **Quién puede: el médico** (cualquier borrador de su
    tenant) **o el asistente que la creó** (`consultas.creado_por`, migración 038 — la tabla era la
    única de su familia sin columna de autor; `medico_id` es el **tenant**, no el autor).
    ⚠ Los borradores **anteriores a la 038** tienen `creado_por NULL` → **solo el médico** los
    descarta (con NULL, `creado_por = auth.uid()` da NULL y no pasa: sale de la lógica ternaria de
    SQL, no hay caso especial). La regla vive en **tres capas**: la política `consultas_delete`
    (tenant + `estado='borrador'` + médico OR autor), el **chequeo explícito de autoría** en
    `DELETE /api/consultas/[id]` (403) y la **visibilidad del botón** en la UI. El endpoint además
    rechaza con **409** si el paciente está archivado (regla 9) y trae **guarda de "0 filas"** (403,
    la lección de la 033). Una consulta **finalizada no se borra nunca** (regla 1) y **desde la 038
    eso lo garantiza la base**, no solo el código.
14. **Alta rápida de paciente desde el modal del turno:** cuando el buscador del turnero no
    encuentra a nadie, se puede dar de alta al paciente **sin salir del modal**, con **5 campos**.
    El alta y el turno son **dos acciones separadas**: se crea el paciente, la vista vuelve al
    formulario del turno con ese paciente **ya seleccionado**, y el turno se agenda en un segundo
    paso. **Nunca se crean juntos.** La mecánica del intercambio de vista está en la **nota
    técnica 40**; el schema derivado, en la **39**.
    - **Los 5 campos son `nombre_completo`, `dni`, `fecha_nacimiento`, `sexo` y `telefono`**, y el
      número no es arbitrario: son **los 4 `NOT NULL` de `pacientes`** (verificados contra la base)
      **más el teléfono**. No hay un subconjunto más chico posible sin tocar el esquema. El resto de
      la ficha —obra social, email, domicilio, número de afiliado— se completa después desde
      `/pacientes`.
    - ⚠ **El teléfono es obligatorio SOLO en el alta rápida, y SOLO en el CLIENTE.** `POST
      /api/pacientes` valida con `pacienteSchema`, donde el campo es **opcional**, y el alta normal
      desde `/pacientes` **sigue aceptando pacientes sin teléfono**. Es una **desviación deliberada
      de la convención** de validar también en el servidor: no es un invariante de la entidad ni
      una regla de seguridad, es **calidad de dato propia de este flujo** — a un paciente que se
      carga en el momento de agendarle un turno se le está pidiendo justamente un contacto.
      Endurecerlo en el endpoint cambiaría la regla del alta normal, que **no** es lo que se quiso.
      ⚠ El campo se declara **sin `.optional()` ni `.or(z.literal(''))`**: sin eso la cadena vacía
      —lo que manda un `<input>` en blanco— pasaría la validación y el campo sería obligatorio solo
      en el asterisco del label.
    - ⚠ **`sexo` arranca SIN preselección**, a diferencia de `patient-form.tsx`, que siembra
      `'femenino'` por default. Es un **dato clínico**: no debe quedar guardado por inferencia
      porque el usuario no tocó el selector. El schema lo exige, así que el submit no pasa hasta que
      se elija. **No "unificar" esto copiando el default del alta normal.**
    - **El choque de DNI (400) NO es un callejón sin salida: tiene TRES ramas.** El POST rechaza con
      *"Ya existe un paciente registrado con este DNI"*, y el cliente hace un `GET /api/pacientes?q=<dni>`
      para averiguar cuál es el caso:
      1. **Devuelve filas → el paciente existe y está ACTIVO.** Se ofrece **seleccionarlo** (es el
         que la búsqueda por nombre no encontró) y **no se crea nada**.
      2. **Devuelve vacío → el paciente existe pero está ARCHIVADO.** El `GET` filtra
         `archivado_at IS NULL` y el `UNIQUE (creado_por, dni)` **no es parcial**, así que un
         archivado **sigue ocupando su DNI** sin aparecer en el buscador. Sin explicar esto el
         usuario queda trabado: la app le dice que el paciente existe y a la vez no se lo muestra.
         Se le indica dónde desarchivarlo — ⚠ **sin ofrecer la acción, que es exclusiva del médico
         (regla 9)**.
      3. ⚠ **El `GET` falla (403, red) → no se puede saber cuál de las dos es.** Se informa el
         choque **a secas**, sin inventar una explicación, y con una salida concreta ("buscalo por
         nombre"). **Mostrar la rama equivocada sería peor que no explicar nada.**
    - ⚠ **El `ilike` del buscador es por CONTENCIÓN (`%dni%`), no exacto**, así que el paso 1 puede
      devolver **más de una fila** (buscar `1234567` trae también al DNI `12345678`). **Se
      renderizan todas y elige el usuario**: acá no se adivina cuál es.
    - **Permisos:** el botón exige **`editar_pacientes`** (no existe `crear_pacientes`), y sin él va
      **deshabilitado, no oculto** — mismo criterio que `BotonCrearConPermiso`, que **no se reusa**
      porque su API está atada a un `href` + `<Link>` y acá no se navega. Es **solo UX**: la
      autorización real la hacen el endpoint (403) y la RLS `pacientes_insert`. ⚠ El buscador, en
      cambio, exige **`ver_pacientes`** — son **dos permisos independientes**, y de ahí sale el
      hueco anotado en `PENDIENTES.md` (un asistente sin `ver_pacientes` nunca llega al botón).
15. **Estados del turno: se ven, se marcan con un clic, y un turno se CANCELA, no se borra**
    (diciembre de 2026). El estado solo tiene sentido para la categoría `turno_medico`: es el
    único caso donde se dibuja en el calendario y donde el modal ofrece acciones.
    - **"Cancelar turno" es la acción habitual cuando un paciente cancela.** Deja el turno en
      `cancelado` (queda en la agenda, apagado, y en `turnos_audit_log`) y **libera la franja**.
      **"Eliminar" queda para turnos cargados por error**: en `turno_medico` es un botón
      secundario y su diálogo explica la diferencia. **Por qué:** hasta diciembre de 2026 la
      costumbre era borrar —al 2026-12-03 el registro de auditoría tenía **25 turnos
      eliminados**, y en la tabla había **1 solo turno cancelado y cero ausentes o presentes**—,
      así que las estadísticas de cancelados y ausentes **no tenían datos**. Existen
      recién desde el día en que empezaron a marcarse; lo anterior no es recuperable.
    - **`confirmado` significa que alguien confirmó con el paciente.** Por eso el turno que el
      sistema agenda al finalizar una consulta nace en **`pendiente`** (antes nacía
      `confirmado`). Sin backfill: los turnos previos no se tocaron. Ver nota técnica 22.
    - **Estados que LIBERAN la franja: `cancelado`, `ausente` y `reprogramado`.** La fuente
      única es `OCUPA_LA_FRANJA` (`src/lib/agenda/estados.ts`), y de ahí salen el control de
      solapamiento, el `apagado` visual del calendario y las acciones del modal. Un turno en
      uno de esos estados **se edita y se mueve libremente**; **reactivarlo exige que la franja
      siga libre** (409 con mensaje propio). Ver nota técnica 23.
    - **Acciones rápidas del modal** (PATCH con solo `{ estado }`; dependen del estado
      **guardado**, no del selector):
      | Estado guardado | Acciones |
      |---|---|
      | Ocupa la franja | Confirmar · Llegó · No vino · Cancelar turno |
      | No la ocupa | Reactivar turno (vuelve a `pendiente`) · Agendar otro turno en este horario |
      - **"Llegó" y "No vino" solo aparecen si el día del turno, en zona AR, es hoy o
        anterior.** En un turno futuro solo tienen sentido Confirmar y Cancelar.
      - **"Confirmar" no se ofrece** sobre un turno ya `confirmado` ni sobre uno `presente`
        (bajarlo de presente a confirmado no tiene sentido).
      - **Se desactivan con cambios sin guardar** en el formulario, con un aviso: la acción
        manda solo el estado y descartaría lo editado. Ver nota técnica 44.
      - **Exigen `gestionar_turnos`**; sin el permiso la fila se ve deshabilitada. Es solo UX:
        la autorización real la hacen el endpoint y la RLS `turnos_update`.
      - El selector "Estado" del formulario **se conserva**, para los casos que las acciones
        no cubren.
    - **"Agendar otro turno en este horario" existe porque un turno apagado sigue ocupando su
      lugar en la PANTALLA**: el clic sobre ese horario abre ese turno en vez de crear uno. El
      botón pasa el modal a "nuevo turno" con las mismas fechas, sin cerrarlo (nota técnica 40).
    - **Los cancelados quedan A LA VISTA**, apagados y tachados; no se ocultan. Si en ese
      horario se agenda otro turno, los dos se reparten el ancho de la columna.
    - **`reprogramado` no tiene acción rápida.** Mover un turno ya queda registrado solo en
      `turnos_audit_log` (acción `'reprogramado'`); marcarlo a mano no aporta. Sigue en el
      selector.
    - **`pendiente` y `pendiente_confirmar` se ven igual** en el calendario: sin marca. En la
      base siguen siendo dos valores distintos.
    - **El turno de control dura 30 minutos** (`DURACION_TURNO_CONTROL_MS`, antes 10). A futuro
      será un ajuste por profesional: no escribir el valor a mano en ningún otro lado.
    - Cómo se dibuja cada estado: `DESIGN.md` → *Estados del turno en el calendario*.
16. **Estadísticas: qué cuenta cada número** (diciembre de 2026). La sección `/estadisticas` es
    **solo para el médico** y de **solo lectura**. Todos los conteos salen de **una** función de
    la base, `estadisticas_consultorio` (migración 049); la pantalla solo arma los cocientes
    (`lib/estadisticas/metricas.ts`). ⚠ Estas definiciones son **decisiones de producto**:
    cambiar una cambia lo que el médico lee.
    - **Período:** semiabierto `[desde, hasta)`, con los límites en **medianoche de Argentina**.
      "Este mes" y "Este año" son el mes o el año calendario **completo** (incluyen los días
      que faltan); "Últimos 3 meses" son hoy y los 89 días anteriores; "Todo el historial"
      arranca en el dato más antiguo del consultorio. El período vive en la **URL**.
    - **Turnos** = solo categoría `turno_medico`, por `fecha_inicio`, **en cualquier estado**.
      Un cancelado también fue un turno agendado; el desglose está en "Qué pasó con los
      turnos", cuyas filas **suman el total**.
    - **Atendido = consulta `finalizada`**, por `fecha_hora`. **No** es el estado `presente` del
      turno: ese estado se usa recién desde el 2026-12-11 y nadie garantiza que se marque.
      ⚠ El dashboard cuenta "Consultas este mes" con **otro criterio** (por `created_at` y en
      cualquier estado): los dos números pueden no coincidir. Anotado en `PENDIENTES.md`.
    - **Reatención** = de los pacientes atendidos en el período, el porcentaje que tiene **2 o
      más** consultas finalizadas en toda su historia, hasta el final del período. Con "Todo el
      historial" es "cuántos volvieron".
    - **Paciente nuevo** = su primera consulta finalizada cae dentro del período. **Recurrente**
      = el resto de los atendidos.
    - **Ausentismo** = ausentes ÷ turnos **ya pasados** que no se cancelaron (estados
      `pendiente`, `confirmado`, `pendiente_confirmar`, `presente` y `ausente`).
      **Por qué ese denominador y no "presentes + ausentes":** lo esperable es que se marque al
      que no vino y que al que vino se le abra una consulta sin tocar el turno; con el otro
      denominador eso daría 100 %. ⚠ La contracara: si nadie marca ausentes, da 0 %. Por eso la
      tarjeta muestra los conteos ("0 ausentes de 24 turnos ya pasados") y no solo el porcentaje.
    - **Reprogramado** = turno movido a **otro día** (día en zona AR), contado **una vez por
      turno**, leído de `turnos_audit_log`. Mover la hora dentro del mismo día **no cuenta**: al
      2026-12-14, 33 de los 64 movimientos de turnos médicos registrados eran eso. Se atribuye
      al período en el que el turno **estaba** agendado, y va **fuera** de la suma del desglose.
      ⚠ No es el **estado** `reprogramado`, que casi no se usa y aparece como fila propia solo
      si hay alguno.
    - **"Sin registrar" y "Próximos":** turnos en `pendiente`, `confirmado` o
      `pendiente_confirmar`, según ya hayan pasado o no.
    - **Cancelados y ausentes existen desde el 2026-12-11** (regla 15). Un período que empieza
      antes muestra un aviso que lo dice.
    - **Comparación con el período anterior:** se muestra el **valor** anterior, sin flechas ni
      variación porcentual. Con los números de un consultorio unipersonal, un "+100 %" es pasar
      de 1 a 2.
    - **Los asistentes no entran.** No existe un permiso para delegarlo; crearlo exige columna
      en `profiles`, una rama más en `check_permiso()` y tipos. La función de la base lo
      vuelve a exigir: no alcanza con ocultar el ítem del menú.
    - **Personalizar** (desde el 2026-12-15): el médico elige cuáles de los cuatro bloques ve
      (Resumen, Turnos y consultas, Qué pasó con los turnos, Pacientes). La preferencia se
      guarda **por navegador, no por cuenta**: lo que oculta en la computadora del consultorio
      se sigue viendo en el celular. Guardarlo por cuenta exige tocar la base; no se hizo.
    - **Imprimir** (desde el 2026-12-15): sale **lo que se está viendo**. Los bloques ocultos
      no se imprimen. Tampoco el menú, la barra superior ni el selector; sí el título, el
      período, el nombre del médico y la fecha. Ver nota técnica 48.
    - **Todavía no está:** las métricas por paciente. Ver `PENDIENTES.md` → *Hoja de ruta*.
    - Cómo se ve: `DESIGN.md` → *Estadísticas*.
17. **Métricas del paciente: qué muestra y qué no** (2026-12-16). En la ficha de cada paciente,
    botón "Métricas": la evolución en el tiempo de sus valores clínicos.
    - **Sale de las consultas `finalizada`** del paciente, por `fecha_hora`. Un borrador no
      cuenta: es provisorio (regla 1).
    - **Quién la ve:** el médico y los asistentes con `ver_historia_clinica`. Son los mismos
      datos que ya se leen en la historia clínica; **no hay permiso nuevo**.
    - **Qué se puede elegir:** solo las métricas para las que **ese** paciente tiene al menos
      un valor. La lista sale del **catálogo de parámetros** (nota técnica 50), agrupada por
      módulo; la página no conoce ningún parámetro.
    - **Hoy hay ocho métricas:** Peso, IMC, Presión arterial (sistólica y diastólica),
      Frecuencia cardíaca, Glucemia (ayunas y postprandial), HbA1c, Triglicéridos y Colesterol
      (LDL y HDL). **Talla y temperatura están en el catálogo pero no se grafican:** una no
      cambia en adultos y la otra es un dato del momento.
    - **IMC:** se calcula con el peso y la talla de la **misma** consulta, a un decimal. Es la
      regla que ya usan la vista de la consulta, su formulario y el PDF. Por eso el IMC falta
      en las consultas sin talla, aunque el paciente tenga una talla cargada en otra.
    - **Con un solo registro no hay gráfico:** se muestra el dato y un aviso.
    - ⚠⚠ **Sin rangos de referencia, sin metas y sin colores de "mejor" o "peor".** Que un
      valor suba o baje no es bueno ni malo en general, y los valores deseables dependen del
      paciente y del criterio del profesional. La app muestra los datos y el cambio desde el
      primero; no los evalúa. Es una decisión de producto, no una omisión: si algún día hay
      metas, las carga el profesional.
    - **La tabla no enlaza a cada consulta:** la historia clínica no tiene una dirección por
      consulta. Anotado en `PENDIENTES.md`.
    - **Imprimir** (desde el 2026-12-16): sale **la métrica que está elegida** —su resumen, su
      gráfico y su tabla—, con el nombre del paciente, el del **titular del consultorio** y la
      fecha. ⚠ El profesional que figura es el titular, no quien imprime: puede imprimir un
      asistente. Un informe con todas las métricas juntas es otra función; no existe.
    - **Período** (desde el 2026-12-21): Último mes, Últimos 3 meses, Últimos 6 meses, Último
      año, **Todo el historial** (el que viene por defecto) y Personalizado, con Desde y Hasta.
      - Los cuatro primeros van **desde el mismo día de hace N meses de calendario** hasta
        hoy, los dos inclusive. Con hoy 21/12/2026, "Últimos 3 meses" arranca el 21/09/2026.
        Si ese día no existe en el mes de destino, vale el último día de ese mes.
        ⚠ **No es lo mismo que "Últimos 3 meses" de Estadísticas**, que son 90 días (regla 16):
        allá el período se compara con el anterior de igual largo.
      - El período filtra el **resumen, el gráfico y la tabla**. El "cambio desde" se mide
        contra el primer registro **del período**.
      - **La lista de métricas no cambia con el período:** son siempre las que el paciente
        tiene en todo su historial; lo que cambia es la cantidad que se muestra al lado.
      - **Si la métrica elegida no tiene registros en el período, no se salta a otra:** se
        avisa cuántos hay en total y se ofrece ver todo el historial.
      - **Cambiar de período conserva la métrica, y al revés.**
      - "Todo el historial" no filtra nada, tampoco hacia adelante.
      - ⚠ **Los cuatro primeros son una lista de datos, no reglas fijas** (nota técnica 54):
        cuando cada profesión tenga los suyos, se cambia la lista.
    - **Fuera por ahora:** la medicación y los "campos extra" (son texto libre).
    - ⚠ **Va a nacer casi vacía.** Al 2026-12-16 ningún paciente del consultorio real tiene
      dos consultas con valores cargados. Sirve en la medida en que se carguen.
    - Cómo se ve: `DESIGN.md` → *Métricas del paciente*.
18. **Finanzas: qué es, qué no es y cómo se construye** (diciembre de 2026). Sección nueva,
    en ramas. **Hoy existen** los permisos y los servicios (migración 052), **cobrar y la
    caja del día** (migración 053), y **las deudas y la cuenta del paciente** (migración
    055).
    - **Qué es:** la gestión del dinero del consultorio —qué se cobra, quién debe, cuánto
      entró y cuánto se gastó—. **Qué no es:** contabilidad formal, registro fiscal ni
      factura electrónica. Por eso se llama "Finanzas" y no "Contabilidad".
    - **De dónde sale el diseño:** de relevar cómo lo resuelven otras plataformas (Cliniko,
      Jane, Splose y Zanda afuera; AgendaPro y YoFacturo en Argentina), el 2026-12-21.
    - ⚠⚠ **La idea central: separar lo que se DEBE de lo que se COBRÓ.** Una atención
      genera una deuda, que puede repartirse entre el paciente y un tercero (obra social,
      prepaga, ART, empresa); los pagos llegan después, a veces meses después y a veces
      en partes. Si solo se anotaran cobros, lo pendiente no existiría en ningún lado.
    - **Vocabulario:** para el usuario, una **atención** es lo que se le hizo al paciente
      y lo que le corresponde pagar; un **cobro** o **pago** es plata que entró. En el
      código y en la base la atención se llama **cargo**.
    - **Dos permisos para asistentes:** `registrar_cobros` y `ver_finanzas` (totales y
      reportes). El médico tiene siempre los dos.
      - Quien **solo registra** ve **lo de hoy y lo que se debe, de cualquier fecha**
        (tiene que poder cobrarlo). No puede mirar la caja de otros días, ni el historial
        ya pagado, ni cargar un cobro con otra fecha. **Lo obliga la base**, no la pantalla.
      - Con `ver_finanzas` se ven todos los días, el historial completo de cada cuenta y
        la pestaña Deudas.
      - ⚠ Registrar cobros **necesita además `ver_pacientes`**.
    - **Una sola ruta, `/finanzas`, con tres pestañas:** Caja, Deudas y Servicios. La
      pestaña va en la dirección (`?seccion=`); sin ella, la caja.
    - **Servicios y aranceles** (pestaña Servicios): lo que cobra cada profesional, con
      su precio. Los define cada uno; no hay lista fija ni supuestos de especialidad.
      - **Solo el médico** los crea, edita, desactiva y elimina. El asistente con
        cualquiera de los dos permisos ve la lista, sin acciones.
      - **Un servicio usado no se borra: se desactiva.** Uno inactivo se conserva, pero no
        se ofrece al registrar un cobro.
      - El precio de la lista es el **vigente**. Cada cobro guarda su propio importe y su
        propio concepto: cambiar la lista no altera lo ya registrado.
      - No puede haber dos con el mismo nombre en un consultorio, sin distinguir mayúsculas
        ni espacios. El precio puede ser cero.
    - **Cobrar** (desde un turno, desde la ficha del paciente o desde la caja):
      - se registra **la atención** —lo que le corresponde pagar al paciente— y, en el
        mismo paso, **lo que paga ahora: todo, una parte o nada**. Lo que no paga queda
        como deuda de esa atención. Cada pago tiene **un solo medio de pago**;
      - el concepto es un **servicio activo** de la lista (y entonces se copia su nombre) o
        un **texto libre**. El importe se puede cambiar: el precio de la lista es una
        sugerencia;
      - **particular o con obra social.** Con obra social se anota lo que le corresponde al
        paciente y, si se sabe, lo que cubre la obra social. ⚠ **Lo que cubre la obra
        social no entra a la caja**: queda anotado en la atención, para la etapa de obras
        sociales. La obra social **es la de la ficha del paciente** en ese momento, copiada
        por nombre;
      - **una atención que la obra social cubre entera se puede registrar** (desde la 055):
        al paciente le corresponde cero, no hay cobro ni deuda, y queda anotada. **Sin obra
        social, cero no se acepta**;
      - **un turno admite una sola atención vigente.** Es la barrera contra el doble cobro.
        Un segundo concepto del mismo turno se cobra desde la ficha, sin asociarlo al turno;
      - **la fecha es hoy.** Solo el médico, o quien tenga `ver_finanzas`, puede cargar un
        cobro con una fecha anterior. Nunca futura;
      - a un paciente **archivado** no se le registran atenciones nuevas, **pero sí se le
        cobra lo que ya debía**;
      - el medio de pago **hay que elegirlo** (no viene uno marcado), y con obra social el
        importe **no se autocompleta** con el precio del servicio. Las dos cosas son a
        propósito: el coseguro casi nunca es el arancel, y la caja por medio de pago solo
        sirve si el medio es el real.
    - **Pagar una deuda** (desde la cuenta del paciente, desde "Sin cobrar" de la caja o
      desde el turno):
      - un pago se aplica a **una** atención: todo lo que debe o una parte, **nunca más**;
      - entra a la caja **del día en que se paga**, no del día de la atención;
      - su fecha no puede ser futura ni anterior a la de la atención.
    - **Nada se edita ni se borra: se anula**, con motivo (como los documentos). Queda a
      la vista, tachado, y deja de sumar.
      - **Anular un pago:** si la atención **nació con ese pago** y no tiene otro vigente,
        se anula también la atención (se cargó mal todo). Si era el pago de una deuda, se
        anula solo el pago y **la atención vuelve a figurar como deuda**.
      - **Anular una atención:** solo si no tiene pagos vigentes. Con pagos, primero se
        anulan los pagos.
      - El **médico** anula cualquiera. El **asistente**, solo lo que registró **él** y solo
        **el mismo día** en que lo registró.
      - Anulada la atención de un turno, el turno se puede volver a cobrar.
    - **La caja del día** (pestaña Caja, la que abre el menú): lo que entró ese día.
      Total, total por medio de pago y la lista de movimientos, con los anulados a la
      vista. Los totales cuentan solo lo vigente. Aparte, **"Sin cobrar"**: las atenciones
      de ese día que no se pagaron del todo, con su total. ⚠ Lo que se debe **no** está
      sumado en el total del día: la caja es lo que entró.
    - **La cuenta del paciente** (`/pacientes/[id]/cuenta`, botón "Cuenta" en la ficha): lo
      que debe, cada atención con su estado —debe, pagada, sin cobro al paciente, anulada—
      y los pagos de cada una. Desde ahí se cobra una deuda y se anula.
      - La ve el médico, y el asistente con `ver_pacientes` y además `registrar_cobros` o
        `ver_finanzas`.
    - **Deudas** (pestaña Deudas; solo el médico o `ver_finanzas`): quién debe y cuánto,
      de cualquier fecha, de la deuda más grande a la más chica.
    - **Un paciente o un servicio con cobros no se puede borrar** (se archiva o se
      desactiva). Los anulados también cuentan: siguen siendo un registro. Borrar un turno
      cobrado no borra el cobro: queda sin turno.
    - ⚠ **El dinero se escribe solo a través de funciones de la base**, que hacen la
      operación entera o nada y validan todo ellas mismas. Ver **notas técnicas 56 y 58**.
    - **Decisiones tomadas para lo que viene** (todavía sin construir):
      - los medios de pago y las categorías de gasto son listas, no reglas fijas;
      - cada atención guarda qué profesional la hizo, aunque hoy sea siempre el titular.
    - **Etapas:** 1) cobros y caja del día (✅ hecha) · 2) cuenta del paciente (🔶 hecha la
      primera rama: deudas, pagos en partes y cuenta; faltan pagar varias atenciones
      juntas, el recibo y el estado de cuenta) · 3) gastos y reportes · 4) obras sociales.
      Detalle y lo que queda afuera: `PENDIENTES.md` → *Finanzas*.
    - Cómo se ve: `DESIGN.md` → *Finanzas*. Dinero en el código: **notas técnicas 55, 56 y
      58**.

---

## Estado de desarrollo

Bloques 1–6 completados: HC/consultas, perfil del médico, permisos granulares,
ajustes del turnero (24/7, categorías, integración con HC), mejoras en documentos
(QR de verificación, estados, badges), y obras sociales + notas + mensajería interna.

Tanda de pulidos posterior (P1–P5):
1. **Turnero:** fix de zona horaria en fecha/hora por defecto desde la vista mes (helper
   de fechas compartido en `src/lib/utils/`).
2. **HC:** PDF de consulta y de HC completa ahora se generan **en el servidor**
   (`api/consultas/[id]/pdf`, `api/pacientes/[id]/historia/pdf`); `medicacion_actual`
   reordenada (entre motivo y anamnesis); campos dinámicos `campos_extra` (migración 022).
3. **UI:** selector mosaico/lista compartido (`shared/view-toggle`, hook `use-view-mode`,
   preferencia en localStorage) en difusión y notas; `post-list.tsx` implementado.
4. **Notificaciones:** campanita del header `NotificacionesBell` unifica solicitudes +
   mensajes no leídos, con **canal de Realtime montado** para `mensajes_internos` (migración 023).
   ⏸ **La entrega en vivo NO funciona y el trabajo está DIFERIDO:** el badge de mensajes sube recién
   tras F5 (hallazgo 2026-07-31, **preexistente**). Diagnosticado a fondo en la 1B-parte-2: la causa
   quedó acotada a **infraestructura del servicio Realtime de Supabase**, fuera de nuestro código
   (ver `PENDIENTES.md` → Bloque A).
5. **Pacientes/documentos:** archivar en vez de borrar (`archivado_at`, migración 024);
   documentos solo se anulan (ver reglas de negocio 5 y 9).

Tanda de **Storage** (migración 026, ver regla de negocio 10):
- **Estudios complementarios por paciente** — subida (Route Handler + FormData, rollback del
  objeto si falla el insert), listado, **previsualización** (modal: imágenes con `<img>`, PDFs
  con `<iframe>`), descarga (proxy del endpoint, patrón blob) y borrado (solo médico).
- Bucket **privado** `estudios` (10 MB, MIME pdf/jpeg/png/webp) con 4 políticas RLS sobre
  `storage.objects` aisladas por tenant; endurecidas también las 4 de la tabla `estudios`
  (ahora exigen `ver_historia_clinica`). Nuevos: `lib/supabase/storage.ts`,
  `lib/validations/estudio.schema.ts`, `api/estudios/route.ts` + `api/estudios/[id]/route.ts`,
  `components/pacientes/estudios-{upload,list}.tsx`, `pacientes/[id]/estudios/page.tsx`.

Tanda de **Persistencia de PDFs** (migraciones 027–028, ver reglas de negocio 5 y 11):
- **PDF congelado al emitir** en el bucket privado `documentos` (5 MB, solo `application/pdf`,
  migración 027), ruta `{medico_id}/{tipo}/{documento_id}.pdf` (determinística → upsert). 3
  políticas RLS sobre `storage.objects` por tenant (select/insert/update); **sin DELETE** a
  propósito (los documentos no se borran, regla 5). Descarga: si `pdf_path` existe se sirve el
  objeto por proxy; si no, se regenera al vuelo (best-effort al emitir, con timeout de 8 s).
- **`emisor_snapshot`** (JSONB, migración 028) en `pedidos`/`certificados`: foto del médico al
  emitir; preview y PDF leen de ahí (regla 11). Los 19 documentos de prueba previos se borraron
  (script suelto `LIMPIEZA-documentos-prueba.sql`, fuera de `supabase/migrations/`), así que hoy
  todos los documentos tienen snapshot.
- Se **cerró el hueco de la regla 9** en los POST de pedidos/certificados: ahora rechazan (409)
  emitir a un paciente archivado (antes solo lo bloqueaba la UI).
- Nuevos/cambios: `lib/pdf/documentos.ts` (generación + persistencia reutilizable), extensión de
  `lib/supabase/storage.ts` (`DOCUMENTOS_BUCKET`, `buildDocumentoPath`, `DocumentoTipo`),
  `emisor_snapshot`/`EmisorSnapshot` en `types/pedido.ts`, POST/GET de pedidos y certificados,
  páginas de detalle (leen snapshot), `pedido-pdf`/`certificado-pdf` (diálogo de descarga de
  revocados + banner de "sin emisor"), y `.env.example` (`NEXT_PUBLIC_SITE_URL`).

Tanda de **Reproducibilidad y limpieza del esquema** (migraciones 029–030, ver notas
técnicas 6, 12, 13 y 14):
- **029:** corrigió un **drift de seguridad** en RLS (la base se había vuelto más permisiva
  que las migraciones fuente) y limpió duplicados (función `update_updated_at_column`,
  `get_user_role()` sin args, política duplicada de notificaciones, DEFAULT roto de
  `profiles.role`).
- **030:** versionó los objetos huérfanos (`consultas`, `notificaciones`, columnas de
  `turnos` y `profiles`). El estado final ya es reproducible; la secuencia desde cero **no**.
- **Repo:** se corrigieron 6 desajustes TS↔esquema (`Certificado.tipo` nullable,
  `TurnoAuditLog.accion` sin `| string`, `role: UserRole` en los joins de mensajes, nueva
  interface `MensajeLectura`, comentario de `proximo_control`) y se eliminaron **16 archivos**
  de código muerto (11 componentes stub + 4 hooks stub + el barrel redundante
  `types/supabase.ts`). Se **mantuvo** `lib/pdf/receta-template.tsx` como marcador del
  template de recetas (bloqueado por ANMAT).

Tanda de **Nombre de archivo unificado de documentos** (sin migración):
- Nuevo helper **neutro** `src/lib/pdf/filename.ts` (`buildDocumentoFilename(tipo, paciente,
  fecha)`), importable desde cliente y servidor. Arma `<tipo>_<paciente>_<fecha>.pdf`, **omite**
  los segmentos vacíos/null y pasa todo por `sanitizePdfFilename`. Elimina el bug del
  `certificado_null_…` (el `tipo` de certificado ya no se interpola) y la divergencia previa
  entre el `a.download` del botón y el `Content-Disposition` del endpoint. Consumidores:
  `api/{pedidos,certificados}/[id]/pdf/route.ts` y `components/{pedidos/pedido-pdf,
  certificados/certificado-pdf}.tsx`.

Tanda de **Difusión por email (Resend)** (sin migración; ver reglas de negocio 12 y nota 16):
- **Cliente de email:** `lib/email/resend.ts` — instancia de Resend (solo servidor), `EMAIL_FROM`
  (de `RESEND_FROM`, fallback al sandbox `onboarding@resend.dev`) y `sendEmail()`, que **nunca
  lanza**: devuelve `{ ok, error? }` para poder registrar el resultado destinatario por
  destinatario sin cortar el loop.
- **Plantilla:** `lib/email/difusion-template.ts` — `renderDifusionEmailHtml()` genera un HTML
  con estilos inline (sin `@react-email`). Todo el texto del médico pasa por el nuevo helper
  **`escapeHtml`** de `lib/utils.ts`, y recién después se convierten los saltos de línea en
  `<br>` (en ese orden, para que un `<br>` tecleado quede como texto).
- **`POST /api/difusion/enviar`** (runtime `nodejs`, rate limit 10/min por usuario): valida el
  body con `difusionEnvioSchema` (`post_id` + 1..500 `destinatario_ids`), carga el post del
  tenant, **rechaza reenviar** un post ya `enviado` (409) y exige `asunto_email` (400). **No
  confía en los ids del cliente:** recarga los pacientes filtrando por tenant, `archivado_at IS
  NULL`, email no nulo y formato de email válido. Verifica el **límite diario de 100** contando
  las filas de `difusion_envios` del día; si se superaría, **aborta sin enviar nada** (429).
  Envía **secuencialmente** con una pausa de 600 ms, inserta una fila en `difusion_envios` por
  destinatario (`enviado_ok` / `error_msg` / `enviado_at` / `enviado_por`) y responde
  `{ intentados, exitosos, fallidos, errores[] }`. Si **al menos uno** salió bien, el post pasa a
  `estado='enviado'`.
- **`GET /api/difusion/destinatarios`** (rate limit 60/min): pacientes del tenant activos y con
  email de formato válido — **mismo filtro que `/enviar`**, para que la UI no ofrezca gente que
  el backend después descartaría. Devuelve nombre, email, sexo y obra social resuelta.
- **UI:** `components/difusion/enviar-modal.tsx` — modal con búsqueda por nombre y filtros por
  obra social y sexo; la **selección es global** (los filtros solo cambian lo que se ve, no lo
  seleccionado), arranca con todos tildados y avisa en el footer si se pasa de 100. Tras un envío
  parcial no se cierra: muestra la lista de fallidos con el motivo. Checkbox propio en
  `components/ui/checkbox.tsx` (`<input type="checkbox">` nativo estilizado, sin sumar Radix).
- **Detalle del comunicado:** `(app)/difusion/[id]/page.tsx` lee `difusion_envios` cuando el post
  está `enviado` y pasa un `envioResumen` a `difusion-preview.tsx`, que muestra "Envío completo /
  parcial" (total · recibidos · fallidos) y la lista de a quién **no** le llegó, con el motivo.
- **Autorización: tenant-only.** Ambos endpoints resuelven el tenant con el mismo patrón que el
  resto de `/api/difusion` y **no chequean rol**: cualquier miembro del tenant puede enviar,
  coherente con la nota técnica 14 (difusión es permisiva a propósito).

Tanda de **Lazy-init del cliente Resend** (sin migración; ver nota técnica 16):
- La instanciación del cliente pasó del **nivel superior del módulo** al **primer envío**
  (`getResendClient()` memoizado en `lib/email/resend.ts`). Antes, la falta de `RESEND_API_KEY`
  lanzaba **al importar** y **tiraba abajo el build** (`next build` importa el módulo al
  recolectar los datos de `/api/difusion/enviar`); un deploy real se cayó por eso. Ahora la key
  faltante se reporta como `{ ok: false, error }` de `sendEmail`, o sea **por destinatario**,
  igual que cualquier otro error de envío. Detalle completo en la **nota técnica 16**.
- **Constante única del límite diario:** `DIFUSION_LIMITE_DIARIO` en `constants/difusion.ts`
  (módulo neutro), importada por el endpoint de envío y por el modal. Antes el `100` estaba
  duplicado en dos constantes independientes que podían divergir en silencio.

Tanda de **Endurecimiento de la CSP** (Fases 1a y 1b, sin migración; ver nota técnica 17):
- **Fase 1a — CSP de enforcement (`next.config.ts`, 2026-07-28).** Se cerraron las directivas
  que faltaban: `object-src 'none'` (no hay `<object>`/`<embed>` en la app; sin declararla
  heredaba `'self'` de `default-src`) y **`base-uri 'self'` + `form-action 'self'`, que NO
  heredan de `default-src`**: sin declararlas quedaban **sin restricción** — era un agujero
  real (inyección de `<base>` y posteo de formularios a terceros). Se sumó
  `upgrade-insecure-requests` **solo en producción**: en dev se entra por **IP de LAN sobre
  HTTP** (`allowedDevOrigins`) y forzar https rompería ese acceso.
- **Fase 1a — permisos muertos removidos:** `fonts.googleapis.com` de `style-src`,
  `fonts.gstatic.com` de `font-src` (Inter la **auto-hostea `next/font`** en build time desde
  `/_next/static/media/*.woff2`: el navegador nunca pega al CDN de Google) y
  `https://*.supabase.co` de `img-src` (los archivos de Storage se sirven por **proxy
  same-origin**, p. ej. `/api/estudios/[id]`; el navegador nunca pide imágenes a Supabase).
- **Fix posterior (2026-07-29) — `font-src 'self' data:`. ⚠ El `data:` NO SE PUEDE QUITAR:**
  FullCalendar inyecta su CSS por JS con la fuente de íconos **`fcicons` embebida como
  `data:application/x-font-ttf`**. Sin `data:` el turnero pierde los íconos — fue una violación
  real vista en producción, no una precaución teórica.
- **Fase 1b — CSP de ENSAYO en report-only (`src/proxy.ts`, 2026-07-29).** El middleware emite
  una **segunda** cabecera, `Content-Security-Policy-Report-Only`, con un **nonce por request**
  (`buildReportOnlyCsp` + `nextWithNonce`). **Convive** con la CSP de enforcement de
  `next.config.ts`, que sigue siendo el **piso** efectivo: la report-only **no bloquea nada**,
  solo reporta. A propósito **sin `report-uri`/`report-to`** — las violaciones se leen en la
  consola del navegador, no hay endpoint de reportes.
- Lo **único** que la report-only ensaya es `script-src 'self' 'nonce-…' 'strict-dynamic'`
  **sin `'unsafe-inline'`** (ni `'unsafe-eval'`); **el resto de las directivas copia** la de
  enforcement, directiva por directiva. `'strict-dynamic'` hace que los navegadores que lo
  soportan **ignoren `'self'`** y confíen solo en lo que cuelga de un script nonceado (así los
  chunks del runtime de Next quedan permitidos sin listarlos); `'self'` queda como fallback
  para los que no lo soportan.
- El nonce viaja en los **request headers** (`x-nonce` + la propia cabecera report-only) porque
  Next lee de ahí para inyectar `nonce="…"` en los `<script>` que genera; los headers se
  **rearman en cada `NextResponse.next()`** para no perder la mutación de cookies del refresh
  de sesión de Supabase.
- **Estado: el enforcement todavía NO se puede activar.** En producción (Vercel) el nonce **no
  llega a inyectarse** en los `<script>`, así que todas las rutas reportan violaciones de
  `script-src`. Síntoma medido, causa abierta y alternativas en `PENDIENTES.md` → Bloque B →
  "Endurecer la CSP".

Tanda **1A — bugs chicos y limpieza suelta** (2026-07-30, sin migración; ver nota técnica 18):
- **Fix de zona horaria en fechas server-side.** Nuevo helper compartido
  **`src/lib/utils/format-date.ts`** → `formatFechaAR(fecha, patron)` (`formatInTimeZone` de
  **`date-fns-tz`** + const `TZ_AR = 'America/Argentina/Buenos_Aires'`), aplicado a los **4**
  sitios que formateaban en la zona del runtime: `dashboard/next-appointments.tsx`,
  `api/turnero/route.ts` (texto de la notificación), `(app)/dashboard/page.tsx` (subtítulo del
  día) y `dashboard/recent-patients.tsx`. Los formateos **client-side no se tocaron**.
- **`src/app/page.tsx`** dejó de ser la plantilla de `create-next-app`: ahora es un
  `redirect('/dashboard')`. Se borraron los 5 SVG huérfanos de `public/` (quedó vacía).
- Se borró la **migración de 0 bytes** `20260326204733_fix_rls_recursion.sql` (no-op; su
  intención ya estaba cubierta por la `014` + `019`/`021`). **No se tocó la base.**
- **Limpieza de lint acotada: 96 → 75 problemas.** Override en `eslint.config.mjs` que apaga
  `jsx-a11y/alt-text` **solo en `src/lib/pdf/**`** (falso positivo del `<Image>` de
  `@react-pdf/renderer`, que no acepta `alt`), 12 imports/vars muertos y 1 `catch (err: any)`.
  Se borró el stub muerto `src/lib/utils/calcular-imc.ts`. La deuda restante (63 `any`, etc.) y
  el **nudo de tipos de `consulta-detail.tsx`** quedan para una tanda dedicada: `PENDIENTES.md`
  → Bloque A → "Lint preexistente".

Tanda **1B — parte 1: el badge de notificaciones cuenta los avisos del sistema + marcado de leído**
(2026-07-31, **sin migración**; ver nota técnica 19):
- **El bug:** el badge de la campanita hacía `count = solicitudes.length + mensajes.length` y
  **nunca leía la tabla `notificaciones`**, así que un turno agendado por un asistente aparecía en
  la página `/notificaciones` pero **no incrementaba el número**. **No era una regresión:** la
  conexión nunca existió. Y `notificaciones.leida` **jamás se escribía en `true`**.
- **Fuente de verdad compartida** en `src/app/(app)/notificaciones/actions.ts`: la tabla se lee en
  **un único lugar** (`leerNotificacionesSistema`, privada) y dos wrappers sirven a cada contexto —
  `obtenerItemsPagina()` (página: solicitudes + avisos, historial completo) y
  `obtenerNotificacionesNoLeidas()` (badge: solo no leídos). Badge y página comparten el shape
  normalizado `ItemPendiente`, así que un `tipo` nuevo entra una vez y lo ven los dos.
- **Tipo nuevo** `src/types/notificacion.ts` (`Notificacion`, `NotificacionTipo`, `ItemPendiente`,
  `ITEM_TYPE_SOLICITUD`), en el barrel. La tabla no tenía tipo TS.
- **Marcado de leído** (no existía): `marcarNotificacionesLeidas()` + el Client Component
  `components/notificaciones/marcar-leidas.tsx`, que marca al **entrar** a `/notificaciones` y
  aporta el botón "Marcar todas como leídas".
- **`api/turnero/route.ts`:** el insert de la notificación ahora **chequea su error** (antes era
  silencioso); se loguea sin datos personales y el POST **no falla** por eso.
- ⚠ **El Realtime quedó explícitamente FUERA** (es la 1B-parte-2: ver la tanda de acá abajo y
  `PENDIENTES.md` → Bloque A).

Tanda **1B — parte 2: el badge BAJA al leer + el Realtime queda DIFERIDO** (2026-08-02,
**migración 032**; ver nota técnica 19):
- **El bug (segundo síntoma, independiente del Realtime):** al abrir un mensaje el badge **no se
  descontaba** hasta un F5. Causa: `mensajesIniciales` **sembraba un `useState`**, así que el
  componente se quedaba pegado al valor del montaje — `revalidatePath` recalculaba la prop en el
  servidor pero nada pisa el estado de un componente que **no se remonta**. Es el mismo error de
  fondo que la nota 19 ya documentaba para los avisos del sistema.
- **Fix (`components/layout/notificaciones-bell.tsx`):** se eliminó ese `useState`. La lista se
  **deriva en cada render** de la prop del servidor (base) **mergeada por id** con los mensajes que
  llegaron por Realtime y todavía no están en la prop; un estado aparte (`mensajesAbiertos`) oculta
  al instante los que el usuario abre. **El estado local guarda solo lo que el servidor todavía no
  sabe**, no una copia de lo que ya manda.
- **`marcarMensajeLeido` (`(app)/notificaciones/actions.ts`):** suma `revalidatePath('/mensajes')` y
  `revalidatePath('/', 'layout')` — el contador de los dos badges se calcula en `(app)/layout.tsx`,
  y los grupos de rutas no agregan segmento a la URL, así que ese layout solo se alcanza
  invalidando por la raíz. Además el upsert de `mensajes_lecturas` pasó a **`ignoreDuplicates: true`**
  (`ON CONFLICT DO NOTHING`): con el default (`DO UPDATE`) marcar dos veces el mismo mensaje grupal
  **fallaba**, porque esa tabla **no tiene política de UPDATE**. Se resolvió **sin tocar la base**.
- **Migración 032 — `REPLICA IDENTITY FULL` en `mensajes_internos`** (aplicada). Compañera de la
  023: el canal filtra por `medico_id`, que **no es la PK**, y con identidad DEFAULT la fila
  replicada no lleva esa columna. ⚠ **La hipótesis quedó REFUTADA** (con FULL aplicado el evento
  sigue sin llegar), pero **la migración se conserva**: deja la tabla en el estado que el filtro
  necesita. Ver `schema.sql` → sección REALTIME.
- **Limpieza:** se borró `components/notificaciones/mensaje-card.tsx` (código muerto, 0 importadores).
- ⏸ **El Realtime quedó DIFERIDO**, no resuelto: agotados publicación, replica identity, RLS,
  GRANTs, persistencia, forma del INSERT y cliente —todo **descartado por experimento**—, la causa
  quedó acotada a **infraestructura del servicio Realtime de Supabase**, fuera del repo. La
  instrumentación `[RT avisos]` se **removió** al diferir. Diagnóstico completo, lista de descartes
  y próximo paso (logs del dashboard → soporte) en `PENDIENTES.md` → Bloque A.

Tanda del **modal del hilo desde la campanita** (2026-08-03, sin migración; ver nota técnica 20):
- **El bug:** clickear un mensaje en la campanita cambiaba la URL a `/mensajes?hilo=X` pero el modal
  **solo aparecía tras F5**. **PREEXISTENTE** —nació con el deep-link en `098dbc1`—, no lo introdujo
  la tanda del badge: el `href` del `<Link>` es byte-idéntico antes y después.
- **Causa:** `components/mensajes/bandeja.tsx` derivaba el hilo abierto de un **inicializador
  perezoso de `useState`**, que corre **una sola vez al montar**; en una navegación en cliente
  `Bandeja` no se remonta, así que el prop nuevo llegaba y el estado no se recalculaba.
- **Fix — la URL como única fuente de verdad:** el hilo abierto se **deriva de `useSearchParams()`
  durante el render**; abrir y cerrar sincronizan la URL (History API) y **cerrar limpia el
  `?hilo`**. Se eliminó `hiloInicial` de `(app)/mensajes/page.tsx` (mantenerlo como fallback
  **reabría el modal solo** al cerrarlo) y el clic **dentro de la bandeja** se unificó al mismo
  mecanismo: **un solo camino** para abrir el modal.
- ✅ **La limitación que dejó esta tanda YA NO EXISTE.** Decía que si el hilo no estaba entre las
  **100** conversaciones que traía `obtenerBandeja()` (`.limit(100)`), el modal **no abría**. Las dos
  mitades caducaron: el tope de 100 lo reemplazó la **paginación** (nota 30) y el modal **abre por
  id** desde la tanda de mensajería (ver más abajo y nota 20).

**GRUPO 1 — cinco tandas, migraciones 034–038** (2026-08-07/08). Bugs de datos, de agenda y el
hueco de los borradores. ⚠ **Trae el único cambio de COMPORTAMIENTO visible del grupo** (el
momento en que se crea el turno de la agenda, ver nota técnica 22):
1. **Dedup de `/perfil`** — la página consume `obtenerAsistentes()` (que tenía **cero
   consumidores** mientras la página duplicaba su consulta inline); `SolicitudPendientePayload`
   reemplazó un tipo anónimo en `onboarding/actions.ts`; y la interface **`Asistente` se mudó** de
   `perfil-form.tsx` a `types/roles.ts` (pasó de tipo de componente a tipo de dominio).
2. **Migración 034 — el asistente desvinculado podía volver a solicitar vinculación.** La
   `UNIQUE(solicitante_id, medico_id)` **total** daba una fila por par **en toda la historia**, así
   que la solicitud vieja (`aprobada`/`rechazada`) bloqueaba la nueva para siempre. Pasó a **índice
   único PARCIAL** `WHERE estado = 'pendiente'` (⚠ índice y no constraint: Postgres no admite
   UNIQUE parciales). **Sin una línea de código:** la causa era la constraint, no el `if`.
3. **Migración 035 (IOSEP) + la obra social como texto libre.** `obra_social_otro` ahora se muestra
   en pedidos, certificados y dashboard (fallback con `.trim()`); `PacienteBusqueda` sumó el campo
   (**9 campos**) y absorbió al tipo local `PacienteSugerido`. ⚠ Los **documentos ya emitidos**
   conservan el valor vacío: el snapshot es inmutable (regla 5), no hay backfill.
4. **Turno `desde_hc` con el campo Paciente vacío al editar** — `turno-form.tsx` sembraba el
   buscador solo desde `paciente_nombre_libre` y nunca leía el join `paciente.nombre_completo`.
5. **Trazabilidad de agenda (036 + 037) y solapamiento.** La **036** sumó `updated_at` + trigger a
   `bloqueos_agenda` (compañera de la 033: recién desde que son editables tiene sentido registrar
   cuándo; las filas existentes se sembraron con `created_at`, no con `now()`). La **037** hizo que
   `bloqueos_select` exija **`ver_turnos` OR `gestionar_turnos`** y normalizó las 4 políticas a
   `TO authenticated`. Y el chequeo de solapamiento dejó de contar los turnos `cancelado` y
   `pendiente_confirmar` en **4 sitios** del turnero. ⚠ **Ese último criterio lo SUPERSEDIÓ el
   Grupo 2:** hoy `pendiente_confirmar` **sí ocupa** la franja — ver **nota técnica 23**.
6. **Migración 038 — descartar borradores + el turno solo al finalizar.** Columna
   `consultas.creado_por`, `consultas_delete` reescrita (tenant + `estado='borrador'` + médico OR
   autor) e índice único `turnos_consulta_id_unico`. En código: el descarte de borradores (autoría,
   paciente archivado, guarda de "0 filas") y **el turno `desde_hc` pasó a crearse SOLO al
   finalizar la consulta**, no al guardar un borrador. Ver **regla de negocio 13** y **nota 22**.

**GRUPO 2 — cuatro tandas, migraciones 039–040** (2026-08-10/11). Cierra los seguimientos de agenda
que dejó el Grupo 1 y da de baja el último eslabón del modelo viejo de HC:
1. **Criterio único de "franja ocupada" (sin migración).** Nuevo helper
   **`src/lib/agenda/solapamiento.ts`**: consolidó **12 queries de solapamiento en 6 endpoints** en
   una implementación. Estados que ocupan como **lista de inclusión**, **"nada se pisa con nada"**
   (turno-vs-turno ya no filtra por `categoria`), **propagación del error** (cerró un fail-open en 8
   de las 12 queries) y un **fetch previo** en el PATCH de turnos que cerró el agujero de "una sola
   fecha". Tipo nuevo `TurnoCategoria`. Ver **nota técnica 23**.
2. **Migración 039 — `turnos_select` acepta `ver_turnos` OR `gestionar_turnos`**, espejando a
   `bloqueos_select` (037). Cierra en la base el **falso negativo de solapamiento** que el helper no
   podía cerrar por sí solo. Ver **Auth y roles**.
3. **Migración 040 — `turnos_audit_log` audita los DELETE.** `medico_id` desnormalizado (backfill +
   NOT NULL), `turno_id` nullable con FK `ON DELETE SET NULL`, rama `DELETE` en `log_turno_cambio`,
   trigger recreado como **AFTER INSERT OR UPDATE OR DELETE** (cierra la discrepancia histórica
   BEFORE/AFTER) y `audit_select` sin JOIN al turno. Tipo `TurnoAuditLog` actualizado.
4. **Baja del modelo viejo de HC (sin migración).** Se eliminaron `POST /api/pacientes/[id]/historia`,
   `lib/validations/historia.schema.ts`, los tipos `HistoriaClinica*` y el insert de fila vacía del
   alta de pacientes. **La tabla `historia_clinica` quedó DORMIDA**, no dropeada. ⚠ El valor
   `origen='desde_hc'` **se conservó**: lo usa el flujo vivo de consultas.

**GRUPO 3 — obra social "particular" y limpieza del turnero, migración 045** (2026-08-20).
Dos frentes independientes:
1. **"Particular / Sin obra social" pasa a modelarse como AUSENCIA (migración 045).** Se eliminó
   del catálogo la fila homónima que sembraba la 001 —convivía con la opción hardcodeada del
   formulario y hacía que dos pacientes igualmente particulares quedaran modelados distinto—, con
   `UPDATE` previo de los pacientes que la apuntaran. El literal se unificó en
   **`SIN_OBRA_SOCIAL_LABEL`**, aplicado como fallback **en los consumidores** (⚠ `resolverObraSocial`
   **no cambió**, y la difusión es una excepción deliberada). `/pacientes` sumó el **filtro** de
   pacientes sin obra social (centinela `FILTRO_SIN_OBRA_SOCIAL`) y un **contador de resultados
   permanente**. Ver **nota técnica 28**.
2. **Escapado de LIKE unificado + limpieza (sin migración).** Nuevo **`sanitizarTextoBusqueda`**,
   que absorbió a la `sanitizeSearchQuery` muerta y llevó el escapado a `/pedidos` y
   `/certificados`, que no lo tenían. Y se eliminaron: el estado `currentView` de
   `calendar-view.tsx` con sus props `viewDidMount`/`datesSet` (no sostenían nada visible), el
   `export` de `CATEGORIA_STYLES`, el tipo `ConsultaConRelaciones`, el stub
   `src/constants/obra-sociales.ts` y una prop muerta de la página de historia clínica, que además
   sumó filtro de tenant a la query del paciente.

**MENSAJERÍA — cuatro tandas, migraciones 046–047** (2026-08-21/22). Cierra el último hueco de
RLS del esquema, cambia el orden de la bandeja y termina con el deep-link mudo:
1. **Seguridad de las server actions (sin migración).** Todas las actions del dominio
   —`obtenerBandeja`, `obtenerHilo`, `eliminarMensaje` (`(app)/mensajes/actions.ts`) y
   `enviarMensaje`, `marcarMensajeLeido`, `obtenerUsuariosTenant`, `contarMensajesNoLeidos`,
   `obtenerMensajesNoLeidos` (`(app)/notificaciones/actions.ts`)— aplican hoy las **tres** cosas que
   la app implica: **validación del id** que reciben (`uuidSchema`), **`acceso_mensajeria`** y
   **filtro de tenant**. El canon es `resolverAcceso` (nota 24); ⚠ **`obtenerBandeja` es la
   excepción deliberada** —hace el chequeo a mano con `tenantDeProfile` porque ya leyó el `profile`
   para otra cosa, y una query interna sería una **segunda lectura de la misma fila**—.
   Puntualmente: `eliminarMensaje` no tenía **ninguna** guarda y
   devolvía éxito aunque la RLS rechazara el borrado (ahora exige rol médico y trae **guarda de
   "0 filas"**, la lección de la 033 — pero ver el ⚠ de la nota 29); `obtenerBandeja` calculaba el
   tenant, lo validaba y **nunca lo usaba** para filtrar; los **dos contadores** de la campanita
   filtraban por tenant los grupales y **no** los individuales, así que el badge contaba mensajes
   de un consultorio anterior que la bandeja ya no listaba —un número que no se podía bajar—; y
   `enviarMensaje` no exigía el permiso al **remitente** ni validaba el `parent_id` (ahora el padre
   tiene que **existir, ser del tenant y ser RAÍZ**, lo que cierra la vía para crear un hilo de
   tres niveles). Se corrigió además la revalidación de `revalidatePath('/', 'layout')` al eliminar.
   ⚠ **Regla de producto que queda establecida: el tenant manda TAMBIÉN sobre los mensajes
   individuales.** Un usuario que cambia de médico **pierde** acceso a los mensajes del anterior.
2. **Migración 046 — la RLS deja de pedir menos que la app.** Las **cuatro** políticas de
   `mensajes_internos` pasaron a exigir `acceso_mensajeria` (vía `check_permiso`, que exime al
   titular) y a aplicar el tenant donde faltaba, con `ALTER POLICY` (preserva el rol, ya normalizado
   por la 042). De paso se le fijó `SET search_path = public` a **`get_medico_id()`**, la única
   función `SECURITY DEFINER` del esquema que no lo tenía — y la más usada. Ver **nota técnica 29**,
   que documenta la **asimetría deliberada** entre leer y borrar.
3. **Migración 047 — orden por actividad y paginación.** Columna `ultima_actividad_at` + trigger
   `AFTER INSERT` `SECURITY DEFINER`, backfill y `NOT NULL`; **dos índices parciales** nuevos; y la
   bandeja pasó del tope fijo de 100 conversaciones a **"cargar más" acumulativo con cursor**
   (`BANDEJA_PAGINA` / `BANDEJA_PAGINA_MAX` en `constants/mensajes.ts`). En el componente se
   corrigió un efecto que **reemplazaba la lista entera** en cada revalidación: como abrir un hilo
   dispara una, descartaba las páginas acumuladas y **podía cerrar el modal mientras el usuario
   leía**; ahora **mergea por id**. Ver **nota técnica 30**.
4. **Deep-link a cualquier hilo (sin migración).** `HiloModal` se abre **teniendo solo el id**
   (`hiloId` requerido + `mensajeRaiz` opcional como atajo de pintado) y resuelve el hilo con
   `obtenerHilo`; se agregaron los estados de **carga**, **conversación no disponible** y **error de
   red**. ⚠ Las causas de "no se pudo abrir" —no existe / se borró / sin permiso— se muestran con
   **el mismo texto**, a propósito, para que nadie deduzca qué ids existen probando. El hilo traído
   por id **no se agrega a la lista** de la bandeja. Ver **nota técnica 20**.

**BARRIDO DE CÓDIGO MUERTO Y ALINEACIÓN DEL QR — tres tandas, migración 048** (2026-08-25).
**048 es la última migración aplicada.** Nada de esto cambia comportamiento observable:
1. **Migración 048 — se dropeó `turnos.color`.** Era una **columna zombi**: se validaba y se
   escribía, pero **ningún código la leía para renderizar** — el color de un evento sale
   enteramente de `turnos.categoria` (clases y variables de categoría en `globals.css`). En la
   base no había CHECK, índice, vista, función ni política que dependiera de ella. Salieron
   también, del código: el campo en el schema de validación de turnos (sus **dos** ocurrencias),
   sus **dos** declaraciones de tipo, la línea del insert del endpoint del turnero, las **tres**
   semillas del formulario y el helper `colorHexSchema`, que quedó sin consumidores.
   ⚠ **El PATCH de un turno individual no necesitó tocarse**: hacía `.update()` con el objeto
   entero del schema de actualización, así que la escritura latente **desapareció sola** al sacar
   el campo de ahí. **Intacto el sistema de categorías completo** y el array de tipos de
   certificado.
2. **Se eliminó el mapa huérfano `CERTIFICADO_TIPO_LABELS`** de `lib/validations/pedido.schema.ts`
   (cero importadores). ⚠ **La copia privada `TIPO_LABELS` de la plantilla PDF NO se tocó.**
   Ver **regla de negocio 5** para el estado real de ese campo.
3. **La URL base del QR se unificó en `getBaseUrl`** y su firma pasó a ser **estructural**, para
   aceptar tanto el request de un Route Handler como las cabeceras de un Server Component.
   Ver **nota técnica 36** (incluye el límite: **los PDF ya emitidos no se regeneran**).

**TURNERO + ZONA HORARIA — cuatro tandas, SIN migración** (2026-09-04, PRs #120–#123). Cierra el
PATCH mudo del turnero y barre el antipatrón de "hoy en UTC" del proyecto. ⚠ **Ninguna de las
cuatro tocó la base**: no hay migración nueva, y la última aplicada sigue siendo la **048**.
1. **El PATCH del turnero descartaba la mitad del payload (PR #120, `82a489c`).** `turno-form.tsx`
   mandaba el objeto completo del formulario, pero `turnoUpdateWithDatesSchema` **no declaraba**
   `paciente_id`, `categoria` ni `paciente_nombre_libre` — y es un `z.object` **sin
   `.passthrough()`**, así que Zod los **borraba** antes del `.update()`: **cambiar el paciente o la
   categoría de un turno existente NO HACÍA NADA** y el toast decía *"Turno actualizado"*. Sin
   error, sin 400, sin log. Los tres campos ahora están declarados, **`optional` y sin
   `.default()`**.
   - ⚠⚠ **`origen` y `consulta_id` SIGUEN AFUERA, Y ES A PROPÓSITO — no es el mismo olvido.** Son
     campos de **sistema**: el formulario no tiene ningún input para ellos (los arrastra desde
     `initialData` solo para no perderlos), así que el usuario no puede tocarlos y **que Zod los
     descarte es el comportamiento correcto**. `origen` registra de dónde salió el turno
     (`manual` | `desde_hc`) y editable **mentiría sobre la procedencia**, que es lo único que ese
     campo existe para decir; `consulta_id` es peor, porque tiene el índice único parcial
     **`turnos_consulta_id_unico`** (migración 038, **un turno por consulta**) y editable permitiría
     romper esa relación o chocar contra un `23505` que nadie maneja. Los escriben `POST
     /api/turnero` y los dos endpoints de consultas, y **nadie más**.
   - ⚠⚠ **`turnoUpdateSchema` se BORRÓ, y "arreglarlo" habría sido un bug PEOR.** Era
     `turnoBaseSchema.partial()` y **no tenía consumidores**, pero era una **trampa activa**: al
     derivar del base heredaba los **`.default()`** de `estado`, `categoria` y `origen`, que
     `.partial()` **no elimina** — se habrían inyectado en **cada PATCH** que no los mandara
     (drag/resize incluido), **pisando los valores guardados** con `'pendiente'`,
     `'turno_medico'` y `'manual'`. Era exactamente lo que el comentario de
     `turnoUpdateWithDatesSchema` ya advertía que había que evitar, así que tener las dos formas
     conviviendo **invitaba a usar la incorrecta**. Ver **nota técnica 39**.
   - **Validación de tenant del `paciente_id`** (helper nuevo `lib/pacientes/verificar-paciente.ts`)
     y **cruce categoría/paciente** con valores efectivos en el PATCH, más el chequeo de **paciente
     archivado** en el POST — que el turnero era el único de su familia en no tener (**regla de
     negocio 9**). Ver **nota técnica 42**.
   - **`null` en vez de `undefined`** al limpiar los campos de paciente en el formulario, y
     normalización de `paciente_nombre_libre` vacío a `NULL` en POST y PATCH. Ver la convención de
     `JSON.stringify` en *Convenciones de código*. ⚠ **Sin backfill** de las 21 filas viejas
     guardadas con `''`: se cortó la fuente.
2. **`hoyAR()` y los 7 sitios que derivaban el día en UTC (PR #121, `44c1104`).** Helper nuevo en el
   canon de fechas, aplicado a los **6** sitios que necesitaban *hoy* —los dos formularios de
   documentos, los dos fallbacks de sus endpoints y los dos badges de "expirado"— más un **séptimo
   que NO usa `hoyAR()`**: el nombre del archivo del PDF de consultas, que deriva el día de un
   instante guardado y va con `formatFechaAR`. De paso, el `hoyStr` de `/certificados` se **izó
   fuera del `.map()`**, donde se recalculaba por fila. Ver **nota técnica 41**.
3. **Las tres ventanas temporales del dashboard (PR #122, `5b5986d`).** `stats-cards.tsx` tenía
   **TRES bugs distintos y solo uno era de zona**, así que cambiar el helper **no alcanzaba**:
   - **"Turnos Hoy"** combinaba el día en UTC **con límites sin offset** que Postgres leía en UTC:
     la ventana efectiva iba de **ayer 21:00 a hoy 20:59 AR**. Ahora es un rango de **instantes**,
     **semiabierto** (el `.lte(…T23:59:59)` perdía el último segundo del día).
   - **"Turnos esta semana"** — ⚠ **no era de zona, era de LÓGICA.** Conservaba la **hora actual**,
     así que la semana arrancaba el lunes a la hora en que se abría el dashboard y un turno del
     lunes a la mañana desaparecía por la tarde; y el **DOMINGO contaba al revés** (`getDay()`
     devuelve 0, así que `getDate() - 0 + 1` daba **mañana**) y la tarjeta mostraba **la semana que
     todavía no había empezado**. Hoy es criterio **ISO** (lunes a domingo, el domingo pertenece a
     la semana que **termina**), anclado a la medianoche AR.
   - **"Consultas este mes"** arrancaba a las **21:00 del último día del mes anterior**. En el borde
     el efecto no eran 3 horas sino **el mes entero**: el 31 a las 22:00 ART el runtime UTC ya cree
     que empezó el mes siguiente, y la tarjeta pasaba de mostrar el mes completo a mostrar **la
     última hora**.
4. **El corte del límite diario de difusión (PR #123, `b1add88`).** El contador de la **regla de
   negocio 12** usaba `new Date()` + `setHours(0, 0, 0, 0)` —medianoche del **runtime**—, así que el
   cupo de 100 se reseteaba a las **21:00 ART**. Dos efectos reales: los envíos de la franja
   21:00–00:00 **gastaban el cupo del día siguiente por adelantado** (y de ahí un **429** sobre un
   día que tenía los 100 libres, sin mandar **ni un email**, porque el rechazo es todo-o-nada), y
   simétricamente esa franja permitía hasta **200 en un mismo día argentino**. ⚠ **No se tocó el
   límite de 100** ni el `enviado_at` de auditoría del insert, que escribe *"ahora"* en un
   `timestamptz` y **es correcto**.

**TURNERO Y COLORES — seis ramas, SIN migración** (2026-12-08 al 2026-12-11). Es el paso 1 de
la hoja de ruta de diciembre (`PENDIENTES.md` → *Hoja de ruta*). ⚠ **Ninguna tocó la base**: la
última migración aplicada sigue siendo la **048**.
1. **Turno de control de 30 minutos** (`feat/turno-control-30min`). `DURACION_TURNO_CONTROL_MS`
   pasó de 10 a 30. Una sola constante, cuatro consumidores, sin tocar turnos existentes.
   ⚠ Con 30 minutos el rechazo por solapamiento al finalizar una consulta es más probable.
2. **Vista mes con límite** (`feat/turnero-mes-limite-eventos`). `dayMaxEvents: 4` acotado a
   `dayGridMonth`, y el popover del "+N más" con fondo sólido, z-index por debajo del modal y
   scroll propio. Ver **nota técnica 43**.
3. **Colores** (`feat/colores-sidebar-titulo-calendario`). Sidebar un tono más oscuro,
   contenedor propio para el encabezado de toda página, fechas del calendario en verde y día
   actual más marcado. De paso se corrigieron **tres pares que ya estaban por debajo de 4.5:1**
   (ítem activo del sidebar y las iniciales de los dos avatares). Todo en `DESIGN.md`.
4. **El estado del turno se ve en el calendario** (`feat/turnero-estado-visible`). Revierte
   una decisión escrita. Nuevo `constants/turno-estados.ts`, que unificó las etiquetas que el
   modal y el dashboard tenían duplicadas (y el dashboard no contemplaba
   `pendiente_confirmar`).
5. **Reglas de estado en el servidor** (`fix/turnero-reglas-estado-servidor`). Nuevo módulo
   neutro `lib/agenda/estados.ts`; el PATCH del turnero decide con el estado **efectivo**
   (un turno que no ocupa la franja no chequea solapamiento; reactivarlo, sí); y el turno
   `desde_hc` nace `pendiente`. Ver **notas técnicas 22 y 23**.
6. **Acciones rápidas y cancelar en vez de borrar**
   (`feat/turnero-acciones-rapidas-estado`). Ver **regla de negocio 15** y **nota técnica 44**.
   De paso: el dropdown de pacientes ya no se abre solo al editar un turno.

⚠ **Cambió el flujo de documentación** en esta tanda: ver *Documentación del proyecto*.

**ESTADÍSTICAS — rama 1 de 2, CON migración 049** (2026-12-14). Paso 2 de la hoja de ruta.
- **`feat/estadisticas-seccion`.** Sección nueva `/estadisticas`, solo para el médico y de solo
  lectura: selector de período, cuatro tarjetas, gráfico de turnos y consultas (**primer uso
  real de `recharts`**), "Qué pasó con los turnos" y "Pacientes".
- **Migración 049, aplicada el 2026-12-14.** Crea **solo** la función
  `estadisticas_consultorio`; no toca tablas ni datos. Verificado después de aplicarla: existe
  en la base, es `SECURITY INVOKER` y solo `authenticated` puede ejecutarla.
- **Antes de aplicarla** los totales de la función se recalcularon aparte, con consultas
  independientes contra la base, y coincidieron (turnos, consultas, pacientes atendidos y
  pacientes con más de una consulta, para un mes y para todo el historial).
- Ver **regla de negocio 16** y **notas técnicas 46 y 47**.
- **Rama 2 de 2 — `feat/estadisticas-personalizar-imprimir`, SIN migración** (2026-12-15).
  Menú "Personalizar" (mostrar u ocultar bloques, recordado en el navegador) y botón
  "Imprimir". Es la **primera página de la app que imprime bien** desde el navegador; el
  mecanismo quedó disponible para las demás. Ver **notas técnicas 48 y 49**. Con esto la
  sección Estadísticas queda **completa** respecto de lo pedido.

**MÉTRICAS DEL PACIENTE — rama 1 de 2, SIN migración** (2026-12-16).
- **`feat/metricas-paciente`.** Dos cosas a la vez, y la primera importa más que la segunda:
  1. **El catálogo de parámetros clínicos** (`src/lib/parametros/`): es la **primera pieza
     de la generalización**. Ver **nota técnica 50**.
  2. **La página de Métricas** (`/pacientes/[id]/metricas`), con su botón en la ficha. Ver
     **regla de negocio 17**.
- **La validación de la consulta ahora lee sus rangos del catálogo** (`consulta.schema.ts`).
  El comportamiento es el mismo: se comparó el schema anterior con el nuevo en 552 casos
  (los doce campos contra vacíos, bordes, decimales, texto y basura) sin ninguna diferencia.
- Se borró la ruta vacía `pacientes/[id]/evolucion`, que era esta misma idea con otro nombre.
  ⚠ La tabla y el tipo `evoluciones` son otra cosa y no se tocaron.
- Lo común de los dos gráficos de la app salió a `components/shared/grafico-comun.tsx`.
- **Rama 2 de 2 — `feat/metricas-imprimir`, SIN migración** (2026-12-16). Botón "Imprimir" en
  Métricas: es la **segunda página imprimible** de la app. De paso quedó resuelto cómo se
  imprime una **tabla más larga que una hoja**, y el botón y el envoltorio del gráfico de
  impresión pasaron a ser compartidos. Ver **nota técnica 48**.
- ⚠ **Hallazgo de esta rama, fuera de su alcance:** la política `profiles_select` deja que
  cualquier médico lea el perfil de **todos** los usuarios, de cualquier consultorio. Está en
  `PENDIENTES.md` → Bloque B, como severidad ALTA.

**SEGURIDAD — `profiles`, CON migración 050** (2026-12-16 al 2026-12-18).
- **`fix/seguridad-perfiles`.** Cerró **dos huecos** de aislamiento en `profiles`, los dos
  explotables por cualquiera porque el registro como médico está abierto:
  - **Lectura:** cualquier médico leía el perfil de **todos** los usuarios, de cualquier
    consultorio (DNI, matrículas, firma, sello, permisos).
  - **Escritura (el grave):** cada usuario podía modificar **cualquier columna** de su propio
    perfil, incluidos `role`, `medico_id` y sus permisos. Con una llamada directa a la base,
    alguien podía anotarse como asistente de otro consultorio con todos los permisos y leer
    sus historias clínicas.
- **Migración 050** (verificada en la base el 2026-12-18): la política de lectura quedó
  acotada al propio consultorio, y el UPDATE del propio perfil, a siete columnas de datos
  personales. **No cambió código de la app**, salvo un texto de reemplazo en la bandeja de
  mensajes. Ver **nota técnica 51**.
- **Señales de uso indebido, revisadas el 2026-12-16: ninguna.** Los 6 asistentes vinculados
  tenían una solicitud aprobada que los respalda, y no se había creado ningún usuario en los
  30 días previos (25 en total). ⚠ Eso no descarta un uso pasado que se haya deshecho: no deja
  rastro.
- Quedaron anotados **tres casos más del mismo tipo** (consultas finalizadas, mensajes y
  documentos emitidos editables por fuera de la app): `PENDIENTES.md` → Bloque B.

**EL TURNERO EN EL CELULAR — SIN migración** (2026-12-18). Pedido desde el uso real.
- **`feat/turnero-movil`.** Tres cambios, todos en `calendar-view.tsx` y en la sección de
  FullCalendar de `globals.css`:
  - **Un toque crea.** En pantallas táctiles, tocar un horario abre el turno nuevo en la
    **media hora** que contiene el punto tocado, con 30 minutos de duración. En la vista de
    mes, el toque **lleva a ese día** en vez de crear. Con mouse no cambió nada.
  - **Botón creador**, primero en la barra y en todos los tamaños: "Nuevo turno" o "Nuevo
    bloqueo" según el modo activo. Es además la única forma de crear con teclado.
  - **Día / Semana / Mes en el celular**, con un control segmentado propio. La barra de
    FullCalendar en escritorio quedó igual.
- **De paso se arregló un corte:** el calendario medía "todo menos tres rem", dando por
  hecho una barra de acciones de un renglón. Con dos renglones se pasaba del alto de la
  card y se cortaba abajo. Ahora toma el alto que deja la barra, sea cual sea.
- **Pieza nueva compartida:** `ControlSegmentado` (`components/shared/`).
- **Por qué media hora y 30 minutos:** en el consultorio real los 108 turnos médicos
  empezaban en punto o y media, y 82 duraban 30 minutos (conteos del 2026-12-18).
- Reglas y trampas del toque: **nota técnica 52**. Lo visual: `DESIGN.md` → *El turnero en
  el celular*.

**SEGURIDAD — lo cerrado no se edita ni se borra, CON migración 051** (2026-12-18 al
2026-12-21).
- **`fix/inmutabilidad-en-base`.** Seis reglas que respetaba la app pero que la base no
  obligaba. Ninguna cruzaba consultorios: en todas hacía falta ser un usuario del propio
  consultorio, llamando a la base sin pasar por la app.
  1. Una **consulta finalizada** se podía editar.
  2. Se podía **borrar un paciente con toda su historia clínica**: la base dejaba al médico
     borrar el paciente, y consultas, estudios y evoluciones se iban en cascada. Era el más
     serio: al 2026-12-18, 113 de las 153 consultas finalizadas estaban en esa situación.
  3. Un **pedido o certificado emitido** se podía alterar, y uno anulado, "des-anular".
  4. El **PDF guardado** de un documento se podía pisar con otro archivo.
  5. Un asistente **sin permiso de finalizar** podía finalizar si creaba la consulta y la
     finalizaba en el mismo paso. Este era también de la app.
  6. Quien recibía un **mensaje** podía cambiarle el texto o el remitente.
- **Migración 051**, aplicada el 2026-12-21 y verificada en el catálogo ese día.
- **Código:** el guardado de la ruta del PDF pasó al cliente admin; la subida del PDF dejó
  de pisar; se quitaron los dos PATCH de documentos emitidos, que ninguna pantalla usaba;
  crear una consulta ya finalizada exige el permiso de finalizar.
- **Decisión de producto que quedó escrita:** un pedido o certificado emitido **no se
  corrige**; se anula y se emite otro.
- **Cómo se probó:** un guion de 44 chequeos que simula médico, asistente y visitante sin
  sesión. Antes de migrar fallaron exactamente los 29 que la migración corrige; después,
  según lo corrió Facu, todos bien. A mano en el navegador con el consultorio de prueba; se
  comprobó además en la base que el pedido y el certificado emitidos después de migrar
  quedaron con su PDF guardado.
- Reglas y trampas: **nota técnica 53**. Lo que quedó abierto: `PENDIENTES.md` → Bloque B.

**MÉTRICAS — rama 3, períodos, SIN migración** (2026-12-21). Pedido del 2026-12-16.
- **`feat/metricas-periodos`.** Elegir un período en `/pacientes/[id]/metricas`: cuatro
  preajustes en meses de calendario, todo el historial y un rango con Desde y Hasta. La
  definición está en la **regla de negocio 17**.
- **Una sola barra de filtros** (`metricas-filtros.tsx`) reemplazó al selector de métrica:
  métrica, período y, en Personalizado, los dos campos; una sola transición.
- **Se extrajo lo compartido con Estadísticas**, en vez de copiarlo: la aritmética de días
  (`lib/utils/dias-calendario.ts`) y los dos campos con "Aplicar"
  (`components/shared/rango-personalizado.tsx`). **Estadísticas no cambió de
  comportamiento:** el cálculo de períodos viejo y el nuevo se compararon en dos grillas
  independientes (107.268 y 200.720 combinaciones), sin diferencias.
- **Pensado para la generalización:** los preajustes son datos y la lógica los recibe por
  argumento, como el catálogo. Nada en la rama sabe de qué profesión se trata.
- La consulta a la base no cambió: se traen todas las consultas finalizadas del paciente y
  se filtra en memoria.
- Reglas y trampas: **nota técnica 54**. Lo visual: `DESIGN.md` → *Métricas del paciente*.

**FINANZAS — rama 1, la base, CON migración 052** (2026-12-28).
- **`feat/finanzas-servicios`.** Primera rama de la sección Finanzas (regla de negocio 18):
  dos permisos nuevos (`registrar_cobros`, `ver_finanzas`), la entrada del menú y la lista
  de servicios con precio. **No se registran cobros todavía.**
- **Migración 052**, aplicada el 2026-12-28 y verificada en el catálogo ese día: las dos
  columnas en `profiles`, `check_permiso()` con dos ramas más (el resto, idéntico: se
  comparó la huella del cuerpo) y la tabla `servicios` con sus políticas y privilegios.
- **`NavItem.permiso` acepta una lista** con criterio "alcanza con uno", igual que
  `resolverAcceso`. "Finanzas" la ve el médico y el asistente con cualquiera de los dos.
- `/finanzas` redirige por ahora a `/finanzas/servicios`; en la rama que viene va a ser la
  caja del día.
- **Cómo se probó:** un guion de 66 chequeos simulando médico, asistente con cada permiso,
  asistente sin ninguno, otro consultorio y visitante sin sesión: 65 bien, y el restante
  falló por un error del propio guion (nota 55), así que ese punto se verificó a mano en
  el catálogo. Los importes, con el código real: casos sueltos y 200.000 de ida y vuelta.
  La pantalla, a mano con el consultorio de prueba.

**FINANZAS — rama 2, cobrar y la caja del día, CON migración 053** (2026-12-28).
- **`feat/finanzas-cobros`.** Se puede registrar un cobro desde el turno, desde la ficha
  del paciente y desde la caja; y `/finanzas` dejó de redirigir: es la caja del día.
  Reglas: regla de negocio 18. Cómo está hecho: **nota técnica 56**.
- **Migración 053**, aplicada el 2026-12-28 y verificada en el catálogo ese día: las
  tablas `cargos` y `cobros` (solo lectura para los usuarios), la función `hoy_ar()` y
  las cuatro de Finanzas: `registrar_cobro`, `anular_cobro`, `turno_tiene_cobro` y
  `caja_del_dia`.
- **Código nuevo:** las acciones de servidor de `finanzas/actions.ts`; el formulario de
  cobro en dos piezas (el formulario solo, y el diálogo que lo envuelve); la caja con sus
  totales, sus movimientos y la navegación de días; una navegación de sección Caja /
  Servicios; y un buscador de pacientes chico, solo para el diálogo de cobro.
- **En el turnero**, el modal tiene una tercera vista (el cobro), con el mismo mecanismo
  que el alta rápida de paciente (nota 40): no hay dos diálogos anidados.
- **`importeSchema` pasó a salir de una fábrica** (`importe.schema.ts`) que comparten los
  servicios y los cobros. Servicios se comporta igual.
- **El borrado de pacientes cuenta los cargos**, para responder el rechazo de siempre y
  no un error del servidor.
- **Cómo se probó:**
  - la migración, antes de aplicarla, en una base local con la misma estructura: 102
    chequeos de roles y permisos, y dos cobros simultáneos del mismo turno (entra uno);
  - un guion de 88 chequeos para la base real, que se revierte solo: probado en la base
    local, donde además detectó permisos alterados a propósito;
  - el archivo de la migración que se aplicó es idéntico, byte a byte, al probado;
  - la validación de precios vieja contra la nueva, en 200.025 entradas: sin diferencias;
  - la validación del cobro, con el código real, en 23 casos;
  - la pantalla, a mano con el consultorio de prueba.

**SEGURIDAD — fuera los privilegios que nadie usaba, CON migración 054** (2026-12-28).
- **`fix/privilegios-sin-uso`.** Solo una migración: no lleva código. No cambia datos,
  tablas, políticas ni el cuerpo de ninguna función; quita permisos dados de más.
- **Qué había** (relevado en el catálogo ese día):
  - cinco funciones auxiliares se podían ejecutar **sin sesión**, y contestaban el rol, el
    consultorio y los permisos de cualquier usuario cuyo id se les pasara;
  - los visitantes sin sesión tenían todos los privilegios sobre 21 tablas (los frenaba
    solo la RLS);
  - con y sin sesión se podía vaciar una tabla de un golpe, que no pasa por la RLS.
- **Qué quedó:** esas funciones, solo con sesión; sin sesión, **nada** en el esquema
  público; con sesión, solo leer y escribir filas; y las tablas que se creen de ahora en
  más ya nacen así. Detalle y lo que no resuelve: **nota técnica 57**.
- **Antes se comprobó que la app no hace nada sin sesión contra las tablas:** el ingreso y
  el registro van por el servicio de autenticación, y la verificación pública de
  documentos y el cron usan la clave de servicio.
- **Cómo se probó:** en una réplica local en Postgres 17, un guion de 49 chequeos (antes
  de la migración fallan los 27 de seguridad; después pasan todos) y, de nuevo, los 88 del
  guion de cobros. Después, el mismo guion en la base real y un recorrido a mano de la
  app: ingreso, cada sección, abrir un archivo guardado, crear y borrar un turno, el
  asistente, y la verificación pública de un documento sin sesión.

**FINANZAS — etapa 2, rama 1: deudas y cuenta del paciente, CON migración 055** (2026-12-29).
- **`feat/finanzas-deudas`.** Una atención puede quedar sin pagar, pagarse en partes y
  pagarse otro día. Pantallas nuevas: la cuenta del paciente y la pestaña Deudas. Reglas:
  regla de negocio 18. Cómo está hecho: **nota técnica 58**.
- **Migración 055**, aplicada el 2026-12-29 y verificada en el catálogo ese día:
  - tabla nueva `cobro_aplicaciones` (qué parte de un cobro paga qué cargo); los dos
    cobros que existían, todos de prueba, se convirtieron uno a uno; `cobros` perdió su
    columna de cargo;
  - las tres tablas se leen directo **solo con `ver_finanzas`**;
  - funciones nuevas: `registrar_cargo`, `registrar_pago`, `anular_cargo`,
    `estado_cobro_turno`, `cuenta_paciente` y `deudas_consultorio`; cambiaron
    `anular_cobro` y `caja_del_dia`;
  - quedan **por compatibilidad** `registrar_cobro` y `turno_tiene_cobro`, que la app ya
    no llama. ⚠ **Se borran en la próxima migración de Finanzas.**
- **Código nuevo:** el formulario de cobro con "Le corresponde pagar" y "Paga ahora"; el
  formulario de pago, en dos piezas; el diálogo de anular, compartido; la cuenta del
  paciente; la sección "Sin cobrar" de la caja; y en el turnero, el bloque de cobro con
  cuatro estados.
- **Finanzas pasó a ser una sola ruta con pestañas** (pedido de Facu al verla): antes eran
  tres páginas con título y ancho distintos. La página dibuja el marco y cada pestaña es
  un componente de servidor que carga solo lo suyo. Las direcciones `/finanzas/servicios`
  y `/finanzas/deudas` dejaron de existir, sin redirección.
- ⚠ **El consultorio real empezó a usar Finanzas el 2026-12-29**, antes del merge de esta
  rama: cargó un servicio y registró tres cobros con el código anterior, a través de la
  función de compatibilidad. **Desde ese día las tablas de Finanzas tienen datos reales.**
- **Cómo se probó:**
  - la migración, antes de aplicarla, en una réplica local en Postgres 17: la conversión
    de los cobros existentes y un guion de 139 chequeos de roles y permisos; y en dos
    sesiones a la vez, dos pagos simultáneos de la misma deuda (entra uno) y una anulación
    cruzada con un pago;
  - que el código **ya desplegado** aceptara lo que devuelve la caja nueva: por eso la
    migración se pudo aplicar antes que el código;
  - el archivo de la migración que se aplicó es idéntico, byte a byte, al probado; el
    guion de 139 se corrió después en la base real;
  - con el código real de la rama: lo que devuelven las funciones contra lo que espera
    la app, en 20 respuestas de distintos usuarios; el formulario de cobro en 13
    combinaciones, y las válidas ejecutadas contra la función real; la resta para mostrar,
    en 300.000 casos;
  - `schema.sql`: sus bloques de Finanzas, aplicados a una réplica, dejan el mismo
    catálogo que las migraciones (columnas, restricciones, índices, políticas, privilegios
    y funciones);
  - la pantalla, a mano con el consultorio de prueba. ⚠ Ver en `PENDIENTES.md` →
    *Finanzas* qué quedó sin confirmar en pantalla.

**Pendiente:** ver `PENDIENTES.md` (pulidos finales en tres bloques: Funcional,
Seguridad, Estético), la **migración de región de Supabase** (⚠ ya hay pacientes reales
cargados), el bucket **`difusion`** (aún no creado; `documentos` y `estudios`
ya existen por migración), el **opt-out de difusión** (Ley 25.326, bloqueante de go-live), la
**Fase 2 de la CSP** (⏸ **CONGELADA** desde el 2026-08-25 — la bloquean **dos** cosas
independientes, y una de ellas dejaría `/login` inaccesible; ver nota 17) y la sección "Recetas"
(bloqueada por certificación ANMAT). El canal **WhatsApp** sigue **sin implementar** (`difusion_posts.canal` lo acepta, pero
solo se envía por email).

---

## Documentación del proyecto

- **`README.md`** — puesta en marcha para desarrolladores (requisitos, instalación, scripts).
- **`DESIGN.md`** — sistema de diseño: paleta OKLCH con las cuatro familias semánticas y la
  convención base / `-strong` / `-foreground`, tipografía, componentes, categorías del turnero,
  el criterio de **layout de página** (encabezado siempre en la misma coordenada, contenedores
  acotados **sin centrar**) y las **excepciones deliberadas** que no hay que "arreglar".
- **`supabase/migrations/000_baseline.sql`** — ⭐ **la AUTORIDAD sobre el esquema.** Archivo único que recrea el esquema completo (21 tablas, 4 ENUM, 12 funciones, 15 triggers, 72 políticas, 78 índices, 2 buckets y el catálogo `obras_sociales`) sobre un proyecto Supabase nuevo y vacío. Se generó **leyendo la base de producción**, no transcribiendo las migraciones — que es lo que venía produciendo drift. ⚠ **No se aplica a producción:** producción ya tiene ese esquema.
- **`supabase/migrations/_historico/`** — las **49 migraciones** `001`→`047`, archivadas **sin editar**. Siguen siendo consultables y se consultan: casi todas traen en su encabezado el *por qué* de un cambio, y `CLAUDE.md` y `PENDIENTES.md` las referencian por número. **No son ejecutables como secuencia** (ver nota técnica 6). Su `README.md` explica el corte.
  - `_historico/_copias-ejecutables/` — los `MIGRACION-*.sql` que vivían en la raíz del repo: copias que se pegaban en el SQL Editor para aplicar cada migración a mano. **Ese flujo terminó**; se conservan como contexto de *cómo* se aplicó cada una.
- ⚠ **El baseline está PENDIENTE DE VERIFICACIÓN: nunca se ejecutó contra ninguna base.** Está comparado objeto por objeto contra producción con cero diferencias, pero **comparar no es verificar**. Mientras eso siga así, **un entorno levantado con él NO es equivalente a producción**. El detalle —cuál es el riesgo concreto y qué hacen falta para cerrarlo— está en `supabase/migrations/_historico/README.md`, arriba de todo, y en `PENDIENTES.md` → Bloque A. **No repetir la advertencia completa acá.**
- **`schema.sql`** — snapshot del esquema en un solo archivo, con los porqués al lado de cada objeto. ⚠ **DERIVADO, no autoridad:** se mantiene **a mano**, así que puede tener errores (ya los tuvo). Ante una diferencia manda el baseline; ante una duda real, la base viva. Sirve para **entender** el modelo, no para probar que algo *es* así.
- **`PENDIENTES.md`** — tareas de pulido (Funcional / Seguridad / Estético) con ubicaciones en el código.
- **`src/types/`** — tipos por dominio + `index.ts` (barrel). Deriva del esquema; **no** hay tipos autogenerados por Supabase.

> **Cómo se mantiene esta documentación (desde el 2026-12-11).** Se actualiza **en cada
> rama**, no al cierre del grupo: después de verificar el cambio en el navegador y de
> commitear el código, se escriben `CLAUDE.md`, `DESIGN.md` y `PENDIENTES.md` y van en un
> **segundo commit `docs:`** de la misma rama, antes del push. Los escribe Claude (chat)
> directamente sobre la carpeta del repo, a partir del código ya mergeable y de
> `RESPUESTA.md`. **El código lo sigue editando solo Claude Code**, y los comandos de git los
> sigue corriendo Facu. Las consignas a Claude Code siguen diciendo "no tocar la
> documentación": no es que no se documente, es que lo hace otro.

---

## Acceso directo a la base

Claude Code tiene conectado un **servidor MCP de Supabase en modo solo lectura**, así que
puede **consultar la base viva directamente** (`pg_catalog`, `information_schema`,
`storage.buckets`, y las tablas de datos). No hace falta que un humano corra consultas y
pegue resultados.

**Qué habilita, y por qué importa acá:** un diagnóstico puede **contrastar el repo contra la
base** antes de concluir. Ésa es exactamente la brecha que produjo los **cuatro casos de
drift** conocidos (ver `PENDIENTES.md` → Bloque A): las migraciones dicen lo que se
*pretendió* aplicar, y solo la base dice lo que *rige*. Antes, comprobarlo costaba una ida y
vuelta con el usuario y por eso se salteaba; ahora no.

**Regla que reemplaza a la anterior:** todo diagnóstico sobre **estado de esquema o de
datos** —qué columnas hay, qué constraints rigen, qué políticas están activas, qué filas
existen— se **verifica contra la base**, no contra `schema.sql` ni contra las migraciones.

⚠ **Dos limitaciones, y las dos importan:**

1. **Es SOLO LECTURA.** La sesión abre con `default_transaction_read_only = on`: cualquier
   escritura falla. Las migraciones se siguen aplicando por fuera (SQL Editor o CLI).
2. ⚠ **Las credenciales BYPASSAN LA RLS.** El rol es `supabase_read_only_user`, con
   `rolbypassrls = true` y miembro de `pg_read_all_data`. O sea que **lee todo, sin
   políticas**. Sirve para inspeccionar **estructura** y para ver qué hay realmente en una
   tabla, pero **NO refleja lo que vería un usuario común**: una consulta que devuelve filas
   por acá no prueba que un asistente pueda verlas. Para comprobar comportamiento de RLS hay
   que probar con una sesión real, con su `auth.uid()` y sus permisos.

---

## Mapa de tipos (`src/types/`)

Qué archivo abrir para revisar un tipo, **sin depender del barrel**. Los tipos se importan desde
`@/types` (barrel `index.ts`), pero **viven agrupados por dominio** y un archivo puede contener
varias entidades — `pedido.ts` es el caso extremo, con **seis**. Al tocar tipos, **mantené esta
organización** (no consolidar en un archivo, no crear uno por entidad).

| Archivo | Tipos que viven ahí |
|---|---|
| `roles.ts` | `UserRole`, `Profile` (+`Insert`/`Update`), `PermisosAsistente`, `PermisoKey`, `PERMISOS_DEFAULT`, `PERMISO_LABELS`, `PERMISOS_GRUPOS`, `Matricula`, `MatriculaTipo`, `TITULOS_DISPONIBLES`, `TituloPreset`, `SolicitudAsistente` (+`Insert`/`Update`), `SolicitudEstado`, **`Asistente`** (se mudó desde `perfil-form.tsx`: es el shape que declara `obtenerAsistentes()` y consume `/perfil`) |
| `paciente.ts` | `Paciente` (+`Insert`/`Update`), `PacienteWithObraSocial`, `ObraSocial`, **`PacienteBusqueda`** (proyección de `GET /api/pacientes?q=`: **9 campos** + `obras_sociales ( nombre )`; incluye `obra_social_otro` desde el fix de la obra social como texto libre) |
| `consulta.ts` | `Consulta` (+`Insert`/`Update`), `ConsultaEstado`, `CampoExtra`, `CampoExtraSeccion`. ⚠ `ConsultaConRelaciones` se **eliminó** (código muerto: cero consumidores en toda la app) |
| `pedido.ts` | ⚠ **cinco entidades:** `Pedido`, `Certificado` (+`CertificadoTipo`), `Receta`, `Evolucion` y `Estudio` (cada una con sus `Insert`/`Update`), más **`EmisorSnapshot`** (regla de negocio 11). ⚠ **`HistoriaClinica*` se eliminó** al dar de baja el modelo viejo de HC (eran 6) |
| `turno.ts` | `Turno` (+`Insert`/`Update`), `TurnoEstado`, `BloqueoAgenda` (+`Insert`), `TurnoAuditLog`, más **dos proyecciones con join**: **`TurnoConPaciente`** (`GET /api/turnero` → `paciente:paciente_id (id, nombre_completo)`) y **`TurnoParaRecordatorio`** (cron → `paciente:paciente_id(nombre_completo, email, telefono)`) |
| `mensaje.ts` | `MensajeInterno`, `MensajeInsertar`, `MensajeFormValues`, `MensajeNoLeido`, `MensajeLectura` |
| `notificacion.ts` | `Notificacion`, `NotificacionTipo`, `NotificacionTipoValor`, `ItemPendiente`, `ITEM_TYPE_SOLICITUD`, **`SolicitudPendientePayload`** + el type-guard **`esPayloadSolicitud`** (lo produce `obtenerSolicitudesPendientes()` y lo consume el badge) |
| `difusion.ts` | `DifusionPost` (+`Insert`/`Update`), `DifusionEstado`, `DifusionCanal`, `DifusionEnvio` (+`Insert`) |
| `nota.ts` | `Nota` (+`Insert`/`Update`) |
| `parametros.ts` | Tipos **genéricos** del catálogo y de las métricas: `ParametroDef`, `OrigenParametro`, `ModuloParametros`, `MetricaCompuestaDef`, `CatalogoParametros`, `RangoCarga`, `Medicion`, `MetricaDef`. ⚠ `clave` y `modulo` son `string` y **no** uniones de literales, a propósito: tienen que aceptar parámetros que todavía no existen en el código. Los literales viven en el catálogo concreto (nota 50) |
| `estadisticas.ts` | `EstadisticasConsultorio` (⚠ la forma del **`jsonb`** que devuelve la RPC, **no** una fila de tabla), `EstadisticasPorEstado`, `EstadisticasIntervalo`, `Granularidad`, `PeriodoClave`. Se valida en el servidor con `estadisticasConsultorioSchema` (`lib/validations/estadisticas.schema.ts`), que está anotado con el tipo: si uno cambia y el otro no, deja de compilar |
| `finanzas.ts` | `Servicio` (la fila) y `ServicioFormInput` (lo que manda el formulario: el precio viaja **como texto** y lo interpreta el servidor). De los cobros: `CargoFormInput` y `PagoFormInput` (los importes también como texto), `ModoPago` (todo, parte o nada), `DatosParaCobro`, `DatosParaPago` y `ServicioParaCobro` (lo que necesita cada formulario). ⚠ Lo que devuelven las funciones de la base es **`jsonb`**, no filas de tabla: `CajaDelDia` y `MovimientoCaja` (`caja_del_dia`), `CuentaPaciente`, `AtencionCuenta` y `PagoDeAtencion` (`cuenta_paciente`), `DeudasConsultorio` y `DeudaPaciente` (`deudas_consultorio`), `EstadoCobroTurno` (`estado_cobro_turno`). Cada forma se valida en el servidor con su schema, anotado con el tipo |
| `periodo.ts` | Lo que comparten los períodos de Estadísticas y de Métricas: `RangoDias` (un rango de días con sus dos instantes; antes `RangoPeriodo`, privado de Estadísticas) y `PreajustePeriodo` (clave, etiqueta y meses). `PeriodoMetricas` vive en `parametros.ts`, porque es de Métricas |
| `index.ts` | **barrel** — solo `export *`, sin declaraciones propias |

**Trampas al buscar:** el nombre del archivo **no siempre coincide** con la entidad —`Certificado`,
`Receta`, `Estudio` y `Evolucion` están todos en `pedido.ts`; `UserRole` y los
permisos en `roles.ts`—, y `MensajeLectura` refleja la **proyección del join** (`user_id`,
`leido_at`), no la tabla `mensajes_lecturas` completa. Para el mapeo **tabla ↔ tipo**, la referencia
es `schema.sql`.

> ⚠ **El shape de un join embebido lo fija CADA ENDPOINT, no la tabla — dos proyecciones de la misma
> relación NO son intercambiables.** Varios de estos tipos modelan una **respuesta concreta de la
> API**, no una fila: `TurnoConPaciente`, `TurnoParaRecordatorio`, `PacienteBusqueda`,
> `PacienteWithObraSocial` y `MensajeLectura`.
> **El caso testigo son los dos tipos de turno:** el turnero embebe `id + nombre_completo` (para
> navegar a la ficha) y el cron embebe `nombre_completo + email + telefono` (para mandar el
> recordatorio). **Ninguno es subconjunto del otro**, así que reusar uno en lugar del otro
> **prometería campos que la query no trae** — y como el cliente de Supabase **no tiene tipos
> generados** (ver convenciones), `tsc` **no puede detectar esa mentira**: se descubre en runtime.
> Antes de reusar uno de estos tipos en un endpoint nuevo, **comparar el `.select()`**; si difiere,
> va un tipo propio, con el endpoint de origen documentado en el JSDoc.

---

## Mapa de helpers compartidos

Criterios que viven en **un solo lugar**. Antes de escribir uno nuevo, mirar si ya está acá: casi
todos nacieron de encontrar el mismo criterio duplicado y divergido en varios archivos.

| Helper | Archivo | Qué resuelve |
|---|---|---|
| `resolverObraSocial`, tipo `ConObraSocial` | `src/lib/pacientes/obra-social.ts` | Criterio ÚNICO de la obra social de un paciente: `obras_sociales?.nombre ?? (obra_social_otro?.trim() \|\| null)`. Unificó **12 sitios** que no eran idénticos (unos trimeaban y otros no). Módulo **neutro** y de parámetro **estructural**, para aceptar las filas sin tipar de supabase-js |
| **`SIN_OBRA_SOCIAL_LABEL`**, **`FILTRO_SIN_OBRA_SOCIAL`** | `src/lib/pacientes/obra-social.ts` | El literal `'Particular / Sin obra social'` y el centinela de URL del filtro de `/pacientes` (`'sin-obra-social'`). ⚠ **El fallback se aplica en cada CONSUMIDOR, NUNCA dentro de `resolverObraSocial`** — ver **nota técnica 28** |
| `resolverTenant`, `tenantDeProfile`, **`resolverAcceso`** | `src/lib/auth/tenant.ts` | Resolución del tenant (`medico_id` efectivo) y autorización por permiso. `tenantDeProfile` es la variante **pura**, para quien ya leyó el `profile`. `resolverAcceso` suma el chequeo de permiso y acepta **un permiso o un array (OR)**. Ver **nota técnica 24** |
| `formatFechaAR`, `formatFecha`, `formatFechaLarga`, `TZ_AR` | `src/lib/utils/format-date.ts` | Formateo de fechas en zona AR. El motor lanza; los dos wrappers degradan al texto crudo. Ver **nota técnica 18** |
| **`parseFechaHoraAR`** | `src/lib/utils/format-date.ts` | La **inversa**: ancla una hora de PARED argentina (sin offset) al instante correcto, para persistirla en un `timestamptz`. ⚠ Forma **PAR** con `formatParaInputAR`. Ver **nota técnica 25** |
| **`hoyAR`** | `src/lib/utils/format-date.ts` | El día de HOY en zona del consultorio, como `"YYYY-MM-DD"`. Reemplaza al antipatrón `new Date().toISOString().slice(0, 10)`, que da UTC. ⚠ **No sirve para filtrar un `timestamptz`**: eso necesita un INSTANTE (`parseFechaHoraAR(...).toISOString()`). Ver **nota técnica 41** |
| **`formatParaInputAR`** | `src/lib/utils/format-date.ts` | La otra mitad del par: instante → string `"YYYY-MM-DDTHH:mm"` para un `<input type="datetime-local">`, en zona AR. ⚠ **No se toca sola**: convertir un solo lado del par corrompe datos en silencio. Ver **nota técnica 25** |
| **`verificarPacienteDelTenant`**, tipo `PacienteVerificado` | `src/lib/pacientes/verificar-paciente.ts` | ¿El `paciente_id` que mandó el cliente es de ESTE tenant y admite escritura? ⚠ **Ni la RLS ni la FK lo validan.** Admin client + `.eq('creado_por', …)`; devuelve una unión discriminada con `motivo` (404 vs 409). Módulo **solo-servidor**. Ver **nota técnica 42** |
| `buscarSolapamientos` | `src/lib/agenda/solapamiento.ts` | Criterio ÚNICO de "franja ocupada" de la agenda. Ver **nota técnica 23** |
| **`OCUPA_LA_FRANJA`**, **`estadoOcupaFranja`** | `src/lib/agenda/estados.ts` | Qué estados de turno ocupan la franja. Módulo **NEUTRO** (sin imports de servidor ni de íconos) porque lo consumen las dos puntas: `solapamiento.ts`, el PATCH del turnero, `constants/turno-estados.ts` y el modal. `Record` exhaustivo: un estado nuevo no compila hasta clasificarlo. Ver **nota técnica 23** |
| **`ESTADO_STYLES`**, **`ESTADOS`**, **`estadoStyle`** | `src/constants/turno-estados.ts` | Fuente ÚNICA de etiqueta, ícono, `mostrarEnCalendario` y `apagado` de cada estado de turno. La usan el calendario, el selector y las acciones rápidas del modal, y el dashboard. ⚠ `apagado` **se deriva** de `OCUPA_LA_FRANJA`, no se escribe a mano. Ver **regla de negocio 15** |
| **`resolverPeriodo`** | `src/lib/estadisticas/periodo.ts` | De los parámetros de la URL de `/estadisticas` a los **instantes** que recibe la RPC. Puro, sin I/O: recibe "hoy" como parámetro para poder probarlo. Desde el 2026-12-21 la aritmética y los textos los toma de `dias-calendario.ts`. Ver **regla de negocio 16** |
| `sumarDias`, `diasEntre`, `inicioDeMes`, `restarMeses`, `esDiaValido`, `medianocheAR`, `rangoDias`, `diaLargo`, `describirRango`, `describirRangoCorto`, **`FECHA_MINIMA_PERSONALIZADO`** | `src/lib/utils/dias-calendario.ts` | Días de **calendario argentino** y rangos de días. Neutro y puro; lo comparten Estadísticas y Métricas. La aritmética va con `Date.UTC` (no depende de la zona del runtime); los instantes y los textos salen de `format-date.ts`. `restarMeses` resta meses de calendario y ajusta al último día del mes. ⚠ `FECHA_MINIMA_PERSONALIZADO` va **atada** a `v_piso` de la 049 (nota 47). Ver **nota técnica 54** |
| **`resolverPeriodoMetricas`**, `filtrarPorRango`, `rangoVisible`, `preajustesValidos` | `src/lib/parametros/periodo.ts` | De la URL de Métricas al rango de días, y el filtro de mediciones por ese rango. **Recibe la lista de preajustes por argumento**, no la importa. Ver **regla 17** y **nota 54** |
| **`PREAJUSTES_PERIODO`** | `src/lib/parametros/preajustes.ts` | Los "últimos N meses" que ofrece Métricas, como **datos**. Solo la página decide qué lista se pasa |
| `RangoPersonalizado` | `src/components/shared/rango-personalizado.tsx` | Los campos Desde y Hasta con el botón "Aplicar". ⚠ No navega al tipear (nota 47). Lo usan Estadísticas y Métricas |
| `ParametrosUrl`, `primerParametro` | `src/lib/validations/shared.ts` | El tipo de los parámetros de la URL de una página y el primer valor de uno repetido |
| **`ausentismo`**, `conteoAusentismo`, `reatencion`, `resultadosTurnos`, `formatPorcentaje` | `src/lib/estadisticas/metricas.ts` | Cocientes y filas que muestra `/estadisticas`, derivados de los conteos crudos de la RPC. El porcentaje y el texto de la tarjeta de ausentismo salen del **mismo** numerador y denominador. Acá vive `INICIO_REGISTRO_ESTADOS` |
| **`CATALOGO_PARAMETROS`**, `rangoDeCarga`, `validarCatalogo` | `src/lib/parametros/catalogo.ts` | **Qué se mide**: módulos, parámetros (etiqueta, unidad, decimales, rango de carga, si se grafica, de dónde sale) y métricas compuestas. ⚠ `rangoDeCarga` es la validación con la que se **guardan** consultas: lo lee `consulta.schema.ts`. Ver **nota técnica 50** |
| **`medicionesDesdeConsultas`**, `columnasConsulta` | `src/lib/parametros/mediciones.ts` | ⚠⚠ **El ÚNICO lugar que sabe que los valores salen de columnas de `consultas`.** Convierte filas en mediciones genéricas y dice qué columnas hay que pedir. El día que haya un campo flexible, se cambia acá y en ningún otro lado |
| **`armarMetricas`**, `metricasConDatos`, `resolverMetrica`, `agruparPorModulo`, `medicionesDeMetrica`, `resumenSerie` | `src/lib/parametros/metricas.ts` | Qué se grafica y cómo se elige. **Reciben el catálogo por argumento**, no lo importan: mañana se les pasa el de cada profesional |
| `formatValor`, `formatCambio` | `src/lib/parametros/formato.ts` | Un valor con los decimales de su parámetro, coma decimal y unidad |
| **`MONEDA`**, `formatMoneda`, `parseImporte`, `importeParaInput`, `IMPORTE_MAXIMO` | `src/lib/finanzas/moneda.ts` | La moneda como **dato** en un solo lugar, y el ida y vuelta entre un importe y su texto. Neutro y puro. ⚠ **Sin aritmética de importes en JS:** las sumas van en la base. Ver **nota técnica 55** |
| `importeSchema`, `servicioSchema` | `src/lib/validations/servicio.schema.ts` | Texto → importe válido, con mensajes claros. Lo usan el formulario y la acción de servidor; manda la del servidor. Desde la rama de cobros, `importeSchema` sale de la fábrica de abajo |
| **`crearImporteSchema`**, `crearImporteOpcionalSchema` | `src/lib/validations/importe.schema.ts` | **Fábrica** de validaciones para un importe tipeado: recibe cómo se nombra ("El precio", "Lo que paga el paciente") y si admite cero. Un solo criterio de lectura y un solo juego de mensajes para servicios y cobros. La opcional devuelve vacío como "no se sabe" |
| `cobroSchema`, `motivoAnulacionSchema`, `esDiaDeCajaValido` | `src/lib/validations/cobro.schema.ts` | La validación del formulario de cobro y del motivo de anulación, con los mismos límites que las tablas. ⚠ Es para dar mensajes claros: **la que decide es la base**. `esDiaDeCajaValido` también valida el día pedido por URL en la caja |
| `cajaDelDiaSchema`, `cuentaPacienteSchema`, `resumenCuentaSchema`, `estadoCobroTurnoSchema`, `deudasConsultorioSchema` | `src/lib/validations/caja.schema.ts`, `cuenta.schema.ts` y `deudas.schema.ts` | Comprueban en el servidor la forma de lo que devuelve cada función de Finanzas, antes de pasarlo a la pantalla. Mismo criterio que Estadísticas (nota 46) |
| `cargoSchema`, **`problemasCargo`**, `pagaAlgoAhora`, `pagoSchema`, `motivoAnulacionSchema` | `src/lib/validations/cobro.schema.ts` | La validación de la atención y del pago. ⚠ Las reglas que **cruzan campos** viven en `problemasCargo`, una función aparte que llaman el schema y el formulario: en Zod 4 un refinamiento de objeto no corre mientras algún campo tiene error (nota 58) |
| **`restarImportesParaMostrar`** | `src/lib/finanzas/moneda.ts` | ⚠ La **única** resta de importes fuera de la base: el "Queda debiendo" del formulario de cobro, antes de guardar. En centavos enteros y solo para mostrar. **No agregar otra** (nota 58) |
| **`MEDIOS_PAGO`**, `esMedioPago` | `src/lib/finanzas/medios-pago.ts` | Los medios de pago que se ofrecen, **como dato**. Se guarda el mismo texto que se muestra, copiado en cada cobro: cambiar la lista no cambia lo ya registrado |
| **`FINANCIADOR`** | `src/lib/finanzas/financiador.ts` | Cómo se le nombra al usuario el tercero que paga. ⚠ El **único** lugar donde está escrito "obra social": en el código, los tipos y la base se llama "financiador" |
| **`mensajeErrorFinanzas`**, `MENSAJE_FINANZAS` | `src/lib/finanzas/errores.ts` | De la **clave** con la que rechaza una función de Finanzas (`finanzas.algo`) al texto para el usuario. Un solo lugar para los textos; los reusa la validación para que el mismo problema diga lo mismo lo detecte quien lo detecte. Ver **nota técnica 56** |
| `CobroForm`, `CobroDialog`, `BotonCobrar` | `src/components/finanzas/cobro-form.tsx` y `cobro-dialog.tsx` | El formulario de cobro **sin diálogo** (lo usa el modal del turno, por intercambio de vista), el diálogo que lo envuelve (con un paso de búsqueda si no hay paciente) y el botón que lo abre desde una página de servidor |
| `PagoForm`, `PagoDialog` | `src/components/finanzas/pago-form.tsx` y `pago-dialog.tsx` | El pago de una atención que debe, con el mismo reparto: el formulario solo (turnero) y el diálogo (cuenta del paciente y "Sin cobrar" de la caja). Lee lo que se debe **al abrir**, con `datosParaPago` |
| `DialogoAnular`, `BotonAnular` | `src/components/finanzas/dialogo-anular.tsx` | La confirmación de anular con motivo obligatorio, compartida por la caja y la cuenta |
| `SelectorMedioPago` | `src/components/finanzas/selector-medio-pago.tsx` | La fila de medios de pago, sin ninguno marcado. La comparten el cobro y el pago |
| `SeccionCaja`, `SeccionDeudas`, `SeccionServicios` | `src/components/finanzas/seccion-*.tsx` | El contenido de cada pestaña de `/finanzas`: componentes **de servidor** que cargan solo sus datos. El marco lo dibuja la página |
| `FinanzasNav` | `src/components/finanzas/finanzas-nav.tsx` | Las pestañas Caja / Deudas / Servicios, con enlaces a `/finanzas` y a `?seccion=`. Componente de cliente: lee los permisos del contexto para mostrar "Deudas" solo a quien puede entrar |
| **`navItemVisible`** | `src/constants/nav-items.ts` | ¿Se muestra este ítem del menú? Acepta un permiso o una lista (alcanza con uno); con lista vacía, no |
| `LeyendaGrafico`, `GraficoSoloImpresion` y los estilos comunes | `src/components/shared/grafico-comun.tsx` | Lo que comparten los gráficos de Estadísticas y de Métricas: ticks, tooltip, leyenda en HTML, y el envoltorio, tamaño y escalado del gráfico que solo se imprime (nota 48) |
| `ControlSegmentado` | `src/components/shared/control-segmentado.tsx` | Dos o tres opciones cortas y excluyentes (Día / Semana / Mes). Sin estado propio: el valor lo decide quien lo usa. Dos tamaños: el normal y el táctil, de 40 px de alto. Lo usa el turnero en el celular; ⚠ Estadísticas todavía dibuja el suyo a mano y puede adoptarlo. |
| `BotonImprimir` | `src/components/shared/boton-imprimir.tsx` | El botón "Imprimir" de las páginas imprimibles. Solo llama a la impresión del navegador; qué sale en el papel lo decide cada página |
| **`useBloquesEstadisticas`** | `src/hooks/use-bloques-estadisticas.ts` | Qué bloques de `/estadisticas` están ocultos, en `localStorage`. Lo usan el menú "Personalizar", el envoltorio `BloqueVisible` y el aviso de "no hay bloques visibles": los tres leen el mismo almacén, sin Context. Ver **nota técnica 49** |
| **`sanitizarTextoBusqueda`** | `src/lib/validations/shared.ts` | Criterio ÚNICO para meter el `?q=` de una búsqueda dentro de un `ilike`: `trim` → `slice(maxLen)` → escape de `%`, `_` y `\`. ⚠ **El escapado va DESPUÉS del recorte de longitud**: al revés, el corte puede partir al medio un par `\%` y dejar un backslash colgado. Lo usan los **4** buscadores por nombre/DNI (`/pacientes`, `GET /api/pacientes`, `/pedidos`, `/certificados`). ⚠ El resultado es para el **patrón**, no para la UI: el texto escapado no vuelve a pantalla (los llamadores mantienen el `q` crudo aparte), y no sirve para un `eq`/`in`/`fts` |
| `BotonCrearConPermiso` | `src/components/shared/boton-crear-con-permiso.tsx` | Botón de acción que se **deshabilita** (en vez de rebotar contra `/sin-acceso`) cuando falta el permiso. Client Component: lee del `PermisosProvider`, así que sirve en páginas Server que **no** consultan `profiles`, sin agregarles una query. Es **solo UX** — la autorización real la hacen la página destino y el endpoint |

---

## Notas y deuda técnica

1. **Hooks:** los 4 stubs (`use-auth`, `use-pacientes`, `use-role`, `use-turnos`) se
   **eliminaron** en la tanda de reproducibilidad; la lógica vive en Server
   Components/Actions. Queda solo `use-view-mode.ts`, que tiene lógica real (preferencia
   mosaico/lista en localStorage).
2. **Permisos legacy:** `puede_ver_historias` / `puede_editar_agenda` (Bloque 2) fueron
   reemplazados por los granulares; siguen en la tabla por compatibilidad.
3. **`profiles.matricula`** (TEXT) deprecada → usar `matriculas` (JSONB).
4. **`proxy.ts` es el middleware** en esta versión de Next (función `proxy()` + `config.matcher`).
   **No crear `middleware.ts`.** Para rutas públicas, editar `publicRoutes` en `proxy.ts`.
5. **Admin client para permisos:** el médico actualiza permisos del asistente vía
   `admin.ts` (bypass RLS), porque `profiles_update_own` solo permite el perfil propio.
6. **✅ Esquema sin migración fuente — RESUELTO (migración 030) y consolidado en el
   baseline (2026-08-22).** `consultas`, `notificaciones`, las columnas de Bloque 4 de
   `turnos` y `profiles.titulo/matriculas/logo_url` ya tenían su `CREATE` versionado desde
   la 030, pero la **SECUENCIA** seguía sin correr desde una base vacía: **SEIS** migraciones
   —**013, 014, 015, 022, 025 y 029**— referencian **DOS** tablas que recién se crean en la
   **030** (`consultas` en las seis, `notificaciones` en la 029), así que el set desde cero
   fallaba en la **013**, en `ALTER TABLE public.consultas ENABLE ROW LEVEL SECURITY`.
   ⚠ El texto anterior de esta nota decía **cinco** migraciones y **una** tabla: era falso, y
   el mismo error estaba copiado en `schema.sql`. Los dos se corrigieron.
   **Hoy el punto de partida es `supabase/migrations/000_baseline.sql`** — ver la sección
   *Documentación del proyecto*.
7. **Migraciones nuevas: numerar desde 056.** El historial archivado llega hasta la `047`, y la
   **`048`** (drop de `turnos.color`, aplicada el 2026-08-25) vive suelta en
   `supabase/migrations/`, al lado del baseline. Su
   numeración **no se reinicia ni se renumera**. Una migración nueva va en
   `supabase/migrations/` (al lado del baseline, **no** dentro de `_historico/`) y sigue la
   cuenta: `056`, `057`… El orden efectivo para un entorno nuevo es `000_baseline.sql` y
   después las que se hayan agregado — ⚠ **la 048 NO**: su efecto ya está incorporado al
   baseline, que refleja el estado de producción.
   **La `049` SÍ** (función `estadisticas_consultorio`, aplicada el 2026-12-14): es posterior
   al baseline y el baseline no la incluye. **La `050` también** (RLS y privilegios de
   `profiles`, aplicada en diciembre de 2026). **Y la `051`** (inmutabilidad en la base,
   aplicada el 2026-12-21), **la `052`** (Finanzas: permisos y servicios) **y la `053`**
   (Finanzas: cobros y caja del día) **y la `054`** (quitar privilegios sin uso), las tres
   aplicadas el 2026-12-28. **Y la `055`** (Finanzas: deudas y cuenta del paciente),
   aplicada el 2026-12-29. Un entorno nuevo es baseline + 049 + 050 + 051 + 052 + 053 +
   054 + 055. ⚠ La 054 **requiere Postgres 17** (nota técnica 57).
8. **Migración 025 (seguridad):** `verificar_documento` ya **no expone** DNI completo ni
   contenido clínico (devuelve DNI enmascarado, fija `search_path`, y solo `service_role`
   puede ejecutarla); se dropearon dos RLS huérfanas en `consultas` que salteaban los
   permisos, el `DELETE` de `pedidos`/`certificados` (solo se anulan) y `log_turno_cambio`
   fija `search_path`.
9. **Migración 026 (Storage):** crea el bucket privado `estudios` (10 MB, MIME
   pdf/jpeg/png/webp) y sus 4 políticas RLS sobre `storage.objects`, aisladas por tenant
   comparando el **primer segmento** del path (`storage.foldername(name)[1]` = `medico_id`)
   contra `get_medico_id()` y atadas a `ver_historia_clinica` (el `DELETE` además exige rol
   médico). Endurece las 4 políticas de la tabla `estudios` (antes cualquier asistente del
   tenant accedía; ahora exigen `check_permiso('ver_historia_clinica')`, mismo hueco que tenía
   `consultas` antes de la 025). Reconstruida en `schema.sql` → sección STORAGE.
10. **Migraciones 027–028 (Persistencia de PDFs):** la **027** crea el bucket privado
    `documentos` (5 MB, solo `application/pdf`) con 3 políticas por tenant sobre
    `storage.objects` — select (`ver_pedidos` OR `ver_certificados`), insert/update
    (`crear_pedidos` OR `crear_certificados`) — y **sin DELETE a propósito** (los documentos
    no se borran, regla 5). La **028** agrega `emisor_snapshot JSONB` (nullable) a `pedidos` y
    `certificados` (no a `recetas`). Ambas reconstruidas en `schema.sql`. La limpieza de datos
    de prueba vive en `LIMPIEZA-documentos-prueba.sql` (raíz, **fuera** de
    `supabase/migrations/`, un solo uso). **Aprendizaje operativo:** los objetos de Storage
    **no** se borran por SQL directo (el trigger `storage.protect_delete` bloquea
    `DELETE FROM storage.objects`); se borran por la API de Storage o el Dashboard.
11. **`NEXT_PUBLIC_SITE_URL` (requerida en producción):** URL base de los QR de verificación
    de documentos. Antes se derivaba del header `Host` (que el cliente controla); con PDFs
    congelados un `Host` falsificado grabaría un QR **envenenado permanente**, así que la env
    var tiene **prioridad** y el header quedó solo como fallback (ver `getBaseUrl` en
    `src/lib/pdf/documentos.ts`). Configurada en Vercel (production/preview/development) y en
    `.env.example` / `.env.local`. Prod: `https://amauta-salud.vercel.app`.
    ✅ **Desde 2026-08-25 `getBaseUrl` es la fuente ÚNICA, y su firma es ESTRUCTURAL** — el QR de
    pantalla también pasa por ahí. Ver **nota técnica 36**.
12. **Migración 029 (drift de RLS):** las políticas de la base habían sido modificadas **a
    mano** hacia versiones más permisivas que las migraciones fuente. Como Supabase expone las
    tablas por **PostgREST**, un asistente podía escribir directo salteando la app. La 029
    restauró el chequeo de rol médico en `recetas` (insert/update/delete), `evoluciones`
    (update/delete) e `historia_delete` — el más grave, porque un asistente podía **borrar
    historias clínicas** que la Ley 26.529 obliga a conservar —, todas normalizadas a
    `TO authenticated`. Además: migró el trigger `consultas_updated_at` de
    `update_updated_at_column()` a `set_updated_at()` y dropeó la duplicada (era la única
    SECURITY INVOKER sin `search_path` fijo); dropeó `get_user_role()` **sin argumentos**
    (huérfana; se conserva la de `user_id uuid`); dropeó la política duplicada
    `"Medicos ven sus propias notificaciones"`; y corrigió el DEFAULT de `profiles.role`, que
    era `'secretario'` y **violaba su propio CHECK**.
13. **Migración 030 (objetos huérfanos):** versionó lo que existía en la base sin `CREATE`:
    tablas `consultas` y `notificaciones` completas, columnas `turnos.categoria/origen/
    consulta_id` + sus 3 CHECK, y `profiles.titulo/matriculas/logo_url`. Idempotente. Ver la
    limitación de orden en la nota 6.
14. **Difusión: permisiva a propósito.** Las 4 políticas de `difusion_posts` validan **solo el
    tenant**: cualquier asistente vinculado puede ver, crear, **editar y eliminar** posts. Es
    una **decisión de producto**, no un descuido: los posts son comunicación del consultorio,
    no datos clínicos, y `src/app/api/difusion/[id]/route.ts` (PATCH y DELETE) ya valida solo
    la pertenencia al tenant. Por eso la 029 **no** tocó difusión. Restringirlo en el futuro
    requeriría un permiso granular de difusión (hoy no existe).
15. **Migración 031 — Rate limiting persistente (`src/lib/rate-limit.ts`).** El rate limiter
    vivía en un `Map` en la **memoria del proceso**; en Vercel serverless cada request cae en
    una instancia distinta y las lambdas se reciclan, así que los contadores no se compartían y
    **el login no tenía protección real de fuerza bruta**. Ahora el conteo vive en la tabla
    `public.rate_limits` y se incrementa de forma atómica vía la función `check_rate_limit`
    (RLS de la tabla activa **sin políticas**; EXECUTE solo `service_role`/`postgres` — ver
    `schema.sql` → sección RATE LIMITING). El módulo la llama con el **admin client** (el login
    ocurre sin sesión). **Fail-open:** si la RPC falla o tarda >2s (`AbortSignal.timeout`), se
    **permite** el request y se loguea — si esa tabla no responde, la auth tampoco, así que
    fail-closed convertiría un problema puntual en una caída total del login. La interfaz
    (`rateLimit`/`rateLimitAction`) es **async**; migrar a Redis a futuro sería reescribir solo
    ese módulo, sin tocar a los ~25 llamadores.
    **Límites por endpoint:** login **5/min** por IP+email (`login:<ip>:<email>`), registro
    **3/min** por IP (`registro:<ip>`), `/verificar/[codigo]` **30/min** por IP
    (`verificar:<ip>`). Las rutas API autenticadas conservan sus límites por `user.id`. La
    **limpieza** de ventanas viejas (`DELETE ... WHERE window_start < now() - 1h`) se sumó al
    cron `api/cron/recordatorios`, aislada. El mismo cron corrigió la comparación del
    `CRON_SECRET` a tiempo constante (`crypto.timingSafeEqual`).
16. **Difusión por email — dependencia operativa de env vars (Resend).**
    - **`RESEND_API_KEY` (requerida para enviar):** sin ella el envío de difusión no funciona;
      el resto de la app sí. ⚠ **El cliente de Resend se instancia de forma PEREZOSA** (en el
      primer envío, vía `getResendClient()` memoizado en `lib/email/resend.ts`), y la key
      faltante se reporta como `{ ok: false, error }` de `sendEmail` — o sea, queda registrada
      **por destinatario** en `difusion_envios`, igual que cualquier otro error de envío.
      **No se puede volver a un throw de nivel superior:** así estaba antes y **rompía el
      build**. `next build` importa el módulo al recolectar los datos de
      `/api/difusion/enviar`, así que sin la env var el build entero fallaba con
      *"Failed to collect page data for /api/difusion/enviar"* — un deploy real se cayó por
      esto. Reproducido y verificado el 2026-07-27: con el código viejo el build sin key falla;
      con el actual, pasa (exit 0).
    - **`RESEND_FROM` (opcional):** dirección remitente; si no está, cae a
      `onboarding@resend.dev`, el **sandbox** de Resend. En sandbox Resend **solo entrega a la
      casilla dueña de la cuenta**, así que el envío real a los emails de los pacientes requiere
      **verificar un dominio** en Resend (registros DNS) y setear `RESEND_FROM` con una dirección
      de ese dominio. Hasta entonces el flujo es probable de punta a punta, pero no llega a los
      pacientes.
    - Ritmo de envío: secuencial con pausa de 600 ms (~2/s, el rate del API de Resend) y tope
      diario de 100 (ver regla de negocio 12). El endpoint declara `runtime = 'nodejs'` porque el
      SDK de Resend no corre en Edge.
    - Ambas están documentadas en `.env.example` (`RESEND_API_KEY` activa con placeholder,
      `RESEND_FROM` comentada por ser opcional) y en `README.md` → Variables de entorno.
17. **CSP — dos cabeceras, y dos permisos que NO son residuo.** Hoy conviven a propósito la
    **CSP de enforcement** de `next.config.ts` (el piso real, endurecido en la Fase 1a) y la
    **`Content-Security-Policy-Report-Only`** con nonce por request de `src/proxy.ts` (el ensayo
    de la Fase 1b, que no bloquea nada). Antes de "limpiar" cualquiera de las dos:
    - **`font-src data:` es NECESARIO** — FullCalendar embebe su fuente de íconos `fcicons` como
      data-URI; quitarlo rompe los íconos del turnero (ya pasó en producción).
    - **`style-src 'unsafe-inline'` es IRREDUCTIBLE** con las librerías actuales: Radix (y
      Sonner, FullCalendar) escriben **atributos `style=""`** para posicionar popovers, selects y
      diálogos, y **los nonces no aplican a atributos** `style` (solo a elementos
      `<style>`/`<script>`). No intentar sacarlo.
    - ⚠⚠ **LA FASE 2 ESTÁ CONGELADA, Y LA BLOQUEAN DOS COSAS INDEPENDIENTES — no una.**
      Medición del 2026-08-25 contra producción y contra local. **No activar el enforcement
      endurecido**; la CSP permisiva actual sigue vigente y sigue protegiendo, y la endurecida
      sigue en **report-only**.
      1. **El nonce se pierde entre el middleware y el renderizador, EN LA PLATAFORMA.** El
         código del proyecto es correcto. Medido: una **ruta dinámica** con `next start`
         **local** da **16 de 16** scripts nonceados; **esa misma ruta en producción** da **16
         scripts y CERO** con nonce. **Descartado que sea caché** (la respuesta llegó con fallo
         de caché explícito y edad cero: generada en el momento) y **descartado que sea el
         target de build** (se compiló con salida standalone y sin ella, y el HTML salió
         **idéntico byte por byte** en las dos rutas probadas). Turbopack ya estaba descartado.
      2. **`/login` y `/registro` se PRERENDERIZAN en build time, así que NUNCA van a recibir
         nonce.** Un documento congelado en build no puede llevar un valor que se genera por
         request: **no es un fallo de plataforma, es por diseño.**
      ⚠ **El segundo NO es un sub-pendiente del primero, y la documentación decía lo contrario.**
      Aunque la plataforma se arreglara mañana, esas dos rutas seguirían sin nonce, y con
      `'strict-dynamic'` activo el navegador **ignora `'self'`** → sus scripts quedarían
      **bloqueados**. `/login` es la **puerta de entrada de la app**: activar el enforcement hoy
      la dejaría **inaccesible**. Detalle en `PENDIENTES.md` → Bloque B.
18. **Fechas: en el servidor se formatea SIEMPRE con `formatFechaAR`, nunca con `format()` a
    secas.** `src/lib/utils/format-date.ts` expone `formatFechaAR(fecha, patron)` —
    `formatInTimeZone` de **`date-fns-tz`** fijando `TZ_AR = 'America/Argentina/Buenos_Aires'` —
    y acepta un string ISO o un `Date`.
    - **Por qué existe (bug real, no precaución teórica):** `format()` de date-fns y
      `toLocaleString()` renderizan en la zona horaria **del runtime**, y en **Vercel el runtime
      es UTC**. Todo lo formateado en Server Components y Route Handlers salía **+3 h**; y como
      el mismo instante alimenta día y hora, un **turno nocturno se mostraba en el día
      equivocado** (un turno de las 22:30 ART figuraba al día siguiente, 01:30). ⚠ **Es
      invisible en dev:** con la máquina en UTC-3 se ve bien; para reproducirlo hay que ir al
      deploy o forzar `TZ=UTC`.
    - **El parseo NUNCA fue el problema:** PostgREST serializa los `timestamptz` como ISO **con
      offset**, así que `new Date(...)` siempre construyó el instante correcto. Lo que hay que
      fijar es la zona **de salida**. Por eso el helper recibe el **string ISO original** y no un
      `Date` ya parseado — no agregar `new Date()` intermedios al llamarlo.
    - **Alcance:** aplica a **server-side**. En Client Components el navegador ya está en la zona
      del usuario, y ahí sí se usa `format()`/`toLocaleString()` (turnero, `turno-form`, etc.).
    - ✅ **UNIFICADO (Grupo 4, 2026-08-16): `src/lib/utils/format-date.ts` es la casa ÚNICA del
      formateo de fechas.** Antes convivían **seis** implementaciones (este canon + 5 duplicados en
      `lib/utils.ts`, las dos plantillas PDF y `/verificar`), cinco de ellas sin zona fija. Hoy el
      archivo expone tres funciones de **formateo** y **no hay ninguna otra** (más el **par**
      `parseFechaHoraAR` / `formatParaInputAR`, que convierten entre instante y hora de pared para
      los `<input>` de fecha — ver **nota técnica 25**):
      - **`formatFechaAR(fecha, patron)`** — el **motor**. Fija `TZ_AR` y **lanza** ante una entrada
        inválida.
      - **`formatFecha(fecha, patron = 'd MMM yyyy')`** y **`formatFechaLarga(fecha)`** — wrappers
        finos sobre el motor **con `try/catch` que degrada al string crudo**. El catch va acá y **no**
        en `formatFechaAR`: sus llamadores nunca tragaron errores, y uno de los wrappers sirve a la
        ruta **pública** `/verificar`, donde un dato degenerado no debe ser un 500.
      ⚠ **La afirmación anterior de esta nota era FALSA:** decía que los wrappers "solo reciben
      columnas `DATE`". `difusion-preview.tsx` les pasa un **`timestamptz`** (`post.updated_at`) — y
      con la unificación eso ya no importa, porque los wrappers fijan zona igual que el motor.
      ⚠ **No escribir un helper de fecha nuevo en otro archivo** ni llamar a `format()` de date-fns o
      `toLocaleDateString()` directamente desde el servidor.
      ⚠ **Y la regla se hizo cumplir:** existía `src/lib/utils/fecha-input.ts` (`reformatDateForInput`),
      un helper de fecha fuera de este archivo que convertía con `getTimezoneOffset()` — o sea, en la
      zona del **NAVEGADOR**, no en `TZ_AR`. Mientras existió, "casa única" era **falso**. Se
      **eliminó** al unificar la zona del turnero; su reemplazo es `formatParaInputAR`, acá adentro.
      Hoy `src/lib/utils/` tiene **cuatro** archivos: `cn.ts`, `format-date.ts`,
      `verificar-permiso.ts` y, desde el 2026-12-21, `dias-calendario.ts`.
      ⚠ **`dias-calendario.ts` no rompe la regla, y hay que mantenerlo así:** hace cuentas con
      días de calendario ("YYYY-MM-DD"), que no tienen zona, y para todo lo que sí la tiene
      (pasar un día a un instante, armar un texto) llama a `format-date.ts`. La regla sigue
      siendo la misma: **nada formatea ni convierte zonas fuera de `format-date.ts`**.
19. **Notificaciones: el badge y la página derivan de UNA fuente compartida — no agregar una query
    suelta.** Todo lo "pendiente de leer" se normaliza a `ItemPendiente`
    (`src/types/notificacion.ts`) en `src/app/(app)/notificaciones/actions.ts`, y **la tabla
    `notificaciones` se lee en un único lugar** (`leerNotificacionesSistema`, privada), con dos
    wrappers por contexto: `obtenerItemsPagina()` (página: solicitudes + avisos, **historial
    completo**) y `obtenerNotificacionesNoLeidas()` (badge: **solo no leídos**). El bug que esto
    cierra fue precisamente que cada lado definiera su propio universo por su cuenta: el badge
    contaba solicitudes + mensajes y la página leía la tabla, así que un aviso de "turno agendado"
    salía en la lista pero no en el número. **Si aparece un `tipo` nuevo de notificación, entra por
    ahí y lo ven los dos; no sumar una query aparte en el layout ni en la página.**
    - **Alcance por rol:** los avisos del sistema **solo los lee el médico**. La RLS
      `notificaciones_select` es `medico_id = auth.uid()` (no `get_medico_id()`), así que para un
      asistente la consulta devolvería siempre vacío — un resultado engañoso, indistinguible de "no
      hay avisos". Por eso `leerNotificacionesSistema` **corta con `[]` si el rol no es médico**,
      antes de tocar la tabla, y el `(app)/layout.tsx` ni siquiera la invoca para asistentes. El
      chequeo va en la función y no solo en el llamador porque se exporta desde un archivo
      `'use server'`: es invocable por cualquier cliente autenticado.
    - ⚠ **Ningún sumando del badge se SIEMBRA en `useState` con una prop.** Los avisos del sistema se
      leen **directo de la prop**; los mensajes se **derivan en cada render** de la prop mergeada por
      id con lo que llegó por Realtime (`mensajesRealtime`), y solo eso último vive en estado. La
      regla es: **el estado local guarda únicamente lo que el servidor todavía no sabe**. Sembrar la
      prop en un `useState` fue exactamente el bug de la 1B-parte-2 — el badge se quedaba pegado al
      valor del montaje y **no bajaba al leer**, porque `router.refresh()`/`revalidatePath` no pisan
      el estado de un componente que **no se remonta**.
    - El **marcado de leído** corre en un **efecto de cliente**
      (`components/notificaciones/marcar-leidas.tsx`), no en el render de la página: la action llama
      `revalidatePath`, **no soportado durante el render**.
    - ⚠ **`mensajes_lecturas` no tiene política de UPDATE.** Los upserts sobre esa tabla van con
      **`ignoreDuplicates: true`** (`ON CONFLICT DO NOTHING`); con el default (`DO UPDATE`) marcar
      dos veces el mismo mensaje grupal **falla por RLS**. Además no hay nada que actualizar: la fila
      es solo la PK `(mensaje_id, user_id)`.
20. **El modal del hilo se DERIVA de la URL — no volver a sembrarlo en `useState`.** En
    `src/components/mensajes/bandeja.tsx` el hilo abierto sale de
    `useSearchParams().get('hilo')` **durante el render**, y **con ese id alcanza para abrir el
    modal**. **No hay estado ni setter para el modal**, y `(app)/mensajes/page.tsx` **no** pasa el
    param como prop.
    - **Por qué (bug real, no precaución):** antes el hilo abierto se calculaba en un
      **inicializador perezoso de `useState`**, que corre **una sola vez al montar**. Al clickear un
      mensaje en la campanita se navega a `/mensajes?hilo=X`, pero si `Bandeja` **ya está montada**
      React la reconcilia sin remontarla: el prop nuevo llegaba y el estado **no** se recalculaba, así
      que el modal **solo abría tras F5**. Mismo error de fondo que la nota 19.
    - **Una sola fuente de verdad.** No agregar un fallback tipo `searchParams.get('hilo') ?? prop`:
      al cerrar, la URL pierde el param **al instante** pero la prop del servidor todavía trae el id
      viejo, así que el fallback **reabre el modal solo**. Por la misma razón el clic **dentro de la
      bandeja** también abre por URL: un solo camino, no dos mecanismos.
    - **Se usa la History API (`window.history.pushState/replaceState`), no `router.push/replace`.**
      Next las integra con el router y **sincronizan `useSearchParams`**
      (`node_modules/next/dist/docs/01-app/02-guides/single-page-applications.md`). Con `router.*` cada
      apertura y cierre dispararía un **round-trip RSC** (la page re-ejecuta auth + `obtenerBandeja` +
      `obtenerUsuariosTenant`) y, como `useSearchParams` recién cambia cuando la navegación
      *commitea*, el modal quedaría **esperando al servidor**: el clic se siente muerto. `push` al
      abrir (el botón atrás cierra el modal), `replace` al cerrar (no ensucia el historial).
    - **Hidratación:** `useSearchParams()` solo fuerza render en cliente si la ruta es
      **prerenderizada**; `/mensajes` es **dinámica** (auth por cookies) —sale como `ƒ` en el build—,
      así que el hook ya tiene el param en el render del servidor, el primer render del cliente
      coincide y **no hace falta un `<Suspense>`**. Si alguna vez esa ruta se volviera estática, esto
      hay que revisarlo.
    - ✅ **El modal abre por ID, no por objeto (tanda de mensajería, 2026-08-22).** `HiloModal`
      recibe **`hiloId` (requerido)** y **`mensajeRaiz` (opcional)**, y resuelve el hilo por su
      cuenta con `obtenerHilo`. La búsqueda en la lista cargada **sobrevive como ATAJO DE PINTADO**
      —siembra la primera burbuja y el encabezado para que el caso común no pierda el contenido
      inmediato—, pero **ya no es la condición de apertura**.
      ⚠ **La limitación que esta nota describía antes era doblemente falsa** y quedó cerrada: decía
      que el hilo se buscaba entre los threads cargados y que `obtenerBandeja()` tenía `.limit(100)`,
      así que un hilo más viejo **no abría**. El tope de 100 lo reemplazó la **paginación** (nota 30)
      y hoy abre **cualquier hilo del tenant**.
    - **Tres estados nuevos, y un texto ÚNICO para los fallos.** El modal modela **cargando**,
      **conversación no disponible** y **error de red**. ⚠ *"No existe"*, *"se borró"* y *"no tenés
      permiso"* se muestran **con el mismo texto**, deliberadamente: `obtenerHilo` ya responde el
      mismo `NO_ENCONTRADO` para los tres (id inválido incluido) para que nadie **enumere ids**
      probándolos desde la URL, y distinguirlos en el cliente tiraría abajo esa propiedad. Solo el
      **error de red** se distingue —no depende del id pedido— y es el único **reintentable**.
      El `?hilo=` con basura **no se valida en el cliente**: se manda tal cual y cae en "no
      disponible" (un segundo validador podría divergir del de la action); el param se limpia al
      **cerrar**, que es el camino que ya existía.
    - **El hilo traído por id NO se agrega a la lista.** La bandeja ordena por actividad reciente:
      insertarlo lo dejaría mezclado entre los nuevos, o al fondo y por lo tanto invisible igual.
      Se abre el modal y nada más. *(Si el usuario **responde** ahí, el hilo sube por el trigger de
      la nota 30 y entra a la lista por la puerta normal: ya no es un hilo viejo.)*
21. **La API imperativa de FullCalendar NO se llama en forma síncrona desde un `useEffect` — se
    difiere a `queueMicrotask`.** `api.changeView()` (y en general cualquier método de FullCalendar que
    haga un flush interno) usa **`flushSync`** por dentro. Llamarlo derecho desde el cuerpo de un
    efecto puede caer **mientras React todavía está renderizando**, y React avisa con
    *"flushSync was called from inside a lifecycle method. React cannot flush when React is already
    rendering."*.
    - **Bug real, no precaución:** apareció en `calendar-view.tsx` al migrar `useIsMobile` a
      `useSyncExternalStore` (serie "lint a 0", 2026-08-06). Con el `useState + useEffect` anterior el
      flush caía en un momento seguro por casualidad; con la semántica de scheduling de
      `useSyncExternalStore` dejó de caer ahí. Es warning de **desarrollo** —la vista cambiaba igual—,
      pero es una llamada síncrona en un momento que React marca como incorrecto.
    - **El patrón:** calcular el objetivo en el cuerpo del efecto, y **diferir la llamada**:
      ```ts
      let cancelled = false
      queueMicrotask(() => {
        if (cancelled) return
        const api = calendarRef.current?.getApi()
        if (!api) return
        if (api.view.type !== targetView) api.changeView(targetView)
      })
      return () => { cancelled = true }
      ```
      El flag de cancelación en el cleanup evita actuar sobre un calendario ya desmontado (o pisar con
      un objetivo viejo si la dependencia cambió otra vez). ⚠ **`queueMicrotask`, no `setTimeout`:** el
      microtask corre en el **mismo tick**, apenas React termina, así que no hay frame de demora ni
      parpadeo. Y el `getApi()` va **adentro** del microtask, para leer el estado del calendario en el
      momento real de la llamada.
    - **Alcance:** aplica a **toda** llamada imperativa desde un efecto. Las de
      `handleEventDrop`/`handleEventResize`/`refreshAction` corren en **handlers de evento** —fuera del
      render— y no necesitan esto. El inventario de las que quedan (y cuál mirar primero si el warning
      reaparece) está en `PENDIENTES.md` → "Prolijidad del turnero".
22. **El turno de la agenda se crea SOLO al finalizar la consulta, nunca desde un borrador.** Un
    borrador es **provisorio**: su `proximo_turno_sugerido` es una **intención**, no un turno. Hasta
    el Grupo 1 (2026-08-08), **guardar un borrador metía un turno real en la agenda** — ése era el bug
    de raíz. Los dos endpoints que lo crean son `POST /api/consultas` y `PATCH /api/consultas/[id]`.
    - **PATCH:** la condición es la **transición** a finalizada (`requiereFinalizar`, derivada del
      body). **No hace falta comparar contra el estado anterior:** la guarda de inmutabilidad rechaza
      con **403** toda consulta que ya estuviera finalizada, así que en ese punto `existing.estado`
      **solo puede ser `'borrador'`**. Se chequea igual, como defensa en profundidad, para que aflojar
      esa guarda no reabra el agujero.
    - **POST:** ⚠ **el bloque NO se elimina, se CONDICIONA a `estado === 'finalizada'`.** El
      formulario elige POST/PATCH según **si la consulta existe**, no según si se finaliza, así que
      por el POST pasa el flujo *"cargar y finalizar de una"* — borrar el bloque rompería la
      finalización normal del médico.
    - **La validación de solapamiento va bajo la MISMA condición.** Si el turno no se va a crear, un
      solapamiento no puede rechazar con **409** el guardado de un borrador.
    - **Si el turno falla, la consulta se finaliza igual.** Caso típico: un asistente sin
      `gestionar_turnos` (lo rechaza `turnos_insert`). La respuesta lleva **`turnoAgendado: false` +
      `turnoError`** y la UI avisa con un toast de advertencia **además** del de éxito. Los
      `undefined` los descarta `JSON.stringify`, así que **la respuesta de un guardado de borrador es
      idéntica a la de antes** (`{ data }`) y ningún consumidor se entera. Mismo criterio que el
      insert de la notificación en `api/turnero/route.ts`: el acto principal ya ocurrió, el
      secundario no puede tumbarlo.
    - **Un turno por consulta lo garantiza la BASE** (`turnos_consulta_id_unico`, migración 038). La
      guarda por `consulta_id` que hay en el código pasa por `turnos_select`, así que **depende de
      los permisos de lectura de la agenda** (desde la 039, `ver_turnos` OR `gestionar_turnos`): sin
      ninguno de los dos devuelve `null` aunque el turno exista. El índice no depende de permisos.
    - ⚠ **Lo que NO cambió:** el turno `desde_hc` se sigue insertando con **`paciente_id` y SIN
      `paciente_nombre_libre`** (el dato canónico es el id; duplicar el nombre lo desactualizaría).
      `turno-form.tsx` asume esa forma al precargar el buscador.
      ⚠⚠ **Eso vale SOLO para `origen='desde_hc'`, que es el turno que crea este endpoint. Los
      turnos MANUALES del turnero guardan LOS DOS campos** (corregido el 2026-09-04: la afirmación
      anterior no distinguía los orígenes y por lo tanto era falsa para la mitad de la tabla). Al
      elegir un paciente del dropdown, `turno-form.tsx` hace `form.setValue('paciente_id', p.id)`
      **y** `form.setValue('paciente_nombre_libre', p.nombre_completo)`, y el POST del turnero
      persiste ambos. Verificado contra la base viva: **35 filas `turno_medico`** tienen
      `paciente_id` **y** `paciente_nombre_libre` no nulos, todas con `origen='manual'`.
      Consecuencia práctica: **`paciente_nombre_libre IS NOT NULL` no significa "turno sin paciente
      registrado"**, y el precargado del buscador (`:197`) lee las **dos** fuentes justamente porque
      los dos orígenes guardan cosas distintas.
      ⚠ **Actualizado el 2026-12-11:** el buscador ya **no se precarga** con el nombre. El campo
      muestra al paciente guardado por otra vía (`nombrePacienteGuardado`) y `searchTerm`
      contiene solo lo que tecleó el usuario — ver nota técnica 40.
    - ⚠ **Desde el 2026-12-11 el turno `desde_hc` nace en `pendiente`, NO en `confirmado`.**
      Decisión de producto: `confirmado` significa que alguien confirmó con el paciente, y este
      turno lo agenda el sistema (regla de negocio 15). **Sin backfill.** El chequeo de
      solapamiento previo al insert no cambia: `pendiente` ocupa la franja igual que
      `confirmado`.
      ⚠ **Efecto colateral latente:** el cron de recordatorios selecciona
      `estado = 'pendiente'`, así que estos turnos pasarían a entrar. Hoy no tiene efecto —el
      cron **nunca corrió**— pero hay que resolverlo antes de activarlo: ver `PENDIENTES.md` →
      Bloque A → *Tanda de diciembre de 2026*.
    - **Y dura 30 minutos** (`DURACION_TURNO_CONTROL_MS`, desde el 2026-12-08; antes 10). Con una
      franja más larga, el **409** por solapamiento al finalizar es más probable que antes.
23. **"Franja ocupada" se pregunta en UN solo lugar: `buscarSolapamientos` de
    `src/lib/agenda/solapamiento.ts`. No escribir una query de solapamiento nueva.** Antes el
    criterio vivía **duplicado en 12 queries repartidas por 6 endpoints**, con tres criterios
    distintos de `estado` y tres de `categoria` conviviendo en la misma app.
    - **Qué exporta:** `buscarSolapamientos({ supabase, medicoId, inicio, fin, excluirTurnoId?,
      excluirBloqueoId? })` → `{ hayTurnoSolapado, hayBloqueoSolapado }`, que mira **las dos** tablas
      (`turnos` y `bloqueos_agenda`) en paralelo; los tipos `BuscarSolapamientosArgs` / `Solapamientos`;
      y la constante **`DURACION_TURNO_CONTROL_MS`** (⚠ **no unificar** con `MIN_DURATION_MS` de
      `turno.schema.ts`: aquélla es la duración **mínima válida** de cualquier turno, ésta la
      duración **fija** del turno de control. Desde el 2026-12-08 **ya no coinciden**: el control
      dura **30 min** y el mínimo sigue en **10**).
    - **Los estados que ocupan son una lista de INCLUSIÓN**, derivada de un
      `Record<TurnoEstado, boolean>` exhaustivo: ocupan `pendiente`, `confirmado`, `presente` y
      `pendiente_confirmar`; **no** ocupan `cancelado`, `ausente` y `reprogramado`. ⚠ El `Record` es
      a propósito: si se suma un valor al ENUM, **deja de compilar** hasta que alguien decida si
      ocupa. Antes se usaba `.not(... in ...)`, o sea que **todo estado nuevo ocupaba por default**.
      ⚠ **Ese `Record` ya no vive en `solapamiento.ts`** (desde el 2026-12-11): es
      **`OCUPA_LA_FRANJA`**, en el módulo **neutro** `src/lib/agenda/estados.ts`, junto al helper
      `estadoOcupaFranja(estado)`. `solapamiento.ts` deriva de ahí su lista de inclusión —
      `buscarSolapamientos` **no cambió**: misma firma, mismas queries, mismos estados—, y
      `constants/turno-estados.ts` deriva `apagado` como su negado. **El módulo no lleva imports
      de servidor ni de íconos a propósito**: lo consumen un Route Handler y un Client
      Component, y cualquiera de esos imports arrastraría la dependencia al otro lado.
    - ⚠⚠ **EL PATCH DEL TURNERO DECIDE CON EL ESTADO EFECTIVO** (el del body si vino, el de la
      fila si no). Desde el 2026-12-11 `PATCH /api/turnero/[id]` aplica dos reglas:
      - **R1 — si el estado efectivo NO ocupa la franja, no se chequea solapamiento**, aunque el
        body traiga fechas. Un turno cancelado, ausente o reprogramado se edita y se mueve
        libremente. **El bug que cerró:** el modal manda **siempre** las fechas, así que editar
        la nota de un cancelado cuyo horario ya se había reusado daba **409**.
      - **R2 — si SÍ ocupa, se chequea al tocar el horario (como antes) O al REACTIVAR** (el
        estado pasa de uno que no ocupa a uno que ocupa), con las fechas efectivas y excluyendo
        el propio turno. **El hueco que cerró:** un PATCH con solo `{ estado }` —lo que mandan
        las acciones rápidas del modal— no traía fechas y **no chequeaba nada**: se podía
        "des-cancelar" un turno encima de otro paciente, en silencio.
      - **La reactivación tiene sus propios mensajes 409**: *"No se puede reactivar el turno: el
        horario ya está ocupado por otro turno."* (y su par para bloqueo). Ganan aunque el body
        traiga además fechas, porque reactivar es lo que el usuario intentó. Los mensajes del
        caso "toca horario" no cambiaron.
      - **Costo:** el fetch del turno actual se paga también cuando el body trae un estado que
        ocupa (no hay otra forma de saber si es una reactivación: `pendiente → confirmado` y
        `cancelado → confirmado` traen el mismo body). Pasar a un estado que **no** ocupa no paga
        nada.
      - ⚠ **`POST /api/turnero` NO tiene R1**: chequea solapamiento siempre, aunque el turno se
        cree ya cancelado. Asimetría conocida e inofensiva (nadie crea turnos cancelados);
        anotada en `PENDIENTES.md`.
    - **Nada se pisa con nada:** el chequeo turno-vs-turno **no filtra por `categoria`** — la agenda
      modela la disponibilidad física del médico, así que un `curso` o un turno `personal` ocupan
      igual que un `turno_medico`.
    - **Intervalos semiabiertos:** `fila.fecha_inicio < fin AND fila.fecha_fin > inicio`. Los bordes
      que se tocan **no** solapan (uno que termina 10:00 y otro que empieza 10:00 conviven).
    - **Falla, nunca miente:** cada query chequea su `error` y lo relanza. Antes **8 de las 12**
      lo descartaban, así que un fallo de red dejaba `data` en `undefined` y el endpoint concluía
      **"franja libre"** — un fail-open silencioso. Los llamadores responden 500, que es lo correcto.
    - ⚠ **Corre con el cliente de SESIÓN, así que pasa por RLS** — no es un detalle de
      implementación: es la razón por la que hizo falta la **migración 039**. Con `turnos_select`
      exigiendo solo `ver_turnos`, al asistente con `gestionar_turnos` y sin `ver_turnos` la query le
      devolvía `[]` y el helper daba la franja por **libre**. **Unificar el criterio en un helper NO
      cerró eso** —solo concentró el bug en un lugar en vez de seis—; se cerró en la base.
24. **Tenant y permiso se resuelven con `resolverAcceso` (`src/lib/auth/tenant.ts`). No escribir el
    chequeo a mano en un endpoint nuevo.** Es el canon de todo lo que necesita *"¿de qué médico es
    esta request, y puede hacer esto?"*. Para lo que solo necesita el tenant está `resolverTenant`
    (y `tenantDeProfile`, su variante pura para quien ya leyó el `profile`).
    - **Firma y resultado:** `resolverAcceso(supabase, userId, permiso)` →
      `{ ok: true, tenantMedicoId, role } | { ok: false, motivo: 'sin-perfil' | 'sin-permiso' | 'sin-tenant' }`.
      **UNA sola query**, que proyecta los **12** permisos (proyección FIJA: no se interpola el
      permiso en el `select`).
    - ⚠ **Devuelve un `motivo`, no `null`, y eso es el punto.** Con un `null` que colapsa las tres
      causas, un asistente sin `medico_id` recibía *"Sin permisos para ver estudios"* — un mensaje
      **falso**, porque el permiso lo tenía. El `motivo` deja que cada llamador responda la verdad.
    - **El permiso puede ser UNO o un ARRAY, y el array es OR** (alcanza tener cualquiera). Existe
      para la lectura de la agenda, donde la RLS pide `ver_turnos` OR `gestionar_turnos` desde las
      migraciones 037/039. **No cuesta una query extra**: los permisos ya vienen proyectados.
    - **Criterio FAIL-CLOSED:** `!profile[permiso]`, **nunca `permiso === false`**. Ante un valor
      inesperado deniega en vez de permitir. El **médico no chequea permiso**: acceso total, igual
      que `check_permiso()` en la base.
    - ⚠ **El ORDEN de los chequeos es parte del contrato:** perfil → **permiso** → tenant. Un
      `'sin-tenant'` garantiza que el permiso **ya pasó**, y de eso depende
      **`lib/utils/verificar-permiso.ts`**, que hoy es un **wrapper fino sobre este canon**
      (mantiene su firma y su `redirect`, y trata `'sin-tenant'` como "pasa" porque solo pregunta
      por el permiso). Invertir ese orden lo rompe **en silencio**.
    - ⚠ **NO responde `NextResponse` ni hace `redirect()`** — devuelve un valor y reacciona el
      llamador. Es lo que permite que los mismos helpers sirvan a Route Handlers (403 JSON, 403 texto
      plano), Server Components (`redirect('/sin-acceso')`, `redirect('/dashboard')`) y Server
      Actions (objetos de error de formas distintas). **Unificar esas reacciones sería un cambio de
      producto, no un refactor.**
    - **El chequeo del endpoint debe pedir LO MISMO que la RLS de esa tabla.** Es defensa en
      profundidad: la base ya frena, pero sin el chequeo en la app el usuario recibe un error
      genérico en vez de un 403 con motivo.
25. **Para ANCLAR una hora de pared argentina a un instante va `parseFechaHoraAR`
    (`src/lib/utils/format-date.ts`), NUNCA `new Date('…T14:00')`.** Es la **inversa** de la nota 18:
    aquélla cubre la **salida** (instante → texto en zona AR), ésta la **entrada** (texto de pared en
    zona AR → instante). Las dos viven en el mismo archivo, que es la casa única de fechas.

    ### ⚠⚠ `parseFechaHoraAR` y `formatParaInputAR` son un PAR. No se toca una sola.

    Todo formulario con `<input type="date">`, `<input type="time">` o `<input type="datetime-local">`
    hace un **round-trip** entre dos representaciones distintas de lo mismo:

    ```
    instante (timestamptz)  ──formatParaInputAR──▶  "hora de pared"  ──parseFechaHoraAR──▶  instante
         lo que guarda la base        lo que ve y edita el usuario         lo que se persiste
    ```

    - **Las dos convierten entre HORA DE PARED e INSTANTE ABSOLUTO, en direcciones opuestas.** Una
      lee, la otra escribe.
    - **Las dos DEBEN usar la MISMA zona.** Hoy las dos fijan **`TZ_AR`**. Mientras eso se cumpla, el
      round-trip conserva el instante **sin importar en qué zona esté el dispositivo**.
    - ⚠ **Convertir UNA SOLA de las dos a otra zona CORROMPE DATOS, y en silencio.** Un usuario con el
      dispositivo fuera de Argentina que **abra un registro y lo guarde SIN EDITARLO** vería el valor
      **desplazado varias horas**, sin ningún error, sin toast y sin nada en los logs: el input
      muestra una hora de pared calculada en una zona y la escritura la interpreta en otra. Se ve
      recién cuando alguien nota que un turno se movió solo.
    - **No es hipotético: es exactamente lo que se acaba de arreglar en el turnero.** El par estaba
      **partido entre dos archivos con criterios de zona distintos** — la escritura era un
      `new Date(...).toISOString()` **duplicado a mano** en `turno-form.tsx` y `block-slot-modal.tsx`,
      y la lectura vivía en un `reformatDateForInput` que usaba `getTimezoneOffset()`
      (`lib/utils/fecha-input.ts`, hoy **eliminado**). Los dos usaban la zona del **navegador**, así
      que eran auto-consistentes por casualidad y el bug no se veía; pero convertir solo uno al
      migrarlos habría movido los turnos.
    - **Decisión de producto vigente: el turnero opera en HORA DEL CONSULTORIO, no del dispositivo.**
      Un turno a las 14:00 es a las 14:00 en el consultorio, **lo mire quien lo mire y desde donde
      sea**. Antes el médico de viaje veía sus turnos en la hora de su destino.

    - **Qué recibe y qué devuelve cada una:**
      - `parseFechaHoraAR('YYYY-MM-DDTHH:mm')` → `Date`. También acepta `'YYYY-MM-DD'` a secas, que
        resuelve a la **medianoche AR**. El llamador decide la serialización (`.toISOString()` para
        mandarlo al servidor).
      - `formatParaInputAR(instante)` → `'YYYY-MM-DDTHH:mm'`. Acepta string ISO **con offset** o
        `Date`. ⚠ Tiene una rama para valores **`'YYYY-MM-DD'` sin hora** que **NO convierte zona**:
        les pega `T00:00` y listo. Es a propósito — pasarlos por el formateo los leería como
        medianoche **UTC**, que en AR cae a las **21:00 del día anterior**, y el input abriría en el
        día equivocado. Hoy ningún llamador la alcanza (`calendar-view.tsx` ya resuelve la selección
        de la vista mes antes de pasarla), pero se conserva como red.
    - **Por qué existe (bug real, no precaución):** el usuario elige `2026-08-20` en un
      `<input type="date">` y `14:00` en un `<input type="time">`, y esos strings son hora de
      **pared** argentina, **sin offset**. Un ISO date-time sin offset lo interpreta el motor en la
      zona del **RUNTIME**, que en Vercel es **UTC**: `new Date('2026-08-20T14:00')` guardaría las
      14:00 como **14:00Z**, o sea **11:00 AR**. Es el mismo bug de la nota 18, en el sentido de
      entrada.
    - **Sin `-03:00` hardcodeado:** por dentro es `fromZonedTime` de **`date-fns-tz`** fijando
      `TZ_AR`, que resuelve el offset **real** de la zona para esa fecha. Si Argentina volviera a
      tener horario de verano, sigue siendo correcto sin tocar código. **No escribir el offset a
      mano** en un string.
    - ⚠ **Ante una entrada inválida devuelve `Invalid Date`, NO lanza** — como `new Date`, y a
      diferencia de `formatFechaAR` (que sí lanza). **El llamador debe chequear** con
      `isNaN(d.getTime())` antes de usarlo.
    - **Los TRES pares del proyecto, hoy** — dos de ellos en el MISMO archivo:
      1. **La hora del próximo control de la HC** (`consultas/consulta-detail.tsx`) — el caso que
         originó el helper. La columna `consultas.proximo_turno_sugerido` era `DATE` y **descartaba
         la hora** (se agendaba todo a las 09:00); la migración **041** la pasó a `timestamptz` y el
         formulario dejó de perderla. Ver `PENDIENTES.md` → Bloque A → *Bugs menores detectados*.
      2. **El turnero** (`turnero/turno-form.tsx` y `turnero/block-slot-modal.tsx`), desde la tanda
         que unificó su zona horaria. Es el que usa **el par completo**, en los 12 sitios que llenan
         sus `<input type="datetime-local">` más los 2 que arman el payload.
      3. **La fecha y hora de la consulta** (`consultas/consulta-detail.tsx`, **2026-09-04**) — el
         último en incorporarse, y el que había quedado afuera cuando se escribió esta nota. Ver la
         subsección de acá abajo.
      ⚠ **Los tres son Client Components**, y eso importa: la nota 18 acota su regla al servidor
      porque el navegador ya está en la zona del usuario, pero acá **la zona del usuario es
      justamente el problema**. Que el código corra en el cliente **NO** exime de fijar `TZ_AR`.

    ### El formulario de consultas tiene DOS pares independientes. No unificarlos.

    `consultas/consulta-detail.tsx` maneja **dos** valores de fecha en la **misma pantalla**, y cada
    uno es un par completo por su cuenta. Los dos anclan en **`TZ_AR`**; ninguno de los dos depende
    del otro.

    | Campo | Input | Lectura | Escritura |
    |---|---|---|---|
    | **`fecha_hora`** | **un** `<input type="datetime-local">` | `formatParaInputAR` (el default `nowLocal` y la precarga de la consulta existente) | `parseFechaHoraAR(...).toISOString()` en el payload del submit |
    | **`proximo_turno_sugerido`** | **dos** inputs separados, `type="date"` + `type="time"` | `formatFechaAR(valor, 'yyyy-MM-dd')` y `formatFechaAR(valor, 'HH:mm')`, del **mismo memo** | ``parseFechaHoraAR(`${fecha}T${hora}`).toISOString()`` en un efecto |

    ⚠ **No "unificarlos" en un helper común: usan formas de input distintas.** Uno lee y escribe un
    string único; el otro compone y descompone **dos** strings, y por eso su lectura sale de un solo
    `useMemo` (cerca de medianoche, fecha y hora tienen que venir de la **misma** proyección o
    quedan desfasadas un día). Comparten el criterio de zona, no la mecánica.

    - ⚠⚠ **En el payload del submit, `fecha_hora` va DESPUÉS del spread de `...values`.** Tiene que
      **pisar** el valor crudo del formulario:
      ```ts
      const payload = {
        ...values,
        estado,
        fecha_hora: fechaHoraInstante.toISOString(),   // ⚠ DESPUÉS del spread, a propósito
      }
      ```
      **Invertir el orden anula el fix por completo** —el spread reescribiría el campo con el string
      de pared sin offset— y el fallo **compila, pasa el lint y no se nota**: no hay error, ni toast,
      ni log. Se descubre mirando los datos.
    - ⚠ **La guarda de `Invalid Date` va ANTES de `setIsSubmitting(true)`.** `parseFechaHoraAR`
      devuelve `Invalid Date` en vez de lanzar, así que el chequeo es explícito
      (`isNaN(instante.getTime())`) y aborta con un toast. **Su ubicación no es estética:** adentro
      del `try` el `return` saltearía el `finally` que baja `isSubmitting`, y entre el
      `setIsSubmitting(true)` y el `try` dejaría **el botón deshabilitado con el spinner girando
      hasta recargar la página**. Puesta antes, aborta igual que el `if (!valid) return` de
      `form.trigger()` que ya estaba dos líneas más arriba: no hay estado que desarmar.
      ⚠ Hace falta porque **`form.getValues()` entrega el INPUT crudo** —el tercer genérico de
      `useForm` solo tipa `handleSubmit`, que este componente no usa— y `consultaSchema` declara
      `fecha_hora` como `z.string().min(1)`, **sin validación de formato**.

    ### ⚠⚠ Por qué este bug parecía cosmético y NO lo era: el cluster está en UTC

    Verificado contra la base viva (2026-09-04): **`TimeZone = UTC`** a nivel de cluster
    (`current_setting('TimeZone')` y `pg_settings`), y en `pg_db_role_setting` **no hay ningún
    override de `TimeZone`** para `authenticated` ni para `authenticator` —los roles que usa
    PostgREST—; solo `statement_timeout` y `lock_timeout`. **Nada reescribe la zona de la sesión.**

    Ese dato es la clave del diagnóstico, y conviene tenerlo a mano para el próximo caso:

    - Un string **sin offset** (`"2026-09-04T15:30"`) que llega a un `timestamptz` lo interpreta
      **Postgres**, no JS, y lo hace en la zona de la **sesión** → **UTC**.
    - Antes del fix, la **lectura** también estaba en UTC (`toISOString().slice(0,16)`). O sea que
      **las dos puntas coincidían**: el round-trip cerraba y **el instante guardado era CORRECTO**
      mientras nadie tocara el campo. Lo confirmó el dato: **33 de 38 filas** tenían `fecha_hora` a
      menos de 10 minutos de su `created_at`.
    - ⚠ **Pero el usuario veía +3 h, y lo corregía a mano.** Al teclear la hora argentina real, esa
      hora se guardaba **como si fuera UTC** → la consulta quedaba **3 horas en el pasado**. **5
      filas** terminaron así. Ver `PENDIENTES.md` → Bloque A → *Bugs menores detectados*.
    - **Moraleja para el próximo par que aparezca:** *"el round-trip cierra"* **no** significa *"está
      bien"*. Significa que las dos puntas comparten la zona — y si esa zona no es la del
      consultorio, el bug es **latente**: se materializa apenas alguien edita el campo para
      compensar lo que ve mal.
26. **Un valor centinela compartido entre una Server Action y un componente cliente vive en un
    archivo de TIPOS, no en la action.** Un módulo **`'use server'`** solo puede exportar **funciones
    async**: una `export const` ahí **rompe el build**. Así que cuando el productor (la action) y el
    consumidor (el componente) tienen que reconocer **el mismo valor**, la constante va a
    `src/types/<dominio>.ts` y viaja por el barrel `types/index.ts`.
    - **Precedentes vivos:** `ITEM_TYPE_SOLICITUD` (`types/notificacion.ts`) y **`MARCADO_SIN_FILAS`**
      (`types/mensaje.ts`), que marca el `{ error }` de `marcarMensajeLeido` cuando el UPDATE
      **no afectó ninguna fila**.
    - ⚠ **La alternativa —repetir el string literal en los dos archivos— es la trampa.** Si los dos
      textos divergen, el consumidor **deja de reconocer el centinela** y el caso silencioso se
      convierte en un aviso espurio al usuario: el fallo es **peor** que el problema que el centinela
      resolvía. Es la misma lección que dejó `DIFUSION_LIMITE_DIARIO` (dos constantes del `100` que
      podían separarse en silencio).
    - **Que un archivo de tipos tenga valores de runtime no es una excepción**: `types/roles.ts` ya
      exporta `PERMISOS_DEFAULT`, `PERMISO_LABELS` y `TITULOS_DISPONIBLES`. Lo que **no** va ahí es
      lógica; solo el valor y su JSDoc.
27. **Unicidad de identificadores: el alcance depende de QUIÉN es el sujeto del dato, no de que el
    campo se llame `dni`.** Hay dos columnas `dni` en el esquema y sus constraints son **opuestas a
    propósito**. Antes de "emparejarlas" por simetría —o de agregarle un UNIQUE a la matrícula—, leer
    esto: las tres decisiones están tomadas y las tres tienen un motivo que no se ve desde el nombre
    de la columna.
    - **`pacientes.dni` → `UNIQUE (creado_por, dni)`, POR TENANT** (migración 043; antes era
      `pacientes_dni_key UNIQUE (dni)`, global). `pacientes` es **multi-tenant**: el DNI describe a un
      **tercero registrado por un médico**, y la misma persona puede ser paciente de **dos
      consultorios sin relación entre sí**. La unicidad global era un **bug de modelo**: el primer
      médico que cargaba un DNI se lo reservaba para toda la instalación y al segundo le respondía
      *"Ya existe un paciente registrado con este DNI"* — un mensaje **falso**, porque para él ese
      paciente no existe (la RLS ni se lo muestra).
      ⚠ **`idx_pacientes_dni` NO se dropea:** el índice de la constraint es `(creado_por, dni)` y no
      sirve para buscar por `dni` solo, que no es su prefijo izquierdo.
    - **`profiles.dni` → `UNIQUE (dni)`, GLOBAL** (migración 044). `profiles` **no pertenece a ningún
      tenant**: es la tabla de **usuarios del sistema**, la extensión de `auth.users`, y ahí el DNI
      identifica al **dueño de la cuenta**. Una misma persona no debería tener dos cuentas
      profesionales, así que el alcance global es exactamente lo que se busca. La columna es
      **nullable** y convive con los perfiles que no lo tienen: en un índice único **los NULL no se
      comparan entre sí** (`NULLS DISTINCT`, el default). ⚠ Por eso mismo, **vacío se guarda `NULL` y
      nunca `''`**: las cadenas vacías **sí** colisionan entre sí, y el segundo usuario que dejara el
      campo en blanco recibiría un error de duplicado sin haber escrito nada.
    - **Dicho corto:** en `pacientes` el DNI describe a un **tercero** dentro del ámbito de un médico;
      en `profiles` identifica al **titular de la cuenta** en toda la instalación. Distinto sujeto,
      distinto alcance. **No es una inconsistencia y no hay que unificarlas.**
    - ⚠ **UN UNIQUE SOBRE EL NÚMERO DE MATRÍCULA SERÍA INCORRECTO — no es un one-liner pendiente.**
      Es la trampa que este punto viene a evitar. En Argentina **los números de matrícula se repiten
      entre jurisdicciones**: cada colegio provincial los otorga por su cuenta, así que la MP 1234 de
      una provincia y la MP 1234 de otra son **dos profesionales distintos**, ambos legítimos. Y un
      mismo profesional puede tener **varias** a la vez (nacional + una o más provinciales + la de
      especialidad) — por eso `profiles.matriculas` es un **array JSONB** `[{tipo, numero}]` y no una
      columna escalar. Un UNIQUE sobre el número solo **rechazaría altas válidas**. Si alguna vez se
      quisiera unicidad de matrícula, tendría que ser **compuesta —tipo + número + jurisdicción/entidad
      emisora—**, y hoy **la jurisdicción ni siquiera se guarda**: exigiría cambiar el modelo (lo
      canónico sería normalizar a una tabla `matriculas` con FK a `profiles`). O sea que no es una
      constraint que falte, es un rediseño que **nadie pidió**. Ver `PENDIENTES.md`, donde el ítem
      está cerrado como **DESCARTADO**.
    - **El DNI del profesional es OPCIONAL a nivel producto**, no "opcional por ahora": la ley
      argentina **no lo exige** ni en la historia clínica ni en los certificados — el identificador
      legal del ejercicio es la **matrícula**, que ya se estampa en los PDF vía `emisor_snapshot`
      (regla de negocio 11). Se volvería necesario solo si la app emitiera **receta electrónica
      formal** (hoy bloqueada por ANMAT, regla 7) o **facturara**. Por eso **no se pide en el
      registro** —sería fricción en el alta por un dato que no hace falta— sino en la **edición de
      perfil**, y lo cargan **médicos y asistentes por igual**: es un dato de la persona, no de la
      identidad de ejercicio (contrastar con `matriculas`, `titulo` y `firma_url`, que la UI reserva
      al médico).
    - ⚠ **Un paciente y un profesional PUEDEN compartir DNI, y eso se cumple solo.** `pacientes` y
      `profiles` son tablas separadas con constraints separadas: un asistente —o el propio médico—
      puede ser también paciente del consultorio. **No agregar un UNIQUE cruzado** ni un chequeo de
      *"este DNI ya existe como profesional"* al dar de alta un paciente: sería romper un caso de uso
      válido creyendo que se previene un duplicado.
    - **Manejo del choque en la app:** `actualizarPerfil` (`(app)/perfil/actions.ts`) intercepta el
      **23505** y responde *"Ese DNI ya está registrado en otra cuenta."*. Es obligatorio y no
      cosmético: sin ese intercepto el error cae al `catch`, y `mensajeDeError` devuelve el texto
      **crudo** de Postgres, que el formulario muestra tal cual en un toast. Mismo criterio que
      `POST /api/pacientes` y `PATCH /api/pacientes/[id]`. ⚠ El chequeo va **por forma** (acceso a
      `.code`), nunca con `instanceof` — ver la convención de `catch`.
    - **Escribir el centinela legible, no un código corto.** Nunca debería llegar a la UI, pero si un
      llamador futuro lo mostrara sin reconocerlo, un texto entendible degrada mejor que un
      `'E_NOROWS'`.
28. **"Particular / Sin obra social" es AUSENCIA de dato, no una fila de catálogo — y el fallback
    del literal se aplica en CADA CONSUMIDOR, nunca dentro de `resolverObraSocial`.** Un paciente
    particular es el que tiene `obra_social_id IS NULL` **y** `obra_social_otro` nulo o en blanco.
    La fila homónima que sembraba la 001 se **eliminó** (migración **045**): el catálogo enumera
    coberturas, y "no tener cobertura" no es una cobertura.
    - **El literal vive UNA vez**, en `SIN_OBRA_SOCIAL_LABEL` (`src/lib/pacientes/obra-social.ts`),
      y **nadie lo escribe a mano**. Es un valor de **presentación**, no de datos. Misma lección que
      dejó `DIFUSION_LIMITE_DIARIO` (dos constantes del `100` que podían separarse en silencio).
    - ⚠ **`resolverObraSocial` NO cambió y no hay que cambiarlo:** sigue devolviendo `string | null`.
      Los consumidores escriben `resolverObraSocial(p) ?? SIN_OBRA_SOCIAL_LABEL`. **Colapsar el
      fallback adentro del helper rompería el modal de difusión**
      (`components/difusion/enviar-modal.tsx`), que **detecta al paciente sin obra social por el
      `null`**: con él arma la bandera `haySinObra` y la opción "Sin obra social" de su filtro
      (centinela propio `SIN_OBRA = '__sin__'`). Si el helper dejara de devolver `null`, esa opción
      **desaparecería del filtro** y los particulares se colarían como una obra social más en la
      lista de `obrasUnicas`.
    - **La EXCEPCIÓN deliberada, entonces, son dos archivos:**
      `api/difusion/destinatarios/route.ts` y `components/difusion/enviar-modal.tsx`. Son los únicos
      consumidores que **no** aplican el fallback y tienen su propio texto (`'Sin obra social'`, en
      minúscula) y su propio centinela. **No "unificarlos" con el resto.**
    - **Dónde SÍ se aplica el fallback** (todos con `?? SIN_OBRA_SOCIAL_LABEL`): la ficha del
      paciente, la tabla de `/pacientes` en sus **dos** vistas (desktop y móvil — antes la móvil
      **ocultaba** el badge y el mismo paciente se veía distinto según el ancho de pantalla), el
      dashboard, las tarjetas de resumen de los formularios de pedido y certificado, la **escritura**
      del snapshot `obra_social_nombre` de esos documentos, y los PDF de consulta e historia clínica.
    - ⚠ **En documentos, el fallback va SOLO en la ESCRITURA del snapshot, nunca en la lectura.**
      Los pedidos y certificados **ya emitidos** conservan su `obra_social_nombre` en `NULL` y sus
      plantillas y previews siguen **omitiendo la fila** con la guarda
      `{doc.obra_social_nombre && …}`. Agregarle un fallback a la lectura **reescribiría la
      apariencia de documentos ya firmados**, que es justo lo que el congelado del PDF impide (regla
      de negocio 5). Consecuencia aceptada: conviven documentos viejos sin la línea de obra social y
      nuevos con ella.
    - **El filtro de `/pacientes`** usa el centinela `FILTRO_SIN_OBRA_SOCIAL` (`'sin-obra-social'`,
      texto — no colisiona con los ids `SERIAL` del catálogo) y la page lo traduce a
      `obra_social_id IS NULL` **Y** `obra_social_otro` nulo o en blanco. ⚠ **Las dos condiciones
      hacen falta:** hay pacientes con `obra_social_id` nulo que **sí** tienen obra social, cargada
      como texto libre. Y el "en blanco" se resuelve con el operador `match` de PostgREST contra
      `^\s*$`, porque `resolverObraSocial` trimea: un `'   '` es "sin obra social" para la app, y un
      `IS NULL` a secas lo dejaría afuera.
29. **Mensajería y RLS (migración 046): la base ya exige `acceso_mensajeria` + tenant, y la
    ASIMETRÍA entre LEER y BORRAR es DELIBERADA.** Las cuatro políticas de `mensajes_internos`
    piden hoy `check_permiso(auth.uid(), 'acceso_mensajeria')`, y el tenant se aplica al mensaje
    entero y no solo a la rama grupal (ver **Auth y roles** para el hueco que cerró).
    - ⚠⚠ **EL MÉDICO TITULAR PUEDE BORRAR UN MENSAJE INDIVIDUAL ENTRE DOS DE SUS ASISTENTES, PERO
      NO PUEDE LEERLO. NO ES UN DESCUIDO Y NO HAY QUE "CORREGIRLO".** `mensajes_borrar` incluye
      `medico_id = auth.uid()`; `mensajes_ver` solo deja ver los individuales a **remitente y
      destinatario**.
      **Hasta la 046 sí era accidental:** la `017` enumeró los tres casos del SELECT sin contemplar
      al titular, y la `020` —tres migraciones después, escrita para otra cosa— sí lo enunció como
      **regla de negocio** ("el médico vinculado puede borrar cualquier mensaje de su tenant"). El
      DELETE tuvo su momento de diseño y el SELECT no.
      **A partir de la 046 es DELIBERADA:** se revisó y se eligió la variante conservadora. El
      titular no gana visibilidad sobre las conversaciones privadas entre sus asistentes; puede
      borrarlas —es el dueño del tenant y el responsable de sus datos— pero no leerlas. Cambiarlo
      es una **decisión de producto sobre privacidad**, no una corrección técnica: hay que tomarla
      explícitamente.
    - ⚠ **Consecuencia asumida de esa asimetría — un `DELETE … RETURNING` exige TAMBIÉN la política
      de SELECT.** En Postgres, un `UPDATE`/`DELETE` con `RETURNING` aplica además las políticas de
      lectura sobre las filas devueltas. `eliminarMensaje` cierra con
      `.delete()…​.select('id')` (su **guarda de "0 filas"**, la lección de la 033), así que en el
      único caso en que el titular borra sin poder leer —un individual entre dos asistentes— la
      fila **se borra pero no vuelve**, y la guarda reportaría `'Mensaje no encontrado'` sobre un
      borrado que **sí ocurrió**.
      **Es PREEXISTENTE y hoy inalcanzable:** la UI solo ofrece borrar desde la bandeja o el modal,
      o sea sobre hilos que el usuario **está viendo**; y con **un asistente por consultorio** ni
      siquiera existen mensajes individuales entre asistentes. Se documenta porque la 046 convirtió
      la asimetría en deliberada: el día que haya dos asistentes, este es el borde que aparece.
      ⚠ **No se arregla ablandando `mensajes_ver`** —eso sería justamente el cambio de producto de
      arriba—; si molesta, se arregla del lado de la action.
    - **`mensajes_lecturas` quedó AFUERA de la 046, a propósito.** No tiene columna de tenant (sus
      columnas son `mensaje_id`, `user_id`, `leido_at`) y sus dos políticas ya acotan a
      `user_id = auth.uid()`: un usuario solo ve **sus propias lecturas**, así que **no hay fuga**.
      Aplicarle el criterio exigiría un `EXISTS` contra `mensajes_internos` (patrón `estudios`), y
      se decide aparte. ⚠ Sigue **sin política de UPDATE** (ver nota 19).
    - **`get_medico_id()` ya fija `SET search_path = public`** (mismo endurecimiento que la `025` le
      hizo a `verificar_documento()` y `log_turno_cambio()`). Era la única `SECURITY DEFINER` del
      esquema sin fijarlo, y la **más usada**: cuelgan de ella casi todas las políticas multi-tenant.
      Riesgo de comportamiento nulo — el cuerpo no cambió y ya calificaba `public.profiles`.
30. **La bandeja ordena y pagina por `ultima_actividad_at` (migración 047) — y el trigger que la
    mantiene tiene una dependencia oculta.** La columna es **denormalizada** y solo significativa en
    los mensajes **RAÍZ**: en una respuesta vale su propio `created_at` y **no se lee nunca**.
    - **Por qué una columna y no un `ORDER BY` agregado:** ordenar por
      `GREATEST(raiz.created_at, MAX(hijos.created_at))` es una agregación correlacionada, y
      PostgREST no ordena por un agregado de un recurso embebido. La columna convierte el orden en
      un `ORDER BY` simple e **indexable**. Mismo patrón que la `040` con
      `turnos_audit_log.medico_id`: columna + backfill + `NOT NULL` + índice + trigger.
      ⚠ **No se llama `updated_at` a propósito:** en las otras 13 tablas eso significa "cuándo se
      modificó ESTA fila" y lo mantiene `set_updated_at()`. Acá significa "cuándo pasó algo en el
      HILO" — la raíz no se modificó, se le agregó un hijo. El nombre convencional invitaría a
      colgarle el trigger genérico, que haría lo incorrecto.
    - ⚠⚠ **EL TRIGGER ES `SECURITY DEFINER` Y ESO DEPENDE DE QUE LA TABLA NO TENGA `FORCE ROW LEVEL
      SECURITY`.** `bump_actividad_hilo()` hace un `UPDATE` sobre la RAÍZ, y la única política de
      UPDATE de la tabla (`mensajes_marcar_leido`) lo **bloquearía en dos de los tres casos**: raíz
      grupal (`NOT es_grupal` da FALSE) y raíz individual respondida por su **remitente original**
      (el `destinatario_id` de la raíz es el otro). Solo pasaría el tercero. `SECURITY DEFINER` hace
      que corra como el owner, que **bypassa RLS** — pero **solo si la tabla no la tiene forzada**.
      Verificado: **ninguna** tabla del esquema declara `FORCE ROW LEVEL SECURITY`.
      **Si alguna vez se activara sobre `mensajes_internos` —cosa que un endurecimiento futuro podría
      querer—, el trigger DEJARÍA DE ACTUALIZAR LA RAÍZ EN SILENCIO y el orden de la bandeja se
      congelaría sin que nadie lo note.** Un `UPDATE` cuyas filas no pasan el `USING` **no da error**:
      afecta 0 filas (la lección de la `033`, aplicada a un trigger). **No hay forma de que la base
      avise.** Si se activa, hay que revisar este trigger.
    - ⚠ **`AFTER INSERT` y SOLO INSERT.** No hay recursión —un `UPDATE` no dispara un trigger de
      `INSERT`—, y por eso **agregarle `OR UPDATE` la introduciría**. Tampoco hay **rama de DELETE**,
      y es una **decisión de producto**: borrar la última respuesta **no** recalcula, así que el hilo
      conserva su lugar. El costo de no recalcular es que un hilo quede "más arriba de lo que le
      toca"; el de recalcular sería que **la lista se reordene bajo el cursor del usuario**. Se
      eligió el primero. Si la fila no coincide, el trigger **no hace nada y el INSERT sigue**: no
      debe abortar el envío de un mensaje válido por una anomalía de parentesco.
    - **Dos índices PARCIALES nuevos.** `mensajes_bandeja_idx (medico_id, ultima_actividad_at DESC)
      WHERE parent_id IS NULL` sirve al WHERE y al ORDER BY de una sola pasada (tenant primero, orden
      después — patrón de `mensajes_medico_grupal_idx` e `idx_turnos_medico`), y la paginación por
      keyset lo recorre directo. `mensajes_parent_idx (parent_id, created_at) WHERE parent_id IS NOT
      NULL` cierra una **carencia preexistente**: `parent_id` es la columna por la que filtran **tres**
      consultas calientes —el paso 3 de `obtenerBandeja`, `obtenerHilo` y el borrado de respuestas de
      `eliminarMensaje`— y ninguno de los 3 índices previos la cubría.
    - **El patrón de paginación de la bandeja — reusarlo, no reinventarlo.** Es el **primero real de
      la app en una pantalla** (el molde previo, `GET /api/consultas`, usa **offset** y **no tiene
      consumidores**). Sus cinco piezas:
      1. **Keyset, no offset.** El cursor es el `ultima_actividad_at` del último hilo cargado y la
         query pide `.lt(cursor)`. ⚠ Con una lista **acumulativa** en el cliente, el offset
         **duplicaría** filas: cualquier mensaje nuevo corre la ventana y la página 2 devolvería lo
         que la 1 ya trajo. El cursor es **simple** (solo la fecha) porque la auditoría previa no
         encontró **ni un empate**.
      2. **`limite + 1` en vez de `count: 'exact'`.** La fila extra no se devuelve: solo dice si
         quedan más. Un count obliga a Postgres a contar todo lo que matchea en **cada** página, y
         "cargar más" no muestra "página 3 de 17".
      3. **Tamaño de página en una constante compartida**, `BANDEJA_PAGINA` (módulo neutro
         `constants/mensajes.ts`), más un **techo duro** `BANDEJA_PAGINA_MAX`: la action es invocable
         por cualquier cliente autenticado, y sin `Math.min` un `limite: 100000` traería la tabla
         entera. Mismo criterio que `DIFUSION_LIMITE_DIARIO`.
      4. **Los parámetros se validan DESPUÉS de auth/permiso/tenant** (orden del canon de la nota
         24), y un **cursor inválido degrada a la primera página** en vez de devolver error — mismo
         criterio que `formatFecha`: un parámetro corrupto no debe vaciar la pantalla.
      5. ⚠ **El cliente MERGEA por id, NUNCA reemplaza.** El efecto que sincroniza la prop del
         servidor con la lista acumulada indexa por id y **conserva lo que el servidor no menciona**.
         Reemplazar era un bug real: la prop es un array nuevo en **cada revalidación** —incluida la
         que dispara `marcarMensajeLeido` al **abrir cualquier hilo**—, así que leer un mensaje
         descartaba todas las páginas cargadas de más. ⚠ Lo que el merge **no puede** inferir es un
         **borrado** ("no vino del servidor" es indistinguible de "está en otra página"): por eso el
         borrado saca la fila del estado **explícitamente**, en su propio handler.
31. **`recetas.fecha_vencimiento` tiene un DEFAULT QUE NO SE PUEDE REPRODUCIR — cuarto caso de
    drift, y el único irreparable.** En la base viva esa columna tiene
    `DEFAULT (fecha_receta + '30 days'::interval)`: un default que **referencia otra columna de
    la misma fila**. Verificado en el árbol de expresión (`pg_attrdef.adbin` trae un nodo
    `VAR :varattno 10`), no es una impresión engañosa de `pg_get_expr`.
    - ⚠ **Postgres NO permite crear eso.** `ALTER TABLE … SET DEFAULT` con una referencia a
      columna falla con *"cannot use column reference in DEFAULT expression"*. O sea que **no
      hay forma de reproducirlo por DDL: ni el baseline ni `schema.sql` ni una migración
      futura pueden hacerlo**. Cualquier entorno nuevo va a diferir de producción en este
      punto, se use el baseline o lo que sea.
    - **Es drift:** la migración **009** crea la columna **sin default alguno**. Nadie sabe cómo
      llegó ahí. Es el **cuarto** caso confirmado de cambio hecho a mano sobre la base sin
      migración que lo registre — los otros tres: la fila `'Particular / Sin obra social'`
      borrada del catálogo, el episodio de RLS editada hacia versiones más permisivas que
      corrigió la **029**, y las cuatro políticas movidas a `authenticated` a mano
      (`evoluciones_insert`, `difusion_insert`, `difusion_update`, `difusion_delete`) que la
      **042** documentó y salteó.
    - **Hoy es INOCUO:** la emisión de recetas está **bloqueada por ANMAT** (regla de negocio 7),
      nadie inserta filas en esa tabla y el default no se evalúa nunca.
    - ⚠ **Hay que decidirlo cuando se habilite la emisión**, y no solo: a `recetas` le faltan
      además **`emisor_snapshot`** (regla de negocio 11 — hoy la tienen `pedidos` y
      `certificados`, verificado) y **`codigo_verificacion`** con su UNIQUE, o sea el QR de
      `/verificar/[codigo]` (regla 5). Las tres cosas son la misma tarea. Ver `PENDIENTES.md`
      → Bloque A.
    - **Lo que NO hay que hacer:** "arreglarlo" en el baseline con `CURRENT_DATE + 30 days`
      —no es equivalente, difiere en cuanto se inserte una receta con `fecha_receta` explícita
      distinta de hoy— ni con un trigger `BEFORE INSERT`, que sería crear en el entorno nuevo
      un objeto que producción **no tiene**.

32. **⚠⚠ LA CADENA DE ALTURAS DEL LAYOUT: `h-full` NO ES INTERCAMBIABLE POR `min-h-full`.** Si
    alguien lo cambia, **el calendario colapsa a cero y `/turnero` se ve VACÍA, sin un solo
    error en consola.** Es la trampa más silenciosa del repo.
    - **La cadena** (`components/layout/layout-shell.tsx`): `div.flex.h-dvh` → columna
      `flex-1` → **`<main class="flex-1 min-h-0 flex flex-col overflow-hidden">`**, que **NO
      scrollea** → **`div.h-full.overflow-y-auto`** con el padding (`p-3 sm:p-4 md:p-6`), que
      **sí** scrollea → la página.
    - **Por qué `h-full` y no `min-h-full`:** las páginas de PANTALLA COMPLETA —`/turnero` y
      `/pacientes/[id]/historia`— se dimensionan con `h-full`, y adentro hay **más alturas en
      PORCENTAJE**: `h-[calc(100%-3rem)]` en el contenedor del calendario y `height="100%"` en
      el propio `<FullCalendar>`. **Un `min-height` no sirve como referencia para un
      porcentaje**: si el wrapper pasa a `min-h-full` (o a cualquier `min-height`), su `height`
      computado es `auto`, todos esos porcentajes resuelven a `auto` y la cadena se cae entera.
    - **El fallo es MUDO:** no hay excepción, no hay warning, el HTML se renderiza. Solo se ve
      una página en blanco. Ya pasó.
    - ⚠ **Y el padding tampoco se puede mover al `<main>`:** el wrapper es el contenedor de
      scroll y su padding forma parte del área scrolleable, que es lo que conserva el padding
      inferior de las páginas largas.
33. **El contenedor de SCROLL del área autenticada NO es `window` ni `<main>`: es el `div`
    interno del shell.** `<main>` está en `overflow-hidden` a propósito (ver nota 32); el que
    tiene `overflow-y-auto` es el `div` que hay adentro.
    - **Consecuencia práctica:** cualquier código que quiera scrollear "la página" —volver
      arriba tras una acción, `scrollIntoView` sobre un elemento, restaurar posición— tiene que
      apuntar a **ese div**, no a `window` ni a `document.documentElement`. Un `window.scrollTo`
      no hace nada.
    - Hoy no hay ningún llamador (cero coincidencias de `scrollTo`/`scrollIntoView`/`scrollTop`
      en `src/`), así que esto es información preventiva: el primero que lo necesite se va a
      encontrar con que el patrón obvio falla en silencio.
34. **⚠ `@custom-variant dark (@media not all)` en `globals.css` NO ES CÓDIGO MUERTO — BORRARLA
    HACE LO CONTRARIO DE LO QUE PARECE.** El tema oscuro está **descartado como decisión de
    producto** (ver `DESIGN.md`): se eliminaron el bloque de tokens alternativo y todas las
    clases con prefijo de tema de los componentes.
    - **Qué hace esa línea:** redefine la variante con una consulta que por especificación
      **nunca es verdadera**, así que ninguna utilidad con ese prefijo puede aplicarse a ningún
      elemento — ni por clase, ni por atributo, ni por preferencia del sistema operativo.
    - ⚠ **Qué pasa si se la borra:** la variante **no se desactiva**, vuelve a su comportamiento
      **por defecto** en Tailwind, que es `@media (prefers-color-scheme: dark)`. O sea que
      cualquier clase con ese prefijo pasaría a aplicarse **sola** en las máquinas configuradas
      en modo oscuro. **Ya pasó una vez**, justo al eliminar la declaración anterior.
    - ⚠ **Tailwind escanea los `.md` como contenido:** un ejemplo de clase con ese prefijo
      escrito en la documentación **genera la utilidad**. Por eso no se escriben en los `.md`
      del repo; si hay que mencionar el prefijo, va en prosa.
35. **Los contenedores acotados de página van SIN `mx-auto`, y eso es el criterio, no un
    olvido.** Las páginas de detalle, formulario y perfil usan `max-w-4xl space-y-6`; las de
    índice, `space-y-6` a secas.
    - **Por qué:** el encabezado de toda página tiene que arrancar en la **misma coordenada
      horizontal**. Centrar los contenedores acotados corre el título hacia el centro en esas
      páginas y lo hace **saltar** al volver a un índice. Es exactamente el problema que el
      criterio vino a resolver.
    - **`w-full` tampoco hace falta:** sin márgenes automáticos un bloque ya ocupa el ancho
      disponible, y `max-w-4xl` lo recorta. Lo llevó un tiempo el patrón
      `w-full max-w-4xl mx-auto`, que hoy sería redundante y además volvería a centrar.
    - El encabezado sale siempre de `shared/page-header` — ver `DESIGN.md` → *Layout de página*.
36. **La URL base del QR de verificación sale de `getBaseUrl`, y de NINGÚN otro lado. Su
    parámetro es ESTRUCTURAL a propósito.** Vive en `src/lib/pdf/documentos.ts` y hoy tiene
    **cinco** consumidores: los 4 Route Handlers que emiten o sirven PDFs, y —desde el
    2026-08-25— el **componente de pantalla** `components/shared/qr-verificacion.tsx`.
    - **El bug que cierra:** ese componente derivaba la base **solo del header `host`**, sin
      mirar `NEXT_PUBLIC_SITE_URL`. Como el `host` lo controla quien hace el request, un `Host`
      envenenado hacía que el QR de la **pantalla** apuntara a un sitio distinto que el del
      **PDF** del mismo documento. La nota 11 fijaba el criterio correcto desde hacía tiempo; el
      componente había quedado afuera **por omisión**, no por una limitación.
    - **La firma:** `getBaseUrl(fuente?: { headers: Pick<Headers, 'get'> })`. ⚠ **Ya NO pide
      `NextRequest`.** Los dos productores de cabeceras del proyecto son de paquetes
      **distintos** —`NextRequest` de `next/server` en los Route Handlers, y el `ReadonlyHeaders`
      que devuelve `headers()` de `next/headers` en un Server Component— y **ninguno es subtipo
      del otro**. Tipando por **lo que la función consume** (un `.get()`) entran los dos **sin un
      solo cast** y sin ramas en runtime. Es el mismo criterio que el proyecto ya aplica al
      cliente de Supabase: se tipa por el productor real, no por un paquete que no lo produce.
    - **Cómo se llama desde un Server Component:** `getBaseUrl({ headers: await headers() })`. El
      import de `next/headers` **se conserva** ahí: es la fuente del **fallback**, no un residuo.
    - **Precedencia, sin cambios:** env var → header `host` → `localhost:3000`. Con la env var
      definida el helper **ni mira las cabeceras**, así que pantalla y PDF devuelven el mismo
      string desde la misma línea de código. Los dos escenarios de fallback quedaron **idénticos**
      a lo que hacía cada lado por separado.
    - ⚠ **LO QUE ESTO NO ARREGLA: los PDF ya emitidos.** El QR de pantalla se recalcula en cada
      render, así que se corrigió solo; los PDF **congelados** conservan el QR grabado al emitir y
      **no se regeneran** (regla de negocio 5). **No hubo backfill.** Un documento emitido con una
      base incorrecta sigue como está.
    - ⚠ **Observación pendiente (señalada, no resuelta):** el helper vive en un módulo que se
      declara a sí mismo **pesado y solo-servidor** (usa el admin client y renderiza
      `@react-pdf/renderer`), pero **ya no es un helper de PDF**. Mudarlo a un módulo neutro sería
      **mecánico** —no tiene ninguna dependencia del resto de ese archivo— pero es otra tarea y
      **no se hizo**.
37. **⚠⚠ EL ÍCONO DE CATEGORÍA DEL TURNERO NO ES DECORATIVO: ES LO QUE SOSTIENE LA CONFORMIDAD DE
    CONTRASTE DE `recordatorio`. Si alguien lo saca por criterio visual, convierte una excepción
    tolerada en un FALLO REAL, y sin ningún error visible.** Medición del 2026-08-25 con
    instrumento validado: **13 pares medidos, 12 conformes**.
    - **El único no conforme:** la **barra de acento** y el **punto** de la categoría
      `recordatorio`, medidos **contra su propio tinte de fondo**, dan entre **2.23 y 2.27**
      frente a un umbral de **3:1**. Falla porque ese ámbar es **el color más claro de las cinco
      categorías** — no por un error de la paleta.
    - **DECISIÓN TOMADA: no se cambia el color.** El criterio de contraste de **elementos no
      textuales** no exige el mínimo cuando la información del componente **está disponible por
      otra vía**, y acá lo está: el evento lleva además **ícono y texto**, que contrastan **por
      encima de 7:1**. La categoría **no se comunica solo por ese acento**.
    - **De ahí la advertencia de arriba, y por eso está en una nota y no en un pie de página:** la
      conformidad de esa categoría **depende de que el ícono siga estando**. Es exactamente el
      tipo de elemento que una limpieza visual borra por "ruido". Ver `DESIGN.md` → *Colores de
      las categorías del turnero*, donde la advertencia está junto a la tabla de colores.
    - **Dato secundario, con poca holgura:** el par de **texto secundario sobre fondo tenue** da
      **4.83** contra un umbral de **4.5**. Conforme, pero por poco: ⚠ **si se toca la paleta
      neutra hay que volver a medirlo.**
38. **⚠ Contar ocurrencias en el HTML de Next: la opción de CONTEO de grep MIENTE.** El HTML que
    emite Next viene **en una sola línea**, y esa opción cuenta **líneas que coinciden**, no
    coincidencias: devuelve siempre **0 o 1**. Dos mediciones completamente distintas —"ningún
    script nonceado" y "los 16 nonceados"— **dan el mismo número**, y parece que no hay diferencia.
    - **Costó tiempo real** en el diagnóstico de la CSP (nota 17), donde justamente había que
      comparar cuántos `<script>` llevan nonce en local contra producción.
    - **Cómo se cuenta bien:** la opción de **solo-coincidencias** de grep, canalizada a un
      contador de líneas. Ahí sí sale el número real.
    - Aplica a **cualquier** conteo sobre HTML servido, no solo al nonce.
39. **⚠⚠ `.pick()` / `.omit()` / `.partial()` SOBRE UN SCHEMA REFINADO COMPILAN Y TUMBAN EL BUILD.
    Todo schema con derivaciones exporta un OBJETO BASE sin refinements.** No es específico de
    ningún dominio: aplica a **cualquier** schema de `lib/validations/` y es la clase de error que
    pasa el CI de tipos y se cae recién en el deploy.
    - **La causa, y por qué la intuición de Zod 3 engaña:** en **Zod 3**, `.refine()` sobre un
      objeto devolvía un **`ZodEffects`**, que **no tiene** esos métodos — el error saltaba en
      `tsc`, a la cara. En **Zod 4** (el que usa el proyecto) `.refine()` devuelve **el mismo
      `ZodObject`**, con el refinamiento guardado adentro. O sea que **`.pick` existe en el tipo y
      en el objeto**, y `tsc --noEmit` da **exit 0**.
    - ⚠⚠ **Y al ejecutarse lanza:** *"`.pick()` cannot be used on object schemas containing
      refinements"*. Idem `.omit()` y `.partial()`. **`.extend()` es la ÚNICA que sí funciona**
      sobre un schema refinado.
    - ⚠⚠ **El momento del throw es lo que lo vuelve grave: es AL IMPORTAR EL MÓDULO.** Un schema
      se declara a **nivel de módulo**, así que la derivación se evalúa cuando alguien importa el
      archivo — y **`next build` importa los módulos** para recolectar los datos de las rutas. **Se
      cae el build entero**, no el endpoint que lo usa. Es **exactamente** el modo de fallo que
      tenía el cliente de Resend antes del lazy-init (**nota técnica 16**), con la misma
      consecuencia: un deploy roto por una línea que compilaba.
    - **La regla del proyecto:** *todo schema que vaya a tener derivaciones se escribe en **dos
      pasos** — un `z.object({...})` en una constante propia (el **base**, sin refinements) y el
      refinado construido sobre él. **Las derivaciones van sobre el base, NUNCA sobre el
      refinado.*** Convertir un schema existente a esta forma es **mecánico y sin cambio de
      comportamiento**: el valor exportado y sus tipos no cambian.
    - **Los TRES casos vivos hoy**, los tres en el mismo patrón:

      | Base | Refinado que se exporta | Derivación | ¿El base se exporta? |
      |---|---|---|---|
      | `turnoBaseSchema` (`turno.schema.ts`) | `turnoSchema` (`.superRefine`) | ⚠ **ninguna viva** — ver el ⚠ de abajo | **Sí** |
      | `bloqueoAgendaBaseObject` (`turno.schema.ts`) | `bloqueoAgendaSchema` | `bloqueoAgendaUpdateSchema = …​.partial()` | No |
      | **`pacienteBaseObject`** (`paciente.schema.ts`) | `pacienteSchema` (`.refine` de obra social) | `pacienteAltaRapidaSchema = …​.pick({…}).extend({…})` | **No** |

      ⚠⚠ **`turnoBaseSchema` YA NO TIENE NINGUNA DERIVACIÓN VIVA: `turnoUpdateSchema` se
      BORRÓ** (tanda del PATCH del turnero, 2026-09-04). Era
      `turnoBaseSchema.partial()`, **no tenía consumidores** y era una **trampa activa** — ver
      el detalle en *Estado de desarrollo*. Se conserva la fila porque el base **sigue
      exportado** y el patrón sigue siendo el correcto si mañana hace falta derivar.

      ⚠ **`pacienteBaseObject` NO se exporta, a diferencia de `turnoBaseSchema`**, y es
      deliberado: su único derivado vive **en el mismo archivo**, así que dejarlo privado impide
      que alguien derive desde afuera sin leer el JSDoc que explica todo esto. Si algún día hace
      falta derivarlo desde otro módulo, se exporta — pero recién ahí.
    - ⚠ **`tsc --noEmit` en 0 NO es prueba suficiente al tocar schemas.** Es el único cambio del
      repo donde el compilador **no puede** ver el error. **La verificación es `npm run build`.**
40. **El modal del turno INTERCAMBIA LA VISTA; no anida un segundo `Dialog`. No convertirlo en uno.**
    `turno-form.tsx` **es** el Dialog —no existe un `turno-form-modal.tsx` separado— y su
    `DialogContent` muestra **el formulario del turno O el del alta rápida de paciente**, según el
    `useState` `modoAlta`. **Un solo Dialog, un solo overlay, un solo `Escape`.**
    - ⚠ **Por qué NO se anidó un `Dialog`:** habría sido **el primero del proyecto** (verificado:
      las 4 apariciones de `<Dialog>` en `src/` son raíces independientes). Dos `Dialog` de Radix
      son **dos overlays, dos trampas de foco y dos handlers de `Escape`**, y el riesgo concreto
      era que **`Escape` sobre el sub-dialog cerrara los dos** y se perdiera el formulario del
      turno entero, con la fecha, la hora y el motivo ya cargados.
    - ⚠ **El `AlertDialog` de borrado que YA está anidado en ese mismo archivo NO es precedente
      válido.** Es **otra primitiva**, más simple por diseño: sin campos, sin scroll, con el foco
      atrapado entre dos botones. Que aquél anide bien **no dice nada** sobre anidar un `Dialog`
      con un formulario adentro. **Ese `AlertDialog` se queda como está.**
    - ⚠ **Por qué el estado del turno SOBREVIVE al intercambio** (que es lo que hace viable el
      patrón): el `<Form>` **se desmonta del DOM**, pero los valores **no viven ahí** — viven en el
      `useForm` de `TurnoFormModal`, **que no se desmonta** (el intercambio ocurre adentro suyo), y
      **`shouldUnregister` es `false` por defecto en RHF v7**: desmontar un campo no borra su
      valor. Y el efecto de reset depende de **`[initialDates, initialData, open, form]`**,
      **ninguna** de las cuales cambia al alternar la vista. **En todo el flujo del alta no se
      llama a `form.reset()`.**
    - ⚠ **Al CERRAR el modal hay que resetear `modoAlta`**, en la rama `else` de ese mismo efecto
      (donde ya se limpian `searchTerm`, `pacientes` y `showDropdown`). Sin eso, cerrar estando en
      el alta y volver a abrir deja el modal **en la vista de alta** en vez del formulario del
      turno.
    - ⚠ **`onCreado` NO llama a `onSaved()` ni a `onOpenChange(false)`.** Crear un paciente **no
      es guardar un turno**: son dos acciones separadas y el turno se agenda en un segundo paso.
      Llamar a cualquiera de las dos **cerraría el modal y tiraría lo que el usuario ya cargó**.
      Lo que sí hace es replicar las 6 líneas del clic en una sugerencia del dropdown (los dos
      `setValue`, los dos `clearErrors`, limpiar `searchTerm` y cerrar el dropdown) más
      `setModoAlta(false)`.
    - **Si aparece otro flujo que pida "un formulario dentro de un modal", este es el patrón**: un
      `useState` de vista y dos ramas en el mismo `DialogContent`, con el encabezado reflejando en
      cuál está. Es más barato que un Dialog anidado y no tiene sus problemas de foco.
    - **Hay un SEGUNDO intercambio desde el 2026-12-11: "editar → nuevo"**, vía la prop opcional
      `onAgendarOtro(slot)`. Lo hace el **padre** (`calendar-view.tsx`), no el modal:
      `setSelectedEvent(null)` + `setSelectedSlot(slot)` en el mismo handler, **sin cerrar** el
      modal. React aplica las dos en un solo render, y el efecto de apertura ve `initialData`
      indefinido + `initialDates` y resetea a modo nuevo (sin paciente, sin `consulta_id`,
      estado `pendiente`, título "Nuevo Evento"). Es el botón "Agendar otro turno en este
      horario" de la regla de negocio 15.
    - ⚠ **El buscador de pacientes vive FUERA del `useForm`** (`searchTerm`, `pacientes`,
      `showDropdown` son `useState`), así que **ningún `form.reset()` lo toca**. Todo salto de
      vista o de modo tiene que limpiarlo a mano; `agendarOtro()` lo hace antes de avisarle al
      padre.
    - ⚠ **`searchTerm` contiene SOLO lo que tecleó el usuario** (desde el 2026-12-11): lo escribe
      únicamente el `onChange` del input, y todo lo demás lo pone en `''`. Antes se precargaba
      con el nombre del paciente al abrir un turno, y eso **disparaba la búsqueda y abría el
      dropdown solo**, tapando el formulario. El nombre se sigue viendo en el campo por
      `nombrePacienteGuardado`, que vale mientras el `paciente_id` del formulario sea el
      guardado: el primer tecleo lo pone en `null` y el fallback desaparece. **No volver a
      precargar `searchTerm`.**
41. **⚠⚠ DERIVAR "EL DÍA DE HOY" VA CON `hoyAR()` (`src/lib/utils/format-date.ts`), NUNCA CON
    `new Date().toISOString().slice(0, 10)`.** El canon expone `hoyAR()`, que devuelve el día
    de hoy **en la zona del consultorio** como `"YYYY-MM-DD"`. Es la nota más reutilizable de
    su serie: el antipatrón estaba repartido en **8 sitios** y ninguno era intencional.
    - **Por qué el antipatrón está mal, y por qué se ve poco:** `toISOString()` serializa en
      **UTC**.
      · **En el cliente** falla **3 horas por día** — entre las **21:00 y las 00:00 ART**
        devuelve el día **siguiente**. Invisible en cualquier prueba diurna, que es exactamente
        por qué sobrevivió tanto.
      · **En el SERVIDOR falla SIEMPRE**, porque el runtime de Vercel es **UTC**: no hay franja
        segura, y el resto del día acierta solo por la coincidencia de que UTC y ART comparten
        el número de día.
      Es el bug de la **nota técnica 18** (formatear en la zona del runtime) aplicado a derivar
      un **día** en vez de a renderizar un instante.
    - ⚠ **CUÁNDO NO USAR `hoyAR()`:** cuando lo que se necesita **no es hoy**, sino el día de un
      **instante YA GUARDADO**. Ahí va **`formatFechaAR(<instante>, 'yyyy-MM-dd')`**. El caso
      vivo es el **nombre del archivo del PDF de consultas**
      (`api/consultas/[id]/pdf/route.ts`), que deriva el día de `consulta.fecha_hora` — un
      `timestamptz`: con `toISOString()` una consulta de las 22:00 ART se descargaba nombrada
      con la fecha del día siguiente.
    - ⚠⚠ **EL PUNTO QUE MÁS IMPORTA, Y EL QUE CASI SE PASA POR ALTO: UN STRING DE DÍA NO SIRVE
      PARA FILTRAR UNA COLUMNA `timestamptz`.** Poner `hoyAR()` donde antes había un
      `toISOString().slice(0, 10)` arregla **el día**, y puede dejar **el bug entero en pie**.
      Un literal como `"2026-09-04T00:00:00"` —sin offset— **no lo interpreta JS: lo interpreta
      POSTGRES**, en la zona de la **sesión**, que es **UTC** (verificado a nivel de cluster: no
      hay override de `TimeZone` para `authenticated` ni `authenticator`). Para filtrar un
      `timestamptz` hay que construir **INSTANTES**:
      ```ts
      const desde = parseFechaHoraAR(`${hoyAR()}T00:00`).toISOString()   // con offset
      ```
      Es la trampa de la **nota técnica 25** en el sentido de **entrada**. Los casos vivos son
      las **tres ventanas** de `components/dashboard/stats-cards.tsx` (hoy / semana / mes) y el
      corte del **límite diario** de `api/difusion/enviar/route.ts`.
      ⚠ Y el rango va **semiabierto** —`.gte(desde)` + `.lt(<día siguiente>)`, no
      `.lte(…T23:59:59)`—, mismo criterio que `lib/agenda/solapamiento.ts` (**nota 23**): el
      `lte` pierde el último segundo del día y un turno a las 23:59:30 no se cuenta.
    - ⚠ **DEPENDENCIA DEL MODO DE RENDER, y no es teórica.** `hoyAR()` se evalúa **por
      request**, así que toda ruta que lo use tiene que ser **dinámica (`ƒ`)**. Si alguna se
      volviera **prerenderizada (`○`)**, el "hoy" quedaría **congelado en la fecha del deploy**
      y las comparaciones se harían contra el día en que se compiló. Hoy son dinámicas las tres
      que lo usan —**`/dashboard`, `/certificados` y `/verificar/[codigo]`**—, verificado en la
      salida de `npm run build`. Es la misma clase de dependencia que la **nota 17** con el
      nonce de la CSP, donde `/login` y `/registro` **sí** son estáticas y por eso nunca lo
      reciben.
    - ⚠ **`hoyAR()` no lleva try/catch, a diferencia de `formatFecha`.** Su entrada es
      `new Date()` —el instante actual—, que **nunca** es inválida, así que no hay nada que
      degradar. **No copiar ese patrón** donde la fecha venga de afuera: ahí el motor
      `formatFechaAR` **LANZA** y hace falta el wrapper que degrada.
42. **⚠⚠ UN `paciente_id` QUE LLEGA DEL CLIENTE HAY QUE VALIDARLO CONTRA EL TENANT: NO LO HACE
    NADIE MÁS.** Ni la RLS ni la foreign key. `turnos_update` (y `turnos_insert`) solo miran
    **`medico_id`** —el del **TURNO**—, y `turnos_paciente_id_fkey` referencia `pacientes(id)`
    **sin filtrar tenant**: acepta el id de un paciente de **otro consultorio**. Todo endpoint
    que acepte un `paciente_id` del cliente y no lo valide **abre una fuga de aislamiento** — se
    le podría asignar a un registro propio un paciente ajeno. **No es un detalle de UX.**
    - **El criterio vive en un helper:** `verificarPacienteDelTenant(pacienteId, tenantMedicoId)`
      en **`src/lib/pacientes/verificar-paciente.ts`**. Devuelve
      `{ ok: true } | { ok: false; motivo: 'no-encontrado' | 'archivado' }`.
    - ⚠ **Es una unión discriminada con `motivo`, no un booleano**, por la misma razón que
      `resolverAcceso` (**nota 24**): las dos causas de rechazo necesitan respuestas HTTP
      **distintas** —**404** "no encontrado" contra **409** "está archivado"— y mensajes
      distintos. Un booleano las colapsaría en un solo error genérico. Y **devuelve un valor, no
      una `NextResponse`**: cada llamador redacta su propio texto (el del turnero habla de
      agendar, el de pedidos de emitir documentos).
    - ⚠ **LOS DOS DETALLES QUE LO HACEN FUNCIONAR, y sin los cuales no sirve:**
      1. **Admin client (bypass RLS), no el de sesión.** Quien gestiona la agenda **puede no
         tener `ver_pacientes`** —los permisos son independientes entre sí—, y con el cliente de sesión la
         RLS le escondería la fila: el chequeo devolvería un falso *"no existe"* para un paciente
         que **sí** es del tenant.
      2. **`.eq('creado_por', tenantMedicoId)`.** Es **lo que lo convierte en validación de
         TENANT** y no de mera existencia. ⚠ **Sin ese `.eq` el fetch no sirve para nada**,
         porque con el admin client **todas** las filas son visibles y cualquier id existente
         pasaría.
      Los dos van juntos: el admin client sin el `.eq` es peor que no chequear.
    - **Quiénes lo usan hoy: `POST /api/turnero` y `PATCH /api/turnero/[id]`.**
      ⚠ Los **POST de `pedidos`, `certificados` y `consultas`** tienen el **mismo chequeo
      INLINE** —son el patrón que este helper generaliza— y **no se migraron**. Es un refactor
      **sin cambio de comportamiento**, y son los candidatos naturales si alguien vuelve por ahí.
    - ⚠⚠ **LA ASIMETRÍA DEL PATCH ES LA PARTE NO OBVIA, Y ES DELIBERADA:** el chequeo de
      **TENANT** corre **siempre** que venga un `paciente_id` no nulo; el de **ARCHIVADO** solo
      si el paciente **CAMBIA** (`updates.paciente_id !== existing.paciente_id`).
      **Por qué:** el formulario manda **siempre** el `paciente_id` al editar (lo siembra desde
      `initialData`), así que una guarda de archivado **incondicional** dejaría los turnos de un
      paciente archivado **imposibles de editar para siempre** — ni siquiera para **moverles la
      hora**, que devolvería 409 eternamente. La **regla de negocio 9** prohíbe agendarle turnos
      **nuevos** a un archivado, **no** administrar los que ya tenía.
      ⚠ El de **tenant no se relaja**: es el que cierra la fuga de aislamiento y **no depende de
      si el valor cambió**. Mandar `paciente_id: null` es **desvincular** y no valida nada.
43. **⚠ El CSS de FullCalendar NO TIENE CAPA, y el popover del "+N más" tiene dos trampas.**
    Todo lo que sigue se descubrió al limitar la vista mes (2026-12-08).
    - **Sin capa = le gana a todo `@layer`.** FullCalendar inyecta su CSS por JS, **sin
      `@layer`**. Los overrides del proyecto viven en `@layer components` de `globals.css`, así
      que **pierden contra cualquier propiedad que FullCalendar también declare, sin importar la
      especificidad**. Esas propiedades van con **`!important`**. Las que FullCalendar no
      declara (clases propias como las de estado) no lo necesitan. Las reglas de categoría y de
      turno apagado están **fuera de capa**, al final del archivo, y ahí sí manda el orden y la
      especificidad: no moverlas hacia arriba.
    - **Trampa 1 — el popover sale TRANSPARENTE.** FullCalendar lo pinta con
      `var(--fc-page-bg-color)`, que en este proyecto vale `transparent` (el calendario no tiene
      fondo propio). Sin un `background` explícito los turnos de la grilla se ven a través.
      ⚠ **No "arreglarlo" cambiando esa variable**: la usa el resto del calendario.
    - **Trampa 2 — el popover queda ENCIMA del modal.** FullCalendar le pone `z-index: 9999`. El
      `Dialog` del turno está en 50 y el backdrop del sidebar móvil en 40: al abrir un turno
      desde la lista del día, la lista tapaba el modal. Está fijado en **30**, por debajo de los
      dos y por encima del contenido del calendario (máximo 7).
    - **`dayMaxEvents`: número, no `true`.** Con `true` el límite depende del alto de la celda y
      **el enlace "+N más" consume un renglón**: en una notebook se veían 1 o 2 turnos. Con un
      número (`4`) el enlace no cuenta. Va acotado a la vista (`views.dayGridMonth`), no como
      opción global. Ver `DESIGN.md` → *Calendario del turnero*.
    - El cuerpo del popover tiene alto máximo y scroll propio: es lo que reemplaza al "scroll
      dentro del día" que se pidió originalmente, que pelea con cómo FullCalendar calcula las
      alturas de la grilla.
44. **⚠⚠ UNA ACCIÓN QUE MANDA UN BODY PARCIAL DESCARTA LO QUE EL FORMULARIO TIENE SIN GUARDAR.
    Por eso las acciones rápidas del turno se apagan con `isDirty`, y por eso todo `setValue`
    que sea una decisión del usuario lleva `shouldDirty: true`.**
    - **El caso:** las acciones rápidas del modal del turno hacen `PATCH` con **solo
      `{ estado }`**. Si el usuario editó una nota y después tocó "Llegó", la nota se perdería
      sin ningún aviso. La fila se deshabilita mientras `isDirty` sea `true`, con una línea que
      lo explica.
    - ⚠ **`setValue` sin opciones NO recalcula `isDirty`.** Es el default de react-hook-form.
      Un `setValue` que representa una **decisión del usuario** —elegir un paciente del
      dropdown, volver del alta rápida— tiene que llevar **`{ shouldDirty: true }`**; si no, el
      formulario cambió y el flag dice que no. **Bug real encontrado en esta tanda:** elegir
      otro paciente dejaba la fila habilitada, y su PATCH habría descartado ese paciente.
      Los `setValue` que **no** son del usuario (el efecto que limpia los campos de paciente al
      cambiar de categoría) siguen sin el flag, a propósito.
    - ⚠ **Abrir un registro no debe dejarlo dirty**, o la fila nacería deshabilitada siempre.
      `form.reset(valores)` redefine los defaults y baja el flag. Se comprobó con la librería
      instalada (7.72), no leyendo la documentación.
    - **`isDirty` se lee con `useFormState({ control })`**, no con `form.formState.isDirty` en
      el render: el React Compiler (habilitado en este proyecto) podría memoizar esa lectura.
    - **Regla para el próximo caso:** antes de agregar un botón que guarde "solo un campo" en
      un formulario que edita varios, decidir qué pasa con lo no guardado. Las dos salidas
      válidas son apagar el botón con `isDirty` (lo que se hizo) o hacer que el botón dispare
      el guardado completo. La que no es válida es no decidirlo.
45. **⚠ El servidor de desarrollo puede servir CSS VIEJO, y no avisa.** Pasó el 2026-12-08: una
    rama de colores compiló, el build de producción incluía las reglas nuevas, y en el
    navegador de `npm run dev` **no se veía ninguna**.
    - **Cómo se confirmó:** el chunk de estilos que sirve el servidor de desarrollo
      (`.next/dev/static/chunks/src_app_globals_css_*.css`) tenía los valores **anteriores** de
      los tokens y ninguna regla nueva, mientras `src/app/globals.css` sí las tenía. No era el
      código.
    - **Arreglo:** frenar `npm run dev`, borrar **`.next/dev`** (es solo la caché de
      desarrollo; se regenera sola y no toca el código ni la base), volver a levantar, y
      recargar el navegador forzando la descarga (`Ctrl + Shift + R`).
    - **La causa exacta no se determinó.** En Next 16 `next build` y `next dev` usan
      directorios distintos, así que no es que el build pise al dev. Coincidió con que Claude
      Code corrió un build mientras el servidor de desarrollo estaba levantado.
    - **Por eso, como rutina:** en toda rama que toque `globals.css`, limpiar `.next/dev` antes
      de verificar en el navegador. Si un cambio de estilos "no se ve", **mirar ese chunk antes
      de sospechar del CSS**: costó una vuelta completa de diagnóstico.
46. **⚠⚠ Las estadísticas se calculan EN LA BASE, con una función, y no trayendo filas. Es la
    primera RPC que la app llama con el cliente de SESIÓN.**
    - **Por qué una función y no un `select`.** La API de Supabase devuelve, por defecto, como
      máximo **1.000 filas por pedido, y no avisa cuando corta**. Traer turnos o consultas con
      `.select()` y contarlos en el servidor de Next daría estadísticas mal **en silencio** el
      día que un consultorio pase ese número (un médico con cinco turnos por día lo pasa en un
      año). `count: 'exact', head: true` no tiene ese problema —es lo que usa el dashboard—,
      pero no alcanza para "pacientes distintos" ni para una serie por intervalo.
    - **`SECURITY INVOKER` más filtro explícito.** La RLS de `turnos`, `consultas` y
      `turnos_audit_log` sigue aplicando, y además cada consulta filtra por el consultorio de
      `auth.uid()`: el aislamiento no depende solo de las políticas.
    - **El rol se chequea ADENTRO de la función**, no solo en la página. Una RPC es un endpoint
      que cualquier usuario autenticado puede llamar directo, sin pasar por la pantalla. Rechaza
      con `42501` a quien no sea médico, y `EXECUTE` está revocado de `PUBLIC` y de `anon`.
    - **Zona horaria.** La sesión de Postgres es UTC. Todo `date_trunc` va sobre
      `columna AT TIME ZONE 'America/Argentina/Buenos_Aires'`, nunca sobre el `timestamptz`
      directo: si no, un turno de las 22:00 cae en el día siguiente.
    - **La respuesta es un `jsonb` y el compilador no la conoce.** Se valida con Zod en el
      servidor antes de usarla. Si la RPC falla o la forma no coincide, la página **no lanza**:
      muestra "No se pudieron cargar las estadísticas." y deja el error en el log.
      ⚠ **Ese mismo cartel es lo que se ve en un entorno donde la 049 no está aplicada.**
    - **`serie[].desde` es una FECHA DE CALENDARIO, no un instante** (`"2026-12-01"`).
      `new Date()` la lee como medianoche UTC, que en Argentina todavía es el día anterior. Se
      ancla al mediodía con `parseFechaHoraAR` antes de formatear. Misma familia que la nota 41.
    - **Cómo se valida una función ANTES de aplicarla.** El MCP de Claude Code es de solo
      lectura y no tiene `auth.uid()`, así que no puede ni crearla ni llamarla. Por eso el
      cálculo es **una sola consulta** entre los marcadores `-- >>> CALCULO` y `-- <<< CALCULO`,
      y la validación corre el cuerpo como bloque `DO`, sustituyendo `auth.uid()` y los
      parámetros por literales. ⚠ **No reescribir la consulta a mano para probarla**: se valida
      el mismo SQL que se va a aplicar. Aparte, los totales se recalculan con consultas
      independientes. ⚠ Lo que esa validación **no** prueba es la RLS (el MCP la bypassa): eso
      se ve recién en el navegador, con un médico y con un asistente.
    - **Costo conocido:** `reprogramados` recorre el `turnos_audit_log` del consultorio leyendo
      campos de un `jsonb`. Con el volumen actual es irrelevante; si algún día la sección tarda,
      es lo primero a mirar.
47. **⚠ Un `<input type="date">` EMITE FECHAS VÁLIDAS A MEDIO ESCRIBIR. No navegar ni guardar en
    su `onChange`.**
    - **Qué pasa.** Al tipear "2026" con el teclado, el navegador dispara `onChange` con el año
      0002, después 0020, después 0202 y recién al final 2026. Las cuatro son fechas válidas.
    - **Mordió dos veces el mismo día (2026-12-14):**
      1. **El rango personalizado de `/estadisticas`** navegaba en cada cambio. Con el año a
         medio escribir, el servidor descartaba el rango, caía a "Este mes" y desmontaba los
         campos en mitad del tipeo. **Arreglo:** los campos solo guardan estado local, y un botón
         **"Aplicar"** (o Enter) navega.
      2. **Hay un turno con fecha en el año 0006** en una cuenta de prueba: un error de tipeo al
         cargarlo. Con ese dato, "Todo el historial" pedía unos 24.000 meses y la función
         rechazaba el pedido. **Arreglo:** al buscar el inicio del historial, la función ignora
         fechas anteriores al **año 2000** (`v_piso`), y `resolverPeriodo` aplica el mismo piso
         al rango personalizado (`FECHA_MINIMA_PERSONALIZADO`).
         ⚠ **Las dos constantes van juntas:** si se cambia una, cambiar la otra.
         Desde el 2026-12-21 la constante vive en `lib/utils/dias-calendario.ts` y los dos
         campos con "Aplicar" son el componente compartido `RangoPersonalizado`; los usa
         también Métricas.
    - **Lo que NO está arreglado:** el formulario de turnos sigue aceptando cualquier año. Está
      anotado en `PENDIENTES.md` → Bloque A → *Estadísticas*.
    - **Regla para el próximo campo de fecha:** se confirma con una acción explícita (botón,
      envío del formulario o salir del campo), y el servidor valida un rango razonable de años.
48. **⚠⚠ La app NO imprime bien desde el navegador, salvo las páginas que lo piden. Cómo se
    pide, y las cuatro trampas de imprimir.** Hecho para `/estadisticas` el 2026-12-15.
    - **Por qué no imprime:** el contenido de toda el área autenticada vive dentro de la
      cadena de contenedores de alto fijo y `overflow` del armazón (nota 32). Con Ctrl+P sale
      solo lo que entra en la ventana, cortado en la primera hoja. Eso sigue siendo así en
      **todas las páginas que no lo piden**, a propósito: no se cambió su comportamiento.
    - **Cómo lo pide una página:** su contenedor raíz lleva el atributo
      `data-pagina-imprimible`. El bloque `@media print` del final de `globals.css` se
      condiciona con `html:has([data-pagina-imprimible])` —sin JavaScript— y, solo ahí, deja
      los contenedores del armazón en flujo normal y oculta sidebar, header y backdrop.
    - **Los `data-shell` de `layout-shell.tsx`, `sidebar.tsx` y `header.tsx` son SOLO para
      esas reglas.** No tienen efecto en pantalla. ⚠ Las **clases** de la cadena de alturas no
      se tocaron y no hay que tocarlas (nota 32): por eso se apunta por atributo y no por clase.
    - ⚠ **Trampa 1 — capas, otra vez (nota 43).** Las reglas de impresión van **sin capa y sin
      `!important`**: una regla sin capa les gana a las utilidades de Tailwind, que viven en
      una. Con `!important` el orden entre capas **se invierte** y ganarían las utilidades.
    - ⚠ **Trampa 2 — los fondos no se imprimen.** Por defecto el navegador descarta los
      colores de fondo: las barras de las listas, sus pistas y los fondos de los íconos
      salían en blanco. La página lleva `print-color-adjust: exact` (y su prefijo), que se
      hereda. El fondo general de la app queda fuera, así que el papel sale blanco.
    - ⚠ **Trampa 3 — entre Ctrl+P y la captura de la hoja NO corre JavaScript.** Un gráfico
      responsivo se queda con el ancho de la pantalla y sale cortado. Por eso
      `turnos-chart.tsx` dibuja **dos** gráficos con la misma definición: el de pantalla
      (responsivo, con tooltip y animación, que no se imprime) y uno **solo para imprimir**, de
      tamaño fijo y sin animación, que se escala al ancho de la hoja con CSS gracias al
      `viewBox` del `svg`.
      - ⚠ El de impresión vive **fuera de la vista**, no con `display: none`: recharts mide
        texto en el DOM, y un elemento sin caja mide cero.
      - ⚠ La leyenda es **HTML propio**, no el componente de recharts: ese se posiciona en
        absoluto con anchos en píxeles y no acompaña al gráfico cuando se escala.
      - Costo aceptado: el gráfico se dibuja dos veces en cada render.
    - ⚠ **Trampa 4 — lo que es solo para el papel se calcula al RENDERIZAR, no al imprimir.**
      "Impreso el …" es el día en que se cargó la página. Si queda abierta de un día para otro
      sin recargar, sale la fecha anterior. Aceptado: cada cambio de período vuelve a
      renderizar.
    - **Ninguna card se parte entre dos hojas** (`break-inside: avoid` sobre las cards de la
      página imprimible).
    - **Verificación:** nada de esto se puede comprobar compilando. Se revisó el CSS generado
      por el build (qué regla quedó en qué capa) y después se miró la vista previa de
      impresión en el navegador, con el botón y con Ctrl+P.
    - **Para sumar otra página:** el atributo en su raíz, `print:hidden` en lo que no deba
      salir, y mirar la vista previa. Si tiene un gráfico responsivo, vale la trampa 3.
    - **Segunda página imprimible: Métricas del paciente (2026-12-16).** Lo que sumó:
      - **Piezas compartidas** para no copiar: `BotonImprimir` (`components/shared/`) y, en
        `grafico-comun.tsx`, `GraficoSoloImpresion` con su tamaño y su estilo de escalado.
        ⚠ El botón **no se oculta solo**: lo oculta el contenedor de acciones de cada página.
      - ⚠ **Trampa 5 — una tabla más larga que una hoja.** Tres cosas la cortaban mal:
        1. La regla general "ninguna card se parte" mandaba la card entera a la hoja
           siguiente. La card de registros lleva `data-imprimir-partible`, que la exceptúa.
           Le gana a la regla general por **especificidad**, no por orden.
        2. `ui/card.tsx` recorta su contenido y `ui/table.tsx` envuelve la tabla en un
           contenedor con scroll horizontal. **Un contenedor que recorta o scrollea puede
           paginarse como un bloque indivisible.** En una página imprimible los dos quedan sin
           recorte. No se tocaron los componentes de `ui/`: se resuelve desde `globals.css`.
        3. Las filas no se parten, el encabezado de la tabla se repite en cada hoja y el
           título de la card no queda solo al pie.
      - La regla del contenedor de la tabla vale para **toda** página imprimible; la de la
        card partible, solo para la que lleve el atributo.
      - **Cómo se probó la tabla larga sin tener una:** en el diálogo de impresión, con la
        escala al 200 %.
49. **⚠ Preferencias en `localStorage` con `useSyncExternalStore`: el snapshot tiene que ser
    ESTABLE, y conviene guardar lo que se APAGA.** Segundo uso del patrón de
    `use-view-mode.ts`, en `use-bloques-estadisticas.ts` (2026-12-15).
    - ⚠ **`getSnapshot` devuelve el STRING CRUDO de `localStorage`, no la lista parseada.**
      React compara snapshots por identidad: un array nuevo en cada llamada es "otro valor"
      cada vez y el componente entra en bucle. El parseo va aparte, memoizado, y descarta JSON
      inválido e ids que no existen.
    - **Se guardan los bloques OCULTOS, no los visibles.** Un bloque que se agregue más
      adelante nace visible para todos, sin migrar la preferencia de nadie. Sin ocultos, la
      clave se borra.
    - **Al escribir se parte de lo guardado en ese momento**, no del valor del último render:
      dos cambios seguidos no se pisan.
    - **En el servidor y en la hidratación todo está visible**, así que al recargar la página
      un bloque oculto se ve un instante y desaparece. **Aceptado.** Evitarlo exige guardar la
      preferencia en una cookie, que el servidor sí puede leer; no se hizo.
    - **Varios componentes comparten el estado sin Context:** el almacén es el propio
      `localStorage` más una lista de suscriptores a nivel de módulo. `localStorage` no avisa a
      la pestaña que escribe, así que al guardar se notifica a mano; el evento `storage`
      sincroniza las demás pestañas.
    - **El envoltorio de cada bloque no agrega ningún elemento** (devuelve sus hijos o nada).
      La grilla de los dos bloques de abajo depende de eso: se acomoda sola con CSS cuando
      queda un solo hijo o ninguno, sin recibir el estado.
    - Claves vigentes: `amauta:view:notas`, `amauta:view:difusion` y
      `amauta:bloques:estadisticas`. Convención: `amauta:<qué>:<sección>`.
50. **⚠⚠ EL CATÁLOGO DE PARÁMETROS CLÍNICOS: primera pieza de la generalización. Cinco
    invariantes que no hay que romper.** Hecho el 2026-12-16, junto con Métricas.
    - **Para qué existe.** La app nació para un diabetólogo y se va a abrir a cualquier
      profesional de la salud, cada uno con sus módulos de parámetros y, más adelante, con
      parámetros propios. Hasta esta rama, "qué se mide" estaba repartido entre la tabla, el
      formulario, la validación, la vista y el PDF. El catálogo es el lugar único.
    - **Invariante 1 — solo `src/lib/parametros/` nombra parámetros o especialidades.** Ninguna
      página ni componente nuevo escribe `peso_kg` ni "metabólico": recorren el catálogo.
      ⚠ El código viejo (formulario, vista y PDF de la consulta) todavía los nombra; se migra
      con la generalización.
    - **Invariante 2 — los componentes reciben mediciones**, nunca filas de `consultas`.
    - **Invariante 3 — UNA función sabe de dónde salen los valores**
      (`medicionesDesdeConsultas`). Hoy, de columnas fijas. El origen de cada parámetro es una
      unión con dos casos (`columna` y `calculado`) y un chequeo exhaustivo: al sumar el
      tercero —valores en un campo flexible— **no compila** hasta atenderlo ahí.
    - **Invariante 4 — las funciones de métricas reciben el catálogo por ARGUMENTO.** Hoy la
      página les pasa el único que existe. Con un catálogo por profesional, cambia qué se les
      pasa, no ellas.
    - **Invariante 5 — los módulos de `lib/parametros/` son neutros** (sin servidor, sin React,
      sin íconos): los consumen Server Components, Client Components y un schema de Zod.
    - ⚠ **El catálogo es SOLO DATOS; no lleva funciones.** Viaja del servidor a componentes de
      cliente, y una función no se puede pasar así; además, el día que el catálogo de un
      profesional venga de la base, va a llegar como datos. Por eso el IMC no guarda su
      fórmula: guarda un nombre (`formula: 'imc'`) y la función vive en `calculos.ts`.
    - ⚠ **Los rangos del catálogo son la validación con la que se guardan consultas reales.**
      `consulta.schema.ts` los lee con `rangoDeCarga`. Cambiar un rango cambia qué acepta el
      formulario. `rangoDeCarga` lee siempre el catálogo **base**, no el de un profesional:
      las columnas fijas de `consultas` no dependen de quién las use.
    - **Agregar un parámetro** es una entrada en el catálogo (más su lugar de guardado). Si es
      graficable y no pertenece a una métrica compuesta, **aparece solo** en el selector: se
      probó con un parámetro inventado. **Agregar una especialidad** es agregar un módulo.
    - **Decisiones que quedan para la generalización** (están en `PENDIENTES.md`):
      - `consultas.campos_extra` ya es un campo flexible, pero de texto libre: no tiene clave
        estable, unidad ni número garantizado. Hay que decidir si se reemplaza, convive o se
        migra, para no tener dos lugares de "parámetros propios" con reglas distintas.
      - Las etiquetas de un mismo parámetro difieren entre vista, formulario, validación y
        PDF; el catálogo puede pasar a ser la fuente de todas.
      - La fórmula del IMC está escrita cuatro veces (catálogo, vista, formulario y PDF).
    - **Del gráfico de Métricas:** el eje horizontal es de **tiempo real**, no una categoría
      por consulta: dos controles separados por seis meses se ven más lejos que dos separados
      por una semana. Las líneas son rectas y no suavizadas, porque entre dos consultas no hay
      datos y una curva los insinuaría.
51. **⚠⚠ LA RLS DECIDE QUÉ FILAS, NO QUÉ COLUMNAS. "Solo el propio perfil" no alcanza si el
    perfil guarda el rol, el consultorio y los permisos.** Aprendido con los dos huecos de
    `profiles` que cerró la migración 050 (diciembre de 2026).
    - **El hueco de escritura.** La política era "cada uno actualiza su propia fila", y el rol
      `authenticated` tenía UPDATE sobre **todas** las columnas. La app solo dejaba cambiar
      nombre, matrícula o firma, pero la base aceptaba que un usuario se cambiara `role`,
      `medico_id` o `ver_historia_clinica` con una llamada directa. ⚠ **Lo que la app no
      ofrece no es una protección:** la base es alcanzable sin pasar por la app.
    - **El arreglo son privilegios por columna:** se revoca el UPDATE de tabla y se concede
      solo sobre `full_name`, `titulo`, `matriculas`, `dni`, `firma_url`, `logo_url` y
      `avatar_url`. `role`, `medico_id` y los permisos los escribe **solo el servidor, con el
      cliente admin** (aprobar una solicitud, desvincular, cambiar permisos).
      ⚠ **Para sumar un dato que el usuario pueda editar de su perfil hay que agregarlo a ese
      GRANT** en una migración. Sin eso, guardar falla con "permission denied".
    - **El hueco de lectura.** Una rama de la política decía "si sos médico, ves todo", sin
      filtro de consultorio. Probablemente nació para que el médico viera a quien le pide
      vincularse; pero **todo lo que cruza consultorios ya iba por el cliente admin**
      (búsqueda de médico, solicitudes, datos del firmante de un documento). La rama no la
      usaba nadie.
    - **Regla que queda:** con el cliente de **sesión** solo se lee y se escribe dentro del
      propio consultorio. Lo que cruza consultorios va por el servidor con el cliente admin,
      con su chequeo de autorización explícito.
    - **Efecto colateral aceptado:** un médico ya no lee el perfil de un asistente
      desvinculado. En sus mensajes viejos el nombre sale como "Desconocido".
    - **Cómo se probó, sin explotarlo:** un guion para el SQL Editor que simula a un médico, a
      un asistente y a un visitante sin sesión (cambia de rol y fija los datos del token
      dentro de un bloque que **siempre se revierte**) e intenta lo que antes se podía. Está
      en el `RESPUESTA.md` de la rama y sirve de molde para probar cualquier otra política.
    - ⚠ **Trampa al leer privilegios:** las vistas de `information_schema` devuelven vacío si
      quien consulta no es miembro del rol consultado. Los privilegios reales se leen del
      catálogo (`aclexplode` sobre `pg_class.relacl` y `pg_attribute.attacl`).
    - ⚠ **Hay más tablas con el mismo patrón** (una política de UPDATE que no limita columnas
      ni estados): están relevadas en `PENDIENTES.md` → Bloque B.
52. **⚠ EN UNA PANTALLA TÁCTIL, FULLCALENDAR NO SELECCIONA CON UN TOQUE: hay que mantener
    apretado un segundo.** Es lo que hacía que desde el celular costara abrir un turno nuevo
    (diciembre de 2026). Versión revisada: `@fullcalendar/interaction` 6.1.20.
    - **`select` y `dateClick` son dos cosas distintas.** `select` es una selección: con
      mouse sale con un clic o un arrastre; en táctil exige mantener apretado
      (`longPressDelay`, 1000 ms por defecto). `dateClick` sale con cualquier toque que no
      haya sido un scroll. El turnero solo escuchaba `select`.
    - **Regla que queda:** con **mouse** manda `select`, como siempre, y `dateClick` se
      ignora (un clic dispara los dos). En **táctil** un toque lo resuelve `dateClick`, y
      `select` solo resuelve la selección de varios renglones (apretar y arrastrar).
    - **Un gesto, un modal.** Un toque largo sin mover dispara **los dos**: primero `select`,
      de un solo renglón, y un instante después `dateClick`. Por eso `select` **descarta** la
      selección táctil de un solo renglón (o de un solo día en el mes). Sin ese descarte se
      abrirían dos modales con franjas distintas.
    - **Cómo se sabe si fue un toque:** por el tipo del evento original que FullCalendar pasa
      en `jsEvent` (empieza con "touch"). La librería escucha eventos de mouse y de toque,
      no Pointer Events, y después de un toque ignora los eventos de mouse que el navegador
      emula. ⚠ No usar `instanceof TouchEvent`: Safari de escritorio no tiene ese constructor.
    - **El toque se lleva a la media hora** (10:10 y 10:20 proponen 10:00 a 10:30). Los
      renglones de la grilla son de 10 minutos, finos para un dedo; así la zona de toque
      son tres renglones. El **clic con mouse sigue proponiendo 10 minutos**: no se cambió.
    - **No bajar `longPressDelay`** para "arreglar" el toque: es lo que distingue un toque de
      una selección, y también gobierna el arrastre de eventos.
    - **Cómo se probó:** un banco aparte con la misma versión y la misma lógica, en un Chrome
      real con táctil emulado: toque corto, toque largo, apretar y arrastrar, scroll y toque
      en el mes. ⚠ **No se probó en Safari de iPhone.** En Chrome el clic que el navegador
      manda después del toque llega **antes** que `dateClick`; si en otro navegador llegara
      después, caería sobre el modal recién abierto y podría activar algo adentro.
    - **La vista activa se lee del calendario** (`datesSet`), no de un estado paralelo. El
      efecto que elige la vista según el ancho solo fija el **valor por defecto** al montar
      y al cruzar los 768 px; no pisa lo que eligió el usuario.
    - ⚠ **Limitación conocida, anterior a esta rama:** la grilla dibuja en la zona horaria
      **del dispositivo** y los formularios trabajan en hora de Argentina. Con el dispositivo
      en otro huso, lo que se toca en la grilla abre el formulario con otra hora. El botón
      creador no tiene el problema. Ver `PENDIENTES.md` → *El turnero en el celular*.
53. **⚠⚠ LO CERRADO NO SE EDITA NI SE BORRA, Y LO OBLIGA LA BASE. "La app no lo ofrece" no es
    una protección.** Aprendido con la migración 051 (diciembre de 2026), que cerró seis
    reglas de conservación que solo respetaba la app. Continúa la nota 51.
    - **Qué puede hacer hoy un usuario, llame por donde llame:**
      - *Consulta:* editar solo un **borrador**. Pasarla a finalizada exige el permiso de
        finalizar; guardarla como borrador, el de crear. Una finalizada no admite cambios.
      - *Pedido o certificado:* lo único posible es **anularlo**, y solo el médico. La única
        columna que un usuario puede escribir es `estado`, de emitido a revocado.
      - *PDF de un documento:* se sube una vez. El bucket `documentos` no tiene política de
        UPDATE ni de DELETE.
      - *Mensaje individual recibido:* solo `leido` y `leido_at`.
      - *Paciente:* no se borra si tiene consultas, estudios, evoluciones, pedidos,
        certificados o recetas. Lo frena la clave foránea.
    - ⚠ **Trampa del `WITH CHECK`.** Si una política de UPDATE no lo tiene, Postgres le
      aplica el `USING` a la fila **nueva**. En `consultas_update` el `USING` exige estado
      borrador: sin un `WITH CHECK` propio, **finalizar fallaría siempre**. No simplificarlo.
    - ⚠ **Un borrado en cascada no pasa por la RLS de la tabla hija.** `consultas_delete`
      ya impedía borrar una finalizada, pero borrar el **paciente** se la llevaba igual. La
      conservación de una tabla hija se defiende en la clave foránea (RESTRICT), no solo en
      sus políticas. Al crear una tabla con datos clínicos: RESTRICT hacia `pacientes`.
    - **Lo que la base le prohíbe al usuario lo escribe el servidor con el cliente admin**,
      después de sus propios chequeos y con la guarda de consultorio escrita a mano (admin
      saltea RLS). Es el caso de la ruta del PDF: la escribe `persistirPdfDocumento`
      filtrando por id y por `firmado_por`.
    - **Un endpoint que ninguna pantalla usa es superficie de ataque.** Los dos PATCH de
      documentos emitidos existían sin llamadores y dejaban reescribir un documento firmado.
      Se quitaron. Antes de dejar un handler "por si acaso", preguntarse qué permite.
    - **Para sumar una escritura nueva sobre `pedidos`, `certificados` o
      `mensajes_internos`** hay que ampliar el GRANT por columna en una migración, o hacerla
      desde el servidor con admin. Sin eso falla con "permission denied".
    - **`recetas` está fuera:** hoy no se emiten. Cuando se emitan, mismas reglas que pedidos
      y certificados.
    - **Orden de despliegue cuando una migración le quita privilegios al código viejo:**
      primero el código, después la migración. Acá se hizo al revés (para probar en local
      antes del merge) y se aceptó la ventana: con el código viejo y la 051, un documento
      emitido no guardaba su PDF, aunque se descargaba regenerado.
    - **Cómo se probó:** un guion para el SQL Editor con una fila por chequeo. Cada intento
      corre simulando el rol dentro de un sub-bloque que siempre se revierte, y el resultado
      sobrevive en una variable de sesión, no en una tabla. Sirve antes y después de migrar:
      antes, fallan los huecos. Está en el `RESPUESTA.md` de la rama.
    - **Cambio de comportamiento menor:** anular un documento ya anulado responde "no
      encontrado" en vez de anularlo otra vez. Solo ocurre con una página vieja abierta.
54. **PERÍODOS POR MESES DE CALENDARIO, Y LO COMPARTIDO SE EXTRAE.** Aprendido al sumarle
    períodos a Métricas (diciembre de 2026). Continúa las notas 41, 47 y 50.
    - **"Hace N meses" es el mismo día del mes, no N × 30 días.** `restarMeses` baja el mes
      y, si el día no existe (31 de mayo menos tres meses), toma el último día del mes de
      destino, 28 o 29 de febrero. Se hace con aritmética pura, sin `Date`.
      ⚠ Por qué importa: con una cantidad fija de días, un control hecho "hace tres meses
      justos" queda afuera por uno o dos días, en cualquier profesión que cite por meses.
    - ⚠ **Hay dos "Últimos 3 meses" en la app y significan cosas distintas.** En Métricas son
      meses de calendario. En Estadísticas son 90 días, porque el período se compara con el
      anterior y los dos tienen que medir lo mismo. No unificarlos sin revisar esa
      comparación.
    - **Los preajustes son datos** (`preajustes.ts`): clave, etiqueta y meses. La lógica los
      recibe por argumento y **solo la página** elige qué lista pasar. Es el sexto invariante
      de generalización, junto a los cinco de la nota 50. Una clave de la URL que no esté en
      la lista cae a "todo el historial"; `todo` y `personalizado` están reservadas.
    - **El filtro es en memoria y semiabierto:** entra lo que está entre la medianoche AR del
      primer día y la medianoche AR del día siguiente al último. Se filtra en memoria, y no
      en la consulta, porque hace falta saber también cuántos registros hay fuera del
      período (para la lista de métricas y para el aviso).
    - **La URL es la única fuente de verdad:** `metrica`, `periodo` y, en personalizado,
      `desde` y `hasta`. Sin `periodo` es todo el historial. Cambiar un filtro escribe
      siempre la métrica que se está viendo, para que no salte a la por defecto.
    - **Extraer en vez de copiar, y demostrar que no cambió nada.** La aritmética de días
      era privada de Estadísticas. Se movió a un módulo compartido y se comparó la salida
      vieja contra la nueva en una grilla grande de fechas y parámetros, también con el
      runtime en UTC. Es el mismo método que se usó con el schema de consultas (nota 50):
      cuando se mueve lógica pura, se guarda una copia y se comparan las salidas.
    - ⚠ **Límite conocido:** la consulta trae las consultas finalizadas del paciente en orden
      ascendente y sin tope propio. Si un paciente pasara de 1.000 (nota 46), se perderían
      las **más recientes** y un período corto quedaría vacío. Al 2026-12-21 el paciente con
      más consultas tenía 25.
55. **DINERO EN EL CÓDIGO, Y TABLAS NUEVAS QUE NACEN CON TODO ABIERTO.** Aprendido en la
    primera rama de Finanzas (migración 052, diciembre de 2026).
    - **La moneda es un dato, en un solo archivo** (`lib/finanzas/moneda.ts`): código,
      formato, símbolo y separadores. Hoy peso argentino. Nada más en el código debería
      escribir "$" ni asumir el formato.
    - **Un importe se guarda con dos decimales** (`numeric(12,2)`, tope 9.999.999.999,99) y
      viaja como número. ⚠ **No se suman importes en JavaScript:** los decimales binarios
      dan centavos de más o de menos. Las sumas van en la base.
    - **Leer un importe escrito por una persona** (`parseImporte`), en formato argentino:
      - "1.500" es mil quinientos: un punto seguido de exactamente tres dígitos es de miles;
      - un solo punto con uno o dos dígitos detrás es decimal ("40000.50");
      - con punto y coma, solo el orden argentino ("1.500,25"); el inglés se rechaza;
      - **más de dos decimales se rechaza, no se redondea**, y no hay signo;
      - lo ambiguo devuelve "no es un importe" en vez de adivinar.
      ⚠ La base sí redondea en silencio un tercer decimal. La app nunca se lo manda.
    - **El precio viaja al servidor como texto** y lo interpreta la misma función allá. El
      formulario la usa para avisar antes de enviar, pero manda la del servidor.
    - ⚠ *Desde la migración 054 (nota 57) los privilegios por defecto son más chicos; la
      regla de abajo sigue valiendo igual.*
    - ⚠⚠ **Una tabla nueva nace con TODOS los privilegios para `anon` y `authenticated`**,
      por los privilegios por defecto del esquema `public` (incluido TRUNCATE, que no pasa
      por RLS). Toda migración que cree una tabla tiene que hacer, en este orden: activar
      RLS, **revocar todo** a esos dos roles y conceder solo lo necesario, con UPDATE por
      columna si hay columnas que el usuario no debe tocar. `servicios` es el molde.
    - **Orden de despliegue de una migración ADITIVA: primero la migración.** Es el caso
      inverso al de la nota 53. El código nuevo pide las columnas nuevas al cargar el
      perfil, en toda página; sin la migración esa lectura falla, el layout no encuentra
      el perfil y **manda a todos a la vinculación de asistentes, médicos incluidos**.
    - ⚠ **Trampa de los guiones de prueba: la base es Postgres 17 y las copias
      descartables suelen ser versiones anteriores.** Un chequeo del guion de la 052 pasó en
      Postgres 14 y falló en la base real: concatenaba un texto con una columna del catálogo
      de tipo carácter interno (`polcmd`), y en 17 eso es ambiguo. Se arregla convirtiendo a
      texto de forma explícita. Regla: en un guion, todo lo que se concatena del catálogo
      lleva su conversión a texto, y un chequeo que falla con un error de sintaxis o de
      tipos **es un error del guion**, no de la migración: se verifica aparte.
    - ⚠ **Conocido y sin resolver:** cuando el médico le cambia un permiso a un asistente,
      el asistente lo ve recién al recargar. El refresco en vivo no puede funcionar porque
      `profiles` no está publicada para Realtime. Ver `PENDIENTES.md`.
56. **EL DINERO SE ESCRIBE SOLO POR FUNCIONES DE LA BASE.** Aprendido en la rama de cobros
    (migración 053, diciembre de 2026). Es el primer lugar de la app donde un usuario **no
    puede escribir una tabla ni siquiera con permiso**.
    - **Por qué.** Un cobro son dos filas que tienen que nacer juntas (el cargo y el cobro)
      con reglas entre ellas. Con escritura directa, cada regla habría que repetirla en una
      política, y aun así una fila podría quedar sin la otra. Con una función, la operación
      es entera o no es, y las reglas están en un solo lugar.
    - **Cómo.** Las tablas del dinero solo tienen lectura para los usuarios. Se escriben
      con funciones: en la 053, `registrar_cobro` y `anular_cobro`; **desde la 055**,
      `registrar_cargo`, `registrar_pago`, `anular_cobro` y `anular_cargo` (nota 58).
      Corren con los privilegios del dueño y **hacen ellas mismas todos los chequeos**:
      sesión, consultorio, permisos, que el paciente, el servicio y el turno sean del
      consultorio, importes, fecha. ⚠ Una función así **saltea la RLS**: lo que no chequee
      ella, no lo chequea nadie.
    - **Los errores salen con una clave estable** en el mensaje (`finanzas.turno_ya_cobrado`,
      `finanzas.sin_permiso`…), con código de permiso o de regla. La app **traduce la clave
      a un texto en un solo archivo** (`lib/finanzas/errores.ts`). Una clave nueva en la
      base sin su texto cae en un mensaje genérico y queda en el log.
    - **Leer:** ⚠ **esto cambió con la 055; vale la nota 58.** En la 053 la caja corría
      con los permisos de quien la llamaba y la RLS decidía sola qué se veía, con una
      excepción (`turno_tiene_cobro`, que contestaba solo sí o no). Desde la 055, quien
      solo registra **no lee las tablas**: lee por funciones que corren como el dueño.
    - ⚠ **Una función nueva nace ejecutable por cualquiera**, visitantes sin sesión
      incluidos: es el comportamiento de Postgres, igual que las tablas de la nota 55. Toda
      migración que cree una función tiene que quitarle la ejecución al público y dársela
      solo a los usuarios con sesión.
    - **"Hoy" lo resuelve la base** (`hoy_ar()`), no el servidor de la app. La app manda
      la fecha vacía cuando es hoy, también al pedir la caja: así no hay un cobro que caiga
      en otro día por la diferencia de relojes cerca de la medianoche. ⚠ `hoy_ar()` es el
      **único lugar de la base** donde está escrita la zona horaria para Finanzas: cuando
      la zona sea de cada profesional, cambia ahí.
    - **Los importes no se redondean en silencio.** La base rechaza un tercer decimal en
      vez de redondearlo (la nota 55 advierte que una columna sí redondea).
    - **Las sumas de la caja vienen hechas de la base.** La pantalla no suma importes, ni
      siquiera para mostrar un total: el pie del formulario muestra lo que paga el
      paciente, no "paciente más obra social". (Desde la 055 hay **una** resta permitida,
      solo para mostrar: nota 58.)
    - **Una regla declarada vale más que una chequeada.** Tres cosas están en la tabla y no
      solo en la función, para que ni un error futuro de la función pueda romperlas:
      - un turno, como mucho un cargo vigente (índice único parcial). Es lo que resuelve
        dos cobros **al mismo tiempo**: el chequeo previo de la función no alcanza;
      - un cobro es del mismo consultorio y del mismo paciente que su cargo (clave foránea
        compuesta; desde la 055, son dos, en la tabla de aplicaciones);
      - una anulación está completa (quién, cuándo y por qué) o no está.
    - **Copiar en el momento lo que puede cambiar.** El concepto, el nombre de la obra
      social y el medio de pago se guardan como texto en el cobro. Renombrar un servicio,
      cambiarle la obra social al paciente o sacar un medio de la lista no reescribe lo ya
      cobrado.
    - **Permiso que depende de otro.** `registrar_cobros` exige además `ver_pacientes`. Se
      pide igual en la función, en las acciones de servidor y en lo que la pantalla ofrece
      (nota 24: el chequeo de la app pide lo mismo que la base).
    - ⚠ **Dos criterios de "hoy" que hoy coinciden.** Lo que ve quien solo registra se
      decide por la **fecha del cobro**; lo que puede anular, por el **día en que lo
      registró**. Coinciden porque ese usuario solo puede registrar con fecha de hoy. Si
      eso cambiara, hay que alinearlos.
    - **Cómo probar una migración así.** Postgres está disponible en el entorno de trabajo:
      se arma una base local con la estructura mínima (los roles, la función que lee el
      usuario del token y las tablas que toca), se aplica la migración y se simula cada
      rol. El guion para la base real se prueba primero ahí, incluida la comprobación de
      que **detecta** un permiso roto. ⚠ Sigue valiendo la trampa de versiones de la nota 55.
57. **PRIVILEGIOS: LO QUE VIENE DADO POR DEFECTO, Y QUIÉN NECESITA QUÉ.** Migración 054
    (diciembre de 2026). Complementa las notas 55 y 56.
    - **Hay dos barreras, y conviene que estén las dos.** El **privilegio** dice si un rol
      puede tocar una tabla; la **RLS** dice qué filas. Durante mucho tiempo la app se
      apoyó solo en la segunda: los visitantes sin sesión tenían todos los privilegios y
      los frenaba que ninguna política les aplicara.
    - ⚠ **Un visitante sin sesión no necesita nada en el esquema público.** El ingreso y el
      registro van por el servicio de autenticación; la verificación pública de documentos
      y el cron usan la clave de servicio. **Si alguna vez una pantalla sin sesión necesita
      leer una tabla, hay que darle ese permiso a propósito**, y pensarlo dos veces: lo
      habitual en esta app es resolverlo en el servidor con la clave de servicio.
      - Consecuencia visible: una consulta sin sesión ya no devuelve una lista vacía;
        devuelve un error de permisos.
    - **Qué tiene un usuario con sesión:** leer, insertar, modificar y borrar filas, donde
      la RLS lo deje. Nada más. Vaciar una tabla de un golpe no pasa por la RLS, y por eso
      se quitó, junto con otros tres privilegios que la API no usa.
      - `rate_limits` no la toca ningún usuario, y el registro de auditoría de turnos es
        de solo lectura: los escribe la base.
    - **Las funciones auxiliares de las políticas** (`get_medico_id`, `get_user_role`,
      `get_user_medico_id`, `check_permiso`) las ejecutan solo los usuarios con sesión y el
      servidor. Tienen que poder ejecutarlas, porque **las políticas RLS corren con los
      permisos de quien consulta**, también las de los archivos guardados.
      - ⚠ **Sin resolver:** un usuario con sesión puede preguntarles por el rol o los
        permisos de **otro** usuario si conoce su id. Cerrarlo es cambiar el cuerpo de
        funciones que usan todas las políticas. Ver `PENDIENTES.md` → Bloque B.
      - Las dos `check_asistente_*` ya no las usa nadie: son anteriores a los permisos
        granulares. Quedan para borrar.
      - Las funciones de trigger no se tocaron: la API no las expone, y una de ellas la
        dispara el servicio de autenticación al registrarse alguien.
    - **Los privilegios por defecto se cambiaron**, para lo que se cree de ahora en más en
      el esquema público: sin sesión, nada; con sesión, solo filas.
      - ⚠ **No releva de la regla de la nota 55:** una tabla nueva sigue teniendo que
        activar RLS y conceder solo lo necesario. Es un piso, no un reemplazo.
      - ⚠ **Para las funciones no hay un equivalente por esquema:** una función nueva
        sigue naciendo ejecutable por cualquiera, y cada migración tiene que quitárselo a
        mano (nota 56).
    - ⚠ **Requiere Postgres 17:** uno de los privilegios que quita no existe en versiones
      anteriores. La base real es 17; una copia local más vieja no puede aplicar la 054.
    - **Ya hay cómo probar en la misma versión que producción.** Además del Postgres del
      entorno de trabajo (versión 16), se puede levantar un Postgres 17 dentro de un
      programa, instalado desde el registro de paquetes, y correr ahí las migraciones y
      los guiones tal cual. Con eso la trampa de versiones de la nota 55 deja de ser un
      riesgo: los guiones de la 053 y de la 054 se probaron en 17 antes de ir a la base.
      - Lo que una réplica local **no** tiene son los servicios de Supabase: archivos,
        autenticación y la API. Una migración de privilegios se cierra recorriendo la app
        a mano, y lo que más importa mirar es **abrir un archivo guardado**.
    - **Cómo se releva antes de quitar un privilegio:** qué roles lo tienen, qué políticas
      aplican a cada rol, qué funciones llaman las políticas y con qué permisos corren, y
      qué hace el código en las rutas sin sesión. Y el guion de prueba tiene que mostrar
      las dos cosas: que lo que se quiso cerrar quedó cerrado y que **lo demás sigue
      andando**.
58. **UNA DEUDA NO SE GUARDA: SE CALCULA. Y QUIEN SOLO REGISTRA LEE POR FUNCIONES.**
    Migración 055 (diciembre de 2026). Continúa la nota 56, y la corrige donde se indica.
    - **El modelo son tres tablas.** El **cargo** es lo que se debe por una atención; el
      **cobro** es plata que entró; la **aplicación** dice qué parte de qué cobro paga qué
      cargo. En la 053 un cobro apuntaba directo a su cargo, y eso solo servía mientras
      el paciente pagara todo en el momento.
      - Hoy cada cobro tiene **una sola** aplicación. La tabla existe para que un pago
        pueda repartirse entre varias atenciones (la rama que sigue) sin volver a migrar
        datos de dinero.
      - **Por qué se hizo en este momento:** el consultorio real todavía no tenía cobros.
        ⚠ Ya los tiene: el próximo cambio de modelo en estas tablas migra datos reales.
    - ⚠ **Lo que se debe no está escrito en ninguna columna.** Es el importe del cargo
      menos sus aplicaciones de cobros **vigentes**. El estado de una atención (pendiente,
      parcial, pagada, cubierta, anulada) tampoco se guarda: se deduce. Un saldo guardado
      puede quedar desfasado de sus pagos; uno calculado, no.
    - **`inicial`** marca la aplicación del pago que nació junto con la atención. Decide
      qué pasa al anular (regla 18): anular el pago inicial de una atención sin otro pago
      vigente anula también la atención; anular un pago posterior le devuelve la deuda.
    - **Escribir:** `registrar_cargo` (la atención y, si paga algo, su cobro; lo pagado
      vacío significa "todo" y cero significa "nada"), `registrar_pago`, `anular_cobro` y
      `anular_cargo`. Mismas reglas que la nota 56.
      - ⚠ **Dos pagos a la vez de la misma deuda:** `registrar_pago` **bloquea el cargo**
        antes de mirar cuánto se debe. Sin ese bloqueo, dos pagos simultáneos leerían el
        mismo saldo y entre los dos lo superarían. Se probó con dos sesiones.
    - ⚠ **Leer: la regla nueva no se pudo escribir como política.** "Quien solo registra
      ve lo de hoy **y lo que se debe de cualquier fecha**" cruza tablas: ver un cobro
      depende de su cargo, y saber si un cargo debe depende de sus cobros. Dos políticas
      así se llaman entre sí sin fin. Lo que quedó:
      - las tres tablas se leen directo **solo con `ver_finanzas`**;
      - quien solo registra lee por **funciones que corren como el dueño** y aplican ellas
        el alcance: `cuenta_paciente`, `estado_cobro_turno` y `caja_del_dia`;
      - ⚠ por lo mismo, **la caja ya no respeta sola la RLS**: es la función la que le
        oculta el nombre del paciente a quien no tiene `ver_pacientes`. Lo que no chequee
        ella, no lo chequea nadie;
      - `deudas_consultorio` sí corre con los permisos de quien la llama, y exige
        `ver_finanzas`. Con ese permiso y sin `ver_pacientes`, las deudas salen sin nombre.
    - **`cuenta_paciente` devuelve un alcance:** completo, o solo lo pendiente y lo de
      hoy. La pantalla lo aclara con una línea. Aun con el alcance chico trae todo lo que
      se debe: por eso el formulario de pago la usa para leer el saldo **al abrir**.
    - ⚠ **La única resta de importes fuera de la base** es `restarImportesParaMostrar`:
      el "Queda debiendo" del formulario de cobro, que se muestra antes de guardar. Resta
      en centavos enteros y no se guarda. El formulario de pago **no** muestra "lo que
      sigue debiendo": habría sido una segunda cuenta. **No agregar otra.**
    - ⚠ **Zod 4: las reglas que cruzan campos, en una función aparte.** Un refinamiento
      sobre el objeto entero no corre mientras algún campo tenga error, y el usuario vería
      los errores en dos tandas. `problemasCargo` las evalúa siempre; la llaman el schema
      del servidor y el formulario.
    - ⚠ **Ante un error, no suponer "sin cobrar".** El bloque de cobro del turno distingue
      "no se pudo consultar" (con reintentar) de "sin registrar". Suponer lo segundo
      ofrecería registrar dos veces la misma atención.
    - **Lo que se escribió y deja de aplicar no se manda.** El medio elegido cuando se
      pasa a "Nada", o el importe de la parte al volver a "Todo", se conservan en la
      pantalla pero viajan vacíos. A la función van siempre todas las claves.
    - **Cambiar el modelo sin cortar el servicio: migración compatible, después el
      código, después la limpieza.** La 055 dejó `registrar_cobro` como envoltorio de la
      función nueva, y mantuvo en lo que devuelve la caja las claves que leía el código
      anterior. Se comprobó **antes** que el código desplegado aceptara la respuesta
      nueva. Entre la migración y el merge, el consultorio real registró cobros con el
      código viejo sin enterarse. ⚠ La limpieza es deuda: `registrar_cobro` y
      `turno_tiene_cobro` se borran en la próxima migración de Finanzas.
    - **Una sección con pestañas es una sola ruta.** La página resuelve el acceso y la
      pestaña y dibuja el marco; cada pestaña es un componente de servidor que carga solo
      sus datos; el permiso propio de una pestaña se chequea en la página, antes de
      cargar nada. Ver `DESIGN.md` → *Finanzas*.
      - ⚠ **Al borrar páginas**, el chequeo de tipos puede fallar por rutas que ya no
        existen: Next deja tipos generados viejos en su carpeta de caché. Se borra la
        caché y se vuelve a correr.
    - **Cómo verificar el snapshot del esquema.** `schema.sql` se mantiene a mano. Sus
      bloques de Finanzas se aplicaron a una réplica y se comparó el catálogo con el que
      dejan las migraciones: columnas, restricciones, índices, políticas, privilegios y
      el cuerpo de cada función. Es barato y conviene repetirlo en cada migración.
    - **Sin resolver** (detalle en `PENDIENTES.md` → *Finanzas*): `estado_cobro_turno` no
      exige `ver_pacientes`; el alcance chico se decide por la fecha de la atención y no
      por el día en que se registró (el doble criterio de la nota 56 sigue en pie).
