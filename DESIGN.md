# DESIGN.md — Sistema de diseño de Amauta

Documenta el sistema de diseño **tal como está implementado hoy** en el código.
La fuente de verdad es [`src/app/globals.css`](./src/app/globals.css) (tokens y
overrides) más los componentes de [`src/components/ui/`](./src/components/ui/).

> El proyecto usa **Tailwind CSS v4** con tokens semánticos definidos vía `@theme`
> en `globals.css` (no hay `tailwind.config.ts`: está vacío a propósito).
> Los colores se expresan en **OKLCH**, no en HEX. Las marcas **⚠ Inconsistente**
> señalan valores a unificar en el bloque estético de `PENDIENTES.md`.

---

## Paleta de colores

Tema clínico de **verdes suaves** (salvia médico, hue ≈ 155 en OKLCH). Los tokens se
definen una sola vez, en `:root`: **el tema oscuro fue descartado como decisión de
producto** y no hay bloque alternativo (ver *Tema oscuro* más abajo).

**Todos los valores están dentro del gamut sRGB a propósito.** Un OKLCH con más croma del
que sRGB puede representar lo mapea el navegador, así que el color que renderiza deja de
ser el escrito y cualquier cálculo de contraste sobre el valor nominal miente. Al meterlos
en gamut, el hex que emite Tailwind coincide exactamente con el valor declarado.

### Superficie y neutros

| Token | OKLCH | Uso |
|---|---|---|
| `--background` | `oklch(0.985 0.005 155)` | Fondo general (blanco levemente verdoso) |
| `--foreground` | `oklch(0.18 0.025 155)` | Texto principal (casi negro verdoso) |
| `--card` / `--popover` | `oklch(1 0 0)` | Superficies elevadas (blanco puro) |
| `--muted` | `oklch(0.96 0.015 155)` | Fondos suaves |
| `--muted-foreground` | `oklch(0.52 0.04 155)` | Texto secundario |
| `--border` | `oklch(0.86 0.025 155)` | Bordes (notorios a propósito) |
| `--input` | `oklch(0.88 0.020 155)` | Bordes de inputs |

### Primarios y de marca

| Token | OKLCH | Uso |
|---|---|---|
| `--primary` | `oklch(0.52 0.128 155)` | Verde salvia — acciones, foco, marca |
| `--primary-foreground` | `oklch(0.99 0.004 155)` | Texto sobre primario |
| `--secondary` / `--accent` | `oklch(0.94 0.05 155)` | Verde muy pálido |
| `--secondary-foreground` / `--accent-foreground` | `oklch(0.35 0.086 155)` | Verde oscuro sobre pálido |
| `--ring` | `oklch(0.52 0.128 155)` | Anillo de foco (= primary) |

### Estado — las cuatro familias semánticas

Cada familia tiene **tres** tokens, y la convención de uso es lo más importante de esta
sección:

| Token | Para qué | Ejemplo de clase |
|---|---|---|
| **base** (`--destructive`) | **rellenos, bordes, anillos e íconos** | `bg-destructive`, `border-warning/30`, un `<Icon>` en `text-info` |
| **`-strong`** (`--destructive-strong`) | **todo texto que el usuario lee** | `text-destructive-strong` |
| **`-foreground`** (`--destructive-foreground`) | texto **sobre el relleno sólido** | `bg-destructive text-destructive-foreground` |

| Familia | base | `-strong` | `-foreground` |
|---|---|---|---|
| `destructive` | `oklch(0.58 0.22 27.3)` | `oklch(0.46 0.175 27.3)` | `oklch(0.99 0.004 155)` |
| `warning` | `oklch(0.62 0.134 70)` | `oklch(0.46 0.095 70)` | `oklch(0.20 0.04 70)` ⚠ |
| `info` | `oklch(0.54 0.123 240)` | `oklch(0.46 0.10 240)` | `oklch(0.99 0.004 155)` |
| `success` | `var(--primary)` | `oklch(0.46 0.11 155)` | `var(--primary-foreground)` |

**Por qué el par base / `-strong`.** Reemplaza al par de tonos que traía la paleta cruda de
Tailwind, donde el 600 servía de relleno y el 700/800/900 de texto. Al migrar a tokens los
dos se colapsaron en uno solo, y un color no puede ser vivo como relleno **y** legible como
texto sobre fondo claro a la vez: el cuerpo de los banners cayó de ~7:1 a 3.75:1. El
`-strong` devuelve ese segundo valor, con nombre y con regla de uso.

**Los fondos tenues NO tienen token propio.** Se derivan del base con opacidad:
`bg-warning/10` + `text-warning-strong` + `border-warning/20` es el chip canónico. No
agregar `--warning-bg` ni parientes.

> **`success` es un ALIAS de `--primary`, no un verde propio.** La decisión de producto es
> que **el sistema tiene un solo verde**: un badge de "Enviado" y un botón primario
> comparten color, y se acepta. Está escrito como `var(--primary)` y no como una copia del
> valor **a propósito**: si el salvia se retoca, el success lo sigue solo; una copia podría
> quedar en un verde *casi* igual, que es justamente el segundo verde que esto elimina — y
> esa divergencia no se ve hasta que alguien fotografía los dos juntos. ⚠ Lo que el alias
> no cubre: si `--primary` dejara de ser verde, `success` deja de ser verde con él. Ese día
> hay que **re-decidir**, no dejarlo correr.

> ⚠ **`--warning-foreground` es OSCURO, y es la ÚNICA excepción del sistema** (el resto de
> los `-foreground` son casi blancos). No es un descuido y no hay que "emparejarlo": el
> ámbar es un color claro y el blanco encima da 2.6:1; con el foreground oscuro llega a
> 4.9:1. El criterio es el contraste, no la simetría de la tabla — si algún día se aclara
> un relleno, hay que **re-medir** ese par, no copiar el `-foreground` del vecino.

Para toasts, Sonner usa `richColors` (paleta propia).

### Charts (gráficos de evolución — Recharts)

`--chart-1` verde `oklch(0.52 0.128 155)` · `--chart-2` teal `oklch(0.65 0.112 190)` ·
`--chart-3` azul `oklch(0.72 0.10 220)` · `--chart-4` amarillo-verde `oklch(0.78 0.12 80)` ·
`--chart-5` naranja `oklch(0.60 0.18 25)`.

Primer uso real: el gráfico de `/estadisticas` (2026-12-14), con `--chart-1` y `--chart-2`.
Ver *Estadísticas*, más abajo.

### Sidebar

Set propio de tokens (`--sidebar`, `--sidebar-foreground`, `--sidebar-primary`,
`--sidebar-accent`, `--sidebar-border`, `--sidebar-ring`) en verde grisáceo suave, un tono
por debajo del fondo de página. Valores vigentes desde el **2026-12-08**:

| Token | Valor | Uso |
|---|---|---|
| `--sidebar` | `oklch(0.945 0.018 155)` | Fondo del sidebar (antes `0.97 0.012`) |
| `--sidebar-border` | `oklch(0.87 0.03 155)` | Borde derecho y separadores |
| `--sidebar-accent` | `oklch(0.90 0.055 155)` | Fondo del ítem activo, y del hover al 60 % |
| `--sidebar-accent-foreground` | `oklch(0.35 0.086 155)` | Texto e ícono del ítem activo; iniciales del avatar |

⚠ **`--sidebar` no se puede oscurecer más: `0.945` es el tope.** El texto chico del sidebar
("Gestión médica", el rol del usuario) usa `--muted-foreground`, que sobre `0.945` da
**4.63:1**. Con `0.93` cae a **4.43:1**, por debajo del mínimo de 4.5.

⚠ **El ítem activo y las iniciales del avatar NO usan `--primary`.** El verde de marca sobre el
fondo del ítem activo da **3.9:1**, y sobre el tinte del avatar **3.65:1** (sidebar) y
**4.19:1** (header): ninguno llega a 4.5. Van con el verde oscuro:

| Par | Ratio |
|---|---|
| Ítem activo: `--sidebar-accent-foreground` sobre `--sidebar-accent` | 8.2:1 |
| Avatar del sidebar: `--sidebar-accent-foreground` sobre el tinte del primario | 7.7:1 |
| Avatar del header: `--secondary-foreground` sobre el tinte del primario | 8.8:1 |
| Ítem inactivo (texto al 70 %) sobre `--sidebar` | 6.5:1 |
| Ícono inactivo (al 50 %) sobre `--sidebar` | 3.4:1 (umbral de ícono: 3) |

Ratios calculados desde los valores OKLCH (conversión a sRGB y luminancia WCAG), no medidos
con el instrumento del 2026-08-25. El cálculo reproduce el **4.83** de aquella medición para
el par de texto secundario sobre fondo tenue.

---

## Tipografía

- **Familia principal:** **Inter** (Google Fonts vía `next/font`, expuesta como
  `--font-inter`). Cargada en `src/app/layout.tsx`. `--font-sans` y `--font-heading`
  apuntan ambas a Inter con fallback `system-ui, sans-serif`.
- **Encabezados:** `h1–h6` → `font-semibold tracking-tight` (regla base en `globals.css`).
- **Números tabulares:** `font-variant-numeric: tabular-nums` en horarios/labels del calendario.
- **Ajustes de fuente:** `font-feature-settings: "cv11", "ss01"` y antialiasing en `body`.
- **Escala de texto:** se usa la escala utilitaria de Tailwind (`text-xs` … `text-sm`
  … `text-lg`, etc.); no hay una escala tipográfica custom definida en tokens.
- **Monoespaciada:** `--font-mono` es una **pila del sistema** (`ui-monospace`,
  `SFMono-Regular`, `Menlo`, `Consolas`, …). No se carga ninguna fuente por red: para los
  ~19 usos que tiene (DNI, N° de afiliado, matrícula, códigos de verificación) no vale el
  request. Antes apuntaba a una variable inexistente, así que la declaración se descartaba
  en silencio y `font-mono` renderizaba en Inter.

---

## Espaciado, radios y grilla

- **Radio base:** `--radius: 0.5rem`, con escala derivada:
  `--radius-sm` (0.6×), `--radius-md` (0.8×), `--radius-lg` (1×), `--radius-xl` (1.4×),
  `--radius-2xl` (1.8×), `--radius-3xl` (2.2×), `--radius-4xl` (2.6×).
- **Convención por componente:** botones e inputs → `rounded-lg`; badges → `rounded-4xl`
  (forma de píldora); cards → radio de card de shadcn.
- **Espaciado:** escala utilitaria estándar de Tailwind (`gap-*`, `p-*`, `space-*`).
  No hay sistema de grilla propio; se usa `grid`/`flex` de Tailwind por vista.
- ⚠ **`rounded-xl` y `rounded-2xl` SÍ son de la escala del proyecto**, no valores
  hardcodeados: `@theme inline` redefine `--radius-xl` y `--radius-2xl` sobre `--radius`.
  Lo que sí quedaba fuera era `rounded` a secas (el default de Tailwind, 0.25rem), y ya
  se llevó a la escala. `rounded-full` es una utilidad fija legítima.

---

## Componentes de UI reutilizables

En `src/components/ui/` (shadcn/ui sobre Radix). Una línea por componente:

| Componente | Qué hace |
|---|---|
| `button` | Botón con variantes `default/outline/secondary/ghost/destructive/link` y tamaños `xs/sm/default/lg/icon*` |
| `badge` | Etiqueta tipo píldora (`rounded-4xl`) con las mismas variantes de color |
| `card` | Contenedor elevado (header/content/footer) |
| `input` / `textarea` | Campos de formulario (alto `h-8`, `rounded-lg`, foco con ring) |
| `label` | Etiqueta de formulario (Radix Label) |
| `form` | Wrappers de React Hook Form (Field, Item, Message…) |
| `select` | Select accesible (Radix Select) |
| `dialog` / `alert-dialog` | Modales y diálogos de confirmación |
| `dropdown-menu` | Menús contextuales |
| `tabs` | Pestañas |
| `table` | Tabla base (se combina con TanStack Table) |
| `avatar` | Avatar de usuario con fallback |
| `switch` | Toggle (usado en permisos de asistentes) |
| `separator` | Divisor |
| `skeleton` | Placeholder de carga |

**Variantes de color compartidas (button y badge):** `default` (primary),
`secondary`, `outline`, `ghost`, `destructive`, `link`. `destructive` usa fondo
tenue (`bg-destructive/10`) con texto destructivo, salvo botones sólidos donde se
fuerza texto blanco (`.bg-destructive { color:#fff }`).

**Acción destructiva dentro de una fila de acciones (patrón nuevo):** cuando una acción
destructiva convive con la acción **primaria** de un formulario, va como botón `ghost` en
tono destructivo (`text-destructive hover:text-destructive hover:bg-destructive/10`) y
**empujada a la derecha con `ml-auto`**, para estar disponible sin competir visualmente con
la primaria. Ejemplo vivo: **"Descartar"** junto a "Finalizar consulta" en
`pacientes/consultas/consulta-detail.tsx`. La confirmación reusa el molde destructivo ya
establecido por `pacientes/paciente-acciones.tsx` (título `text-destructive` con
`AlertTriangle`, `AlertDialogAction` en `bg-destructive hover:bg-destructive/90`, y la frase
"Esta acción no se puede deshacer") — ver `consultas/descartar-dialog.tsx`. Se distingue del
caso de `paciente-acciones.tsx`, donde las destructivas viven **solas** en la cabecera de la
ficha y por eso pueden usar `icon`/`ghost` sin desambiguar.

**Componentes compartidos de dominio:** `shared/qr-verificacion.tsx` (Server
Component que genera el QR con `qrcode` y deriva la URL base con `headers()`),
`shared/page-header`, `shared/view-toggle.tsx` (selector **mosaico / lista**, Client
Component controlado; se combina con el hook `use-view-mode` que persiste la
preferencia en `localStorage` — usado en difusión y notas), etc.

**Estudios — patrones visuales (tanda de Storage):** el listado de estudios
(`pacientes/estudios-list.tsx`) usa **íconos por tipo de archivo** de `lucide-react`
(`ImageIcon` para imágenes, `FileText` para PDF/otros) sobre un chip redondeado
`bg-primary/10 text-primary`, y dos acciones `ghost`/`icon` por fila (**Ver** con `Eye`,
**Descargar** con `Download`) más **Eliminar** (`Trash2` destructivo, solo médico). La
acción **Ver** abre un **modal de previsualización** sobre el `dialog` de shadcn
(`max-w-3xl`): imágenes con `<img>` (`max-h-[70vh] object-contain`), PDFs embebidos en
`<iframe>` (`h-[70vh]`) con salidas de respaldo ("Abrir en pestaña nueva" / "Descargar")
para el caso móvil, donde el `<iframe>` de PDF es poco fiable. Es la primera previsualización
embebida de archivos del proyecto (el stub `shared/file-preview` sigue sin usarse).

**Documentos (pedidos/certificados) — patrones visuales (tanda de persistencia de PDFs):**
en el preview del documento (`pedido-pdf.tsx` / `certificado-pdf.tsx`) se usan **banners de
estado a lo ancho** en el borde superior de la card, todos con el mismo layout (`px-8 py-3`,
centrado, `flex items-center justify-center gap-2` + ícono `lucide` a la izquierda):
el de **anulado** en tono destructivo (`bg-destructive/10` + `text-destructive-strong` +
`Ban`, preexistente) y el de **"sin datos del emisor"** en tono de **advertencia ámbar**
(`bg-warning/10` + `text-warning-strong`, ícono `AlertCircle`) — se muestra solo cuando el
documento no tiene `emisor_snapshot` (un bug: nunca cae a `profiles`). Además, la acción
**Descargar PDF** de un documento **revocado** se envuelve en un `alert-dialog` de confirmación
(el resto de las descargas es directo); el PDF servido es el original, sin marca de anulación.
⚠ **La hoja del documento tiene fondo blanco fijo (`bg-white`) y su interior sí usa tokens.**
Es deliberado: representa papel impreso y debe coincidir con el PDF que se descarga. Como el
proyecto no tiene tema oscuro, no hay contradicción — pero si alguna vez se implementara, ese
interior quedaría ilegible sobre el papel blanco y habría que resolverlo primero.

> ✅ Los **11 componentes stub** que no se usaban (`turnero/turno-card`,
> `pacientes/{patient-tabs, evolucion-charts}`, `dashboard/weekly-calendar`,
> `shared/{role-guard, loading-spinner, file-preview, confirm-dialog, error-boundary}`,
> `difusion/{post-editor, send-modal}`) se **eliminaron** en la tanda de reproducibilidad,
> junto con 4 hooks stub y el barrel redundante `types/supabase.ts`.
> Queda **1 solo stub**, a propósito: `lib/pdf/receta-template.tsx`, marcador del template
> de recetas (bloqueado por ANMAT, se implementará al certificarse). Ver `PENDIENTES.md`.

---

## Colores de las categorías del turnero

Definidos en `globals.css` como clases `.categoria-*` (barra de acento + tinte de
fondo + color de texto), consistentes entre vistas TimeGrid y DayGrid de FullCalendar:

| Categoría | Color | Acento (OKLCH) |
|---|---|---|
| `turno_medico` | Verde | `oklch(0.52 0.128 155)` |
| `curso` | Azul | `oklch(0.56 0.101 220)` |
| `personal` | Morado | `oklch(0.54 0.20 285)` |
| `administrativo` | Marrón | `oklch(0.55 0.12 55)` |
| `recordatorio` | Ámbar | `oklch(0.72 0.149 80)` |

> Los valores salen de las variables de categoría de `globals.css`, que son la **fuente
> única**: cada una se referencia entre 4 y 6 veces desde las clases de categoría. Si se
> agrega una categoría, va ahí primero.

### ⚠⚠ El ícono de categoría NO es decorativo — no lo saques

**La conformidad de contraste de `recordatorio` depende de que ese ícono siga estando.**
Quien lo elimine por criterio visual convierte una excepción tolerada en un **fallo real**,
y **sin ningún error visible en ninguna parte**.

Medición del **2026-08-25** con instrumento validado: **13 pares medidos, 12 conformes**.
El único que no lo es:

| Par medido | Ratio | Umbral | Estado |
|---|---|---|---|
| Barra de acento y punto de `recordatorio`, contra su propio tinte de fondo | **2.23 – 2.27** | 3:1 | ✗ No conforme |

Falla porque **ese ámbar es el color más claro de las cinco categorías** — no por un error
de la paleta.

**Decisión tomada: el color NO se cambia.** El criterio de contraste de **elementos no
textuales** no exige el mínimo cuando la información del componente **está disponible por
otra vía**, y acá lo está: el evento del calendario lleva además **ícono y texto**, que
contrastan **por encima de 7:1**. La categoría **no se comunica solo por ese acento** — se
comunica por tres cosas a la vez, y dos de ellas están muy por encima del umbral.

De ahí la advertencia: **sacar el ícono deja el acento como único portador de la categoría**,
y ese acento mide 2.23. Ver también `CLAUDE.md` → nota técnica 37.

Además, los **bloqueos de agenda** se pintan en rojo coral con patrón rayado
(`.fc-event-bloqueo`). El modo de selección del calendario tiñe el highlight según la acción
(`.mode-turno` verde / `.mode-bloqueo` rojo).

> ⚠ **Corregido el 2026-12-11.** Este párrafo decía que los eventos *pendientes de confirmar*
> usaban borde punteado y opacidad reducida mediante una clase propia. **Esa clase no existe
> en `globals.css`**: los pendientes se dibujan igual que cualquier turno. Cómo se ve cada
> estado está en *Estados del turno en el calendario*, más abajo.

> ✅ **Resuelto (2026-08-25, migración 048).** La tabla `turnos` tenía además una columna
> `color` con un default azul en HEX, que **nadie leía**: el color visual siempre lo
> determinaron las clases de categoría. Se **eliminó la columna** —y el campo del schema de
> validación, del tipo y del formulario— así que ya no hay dos fuentes de color compitiendo.
> El sistema de categorías es la **única**.

---

## Calendario del turnero — fechas, día actual y vista mes

Ajustado el **2026-12-08**. Todo vive en el bloque de overrides de FullCalendar de
`globals.css`.

| Elemento | Estilo | Contraste |
|---|---|---|
| Título del calendario (`.fc-toolbar-title`) | texto `--primary` | 5.2:1 sobre `--card` |
| Franja de encabezados de columna | fondo `--secondary`, texto `--secondary-foreground` | 9.3:1 |
| Encabezado del día actual (semana y día) | fondo `--primary`, texto `--primary-foreground` | 5.0:1 |
| Columna o celda del día actual | `--fc-today-bg-color`: primario al 10 % (antes 5 %) | — |
| Número del día actual (mes) | pastilla `--primary`, texto `--primary-foreground` | 5.0:1 |

- **La franja se pinta en el `<th>` de la sección de encabezado**, no celda por celda, para
  que sea continua (incluye la celda vacía de la columna de horas). La pista de scroll que
  FullCalendar reserva a la derecha va del mismo token, para que no corte la franja con
  barras de scroll clásicas (Windows, Linux).
- **Vista mes: hasta 4 turnos por día** (`dayMaxEvents: 4`, acotado a `dayGridMonth`). El
  resto queda detrás del enlace **"+N más"**, que abre un popover con la lista completa del
  día y scroll propio. ⚠ **Es un número fijo a propósito:** con `true` el límite dependía del
  alto de la ventana, y en una notebook se veían 1 o 2 turnos por día porque además el enlace
  consumía un renglón. Con un número, el enlace no cuenta. El costo aceptado: los días
  cargados hacen crecer su fila, y si el mes no entra, scrollea dentro del calendario.
- ⚠ **El popover del "+N más" tiene dos trampas** (fondo transparente y z-index por encima
  del modal): ver `CLAUDE.md` → nota técnica 43.
- Los textos de los turnos dentro de la columna de hoy siguen por encima de 6:1 con el tinte
  al 10 %. ⚠ La barra de acento de `recordatorio`, que ya era la excepción aceptada, baja ahí
  a **2.0:1**: el criterio no cambia (ver *El ícono de categoría NO es decorativo*).

---

## Estados del turno en el calendario

Desde el **2026-12-10** el estado **se ve** en el calendario. Hasta entonces era una
excepción deliberada (se leía solo abriendo el turno); **esa decisión se revirtió**. Lo que
**no** cambió: **el color pertenece a la categoría**. El estado se comunica con **ícono y
palabra**, nunca con un color propio.

Fuente única: `src/constants/turno-estados.ts` (`ESTADO_STYLES`). Aplica solo a los eventos
de categoría `turno_medico`: cursos, personales, administrativos, recordatorios y bloqueos no
llevan estado.

| Estado | Ícono (lucide) | ¿Se marca? | ¿Apagado? |
|---|---|---|---|
| `pendiente` | `Clock` | No | No |
| `pendiente_confirmar` | `Clock` | No | No |
| `confirmado` | `Check` | Sí | No |
| `presente` | `UserCheck` | Sí | No |
| `ausente` | `UserX` | Sí | **Sí** |
| `cancelado` | `Ban` | Sí | **Sí** |
| `reprogramado` | `CalendarClock` | Sí | **Sí** |

- **Sin marca = sin confirmar.** `pendiente` y `pendiente_confirmar` son el estado de la
  mayoría de los turnos; etiquetarlos todos sería ruido. Los dos se ven igual.
- **Semana y día:** ícono + palabra en la **misma línea que el horario**, alineados a la
  derecha. Es la única línea visible en un turno de 10 minutos, y así el estado nunca empuja
  el nombre del paciente. Por debajo de `9rem` de ancho de card (ventana angosta, o dos
  turnos repartiéndose la columna) la palabra se oculta con una container query y queda el
  ícono.
- **Mes:** solo el ícono, con `aria-label`.
- **`title`:** al pasar el mouse aparece "Nombre · Estado", también en los pendientes.
- **Apagado** = el estado **libera la franja**. No se escribe a mano: se deriva de
  `OCUPA_LA_FRANJA` (`src/lib/agenda/estados.ts`), la misma fuente que usa el control de
  solapamiento. Se dibuja como card neutra —fondo `--muted`, texto `--muted-foreground`,
  barra `--border`— con el nombre **tachado**.
  ⚠ **No se apaga con opacidad:** bajaría el texto por debajo de 4.5:1.
- ⚠ **Un turno apagado sigue ocupando su lugar en la pantalla.** El clic sobre ese horario
  abre ese turno en vez de crear uno nuevo. Por eso su modal ofrece **"Agendar otro turno en
  este horario"** (ver `CLAUDE.md` → regla de negocio 15).

| Par | Ratio | Umbral |
|---|---|---|
| Texto de un turno apagado (`--muted-foreground` sobre `--muted`) | 4.83 | 4.5 ✓ (poca holgura) |
| Ícono y palabra del estado (texto de la categoría sobre su tinte) | 10.3 (9.0 en la columna de hoy) | 4.5 ✓ |
| Barra de un turno apagado (`--border` sobre `--muted`) | 1.36 | 3 ✗ |
| Card apagada contra la grilla (`--muted` sobre `--background`) | 1.07 | 3 ✗ |

Los dos últimos quedan por debajo de 3:1 **a propósito**, con el mismo criterio que el acento
de `recordatorio`: la información no depende de la barra ni del borde. Está en el texto, en
el tachado, en el ícono y en el `title`. Si alguna vez la card apagada se pierde a la vista,
la palanca es la barra (`--muted-foreground` en vez de `--border`). Ratios calculados desde
los valores OKLCH (2026-12-10), no medidos con el instrumento del 2026-08-25.

---

## El turnero en el celular

Vale por debajo de los 768 px de ancho. Desde ahí para arriba el turnero es el de siempre,
con un único agregado: el botón creador.

- **Para qué sirve cada vista en un teléfono.** *Día* es para trabajar: ver, crear y marcar
  turnos. *Semana* y *Mes* son para ver qué está ocupado y saltar a un día. Por eso en esas
  dos no se intenta mostrar nombres.
- **Barra de acciones en dos renglones, nunca más.** Arriba, el botón creador y el selector
  Día / Semana / Mes. Abajo, los dos modos, las categorías y actualizar. Para que entre a
  360 px: "Bloquear horario" se acorta a "Bloquear", y Categorías queda solo con su ícono
  (con nombre accesible) y el contador de filtros como insignia en la esquina.
- **Zona de toque de 40 px.** Todos los controles de esa barra y los de navegación del
  calendario (anterior, siguiente, Hoy) miden al menos 40 px de alto en el celular. En
  escritorio siguen en 32.
- **Botón creador.** Primero en la barra, en todos los tamaños. Dice "Nuevo turno" o "Nuevo
  bloqueo" y toma el color del modo activo: el de éxito para turno, el destructivo para
  bloqueo. En escritorio lo separa de los modos una raya vertical fina.
  ⚠ En modo turno, el creador y el botón de modo activo quedan del mismo verde, uno al
  lado del otro. Se señaló al revisarlo el 2026-12-18 y no se pidió cambiarlo; si molesta,
  la palanca es pasar el modo activo a un tono neutro.
- **Títulos cortos.** Día: "vie, 18 dic". Semana: "14 – 20 dic". Mes: "diciembre de 2026".
  Día y semana van sin año para que entren en un renglón junto a la navegación; si aun así
  no entraran, se truncan con puntos suspensivos en vez de partir la barra.
- **Semana.** Encabezado en dos líneas: el día abreviado arriba y el número abajo. Las
  horas del margen van sin minutos ("07"). Cada turno muestra **solo la hora de inicio**,
  con su color de categoría; uno apagado se ve neutro y con la hora tachada.
- **Mes.** Un renglón por día: si hay un turno, su hora; si hay dos o más, "+N", que abre
  la lista del día. Es lo que entra sin scroll en una pantalla de unos 640 px de alto.
  ⚠ Para que entraran dos renglones habría que ocultar en el celular la descripción del
  encabezado de página, que ahí ocupa dos líneas. No se hizo: es un componente compartido.
- **El contenido del turno se adapta al ancho del turno, no al de la pantalla** (container
  queries). Consecuencia buscada en escritorio: un turno que por solapamientos queda en
  una columna de menos de 56 px también muestra solo la hora, en vez de dos o tres letras.
- **Letra de 10 px** en esos turnos angostos y en el "+N" del mes del celular. Es la más
  chica de la app y está limitada a esos dos lugares.
- **En el celular los turnos no se arrastran.** Arrastrar compite con el scroll.

---

## Estadísticas

Sección de **solo lectura**, desde el **2026-12-14**. Página de tipo índice. Qué cuenta cada
número está en `CLAUDE.md` → regla de negocio 16; acá va cómo se ve.

**Orden de la página:** encabezado (el período, en texto, va como descripción) → fila del
selector → cuatro tarjetas → gráfico → dos bloques lado a lado, "Qué pasó con los turnos" y
"Pacientes".

- **El selector va en su propia fila, NO dentro del encabezado.** El contenedor del encabezado
  no reparte su contenido en varias líneas, y con el rango personalizado (lista de períodos,
  dos fechas, botón y control de agrupación) se desbordaba a ancho de celular.
- **Control segmentado — patrón nuevo.** Para elegir entre dos o tres opciones cortas y
  excluyentes (Día / Semana / Mes). Es un contenedor con borde y fondo de card; la opción activa
  va en primario sólido y las demás en texto secundario. Son botones con `aria-pressed`, dentro
  de un grupo con nombre. ⚠ **Solo se dibujan las opciones válidas** para el período elegido:
  una opción que no aplica no se muestra deshabilitada, directamente no está.
  Desde el 2026-12-18 existe como componente compartido, `ControlSegmentado`, con un tamaño
  táctil de 40 px de alto; lo usa el turnero en el celular. Este selector de Estadísticas
  todavía está dibujado a mano y puede adoptarlo sin cambiar de aspecto.
- **Rango personalizado:** dos campos de fecha y un botón "Aplicar". Los campos **no** aplican
  solos al cambiar: ver `CLAUDE.md` → nota técnica 47.
- **Tarjetas:** la misma grilla y el mismo molde que las del dashboard. Número grande, una línea
  de detalle y, si hay con qué comparar, "Período anterior: X".
  ⚠ **Sin flechas, sin colores de sube o baja y sin variación porcentual:** con números chicos
  engañan. Los porcentajes van sin decimales, y sin denominador se muestra una raya.
- **Gráfico — primer uso real de Recharts.** Barras, dos series por intervalo:

  | Serie | Token | Contraste sobre `--card` |
  |---|---|---|
  | Turnos agendados | `--chart-1` | 5.2:1 |
  | Consultas realizadas | `--chart-2` | 3.1:1 (umbral de objeto gráfico: 3, **sin holgura**) |

  Grilla y ejes en `--border` y `--muted-foreground`, tooltip con los tokens de popover, eje
  vertical solo con enteros, alto fijo de 300 px. ⚠ **Las dos series NO se distinguen entre sí
  solo por color** (el contraste entre ellas es 1.7:1): se distinguen por la leyenda, por el
  orden fijo dentro de cada intervalo y por el tooltip, que nombra cada valor. El gráfico entero
  es una imagen con un texto alternativo que lo resume; la capa de accesibilidad de la librería
  va apagada, para que un lector de pantalla no recorra barra por barra.
- **Lista de barras — patrón nuevo, sin librería.** Para repartos de pocas filas. Cada fila
  lleva ícono (opcional), etiqueta, cantidad y porcentaje, y debajo una barra fina proporcional.
  **Todas las barras van en primario**; las filas que todavía no son un resultado ("Sin
  registrar", "Próximos") van en primario atenuado.
  ⚠ **No se usa un color por fila.** El texto ya dice todo y la barra es un refuerzo (va oculta
  para lectores de pantalla). Es coherente con la regla del calendario: **el estado no tiene
  color propio.** Etiquetas e íconos de los estados salen de la fuente única de estados.
- **Aviso dentro de un bloque:** caja con borde, fondo tenue y texto secundario chico. Hoy lo
  usa la aclaración de que ausentes y cancelados se registran desde el 11/12/2026.
- **Estados de la página:** esqueleto mientras carga, que vuelve a aparecer en cada cambio de
  período; y una card con un texto centrado para "sin datos en el período" y para "no se
  pudieron cargar".

- **Leyenda del gráfico:** una lista propia debajo del gráfico (punto de color y nombre de la
  serie), centrada, en texto secundario chico. No es la de la librería (desde el 2026-12-15).
- **Acciones del encabezado** (desde el 2026-12-15): dos botones `outline` con ícono a la
  derecha del título, "Personalizar" e "Imprimir".
  - "Personalizar" abre un menú con una casilla por bloque, bajo el rótulo "Bloques visibles".
    **El menú no se cierra al tildar**, para poder cambiar varios seguidos. Si hay algo oculto,
    al final aparece "Mostrar todo", que sí lo cierra.
  - Si de los dos bloques de abajo queda uno solo, ocupa todo el ancho; si no queda ninguno,
    no deja un hueco. Con los cuatro ocultos, una card lo dice y remite a "Personalizar".

### Impresión

La primera página de la app pensada para el papel (2026-12-15). El mecanismo y sus trampas
están en `CLAUDE.md` → nota técnica 48.

| Sale | No sale |
|---|---|
| Título y período | Menú lateral, barra superior y breadcrumb |
| Una línea con el nombre del médico y "Impreso el dd/mm/aaaa" | La fila del selector de período |
| Los bloques **visibles**, con sus colores de fondo | Los botones "Personalizar" e "Imprimir" |
| En la card del gráfico, "Por día", "Por semana" o "Por mes" | Los bloques ocultos con "Personalizar" |

- **El papel sale blanco:** el fondo general de la app no se imprime; sí el fondo tenue del
  contenedor del título y los colores de barras, pistas e íconos.
- **Ancho de hoja, unos 700 px:** las tarjetas salen de a dos y los dos bloques de abajo, uno
  debajo del otro. Ninguna card se parte entre dos hojas.
- **El gráfico impreso** es una versión de tamaño fijo, sin animación ni tooltip, que se
  escala al ancho de su card.
- **Textos solo para el papel:** van en texto secundario chico y ocultos en pantalla.

Ratios calculados desde los valores OKLCH (2026-12-14), no medidos con instrumento.

---

## Métricas del paciente

Subpágina de la ficha (2026-12-16), de tipo detalle: ancho acotado y alineada a la izquierda.
Qué muestra y qué no: `CLAUDE.md` → regla de negocio 17.

**Orden de la página:** encabezado (con volver a la ficha y un botón a la historia clínica) →
barra de filtros → una card con el resumen y el gráfico → una card con la tabla de
registros.

- **Barra de filtros** (desde el 2026-12-21), en una sola fila que baja de renglón si no
  entra: el selector de métrica, el selector de período y, a su derecha, el rango elegido
  en texto corto y secundario ("21 sep 2026 – 21 dic 2026"). En "Todo el historial" ese
  texto no aparece.
  - Con **Personalizado** se suman, entre el selector y el texto, los campos Desde y Hasta
    y el botón "Aplicar": el mismo control que en Estadísticas.
  - Mientras carga, toda la barra se deshabilita y hay un solo "Actualizando…"; el texto
    del rango se oculta, porque sería el del período anterior.
- **Selector de métrica:** una lista desplegable agrupada por módulo, con el nombre del
  módulo como encabezado de grupo y la cantidad de registros al lado de cada métrica, por
  ejemplo "Peso (5)". **Solo lista lo que ese paciente tiene cargado**, en todo su
  historial; la cantidad es la del período elegido y puede ser "(0)".
- **Métrica sin registros en el período:** la card de la métrica conserva su título y, en
  lugar del resumen y el gráfico, lleva un texto secundario que dice cuántos registros hay
  en todo el historial y un botón de contorno chico, "Ver todo el historial". La card de
  registros no se dibuja.
- **Resumen, arriba del gráfico:** por cada serie, el último valor con su fecha y, si hay dos
  o más, el cambio desde el primero con signo ("−2,6 kg desde el 2 sep 2026"). Si el cambio
  redondea a cero, dice "Sin cambios desde el …".
  ⚠⚠ **Sin verde ni rojo, sin flechas.** El cambio va en el color de texto normal: la app no
  dice si subir o bajar es bueno. En las métricas de dos series, cada una lleva el mismo punto
  de color que su línea.
- **Gráfico de líneas:**
  - eje horizontal de **tiempo real**, con hasta cinco marcas de fecha;
  - eje vertical ajustado a los datos, **no desde cero**, con algo de aire arriba y abajo: en
    un peso que va de 85 a 82, lo que importa es la diferencia;
  - **líneas rectas** entre puntos, con un punto visible por registro;
  - si a una serie le falta un valor intermedio, la línea sigue hasta el siguiente;
  - primera serie en `--chart-1` y segunda en `--chart-2`, **por posición** y no por parámetro;
  - leyenda propia debajo solo cuando hay dos series;
  - el detalle al pasar el mouse muestra la fecha completa y cada valor con su unidad.
- **Con un solo registro:** no se dibuja el gráfico. Van el resumen, la tabla y un aviso en
  caja (borde, fondo tenue, texto secundario chico). Con un período elegido, el aviso aclara
  que hacen falta dos registros **en el período**, y el resumen dice "último registro del
  período".
- **Tabla de registros:** de la consulta más reciente a la más vieja; una columna por serie,
  con la unidad en el encabezado; una raya donde falta el valor.
- **Números:** coma decimal y los decimales que declara cada parámetro. El signo de
  porcentaje va pegado al número; las demás unidades, con un espacio.
- **Sin valores cargados:** una card con el texto centrado que explica que se cargan en las
  consultas y que cuentan las finalizadas.

### Impresión de Métricas

Desde el 2026-12-16, con el mismo mecanismo que Estadísticas (`CLAUDE.md` → nota técnica 48).

| Sale | No sale |
|---|---|
| Título y "Evolución de" con el nombre del paciente | Menú lateral, barra superior y breadcrumb |
| Una línea con el titular del consultorio, **el período** y "Impreso el dd/mm/aaaa" | La barra de filtros |
| La métrica **elegida**: resumen, gráfico y leyenda | Los botones "Historia clínica" e "Imprimir" |
| La tabla de registros completa | Las demás métricas |

- **La tabla puede ocupar varias hojas:** es la única card que se parte. Las filas no se
  cortan y el encabezado de la tabla se repite en cada hoja.
- **Con un solo registro:** salen el dato, el aviso y la tabla, sin gráfico.
- **El período sale con las fechas completas** ("Período: 21 de septiembre de 2026 – 21 de
  diciembre de 2026"), o "Todo el historial". Sale solo lo del período.
- **Con el aviso de "sin registros en el período":** sale el texto y no el botón.

Los estilos de ejes, del detalle al pasar el mouse y de la leyenda son **los mismos que en
Estadísticas**: salen de un único archivo compartido. Un cambio ahí afecta a los dos gráficos.

---

## Finanzas

Sección nueva, en construcción (`CLAUDE.md` → regla de negocio 18). Es **una sola página**
con tres pestañas —la caja del día, que es la que abre el menú, las deudas y los
servicios—, más la cuenta del paciente, que cuelga de su ficha.

- **En el menú:** "Finanzas", después de Estadísticas.
- **Pestañas:** debajo del encabezado, tres enlaces, "Caja", "Deudas" y "Servicios", con
  el mismo aspecto que el control segmentado. Son enlaces y no botones: cada uno lleva a
  su pestaña, que queda en la dirección, así que se puede recargar, volver atrás y
  enlazar. "Deudas" solo se muestra a quien puede entrar.
- **Un solo marco para las tres pestañas**, dibujado por la página y no por cada pestaña:
  - el título es siempre **"Finanzas"**, igual que el menú y las migas de pan;
  - cambia la descripción, y el botón de la derecha existe solo en la caja;
  - todo a **ancho completo**, como las páginas de índice;
  - al cambiar de pestaña, el encabezado y las pestañas **no se mueven**.
- ⚠ **Lo que enseñó esta sección (2026-12-29):** Servicios y Deudas nacieron como páginas
  aparte, con título propio y ancho acotado, y la caja a todo el ancho. Cada una sola se
  veía bien; con la navegación compartida, el encabezado cambiaba de tamaño al pasar de una
  a otra. **Las pantallas que comparten una navegación comparten el marco**: mismo
  título, mismo ancho, y la navegación en el mismo lugar.
- **Los importes** se escriben con el signo de pesos, un espacio que no se corta, punto de
  miles y coma decimal. Los centavos se muestran solo si los hay ("$ 40.000", pero
  "$ 40.000,50"), porque los aranceles suelen ser redondos. En una columna van alineados
  a la derecha y con cifras del mismo ancho.

### Servicios y aranceles

Pestaña de Finanzas, a todo el ancho como las otras dos. Hasta el 2026-12-29 fue de
ancho acotado, porque es una lista corta de dos datos y a todo el ancho el precio queda
lejos del nombre: pesó más que el marco no salte. Si en un monitor grande se ve vacía, se
ajusta el contenido, no el marco.

- **Lista, no tabla:** una fila por servicio, con el nombre a la izquierda (se corta con
  puntos suspensivos si no entra) y el precio a la derecha.
- **Arriba de la lista**, una barra con el conteo ("3 servicios · 1 inactivo") y, para el
  médico, el botón "Nuevo servicio".
- **Acciones del médico en un menú por fila:** Editar, Desactivar o Reactivar, y Eliminar,
  este último separado y en el color destructivo. El asistente no ve el menú ni el botón.
- **Inactivos:** van al final, con el nombre y el precio apagados y una insignia de
  contorno "Inactivo", que no se apaga para que se lea. Debajo de la lista, una línea
  explica qué significa, solo para el médico.
- **Alta y edición en un diálogo** con dos campos. Debajo del precio, en texto secundario,
  se lee cómo va a quedar guardado ("Se guarda como $ 40.000."), o el motivo en el color
  de error si lo escrito no es un importe; en ese caso el botón de guardar se deshabilita.
  Al editar, el precio se precarga sin puntos de miles.
- **Un error del servidor** (por ejemplo, nombre repetido) queda dentro del diálogo, sin
  cerrarlo, para no perder lo escrito. Desactivar, reactivar y eliminar avisan con un
  aviso flotante.
- **Eliminar pide confirmación** con el molde destructivo de la app, y sugiere desactivar.
- **Lista vacía:** una frase que explica para qué sirve y, para el médico, el botón "Crear
  el primer servicio". Para el asistente, que los carga el titular.

### La caja del día

Lo que entró en un día, y lo que ese día quedó sin cobrar. Es la pestaña que abre el menú.

- **Encabezado:** como descripción, el día escrito en largo; si es hoy, empieza con "Hoy,".
  A la derecha, el botón principal "Registrar cobro", solo para quien puede registrar.
- **Navegación de días**, en la misma fila que las pestañas y alineada a la derecha:
  día anterior, un selector de fecha, día siguiente y "Hoy". El día siguiente y "Hoy" se
  apagan estando en hoy. El selector no navega mientras se escribe: lo hace con Enter, con
  el botón "Ir" o al salir del campo. **Solo la ve quien puede mirar otros días.**
- **Totales:** una tarjeta "Total del día" y una por cada medio de pago que tuvo
  movimientos, de mayor a menor. No hay tarjetas en cero.
- **Movimientos**, en orden de registro:
  - en pantallas medianas y grandes, una tabla: hora, paciente, concepto, medio, importe,
    quién lo registró y la acción;
  - en el celular, una lista apilada: arriba la hora, el paciente y el importe; debajo el
    concepto; al pie el medio, quién lo registró y la acción.
  - El paciente es un enlace a su ficha. Si quien mira no puede ver pacientes, un guion.
  - Debajo del concepto, en texto secundario: la obra social y, si se anotó, cuánto cubre;
    el número de comprobante y la nota.
  - El importe va alineado a la derecha, con cifras del mismo ancho.
  - Si el cobro se cargó otro día que el de la caja, la hora es un guion y la fecha real
    aparece al pasar el mouse.
  - **El pago de una deuda de otro día** lleva además, debajo del concepto, "Atención del"
    y la fecha de esa atención: entra a la caja del día en que se pagó.
- **Anulado:** la fila queda tachada y apagada, y no suma. La insignia "Anulado" y el
  motivo **no se apagan**, para que se lean.
- **Anular** es un botón de texto en el color destructivo, en la fila. Abre la confirmación
  con el molde destructivo de la app, más un campo **Motivo** obligatorio. El error del
  servidor queda dentro del diálogo. Es un diálogo compartido con la cuenta del paciente.
  - **El diálogo dice qué va a pasar**, porque no siempre es lo mismo: si el cobro nació
    con la atención y es su único pago, se anula también la atención ("¿Anular este cobro
    y su atención?"); si era el pago de una deuda, se anula solo el pago y la atención
    **vuelve a figurar como deuda** ("¿Anular este pago?").
- **Sin cobrar:** debajo de los movimientos, una sección con las atenciones de ese día que
  no se pagaron del todo, y su total en el tono de advertencia. Cada fila: el paciente
  (enlace a **su cuenta**, no a la ficha), el concepto, "Debe" con lo que falta —y "de" con
  el total, si pagó una parte— y el botón "Cobrar", que abre el pago.
- **Día sin atenciones ni cobros:** el estado vacío de la app, con una frase y el botón de
  registrar si corresponde. Un día sin pagos pero con algo sin cobrar **no** está vacío.
- **Si la caja no se puede cargar:** un aviso en el tono de advertencia, con el motivo. La
  página no se rompe.

### Registrar un cobro

Un formulario que se usa en tres lugares: en un diálogo propio (desde la caja y desde la
ficha del paciente) y **dentro del modal del turno**, como una vista más. En el turno no
se abre un segundo diálogo: cambia el contenido del mismo, igual que el alta rápida de
paciente, y el encabezado pasa a decir "Registrar cobro".

- **Todos los controles miden 40 px de alto**, en cualquier tamaño de pantalla: se llena
  con el paciente adelante y muchas veces desde el teléfono.
- **Orden de los campos:** paciente, servicio, cómo se atendió, lo que le corresponde
  pagar, lo que paga ahora, lo que cubre la obra social, medio de pago, fecha, número de
  comprobante y nota.
- **Aviso de deuda anterior**, arriba de todo y en el tono de advertencia, si el paciente
  ya debe: "Debe" y el importe, "de N atenciones anteriores", con el enlace "Ver cuenta".
  Abierto desde la propia cuenta, va sin el enlace.
- **Paciente:** su nombre, fijo. Desde la caja hay un paso previo de búsqueda, y junto al
  nombre un enlace "Cambiar".
- **Servicio:** un desplegable con los servicios activos y su precio, y al final "Otro
  concepto", que muestra un campo de texto. **No viene ninguno elegido.** Sin servicios
  cargados, solo el campo de texto y, para el médico, un enlace para cargarlos.
- **Cómo se atendió:** control segmentado "Particular" / "Con obra social", a todo el
  ancho. **Solo aparece si la ficha del paciente tiene obra social**, y viene marcado "Con
  obra social", con el nombre debajo.
- **Le corresponde pagar:** lo que el paciente tiene que pagar por la atención, lo pague
  hoy o no. Con la misma ayuda que el precio de un servicio ("Se guarda como $ 40.000.", o
  el motivo si no es un importe).
  - En "Particular", elegir un servicio carga su precio, **sin pisar lo que se escribió**.
  - En "Con obra social" **no se carga nada**, y un precio cargado solo se borra al cambiar.
  - **Cero se acepta solo con obra social** (la cubre entera). Entonces desaparecen "Paga
    ahora" y el medio de pago, el pie dice "Sin cobro al paciente" y el botón, "Registrar".
- **Paga ahora:** control segmentado "Todo" / "Una parte" / "Nada", a todo el ancho; viene
  en "Todo". Con "Una parte" aparece un campo para el importe, que no puede ser cero ni
  más que lo que le corresponde. Con "Nada" desaparece el medio de pago.
- **Medio de pago:** una fila de opciones que baja a dos renglones si no entra. **Ninguna
  viene marcada.** La elegida va en el color primario. Solo se pide si paga algo ahora.
- **Fecha:** solo para quien puede elegirla. Por defecto hoy, nunca futura.
- **Pie:** a la izquierda, "Entra a la caja:" con el importe y, si no paga todo, "Queda
  debiendo:" con la diferencia en el tono de advertencia; a la derecha, "Cancelar" y
  "Registrar cobro" (o "Registrar", si no paga nada ahora). En el celular, el texto va
  arriba y los botones abajo, a lo ancho.
- **Aviso al guardar:** "Cobro registrado" si pagó todo; "Atención registrada. Quedó
  debiendo" y el importe, si no.
- **Lo que se escribió y deja de aplicar se conserva pero no se manda:** pasar a "Nada" no
  borra el medio elegido, y volver a "Todo" no borra el importe de la parte.
- **Errores:** los de cada campo aparecen junto al campo después del primer intento de
  envío; el del importe, desde que se escribe. El botón de registrar **no se apaga** por
  errores: se aprieta y muestra qué falta. Un error del servidor queda dentro del
  formulario, sin cerrarlo.
- **Mientras se envía**, todo se apaga y el diálogo no se puede cerrar.
- **Paciente archivado:** un aviso en el tono de advertencia y el formulario apagado.

En el modal del turno, debajo de las acciones rápidas, hay un bloque **"Cobro"** con el
mismo marco, que muestra cómo está cobrado el turno:

- **sin registrar:** el botón "Cobrar", en el tamaño chico de los botones de arriba, que
  abre el formulario de cobro;
- **debe:** "Debe" y el importe en el tono de advertencia, y "Cobrar", que abre el
  formulario de **pago** (la vista pasa a titularse "Registrar pago");
- **cobrado:** la marca "Cobrado" en el tono de éxito;
- **cubierto por la obra social:** "Registrado, sin cobro al paciente", en texto neutro;
- **no se pudo consultar:** una línea que lo dice y "Reintentar". ⚠ No se supone "sin
  cobrar": ofrecería registrar dos veces la misma atención.

Con cambios sin guardar el botón se apaga, con su leyenda. **Sin permiso para cobrar, el
bloque no se dibuja** (no va apagado): es la diferencia con el resto del modal, donde lo
que falta se muestra apagado.

En la ficha del paciente, "Cobrar" va con los accesos rápidos, después de "Ver turnos", y
a su lado "Cuenta". "Cobrar" no se dibuja sin el permiso, y con el paciente archivado va
apagado; "Cuenta" se muestra también con el paciente archivado, porque puede tener deudas.

### Registrar un pago

El pago de una atención que ya está registrada y debe. Un formulario corto, en dos piezas
como el de cobro: solo (lo usa el modal del turno) y dentro de un diálogo (la cuenta del
paciente y "Sin cobrar" de la caja).

- **Arriba, fijo:** el concepto y la fecha de la atención, y "Debe" con lo que falta. Se
  lee de la base al abrir, no de la pantalla de atrás: otro usuario pudo haber cobrado.
- **Paga ahora:** viene con todo lo que debe. No puede ser más.
- **Medio de pago** y, para quien puede elegirla, **fecha**: nunca futura ni anterior a la
  de la atención.
- **Pie:** "Entra a la caja:" con el importe, y "Cancelar" y "Registrar pago". No muestra
  lo que seguiría debiendo: sería una segunda cuenta hecha en la pantalla.

### La cuenta del paciente

Subpágina de la ficha, de tipo detalle: ancho acotado, con el enlace de volver a la ficha.
Título "Cuenta" y, como descripción, el nombre del paciente. A la derecha, "Cobrar".

- **Saldo, arriba:** una franja en el tono de advertencia con "Debe" y el importe, y
  debajo cuántas atenciones están sin pagar del todo; o una franja en el tono de éxito
  que dice "Al día".
- **Atenciones**, de la más nueva a la más vieja. Cada una:
  - a la izquierda, la fecha y el concepto; a la derecha, "Le corresponde" con el importe
    y la **insignia de estado**: "Debe" con lo que falta (advertencia), "Pagada" (éxito),
    "Sin cobro al paciente" (neutra) o "Anulada" (contorno);
  - debajo, en texto secundario: la obra social y cuánto cubre, el comprobante y la nota;
  - **sus pagos**, en un recuadro apagado: fecha, medio e importe, cada uno con su
    "Anular" si corresponde;
  - al pie, "Cobrar" si debe y "Anular atención" si no tiene pagos vigentes.
- **Anulado:** la atención o el pago quedan tachados y apagados, con el motivo debajo. Las
  insignias no se apagan.
- **Quien solo registra cobros** ve lo que se debe y lo de hoy, y una línea lo aclara.
- **Paciente archivado:** no se ofrece "Cobrar" arriba, sí en cada atención que debe, y
  una línea lo explica.

### Deudas

Pestaña de Finanzas, solo para el médico o quien tiene el permiso de ver finanzas.

- **Dos tarjetas:** "Total pendiente", en el tono de advertencia, y "Pacientes que deben".
- **Lista**, de la deuda más grande a la más chica: el nombre (enlace a su cuenta), debajo
  cuántas atenciones y de cuándo es la más vieja, y a la derecha el saldo.
- **Nadie debe:** el estado vacío de la app, con el ícono en el tono de éxito.

---

## Convenciones visuales

- **Bordes:** `1px` con `--border` (elegido más notorio de lo habitual para dar
  contraste clínico). La regla base aplica `border-border` y `outline-ring/50` a todo.
- **Sombras:** uso mínimo; las cards resaltan por contraste de superficie (`--card`
  blanco puro sobre `--background` verdoso) más que por sombra. La página `/verificar`
  usa `shadow-xl` puntual.
- **Radios:** ver sección de radios (base `0.5rem`).
- **Foco:** anillo visible `ring-3` (o `ring-[3px]`) con `--ring`/`--primary`; estados
  inválidos usan `aria-invalid` + ring destructivo.
- **Estados hover/active/disabled:** botones oscurecen el fondo en hover, bajan 1px en
  active (`active:translate-y-px`) y `disabled:opacity-50 pointer-events-none`.
- **Animación:** utilidad `.animate-fade-in` (fade + leve `translateY`), 0.2s ease-out;
  `tw-animate-css` disponible para animaciones de entrada/salida.
---

## Layout de página (área autenticada)

**El encabezado de toda página arranca SIEMPRE en la misma coordenada horizontal: el borde
izquierdo del contenedor de contenido.** Es la regla que ordena el resto, y el motivo es
concreto: que el título no salte de posición al navegar de una sección a otra.

| Tipo de página | Contenedor raíz | Ancho |
|---|---|---|
| Índice / listado (dashboard, pacientes, turnero, pedidos, certificados, difusión, notas, mensajes, notificaciones, estadísticas, finanzas) | `space-y-6` | todo el disponible |
| Detalle, formulario y perfil | `max-w-4xl space-y-6` | acotado, **alineado a la izquierda** |
| Pantalla completa (turnero, historia clínica) | `h-full flex flex-col` | todo el disponible |

⚠ **Los contenedores acotados van SIN `mx-auto`.** Centrarlos reintroduce exactamente el
problema que este criterio vino a resolver: el título se corre hacia el centro en las
páginas angostas y salta al volver a un índice. El `w-full` tampoco hace falta: sin
márgenes automáticos, un bloque ya ocupa el ancho disponible y `max-w-4xl` lo recorta.

**El encabezado sale siempre de `shared/page-header`** (`PageHeader`), cuya API es
`{ title, description?, backHref?, children? }`:

- **`h1` en `text-2xl font-bold text-foreground`** y descripción en
  `text-sm text-muted-foreground mt-1`. Es el único tamaño de título de la app.
- **Ninguna sección lleva ícono decorativo junto al título.** Es decisión de producto, no
  una limitación del componente: `title` es `string` a propósito.
- **`backHref` dibuja el único back-link del sistema**, con `ChevronLeft`, `aria-label`
  "Volver" y foco visible. No hay otro ícono de volver.
- **Las acciones van por `children`**, a la derecha. Los badges de estado que antes iban
  pegados al `h1` (por ejemplo "Archivado" o "Anulado") viajan también por ahí.
- **El encabezado va dentro de un contenedor propio** (desde el **2026-12-08**):
  `rounded-xl border border-border bg-muted`, con `px-4 py-3` (y `sm:px-5 sm:py-4`). Cambia
  en todas las páginas a la vez, porque todas comparten el componente. Sobre ese fondo el
  título da 16.7:1 y la descripción 4.83:1.
- ⚠ **Sobre ese contenedor, un hover `bg-muted` no se ve.** El enlace "volver" y los botones
  `outline` y `ghost` que viajan por `children` resaltan en `secondary` /
  `secondary-foreground` (9.3:1), tanto en hover como con `aria-expanded`. Lo resuelve
  `PageHeader` con variantes de descendiente sobre `data-variant`; **`ui/button.tsx` no se
  tocó**, así que fuera del encabezado esos botones siguen igual. Los que traen su propio
  hover (los destructivos) quedan afuera por construcción y siguen en rojo.
- ⚠ **El contenedor envuelve al flex del encabezado sin modificarlo.** En las páginas de
  pantalla completa el alto extra lo absorbe el hijo `flex-1`; la cadena de alturas no se
  tocó (`CLAUDE.md` → nota técnica 32).
- **Espaciado vertical canónico: `space-y-6`** (1.5rem) en toda página; las de pantalla
  completa usan `gap-6`, que es lo mismo en forma flex.

---

## Tema oscuro — descartado

**No existe y no se va a implementar.** Es una decisión de producto cerrada, no un
pendiente: se eliminaron el bloque de tokens alternativo, las clases con prefijo de tema en
los componentes y toda la mención que lo describía como algo a medio hacer.

⚠ La declaración `@custom-variant dark (@media not all)` que quedó en `globals.css` **no es
un residuo**: deja la variante inerte por construcción. Ver `CLAUDE.md` → nota técnica 34,
que explica por qué borrarla hace lo contrario de lo que parece.

---

## Accesibilidad

- **Idioma:** `<html lang="es">`.
- **Foco visible:** anillos de foco (`focus-visible:ring-*`) en botones, inputs y badges.
- **Semántica de estado:** atributos `aria-invalid` / `aria-expanded` en componentes de
  formulario y menús (heredado de shadcn/Radix, que aporta roles y navegación por teclado).
- **Antialiasing** y `font-feature-settings` para legibilidad del texto.
- **Contraste — dos umbrales distintos, y conviene no confundirlos:**
  - **Texto: mínimo 4.5:1** (WCAG AA, texto normal). Es lo que sostiene la variante
    `-strong` de cada familia: sobre el tinte al 10% de su propia familia quedan entre
    5.9:1 y 6.7:1, y sobre `--card` entre 6.7:1 y 7.8:1. Todo lo que el usuario lee está
    por encima del mínimo.
  - **Íconos y objetos gráficos: mínimo 3:1** (WCAG 1.4.11). Es lo que sostiene el token
    **base**: sobre el tinte de su familia dan entre 3.3:1 y 4.5:1 — por debajo de 4.5,
    pero **ese no es su umbral**. Por eso un ícono puede quedarse en el token base y un
    texto no.
  - Los pares `-foreground` sobre relleno sólido están entre 4.7:1 y 5.0:1.
  - ✅ **Ya no queda nada por verificar (medición del 2026-08-25).** Se midieron con instrumento
    validado los pares que faltaban —los tintes de categoría del turnero y el texto secundario
    sobre fondo tenue—: **13 pares, 12 conformes**.
    - **La única no conformidad** es la barra de acento y el punto de la categoría
      `recordatorio` contra su propio tinte (**2.23–2.27** contra un umbral de 3:1). **Se
      acepta y no se cambia el color**, porque la categoría también se comunica por ícono y
      texto, ambos por encima de 7:1. ⚠ **Eso hace que el ícono sea funcional, no decorativo**
      — el detalle y la advertencia están arriba, en *Colores de las categorías del turnero*.
    - ⚠ **Texto secundario sobre fondo tenue: 4.83 contra un umbral de 4.5. Conforme, pero con
      poca holgura.** Si se toca la **paleta neutra**, hay que **volver a medir este par**: son
      0.33 de margen, y un ajuste chico de los neutros puede tumbarlo sin que se note.
      ⚠ **Desde diciembre de 2026 ese par tiene tres consumidores más:** la descripción y el
      enlace "volver" del contenedor del título de **toda** página, y el texto de los turnos
      **apagados** del calendario. Tocar `--muted` o `--muted-foreground` los afecta a todos.
  - **Mediciones de diciembre de 2026** (sidebar, contenedor del título, fechas del
    calendario, estados del turno): están en sus secciones, más arriba. Todos los textos
    pasan; las únicas excepciones nuevas son la barra y el borde de la card apagada, aceptadas
    con el mismo criterio que el acento de `recordatorio`.

---

## Excepciones deliberadas (no son deuda)

Dos cosas que parecen inconsistencias y no lo son. Están acá para que nadie las
"arregle" creyendo que quedaron afuera por olvido.

> Hasta el **2026-12-10** había una tercera: que los estados del turno no se distinguieran
> en el calendario. **Esa decisión se revirtió** —el estado ahora se ve—; la regla vigente
> está en *Estados del turno en el calendario*. Lo único que sobrevive de aquella excepción
> es que el estado **no tiene color propio**.

1. **`/verificar/[codigo]` usa paleta cruda de Tailwind** (`slate-*`, `emerald-*`,
   `amber-*`, `red-*`), no los tokens del proyecto. **Es un sistema visual propio y se
   queda así:** es la única pantalla **pública**, cumple otra función —la lee un paciente
   o un tercero desde el celular, sin sesión y sin contexto de la app—, y funciona. Migrarla
   a tokens la ataría a la identidad de la aplicación sin ganar nada.

2. **Los bloqueos de horario se renderizan como eventos normales**, no como región de fondo
   (`display: 'background'` de FullCalendar). En ese modo se verían mejor —una franja a
   ancho completo, sin competir por columna con los turnos— pero **dejarían de ser
   arrastrables y de responder al click**, y el click en el calendario es la **única puerta**
   para editar o borrar un bloqueo.

---

## ⚠ Inconsistencias a unificar (para el bloque estético)

Lo que sigue quedó **resuelto** en la tanda de pulido visual; se conserva el registro
porque explica de dónde viene el sistema actual.

1. ~~**Colores fuera del sistema de tokens.**~~ ✅ Migrada toda la app a tokens semánticos
   (`success` / `warning` / `info` existen, con su variante `-strong`). `/verificar` queda
   afuera **a propósito** — ver *Excepciones deliberadas*.
2. ~~**Radios hardcodeados** (`rounded-xl`, `rounded-2xl`).~~ ✅ **El ítem apuntaba al blanco
   equivocado:** esas dos clases **sí** son de la escala del proyecto. Lo que estaba fuera
   era `rounded` a secas, ya corregido.
3. ~~**Fuente mono referenciada pero no cargada.**~~ ✅ **Estaba mal descrito:** el problema
   no era que faltara cargar una fuente, sino que `--font-mono` apuntaba a una variable
   inexistente y la declaración se descartaba en silencio. Resuelto con una pila del sistema.
4. ~~**`turnos.color`.**~~ ✅ **Resuelto (2026-08-25, migración 048):** la columna se
   **eliminó**, junto con el campo del schema de validación, del tipo y del formulario. El
   sistema de categorías quedó como única fuente de color — ver *Colores de las categorías del
   turnero*.
5. ~~**Componentes stub sin usar.**~~ ✅ Resuelto: se eliminaron 11; queda solo
   `lib/pdf/receta-template.tsx`, a propósito (recetas está bloqueado por ANMAT).
6. ~~**Dark mode a medias.**~~ ✅ **Descartado como decisión de producto** — ver *Tema oscuro*.
7. ~~**Layout inconsistente entre secciones.**~~ ✅ Resuelto con el criterio de *Layout de
   página*. ⚠ El diagnóstico original **era incorrecto en dos puntos**: daba por
   "consistentes" a pacientes, pedidos, certificados y notas, que en realidad tenían anchos
   distintos entre sí, y **omitía** todas las páginas de detalle, formulario y perfil, más la
   historia clínica. Hoy **21 de las 22 páginas con UI** usan `PageHeader` y todas
   siguen el mismo patrón de contenedor; la excepción es `/sin-acceso`, una pantalla de estado
   vacío centrada que no lleva encabezado de sección.
