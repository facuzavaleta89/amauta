# Pendientes — Pulidos finales v1.x

**Estado:** la aplicación está en **v1.0, deployada y funcional**. Los siguientes
pulidos se organizan en tres bloques (Funcional / Seguridad / Estético). Cada ítem
incluye, cuando aplica, su ubicación en el código.

> Hallazgos surgidos de la exploración documental del repo. No se modificó código de
> la app al relevarlos.

> ⚠⚠ **DESDE SEPTIEMBRE DE 2026 LA BASE TIENE PACIENTES REALES** (confirmado el 2026-12-08).
> Varios ítems de este archivo dicen *"antes de cargar el primer paciente real"* o *"los datos
> son de prueba"*: **ese momento ya pasó**, y hay que leerlos con eso en mente. El que más
> cambia es la migración de región — ver Bloque B → *Residencia de datos*.
>
> **Precisión del 2026-12-14:** los datos reales son los de **un solo consultorio**, el del único
> médico que hoy usa la app de verdad. **Los demás consultorios son cuentas de prueba.** Los
> conteos globales de este archivo (por ejemplo "68 pacientes") mezclan las dos cosas.

---

## Bloque A — Funcional

Ajustes de comportamiento, flujos incompletos, detalles de usabilidad y trabajo pendiente.

### Hoja de ruta — diciembre de 2026

Orden de trabajo definido el **2026-12-08**. Lo marcado como *propuesta* todavía **no está
decidido**: es el punto de partida para cuando se llegue a ese paso.

1. **✅ Estética y funciones chicas — HECHO (2026-12-08 al 2026-12-11).** Ver la sección de
   abajo, *Tanda de diciembre de 2026*.
2. **🔶 Secciones nuevas — EN CURSO.**
   - **✅ Estadísticas — COMPLETA** (2026-12-14 y 2026-12-15, migración 049): la sección,
     "Personalizar" e imprimir.
   - **✅ Métricas del paciente — COMPLETA** (2026-12-16 y 2026-12-21): el catálogo de
     parámetros, la página, imprimir y elegir un período.
   - **✅ Seguridad de `profiles`** (migración 050, diciembre de 2026): cerrados los dos
     huecos. **✅ Inmutabilidad en la base** (migración 051, 2026-12-21): cerrados los tres
     que quedaban y tres más que aparecieron al relevar (Bloque B).
   - **✅ El turnero en el celular** (2026-12-18, pedido desde el uso real): un toque crea,
     botón "Nuevo turno" y vistas Día / Semana / Mes. Quedan observaciones abiertas más
     abajo en este bloque.
   - **✅ Privilegios que nadie usaba** (2026-12-28, migración 054). Ver Bloque B →
     *Aislamiento por tenant a nivel base de datos*.
   - **🔶 Finanzas — EN CURSO** (antes "Contabilidad"). Diseño cerrado el 2026-12-21;
     hecha la etapa 1, cobros y caja del día (migraciones 052 y 053, 2026-12-28), y la
     primera rama de la etapa 2: deudas, pagos en partes y cuenta del paciente (migración
     055, 2026-12-29). **El consultorio real la usa desde el 2026-12-29.** Sigue pagar
     varias atenciones juntas. Ver *Finanzas*, más abajo en este bloque.
3. **⬜ Generalización de la app** a otras profesiones de la salud (nutricionistas,
   psiquiatras, psicólogos, médicos clínicos…). **Decidido:** apunta a un **producto abierto,
   con registro y cobro**, no a invitar a mano a unos pocos colegas.

⚠ **Los pasos 1 y 2 se diseñan pensando en el 3**, porque ahora es barato y después es
rehacer: lo nuevo nace separado por profesional y con sus permisos, la duración del turno de
control queda preparada para ser un ajuste por profesional, y los textos nuevos dicen
"profesional", no "médico".

**Estadísticas — estado de los datos** (relevado contra la base el 2026-12-03):

| Dato | ¿Hay con qué calcularlo? |
|---|---|
| Turnos por día, semana, mes y año | Sí. Hay que decidir si cuentan solo los `turno_medico` |
| Pacientes atendidos una vez / más de una vez (reatención) | Sí, desde `consultas` |
| Reprogramados | Sí, desde `turnos_audit_log` (acción `'reprogramado'`) |
| Cancelados y ausentes | **Solo desde el 2026-12-11.** Antes los turnos se borraban en vez de cancelarse; lo anterior no es recuperable |

- *Propuesta:* **"atendido" = consulta finalizada**, no turno en `presente` (ese estado no se
  usaba).
- *Propuesta:* la sección arranca **solo para el médico**. Sumarle un permiso de asistente
  exige columna nueva en `profiles`, una rama más en `check_permiso()` y tipos.
- Reemplaza al ítem histórico *"Dashboard — métricas"* de más abajo.
- ✅ `recharts` ya está **en uso** desde el 2026-12-14 (el gráfico de `/estadisticas`). Estaba
  instalada y reservada (ver *Limpieza de código muerto*).

**Estadísticas — estado al 2026-12-14**

Las tres propuestas de arriba **pasaron a ser decisiones** (2026-12-14), junto con otras dos:
"turnos" cuenta solo los turnos médicos, y la pantalla es **fija**, con un menú "Personalizar"
para mostrar u ocultar bloques, en lugar de un armador libre de gráficos. Las definiciones
exactas de cada número están en `CLAUDE.md` → regla de negocio 16.

- **✅ Rama 1 — la sección y sus datos** (`feat/estadisticas-seccion`, migración 049).
- **✅ Rama 2 — "Personalizar" e imprimir** (`feat/estadisticas-personalizar-imprimir`,
  2026-12-15, sin migración). Casillas para mostrar u ocultar cada bloque y un botón que
  imprime o guarda en PDF lo que se está viendo.
- **⬜ ABIERTO (2026-12-15) — el resto de la app no imprime bien desde el navegador.** Con
  Ctrl+P, cualquier página que no sea Estadísticas sale cortada al alto de la ventana y con
  el menú lateral. No es nuevo: siempre fue así, y para pedidos, certificados e historia clínica
  existe la descarga en PDF. El mecanismo ya está hecho: sumar un atributo a la página y
  revisar su vista previa (`CLAUDE.md` → nota técnica 48). Candidatas si alguien lo pide: el
  listado de pacientes y la agenda del día.
- **⬜ DECISIÓN VIGENTE — "Personalizar" se recuerda por navegador, no por cuenta.** Lo que el
  médico oculta en una computadora no se oculta en el celular. Guardarlo por cuenta exige una
  columna o tabla de preferencias; se hace si alguien lo pide.
- **⬜ A OBSERVAR — al recargar, un bloque oculto se ve un instante.** Aceptado. Si molesta,
  la salida es guardar la preferencia en una cookie (`CLAUDE.md` → nota técnica 49).
- **⬜ A OBSERVAR — el gráfico se dibuja dos veces** (pantalla e impresión). Con el tope de 400
  intervalos no debería notarse; si la sección se siente lenta, es lo primero a mirar.
- **⬜ A SABER — "Impreso el" es el día en que se cargó la página**, no el del momento de
  imprimir. Con la página abierta de un día para otro sin recargar, sale la fecha anterior.
- **⬜ ABIERTO (2026-12-14) — el formulario de turnos acepta cualquier año.** Hay un turno con
  fecha en el **año 0006**, cargado por error de tipeo en una cuenta de prueba (no se ve en el
  calendario: nadie navega hasta ahí). Estadísticas ya no se rompe con ese dato (ignora fechas
  anteriores al año 2000 al buscar el inicio del historial), pero **la causa sigue abierta**:
  falta validar un rango razonable de años en `turno.schema.ts`, del lado del servidor.
  Contexto en `CLAUDE.md` → nota técnica 47. El turno en sí es de prueba; se puede borrar.
- **⬜ ABIERTO (2026-12-14) — el dashboard y Estadísticas cuentan consultas distinto.**
  "Consultas este mes" del dashboard cuenta por `created_at` y en **cualquier estado**;
  Estadísticas cuenta solo las **finalizadas**, por `fecha_hora`. Para el mismo mes pueden dar
  números distintos, y el médico los va a comparar. Decidir un criterio único, o aclararlo en
  la tarjeta del dashboard.
- **⬜ A SABER — el registro de auditoría no sirve para contar cancelados.** El trigger anota
  `'cancelado'` en **cualquier** modificación de un turno que ya está cancelado (por eso al
  2026-12-03 había 6 filas `'cancelado'` y 1 solo turno cancelado), y un cambio que cancela y
  mueve de día a la vez queda como `'cancelado'`, no como `'reprogramado'`. Estadísticas cuenta
  los cancelados por el **estado del turno**, así que hoy no afecta. Se anota para que nadie
  cambie esa fuente.
- **⬜ DECISIÓN VIGENTE — los asistentes no ven Estadísticas.** Abrirlo exige un permiso nuevo
  (columna en `profiles`, rama en `check_permiso()`, tipos) y cambiar el chequeo de la función.
- **⬜ A OBSERVAR — el contraste de la serie "Consultas realizadas"** está en 3.1:1 contra un
  umbral de 3. Si se retoca ese color, volver a medir (`DESIGN.md` → *Estadísticas*).

**Métricas del paciente — estado al 2026-12-16**

- **✅ Rama 1 — catálogo de parámetros y página de Métricas** (`feat/metricas-paciente`, sin
  migración). El catálogo es la **primera pieza de la generalización**: `CLAUDE.md` → nota
  técnica 50 y regla de negocio 17.
- **✅ Rama 2 — imprimir Métricas** (`feat/metricas-imprimir`, 2026-12-16, sin migración).
  Imprime la métrica elegida, con su tabla completa aunque ocupe varias hojas.
- **✅ Rama 3 — elegir un período** (`feat/metricas-periodos`, 2026-12-21, sin migración).
  Pedido del 2026-12-16. Último mes, Últimos 3 meses, Últimos 6 meses, Último año, Todo el
  historial (por defecto) y Personalizado con Desde y Hasta. Definición: `CLAUDE.md` →
  regla de negocio 17 y nota técnica 54.
  - Respecto de lo acordado el 16 se sumó "Último mes" y los preajustes pasaron a ser una
    lista de datos, las dos cosas pensando en la generalización: una profesión que ve al
    paciente cada semana necesita períodos más cortos que una de seguimiento crónico.
- **⬜ PARA LA GENERALIZACIÓN — preajustes de período por profesión.** Hoy hay una sola
  lista, constante. Cuando haya módulos por especialidad, decidir dónde vive la de cada una
  (junto al catálogo de parámetros es lo natural) y si hacen falta períodos en semanas: hoy
  un preajuste solo se expresa en meses enteros.
- **⬜ A SABER — dos "Últimos 3 meses" distintos.** En Métricas son meses de calendario; en
  Estadísticas, 90 días. Es a propósito (nota técnica 54), pero puede confundir a quien
  compare las dos pantallas. Si molesta, la salida es renombrar el de Estadísticas a
  "Últimos 90 días", no cambiar la cuenta.
- **⬜ MENOR — "Ver todo el historial" no muestra "Actualizando…".** Es un enlace fuera de
  la barra de filtros. En una conexión lenta el clic parece no hacer nada un instante.
- **⬜ A OBSERVAR — una métrica sin registros en el período figura con "(0)"** en el
  selector. Se revisó el 2026-12-21 y se dejó así.
- **⬜ LÍMITE CONOCIDO — más de 1.000 consultas finalizadas de un paciente.** Se perderían
  las más recientes, en silencio, y un período corto quedaría vacío. Es anterior a esta
  rama y hoy es irreal (el máximo era 25 al 2026-12-21). Si se llega a un caso así, pedir
  las consultas de la más nueva a la más vieja, o paginar.
- **⬜ POSIBLE — un informe con todas las métricas del paciente en una sola impresión.** Hoy
  se imprime la métrica elegida. No se pidió; se anota porque es la pregunta que sigue.
- **⬜ A SABER — en Estadísticas, la línea impresa usa el nombre de quien imprime**, que hoy es
  siempre el titular porque la sección es solo para el médico. Si se abre a asistentes, tiene
  que pasar a usar el titular, como ya hace Métricas.
- **⬜ ABIERTO — la tabla de registros no enlaza a su consulta.** La historia clínica no tiene
  una dirección por consulta: se elige con un clic dentro de la pantalla. Hacerlo es agregar
  un parámetro en la dirección de la historia clínica y que abra esa consulta al entrar.
- **⬜ PARA LA GENERALIZACIÓN — decidir qué pasa con los "campos extra".** La consulta ya
  tiene un campo flexible (`campos_extra`), pero de texto libre: sin clave estable, sin unidad
  y sin número garantizado, así que no entra en Métricas. Hay que decidir si se reemplaza por
  parámetros propios con tipo, si conviven o si se migran. Sus dos secciones son el mismo
  concepto que los módulos del catálogo, con otros nombres.
- **⬜ PARA LA GENERALIZACIÓN — el formulario, la vista y el PDF de la consulta todavía no leen
  del catálogo.** Tres síntomas de lo mismo:
  - las etiquetas de un mismo parámetro difieren entre vista, formulario, validación y PDF
    ("FC" contra "Frecuencia cardíaca", "LDL" contra "Colesterol LDL");
  - la fórmula del IMC está escrita cuatro veces;
  - el paso de los campos numéricos no coincide con los decimales del catálogo: la glucemia
    acepta un decimal y Métricas la muestra sin decimales. Hoy ningún valor guardado tiene
    decimales de más (verificado el 2026-12-16), así que no se ve.
- **⬜ A SABER — una medición hoy siempre sale de una consulta.** Si algún día hay valores que
  no vienen de una consulta (controles que cargue el paciente, por ejemplo), hay que ampliar
  el tipo. Es un cambio mecánico.
- **⬜ A SABER — Métricas trae todas las consultas finalizadas del paciente.** Con el tope de
  1.000 filas por pedido, un paciente con más de 1.000 perdería las más recientes sin aviso.
  Inalcanzable con consultas; a revisar si aparecen parámetros de carga muy frecuente.
- **⬜ MENOR — la vista de la consulta y el PDF ocultan un valor igual a cero.** Inofensivo:
  la validación no deja guardar un cero en ningún parámetro.
- **⬜ MENOR — la edad en la ficha del paciente puede dar un año de más** la víspera del
  cumpleaños, entre las 21 y las 24 de Argentina: se calcula con la fecha del servidor, que
  está en UTC. Misma familia que `CLAUDE.md` → nota técnica 41.
- **⬜ MENOR — `estudios/page.tsx` y la ficha no filtran el paciente por consultorio de forma
  explícita**, a diferencia de la historia clínica y de Métricas. La RLS lo cubre; es un
  segundo guardián que falta, no un hueco.
- **⬜ DATOS DE PRUEBA GENERADOS (2026-12-16).** En el consultorio de prueba de desarrollo hay
  19 consultas finalizadas inventadas, en dos pacientes, para poder ver los gráficos. Tienen
  la observación `DATO DE PRUEBA generado el 2026-12-16 para probar Métricas.` Inflan las
  estadísticas de **esa** cuenta. Se borran filtrando por esa observación.

**Métricas del paciente — el pedido original (2026-12-14) y lo relevado**

Una subsección dentro de la ficha de cada paciente, con un selector de parámetro y su evolución
en el tiempo (peso, presión, glucemia…; también se pidió la dosis de la medicación).

Lo relevado contra la base el 2026-12-14 (conteo global, **cuentas de prueba incluidas**):

| Dato | Cantidad |
|---|---|
| Consultas finalizadas | 126 |
| Con peso cargado | 12 |
| Con presión, glucemia o HbA1c | 8 cada una |
| Pacientes con dos o más pesos (el mínimo para dibujar una línea) | **2** |
| Con medicación cargada (texto libre) | 25 |
| Con campos extra cargados | 2 |

- ⚠ **La función va a nacer casi vacía**: solo sirve si los médicos cargan los valores.
- ⚠ **La dosis de medicación hoy no se puede graficar**: `medicacion_actual` es un texto libre.
  Hace falta cargarla estructurada (droga, dosis, unidad, frecuencia), y eso es un cambio en el
  formulario de la consulta.
- ⚠ **Los campos extra tampoco**: nombre y valor son texto libre.
- *Propuesta aceptada como dirección (2026-12-14):* un **catálogo de parámetros en el código**
  (nombre, unidad, tipo de dato y de dónde se lee). Métricas lee de ese catálogo y, al
  generalizar, las especialidades pasan a ser grupos de parámetros del mismo catálogo. Así
  Métricas no se rehace. Los campos propios que agregue un profesional tienen que tener tipo.
- **Orden acordado:** Estadísticas → catálogo y Métricas (sobre los datos numéricos que ya
  existen) → generalización, con la medicación estructurada incluida.
- ✅ La ruta vacía `pacientes/[id]/evolucion` se borró el 2026-12-16: la reemplaza
  `pacientes/[id]/metricas`.

**Finanzas — EN CURSO** (se llamaba "Contabilidad"; el nombre cambió porque es gestión del
consultorio, no contabilidad formal). Reglas: `CLAUDE.md` → regla de negocio 18.

Las cuatro preguntas que frenaban el arranque se respondieron el 2026-12-21, relevando cómo
lo resuelven otras plataformas:

1. *¿Particular, obra social o las dos?* Las dos, separadas dentro de cada atención.
2. *¿En el momento o después?* Las dos: una obra social paga meses más tarde, y un paciente
   puede quedar debiendo.
3. *¿También gastos?* Sí.
4. *¿Qué ve el asistente?* Registra cobros y ve la caja del día; los totales y los reportes
   van con un permiso aparte.

Etapas:

- **✅ Etapa 1 — cobros y caja del día.**
  - **✅ Rama 1 — la base** (`feat/finanzas-servicios`, 2026-12-28, migración 052): los
    permisos `registrar_cobros` y `ver_finanzas`, la entrada del menú y la lista de
    servicios con precio.
  - **✅ Rama 2 — cobrar** (`feat/finanzas-cobros`, 2026-12-28, migración 053): registrar
    un cobro desde el turno, desde la ficha del paciente o desde la caja, anularlo, y la
    caja del día en `/finanzas`. Las tablas de dinero se escriben solo por funciones de la
    base (`CLAUDE.md` → nota técnica 56).
- **🔶 Etapa 2 — cuenta del paciente.**
  - **✅ Rama 1 — deudas y cuenta** (`feat/finanzas-deudas`, 2026-12-29, migración 055):
    una atención puede quedar sin pagar, pagarse en partes y pagarse otro día; la cuenta
    del paciente; la pestaña Deudas; "Sin cobrar" en la caja; el estado del cobro en el
    turno; y una atención cubierta entera por la obra social ya se puede registrar. La
    tabla intermedia entre cobros y cargos ya existe (`CLAUDE.md` → nota técnica 58).
    Finanzas pasó a ser una sola ruta con tres pestañas.
  - **⬜ Rama 2 — un pago para varias atenciones:** pagar de una vez todo lo que debe un
    paciente; pagar con dos medios de pago; saldo a favor.
    - ⚠ **Esta rama tiene que borrar `registrar_cobro` y `turno_tiene_cobro`**, que
      quedaron en la base solo para que el código anterior siguiera andando.
  - **⬜ Rama 3 — papeles y calendario:** un recibo para el paciente; el estado de cuenta
    imprimible; una marca de "cobrado" o "debe" en el calendario del turnero (hoy se ve
    solo al abrir el turno).
  - **⬜ Descuentos y bonificaciones:** hoy no existen. Un descuento se resuelve cargando
    un importe menor en "Le corresponde pagar", sin que quede anotado que fue un descuento.
- **⬜ Etapa 3 — gastos y reportes:** ingresos por medio de pago, por servicio y por
  pagador; gastos por categoría; resultado; pendiente de cobro. Imprimir y exportar.
- **⬜ Etapa 4 — obras sociales:** lo pendiente por cada una, lo presentado y lo cobrado,
  con sus descuentos. **⬜ FALTA UN DATO:** cómo se le factura hoy a las obras sociales en
  el consultorio real, directo o a través de un círculo o colegio médico que liquida.

Afuera, a propósito, y sumable después sin rehacer nada:

- **Factura electrónica de ARCA.** Es una integración fiscal por cada profesional. Queda
  previsto un campo para anotar el número de la factura emitida por fuera.
- **Presentación a obras sociales en sus formatos oficiales.**
- **Cobro en línea**, **paquetes de sesiones** y **arqueo de caja**.
- **Listas propias de medios de pago y de categorías de gasto** por profesional: arrancan
  como una lista común.

Observaciones de la etapa 2, rama 1 (deudas y cuenta):

- **⬜ CONFIRMAR EN PANTALLA EL GUARDADO DE LO NUEVO.** Al escribir esta documentación
  (2026-12-29, 16 h), la base no tenía **ninguna** atención registrada desde las pantallas
  nuevas: ni un pago en partes, ni una atención sin pago, ni el pago de una deuda, ni una
  anulación. Los cinco cobros que había eran todos pagos completos, hechos con el código
  anterior (dos de prueba y tres del consultorio real). Todo eso está probado contra la
  función real de la base y con el código real del formulario, pero **no hay constancia de
  haberlo hecho de punta a punta desde el navegador**. Recorrido corto, con el consultorio
  de prueba: cobrar "Una parte", cobrar "Nada", pagar esa deuda desde la cuenta, anular
  ese pago y anular la atención.
  - Incluye la anulación que ya había quedado sin probar en la rama de cobros.
- **⬜ PREGUNTAS PARA EL CONSULTORIO REAL**, enviadas con el instructivo del 2026-12-29:
  si se usa "Sin cobrar" y la pestaña Deudas; qué medios de pago faltan o sobran; si hace
  falta un recibo; si se hacen descuentos; cuántas atenciones cubre entera la obra social
  y cómo se le factura a las obras sociales (etapa 4); y si los asistentes van a cobrar.
- **⬜ Los asistentes del consultorio real no tienen "Registrar cobros"** (2026-12-29):
  hoy cobra solo el titular. Es decisión suya.
- **⬜ `estado_cobro_turno` no exige "Ver pacientes"**, a diferencia de cobrar. Devuelve
  solo el estado y los importes de la atención de un turno del propio consultorio, y la
  pantalla igual pide el permiso para mostrar el bloque. Alinearla es una línea en la
  próxima migración.
- **⬜ Con "Ver finanzas" y sin "Ver pacientes", las deudas salen sin nombre** (un guion,
  sin enlace). Es coherente con la caja, pero una lista de deudas sin nombres sirve de
  poco: decidir si esa combinación de permisos tiene sentido.
- **⬜ El alcance de quien solo registra se decide por la fecha de la atención**, no por el
  día en que se registró. Si el médico carga hoy una atención con fecha de ayer y queda
  pagada, ese asistente no la ve aunque sea de hoy. Es el doble criterio de "hoy" que ya
  estaba anotado.
  - Con ese alcance, la cuenta muestra todos los pagos de las atenciones visibles,
    también los de otros días y los anulados. Son de atenciones que ya ve.
- **⬜ Pagar la deuda de un paciente archivado se permite**, y registrarle una atención
  nueva no. Decidido al construirlo; no hay una regla escrita antes.
- **⬜ Anular el pago inicial de una atención pagada en partes anula la atención entera**,
  con lo que quedaba debiendo. Es lo buscado (se cargó mal), pero si en el uso real
  alguien quería anular solo el pago, hoy tiene que volver a cargar la atención.
- **⬜ Las listas de Deudas y Servicios, a todo el ancho**, pueden verse vacías en un
  monitor grande: son dos datos por fila. Si molesta, se ajusta el contenido y no el marco
  (`DESIGN.md` → *Finanzas*).
- **⬜ Menor:** en la caja, para un pago ya anulado la función puede decir que "anula la
  atención" sin que corresponda. No se muestra: a un anulado no se le ofrece anular.
- **⬜ Menor:** las direcciones viejas `/finanzas/servicios` y `/finanzas/deudas` dan
  "no encontrado". Servicios estuvo publicada un día; si alguien la guardó, la pierde.
- El guion de prueba de la 055 no está en el repositorio.

Observaciones de la rama 2 (cobros):

- **✅ Una atención que la obra social cubre entera ya se puede registrar** (migración
  055). Sigue valiendo la pregunta de **cuántos casos así hay en el consultorio real**.
- **⬜ Un turno, un cobro.** Un segundo concepto del mismo turno se cobra desde la ficha, y
  queda sin asociar al turno. Si en el uso real molesta, la salida es permitir varios
  cargos por turno y mover la barrera contra el doble cobro a otro lado.
- **⬜ Cambiar el paciente de un turno ya cobrado.** El cobro queda, bien, a nombre del
  paciente original; pero el turno sigue figurando "Cobrado" y no se le puede cobrar al
  paciente nuevo desde ahí. Caso raro; hoy se resuelve cobrando desde la ficha.
- **⬜ El buscador de pacientes está escrito cuatro veces:** en el turno, en el pedido, en
  el certificado y, desde esta rama, uno chico para el diálogo de cobro. Unificarlos en
  uno compartido.
- **⬜ Dos criterios de "hoy"** en la base (`CLAUDE.md` → notas 56 y 58): lo que ve quien
  solo registra va por la fecha de la atención; lo que puede anular, por el día en que lo
  registró. Para lo que registra él coinciden; para lo que carga el médico con otra
  fecha, no. Alinearlos.
- **⬜ Quién registró un cobro se ve vacío si ese asistente se desvinculó.** La caja muestra
  un guion. Mismo efecto que en la mensajería (nota técnica 51).
- **⬜ Menor:** la función de la caja acepta un día futuro y lo devuelve vacío. La app no lo
  pide nunca.
- **⬜ Menor:** un servicio usado solo en cobros anulados tampoco se puede eliminar, y el
  mensaje dice "tiene cobros asociados". Es correcto (un anulado es un registro), pero el
  texto podría aclararlo.
- Los guiones de prueba de la 053 no están en el repositorio.

Observaciones de la rama 1:

- **⬜ El asistente ve un cambio de permisos recién al recargar.** Anterior a esta rama y
  vale para todos los permisos. `layout-shell.tsx` se suscribe a los cambios de su perfil,
  pero la tabla `profiles` no está publicada para Realtime (verificado en el catálogo el
  2026-12-28), así que el aviso nunca llega. Puede resolverse publicando la tabla, o ser
  parte del problema de Realtime ya diferido: hay que mirarlo junto con ese.
- **⬜ `nav-items.ts` declara su propio tipo de rol** en vez de importar el de los tipos
  compartidos. Son iguales; es prolijidad.

**Generalización — lo relevado** (2026-12-03):

- **Lo específico de diabetología vive en 4 archivos**: los 6 parámetros metabólicos del
  formulario de consulta, su schema, su tipo y la plantilla PDF.
- **Casi no se usa.** De 113 consultas, **8** tienen algún parámetro metabólico y **12** algún
  dato de examen físico. El consultorio con más consultas (76) no cargó ninguno.
- **Lo que ya es general:** turnero, pacientes, documentos, permisos y el aislamiento por
  profesional.
- *Propuesta:* **plantillas de consulta por especialidad definidas en el código** (no un
  armador de formularios), con los datos en un campo flexible y una foto de la plantilla
  guardada en cada consulta. Las consultas finalizadas no se tocan (Ley 26.529).
- *Propuesta:* **no renombrar nada en la base** (`medico_id` está en todas las tablas y
  políticas); cambiar solo los textos visibles a "profesional".
- **Lo grande no es el código, es pasar a ser un producto para terceros:**
  - el **auto-registro como médico** sigue abierto (Bloque B, severidad ALTA);
  - se pasaría a custodiar datos sensibles de pacientes de otros profesionales, salud mental
    incluida — **conviene verlo con un abogado**;
  - los documentos dependen de la profesión (un psicólogo no pide laboratorio ni receta);
  - y los pendientes de salida (región, baja de difusión, verificación del baseline) pesan
    más con cada consultorio nuevo.

### El turnero en el celular — HECHO el 2026-12-18 (`feat/turnero-movil`)

Dos problemas reportados desde el uso real, los dos resueltos:

- **✅ Costaba abrir un turno nuevo tocando la agenda.** Causa: el calendario solo creaba
  turnos por **selección**, y en pantallas táctiles FullCalendar exige mantener apretado
  alrededor de un segundo. Ahora un **toque simple** abre el turno nuevo en la media hora
  tocada, y hay un botón **"Nuevo turno"** siempre visible. Detalle: `CLAUDE.md` → nota
  técnica 52.
- **✅ En el celular solo existía la vista de día.** Ahora hay un selector Día / Semana /
  Mes. En Mes, tocar un día lleva a ese día. Detalle visual: `DESIGN.md` → *El turnero en
  el celular*.
- **✅ De paso:** el calendario se cortaba abajo cuando la barra de acciones ocupaba dos
  renglones.

**Cómo se verificó.** La lógica del toque, en un banco de pruebas aparte con un Chrome real
y táctil emulado. La pantalla, a mano en el navegador en modo celular. ⚠ **No se probó en
un teléfono real ni en Safari de iPhone.**

Lo que quedó abierto:

- **⬜ Confirmarlo en el teléfono de quien lo pidió.** Y si es un iPhone, mirar en especial
  que al abrirse el turno nuevo **no se active nada solo** dentro del formulario (el motivo
  está en la nota técnica 52).
- **⬜ PREGUNTA SIN RESPONDER — ¿los turnos de 10 minutos son a propósito?** En escritorio,
  un clic simple propone 10 minutos, y 21 de los 108 turnos médicos del consultorio real
  duraban eso (conteo del 2026-12-18). Si es la duración que quedó sin corregir, conviene
  que el clic también proponga 30 minutos. Es un cambio chico, en rama aparte.
- **⬜ La grilla usa la hora del dispositivo y los formularios la de Argentina.** Anterior a
  esta rama. Con el dispositivo en otro huso horario, tocar o seleccionar las 10:00 abre el
  formulario con otra hora. Hoy no afecta a nadie; **hay que resolverlo antes de abrir el
  producto**, junto con la pregunta de fondo: si cada consultorio tendrá su propia zona
  horaria.
- **⬜ En el celular, la primera carga dibuja un instante la vista de semana** y recién
  después pasa a día, y pide los turnos dos veces (leído en el código, sin medir). Anterior
  a esta rama: el ancho de la pantalla se conoce recién en el navegador. Molestia menor.
- **⬜ Estadísticas puede adoptar `ControlSegmentado`.** Hoy dibuja el suyo a mano, con las
  mismas clases. Es un reemplazo sin cambio visual.
- **⬜ DECISIONES SEÑALADAS Y NO OBJETADAS, revisables:** el botón creador y el modo "Turno" activo quedan
  del mismo verde, uno al lado del otro; y el mes del celular muestra un solo renglón por
  día. Las palancas de las dos están en `DESIGN.md`.
- **⬜ Si la semana en el celular no alcanza** (siete columnas de unos 40 px, sin nombres),
  la alternativa es una vista de tres días.

### Tanda de diciembre de 2026 — turnero y colores (2026-12-08 al 2026-12-11)

Seis ramas, **sin migración**. El detalle técnico está en `CLAUDE.md` (*Estado de
desarrollo*, regla de negocio 15, notas técnicas 22, 23, 40, 43, 44 y 45) y en `DESIGN.md`;
acá queda qué se cerró y qué quedó abierto.

- **✅ Turno de control de 30 minutos** (antes 10). De 41 turnos creados desde la consulta, 8
  ya habían sido estirados a mano a 30.
- **✅ Vista mes con límite de 4 turnos por día** y enlace "+N más". Se pidió originalmente un
  scroll dentro de cada día; se resolvió con el popover nativo, que tiene scroll propio.
- **✅ Colores:** sidebar, contenedor del título de toda página, fechas del calendario y día
  actual. De paso se corrigieron tres pares de contraste que ya estaban por debajo de 4.5:1.
- **✅ El estado del turno se ve en el calendario.** ✅ **Cierra la decisión que estaba
  pendiente** sobre si usar los estados `cancelado` / `ausente` / `reprogramado` desde el
  inicio: **se usan**, y las estadísticas de cancelados y ausentes arrancan el 2026-12-11.
- **✅ Reglas de estado en el servidor** (reactivar exige franja libre; un turno que no ocupa
  la franja se edita libremente; el turno creado desde la consulta nace `pendiente`).
- **✅ Acciones rápidas en el modal, y cancelar en vez de borrar.**
- **✅ El dropdown de pacientes se abría solo al editar un turno.** Preexistente; tapaba parte
  del formulario. Resuelto en la última rama.
- **✅ La regla de qué estados liberan la franja estaba escrita dos veces.** Duró un día:
  nació duplicada en la rama del estado visible y se unificó en la siguiente
  (`lib/agenda/estados.ts`).

**Quedó abierto:**

- **⬜ ABIERTO (anotado 2026-12-10) — el cron de recordatorios MIENTE, y no se puede activar
  así. Severidad ALTA el día que se active; hoy LATENTE.** `GET /api/cron/recordatorios` no
  envía nada al paciente (el envío es una simulación con un `TODO`), pero marca
  `recordatorio_enviado = true` e inserta para el médico la notificación *"📬 Recordatorio
  Enviado — Se envió automáticamente el recordatorio de 24hs a…"*.
  - **Hoy no tiene efecto: el cron nunca corrió.** Verificado contra la base el 2026-12-10:
    **cero** notificaciones de tipo `recordatorio_enviado` y los **201** turnos con
    `recordatorio_enviado = false`. No hay `vercel.json` en el repo que lo agende.
  - **Antes de agendarlo hay que resolver dos cosas:** (1) que envíe de verdad, o que la
    notificación no diga "enviado"; con pacientes reales, un médico que cree que sus pacientes
    reciben recordatorios y no los reciben es un problema serio. (2) El filtro: selecciona
    `estado = 'pendiente'`. Desde el 2026-12-11 eso **incluye** a los turnos creados desde la
    consulta (antes nacían `confirmado` y nunca entraban) y **excluye** a todo turno que
    alguien ya confirmó. Es coherente con el significado nuevo de "confirmado", pero hay que
    decidirlo a conciencia.
  - Si el recordatorio va por email, hereda los pendientes de difusión: dominio verificado en
    Resend y consentimiento del paciente (Ley 25.326).
- **⬜ ABIERTO (anotado 2026-12-11) — `POST /api/turnero` chequea solapamiento aunque el turno
  se cree en un estado que no ocupa la franja.** Es la misma asimetría que el PATCH tenía y
  ya no tiene. Inofensiva: nadie crea turnos ya cancelados. Se anota para que no sorprenda.
- **⬜ ABIERTO — la duración del turno de control es una constante, no un ajuste.** Hoy 30
  minutos para todos. Pasa a ser un ajuste por profesional con la generalización (un
  psicólogo usa 50).
- **⬜ A OBSERVAR — los turnos cancelados quedan a la vista.** Decisión tomada (2026-12-10):
  apagados y tachados, no ocultos. Si con el uso la agenda se llena de turnos grises, la
  salida prevista es un interruptor "ocultar cancelados"; no se hizo.
- **⬜ A OBSERVAR — con turnos de 30 minutos, finalizar una consulta puede rechazarse más
  seguido por solapamiento** del próximo control con otro turno.
- **⬜ PENDIENTE DE OPINIÓN — los colores nuevos.** El médico todavía no los vio. Un ajuste de
  tono es una rama de una o dos variables; ⚠ el sidebar ya está en su tope de contraste
  (`DESIGN.md` → *Sidebar*).

### Funcionalidades incompletas
- **Dashboard — métricas:** definir e implementar qué métricas mostrar (pendiente de
  definición del cliente). Hoy existe `src/components/dashboard/stats-cards.tsx`.
  ➜ **Absorbido por la sección Estadísticas de la *Hoja de ruta* (2026-12-08)**, que ya tiene
  la lista de métricas pedidas y qué datos existen para cada una.
- **✅ RESUELTO (2026-07-27) — Difusión: envío de correos por Resend.** El endpoint dejó de ser
  un stub: `POST /api/difusion/enviar` valida el body (`difusionEnvioSchema`), recarga los
  destinatarios desde la base (tenant + activos + email de formato válido, sin confiar en los ids
  del cliente), verifica el **límite diario de 100** contando `difusion_envios` del día, envía
  **secuencialmente** (pausa de 600 ms) con `lib/email/resend.ts` + la plantilla HTML de
  `lib/email/difusion-template.ts` (escapada con el nuevo `escapeHtml` de `lib/utils.ts`),
  registra **una fila por destinatario** en `difusion_envios` (`enviado_ok`/`error_msg`/
  `enviado_at`/`enviado_por`) y marca el post como `enviado` si al menos uno salió bien. Se sumó
  `GET /api/difusion/destinatarios` (mismo filtro que `/enviar`) y la UI:
  `components/difusion/enviar-modal.tsx` (búsqueda + filtros por obra social y sexo, selección
  global, aviso al pasar de 100, lista de fallidos tras un envío parcial), un checkbox propio en
  `components/ui/checkbox.tsx`, y el resumen de envío + lista de "a quién no le llegó" en el
  detalle (`(app)/difusion/[id]/page.tsx` → `difusion-preview.tsx`). Es **tenant-only**: sin
  chequeo de rol, coherente con que difusión no tenga permiso granular. Ver `CLAUDE.md` → regla de
  negocio 12 y nota técnica 16. **Quedan pendientes** los **cuatro** ítems de difusión listados
  abajo (opt-out, dominio de Resend, envío por lotes y reintento de fallidos), más **WhatsApp**, que
  no es un pendiente activo sino un canal **fuera de alcance**. ⚠ El quinto —el **corte del día en
  UTC**— se **resolvió** el 2026-09-04 (PR #123); su ítem quedó marcado abajo.
- **✅ RESUELTO (migración 038 + tanda de descarte, 2026-08-08) — no había forma de descartar un
  BORRADOR de consulta.** Detectado al verificar la tanda L4 (2026-08-03) y **preexistente**: se podía
  crear y guardar un borrador, pero **no cancelarlo ni borrarlo**, así que un borrador equivocado o de
  prueba quedaba **sin salida** en la HC del paciente. Las tres decisiones que bloqueaban la ejecución
  se tomaron, y quedan asentadas acá porque son la **razón** de cómo está implementado:
  - **Borrado FÍSICO y SIN RASTRO** (no archivado, no log). Se verificó que `consultas` **no tiene
    trigger de auditoría** —el único es `consultas_updated_at`; `turnos_audit_log` es exclusivo de
    `turnos`—, así que "sin rastro" **se cumplía solo**: no hubo nada que quitar. Contraste
    deliberado con pacientes (regla 9), que se archivan.
  - **Quién puede: el médico** (cualquier borrador de su tenant) **o el asistente que lo creó.**
    Requirió una columna nueva: `consultas` era la **única de su familia sin columna de autor**
    (`turnos.agendado_por`, `pacientes.creado_por`, `historia_clinica.creado_por`), y `medico_id` no
    sirve como sustituto porque es el **tenant**, no quién escribió.
  - **Ley 25.326:** decisión del responsable de los datos, tomada — los datos clínicos del borrador
    **se eliminan**, sin log ni rastro de que existió.
  - **── Qué se implementó ──** Migración **038**: columna `consultas.creado_por` (nullable, FK a
    `profiles`) y `consultas_delete` reescrita (tenant + `estado = 'borrador'` + rol médico OR autor,
    normalizada a `TO authenticated`). El `estado = 'borrador'` en la política es **defensa en
    profundidad de la regla 1**: desde la 038 una consulta finalizada es **imborrable desde la base**,
    para todos los roles. Código: `DELETE /api/consultas/[id]` con **chequeo explícito de autoría**
    (403), **rechazo de paciente archivado** (409, regla 9) y **guarda de "0 filas"** (403, la lección
    de la 033); UI en `components/pacientes/consultas/descartar-dialog.tsx` + botón en
    `consulta-detail.tsx` y camino `onDeleted` en `historia-clinica-view.tsx`.
  - ⚠ **LIMITACIÓN CONOCIDA que sobrevive:** los borradores **anteriores a la 038** tienen
    `creado_por IS NULL` y **solo los descarta el médico**. No se hizo backfill a propósito (no se le
    puede inventar autor a una fila vieja). No necesita cláusula propia en la política: con NULL, la
    comparación `creado_por = auth.uid()` da **NULL** —o sea, no pasa— y el médico entra por la otra
    rama del `OR`. Es lógica ternaria de SQL, no un caso especial.
- **Recetas:** bloqueadas por certificación ANMAT. `src/app/api/recetas/route.ts` es
  stub y `src/lib/pdf/receta-template.tsx` es un placeholder vacío (esperado; dejar
  documentado que está en pausa).
  - ⚠ **BLOQUEANTE DE PUESTA EN PRODUCCIÓN — la sección está ENLAZADA en el sidebar y su
    página devuelve una PANTALLA VACÍA, sin ningún mensaje.** Verificado: `nav-items.ts`
    publica `/recetas` para el rol médico (con badge "Próx."), y tanto
    `src/app/(app)/recetas/page.tsx` como `recetas/nueva/page.tsx` son
    `export default function Page() { return null }`. El médico hace clic en un ítem visible
    del menú y le queda la pantalla en blanco: sin título, sin explicación, sin forma de saber
    que la sección está en pausa por certificación. **No se puede salir a producción así.**
    Salidas: (a) una pantalla de "sección no disponible" que explique el motivo, (b) sacar el
    ítem del sidebar hasta que se habilite, o (c) dejarlo deshabilitado en el menú. El badge
    "Próx." no alcanza: no evita el clic ni explica la pantalla vacía.
- **✅ RESUELTO (migraciones 027–028, 2026-07-23) — Persistencia de PDFs + "firma viva".**
  El PDF ahora se **congela al emitir** en el bucket privado `documentos` (`pdf_path`) y las
  descargas sirven ese objeto **inmutable**; ya no se regeneran con los datos actuales del
  médico. Además se **snapshotean los datos del emisor** en la fila (`emisor_snapshot`, JSONB):
  el preview HTML y la regeneración del PDF leen de ahí, no de `profiles` en vivo, así que
  **preview y PDF coinciden** y el documento queda reconstruible fiel aunque se pierda el
  objeto de Storage. El problema de la *"firma viva"* (documentos históricos reimpresos con la
  firma/matrícula nueva) queda **cerrado**. Sin backfill: los documentos de prueba previos se
  borraron, así que todos los actuales tienen snapshot. Código: `lib/pdf/documentos.ts`, POST/GET
  de pedidos y certificados, páginas de detalle, `pedido-pdf`/`certificado-pdf`. Reglas de
  negocio 5 y 11 en `CLAUDE.md`; buckets/columna en `schema.sql`.
- **✅ RESUELTO (POST de pedidos/certificados, 2026-07-23) — regla de negocio 9.** Los POST de
  emisión **no validaban `archivado_at`**: se podía emitir un documento a un paciente archivado
  por API directa (la UI ya lo bloqueaba, pero el servidor no). Ahora rechazan con **409**,
  copiando el patrón de `POST /api/consultas`. Era un incumplimiento preexistente de la regla 9.
- **Bucket `difusion`:** las tandas de Storage crearon `estudios` (migración 026) y `documentos`
  (migración 027). Falta **`difusion`** (imágenes de posts — `difusion_posts.imagen_path` es
  andamiaje muerto por ahora): **no existe ni se usa**. Cuando se cree, versionar el bucket y sus
  políticas RLS por tenant con el mismo patrón que `estudios`/`documentos` (ver Bloque B → Storage).
- **Difusión — opt-out / consentimiento (Ley 25.326). ⚠ BLOQUEANTE DE GO-LIVE.** El envío por
  email ya funciona, pero **no hay mecanismo de baja** ni registro del consentimiento del
  paciente para recibir comunicaciones. El pie de la plantilla tiene el marcador:
  `src/lib/email/difusion-template.ts` (`<!-- TODO opt-out (Ley 25.326) ... -->`). Requiere, como
  mínimo: un flag de consentimiento/baja por paciente, un enlace de baja con token en el email, y
  filtrarlo en `GET /api/difusion/destinatarios` y en el POST de envío. **No enviar a pacientes
  reales antes de resolverlo.**
- **Difusión — dominio verificado en Resend (bloquea el envío real).** Sin `RESEND_FROM` apuntando
  a un dominio verificado, el remitente cae al sandbox `onboarding@resend.dev`, que **solo entrega
  a la casilla dueña de la cuenta de Resend**. Hoy el flujo se prueba de punta a punta contra esa
  casilla, pero **no llega a los pacientes**. Verificar el dominio (registros DNS) y setear
  `RESEND_FROM` antes de usarlo en producción.
- **Difusión — envío por lotes con retomado (>100 destinatarios).** El tope diario del free tier
  de Resend es **100**; hoy, si el envío lo superaría, el endpoint **rechaza con 429 sin enviar
  nada** y el usuario tiene que **destildar destinatarios a mano** (el modal se lo avisa en el
  footer). Falta: partir el envío en lotes, persistir el progreso y **retomar al día siguiente**
  desde donde quedó (o subir el plan de Resend). Código: `src/app/api/difusion/enviar/route.ts`;
  el tope vive en una **fuente única**, `DIFUSION_LIMITE_DIARIO` de `src/constants/difusion.ts`
  (la comparten endpoint y modal), así que subir el plan es cambiar ese único número.
- **Difusión — no se puede reintentar un envío parcial.** Con **un solo** envío exitoso el post
  pasa a `estado='enviado'`, y a partir de ahí el POST responde **409** ("ya fue enviado"). Los
  destinatarios que fallaron quedan listados en el detalle, pero **no hay forma de reintentarles**
  desde la UI. Falta un reintento acotado a los `difusion_envios` con `enviado_ok=false`.
- **✅ RESUELTO (2026-09-04, PR #123 / commit `b1add88`, sin migración) — el corte del día del
  límite de difusión era UTC, no hora argentina.** El conteo diario usaba `new Date();
  setHours(0,0,0,0)`, o sea la medianoche del **runtime** (UTC en Vercel), así que **el cupo de 100
  se reseteaba a las 21:00 ART**. Hoy se ancla con `parseFechaHoraAR(`${hoyAR()}T00:00`)` — ver
  `CLAUDE.md` → **nota técnica 41**. Un solo archivo: `src/app/api/difusion/enviar/route.ts`
  (`startOfDay`).
  - **No era cosmético, y por eso vale dejar escrito qué producía** (el diagnóstico original lo
    subestimaba). El corrimiento partía el día en dos y la franja **21:00–00:00 ART** se
    contabilizaba en el día equivocado, con **dos efectos opuestos**:
    - **Rechazar envíos que SÍ tenían cupo.** Los envíos de esa franja gastaban el cupo del día
      siguiente **por adelantado**: 40 emails un martes a las 22:00 dejaban el miércoles arrancando
      en 40/100 sin que nadie hubiera enviado nada ese día. Un envío legítimo de 70 el miércoles a
      la mañana daba **429** — y como el rechazo es **todo-o-nada** (no envía hasta el tope y
      corta), no salía **ni un solo email**.
    - **Permitir hasta 200 en un mismo día argentino.** Simétricamente, después de las 21:00 el
      contador ya se había reseteado, así que esa franja podía enviar otros 100 **además** de los
      100 del día que estaba terminando — contra un límite que existe porque el free tier de Resend
      lo impone.
  - ⚠ **`difusion_envios.enviado_at` es `timestamptz`** (verificado), así que la comparación
    siempre fue instante contra instante: lo único que estaba mal era **dónde se ponía el corte**.
  - ⚠ **No se tocó el límite de 100 en sí** ni el `enviado_at: new Date().toISOString()` del insert
    del historial — ése es un timestamp de **auditoría** que escribe *"ahora"* en un `timestamptz`,
    sin hora de pared involucrada, y es **correcto**.
  - **Sigue vigente:** los envíos **fallidos también consumen** la cuota (se cuentan las filas de
    `difusion_envios` del día, sin filtrar por `enviado_ok`). Eso **no** cambió.
- **Difusión — canal WhatsApp: fuera de alcance, sigue sin implementar.** `difusion_posts.canal`
  acepta `email | whatsapp | ambos` y la UI muestra el canal elegido, pero **solo se envía por
  email**: la tanda de envío cubrió únicamente ese canal. `src/lib/whatsapp/wa-link.ts` está
  prácticamente vacío y las env vars `WHATSAPP_*` siguen sin usarse. Un post con canal
  `whatsapp`/`ambos` que se envíe por el modal sale **solo como email**.
- **`recetas` necesitará su `emisor_snapshot`:** la columna se agregó (mig. 028) solo a
  `pedidos` y `certificados`. Cuando se habilite la emisión de recetas (bloqueada por ANMAT),
  sumar la misma columna a `recetas` y escribir el snapshot al emitir, igual que en los otros dos.
- **Badge de "Mensajes" del sidebar: no se actualiza en vivo. PREEXISTENTE y POR DISEÑO — no es un
  bug de regresión. Severidad BAJA.** Detectado al verificar la 1B-parte-1 (2026-07-31), pero es un
  límite del diseño original, no algo que se haya roto. El número sale de `MensajesContext`
  (`src/contexts/permisos-context.tsx:70-82`), que es un **pasamanos**: recibe `mensajesNoLeidos` ya
  calculado por `contarMensajesNoLeidos()` en el **Server Component** `(app)/layout.tsx` y lo expone
  con `useMensajes()` (`sidebar.tsx:27`). **No tiene suscripción Realtime propia** —en toda la app
  hay exactamente dos canales (`notificaciones-bell.tsx` y `layout-shell.tsx`, este último para
  permisos del asistente) y **ninguno lo alimenta**—, así que el valor solo cambia cuando ese layout
  se vuelve a ejecutar: **carga completa (F5) o `router.refresh()`**. Resolverlo requiere una
  decisión de producto: darle al contexto una fuente en vivo propia, o compartir estado con la
  campanita para que ambos badges deriven del mismo lugar. **Ítem de producto, no bug.** Nota: el
  badge de la campanita para mensajes **sí** tiene canal — que hoy no entregue es otro problema, el
  del ítem de Realtime en "Bugs menores detectados".
- **Tanda 1B — parte 2: ejecutada A MEDIAS (2026-08-02). El fix del badge SALIÓ; el Realtime quedó
  DIFERIDO.** El plan original era *"agregar `notificaciones` a la publicación `supabase_realtime` y
  suscribirla en la campanita, replicando el patrón de `mensajes_internos`, que ya funciona"*. Esa
  premisa cayó (el Realtime de mensajes no entrega), así que la tanda se reordenó y terminó
  entregando solo la mitad que no dependía del Realtime:
  - **✅ Hecho — el badge de la campanita ahora BAJA al leer** (ver el ítem resuelto en "Bugs menores
    detectados") y `marcarMensajeLeido` revalida las rutas que corresponden.
  - **⏸ Diferido — el canal en vivo.** El diagnóstico agotó todo lo que depende de nuestro código y
    de la base; la causa quedó acotada a **infraestructura del servicio Realtime** (ver el ítem
    "Realtime de `mensajes_internos` — DIFERIDO" más abajo).
  - **⛔ Bloqueado detrás de lo anterior — sumar `notificaciones` a la publicación.** Sigue
    pendiente y **sí requiere migración** (mismo patrón idempotente de
    `023_realtime_mensajes_internos.sql`), más la suscripción en `notificaciones-bell.tsx` junto a
    las dos que ya están. **No hacerlo hasta que el canal de mensajes entregue:** hoy solo
    agregaría una segunda suscripción muda.

  ⚠ **Se verifica con DOS sesiones abiertas (médico + asistente), no con que compile.** El Realtime
  no se prueba con `tsc`/`build`: hay que ver el badge subir sin recargar.

### Agenda y RLS — bug raíz resuelto y seguimientos

> La familia de bugs de esta sección era **la política RLS que falta o no coincide con lo que el
> endpoint permite**, y el fallo llegaba al usuario como un **falso éxito** (toast verde, nada
> guardado). **Cerrada el 2026-08-06** con la migración `033` + las guardas de "0 filas" en los
> endpoints. Lo que queda abajo del ítem resuelto son **seguimientos** que la tanda dejó anotados.

- **✅ RESUELTO (migración 033 + guardas de "0 filas", 2026-08-06) — editar un bloqueo de agenda NO
  persistía NINGÚN cambio, y el modal decía que sí. Severidad ALTA. Era PREEXISTENTE desde el origen
  del turnero.** Diagnosticado el 2026-08-04, aplicado y **verificado en producción con dos sesiones**
  (médico + asistente con `gestionar_turnos`).
  - **Síntoma:** se abre un bloqueo existente, se le cambia (o agrega) el **motivo**, se guarda → el
    modal muestra el toast **"Bloqueo actualizado"** y se cierra. Al reabrirlo, el motivo es el
    viejo. **No es solo el motivo: no persiste ningún campo** — las fechas tampoco. El camino de
    **creación (POST) funciona bien**; el que falla es exclusivamente el de **edición (PATCH)**.
  - **Causa raíz — faltaba la política de UPDATE en la base.** `bloqueos_agenda` tenía
    `bloqueos_select`, `bloqueos_insert` y `bloqueos_delete`, pero **nunca tuvo
    `bloqueos_update`** (verificado en `005_turnos.sql:106-117`; las migraciones `013` y `015` solo
    redefinen la de INSERT, ninguna crea una de UPDATE). Con RLS activa
    (`schema.sql:822`) y sin política, **el `USING` filtra filas en vez de abortar**: el `UPDATE`
    afecta **0 filas**, devuelve `error: null` y `data: []`, y no levanta ningún código de error.
  - **⚠ El contraste que lo confirma:** `turnos` **sí** tiene `turnos_update`. Las dos tablas
    nacieron en la misma migración con el mismo patrón y a `bloqueos_agenda` se le omitió
    exactamente esa línea. Por eso **editar un turno persiste y editar un bloqueo no**.
  - **El código de la app está CORRECTO — no hay nada que arreglar ahí.** Se verificaron los tres
    puntos sospechables y los tres están bien: el modal manda el motivo (`block-slot-modal.tsx`
    arma `payload = { ...data, fechas }` **una sola vez, antes** de elegir método/URL: es el
    **mismo objeto** en POST y en PATCH), el schema lo deja pasar
    (`bloqueoAgendaUpdateSchema = bloqueoAgendaBaseObject.partial()`, y `motivo` está en el objeto
    base — `turno.schema.ts:144`) y el endpoint lo escribe (`.update(updates)` con el objeto
    completo, sin `pick` de campos). **Lo único que falta es la política.**
  - **Dos capas de enmascaramiento** — son las que convirtieron un fallo de permisos en un falso
    positivo silencioso, y explican por qué pasó desapercibido desde el día uno:
    1. **El endpoint no chequeaba "0 filas"**: `updated` quedaba `[]`, `updated[0]` era `undefined`,
       y respondía `{ data: undefined }` con status **200**. ✅ **Cerrado por la guarda** (parte 2
       del fix).
    2. **El modal solo mira `response.ok`**, nunca el cuerpo: un 200 que no actualizó nada es
       indistinguible de uno que sí. **Se dejó así a propósito** — con la guarda, un fallo ya no
       llega como 200, así que mirar `response.ok` volvió a ser suficiente.
  - **PREEXISTENTE — ninguna tanda de tipos lo introdujo.** Verificado por historial, no por
    deducción: `git log -S` sobre el payload del modal y sobre el `.update(updates)` del endpoint
    devuelve **un único commit cada uno** (`03eb969`, "turnero funcionando, falta pulir"), o sea que
    esas líneas se escribieron una vez y **nunca se modificaron**. **L2** y **T3** tocaron el modal
    solo en `catch`/anotaciones de tipo y **T4** ni siquiera lo tocó. Argumento estructural
    independiente: **una política RLS no se crea ni se quita desde TypeScript**, que además se borra
    al compilar.
  - **── QUÉ RESOLVIÓ CADA PARTE ──**
  - **(1) SQL — migración `033_bloqueos_update_y_deletes_agenda_rls.sql`** (aplicada a mano en el SQL
    Editor, con su copia suelta `MIGRACION-09-bloqueos-update-y-deletes-agenda.sql`). Tres políticas,
    todas con el mismo `USING` y **sin `WITH CHECK`** (en Postgres el `USING` oficia de check para la
    fila nueva, así que nadie puede mover una fila a otro tenant):
    ```sql
    USING (medico_id = get_medico_id() AND public.check_permiso(auth.uid(), 'gestionar_turnos'))
    ```
    - **`bloqueos_update` — CREADA.** Es la que nunca había existido: **cierra el bug raíz**. Espeja
      `turnos_update`, o sea que **el asistente con `gestionar_turnos` puede editar bloqueos**.
    - **`bloqueos_delete` — REEMPLAZADA.** Antes era solo-médico (y escrita con un **subquery inline
      a `profiles`** en vez de `get_user_role()`, un drift menor que se normalizó de paso). **Cierra
      H1.**
    - **`turnos_delete` — REEMPLAZADA.** Mismo cambio y misma razón: **bug gemelo** en la tabla
      hermana, encontrado al preparar el fix. El endpoint ya dejaba pasar al asistente y la política
      era solo-médico, así que el borrado le fallaba en silencio.
    > **Decisión de producto (Opción A de las tres evaluadas): la agenda es una unidad de permiso.**
    > Quien puede crear y editar turnos y bloqueos, también puede borrarlos. Se eligió alinear **la
    > base con los endpoints** (que ya autorizaban al asistente) en vez de restringir los endpoints.
    > ⚠ Es el **único dominio** donde el borrado no queda reservado al médico — contrastar con
    > pacientes (regla 9), estudios (regla 10) y documentos (regla 5). Registrado también en
    > `CLAUDE.md` → Auth y roles.
  - **(2) Código — guardas de "0 filas"** (lo que convierte un fallo de RLS en algo **diagnosticable**
    en vez de mudo). Sin esto, cualquier problema futuro de RLS sobre estas tablas se repetiría igual
    de silencioso:
    - `src/app/api/turnero/bloqueos/[id]/route.ts` → guarda en **PATCH y DELETE**, ambas con **403**
      ("la base de datos rechazó…"). Al DELETE se le agregó **`.select('id')`**, sin el cual no había
      forma de contar filas.
    - `src/app/api/turnero/[id]/route.ts` → guarda en el **DELETE** de turnos, con **404**
      `'Turno no encontrado o sin permisos'`. ⚠ **La asimetría 404 vs 403 es intencional:** este
      handler **no hace fetch previo** del turno (la pertenencia va solo por el
      `.eq('medico_id', …)`), así que las 0 filas colapsan **tres causas indistinguibles** —no
      existe / otro tenant / RLS lo filtró— y el código honesto es un 404 genérico, el mismo que ya
      usaba el **PATCH de ese archivo** en su propia guarda. **El PATCH no se tocó.**
    - **`H3` cerrado de paso:** se eliminó la rama muerta de `updateError.code === '42501'` en los
      tres handlers. Un `UPDATE`/`DELETE` filtrado por RLS **nunca levanta 42501** —solo un
      `WITH CHECK` violado aborta—, así que esa rama era inalcanzable por la vía que decía cubrir y
      **daba la falsa sensación de que el caso RLS estaba contemplado**: probablemente parte de por
      qué el bug sobrevivió tanto.
    - **El modal no se tocó.** `block-slot-modal.tsx` estaba correcto de punta a punta; ya propaga
      `err.error` cuando la respuesta no es `ok`, así que los mensajes nuevos se muestran solos y el
      drag/resize vuelve a disparar `revert()`.
  - **(3) `H2` se arregló solo con la migración** (arrastrar/redimensionar usa el mismo PATCH), pero
    **entró en la verificación**, que es donde se comprobó.
  - **Verificación hecha (2026-08-06) — navegador, DOS SESIONES.** `tsc`/`build`/`lint` no cubrían
    nada de esto. Se confirmó: médico edita motivo y fechas y persisten; arrastrar y redimensionar
    sobreviven al F5; **el asistente con `gestionar_turnos` edita y borra de verdad**; crear y borrar
    siguen funcionando. Orden aplicado: **primero el código, después el SQL** — así la guarda mostró
    el 403 honesto sobre la base sin política, que fue la prueba directa de que el diagnóstico era
    correcto y de que la guarda funciona.
  - **✅ H5 RESUELTO (Grupo 4, 2026-08-16) — el helper de tenant se extrajo a `lib/`.** Lo que este
    ítem anotaba —`getTenantMedicoId` duplicado inline en los dos handlers de
    `bloqueos/[id]/route.ts`, ~18 líneas cada uno— ya no existe: los dos llaman a
    **`resolverAcceso(supabase, user.id, 'gestionar_turnos')`**, una línea cada uno. El trabajo
    completo (censo real, las tres tandas y el porqué del corte) está documentado en el ítem
    ✅ **RESUELTO (Grupo 4, 3 tandas)** de "Lint preexistente" → *los 4 `any` de Route Handlers*;
    no se repite acá.

- **✅ RESUELTO (migración 040, 2026-08-11) — `turnos_audit_log` no registraba los DELETE.** El
  trigger cubría solo INSERT y UPDATE, así que **el borrado no dejaba rastro**. Importaba desde la
  033: el asistente con `gestionar_turnos` borra turnos de verdad y **no quedaba registro de quién**.
  Se aplicó exactamente la **"salida natural"** que este ítem había identificado —desnormalizar el
  tenant y soltar la FK—, más la rama nueva en la función y el trigger.
  - **Qué hizo la 040, en orden** (todo en una transacción; el orden importa): columna `medico_id`
    nullable → **backfill** por JOIN contra `turnos` **mientras la FK seguía viva** → `SET NOT NULL`
    → índice `idx_turnos_audit_medico` → `turno_id` a nullable y su FK de **`ON DELETE CASCADE` a
    `ON DELETE SET NULL`** → `log_turno_cambio()` con **rama DELETE** → trigger recreado como
    **`AFTER INSERT OR UPDATE OR DELETE`** → `audit_select` reescrita.
  - **Los DOS obstáculos que el ítem listaba quedaron resueltos:** el `CASCADE` (que borraba el
    historial completo del turno) pasó a `SET NULL`, y `audit_select` dejó de resolver el tenant por
    **JOIN al turno** —lo que hacía invisibles justo las filas huérfanas— para leer `medico_id` de la
    propia fila. De paso se normalizó a `TO authenticated` (antes no declaraba `TO`, o sea `{public}`).
  - ⚠ **La fila `'eliminado'` nace con `turno_id NULL`, NO con `OLD.id`** — y no es una
    simplificación: `ON DELETE SET NULL` gobierna las filas hijas que **ya existen**, no habilita
    insertar una hija nueva apuntando a un padre que se fue. En un AFTER DELETE ese INSERT violaría
    la FK y **abortaría el borrado entero**. El id del turno queda dentro de `detalle`
    (`to_jsonb(OLD)`), así que no se pierde información.
  - ✅ **LA DISCREPANCIA `BEFORE`/`AFTER` QUEDÓ CERRADA, y conviene dejar escrito cómo.** Este ítem
    afirmaba —verificado contra la base viva en 2026-08-08— que el trigger era **BEFORE**, mientras
    que `schema.sql` y la migración fuente `005_turnos.sql:176` decían **AFTER**. La 040 hace
    **DROP + CREATE** del trigger, así que **fija la dirección de forma explícita**: es **AFTER**, y
    la ambigüedad se termina ahí. `005_turnos.sql` no se tocó (historia ya aplicada) y `schema.sql`
    quedó alineado en el pase de docs del Grupo 2.
  - ⚠ **La atribución del actor tiene una red de seguridad, y hay que saber leerla:** `usuario_id` es
    NOT NULL, así que la rama DELETE usa `COALESCE(auth.uid(), OLD.agendado_por)`. Si el borrado lo
    hiciera el admin client (service_role, sin sesión), `auth.uid()` es NULL y la fila **atribuiría el
    borrado a quien AGENDÓ el turno**, no a quien lo borró. Ver el ítem de la baja del endpoint
    `historia` más abajo: ese camino ya no existe.
- **✅ RESUELTO (migración 036, 2026-08-07) — `bloqueos_agenda` no tenía `updated_at` ni trigger.**
  La tabla solo definía `created_at` (`005_turnos.sql`), mientras que `turnos` tenía ambos
  (`turnos_updated_at`). Desde la 033 los bloqueos **son editables de verdad**, así que dejó de ser
  cosmético: no quedaba registro de **cuándo** se editó uno. La 036 agregó la columna y colgó el
  trigger `bloqueos_updated_at`, espejo exacto de `turnos_updated_at`; `BloqueoAgenda`
  (`types/turno.ts`) ya declara el campo, y `BloqueoAgendaInsert` **no** lo lleva (lo pone el DEFAULT).
  - **Detalle que vale conservar:** la migración **sembró las filas existentes con su `created_at`**
    en vez de dejar el DEFAULT. Sin ese paso, todos los bloqueos históricos habrían quedado con
    `updated_at = now()`, afirmando una edición que **nunca ocurrió**.
  - ⚠ **Lo que esto NO cerró:** registra el **cuándo**, no el **quién** ni el **qué**. **Sigue sin
    haber un equivalente de `turnos_audit_log` para bloqueos** (la única tabla de auditoría del
    proyecto es esa, y su FK apunta a `turnos(id)`). Una auditoría completa de bloqueos es trabajo
    aparte, no previsto todavía.
- **✅ RESUELTO (migración 037, 2026-08-07) — `bloqueos_select` no exigía `ver_turnos`.** Era
  **tenant-only** (`medico_id = get_medico_id()`) desde la 005, a diferencia de `turnos_select`, que sí
  chequeaba permiso: un asistente **sin** `ver_turnos` no veía la agenda en la app pero **podía leer
  los bloqueos por PostgREST directo** — mismo tipo de hueco que la `026` cerró en `estudios`.
  Severidad baja (el contenido es `motivo`, texto del consultorio, no dato clínico), pero era una
  lectura que nadie autorizó. Dos precisiones sobre **cómo** se cerró, que no son detalle menor:
  - **El criterio NO espeja a `turnos_select`:** la política nueva pide **`ver_turnos` OR
    `gestionar_turnos`**, siguiendo el criterio que la 033 dejó asentado (*"la agenda es una unidad de
    permiso"*). ⚠ El motivo es concreto: los 12 permisos son booleanos **independientes** y nada obliga
    a que `gestionar_turnos` implique `ver_turnos`, así que un asistente con `gestionar_turnos` y **sin**
    `ver_turnos` es configurable hoy. Con un `USING` que pidiera solo `ver_turnos` se le habrían **roto
    los endpoints de edición y borrado**, que hacen fetch previo y `.select()` de verificación sobre
    esta misma tabla.
  - ⚠ **La advertencia sobre la guarda de "0 filas" SE ACTIVÓ:** ya no es hipotética. El `OR
    gestionar_turnos` está elegido justamente para que la guarda del PATCH siga siendo correcta (quien
    pasa el chequeo del endpoint pasa también el SELECT → **no hay 403 falsos**), pero **el comentario
    del código quedó desactualizado** — ver el ítem del comentario del PATCH de bloqueos, más abajo.
- **✅ RESUELTO (migración 037, 2026-08-07) — las políticas de `bloqueos_agenda` aplicaban a
  `{public}`, no a `{authenticated}`.** Ninguna declaraba `TO`, y en Postgres eso equivale a
  `TO PUBLIC`: la política se evaluaba para todos los roles, `anon` incluido. La `029` normalizó otras
  tablas y a esta no la tocó; la `033` tampoco (se limitó al criterio de permisos). Sin impacto
  explotable —el rol `anon` no pasa el `get_medico_id()`—, pero era **defensa en profundidad**. La 037
  dejó las **4** en `TO authenticated`; las tres de escritura se **re-emitieron con su expresión
  textual** (copiada de la 015 y la 033), solo para cambiarles el rol: no se reinventó ninguna.
- **✅ RESUELTO (2026-08-07, commit `6cd48c2`) — el chequeo de solapamiento no filtraba por `estado`.**
  Un turno **cancelado** en la franja bloqueaba la creación o edición de un bloqueo con un **409**.
  Dos correcciones respecto de cómo estaba descrito acá:
  - **El fix es más amplio: son 4 sitios, no 2.** Además de `POST /api/turnero/bloqueos`
    (`bloqueos/route.ts:64`) y su `PATCH` (`bloqueos/[id]/route.ts:95`), se alinearon los dos del
    turnero: `turnero/route.ts:133` y `turnero/[id]/route.ts:77`.
  - **Excluye `cancelado` Y `pendiente_confirmar`**, no solo cancelados:
    `.not('estado', 'in', '(pendiente_confirmar,cancelado)')`. Un turno sin confirmar tampoco "ocupa"
    la franja.
  - ⚠ **Dejó una asimetría nueva:** los **2 sitios de `consultas`** quedaron con `(cancelado)` a
    secas. Ver el ítem *"el solapamiento de consultas quedó desalineado"*, más abajo.

- **✅ RESUELTO (migración 039, 2026-08-11) — `turnos_select` no exigía `gestionar_turnos`: era el
  mismo hueco que la 037 había cerrado en bloqueos.** Las dos tablas de la agenda tenían **criterios
  distintos** de lectura; ahora comparten el **mismo `USING`**, textualmente.
  - **Se eligió la salida (a)** de las dos que este ítem planteaba: replicar el `OR` de la 037 en
    `turnos_select`, consistente con *"la agenda es una unidad de permiso"* (033). ⚠ **La (b)** —que
    la UI de `/perfil` no permita la combinación— **sigue disponible y no queda excluida**: arregla la
    causa en la UI, pero por sí sola dejaría la base sin defensa ante PostgREST directo o un script.
  - **El síntoma que cerró:** un asistente con `gestionar_turnos` y **sin** `ver_turnos` **escribía
    turnos que no podía leer** → 404 falsos y, más grave, **falsos negativos de solapamiento** (la
    query de solape pasa por esta política, devolvía vacío y **dejaba crear un turno encima de otro**).
  - ⚠ **Es defensa en profundidad, no el único arreglo:** la Tanda A ya había unificado el criterio en
    `src/lib/agenda/solapamiento.ts`, pero **eso no cerraba este bug** —solo lo concentraba en un
    lugar en vez de seis—, porque el helper consulta con el **cliente de sesión** y pasa por RLS.
  - **Se hizo con `ALTER POLICY`** (modifica el `USING` **en el lugar**, sin el instante intermedio en
    que la política no existe). Es **ampliación** de acceso (`A` → `A OR B`), así que era imposible que
    los datos existentes la violaran y **nadie que ya leyera turnos dejó de leerlos**.
  - ⚠ **Dejó abierto el ROL** — ver el ítem nuevo de normalización a `TO authenticated`, más abajo.
- **✅ RESUELTOS JUNTOS (Tanda A del Grupo 2, 2026-08-10, sin migración) — las DOS asimetrías
  inversas del chequeo de solapamiento.** Eran dos fichas separadas —(1) el PATCH de turnos no
  filtraba `categoria`; (2) los 2 sitios de `consultas` habían quedado con `(cancelado)` a secas
  mientras el turnero excluía también `pendiente_confirmar`— y se cerraron con **la salida que ambas
  proponían**: *"un criterio único de 'franja ocupada' escrito en un solo lugar"*, en vez de seguir
  parchando 6 sitios.
  - **El helper:** `src/lib/agenda/solapamiento.ts` → `buscarSolapamientos(...)`. Consolidó **12
    queries en 6 endpoints** en una sola implementación, que mira `turnos` y `bloqueos_agenda` en
    paralelo. Ver `CLAUDE.md` → **nota técnica 23**.
  - **Cómo se resolvió cada asimetría, y qué criterio ganó:**
    - **`categoria`: "nada se pisa con nada".** El chequeo turno-vs-turno **ya no filtra por
      categoría** — la agenda modela la **disponibilidad física del médico**, así que un `curso`, un
      `personal` o un `administrativo` ocupan igual que un `turno_medico`. O sea que, de las dos
      opciones que la ficha planteaba, **el que estaba mal era el POST**, no el PATCH.
    - **`estado`: `pendiente_confirmar` SÍ ocupa.** Acá el criterio **cambió respecto de los dos
      lados**: no ganó ni el del turnero ni el de consultas. Ocupan `pendiente`, `confirmado`,
      `presente` y `pendiente_confirmar`; **no** ocupan `cancelado`, `ausente` y `reprogramado`.
      ⚠ Esto **supersede** al commit `6cd48c2`, que había excluido `pendiente_confirmar` en 4 sitios.
  - ⚠ **De inclusión, no de exclusión.** Se pasó de `.not('estado','in',(…))` a `.in(...)`, derivado
    de un `Record<TurnoEstado, boolean>` **exhaustivo**. Invierte el default: antes **todo estado
    nuevo ocupaba** sin que nadie lo decidiera; ahora un valor nuevo en el ENUM **rompe la
    compilación** hasta que alguien elija. Es la parte del fix que evita que la asimetría vuelva.
  - **Dos arreglos que la tanda encontró de paso** (no estaban en ninguna ficha): se **propaga el
    error** de cada query —**8 de las 12** lo descartaban, así que un fallo de red daba `data`
    `undefined` y el endpoint concluía **"franja libre"**, un *fail-open* silencioso—, y se cerró el
    agujero de **"una sola fecha"** en el PATCH de turnos con un fetch previo.
- **✅ RESUELTO (commit `ba5188d`, 2026-08-10) — el comentario desactualizado del PATCH de bloqueos.**
  Era deuda de comentario, no de código: decía que `bloqueos_select` *"hoy es tenant-only, así que si
  algún día se endurece esa política habría que revisar esta guarda"*, cuando la **037 ya la había
  endurecido**.
  - **Hoy el comentario dice lo correcto** (`src/app/api/turnero/bloqueos/[id]/route.ts:112-115`):
    que el `.select()` pasa por `bloqueos_select`, que desde la 037 exige `ver_turnos` OR
    `gestionar_turnos`, y que **ese `OR` está elegido justamente para que la guarda de "0 filas" siga
    siendo correcta** — quien pasa el chequeo del endpoint (`gestionar_turnos`) pasa también el
    SELECT, así que no hay 403 falsos.
  - ⚠ **Este ítem quedó marcado como pendiente más tiempo del que correspondía** (se arregló en la
    `ba5188d` y siguió figurando abierto hasta el pase de docs del Grupo 4).

- **✅ RESUELTO (migración 042, 2026-08-18) — políticas RLS sin cláusula `TO`, o sea evaluadas para
  `{public}`.** Lo destapó la 039 mirando `turnos`, y al barrer el proyecto **el alcance real
  resultó mucho mayor**.
  - ⚠ **NO eran 4 políticas: eran 49, repartidas en 18 tablas.** Este ítem se abrió como *"las 4 de
    `turnos`"* porque ese fue el hallazgo puntual, pero la auditoría previa a la migración encontró
    que la 029 y la 037 habían normalizado **solo lo que tocaban**, y que todo lo demás seguía como
    había nacido. Queda anotado porque el número equivocado estuvo meses en este archivo.
  - **El estado que había:** una política sin cláusula `TO` equivale en Postgres a **`TO PUBLIC`** —
    se evalúa para todos los roles, `anon` incluido. **No era explotable**: las 49 colgaban de
    `get_medico_id()` o de `auth.uid()`, que para `anon` no resuelven. Era **defensa en profundidad y
    consistencia de esquema**, no un parche de urgencia.
  - **Cómo se hizo:** con **`ALTER POLICY … TO authenticated`**, que cambia **solo el rol** y deja las
    expresiones intactas. ⚠ Este ítem proponía **DROP + CREATE** re-emitiendo cada expresión a mano, y
    **eso habría sido un error**: habría reintroducido el drift de `difusion_posts` (la 008 las define
    como solo-médico y la base las tiene tenant-only, que es la decisión vigente — nota técnica 14) y
    habría puesto en riesgo el `WITH CHECK` asimétrico de las 12 políticas de UPDATE, de las que
    **diez no lo declaran** y **dos sí**. Con `ALTER POLICY` no hay texto que copiar mal.
  - **Resultado verificado en la base:** las **65** políticas del esquema `public` quedaron en
    `{authenticated}`, **cero** en `{public}`. Las 16 que ya lo tenían no se tocaron.
  - Con esto se cierra el último seguimiento que habían dejado abiertos la 037 y la 039: las dos
    tablas de la agenda son hoy idénticas en criterio de lectura **y en rol**.

- **📌 NOTA DE DECISIÓN (2026-08-11), no es un pendiente que espere input — `historia_clinica` queda
  DORMIDA.** Se registra acá para que no se reabra como pregunta abierta en una futura tanda.
  - **Qué se decidió:** la funcionalidad de **antecedentes** del modelo viejo de HC **se
    discontinúa**. La historia clínica viva es el conjunto de `consultas`.
  - **La baja es REVERSIBLE y de código, no de datos:** se borraron el endpoint, su schema Zod y sus
    tipos, y se quitó el insert de fila vacía del alta de pacientes. **La tabla NO se dropeó** y
    conserva sus filas, con sus 4 políticas RLS, su trigger y su índice intactos.
  - **Por qué no se dropeó:** conservación de la HC (**Ley 26.529**). ⚠ **Los datos de esa tabla son
    de prueba** —no hay antecedentes reales cargados—, así que la decisión no destruye información
    clínica; el criterio conservador se mantiene igual por si el modelo cambia.
  - **Si el criterio de producto cambia:** el formulario, el endpoint, el schema y los tipos están en
    el **historial de git**. Los **6 campos** que la tabla modela (patológicos, quirúrgicos, hábitos
    tóxicos, actividad física/laboral, perímetro de cintura) **no tienen equivalente en `consultas`**,
    así que recuperarlos es traer de vuelta la funcionalidad, no mapear columnas.

### Modelo de datos — reglas de unicidad (✅ CERRADA, 2026-08-19/20)

> Tanda de **migración** cerrada: de las tres reglas decididas el 2026-08-05, **dos se aplicaron**
> (migraciones **043** y **044**, con su auditoría previa de duplicados) y **una se DESCARTÓ** por
> incorrecta. El porqué de los alcances —y de por qué el UNIQUE de matrícula no se hace— vive en
> `CLAUDE.md` → **nota técnica 27**, que es la referencia única; acá solo queda el registro de qué
> se hizo.

- **✅ RESUELTO (migración 043, 2026-08-19) — el DNI de paciente ahora es único POR MÉDICO.**
  Se dropeó `pacientes_dni_key UNIQUE (dni)` y se creó **`pacientes_creado_por_dni_key
  UNIQUE (creado_por, dni)`**, las dos en la misma transacción (entre el DROP y el CREATE la tabla
  queda sin protección de unicidad, y la transacción cierra esa ventana).
  - **La auditoría previa dio limpio:** 0 duplicados de `(creado_por, dni)` sobre 11 pacientes en 7
    tenants, 0 filas sin DNI. La constraint entró sin fallar.
  - ⚠ **`idx_pacientes_dni` se CONSERVÓ.** Hasta la 043 era redundante con el índice de la constraint
    vieja; desde la 043 es el **único** índice sobre `dni` solo, porque el de la constraint nueva es
    `(creado_por, dni)` y `dni` no es su prefijo izquierdo.
  - **La auditoría de la app no encontró nada que ajustar:** no existe una sola query con
    `.eq('dni', …)` en el repo, ningún `.single()` cuelga de una búsqueda por DNI, y las dos
    validaciones de duplicado (`POST /api/pacientes` y `PATCH /api/pacientes/[id]`) no consultan la
    base: reaccionan al **23505**, así que el cambio de constraint las volvió **más correctas** — el
    mensaje *"Ya existe un paciente registrado con este DNI"* antes le mentía al segundo médico.
  - **Los dos casos borde que este ítem dejaba abiertos siguen igual y no requieren decisión:** la
    columna sigue `NOT NULL` (no hay pacientes sin DNI), y un paciente **archivado sigue ocupando su
    DNI** dentro del tenant — `archivado_at` no participa de la constraint, que es lo que evita
    duplicar un DNI archivando y recreando.

- **❌ DESCARTADO (2026-08-20) — (a) UNIQUE de matrícula profesional. No se hace, y no es deuda.**
  La regla decidida el 2026-08-05 (*"dos profesionales no pueden compartir matrícula"*) **es
  incorrecta como constraint**, no cara: en Argentina **los números de matrícula se repiten entre
  jurisdicciones**, así que un UNIQUE sobre el número rechazaría altas perfectamente válidas.
  Cualquier unicidad de matrícula tendría que ser **compuesta** (tipo + número + jurisdicción), y la
  jurisdicción hoy **ni se guarda**. El razonamiento completo —y por qué esto **no** es un one-liner
  pendiente— vive en **`CLAUDE.md` → nota técnica 27**; no se duplica acá.
  > La complejidad técnica que este ítem ya anotaba (las matrículas viven en un **JSONB**
  > `[{tipo, numero}]`, hasta 5 por profesional, y un `ADD CONSTRAINT UNIQUE` no aplica) **sigue
  > siendo cierta** — pero es la razón secundaria. La principal es que la regla en sí estaba mal.
  > La columna **`matricula` (TEXT) deprecada** (nota técnica 3) queda como estaba: no se le pone
  > UNIQUE y su baja sigue sin agendarse.

- **✅ RESUELTO (migración 044 + captura en la UI, 2026-08-20) — (b) UNIQUE de DNI de profesional.**
  Este ítem advertía que **no era "agregar una UNIQUE"** sino cuatro pasos, porque la columna no
  existía. Se hicieron los cuatro:
  1. **Columna:** `profiles.dni TEXT` **NULLABLE** (los 23 perfiles existentes —10 médicos, 13
     asistentes— no tenían el dato; `NOT NULL` habría hecho fallar el ALTER).
  2. **Constraint:** `profiles_dni_key UNIQUE (dni)`, de alcance **GLOBAL** — deliberadamente lo
     opuesto a la 043. El porqué, en **`CLAUDE.md` → nota técnica 27**.
  3. **Captura en la UI:** input en el tab *Datos* de `/perfil`, **visible para los dos roles** y
     **fuera** del bloque gateado por `isMedico` donde viven matrículas y título. **No** se pide en
     el registro, para no meter fricción en el alta. Vacío se guarda **`NULL`**, nunca `''`.
  4. **Validación** en `actualizarPerfil` (7-8 dígitos, solo números, mensaje distinto por tipo de
     falla) **+ intercepto del 23505** con mensaje propio.
  - ⚠ **Sobre la advertencia de que "con NULL la UNIQUE no protege nada hasta que se cargue":** es
    cierta y **es el comportamiento buscado**. El DNI del profesional es **opcional a nivel
    producto** (la ley no lo exige; ver nota técnica 27), así que la constraint no está para forzar
    la carga sino para impedir que **dos cuentas** declaren el mismo documento.

- **✅ REGLA TRANSVERSAL YA RESUELTA POR DISEÑO — un paciente y un profesional PUEDEN compartir DNI.**
  Un asistente (o el propio médico) puede ser **también paciente** del consultorio, y eso debe seguir
  siendo posible. **Se cumple solo**, porque `pacientes` y `profiles` son **tablas separadas con
  constraints separadas**: nada las cruza.
  ⚠ **Anotado explícitamente para que nadie lo "arregle":** **no agregar un UNIQUE cruzado entre las
  dos tablas** ni un chequeo de "este DNI ya existe como profesional" al dar de alta un paciente.
  Sería romper un caso de uso válido creyendo que se previene un duplicado.

- **✅ DECISIÓN DE NEGOCIO CERRADA — un médico NO puede ser también asistente de otro médico.**
  El modelo actual asigna **un rol único por perfil** (`profiles.role ∈ {medico, asistente}` con
  `medico_id` para el vínculo) y **se decidió mantenerlo así**. **No rediseñar a roles múltiples**
  (ni tabla de roles N:M, ni array de roles, ni perfiles duplicados por persona). Queda registrado
  como decisión tomada para que no se reabra en un futuro rediseño: el costo de roles múltiples
  —RLS, `get_medico_id()`, `check_permiso()`, navegación y todos los guards— no se justifica por un
  caso que el consultorio no tiene.

- **✅ Requisitos comunes de la tanda — cumplidos.** Auditoría de duplicados **de solo lectura y
  previa** en las dos migraciones (la 043 dio 0 duplicados de `(creado_por, dni)`; la 044 no
  necesitaba una, la columna nacía vacía); flujo de migraciones del proyecto respetado —versionada en
  `supabase/migrations/` + suelta `MIGRACION-NN-…` en la raíz, **ejecución manual** en el SQL Editor y
  **verificación contra la base real**, no contra `schema.sql`—; y `schema.sql` + `src/types/roles.ts`
  actualizados al cierre. Ninguna de las dos necesitó limpieza de datos.
  - ⚠ **ESE FLUJO YA NO RIGE (2026-08-23).** La parte de *"suelta `MIGRACION-NN-…` en la raíz"*
    quedó sin efecto: las 26 copias se movieron a
    `supabase/migrations/_historico/_copias-ejecutables/` y no se generan más. Hoy una migración
    nueva se escribe **solo** versionada, en `supabase/migrations/`, numerando desde la **049**
    (la **048** ya existe y está aplicada: el drop de `turnos.color`).
    Lo que **sí sigue rigiendo** de este párrafo, y con más fuerza, es la **verificación contra la
    base real, no contra `schema.sql`** — que ahora además se hace sin intermediarios (ver
    `CLAUDE.md` → *Acceso directo a la base*). El texto de arriba se conserva porque describe cómo
    se aplicaron las migraciones 043 y 044 en su momento.

### Bugs menores detectados
- **✅ RESUELTO (migración 034, 2026-08-07) — un asistente DESVINCULADO no podía volver a solicitar
  vinculación con el mismo médico.** Detectado el 2026-08-06. **Síntoma:** el asistente que ya había
  estado vinculado y fue **desvinculado** volvía al onboarding, enviaba la solicitud y recibía
  **"Ya enviaste una solicitud a este médico"**, quedando **sin forma de volver a entrar** al sistema
  con ese médico. Severidad MEDIA-ALTA por impacto: el onboarding es **la puerta de entrada** de los
  asistentes y no había workaround desde la UI (se arreglaba tocando la base a mano).

  > ⚠ **La HIPÓTESIS que este ítem registraba era INCORRECTA, y conviene dejarlo escrito.** Decía que
  > la causa era que el chequeo de duplicados de `enviarSolicitud` **no filtraba por `estado`**, y
  > planteaba la constraint como un factor secundario *"a comprobar"*. Fue al revés: **la causa era la
  > constraint, no el `if`** — tanto, que el fix **no tocó una sola línea de código**.

  - **Causa raíz:** `UNIQUE(solicitante_id, medico_id)` (`010_multitenancy.sql:70`), **total y sin
    `estado`**: un par (asistente, médico) podía tener **exactamente UNA fila en toda la historia**.
    Como la fila vieja sobrevive a la desvinculación —`desvincularAsistente()` solo pone
    `profiles.medico_id = NULL` y no toca esta tabla—, el cupo del par quedaba ocupado para siempre
    por una solicitud en `'aprobada'` (o `'rechazada'`), y el segundo INSERT moría con **23505**.
  - ⚠ **La constraint nunca implementó lo que decía implementar:** el comentario de la propia 010
    (`:59`) prometía *"una sola solicitud **activa** por par"* y lo implementado fue *"una sola en la
    historia"*. La 034 no cambió la regla de negocio: **la hizo cumplir como estaba escrita**.
  - **El fix:** se dropeó la constraint total y se creó un **ÍNDICE ÚNICO PARCIAL**
    (`… WHERE estado = 'pendiente'`). ⚠ **Índice y no constraint no es preferencia de estilo:**
    Postgres **no admite constraints UNIQUE parciales** (no existe `ADD CONSTRAINT … UNIQUE (…) WHERE
    …`), la cláusula `WHERE` solo se expresa en un `CREATE UNIQUE INDEX`. Por eso el objeto vive ahora
    en `pg_indexes` y **ya no en `pg_constraint`**; a efectos de integridad son equivalentes (mismo
    SQLSTATE 23505).
  - **Cubre los DOS caminos** que necesitaban una segunda solicitud del mismo par: tras
    **desvinculación** (fila en `'aprobada'`) y tras **rechazo** (fila en `'rechazada'`, donde la UI ya
    invitaba a reintentar con "Buscar otro médico").
  - **Sin cambios de código, a propósito:** `enviarSolicitud()` sigue traduciendo el 23505 y su
    mensaje —*"Ya enviaste una solicitud a este médico"*— **pasa a ser verdadero**: a partir de acá
    solo puede chocar contra una solicitud realmente **pendiente**. `desvincularAsistente()` tampoco se
    tocó: la fila vieja se conserva como rastro de que el vínculo existió.
  - **Seguro por construcción:** se pasó de una regla **más estricta** a una **más laxa**, así que era
    imposible que los datos existentes violaran la nueva (igual se verificó: 0 pares duplicados).
- **✅ RESUELTO (2026-07-26) — Filename de certificados sin tipo → `certificado_null_...`.** El
  nombre del PDF interpolaba `certificado.tipo`, que llega **siempre `null`** desde que la
  elección de tipo se quitó de la UI, y el null se coercionaba a la cadena `"null"`. Se
  centralizó en un helper compartido: **`src/lib/pdf/filename.ts`** →
  `buildDocumentoFilename(tipo, pacienteNombre, fecha?)`, módulo **neutro** (sin `server-only`)
  que importan tanto los Route Handlers como los Client Components. Arma
  `<certificado|pedido>_<paciente>_<fecha>.pdf`: **ya no interpola el tipo de certificado**,
  **omite** los segmentos vacíos/null en vez de escribir `"null"`/`"undefined"`, y pasa todo por
  `sanitizePdfFilename` (tildes, caracteres inseguros, espacios). De paso **unificó certificados
  y pedidos** y cerró la divergencia previa entre cliente y servidor (el `a.download` del botón
  omitía la fecha y no sanitizaba): ahora ambos producen **exactamente el mismo nombre**.
  Consumidores: `api/pedidos/[id]/pdf/route.ts:31`, `api/certificados/[id]/pdf/route.ts:31`,
  `components/pedidos/pedido-pdf.tsx:64` y `components/certificados/certificado-pdf.tsx:71`.
- **✅ RESUELTO (tanda 1A, 2026-07-30) — Dashboard: "próximos turnos" mostraba la hora en UTC.**
  El fix **no fue local a ese archivo**: se centralizó en un helper compartido,
  **`src/lib/utils/format-date.ts`** → `formatFechaAR(fecha, patron)`, que formatea con
  `formatInTimeZone` de **`date-fns-tz`** (dependencia nueva) fijando la zona
  `America/Argentina/Buenos_Aires`, expuesta como const **`TZ_AR`**. Se reutilizó el stub muerto
  que ya existía en esa ruta en vez de crear un archivo nuevo. Se aplicó a los **cuatro** sitios
  **server-side** que formateaban en la zona del runtime:
  `src/components/dashboard/next-appointments.tsx` (las 3 llamadas; se eliminó el `new Date()`
  intermedio y ahora el helper recibe el string ISO original), `src/app/api/turnero/route.ts:181`
  (**texto de la notificación** al médico: "…agendó un turno para X el …", que también salía
  corrido), `src/app/(app)/dashboard/page.tsx:27` (subtítulo con el día de hoy, que después de
  las 21:00 ART mostraba el día siguiente) y `src/components/dashboard/recent-patients.tsx:73`.
  Verificado con `TZ=UTC` sobre el caso borde que motivaba el hallazgo —un turno de
  `2026-07-30T01:30Z`—: ahora sale **mié 29, 22:30** en vez de jue 30, 01:30, así que el salto de
  día del turno nocturno queda cerrado. **Confirmado en producción.** ⚠ Los formateos
  **client-side** (turnero, `turno-form`) **no se tocaron**: renderizan en la zona del navegador y
  no tenían el bug. Regla de uso en `CLAUDE.md` → nota técnica 18.
  ⚠ **Ese "no tenían el bug" vale para el FORMATEO, no para la conversión input↔instante.** Es otro
  eje, y ahí el turnero **sí** lo tenía: lo cerró la unificación de zona de 2026-08-21 (ver el ítem
  de más abajo). Que un componente sea `'use client'` NO exime de fijar `TZ_AR` cuando se ancla una
  hora de pared a un instante.
- **✅ RESUELTO (Grupo 4, 2026-08-16) — todos los helpers de fecha unificados contra
  `formatFechaAR`.** Este ítem contaba **dos** helpers sin unificar; el censo encontró **seis
  implementaciones** (el canon + 5 duplicados), porque además de los dos anotados estaban los
  **locales de las dos plantillas PDF** (`certificado-template.tsx`, `pedido-template.tsx`), que el
  barrido por nombre no vio: se llaman `fmt*`, no `formatFecha*`.
  - **Casa única: `src/lib/utils/format-date.ts`.** `formatFechaAR(fecha, patron)` es el motor (fija
    `TZ_AR`), y se le sumaron dos wrappers finos **con `try/catch`** que degradan al string crudo:
    `formatFecha(fecha, patron = 'd MMM yyyy')` y `formatFechaLarga(fecha)`. El catch va en los
    wrappers y **no** en el motor, para no cambiarle el contrato a sus llamadores y para que un dato
    degenerado no sea un 500 en la ruta pública `/verificar`.
  - **`formatFecha` / `formatFechaLarga` salieron de `src/lib/utils.ts`** (que quedó con `cn`,
    `escapeHtml` y `sanitizePdfFilename`), y los locales de `/verificar` y de las dos plantillas PDF
    se borraron. ⚠ **Trampa del pase:** en las plantillas el helper se llamaba `formatFecha` pero
    producía el formato **largo**, así que sus 7 usos fueron a `formatFechaLarga`.
  - **Se cerraron dos formateos server-side que no eran helpers** y por eso no estaban anotados: el
    `toLocaleDateString` de los dos endpoints de consultas (texto que **se persiste** en
    `turnos.notas`) y los `format()` inline de `lib/pdf/consulta-template.tsx` y de la ficha de
    paciente. **La equivalencia se verificó A/B en runtime** bajo `TZ=UTC` y `TZ=AR`: idéntica sobre
    columnas `DATE`, corregida sobre `timestamptz`.
  - ⚠ **Sin backfill:** las notas de turnos ya escritas conservan la fecha corrida.
- **✅ RESUELTO (tanda 1B — parte 1, 2026-07-31) — el badge de la campanita no contaba los avisos
  del sistema.**
  > ⚠ **La versión anterior de este ítem era INCORRECTA** y quedó refutada por el diagnóstico.
  > Decía que *"el número del badge no se muestra"* y apuntaba a un `count` llegando en 0, con el
  > guard de `notificaciones-bell.tsx:207-210` como sospechoso. **El count llegaba bien**, y tanto
  > el guard como las clases `h-4.5`/`w-4.5` estaban correctos.

  **El bug real era otro:** el contador hacía `count = solicitudes.length + mensajes.length` y
  **NUNCA leía la tabla `notificaciones`**. Por eso los avisos del sistema —turno agendado por un
  asistente, recordatorio enviado— **no incrementaban el número**, aunque sí aparecían en la página
  `/notificaciones`, que es la única que consultaba la tabla. **No era una regresión: la conexión
  nunca existió** — verificado en el historial, ningún commit la quitó, y el que unificó la
  campanita (`098dbc1`) de hecho **amplió** el count de solo solicitudes a solicitudes + mensajes.
  De yapa, la columna `notificaciones.leida` **jamás se escribía en `true`** en todo el repo.

  **Qué se hizo:**
  - **Fuente de verdad compartida y normalizada** en `src/app/(app)/notificaciones/actions.ts`:
    `leerNotificacionesSistema()` (privada, **único lugar del repo que lee la tabla**) y
    `leerSolicitudesNormalizadas()`, con dos wrappers por contexto —`obtenerItemsPagina()` para la
    página (solicitudes + avisos, **historial completo**) y `obtenerNotificacionesNoLeidas()` para
    el badge (solo lo **no leído**)—. Badge y página derivan del mismo shape, así que **un `tipo`
    nuevo de notificación entra una sola vez y lo ven los dos**: era el objetivo del fix, no solo
    tapar el número.
  - **Tipo de dominio nuevo:** `src/types/notificacion.ts` (`Notificacion`, `NotificacionTipo`,
    `ItemPendiente`, `ITEM_TYPE_SOLICITUD`), exportado desde el barrel. La tabla no tenía tipo TS.
  - **Tercer sumando en el badge:** `notificaciones-bell.tsx` suma los avisos no leídos, que viajan
    por la cadena de props ya existente (`(app)/layout.tsx` → `layout-shell` → `header` → bell).
    **Solo para el médico:** la RLS `notificaciones_select` es `medico_id = auth.uid()`, así que el
    asistente no lee esas filas y la consulta ni se dispara. ⚠ Esa prop **no siembra `useState`**, a
    propósito y a diferencia de solicitudes/mensajes (que el Realtime muta en el cliente): con
    estado local el badge **nunca bajaría**, porque `router.refresh()` no pisa el estado de un
    componente que no se remonta.
  - **Marcado de leído**, que no existía: `marcarNotificacionesLeidas()` pone `leida = true` al
    **entrar** a `/notificaciones`, disparado desde el Client Component
    `src/components/notificaciones/marcar-leidas.tsx`, más un botón **"Marcar todas como leídas"**.
    Va en un efecto y no en el render porque **`revalidatePath` no está soportado durante el
    render**; el listado de esa visita conserva sus puntos azules (los snapshotea
    `NotificacionesList` en su `useState`), así que el médico ve qué venía sin leer.
  - **`src/app/api/turnero/route.ts`:** el insert de la notificación **no chequeaba su error** —un
    fallo era completamente invisible—. Ahora se loguea sin datos personales del paciente (Ley
    25.326: solo el id del turno) y **el POST no falla** por eso, porque el turno ya se creó.
  - **Sin migración:** la columna `leida` y su política de UPDATE **ya existían** en la base.

  **Verificación:** `tsc` y `build` limpios; el lint bajó **75 → 73** (dos `no-explicit-any`
  desaparecieron solos al mover el mapeo inline de la página a la fuente tipada). Verificado a mano
  en la app: el badge cuenta el turno agendado por un asistente y baja al entrar a
  `/notificaciones`. **El Realtime quedó FUERA a propósito** (ver los dos ítems de Realtime de acá
  abajo y la 1B-parte-2 en "Funcionalidades incompletas").
- **✅ RESUELTO (tanda 1B — parte 2, 2026-08-02) — el badge de la campanita no BAJABA al leer un
  mensaje.** Segundo síntoma encontrado al diagnosticar el Realtime, e **independiente de él**: al
  abrir un mensaje el número no se descontaba hasta un F5. La causa era un **`useState` sembrado con
  una prop**: `mensajesIniciales` se usaba como valor inicial de estado local, así que el componente
  se quedaba **pegado al valor del montaje** — `router.refresh()` y `revalidatePath` recalculaban la
  prop en el servidor, pero nada pisaba el estado de un componente que no se remonta. Es el **mismo
  error de fondo** que la nota técnica 19 ya documentaba para los avisos del sistema.
  - **Fix (`src/components/layout/notificaciones-bell.tsx`):** se eliminó ese `useState`. La lista
    ahora se **deriva en cada render** de la prop del servidor (base) **mergeada con los mensajes
    que llegaron por Realtime y todavía no están en la prop**, deduplicados por id; un estado
    aparte, `mensajesAbiertos`, oculta al instante los que el usuario abre desde el panel. El estado
    local guarda **solo lo que el servidor todavía no sabe**, no una copia de lo que ya manda.
  - **`marcarMensajeLeido` (`(app)/notificaciones/actions.ts`):** revalidaba solo `/notificaciones`;
    ahora suma **`revalidatePath('/mensajes')`** y **`revalidatePath('/', 'layout')`** — el contador
    de los dos badges se calcula en `(app)/layout.tsx`, y los **grupos de rutas no agregan segmento
    a la URL**, así que ese layout solo se alcanza invalidando por la raíz (mismo criterio que
    `marcarNotificacionesLeidas`).
  - **Bug de base descubierto de paso:** el upsert en `mensajes_lecturas` usaba el default
    (`merge-duplicates` → `ON CONFLICT DO UPDATE`), y **`mensajes_lecturas` no tiene política de
    UPDATE** (solo `lecturas_select_own` / `lecturas_insert_own`), así que **marcar dos veces el
    mismo mensaje grupal fallaba**. Se pasó a **`ignoreDuplicates: true`**
    (`ON CONFLICT DO NOTHING`), que además es lo semánticamente correcto: la fila es solo la PK
    `(mensaje_id, user_id)`, no hay nada que actualizar. **Se resolvió sin tocar la base.**
  - **Limpieza:** se borró `src/components/notificaciones/mensaje-card.tsx` (145 líneas, **cero
    importadores**).
- **✅ RESUELTO (2026-08-03) — el clic en un mensaje de la campanita no abría el modal del hilo.**
  El clic cambiaba la URL a `/mensajes?hilo=X` pero el modal **solo aparecía tras F5**.
  **PREEXISTENTE:** nació con el deep-link en `098dbc1`, no lo introdujo el fix del badge — el
  `href` del `<Link>` y la ausencia de `router.push` son **byte-idénticos** antes y después de esa
  tanda. Lo que la tanda del badge sí hizo fue volverlo **más visible**, al revalidar `/mensajes` y
  hacer más frecuente el flujo "abro un hilo → cierro → clickeo otro".
  - **Causa:** `bandeja.tsx` derivaba el hilo abierto de un **inicializador perezoso de `useState`**,
    que corre **una sola vez al montar**. En una navegación en cliente `Bandeja` no se remonta, así
    que el prop nuevo llegaba pero el estado no se recalculaba. Fallaba siempre que el componente ya
    estuviera montado: estando en `/mensajes`, o con un `?hilo` viejo en la URL (cerrar el modal
    **no lo limpiaba**), o al clickear dos veces el mismo mensaje (URL idéntica → Next ni navega).
  - **Fix (Opción A — la URL como única fuente de verdad):** el hilo abierto se **deriva de
    `useSearchParams()` durante el render** (sin `useState` ni `useEffect`), que sí es reactivo a
    los cambios de URL sin remontaje. Abrir y cerrar **sincronizan la URL**, y cerrar **limpia el
    `?hilo`**. Se eliminó el prop `hiloInicial` de `mensajes/page.tsx` para no dejar una segunda
    fuente de verdad: mantenerlo como fallback **reabría el modal solo** al cerrarlo (la URL pierde
    el param al instante, la prop del servidor tarda un round-trip). El clic **dentro de la bandeja**
    se unificó al mismo mecanismo, así que hay **un solo camino** para abrir el modal.
  - Detalle del patrón y del porqué de la History API en `CLAUDE.md` → **nota técnica 20**.
- **✅ RESUELTO (Grupo 5 — Frentes 3 y 4, 2026-08-17, sin migración) — un mensaje individual con
  `parent_id` quedaba NO LEÍDO de forma persistente… y eran DOS cosas distintas.** Re-diagnosticado
  con dos sesiones abiertas (médico + asistente), el síntoma se partió en dos, y **la causa candidata
  que este ítem proponía no era la del bug**:
  - **(a) EL BUG — la BANDEJA no encendía el indicador, aunque el badge SÍ contaba.** El badge cuenta
    **mensajes** (`contarMensajesNoLeidos` **no filtra por `parent_id`**) y la bandeja pinta
    **hilos**, pero decidía el estado del hilo mirando **una sola fila: la raíz**. `obtenerBandeja()`
    trae solo raíces (`.is('parent_id', null)`), así que el estado de lectura de las respuestas
    **nunca llegaba al cliente**: el usuario veía *"1 sin leer"* y **ninguna conversación marcada**,
    sin forma de saber cuál abrir. La fila estaba realmente sin marcar en la base, sí, pero porque
    nadie podía llegar a ella.
    - **Fix:** nueva señal **`tiene_respuestas_no_leidas`**, calculada en `obtenerBandeja()` con una
      segunda query **acotada a los ids de las raíces ya traídas** (booleana y **sin migración**: el
      criterio de "no leído" grupal es la **AUSENCIA** de fila en `mensajes_lecturas`, o sea un
      `NOT EXISTS`, y PostgREST no lo expresa como filtro de recurso embebido — un booleano calculado
      en la base habría pedido vista o función).
    - **`esNoLeido` pasa a evaluar raíz *O* respuestas, con el corte por autoría REDUCIDO a la
      raíz.** Ese corte era un `return false` que cortaba la función entera, así que un hilo que
      **yo** inicié quedaba "leído" para siempre aunque el otro respondiera — el caso más común, y el
      segundo eslabón del bug (independiente del filtro de `parent_id`).
  - **(b) La "causa candidata" de este ítem —el error tragado en silencio— resultó OBSERVABILIDAD,
    no el bug.** El marcado **funciona** en el camino feliz. Se cerró igual, porque el silencio era
    total: la rama **individual** de `marcarMensajeLeido` hacía el UPDATE **sin `.select()`**, y
    PostgREST responde `204` con cuerpo vacío, así que **0 filas afectadas era indistinguible de un
    éxito** — la misma lección que las **guardas de "0 filas"** de la migración 033. Ahora encadena
    **`.select('id')`** y devuelve el sentinel **`MARCADO_SIN_FILAS`** si no afectó ninguna fila; el
    llamador (`hilo-modal.tsx`) **captura el resultado del `Promise.all` que antes descartaba** y
    distingue **error real** (un único `toast.warning` agregado, nunca N) de **0 filas** (solo
    `console.error`: anomalía de datos que el usuario no puede accionar). Ver `CLAUDE.md` → **nota
    técnica 26**.
  - **La rama GRUPAL no se tocó:** su 0-filas es **idempotencia legítima** (`ON CONFLICT DO NOTHING`
    = *"ya estaba marcado"*) y ya inspeccionaba su `{ error }`; instrumentarla habría dado **falsos
    positivos**. Es el mismo camino que ya se había arreglado con el `ignoreDuplicates` del ítem del
    badge; este síntoma era del `UPDATE leido = true`, que es el otro camino.
  - ⚠ **En uso normal NO aparece ningún aviso nuevo:** re-marcar un mensaje ya leído **afecta 1
    fila** (el UPDATE no filtra por `leido = false`), así que el 0-filas es prácticamente inalcanzable
    salvo deriva de RLS o dato inconsistente.
- **✅ RESUELTO (tanda de mensajería, migración 047 + deep-link, 2026-08-21/22) — el deep-link ya
  abre CUALQUIER hilo del consultorio.** El ítem estaba abierto desde el 2026-08-03 y decía que
  `obtenerBandeja()` traía las raíces con **`.limit(100)`** y que `bandeja.tsx` resolvía el `?hilo=X`
  buscando **dentro de esa lista**, así que un hilo más viejo **no abría** — sin error, sin spinner,
  sin nada. **Las dos mitades de esa afirmación son falsas ahora:**
  - **El `.limit(100)` ya no existe.** La migración **047** cambió el orden a `ultima_actividad_at` y
    la bandeja pasó a **"cargar más" acumulativo con cursor** (`BANDEJA_PAGINA` /
    `BANDEJA_PAGINA_MAX`, `src/constants/mensajes.ts`). La lista ya no es "las 100 más recientes"
    sino **las cargadas hasta ahora**. Ver `CLAUDE.md` → **nota técnica 30**.
  - **El modal abre por ID.** `HiloModal` recibe **`hiloId` (requerido)** + **`mensajeRaiz`
    (opcional, atajo de pintado)** y resuelve el hilo con `obtenerHilo`. Se sumaron los estados de
    **cargando**, **conversación no disponible** y **error de red**; los tres motivos de "no se pudo
    abrir" comparten **un solo texto**, a propósito. El hilo traído por id **no se agrega a la
    lista**. Ver `CLAUDE.md` → **nota técnica 20**.
  - ⚠ **NO se revirtió un criterio: se venció el motivo del descarte.** El ítem decía que no se
    implementaba el fetch puntual porque *"pedía una server action nueva, estado async, spinner y
    manejo de 'no existe / sin permiso'"*. Esa action **se escribió después, para otro frente** —
    `obtenerHilo` ya existía, y desde la tanda 1 de mensajería **ya validaba el formato del id,
    exigía `acceso_mensajeria`, filtraba por tenant y normalizaba el id de una respuesta a su
    raíz**. De la lista original quedaba **solo el estado async y los carteles**. El costo cambió;
    la evaluación de entonces era correcta con la información de entonces.
  - *(La "re-confirmación como FUERA DE ALCANCE" del Grupo 5, 2026-08-17, también quedó superada:
    señalaba que esa tanda no había tocado ni el `.limit(100)` ni el **orden por `created_at` de la
    RAÍZ**. La 047 tocó los dos.)*
- **⬜ ABIERTO (anotado en la tanda de mensajería, 2026-08-22) — el CONTADOR global de la campanita
  y el INDICADOR por hilo de la bandeja miden universos distintos.** El badge se calcula en el
  servidor sobre **todo el consultorio** (`contarMensajesNoLeidos`, sin `.limit()` ni filtro de
  `parent_id`: es el total real), mientras que el indicador de "no leído" de la bandeja sale de
  `tiene_respuestas_no_leidas`, que `obtenerBandeja()` calcula **solo sobre las raíces de las páginas
  ya cargadas**. Consecuencia: el usuario puede ver *"3 sin leer"* en la campanita y **ninguna
  conversación marcada** en la lista, porque el hilo con el mensaje sin leer todavía no se cargó.
  - **La paginación lo pasó de raro a frecuente**, porque la primera página trae `BANDEJA_PAGINA`
    hilos y no las 100 de antes. **Dos cosas lo mitigan**, y por eso queda abierto y no urgente: el
    **orden por actividad** (mig. 047) sube los hilos con mensajes recientes, que son justamente los
    que tienen algo sin leer; y desde el **deep-link por id** el hilo está **a un clic** —la
    campanita lista los mensajes no leídos y su enlace ahora abre el hilo esté o no en la lista—.
  - **No se cerró acá a propósito:** cerrarlo de verdad significa decidir **qué universo manda**
    (¿el badge se acota a lo cargado, o la bandeja aprende a señalar lo que no cargó?), y eso es una
    decisión de producto, no un fix.
- **⬜ ABIERTO (anotado en la tanda de mensajería, 2026-08-22) — la BASE no impide un hilo de más de
  dos niveles; solo lo valida la aplicación.** `mensajes_internos.parent_id` es una FK
  autorreferencial sin ninguna constraint que prohíba apuntar a un mensaje **que ya tiene padre**,
  así que un "nieto" es insertable por PostgREST directo. La UI muestra **dos** niveles
  (`obtenerHilo` trae la raíz y UN nivel de hijos), de modo que un nieto quedaría **invisible en
  pantalla** y sin embargo `contarMensajesNoLeidos` **lo contaría**: un badge que no se puede bajar.
  - **La app YA lo cierra** (tanda 1 de mensajería): `enviarMensaje` exige que el padre **exista,
    sea del tenant y sea RAÍZ** antes de insertar. Lo que falta es la **defensa en profundidad** en
    la base.
  - ⚠ **No es un `CHECK`**: la condición mira **otra fila** de la misma tabla, así que pediría un
    trigger `BEFORE INSERT` (o una constraint con función), más una **auditoría previa** que
    confirme que no hay nietos ya guardados — la de la 047 encontró **cero**. Migración chica pero
    con su propio diseño; no entra como línea suelta en otra tanda.
- **✅ NO REPRODUCIBLE / YA ESTABA RESUELTO (Grupo 5 — Frente 2, verificado en navegador 2026-08-17)
  — el LOGO del emisor SÍ se renderiza en los previews de pedido y de certificado.** El ítem se
  abrió el 2026-08-03 y quedó vivo **por inercia**: se había resuelto en una tanda anterior y nadie
  lo cerró. **No hubo cambio de código en este frente.**
  - **Verificación:** el logo se ve correctamente **en el preview HTML y en el PDF**, y una consulta
    al **`emisor_snapshot`** del documento confirmó que está **bien guardado** (data-URI válido).
  - **La hipótesis principal del ítem quedó descartada con dato, no con teoría:** no era el congelado
    de la **regla de negocio 11** mostrando un snapshot sin logo — el snapshot **tenía** el logo.
  - Lo que el ítem dejó verificado y **sigue siendo cierto**: la ruta de datos es **simétrica** entre
    logo y firma (`lib/pdf/documentos.ts` **selecciona y guarda los dos**; las páginas de detalle los
    leen igual, `medicoFirma={emisor?.firma_url ?? null}` / `medicoLogo={emisor?.logo_url ?? null}`),
    que era justamente la razón por la que un bug de render era poco probable.
- **⏸ DIFERIDO (2026-08-02) — el Realtime de `mensajes_internos` no entrega eventos en vivo. Causa
  acotada a INFRAESTRUCTURA de Supabase, fuera de nuestro código.** Detectado el 2026-07-31 al
  verificar a mano la 1B-parte-1 (**preexistente**, no lo causó esa tanda): con **dos sesiones**
  abiertas, un mensaje nuevo **no** incrementa el badge de la campanita hasta hacer **F5**. Se
  diagnosticó a fondo y se difirió: todo lo que está bajo nuestro control quedó descartado **por
  experimento**, no por deducción.

  > Este ítem **consolida y reemplaza** el archivo suelto `NOTA-realtime-pendiente.md`, que se
  > borró al cerrar la tanda. Este es el único lugar donde vive el estado del diagnóstico.

  **Descartado POR EXPERIMENTO (cada punto se probó, no se dedujo):**
  - **Suscripción del canal:** el `subscribe` llega a **`SUBSCRIBED`**. El transporte funciona.
  - **Autenticación del socket:** el frame `phx_join` viaja con un **JWT válido**
    (`role=authenticated`, `sub` correcto). Descarta la hipótesis del timing de `setAuth`.
  - **Suscripción aceptada por el servidor:** `phx_reply` con `status: ok` y un id asignado a
    `mensajes_internos`.
  - **Publicación:** `mensajes_internos` está en `supabase_realtime` con `pubinsert = true`
    (migración 023, verificado en `pg_publication_tables`). Desactivar y reactivar el toggle de
    replicación en el dashboard **no tuvo efecto**.
  - **REPLICA IDENTITY:** la **migración 032** (`REPLICA IDENTITY FULL`) se aplicó y la base quedó
    en `relreplident = 'f'`. **Su hipótesis quedó REFUTADA:** era la explicación más prometedora
    —el canal filtra por `medico_id`, que no es la PK— pero con FULL aplicado **el evento sigue sin
    llegar**. La migración se conserva igual (ver más abajo).
  - **RLS:** probada con una policy **permisiva `USING(true)`** → el evento **igual no llega**. No
    es la policy.
  - **GRANTs:** idénticos a los de `pacientes`, que es la tabla de referencia sana.
  - **Persistencia:** la tabla **no** es UNLOGGED (`relpersistence = 'p'`), así que sí genera WAL.
  - **El INSERT:** es estándar —cliente normal (anon + cookies, **no** service_role), `.insert()`
    directo por PostgREST, todos los campos seteados—, el mismo camino de escritura que el insert
    de `notificaciones` del turnero.
  - **El frontend:** descartado con instrumentación. El log estaba en la **primera línea** del
    handler y nunca apareció; en el **WebSocket crudo** solo se ven heartbeats, **ningún frame** del
    mensaje. El evento no llega al cliente en absoluto — no es que llegue y se descarte.

  **Conclusión:** agotados publicación, replica identity, RLS, GRANTs, persistencia, forma del
  INSERT y cliente, lo que queda es el **servicio Realtime del proyecto** (replication slot, salud
  del servicio, o un problema del lado de Supabase). **Fuera del alcance del repo.**

  **Próximo paso cuando se retome, en este orden:**
  1. **Logs del servicio Realtime** en el dashboard de Supabase (Logs → Realtime): ver si el
     servicio registra siquiera el cambio.
  2. Estado del **replication slot** y salud del servicio Realtime del proyecto.
  3. Si todo lo anterior está sano: **ticket a soporte de Supabase** — es el destino más probable.

  **Estado del código y de la base:**
  - La **instrumentación `[RT avisos]` fue REMOVIDA** al diferir (el canal volvió a
    `channel.subscribe()` sin callback, como antes de instrumentar). **Al retomar hay que
    reinstrumentar:** callback de estado en el `subscribe` y logs de evento recibido en los
    handlers de `mensajes_internos` y `solicitudes_asistente`.
  - **La migración 032 NO se revierte** aunque su hipótesis haya fallado: deja la tabla en el estado
    que el filtro por `medico_id` necesita para cuando el servicio vuelva a entregar. Ver
    `schema.sql` → sección REALTIME.
  - El **filtro por tenant** del canal (`medico_id=eq.${tenantId}`) quedó **activo**: el filtro de
    prueba que se usó para diagnosticar fue revertido.
  - ⚠ **Se verifica con DOS sesiones y a mano.** No se prueba con `tsc`/`build`.
- **✅ RESUELTO (2026-08-07, commit `57032ed`) — al editar un turno creado desde la HC, el campo
  "Paciente" arrancaba VACÍO.** Severidad BAJA, **PREEXISTENTE** (detectado al verificar T4; no lo
  causaron las tandas de tipos, que solo tocaron anotaciones). Se abría un turno con
  `origen: 'desde_hc'` y el buscador de paciente aparecía en blanco, **aunque el calendario sí mostraba
  el nombre** en el evento. El `paciente_id` nunca se perdía, así que era cosmético/confuso, no
  destructivo.
  - **Causa:** `turno-form.tsx` sembraba el buscador **solo** desde `initialData.paciente_nombre_libre`
    y **nunca leía `initialData.paciente.nombre_completo`**, que es el campo que trae el join de
    `GET /api/turnero` (`.select('*, paciente:paciente_id (id, nombre_completo)')`).
  - **Fix aplicado — exactamente el "fix natural" que este ítem proponía**, en
    `src/components/turnero/turno-form.tsx:170`, con el porqué comentado arriba (`:165-169`):
    `setSearchTerm(initialData.paciente_nombre_libre ?? initialData.paciente?.nombre_completo ?? '')`.
    La precondición de tipos ya estaba cumplida desde T4/T5 (`TurnoConPaciente`).
  - ⚠ **Sigue vigente el hecho que lo originaba, y conviene no perderlo:** los turnos `desde_hc` se
    insertan desde los endpoints de consultas con **`paciente_id` y SIN `paciente_nombre_libre`**
    (`api/consultas/route.ts` y `api/consultas/[id]/route.ts`). Eso **no cambió** —y es correcto: el
    dato canónico es el `paciente_id`, duplicar el nombre lo desactualizaría—; lo único que cambió con
    el Grupo 1 es **cuándo** se ejecuta ese insert (solo al finalizar la consulta, ver `CLAUDE.md` →
    nota técnica 22). Quien toque esos inserts tiene que saber que este fix asume esa forma.
- **💡 MEJORA DE UX (2026-08-04, NO es un bug) — los turnos médicos no muestran el motivo en el
  evento del calendario.** El dato **se guarda bien**; simplemente no se pinta: el evento de un
  turno médico muestra hora + nombre del paciente, y el `motivo` queda solo dentro del modal. Sería
  una mejora mostrarlo **cuando la altura del evento lo permita**, como ya hacen los **bloqueos** con
  su descripción. Es **funcionalidad nueva**, no una regresión: entra por diseño (ver `DESIGN.md` →
  categorías del turnero y `.fc-event-*`), decidiendo umbral de altura y truncado.
- **✅ RESUELTO (2026-08-07, commits `9a291f2` + migración 035) — la obra social NO se mostraba cuando
  estaba cargada como texto libre (`obra_social_otro`). Severidad MEDIA. PREEXISTENTE y SISTÉMICO.**
  No rompía nada crítico, pero **ocultaba un dato clínico-administrativo relevante** en varios
  formularios y documentos.
  - **Síntoma:** al buscar y seleccionar un paciente en el formulario de **pedidos** o de
    **certificados**, el **número de afiliado sí aparece** pero la **obra social queda vacía** — solo
    para los pacientes cuya obra social está en `obra_social_otro`. Con una obra social del catálogo
    (`obra_social_id`) se muestra bien.
  - **Caso verificado contra la base:** el paciente de prueba **Paula Zavaleta**
    (`be0db45c-8fbd-44da-8e9a-fa3b8d44937f`) tiene `obra_social_id: null`,
    `obra_social_otro: 'IOSEP'`, `numero_afiliado: '6545'`. Afecta a **todo** paciente cargado con
    obra social "otra", no es un caso aislado.
  - **Causa raíz — DOS eslabones, los dos hay que tocar:**
    1. **El dato ni siquiera llega al front.** `GET /api/pacientes?q=`
       (`src/app/api/pacientes/route.ts:48`) proyecta
       `id, nombre_completo, dni, fecha_nacimiento, obra_social_id, numero_afiliado, telefono, email,
       obras_sociales ( nombre )` — el join por `obra_social_id`, **pero NO incluye
       `obra_social_otro`**.
    2. **Los componentes no contemplan el fallback:** leen solo `p.obras_sociales?.nombre`, sin caer
       a `obra_social_otro`.
  - **PREEXISTENTE — ninguna tanda de tipos lo introdujo.** La tanda **T5** (que tipó el buscador con
    `PacienteBusqueda`) solo lo **hizo visible** al verificarla en el navegador: el comportamiento es
    **idéntico** al de antes, y el `.select` del endpoint no lo tocó ninguna tanda.
  - **✅ El patrón correcto YA EXISTE en el repo — no hay que inventarlo, hay que replicarlo.**
    Varias superficies ya hacen exactamente el fallback que falta:
    | Ya correcto | Dónde |
    |---|---|
    | `os?.nombre ?? (p.obra_social_otro?.trim() \|\| null)` | `api/difusion/destinatarios/route.ts:55` — **el ejemplo canónico**: su `.select` (`:40`) sí trae `obra_social_otro` |
    | `p.obras_sociales?.nombre ?? p.obra_social_otro ?? …` | `pacientes/patient-table.tsx:45` y `:134` |
    | ídem | `(app)/pacientes/[id]/page.tsx:63-64` |
    | ídem | `(app)/pacientes/[id]/historia/page.tsx:70` (su select incluye `obra_social_otro`) |
    | ídem | `api/pacientes/[id]/historia/pdf/route.ts:78` (ídem) |
  - **Superficies AFECTADAS (inventario verificado, 2026-08-05):**
    | Afectado | Detalle |
    |---|---|
    | `pedidos/pedido-form.tsx:104` | `setValue('obra_social_nombre', p.obras_sociales?.nombre ?? null)` |
    | `certificados/certificado-form.tsx:101` | idéntico — mismo patrón copiado |
    | **`dashboard/recent-patients.tsx:17` + `:48`** | ⚠ **caso INDEPENDIENTE que conviene arreglar junto**: es un Server Component con **su propio `.select`**, que tampoco trae `obra_social_otro`, y muestra `'—'`. **No pasa por el endpoint**, así que el fix del punto 1 no lo alcanza: hay que tocar su select y su render por separado. |
  - **NO afectado (verificado):** el **turnero no muestra obra social** en ninguno de sus componentes
    (`grep` sobre `src/components/turnero/` → 0 resultados), así que **turnos queda fuera del fix**.
    Los PDF de pedido/certificado (`pedido-pdf.tsx:265`, `certificado-pdf.tsx:271`) leen
    `obra_social_nombre` **ya resuelto y persistido en el documento**, así que se arreglan solos en
    cuanto el formulario lo mande bien (⚠ los documentos **ya emitidos** conservan el valor vacío:
    el snapshot es inmutable por regla de negocio 5 — no hay backfill).
  - **✅ DECISIONES DE PRODUCTO TOMADAS:**
    1. **`obra_social_otro` es intencional y se queda.** El texto libre para obras sociales fuera de
       la lista **no se elimina**: es la vía de escape legítima cuando el catálogo no la tiene.
    2. **Todo formulario que muestre obra social debe mostrarla también si vino como
       `obra_social_otro`**, no solo la del catálogo. Aplica a pedidos, certificados y cualquier
       formulario futuro.
    3. **IOSEP debería estar en el catálogo** (es común en la zona del consultorio) y hoy **falta** —
       por eso quedó cargada como texto libre. **Cargarla es una acción SEPARADA** (ver Capa 2, en
       "Datos / catálogo"), y **no reemplaza al fix de código**.
  - **── CAPA 1 — ✅ RESUELTA (2026-08-07, commit `9a291f2`) ──** Se ejecutaron los tres pasos, y las
    **dos ediciones que iban juntas** (select + tipo) entraron en el mismo commit:
    1. **Endpoint:** `GET /api/pacientes?q=` ahora proyecta `obra_social_otro`.
       (`GET /api/pacientes/[id]` no necesitó cambio: su `select('*, …')` ya lo traía.)
    2. **Tipo:** `PacienteBusqueda` (`src/types/paciente.ts`) incluye el campo — pasó de **8 a 9
       campos** + el join. Ver `CLAUDE.md` → Mapa de tipos.
    3. **Componentes:** el fallback se aplicó en `pedido-form.tsx`, `certificado-form.tsx` y
       `dashboard/recent-patients.tsx` (select **y** render, que iba por su cuenta).
    - **Se implementó con `.trim()`**, algo más robusto que el fallback propuesto acá: un
      `obra_social_otro = '   '` ya **no** gana sobre el `null`, siguiendo el ejemplo canónico de
      `api/difusion/destinatarios/route.ts`.
    - **De paso cerró el "hallazgo relacionado":** la copia duplicada `PacienteSugerido` de
      `certificado-form.tsx` se unificó con **`PacienteBusqueda`** y la interface se borró.
    - ⚠ **LO QUE NO CIERRA, y sobrevive:** la **tarjeta de preview** de `pedido-form.tsx` sigue sin
      mostrar la obra social — es otro eslabón, no lo tapa este fix. Ver el ítem propio más abajo.
  - **── CAPA 2 — el dato del catálogo ──** ✅ **IOSEP cargada** (migración 035); el resto sigue
    abierto: ver "Datos / catálogo" → *"Faltan obras sociales de la zona en el catálogo (IOSEP)"*.
    ⚠ **Las dos capas eran necesarias:** cargar IOSEP **no arregla** a los pacientes ya guardados como
    "otra" (dependían de la Capa 1), y la Capa 1 **no evita** que se sigan cargando obras sociales
    comunes como texto libre.
  - ⚠ **SIGUE VIGENTE — los documentos YA EMITIDOS conservan el valor vacío.** `obra_social_nombre` se
    persiste en la fila del pedido/certificado al emitir y **el snapshot es inmutable** (regla de
    negocio 5): **no hay backfill**. El fix solo alcanza a los documentos emitidos de acá en adelante.
- **✅ RESUELTO (Grupo 4, 2026-08-16) — la TARJETA DE PREVIEW de `pedido-form.tsx` ya muestra la obra
  social.** Se aplicó el fix que este ítem proponía: **se ensanchó el `Pick`**. `PacienteElegido`
  (`pedido-form.tsx:33-36`) pasó a llevar `obras_sociales` y `obra_social_otro` en vez de
  `obra_social_id`, que era lo que no servía para pintarla.
  - **La tarjeta resuelve con el helper compartido:** `obraSocialElegida = resolverObraSocial(...)`
    (`pedido-form.tsx:141`), así que muestra tanto la del catálogo como la de texto libre con el mismo
    criterio que el resto de la app.
  - ✅ **La sospecha del último bullet se confirmó y se cerró:** `certificado-form.tsx` tenía la misma
    tarjeta con el mismo recorte, y quedó igual (`:121`).
- **✅ RESUELTO (Grupo 5 — Frente 1, migración 041, 2026-08-17) — la HORA del próximo control no se
  persistía: se perdía y caía a las 09:00.** Era un límite del **modelo**, no del formulario.
  - **Causa:** `consultas.proximo_turno_sugerido` era **`DATE`**, no `timestamptz`, así que la base
    guardaba `2026-08-20` y **la hora se descartaba**. `consulta-detail.tsx` sembraba la hora con
    `proximo_turno_sugerido.split('T')[1]`; como el valor guardado **no tenía `T`**, caía al default
    **`'09:00'`**. El caso concreto: elegías **14:00**, guardabas borrador, y al **finalizar más
    tarde** el turno se agendaba a las **09:00**, en silencio.
  - ⚠ **PREEXISTENTE, pero MÁS VISIBLE desde el Grupo 1:** antes el turno se creaba en el mismo
    request en que se elegía la hora, así que la pérdida casi no se notaba. Desde que **el turno se
    crea solo al finalizar** (`CLAUDE.md` → nota técnica 22), **agendar y elegir la hora son momentos
    distintos** y el desfase quedó a la vista.
  - **Fix (1) — migración `041`:** la columna pasó de `DATE` a **`timestamptz`**. **Sin backfill**:
    las filas existentes eran data de prueba, así que no hubo que decidir a qué hora anclar una fecha
    que nunca tuvo hora.
  - **Fix (2) — el sembrado del formulario:** corregido con **`parseFechaHoraAR`** (nuevo — ancla la
    hora de PARED argentina al instante correcto) y **`formatFechaAR`** (para releerla en zona AR).
    Ver `CLAUDE.md` → **nota técnica 25**.
  - **Limpieza de arrastre:** se eliminó el helper local `fmtDate` de la plantilla PDF de consulta
    —repartido entre `formatFechaLarga` y `fmtFecha`— y la prop **`mode`** muerta de `ConsultaForm`
    (que era el tercer punto del ítem del "nudo de tipos"; ver Bloque A → *Lint preexistente*).

- **✅ RESUELTO (2026-08-20) — dos de las cuatro búsquedas por texto NO escapaban los
  metacaracteres de LIKE. Severidad BAJA. PREEXISTENTE.** `/pacientes` (listado) y
  `GET /api/pacientes` ya recortaban la longitud y escapaban `%`, `_` y `\` con la expresión escrita
  a mano, pero **`/pedidos` y `/certificados` pasaban el texto crudo** a su `ilike`.
  - **Qué pasaba:** un `%` tecleado convertía la búsqueda en un comodín (buscar `%` devolvía todo) y
    un `_` matcheaba cualquier carácter. **No era una vulnerabilidad** —PostgREST parametriza y la
    RLS acota el tenant igual—, pero el buscador **mentía sobre lo que encontró**.
  - **Fix:** el criterio se unificó en **`sanitizarTextoBusqueda`** (`lib/validations/shared.ts`),
    que hace `trim` → `slice(maxLen)` → escape, **en ese orden**, y hoy lo usan los **4** buscadores.
  - ⚠ **Hallazgo de paso:** en ese mismo archivo existía **`sanitizeSearchQuery`**, exportada,
    documentada como *"Limita y sanitiza el parámetro ?q"*, con **cero consumidores** y que **NO
    escapaba nada** (solo `trim` + `slice`). Era peor que la duplicación: quien la usara creyendo el
    docstring escribía una búsqueda sin escapar. Quedó **absorbida** por el helper nuevo.
  - ⚠ **Los llamadores mantienen DOS variables** (`q` crudo para la UI, `qSanitizado` solo para el
    patrón): mostrar el escapado le devolvería `50\%` a quien escribió `50%`.

- **✅ HECHO (2026-08-20) — contador de resultados permanente en el listado de `/pacientes`.**
  ⚠ **No era un bug: es una mejora de UX** que entró con la tanda del filtro de obra social, y se
  anota acá solo para que quede registro. `/pacientes` era la sección **más filtrada de la app**
  (texto, obra social, sexo y archivados) y **la única sin contador**.
  - Muestra siempre `N pacientes` / `1 paciente` (singular y plural), con `(incluye archivados)`
    cuando el toggle está activo. **Permanente**, no condicionado a que haya búsqueda — a diferencia
    de los de `/pedidos` y `/certificados`, que solo aparecen con `?q=`.
  - El número es **exacto**: esa query no tiene `.limit()` ni paginación, así que es el total real y
    no una página.

- **✅ RESUELTO (2026-08-21) — el turnero manejaba las fechas de sus inputs en zona del
  DISPOSITIVO, no del consultorio. Severidad MEDIA-ALTA (latente). PREEXISTENTE.**
  - **Qué pasaba:** los `<input type="datetime-local">` de `turno-form.tsx` y `block-slot-modal.tsx`
    se llenaban y se leían con un par de helpers que trabajaban en la zona del **navegador**:
    `reformatDateForInput` (`lib/utils/fecha-input.ts`, con `getTimezoneOffset()`) para entrar, y
    `formatDateToIsoOutput` (`new Date(x).toISOString()`, **duplicado a mano** en los dos archivos)
    para salir.
  - ⚠ **No corrompía datos, pero MOSTRABA la hora equivocada.** Como los dos lados usaban la misma
    zona, el round-trip era auto-consistente y el instante persistido nunca se movía. Lo que fallaba
    era la **lectura**: un médico con el dispositivo fuera de Argentina veía sus turnos en la hora de
    **su destino**, no en la del consultorio. Un turno de las 14:00 AR se le mostraba a las 19:00
    desde Europa.
  - ⚠ **El riesgo real estaba en el arreglo, no en el bug:** el par estaba **partido entre dos
    archivos con criterios distintos**, así que convertir **un solo lado** a `TZ_AR` habría movido
    los turnos varias horas **al abrir y guardar sin editar**, en silencio. Se convirtieron los dos.
  - **Fix:** helper nuevo **`formatParaInputAR`** en el canon (`lib/utils/format-date.ts`), la
    escritura ruteada por **`parseFechaHoraAR`**, las dos copias de `formatDateToIsoOutput`
    eliminadas y **`lib/utils/fecha-input.ts` borrado** (quedó sin consumidores; era además el helper
    de fecha fuera del canon que desmentía su afirmación de "casa única").
  - **Decisión de producto asentada:** el turnero opera en **hora del consultorio**. Ver `CLAUDE.md`
    → **nota técnica 25**, que ahora documenta el par y por qué no se toca una sola mitad.

- **✅ RESUELTO (2026-08-21) — el buscador de pacientes del turnero fallaba en SILENCIO y mentía.
  Severidad MEDIA. PREEXISTENTE. ⚠ NO estaba anotado en este backlog.** Lo encontré relevando otra
  cosa en `turno-form.tsx`.
  - **Qué se veía mal:** el efecto del buscador hacía `fetch` y saltaba directo a `await res.json()`,
    **sin chequear `res.ok`**. Ante un fallo, el JSON de error no trae `data`, así que
    `setPacientes(data.data || [])` dejaba la lista vacía **con el dropdown abierto** — o sea,
    exactamente el mismo estado visual que "no hay coincidencias". El usuario leía **"No se
    encontraron pacientes"** cuando la verdad era otra:
    - **403** — el asistente **no tiene `ver_pacientes`**. Le decía que el paciente no existe.
    - **429** — se pasó del rate limit (ese endpoint permite **60/min** y el buscador dispara con
      debounce de 400 ms desde 3 caracteres, así que **se alcanza tecleando normal**).
    - **Fallo de red / sin conexión** — caía en un `catch` que solo hacía `console.error(e)`,
      **sin toast**. El buscador decía "sin resultados" estando offline.
  - **Fix:** se chequea `res.ok` con el mismo patrón que el resto del archivo, **se cierra el
    dropdown** (para que un fallo deje de parecerse a "sin resultados") y se avisa con
    `toast.error('Error al buscar pacientes', { description })`.
  - ⚠ **Dos detalles del fix que no son obvios y conviene no "simplificar":**
    - El toast lleva un **`id` fijo** (`'busqueda-pacientes'`). El efecto corre con debounce en
      **cada tecleo**, así que con la API caída habría habido **un toast por letra**; con un id
      repetido Sonner **reemplaza** el aviso abierto en vez de apilar otro. Es el **primer uso de
      `id`** en el repo.
    - El efecto lleva un flag **`cancelled`** en el cleanup. `clearTimeout` solo cancela el timeout
      **pendiente**: si el usuario sigue tecleando mientras un fetch ya salió, esa respuesta llega
      igual — y ahora eso significaría **un toast por una búsqueda que el usuario ya abandonó**.
      Mismo patrón que el efecto de `changeView` en `calendar-view.tsx`.

- **✅ RESUELTO (2026-09-04, commit `e19e4f3`, sin migración) — el campo "Fecha y hora de la consulta"
  se precargaba con la hora UTC (+3 h). Severidad MEDIA-ALTA. PREEXISTENTE.**
  - **Síntoma reportado:** al crear una consulta desde la historia clínica, el campo abría con **3
    horas de más** respecto del reloj del consultorio. A las 15:30 ART el input decía **18:30**.
  - **Causa:** las dos puntas de lectura de `consultas.fecha_hora` en
    `pacientes/consultas/consulta-detail.tsx` usaban `.toISOString().slice(0, 16)` — el **formato**
    correcto para un `datetime-local`, pero `toISOString()` serializa **siempre en UTC**. Afectaba
    tanto al default de consulta nueva (`nowLocal`) como a la precarga de una consulta existente.
  - ⚠ **El par era AUTOCONSISTENTE, pero en la zona equivocada — y por eso parecía cosmético.** La
    escritura mandaba el string **crudo, sin offset**; el schema (`z.string().min(1)`) no valida
    formato, los endpoints hacen `.insert({ ...consulta })` sin tocar nada, y el **cluster de
    Postgres está en UTC** (verificado: sin override de `TimeZone` para `authenticated` /
    `authenticator`). UTC ↔ UTC: **el instante guardado era CORRECTO** mientras el prefill quedara
    intacto. **Lo prueban los datos: 33 de 38 filas** tienen `fecha_hora` a **menos de 10 minutos**
    de su `created_at`, y **ninguna** con desplazamiento de +3 h.
  - ⚠⚠ **PERO NO ERA COSMÉTICO: 5 filas quedaron guardadas 3 h ANTES de la realidad.** El usuario
    veía la hora mal y **la corregía a mano**, tecleando la hora argentina real — que se persistía
    como si fuera UTC. **La firma es inequívoca:** en esas 5 filas, la hora tecleada coincide con el
    reloj **ARGENTINO** del momento de carga dentro de **0 a 3 minutos** (el 2026-09-02 tecleó
    `18:59` con el reloj ART en `19:00`; el 2026-09-03 tecleó `18:30` con el reloj en `18:33`), y
    **con la hora UTC de `created_at` no coincide en ninguna**. Ver el ítem abierto de acá abajo.
  - **El fix (un solo archivo, un solo commit — y eso era el requisito, no una comodidad):**
    - **LECTURA, consulta nueva** — `nowLocal` pasó a `formatParaInputAR(new Date())`. El
      `setSeconds(0, 0)` se eliminó: el patrón del helper termina en `HH:mm`, **sin `ss`**, así que
      ya no hay segundos que recortar (solo existían porque `toISOString()` los emite).
    - **LECTURA, consulta existente** — `formatParaInputAR(consulta.fecha_hora)`, con el **string
      directo**, sin `new Date()` intermedio (nota técnica 18).
    - **ESCRITURA** — el payload ancla con `parseFechaHoraAR(values.fecha_hora).toISOString()`, más
      la guarda de `Invalid Date` con toast, ubicada **antes** de `setIsSubmitting(true)`.
    - **`todayStr`** (misma tanda, mismo archivo) — pasó a `formatFechaAR(new Date(), 'yyyy-MM-dd')`.
      Era "hoy" en UTC y se usa como `min` del input de fecha del próximo control: **entre las 21:00
      y las 00:00 ART apuntaba al día siguiente** y el input rechazaba la fecha de hoy.
  - ⚠ **Las tres puntas de `fecha_hora` fueron en el MISMO commit, y no es prolijidad:** convertir
    **solo la lectura** habría movido **todas** las consultas **−3 h** al abrir y guardar sin
    editar, en silencio. Es el escenario exacto que ya documentaba la **nota técnica 25** a partir
    del turnero — este es el segundo caso, y por eso la nota ahora cubre los dos.
  - **`proximo_turno_sugerido` NO se tocó: ya estaba correcto** en las dos puntas desde la migración
    041 (`formatFechaAR` para leer, `parseFechaHoraAR` para escribir), **en este mismo archivo, 70
    líneas más abajo**. Sirvió de **modelo** del fix. Conviven dos pares independientes en la misma
    pantalla — ver `CLAUDE.md` → nota técnica 25.
  - **Verificación:** `tsc --noEmit`, `npm run lint` y `npm run build` los tres en **exit 0**; el
    lint **se mantuvo en 0 problemas**.

- **⬜ DECIDIDO — 2026-09-04, POR EL MÉDICO: LAS 5 CONSULTAS CON LA HORA CORRIDA SE DEJAN COMO
  ESTÁN. NO SE CORRIGEN.**
  ⚠⚠ **Esto NO es un pendiente y NO es un olvido: es una decisión tomada, y se deja escrita
  justamente para que nadie la "arregle" dentro de seis meses creyendo que quedó a medias.** Quien
  vuelva por acá y quiera revertirla tiene que leer los cuatro ⚠ de abajo antes, sobre todo el de
  la selección fila por fila.
  Son las filas que el usuario corrigió a mano mientras el bug de zona de `fecha_hora` estaba vivo
  (ver el ítem resuelto de arriba). **El fix cortó la fuente; no reinterpretó lo viejo.**
  - **Alcance exacto: 5 filas de `public.consultas`** (sobre 38). Las otras **33 están bien**.
  - ⚠⚠ **EL MOTIVO QUE SOSTIENE LA DECISIÓN: las 5 están en `estado = 'finalizada'`.** Corregirlas
    es **escribir sobre historia clínica cerrada**: contra la **regla de negocio 1** (una consulta
    finalizada no se edita) y sobre documentación que la **Ley 26.529** obliga a conservar. Entre
    dejar un dato con 3 h de desfase y tocar una HC cerrada, **el médico eligió lo primero**. Por
    eso esto lo decidió él y no una limpieza de código.
  - ⚠ **Si se decide corregir, la selección tiene que ser EXPLÍCITA, fila por fila.** Un criterio
    automático del tipo *"diferencia contra `created_at` ≈ 3 h"* **confundiría una consulta
    legítimamente retroactiva con una corrompida**: la fila del **2026-06-18** es exactamente ese
    caso ambiguo —fecha antedatada a propósito, hora indistinguible de las demás—.
  - ⚠ **Las otras 33 filas NO se tocan.** Su instante es **correcto** y sumarles 3 h las rompería.
    Un `UPDATE` sin `WHERE` acotado convertiría **un problema de 5 filas en uno de 38**.
  - **Las 15 filas de `proximo_turno_sugerido` a las 00:00 UTC quedan AFUERA de este ítem:** son el
    artefacto ya asumido de la migración **041** (columna `DATE` → `timestamptz` **sin backfill**,
    decisión registrada en su propio ítem), no de este bug. Todas fueron creadas hasta el
    2026-08-17, la fecha de esa migración.
  - ⚠ **Efecto ya visible del fix, que puede leerse como regresión y no lo es:** esas 5 consultas
    **ahora MUESTRAN su hora real** — 3 h antes de la que el médico recuerda haber escrito. Es el
    valor que estaba guardado; hasta ahora se leía con el mismo desfase con que se había escrito, y
    por eso parecía correcto.

- **✅ RESUELTO (2026-09-04, PRs #121 y #122 / commits `44c1104` y `5b5986d`, sin migración) — los
  8 sitios que derivaban "hoy" o "ahora" en UTC.** Severidad BAJA a MEDIA. PREEXISTENTE. Comparten
  la raíz del bug de `fecha_hora` —calcular un día u hora de pared con `toISOString()`— pero son de
  **otro riesgo** (ver el ⚠ del final, que sigue siendo la razón por la que se pudieron hacer
  sueltos).
  - **Se cerraron en DOS tandas, no en una:** el PR #121 tomó **7** de los 8, y el octavo
    —`stats-cards.tsx`— quedó para el PR #122 **a propósito**, porque ahí el bug de zona convivía
    con **otros dos que no eran de zona** (ver el ítem siguiente).
  - **El helper que faltaba se agregó:** **`hoyAR()`** en `lib/utils/format-date.ts`, exactamente
    como este ítem recomendaba en su último ⚠ — en vez de repetir `formatFechaAR(new Date(), …)` en
    8 archivos. Regla de uso completa en `CLAUDE.md` → **nota técnica 41**.
  - ⚠ **Uno de los 8 NO se arregló con `hoyAR()`:** el nombre del archivo del PDF de consultas no
    deriva *hoy*, sino el día de un instante **ya guardado** (`consulta.fecha_hora`), así que va con
    `formatFechaAR(<instante>, 'yyyy-MM-dd')`. La distinción quedó escrita en la nota 41 porque es
    el error fácil al aplicar el helper.
  - **De yapa:** el `hoyStr` de `/certificados` se **izó fuera del `.map()`**, donde se recalculaba
    una vez **por certificado**; ahora se calcula una sola vez y las 50 filas de la página se
    comparan todas contra el mismo día aunque el render cruce la medianoche.
  - ⚠ **Dependencia nueva que conviene tener presente:** `hoyAR()` se evalúa **por request**, así
    que las rutas que lo usan tienen que seguir siendo **dinámicas (`ƒ`)**. Verificado en el build:
    `/dashboard`, `/certificados` y `/verificar/[codigo]` lo son. Si alguna se volviera estática, el
    "hoy" quedaría congelado en la fecha del deploy.
  - **Verificación:** `tsc --noEmit`, `npm run lint` y `npm run build` los tres en **exit 0**, en
    las dos tandas; el lint se mantuvo en **0 problemas**.

  **El relevamiento original, que se conserva porque documenta el impacto de cada sitio:**
  - **Los dos que más importan** — la fecha se **imprime en el PDF y se congela al emitir** (regla de
    negocio 5), así que **queda mal para siempre**. Entre las **21:00 y las 00:00 ART el documento se
    fecha MAÑANA**:
    - `components/pedidos/pedido-form.tsx:60` → `fecha_pedido`
    - `components/certificados/certificado-form.tsx:49` → `fecha_certificado`
  - **Los mismos dos campos, pero del lado del SERVIDOR — y ahí es peor:** son el fallback si el
    cliente no manda la fecha, y en **Vercel el runtime es UTC SIEMPRE**, no solo 3 h por día:
    - `app/api/pedidos/route.ts:136`
    - `app/api/certificados/route.ts:128`
  - `components/dashboard/stats-cards.tsx:7` → la ventana de **"Turnos Hoy"** queda **corrida 3 h**:
    incluye los turnos de 21:00–24:00 de ayer y excluye los de 21:00–24:00 de hoy.
  - Badge **"expirado"** adelantado 3 h (`valido_hasta < hoy`), **uno de ellos en la ruta pública
    del QR**:
    - `app/(app)/certificados/page.tsx:116`
    - `app/verificar/[codigo]/page.tsx:107`
  - `app/api/consultas/[id]/pdf/route.ts:79` → **nombre del archivo** PDF. Una consulta de las 22:00
    ART sale nombrada con la fecha del día siguiente. **Cosmético.**
  - ⚠ **Por qué NO son de la misma clase que el bug de `fecha_hora`, y por qué no entraron en esa
    tanda:** todos apuntan a columnas **`DATE`** (sin zona) o son **solo display**. **No hay un par
    lectura/escritura que pueda desincronizarse**, así que arreglarlos **no puede desplazar datos**
    y **no requieren la disciplina de "los dos lados en el mismo commit"**. Se pueden hacer sueltos.
  - ⚠ **El canon NO tiene hoy un helper de "hoy en AR".** La forma correcta con lo que hay es
    `formatFechaAR(new Date(), 'yyyy-MM-dd')`. Si se ataca esta familia, **conviene agregar el helper
    a `lib/utils/format-date.ts`** en vez de repetir esa expresión en 8 archivos — que es
    exactamente cómo nacieron los 6 duplicados que la **nota técnica 18** vino a unificar.
    *(Se hizo así: es `hoyAR()`.)*

- **✅ RESUELTO (2026-09-04, PR #122 / commit `5b5986d`, sin migración) — las tres ventanas
  temporales de las tarjetas del dashboard.** Un solo archivo,
  `src/components/dashboard/stats-cards.tsx` (función `getStats`).
  ⚠⚠ **Eran TRES bugs distintos y solo UNO era de zona**, así que cambiar el helper **no
  alcanzaba** — por eso este archivo quedó afuera del PR #121 aunque una de sus líneas figuraba en
  el relevamiento de los 8 sitios de arriba.
  - **"Turnos Hoy" — el de zona, y con DOS problemas encadenados.** El día se calculaba en UTC **y**
    los límites eran timestamps **sin offset**, que Postgres interpreta en la zona de la sesión
    (UTC). La ventana efectiva iba de **ayer 21:00 a hoy 20:59 AR**: contaba los turnos nocturnos de
    ayer y no los de esta noche. ⚠ **Poner `hoyAR()` a secas habría arreglado solo la mitad** —el
    día— y dejado los límites en UTC; hay que construir **instantes**. Es la lección que quedó en
    `CLAUDE.md` → **nota técnica 41**. De paso el `.lte(…T23:59:59)` pasó a `.lt(<día siguiente>)`:
    el `lte` perdía el último segundo y un turno a las **23:59:30** no se contaba.
  - **"Turnos esta semana" — ⚠ NO era de zona, era de LÓGICA.** Dos cosas, y la segunda es la
    grave:
    - **(a)** `new Date()` + `setDate(...)` **conservaba la hora actual**, así que la semana
      arrancaba el lunes **a la hora en que se abría el dashboard**. Un turno del lunes 09:00 se
      contaba a las 08:00 y **dejaba de contarse a las 15:00** — el mismo turno, el mismo día.
    - **(b)** ⚠⚠ **el DOMINGO contaba la semana SIGUIENTE.** `getDay()` devuelve **0** el domingo,
      así que `getDate() - 0 + 1` daba **mañana** y la ventana empezaba **en el futuro**: la
      tarjeta mostraba los turnos ya agendados para la semana entrante en vez de los de la semana
      que estaba cerrando. Hoy es criterio **ISO** (lunes a domingo, el domingo pertenece a la
      semana que **termina**), con el token `i` de date-fns y anclado a la medianoche AR.
  - **"Consultas este mes" — corrimiento chico en el caso normal, MES ENTERO en el borde.** El
    `new Date(y, m, 1)` daba la medianoche del **runtime**, así que el mes arrancaba a las **21:00
    del último día del mes anterior**. Eso son 3 horas de más casi siempre — pero el **último día
    del mes a las 22:00 ART** el runtime UTC ya cree que empezó el mes siguiente, y entonces la
    tarjeta **pasaba de mostrar el mes completo a mostrar la última hora**. Se recuperaba sola al
    día siguiente, que es exactamente por qué un bug así sobrevive: parece un error de carga.
  - **No se tocó** la query de pacientes (solo `count`, sin fechas) ni ningún otro componente del
    dashboard.
  - **Verificación:** las ventanas viejas y nuevas se **midieron** reproduciendo ambos cálculos con
    `TZ=UTC` sobre cuatro instantes de prueba, no se estimaron. `tsc`, `lint` y `build` en **0**.

- **✅ RESUELTO (2026-09-04, PR #120 / commit `82a489c`, sin migración) — el PATCH del turnero
  descartaba la mitad del payload en silencio.** Bug VIVO. PREEXISTENTE. `turno-form.tsx` mandaba
  por PATCH el objeto completo del formulario (10 claves), pero `PATCH /api/turnero/[id]` valida con
  **`turnoUpdateWithDatesSchema`**, que **no declaraba `paciente_id`, `categoria` ni
  `paciente_nombre_libre`** — y es un `z.object` **sin `.passthrough()`**, así que Zod los **borraba**
  antes del `.update()`. **Cambiar el paciente o la categoría de un turno existente NO HACÍA NADA** y
  el toast decía *"Turno actualizado"*: sin error, sin 400, sin log.
  - **Los tres campos ahora están declarados**, `optional` y **sin `.default()`** (un default acá se
    inyectaría en todo PATCH que no lo mande —drag/resize incluido— y pisaría el valor guardado).
  - ⚠⚠ **`origen` y `consulta_id` SIGUEN AFUERA, y NO es el mismo olvido: es deliberado.** Son
    campos de **sistema**, sin ningún input en el formulario. `origen` editable **mentiría sobre la
    procedencia** del turno, y `consulta_id` editable rompería el índice único parcial
    **`turnos_consulta_id_unico`** (migración 038, un turno por consulta). Detalle en `CLAUDE.md` →
    *Estado de desarrollo* → la serie de PRs #120–#123.
  - **Entraron en la misma tanda, porque el bug las destapó:** la **validación de tenant** del
    `paciente_id` (helper nuevo `lib/pacientes/verificar-paciente.ts` — `CLAUDE.md` → **nota técnica
    42**), el **cruce categoría/paciente** con valores efectivos (un `turno_medico` sin paciente
    ahora da **400** en vez de reventar contra la CHECK y salir como 500), el chequeo de **paciente
    archivado** —que el turnero era el único de su familia en no tener, **regla de negocio 9**— y el
    cambio de `undefined` a **`null`** al limpiar los campos de paciente en el formulario (ver la
    convención de `JSON.stringify` en `CLAUDE.md` → *Convenciones de código*).
  - ⚠ **Sin backfill:** las **21 filas** viejas con `paciente_nombre_libre = ''` quedan como están.
    La normalización a `NULL` corta la fuente, no reinterpreta lo guardado.

- **✅ RESUELTO (2026-09-04, PR #120 / commit `82a489c`) — `turnoUpdateSchema` no tenía
  consumidores: se BORRÓ.** Se decidió antes de tocar el ítem de arriba, como este ítem
  recomendaba.
  - ⚠⚠ **Y "arreglarlo" en vez de borrarlo habría sido un bug PEOR — vale dejarlo escrito, porque
    era el camino que parecía obvio.** Era `turnoBaseSchema.partial()`, y `.partial()` hace los
    campos opcionales pero **NO elimina sus `.default()`**: los de `estado`, `categoria` y `origen`
    se habrían inyectado en **cada PATCH** que no los mandara —drag y resize incluidos— **pisando
    los valores guardados** con `'pendiente'`, `'turno_medico'` y `'manual'`. O sea que el schema
    que parecía la solución al ítem de arriba habría convertido un PATCH mudo en un PATCH que
    **corrompe**. El comentario de `turnoUpdateWithDatesSchema` ya advertía justamente eso, y tener
    las dos formas conviviendo **invitaba a usar la incorrecta**.
  - La fila correspondiente de la tabla de `CLAUDE.md` → **nota técnica 39** quedó actualizada:
    `turnoBaseSchema` **sigue exportado** pero hoy **no tiene ninguna derivación viva**.

- **⬜ ABIERTO (anotado 2026-09-04) — `/turnero?paciente_id={id}` es un link muerto.** Lo emite
  `app/(app)/pacientes/[id]/page.tsx:265` ("Ver turnos"), pero `app/(app)/turnero/page.tsx` **no lee
  `searchParams`**: el filtro por paciente **nunca se aplicó**. El botón navega a la agenda completa.

- **✅ HECHO (2026-09-04, commit `21a345b`, sin migración) — alta rápida de paciente desde el modal
  del turno.** ⚠ **No era un bug: es una funcionalidad nueva**, y se anota acá para que quede el
  registro de qué se tocó y por qué.
  - **Qué resuelve:** cuando el buscador del turnero no encontraba al paciente, el usuario tenía que
    **abandonar el modal**, ir a `/pacientes/nuevo`, dar de alta y volver a empezar el turno desde
    cero. Ahora lo da de alta ahí mismo con **5 campos** y vuelve al formulario del turno con el
    paciente **ya seleccionado**. ⚠ **El alta y el turno siguen siendo dos acciones separadas**: no
    se crean juntos, el turno se agenda en un segundo paso.
  - **Tres archivos — uno nuevo, dos modificados. El endpoint NO necesitó cambios** (`POST
    /api/pacientes` ya validaba, resolvía el tenant, exigía `editar_pacientes` y devolvía la fila
    completa con 201):
    - **NUEVO** `components/turnero/alta-rapida-paciente.tsx` — el formulario de 5 campos. ⚠ **No
      es un Dialog** y **no reusa `PatientForm`** (que está acoplado a su página: hace `router.push`
      al guardar y arrastra el catálogo de obras sociales, que acá no se usa).
    - `components/turnero/turno-form.tsx` — el intercambio de vista, el botón en el estado vacío del
      dropdown y el handler de vuelta.
    - `lib/validations/paciente.schema.ts` — se extrajo `pacienteBaseObject` y se sumó
      `pacienteAltaRapidaSchema`, derivado con `.pick()` para **no duplicar** las reglas del DNI,
      del nombre y de la fecha de nacimiento.
  - **El detalle vive en `CLAUDE.md`, no acá** — no se repite: **regla de negocio 14** (los 5
    campos, el teléfono obligatorio solo en el cliente, `sexo` sin preselección, las tres ramas del
    choque de DNI), **nota técnica 39** (la trampa de `.pick()` en Zod 4, que es lo más
    reutilizable de la tanda) y **nota técnica 40** (por qué es un intercambio de vista y no un
    `Dialog` anidado).
  - **Verificación:** `tsc --noEmit`, `npm run lint` y `npm run build` los tres en **exit 0**, con
    el lint **mantenido en 0 problemas**. ⚠ **El build era la prueba que importaba**, no el `tsc`:
    ver la nota técnica 39.

- **⬜ ABIERTO (anotado 2026-09-04, al implementar el alta rápida) — el asistente SIN `ver_pacientes`
  no tiene punto de entrada al alta rápida… ni puede crear un turno médico. Severidad MEDIA.
  LATENTE (hoy nadie está en esa configuración).**
  - **El botón "Dar de alta" vive en el estado vacío del dropdown** del buscador, al que solo se
    llega si la búsqueda **funcionó** y no encontró a nadie.
  - ⚠ **Un asistente sin `ver_pacientes` recibe 403 del `GET /api/pacientes`**, y el `catch` del
    efecto de búsqueda **cierra el dropdown a propósito** —para que un 403 no se lea como "no
    existe", que fue un fix deliberado de 2026-08-21—. Como el dropdown no se abre, **el estado
    vacío NUNCA se renderiza y el botón es invisible justo para ese perfil**. ⚠ Ese `catch` **no
    hay que "arreglarlo"**: hace lo correcto.
  - ⚠⚠ **Y el problema real es anterior y más grande: ese asistente hoy no puede crear NINGÚN turno
    médico.** Sin poder buscar no obtiene un `paciente_id`, y lo rechazan **las dos capas** — el
    `superRefine` de `turnoSchema` y la CHECK `check_paciente_id_required_for_turno_medico`. Queda
    **sin salida**, con `gestionar_turnos` y todo. El alta rápida **no lo empeora**; lo deja igual.
  - **Hoy es LATENTE, no activo** (verificado contra la base al relevar): los **3 asistentes con
    `gestionar_turnos` tienen también `ver_pacientes` y `editar_pacientes`**. Pero los 12 permisos
    son **independientes** y la combinación se arma con dos clics en `/perfil`.
  - **Resolverlo requiere un punto de entrada FUERA del dropdown** —el botón no puede colgar de una
    búsqueda que ese usuario no puede hacer—, y eso es **una decisión de diseño aparte**: dónde va,
    y si tiene sentido que alguien dé de alta un paciente sin poder ver la lista de pacientes. No se
    resolvió en la tanda del alta rápida a propósito.

### Esquema sin migración fuente (reproducibilidad)
- **✅ RESUELTO (migración 030, 2026-07-23).** `consultas`, `notificaciones`, las columnas de
  Bloque 4 de `turnos` (`categoria/origen/consulta_id` + sus 3 CHECK) y
  `profiles.titulo/matriculas/logo_url` ya tienen su `CREATE` versionado en
  `supabase/migrations/`. La migración es idempotente (no cambió nada contra la base actual) y
  crea los objetos en un entorno nuevo.
- **✅ RESUELTO (2026-08-22) — Consolidación de baseline de migraciones.** La secuencia NO era
  ejecutable desde una base vacía: **SEIS** migraciones —**013, 014, 015, 022, 025 y 029**—
  referencian **DOS** tablas que recién se crean en la **030** (`public.consultas` en las seis,
  `public.notificaciones` en la 029), así que correr el set desde cero fallaba en la **013**, en
  `ALTER TABLE public.consultas ENABLE ROW LEVEL SECURITY`.
  ⚠ **Este ítem decía CINCO migraciones y UNA tabla. Era falso** — el mismo error estaba en
  `CLAUDE.md` → nota 6 y en `schema.sql`. Los tres se corrigieron el 2026-08-23.
  **Qué se hizo:** se generó **`supabase/migrations/000_baseline.sql`**, un archivo único que
  recrea el esquema completo (21 tablas, 4 ENUM, 12 funciones, 15 triggers, 72 políticas, 78
  índices, 2 buckets y el catálogo), **leyendo la base de producción** — no transcribiendo las
  migraciones, que es lo que venía produciendo drift. Las 49 migraciones se archivaron **sin
  editar** en `supabase/migrations/_historico/`, con un README que explica el corte, y los 26
  `MIGRACION-*.sql` de la raíz se movieron a `_historico/_copias-ejecutables/`.
  ⚠ **Queda pendiente VERIFICARLO — ver el ítem de abajo. No está cerrado hasta eso.**

- **⚠⚠ PENDIENTE — Verificar el baseline. NUNCA SE EJECUTÓ CONTRA NINGUNA BASE.**
  Está comparado objeto por objeto contra producción con **cero diferencias**, pero **comparar
  no es verificar**: ese diff prueba que los objetos están y se llaman igual, **no** que el
  archivo corra ni que haga lo mismo.

  **Tarea, en este orden y sin saltear:**

  1. **Crear un proyecto Supabase nuevo y vacío** (plan free alcanza) y correr
     `supabase/migrations/000_baseline.sql` entero **como `postgres`** (SQL Editor del
     dashboard). Anotar cualquier error y en qué statement cae.
     ⚠ El candidato más probable a fallar por permisos es el trigger sobre **`auth.users`**
     (`on_auth_user_created`, §10): necesita privilegios de `postgres`. Si falla ése, el
     registro de usuarios queda roto de una forma poco obvia — el alta funciona pero no se
     crea la fila en `profiles`.
  2. **Correrlo una SEGUNDA VEZ seguida**, sin tocar nada. Tiene que terminar sin errores: es
     la prueba de la idempotencia (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP … IF EXISTS` +
     `CREATE`, `ON CONFLICT DO NOTHING`, bloques `DO`).
  3. **Comparar AUTOMÁTICAMENTE el catálogo de las dos bases** —la nueva y producción—:
     correr en las dos la misma batería de consultas y mandar las dos salidas a `diff`.
     Tiene que incluir, sí o sí:
     - las **expresiones CRUDAS** de las políticas: `pg_policies.qual` y `.with_check`;
     - las **definiciones CRUDAS** de las funciones: `pg_get_functiondef(oid)`;
     - columnas con tipo, nulabilidad y default (`pg_attribute` + `pg_attrdef`), constraints
       (`pg_get_constraintdef`), índices (`pg_get_indexdef`), triggers (`pg_get_triggerdef`),
       buckets, publicación de Realtime y `relreplident`.
     Postgres normaliza las dos bases igual, así que **si las expresiones son semánticamente
     equivalentes el texto reconstruido sale idéntico y el diff da vacío**.
     ⚠ **SIN LEER NADA A OJO.** Leer es exactamente lo que no detecta el riesgo de abajo.
     ⚠ **Diferencia esperada y única:** `recetas.fecha_vencimiento`. Producción tiene un
     default que **no se puede reproducir por DDL** (ver el ítem de drift más abajo); el
     baseline deja la columna sin default. Cualquier **otra** diferencia es un bug del
     baseline.
  4. **Smoke test funcional** sobre la base nueva: registrar un médico (prueba el trigger de
     `auth.users`), crear un asistente y vincularlo, darle `ver_turnos` **sin**
     `gestionar_turnos` y confirmar que **lee la agenda pero no escribe**, y emitir un pedido
     de punta a punta. Esto es lo único que prueba **comportamiento** de RLS: el MCP de solo
     lectura **bypassa las políticas** y no sirve para esto (ver `CLAUDE.md` → *Acceso directo
     a la base*).

  **⚠ RIESGO MIENTRAS TANTO — por qué esto no es un trámite.**
  El peligro real está en el **§8, las políticas**. Postgres **normaliza y reescribe** las
  expresiones de RLS al guardarlas: `pg_policies.qual` no devuelve lo que escribió el autor,
  devuelve lo que el parser reconstruyó. El baseline copió ese texto reconstruido y **lo
  reformateó** (saltos de línea, indentación, algún paréntesis redundante quitado para que se
  lea). **Si en alguna de las 72 políticas ese reformateo corrió la precedencia de un `AND`
  frente a un `OR`, NADA LO DELATA: la política existe, se llama igual, pasa cualquier diff de
  nombres… y AUTORIZA DISTINTO.** Un cambio de precedencia **no se detecta leyendo**.
  En este esquema eso significa un asistente llegando a datos clínicos que no le corresponden
  —o el caso opuesto, una app que "no anda" por permisos y se depura durante horas contra el
  lugar equivocado—. Las de mayor riesgo son las que mezclan `AND` con `OR`: `turnos_select`,
  `bloqueos_select`, `consultas_delete`, `consultas_update`, `mensajes_ver`, `mensajes_borrar`,
  `profiles_select` y las dos de `documentos_objects_*`. **El paso 3 lo detecta en un `diff`;
  ningún otro método lo detecta.**
  Riesgos menores: que el archivo directamente no corra (se descubre en el paso 1 y se arregla
  en minutos — el problema es descubrirlo durante una restauración de urgencia), y la **falsa
  sensación de reproducibilidad**: el proyecto pasó de *"sabemos que la secuencia no corre"* a
  *"creemos que el baseline corre"*, que es peor, porque el problema deja de estar a la vista.

  **Hasta que los cuatro pasos estén hechos, un entorno levantado con este baseline NO debe
  considerarse equivalente a producción.**
  - **⚠ CASO TESTIGO (2026-08-20) — el costo de esta deuda ya se pagó una vez, en horas de
    diagnóstico sobre un problema que no existía.**
    La migración **001** siembra 13 obras sociales, la última `'Particular / Sin obra social'`. En la
    base de **producción** esa fila **no existía**: el catálogo tenía los ids **1..12 y 14**, con el
    **13 hueco**. **Ninguna migración la borraba** — fue eliminada **a mano sobre la base**, sin
    dejar registro en el historial.
    **La consecuencia no fue un bug de la app, fue un bug de la documentación.** `PENDIENTES.md` y
    `schema.sql` describieron durante meses una **ambigüedad activa** entre esa fila y la opción
    homónima del formulario de pacientes. En la base viva esa ambigüedad ya no existía. Un
    diagnóstico hecho **sólo contra el repo** la dio por vigente, y hubo que corregirlo contrastando
    contra la base.
    **La lección, que es lo que este ítem viene a dejar asentado: leer el disco NO alcanza cuando la
    base pudo haber divergido.** Todo diagnóstico sobre **estado de datos o de esquema** —qué filas
    hay, qué constraints rigen, qué políticas están activas— tiene que **contrastar el repo contra la
    base viva** antes de concluir. Las migraciones dicen lo que se *pretendió* aplicar; sólo la base
    dice lo que *rige*.
    Es **exactamente** el tipo de divergencia que la consolidación del baseline viene a eliminar: con
    un baseline aplicable desde cero, "lo que dicen las migraciones" y "lo que hay en la base" dejan
    de poder separarse en silencio.

  - **⚠ LA CUENTA DE CASOS DE DRIFT: son CUATRO, no dos.** Este ítem decía "ya ocurrió al menos dos
    veces". Al generar el baseline leyendo la base aparecieron dos más. Los cuatro, en orden de
    descubrimiento:
    1. **La fila `'Particular / Sin obra social'` borrada del catálogo** — el caso testigo de acá
       arriba. Versionado a posteriori por la migración **045**.
    2. **El drift de RLS que corrigió la migración 029** — las políticas de la base habían sido
       editadas a mano hacia versiones **más permisivas** que las migraciones fuente. El más grave:
       un asistente podía **borrar historias clínicas** que la Ley 26.529 obliga a conservar.
    3. **Cuatro políticas movidas a `authenticated` a mano** — `evoluciones_insert`,
       `difusion_insert`, `difusion_update` y `difusion_delete`. Nacieron sin cláusula `TO` en las
       migraciones **004** y **008**, o sea en `{public}`; hoy están en `authenticated` en la base.
       La **042**, que fue la que barrió el proyecto normalizando roles, **las salteó
       explícitamente** porque al escribirla ya estaban normalizadas — su encabezado las llama
       *"4 que se normalizaron A MANO, fuera de toda migración, y que solo se descubren mirando la
       base"*. **Un entorno construido con las migraciones las habría dejado alcanzables por
       `anon`.** ✅ **Cerrado:** el baseline las fija en `authenticated`, con el comentario que
       explica por qué ninguna migración las puso ahí. *(Alcance real: no habría sido explotable de
       inmediato — las cuatro cuelgan de `get_medico_id()`, que para un usuario sin sesión devuelve
       NULL y hace fallar la comparación. Era defensa en profundidad rota, no una puerta abierta.)*
    4. **⚠ `recetas.fecha_vencimiento` tiene un DEFAULT que NO SE PUEDE REPRODUCIR.** El único de
       los cuatro que **no tiene arreglo**. Ver el ítem propio más abajo.
- **✅ RESUELTO (2026-07-24) — desalineación 030 ↔ base en ÍNDICES.** El archivo de la
  migración 030 había quedado con los índices de una versión previa (nombres
  `idx_consultas_paciente`/`idx_consultas_medico`, sin el de `fecha_hora`, y sin ninguno de
  `notificaciones`), porque la versión que se ejecutó fue una corregida a mano. Se **alineó el
  archivo** con lo realmente aplicado: ahora crea los 6 índices explícitos con los nombres y
  definiciones reales (`consultas_{paciente_id,medico_id,fecha_hora}_idx` y
  `idx_notificaciones_{medico,leida,created}`), verificados contra `pg_indexes`. Confirmado
  contra la base: **no hay índices duplicados**; son exactamente 8 contando los dos `*_pkey`.
- **⚠ PENDIENTE (descubierto 2026-08-22) — `recetas.fecha_vencimiento`: un DEFAULT que no se
  puede reproducir en ningún entorno nuevo.** Cuarto caso de drift, y el único irreparable.
  - **Qué hay en la base:** `DEFAULT (fecha_receta + '30 days'::interval)`, o sea un default que
    **referencia otra columna de la misma fila**. Verificado en el árbol de expresión
    (`pg_attrdef.adbin` trae un nodo `VAR :varattno 10`), no es una impresión engañosa de
    `pg_get_expr`.
  - **Por qué no tiene arreglo:** Postgres **no permite crear eso**. `ALTER TABLE … SET DEFAULT`
    con una referencia a columna falla con *"cannot use column reference in DEFAULT expression"*.
    **Ni el baseline, ni `schema.sql`, ni una migración futura pueden reproducirlo.** Cualquier
    entorno nuevo va a diferir de producción en este punto, se use lo que se use.
  - **Es drift:** la migración **009** crea la columna **sin default alguno**. No hay registro de
    cómo llegó ahí.
  - **Hoy es INOCUO:** la emisión de recetas está **bloqueada por ANMAT** (regla de negocio 7),
    nadie inserta filas en esa tabla y el default nunca se evalúa. **No hay nada que hacer ahora.**
  - **⚠ Qué hay que decidir cuando se habilite la emisión de recetas** — las tres cosas son la
    misma tarea, y `recetas` es hoy la única de las tres tablas de documentos que las tiene todas
    pendientes:
    1. Qué pasa con este default: replicar la intención con un trigger `BEFORE INSERT`, dejarlo
       sin default y calcularlo en la app, o alinear producción con el baseline (dropearlo).
       ⚠ **No** poner `CURRENT_DATE + 30 days`: no es equivalente — difiere en cuanto se inserte
       una receta con `fecha_receta` explícita distinta de hoy.
    2. Agregar **`emisor_snapshot JSONB`** (regla de negocio 11). Verificado contra la base:
       `pedidos` y `certificados` la tienen, `recetas` **no**.
    3. Agregar **`codigo_verificacion`** con su UNIQUE y su default, o sea el QR de
       `/verificar/[codigo]` (regla de negocio 5). Verificado: `recetas` **no lo tiene**, y
       `verificar_documento()` **solo cubre certificados y pedidos**.
  - Documentado en `CLAUDE.md` → nota técnica 31 y en el `⚠` de la tabla `recetas` de
    `schema.sql`.

- **✅ RESUELTO (tanda 1A, 2026-07-30) — Migración vacía eliminada.**
  `supabase/migrations/20260326204733_fix_rls_recursion.sql` (**0 bytes**, ya inexistente) se **borró del
  historial**. Era un no-op: se creó con `supabase migration new` (es la única con nombre en
  formato timestamp del CLI) y nunca se completó; su intención —recursión RLS en `profiles`— ya
  está cubierta por la `014` + `019`/`021`. Borrar un archivo vacío **no puede alterar el
  esquema**: no se ejecutó nada contra la base ni se tocó ninguna otra migración. El único efecto
  posible es cosmético —si en su momento se aplicó con el CLI, quedaría una fila huérfana en
  `supabase_migrations.schema_migrations` que `supabase migration repair` limpia—, irrelevante
  mientras la secuencia siga sin ser ejecutable desde cero (ver el ítem de baseline arriba).
  ⚠ **La frase final de este ítem quedó vieja y se corrigió (2026-08-23):** decía que *"el
  directorio queda solo con las migraciones numeradas `001` → `031`"*. Hoy
  `supabase/migrations/` contiene **`000_baseline.sql` y `_historico/`**, y las 49 migraciones
  numeradas —que llegan hasta la **047**, no la 031— viven adentro de `_historico/`.

### Desajustes tipo TypeScript ↔ esquema DB
- **✅ RESUELTOS (2026-07-23).** Los cinco desajustes vigentes se corrigieron:
  `Certificado.tipo` → `CertificadoTipo | null` (cascada: la prop `tipo` de
  `CertificadoPDFProps` en `certificado-template.tsx` pasó a `string | null`);
  `TurnoAuditLog.accion` perdió el `| string` (el trigger `log_turno_cambio` solo emite los 4
  literales); los joins `remitente/destinatario.role` de `types/mensaje.ts` usan `UserRole`;
  se creó la interface `MensajeLectura` (refleja la **proyección** del join —`user_id`,
  `leido_at`—, no la tabla completa, porque el select embebido no trae `mensaje_id` y el
  update optimista de `bandeja.tsx` construye objetos con solo esos dos campos); y se corrigió
  el comentario de `HistoriaClinica.proximo_control` a "ISO timestamptz".
- ~~**`TurnoEstado` incluye `'pendiente_confirmar'`** que no existiría en el ENUM.~~
  **✅ FALSO DESAJUSTE (verificado 2026-07-22):** el ENUM `turno_estado` de la base **sí**
  tiene 7 valores e incluye `'pendiente_confirmar'`. El código (`types/turno.ts`,
  `turno.schema.ts`) está alineado con la base. `schema.sql` corregido para reflejarlo.

### Limpieza de código muerto
- **✅ RESUELTO (2026-07-23) — 16 archivos eliminados.** Los **11** componentes stub sin
  imports (`turnero/turno-card`, `pacientes/{patient-tabs, evolucion-charts}`,
  `dashboard/weekly-calendar`, `shared/{role-guard, loading-spinner, file-preview,
  confirm-dialog, error-boundary}`, `difusion/{post-editor, send-modal}`), los **4** hooks
  stub (`use-auth`, `use-pacientes`, `use-role`, `use-turnos`) y el **barrel redundante**
  `src/types/supabase.ts` (0 consumidores; `types/index.ts` es el barrel completo).
  `use-view-mode.ts` se conservó (tiene lógica real).
- **✅ RESUELTO (tanda 1A, 2026-07-30) — los 2 utils stub que habían sobrevivido a esa limpieza.**
  La tanda de reproducibilidad barrió componentes y hooks, pero **no** `src/lib/utils/`, donde
  quedaban dos archivos con `export {};` y **cero consumidores**:
  `src/lib/utils/calcular-imc.ts` se **borró** (el IMC ya se calcula inline en
  `consulta-detail.tsx:252-257`) y `src/lib/utils/format-date.ts` se **reutilizó** como casa del
  helper `formatFechaAR` (ver el fix de zona horaria en "Bugs menores detectados").
- **✅ RESUELTO (2026-08-20) — el stub `src/constants/obra-sociales.ts`.** ⚠ **Este archivo
  desmentía la línea de abajo:** su contenido íntegro era `export {};` y tenía **cero
  importadores**, así que los stubs que quedaban no eran uno sino **dos**. Sobrevivió a las dos
  limpiezas anteriores porque aquéllas barrieron componentes, hooks y `src/lib/utils/`, pero no
  `src/constants/`. Se **eliminó**, y con él la mención de la línea de `/constants` en `CLAUDE.md` →
  Estructura de carpetas, que lo listaba como si tuviera contenido.
- **✅ RESUELTO (2026-08-20) — el tipo `ConsultaConRelaciones` (`types/consulta.ts`).** Declaraba
  una `Consulta` con un `paciente?` embebido (nombre, DNI, fecha de nacimiento, obra social y
  afiliado) y tenía **cero consumidores** en toda la app; la única otra aparición era el comentario
  del barrel. Se eliminó el tipo, la mención del barrel y las **dos** de `CLAUDE.md` (el Mapa de
  tipos y el bloque de advertencia sobre proyecciones de joins, que lo usaba de caso testigo).
- **✅ RESUELTO (2026-08-20) — prop muerta en la página de historia clínica.**
  `(app)/pacientes/[id]/historia/page.tsx` construía una prop `paciente` con **cinco** campos
  —incluida una llamada a `resolverObraSocial` con su aserción de tipo— pero `HistoriaClinicaView`
  **solo lee `nombre_completo`**, y sus hijos reciben `pacienteId`, no el objeto. Se recortaron los
  4 campos muertos, la llamada al helper, la aserción, y el `.select()`, que pasó de 8 columnas más
  el join `obras_sociales(nombre)` a **`'id, nombre_completo, archivado_at'`**.
- **✅ RESUELTO (2026-08-25) — dos símbolos exportados sin consumidores.** La tanda del barrido
  eliminó, además de la columna `turnos.color` (ver Bloque C):
  - **`colorHexSchema`** (`lib/validations/shared.ts`), con su comentario y su separador de
    sección. Su **único** consumidor era el schema de turnos, así que quedó huérfano en el mismo
    momento en que se sacó el campo `color`. Se borró **en la misma tanda**, no "para después".
  - **`CERTIFICADO_TIPO_LABELS`** (`lib/validations/pedido.schema.ts`), con **cero importadores**
    en todo el repositorio. ⚠ **La copia privada `TIPO_LABELS` de la plantilla PDF NO se tocó** —
    es la viva. Detalle y la divergencia latente entre las dos, en Bloque C.
- **Queda 1 stub, a propósito:** `src/lib/pdf/receta-template.tsx`. Se **mantuvo** como
  marcador del template de recetas, bloqueado por ANMAT pero a implementar cuando se
  certifique. Eliminarlo o implementarlo cuando se desbloquee la funcionalidad.
  ⚠ Ahora **sí** es el único: el conteo de esta línea era incorrecto hasta que se borró
  `src/constants/obra-sociales.ts` (ver arriba).
- **✅ RESUELTO (tanda 1A, 2026-07-30) — `src/app/page.tsx` era la plantilla de
  `create-next-app`.** Se reemplazó el "Get started by editing…" (logo de Next, enlaces a
  `vercel.com`/`nextjs.org`) por un Server Component mínimo que hace `redirect('/dashboard')` con
  `redirect` de `next/navigation`, siguiendo el patrón ya establecido en `onboarding/page.tsx` y
  `(app)/layout.tsx`; el guard de `src/proxy.ts` y el de `(app)/layout.tsx` resuelven el resto
  (con sesión → dashboard, sin sesión → login). Se borraron además los **5 SVG** de la plantilla
  que quedaban huérfanos —`public/{next,vercel,file,globe,window}.svg`—: los tres últimos ya no
  tenían **ninguna** referencia y los dos primeros los usaba solo la página reemplazada, así que
  `public/` quedó vacío (el favicon vive en `src/app/favicon.ico`, no ahí). Nota: `/` sigue
  figurando como **ruta estática** en el build —Next materializa el redirect en build time—, pero
  en la práctica el middleware intercepta antes.
- **✅ DECISIÓN TOMADA (2026-07-30) — Recharts SE CONSERVA. No proponer desinstalarla.**
  ➜ **Actualización 2026-12-14:** ya tiene un consumidor real, el gráfico de `/estadisticas`.
  Lo que sigue describe el estado anterior.
  `package.json:39` (`"recharts": "^3.8.1"`) hoy tiene **cero** imports en `src/` —su único
  consumidor era `pacientes/evolucion-charts.tsx`, uno de los 11 stubs eliminados en la tanda de
  reproducibilidad—, pero eso es un **hecho, no un problema a resolver**: queda **reservada a
  propósito** para los **gráficos de evolución de la historia clínica**, previstos para una
  versión futura (**v1.2 / 2.0**, junto con recetas cuando se destrabe ANMAT). Los tokens
  `--chart-1…5` de `globals.css` ya están definidos para eso (ver `DESIGN.md` → Charts).
  ⚠ **No reabrir la decisión en futuras tandas de limpieza:** aparece como dependencia sin usar en
  cualquier barrido de código muerto, y la respuesta ya está tomada.
  ⚠ **Advertencia técnica que sigue vigente para la CSP:** cuando esos gráficos se implementen,
  Recharts fija atributos `style=""` **inline**, así que **cementa `style-src 'unsafe-inline'`**
  (ver Bloque B → CSP). Hoy esa directiva ya es irreductible por Radix/Sonner/FullCalendar
  (`CLAUDE.md` → nota técnica 17), pero tenerlo presente antes de tocar la CSP de estilos.

### Lint preexistente (deuda técnica — amerita tanda propia)

> ⚠ **Corrección (2026-07-30):** la versión anterior de este ítem decía que el lint preexistente
> se reducía a **dos archivos** (`consulta-detail.tsx` y `consulta-template.tsx`) y atribuía un
> `@typescript-eslint/no-explicit-any` a `src/lib/pdf/consulta-template.tsx`. **Ambas cosas eran
> falsas** y quedaron verificadas en el diagnóstico de la tanda 1A: el lint del proyecto tenía
> **96 problemas en 34 archivos**, y `consulta-template.tsx` **no tiene ni un `any`** (sus únicos
> problemas eran los warnings de alt-text, ya resueltos). No es un ítem menor de dos archivos:
> es una **tanda dedicada**.

- **✅ RESUELTO PARCIALMENTE (tanda 1A, 2026-07-30) — 96 → 75 problemas (−21).** Se limpió solo
  lo acotado y seguro, sin tocar el resto:
  - **8 `jsx-a11y/alt-text`** en los tres templates PDF (`consulta-template.tsx:255,280`,
    `certificado-template.tsx:352,448,459`, `pedido-template.tsx:313,402,413`) eran **falsos
    positivos**: ese `<Image>` es de **`@react-pdf/renderer`**, no `next/image` ni un `<img>` del
    DOM —renderiza a un PDF, que no tiene árbol de accesibilidad HTML— y sus `ImageProps` **no
    incluyen `alt`**, así que agregarla rompería `tsc`. Se resolvió con un **override acotado** en
    `eslint.config.mjs` que apaga la regla **solo para `src/lib/pdf/**`** (no globalmente),
    con el porqué comentado en el propio archivo. **No agregar `alt` a esos `<Image>`.**
  - **12 `no-unused-vars`** (imports y variables muertas de un renglón) en `login/page.tsx`,
    `verificar/[codigo]/page.tsx`, `certificado-pdf.tsx`, `perfil-form.tsx`, `signature-pad.tsx`,
    `bandeja.tsx`, `hilo-modal.tsx`, `turno.schema.ts`, `calendar-view.tsx` y `turno-form.tsx`.
  - **1 `no-explicit-any`**: el `catch (err: any)` de `consulta-detail.tsx:325` pasó a
    `catch (err)` con narrowing por `instanceof Error`.
  - `tsc`, `build` y `lint` pasan, y la comparación programática antes/después confirma **cero
    problemas nuevos** introducidos.
- **✅ RESUELTO (tanda L1, 2026-08-03) — 73 → 54 problemas (−19). Los `catch (error: any)` de los
  Route Handlers.** Primera tanda del plan por niveles de riesgo: **solo lo mecánico y sin efecto
  observable**. Se convirtieron los **17** `catch` con `any` bajo `src/app/api/**`, en dos patrones:
  - **15 → `catch (error)`** (solo la firma; el cuerpo quedó **intacto**). **Sin `instanceof Error`
    ni narrowing:** los 15 pasan la variable entera a `console.error(...)`, que acepta `unknown` sin
    quejarse. Agregar narrowing habría sido ruido — el diagnóstico verificó que **ninguno** de los 17
    lee `.message`, `.code` ni `.status`.
  - **2 → `catch {`** (optional catch binding), en `api/consultas/[id]/route.ts` `:57` y `:237`, los
    únicos que **no usaban** la variable. Esos dos disparaban **dos reglas en la misma línea**, así
    que el binding opcional se llevó también **2 `no-unused-vars`**. Patrón ya vigente en el repo
    (`hooks/use-view-mode.ts`, `(app)/notificaciones/actions.ts`), no es sintaxis nueva.
  - **Impacto: −17 `no-explicit-any` y −2 `no-unused-vars`.** `tsc` y `build` limpios; la comparación
    programática antes/después del linter confirma **cero problemas nuevos**. El diff es de **17
    inserciones y 17 borrados** (una línea por `catch`): **no se tocó ningún cuerpo, ningún mensaje
    al cliente ni ningún status HTTP**, así que el cambio no puede alterar ninguna respuesta de la API.
- **✅ RESUELTO (tanda L2, 2026-08-03) — 54 → 38 problemas (−16). Los `any` del turnero.** Segunda
  tanda del plan: **solo tipado, sin una línea de lógica**. Se tiparon los **16** `any` de
  `calendar-view.tsx`, `turno-form.tsx` y `block-slot-modal.tsx`, en dos grupos:
  - **(A) 9 `any` de handlers de FullCalendar**, todos en `calendar-view.tsx`: `EventApi` (los dos
    componentes de `eventContent`), `DateSelectArg`, `EventClickArg`, `EventDropArg`, y
    `EventSourceFuncArg` + `EventInput` para los 3 parámetros de `fetchEvents` — todos de
    **`@fullcalendar/core`** —, más **`EventResizeDoneArg`**, que ⚠ **NO está en `core`**: se importa
    de **`@fullcalendar/interaction`**. ⚠ **No** se tipó `fetchEvents` como `EventSourceFunc`: es un
    **union type** (estilo callback **o** estilo promesa) y resolverlo a través de `useCallback` es
    frágil —si TypeScript elige el miembro equivocado, los tres parámetros quedan mal—, así que se
    tiparon los parámetros **individualmente**.
  - **(B) 7 `catch (…: any)` que leen `.message`**, en los tres archivos → `catch (error)` con
    `error instanceof Error ? error.message : 'Error inesperado'`. **Los títulos de los toasts se
    preservaron byte a byte**, y `revert()` / `failureCallback()` quedaron intactos. En
    `calendar-view.tsx:214` se calculó **un solo `Error`** reutilizado para el toast y para el
    `failureCallback`, cuya firma exige `Error` y no acepta `unknown`.
  - **El narrowing de (B) es seguro, y eso se verificó, no se supuso:** los 7 errores del turnero son
    **`new Error(...)` construidos en la app** a partir de respuestas `fetch` — el turnero **no usa
    supabase-js en el cliente**—, así que `instanceof Error` da `true` en todos los caminos y el
    usuario ve el mismo mensaje que antes. (La advertencia de `PostgrestError` **no aplicaba acá**;
    su destino correcto es L3 — ver el plan de tandas.)
  - **Impacto: −16 `no-explicit-any`.** `tsc` y `build` limpios —`tsc` es la verificación de fondo:
    prueba que los tipos calzan con lo que la librería realmente pasa y valida de paso los accesos
    de los handlers (`dropInfo.oldEvent.allDay`, `selectInfo.view.calendar.unselect()`, etc.)— y la
    comparación programática del linter confirma **cero problemas nuevos**.
  - **Verificado en el navegador** (no alcanzaba con compilar): camino feliz del turnero —crear,
    mover, redimensionar, click en evento, cambio de vista— y **camino de error forzando la red
    offline**, donde los 7 toasts muestran su descripción y los eventos revierten. **Sin cambios de
    comportamiento.**
- **✅ RESUELTO (sección L3, 2026-08-03) — 38 → 24 problemas (−14). Tres sub-tandas separadas por
  riesgo.** El diagnóstico mostró que L3 **no era una tanda**: eran cuatro grupos que habían quedado
  juntos por descarte, con riesgos y verificaciones distintas. Se ejecutaron **tres**, en orden de
  menor a mayor riesgo, y el cuarto salió a una tanda propia (ver el plan).
  - **L3a — los 6 `@next/next/no-img-element` (−6, eran warnings).** Se silenciaron con
    `eslint-disable-next-line` **justificado uno por uno**, siguiendo el precedente de
    `estudios-list.tsx:250`. **Ninguno se migró a `next/image`** porque los 6 `src` son
    **data-URI/base64** —logo y firma del emisor desde `emisor_snapshot`, preview de
    `readAsDataURL` en `/perfil`, y el QR de `QRCode.toDataURL()`— y `next/image` **no puede
    optimizar un data-URI**: solo agregaría `width`/`height` obligatorios a cambio de nada. Archivos:
    `certificado-pdf.tsx`, `pedido-pdf.tsx`, `perfil-form.tsx`, `qr-verificacion.tsx`. **Diff de 6
    inserciones y 0 borrados: solo comentarios, cero cambio de runtime.**
    ⚠ **Dos formas de comentario, y no es cosmético:** `//` en los 3 que son la única expresión dentro
    del consequent de un ternario (ahí los paréntesis contienen una **expresión JS**, y un `{/* */}`
    metería un segundo elemento adyacente → error de sintaxis) y `{/* */}` en los 3 que son hijos de
    un `<div>`. Verificar el contexto JSX **antes** de escribir el disable.
    ⚠ **Aclaración de nombres:** `pedido-pdf.tsx` y `certificado-pdf.tsx` viven en `src/components/`
    y son **preview HTML en el navegador**, NO plantillas de `@react-pdf/renderer` (esas están en
    `src/lib/pdf/` y usan `<Image>`, cubiertas por el override de `jsx-a11y/alt-text`).
  - **L3b — dos cambios chicos e independientes (−1 `any`, −1 `no-unused-vars`).**
    1. **El `as any` de `perfil/actions.ts:43` era un cast REDUNDANTE**, no el choque clásico de
       `Array.includes` con una unión ancha: `TIPOS_VALIDOS` es `as const` (elemento
       `'MP'|'MN'|'ME'`) y `m.tipo` es `MatriculaTipo`, **la misma unión**, porque el parámetro está
       tipado `matriculas?: Matricula[]`. Por eso se **borró** el cast en vez de reemplazarlo por
       `(TIPOS_VALIDOS as readonly string[])`, que habría **agregado** una aserción donde no hace
       falta. **La validación en runtime se conserva**: es un Server Action y sus argumentos vienen
       del cliente sin validar, así que ese `if` es defensa real aunque a nivel de tipos parezca
       redundante.
    2. **`ignoreRestSiblings: true`** para `@typescript-eslint/no-unused-vars` en
       `eslint.config.mjs`, que elimina el warning de `_pid`
       (`const { paciente_id: _pid, ...updates } = result.data`, `consultas/[id]/route.ts:111`).
       Se verificó antes que `eslint-config-next` declara la regla como **`'warn'` SIN opciones**
       (`dist/typescript.js:36`) y que la regla **mergea opciones parciales sobre sus defaults**, así
       que pasar solo ese flag **replica la severidad y no pisa** `args`/`caughtErrors`/`vars`. **El
       único delta del linter es que `_pid` deja de reportarse.** Se dejó afuera
       `varsIgnorePattern`/`argsIgnorePattern` a propósito (ver la decisión de política, más abajo).
  - **L3c — los 6 `catch (err: any)` de `perfil/actions.ts` (−6 `any`).** Pasaron a `catch (err)`
    (`unknown`) leyendo el mensaje con un helper module-local **`mensajeDeError(e: unknown)`** que
    hace **duck-typing sobre `.message`**. Se preservaron los 6 fallbacks y los 6 `console.error`
    exactos; el archivo quedó **sin ningún `any`**.

    > ⚠ **POR QUÉ duck-typing y NO `instanceof Error` — no revertir esto.** Cada `try` termina en
    > `if (error) throw error`, con el `error` del destructuring de supabase-js **sin
    > `.throwOnError()`**. En ese camino la librería hace **`error = JSON.parse(body)`**
    > (`postgrest-js/src/PostgrestBuilder.ts:203`): un **objeto plano**. El `new PostgrestError(...)`
    > —que sí extiende `Error`— **solo se construye con `.throwOnError()`** (`:225`). O sea: **el
    > tipo declarado dice `Error` pero el runtime no lo es**, así que un `err instanceof Error`
    > **compila sin una queja y falla en silencio en producción**, mandando todo error de base al
    > mensaje genérico. **`tsc` NO puede detectarlo.** El comentario del helper documenta esto en el
    > código, justamente para que un futuro "cleanup" no lo simplifique.
  - **Impacto y verificación.** `tsc`, `build` y `lint` limpios en las tres, con **cero problemas
    nuevos** confirmado por comparación programática del linter en cada una. **L3a** verificada
    visualmente (las imágenes siguen mostrándose). **L3b** solo `tsc`+`lint` — no toca runtime.
    **L3c** con el camino feliz de `/perfil` probado a mano: editar perfil, subir firma y logo, y
    listar / cambiar permisos / desvincular asistentes. **Queda una verificación pendiente** — ver
    el ítem que sigue.
- **✅ VERIFICACIÓN DE L3c — CONFIRMADA (2026-08-05).** Quedaba comprobar en runtime que un error **de
  la base** llega al usuario con el **mensaje detallado** y no con el fallback genérico: el
  `mensajeDeError` de `perfil/actions.ts` hace **duck-typing sobre `.message`** porque supabase-js sin
  `.throwOnError()` devuelve un **objeto plano**, no una instancia de `Error`, y un `instanceof Error`
  ahí **compilaría igual y fallaría en silencio**. Era razonamiento, no evidencia.
  - **Cómo se forzó:** con un cambio local temporal de **una línea** en `actualizarPerfil` — agregar
    una **columna inexistente** al `.update()`, que hace que PostgREST responda **400 (PGRST204)** con
    cuerpo JSON. Elegido sobre una violación de constraint real porque **no puede escribir nada**
    (PostgREST rechaza el PATCH entero antes de que Postgres vea una sentencia) y ejercita **la misma
    rama** de `postgrest-js` (`PostgrestBuilder.ts:203`, `error = JSON.parse(body)`) que cualquier
    error de base.
  - **Resultado:** el toast mostró el **mensaje crudo de PostgREST**, no el genérico. **El
    duck-typing funciona**; el narrowing no está roto.
  - ⚠ **Descubrimiento del diagnóstico previo, que explica por qué no se había podido forzar antes:**
    desde la UI de `/perfil` **no hay forma** de provocar un error de base. `profiles` **no tiene
    ninguna UNIQUE** más allá de la PK, su único CHECK (`role`) está sobre una columna que ninguna de
    las 6 funciones escribe, las validaciones de la app son un **superconjunto** de los `NOT NULL`
    alcanzables, y una **denegación de RLS en UPDATE no produce error** (filtra filas). No era falta
    de búsqueda: no existía el camino.
  - **Consecuencia para el plan:** esto **destraba** la tanda *"mensajes de error propios"*, que
    estaba explícitamente bloqueada detrás de esta verificación (*"verificar L3c primero"*).
- **✅ RESUELTO (tanda L4, 2026-08-03) — 24 → 21 problemas (−3). El nudo del `zodResolver`.** Última
  pieza de lint puro, aislada desde el principio por su final incierto. **Tres cambios entrelazados,
  todos en `consulta-detail.tsx`; el diagnóstico previo con sondas de tipos midió que el fix era
  contenido y así resultó** — no se ramificó fuera del archivo.
  - **El `as any` del resolver → tres genéricos.**
    `useForm<ConsultaFormInput>({ resolver: zodResolver(consultaSchema) as any })` pasó a
    **`useForm<ConsultaFormInput, unknown, ConsultaFormData>({ resolver: zodResolver(consultaSchema) })`**.
    El cast era un **resabio**: compila sin él. Los tres genéricos **documentan en el tipo** que
    **entra `z.input` y sale `z.output`**, y de paso **revivieron `ConsultaFormData`**, que era un
    export sin ningún consumidor.
  - **El `mode` sin usar.** Se eliminó **solo el binding** del destructuring de `ConsultaForm`
    (distingue alta/edición por `consulta ? … : …`). Se conservaron el `Pick<…>` y el `mode={mode}`
    del padre `ConsultaDetail`, que **sí** lo usa para decidir la vista de solo lectura.
  - **`numericProps(field: any)` → tipado real.** Pasó a
    `field: ControllerRenderProps<ConsultaFormInput, FieldPath<ConsultaFormInput>>`, con la
    conversión explícita **`value: field.value == null ? '' : String(field.value)`** (el `== null`
    va **primero** para que un `null` no termine como la cadena `"null"`). **Calzó limpio en los 12
    sitios de llamada, sin necesidad de `eslint-disable`** — la red de seguridad prevista no hizo falta.

  > ⚠ **Razonamiento de tipos documentado en el código — no revertirlo.** Los tres genéricos no son
  > adorno: `z.input` y `z.output` **difieren de verdad**, por el `.transform()` (`'' → null`) y
  > porque **`z.coerce.number()` deja el input de los 12 campos numéricos en `unknown`**. De ahí que
  > `field.value` sea `unknown` y necesite conversión explícita: **ese `unknown` viene del SCHEMA, no
  > del componente**, así que no se arregla tocando `consulta-detail.tsx`. Ambos puntos quedaron
  > comentados en el propio archivo.
  - **Impacto: −2 `no-explicit-any` y −1 `no-unused-vars`.** `tsc` y `build` limpios —y acá **`tsc`
    SÍ cubre la tanda de punta a punta**, a diferencia de L3c: es tipado puro y si los genéricos o la
    conversión quedaran mal, falla en compilación—. Comparación programática del linter: **cero
    problemas nuevos**. **`consulta-detail.tsx` desapareció por completo del lint.**
  - **Verificado en la app:** crear consulta, los campos numéricos aceptan input, el **IMC se
    calcula** en vivo y **guardar borrador** funciona. (Las consultas ya finalizadas no se editan:
    es la regla de negocio 1, no un efecto de L4.) La única diferencia observable posible era el
    `String()` en los inputs numéricos, que **React renderiza idéntico**.
- **🏁 HITO — con L4 se terminó el LINT PURO / MECÁNICO.** Recorrido completo del bloque:

  | Tanda | Qué atacó | Conteo |
  |---|---|---|
  | *(partida)* | deuda heredada tras la tanda 1A | **73** |
  | **L1** | los 17 `catch (error: any)` de Route Handlers | 73 → **54** |
  | **L2** | tipos de FullCalendar + los 7 `catch` con `.message` del turnero | 54 → **38** |
  | **L3** (a+b+c) | `no-img-element`, config de ESLint, los 6 `catch` de `perfil/actions.ts` | 38 → **24** |
  | **L4** | el nudo del `zodResolver` en `consulta-detail.tsx` | 24 → **21** |

  ⚠ **Los 21 restantes NO son deuda de lint mecánica.** No queda ni un `catch` con `any` en el repo,
  ni un `any` de FullCalendar, ni un `no-img-element`, ni un `no-unused-vars`. Lo que sobra es
  **trabajo de otra naturaleza** —crear tipos de dominio, refactorizar efectos— y **ya está asignado
  a tandas con nombre propio** (ver el plan). **No abordarlos como "limpieza de lint"**: ese fue
  exactamente el criterio con el que se los fue apartando tanda tras tanda.
  > **Epílogo (2026-08-05):** de esos 21, **13 eran el bloque "tipos de dominio"** y quedaron
  > cerrados por las tandas **T1–T6** (ver el ítem que sigue). Restaban **8**.
  > **Epílogo final (2026-08-06):** esos 8 los cerró la serie **"lint a 0"** (5 sub-tandas). **El lint
  > del proyecto quedó en CERO** — ver el ítem 🏁 más abajo.
- **✅ RESUELTO (bloque TIPOS DE DOMINIO, tandas T1–T6, 2026-08-05) — 21 → 8 problemas (−13).**
  Lo que el hito de L4 había apartado como *"trabajo de otra naturaleza"*: **no se arreglaba con
  anotaciones, había que crear o aplicar tipos que modelaran las proyecciones reales de la API.**
  Se ejecutó en **seis tandas**, cortadas por afinidad de tipo y de verificación —no por archivo—,
  de menor a mayor riesgo:

  | Tanda | Qué hizo | Verificación | Conteo |
  |---|---|---|---|
  | **T1** | `getTenantMedicoId(supabase: any)` de `pacientes/[id]/route.ts` → **`Awaited<ReturnType<typeof createClient>>`**, el patrón que ya usaban **8+ handlers**; era el único outlier | `tsc` | 21 → **20** |
  | **T2** | los 2 `(profile as any)[permisoRequerido]` de `consultas/route.ts` y `consultas/[id]/route.ts` → tipo local **`PermisosProyectados`** + `permisoRequerido: PermisoProyectado` + **`.single<ProfileTenantRow>()`** | `tsc` | 20 → **18** |
  | **T3** | **`BloqueoAgenda`** (tipo que **ya existía** desde siempre) aplicado en `calendar-view.tsx` y `block-slot-modal.tsx` — no hubo que crear nada | `tsc` + humo | 18 → **16** |
  | **T4** | creado **`TurnoConPaciente`**; el estado `selectedEvent` del calendario pasó a **unión discriminada** `{ type: 'turno'; raw: TurnoConPaciente } \| { type: 'bloqueo'; raw: BloqueoAgenda }` | **navegador** | 16 → **13** |
  | **T5** | creado **`PacienteBusqueda`**, aplicado en `turno-form.tsx` y `pedido-form.tsx` (eliminando el tipo local incompleto `PacienteSugerido`, que era la causa de 2 casts) + tipado el `initialData` de `turno-form` como `TurnoConPaciente` | **navegador** | 13 → **9** |
  | **T6** | creado **`TurnoParaRecordatorio`** para el cron, aplicado con **`.overrideTypes<TurnoParaRecordatorio[], { merge: false }>()`** | `tsc` | 9 → **8** |

  **`tsc`, `build` y `lint` limpios en las seis**, con **cero problemas nuevos** confirmado por
  comparación programática **por (archivo, regla)** —no por línea— en cada una.

  **Los 3 tipos nuevos y el endpoint que modela cada uno:**

  | Tipo | Archivo | Modela |
  |---|---|---|
  | `TurnoConPaciente` | `types/turno.ts` | `GET /api/turnero` → `*, paciente:paciente_id (id, nombre_completo)` |
  | `TurnoParaRecordatorio` | `types/turno.ts` | cron de recordatorios → `*, paciente:paciente_id(nombre_completo, email, telefono)` |
  | `PacienteBusqueda` | `types/paciente.ts` | `GET /api/pacientes?q=` → 8 campos + `obras_sociales ( nombre )` |

  > ⚠ **(a) `TurnoConPaciente` y `TurnoParaRecordatorio` son DOS tipos a propósito — no unificarlos.**
  > Son **proyecciones distintas de la misma relación**: el turnero embebe `id + nombre_completo`
  > (para navegar a la ficha) y el cron embebe `nombre_completo + email + telefono` (para enviar el
  > recordatorio). **Ninguno es subconjunto del otro** — en el cron **no llega el `id`** y en el
  > turnero **no llegan los datos de contacto**—, así que reusar uno en lugar del otro **prometería
  > campos que la query no trae**. Es el caso testigo de la regla general: **el shape del embebido lo
  > fija cada endpoint, no la tabla.**

  > ⚠ **(b) T2 usa `PermisosProyectados`, NO `PermisoKey` — y esto se verificó, no se supuso.** El
  > `select` del helper proyecta **11 de los 12** permisos: **falta `acceso_mensajeria`**. Con
  > `PermisoKey` (las 12 claves) se podría pedir un permiso **que la query no trajo**, el chequeo
  > leería `undefined` y **denegaría el acceso en silencio** — un bug con apariencia de permiso mal
  > configurado. Por eso el tipo es `Omit<PermisosAsistente, 'acceso_mensajeria'>` y el parámetro es
  > `keyof` de eso. **Comprobado empíricamente:** al pasar `'acceso_mensajeria'` a propósito, `tsc`
  > lo rechaza enumerando las 11 claves válidas. **Si algún día hace falta ese permiso acá, se agrega
  > al `select` (cambio de runtime); no se ensancha el tipo.**
  >
  > ⚠ **SUPERADO (tanda 1 de mensajería, 2026-08-21) — esto ya NO describe el código.** Hizo falta
  > exactamente ese permiso: las siete server actions de mensajería autorizan con
  > `resolverAcceso(supabase, user.id, 'acceso_mensajeria')`. Se hizo **como el propio párrafo
  > preveía** —se agregó `acceso_mensajeria` al `select`, sin ensanchar nada por el lado del tipo—,
  > así que hoy el helper proyecta los **12** permisos y el parámetro es `PermisoKey` a secas.
  > Se deja el texto como registro de la decisión; la afirmación de las "11 de 12" **ya no vale**.

  **De paso, cerró dos cosas que venían anotadas:** el `initialData?: any` de `turno-form.tsx`
  (pendiente que T4 no pudo tocar por alcance, cerrado en T5) y el tipo local **incompleto**
  `PacienteSugerido` de `pedido-form.tsx`, cuya desalineación con el endpoint era **la causa** de sus
  2 casts — no un descuido de estilo.
- **🏁 ✅ RESUELTO (serie "lint a 0", 2026-08-06) — los 8 problemas preexistentes que quedaban. EL
  LINT DEL PROYECTO ESTÁ EN CERO.** `npm run lint` no imprime **nada**: ni errores, ni warnings, ni la
  línea de resumen. Recorrido completo del proyecto: **96** (antes de la tanda 1A) → 8 (tras T6) →
  **0**. Se hizo en **5 sub-tandas**, cortadas por naturaleza del cambio y por cómo se verifica cada
  una:

  | Sub-tanda | Qué cerró | Naturaleza | Verificación |
  |---|---|---|---|
  | **1** | **A2** (`verificar/[codigo]/page.tsx:41`) + **A6** (`perfil-form.tsx:50`) | Tipado mecánico | `tsc` |
  | **2** | **A4 + A5** (`historia-clinica-form.tsx`) | **Borrado de código muerto** | build (nada lo importaba) |
  | **3** | **A1** (`perfil/page.tsx:34`) + **A3** (`notificaciones/list.tsx:19`) | Diseño de tipos | `tsc` |
  | **4** | **B1** (`onboarding-client.tsx:44`) | Estado derivado en render | **navegador** |
  | **5** | **B2** (`calendar-view.tsx:47`) | `useSyncExternalStore` | **navegador (móvil + desktop)** |

  - **Sub-tanda 1 — tipado mecánico.** **A6:** `TITULOS_DISPONIBLES.includes(value as any)` →
    `(TITULOS_DISPONIBLES as readonly string[]).includes(value)` — el cast se movió **del valor al
    array**, que es lo que lo hace seguro. ⚠ **No confundir con el precedente de L3b**, donde un
    `as any` sobre ese mismo array se **borró** por redundante: ahí el valor ya era de la unión
    correcta; acá es `string`, más ancho, y borrarlo a secas **no compila**. **A2:**
    `formatMatriculas` pasó de `any` a **`unknown`** con **type-guard real por elemento** (antes el
    `.map((m: Matricula) => …)` **prometía** la forma sin chequearla), y se blindó para aceptar
    `numero` como **string O number** (es JSONB sin constraint).
    ⚠ **NO FUE SOLO LIMPIEZA DE TIPOS — fue un fix de robustez sobre una ruta PÚBLICA:** la versión
    original **lanzaba una excepción** (`TypeError: Cannot read properties of null`) si el array JSONB
    traía un elemento `null`, o sea un **500 en la página pública de verificación de documentos**. El
    type-guard lo cierra. Se verificó la equivalencia ejecutando las versiones lado a lado: para
    arrays bien formados el output es **byte a byte idéntico**, separador `'  |  '` incluido.
  - **Sub-tanda 2 — se borró el vestigio del modelo VIEJO de historia clínica.** Cuando la HC era un
    **documento fijo** sobre la tabla `historia_clinica`; el modelo cambió a **"conjunto de
    consultas"** (tabla `consultas`), que es la HC viva en `.../[id]/historia`. Se borraron
    `components/pacientes/historia-clinica-form.tsx` (390 líneas, **cero importadores**, verificado
    por 5 vías incluidas dinámicas y barrels) y el **stub de ruta fantasma**
    `(app)/pacientes/[id]/historia-clinica/page.tsx` (48 bytes, `return null`, sin un solo enlace), y
    se quitó la entrada `'historia-clinica'` del diccionario de `breadcrumb.tsx` — **conservando
    `historia`**, la de la ruta viva. **NO se tocó** la tabla `historia_clinica`, ni
    `historia.schema.ts`, ni los Route Handlers: siguen en uso.
  - **Sub-tanda 3 — diseño de tipos.** **A1:** se **exportó** la interface `Asistente` de
    `perfil-form.tsx` y se anotó `let asistentes: Asistente[] = []`. **Solo anotación**, a propósito:
    la deduplicación contra `obtenerAsistentes()` quedó como tanda aparte (ver pendientes de abajo).
    **A3:** se crearon **`SolicitudPendientePayload`** y el type-guard **`esPayloadSolicitud`** en
    `types/notificacion.ts`, se reemplazó el tipo local `NotificationItem` (con `payload: any`) por
    **`ItemPendiente`** del barrel, y el guard estrecha el payload antes de leer `.id`. De paso el
    literal `'solicitud'` pasó a la constante **`ITEM_TYPE_SOLICITUD`**. Sin cambio observable — y con
    una mejora en datos degenerados: un payload `null` **crasheaba el render** y ahora no.
  - **Sub-tanda 4 — B1, el debounce del onboarding.** La visibilidad de los resultados se **deriva en
    render** (`const resultadosVisibles = queryValida ? resultados : []`) en vez de vaciar el estado
    desde el efecto; el efecto quedó **solo agendando el timer**, conservando el guard que evita
    disparar una búsqueda por tecla. ⚠ **Cambio de comportamiento menor, decidido y aceptado:** al
    re-buscar tras bajar de 3 caracteres ahora se ve brevemente **la lista vieja** en vez de un
    destello de "no se encontraron médicos" (mejor UX). **El requisito se cumple**: al bajar de 3
    caracteres la lista desaparece.
  - **Sub-tanda 5 — B2, `useIsMobile`.** Migrado de `useState + useEffect` a
    **`useSyncExternalStore`** (React 19), el patrón canónico para suscribirse a un `MediaQueryList`.
    `getServerSnapshot` devuelve `false` y React lo usa **en SSR y también en la hidratación**, así que
    **no hay mismatch** y la secuencia de valores es idéntica a la anterior. El parámetro `breakpoint`
    se mantuvo parametrizado. **`editable={!isMobile}` —del que cuelga el drag/resize (H2)— recibe el
    mismo valor en el mismo momento que antes.**
    - ⚠ **Ajuste que destapó el fix:** apareció un warning de desarrollo **"flushSync was called from
      inside a lifecycle method"** en el efecto del `changeView`. **`api.changeView()` usa `flushSync`
      internamente**, y con la nueva semántica de scheduling la llamada podía caer mientras React
      todavía renderizaba. Se **difirió a `queueMicrotask`** con flag de cancelación en el cleanup.
      Verificado en vivo: warning desaparecido, la vista cambia bien en desktop, móvil y transición, y
      el drag/resize sigue intacto. **El aprendizaje quedó en `CLAUDE.md` → nota técnica 21**, porque
      aplica a cualquier llamada imperativa a la API de FullCalendar.

- **✅ RESUELTO (2026-08-07) — deduplicar `/perfil` contra `obtenerAsistentes()`.** La página
  `(app)/perfil/page.tsx` mantenía una **consulta inline** (perfil + enriquecido con
  `admin.auth.admin.getUserById`) mientras la action `obtenerAsistentes()` **declaraba exactamente el
  mismo shape** y tenía **cero consumidores**. Ahora la página **consume la action**
  (`perfil/page.tsx:43`) y esa duplicación desapareció. Se hizo con verificación en vivo —listar
  asistentes, cambiar permisos, desvincular—, que era la razón por la que la sub-tanda 3 lo había
  dejado en "solo anotar".
  - **La interface `Asistente` se MUDÓ** de `perfil-form.tsx` a **`src/types/roles.ts`**: dejó de ser
    un tipo de componente para ser un tipo de dominio, que es lo que permitió apoyar a las dos puntas
    en la misma forma. Registrado en `CLAUDE.md` → Mapa de tipos.
  - ✅ **También se cerró el sub-ítem:** **`SolicitudPendientePayload`** reemplazó el **tipo anónimo**
    que `obtenerSolicitudesPendientes()` declaraba inline en su firma de retorno
    (`app/onboarding/actions.ts:285`), cerrando el círculo **productor ↔ consumidor**: ahora los dos
    lados nombran la misma forma.

- **✅ RESUELTO (2026-08-11) — `POST /api/pacientes/[id]/historia` se dio de baja, y la tabla
  `historia_clinica` quedó DORMIDA.** El endpoint estaba **sin ningún llamador** (su único consumidor
  era el formulario de HC vieja que borró la sub-tanda 2, commit `3104d75`), pero seguía **vivo y
  alcanzable por HTTP directo**, donde escribía en la agenda. La **decisión de producto** que este
  ítem dejaba abierta se tomó: **la funcionalidad de antecedentes se discontinúa**, y la baja se hizo
  **reversible** — se borró el código, **no** los datos.
  - **Qué se borró (solo código de aplicación, sin migración):**
    `src/app/api/pacientes/[id]/historia/route.ts` (el POST huérfano),
    `src/lib/validations/historia.schema.ts` (su validador, que por eso dejó de estar acompañado) y
    los tipos `HistoriaClinica` / `Insert` / `Update` de `src/types/pedido.ts` (que **ya tenían cero
    consumidores**, verificado por grep con límite de palabra).
  - **Qué se modificó:** `POST /api/pacientes` **dejó de insertar la fila vacía** (era lo único que
    seguía escribiendo en la tabla), más los comentarios del barrel `types/index.ts` y las menciones
    de `CLAUDE.md` (tabla del modelo de datos, reglas 1 y 9, mapa de tipos).
  - ⚠ **La tabla NO se dropeó, a propósito.** Conserva sus filas históricas por la conservación de la
    HC (**Ley 26.529**). Queda **sin lectores ni escritores** en la app: es el estado "dormida", no
    "eliminada". Sus 4 políticas RLS, su trigger y su índice siguen en pie.
  - **Lo que la baja cerró de paso — el endpoint escribía en la AGENDA.** Además del upsert sobre
    `historia_clinica`, sincronizaba turnos a partir de `historia_clinica.proximo_control`:
    **insertaba**, **actualizaba** y **borraba con admin client (bypass RLS)** turnos con
    `origen = 'desde_hc'`, `estado = 'pendiente_confirmar'` y **`consulta_id` NULL** — sin chequeo de
    solapamiento. Como `turnos_consulta_id_unico` (mig. 038) es un índice **PARCIAL**
    (`WHERE consulta_id IS NOT NULL`), esos turnos **quedaban fuera de la garantía de unicidad**: era
    el único camino que podía volver a meter turnos en la agenda sin colgar de una consulta
    finalizada, o sea reintroducir por otra puerta el problema que el Grupo 1 cerró (`CLAUDE.md` →
    nota técnica 22). **Ese camino ya no existe.**
  - ⚠ **`origen: 'desde_hc'` NO se tocó y NO es residuo** — lo escribe el flujo vivo de consultas
    (`api/consultas/route.ts` y `api/consultas/[id]/route.ts`) al finalizar una consulta. Se relevó
    explícitamente antes de la baja: no quitarlo del enum, ni del schema Zod, ni del CHECK.
  - **Si alguna vez se recupera la funcionalidad de antecedentes:** los **6 campos** que esa tabla
    modela (patológicos, quirúrgicos, hábitos tóxicos, actividad física/laboral, perímetro de
    cintura) **no tienen equivalente en `consultas`**, y tanto el formulario como el endpoint, el
    schema y los tipos están en el **historial de git**.
  - ✅ **CERRÓ DE RAÍZ la atribución del actor en el borrado con admin client.** La migración **040**
    (auditoría de DELETE) dejó una **red de seguridad** en la rama DELETE de `log_turno_cambio`:
    `COALESCE(auth.uid(), OLD.agendado_por)`, porque `usuario_id` es NOT NULL y un borrado por
    service_role no tiene `auth.uid()`. Esa red **atribuye el borrado a quien AGENDÓ el turno**, no a
    quien lo borró — y su encabezado señalaba como raíz pendiente *"que `POST /api/pacientes/[id]/
    historia` deje de borrar con admin client"*. **Ese endpoint era el ÚNICO que borraba turnos con
    admin client en todo el repo, y ya no existe**, así que la raíz quedó cerrada por eliminación:
    hoy todo borrado de turnos pasa por el cliente de sesión y `auth.uid()` resuelve.
    ⚠ **La red de seguridad se conserva** (es correcta como defensa), pero ya no hay ningún camino
    conocido que la active. ⚠ **El comentario de la migración 040 quedó desactualizado** y **no se
    toca**: las migraciones son historia aplicada. La verdad vive acá.
  - ⬜ **Queda abierto (auditoría de datos, NO de código) — reducido a UNA consulta.** Sobre
    `historia_clinica` **ya está confirmado que los datos son de prueba** (ver la nota de decisión en
    "Agenda y RLS"), así que esa parte se cierra. Lo que **sí** sigue sin verificar es si quedaron
    **turnos huérfanos** de cuando el endpoint tenía UI:
    `SELECT count(*) FROM turnos WHERE origen='desde_hc' AND consulta_id IS NULL;` — un `SELECT` de
    solo lectura. ⚠ Si devuelve filas, **están en la agenda real del médico** y su limpieza se decide
    con él, no por criterio técnico.
- **✅ RESUELTO (T1, T2 y T6) — los 4 `any` de Route Handlers que NO eran de `catch`.** Quedaron
  deliberadamente afuera de L1 por ser diseño de tipos, y se cerraron en el bloque de tipos de
  dominio: los 2 `(profile as any)[permisoRequerido]` de `consultas` (**T2**), el
  `(t.paciente as any).nombre_completo` del cron (**T6**) y el `getTenantMedicoId(supabase: any)` de
  `pacientes/[id]` (**T1**).
  ✅ **RESUELTO (Grupo 4, 3 tandas, 2026-08-16) — el helper de tenant se extrajo a
  `src/lib/auth/tenant.ts`.** Lo que este ítem anotaba como *"duplicado inline en ~14 endpoints"* era
  en realidad **más grande**: el censo encontró **33 sitios de resolución en ~26 archivos**, y no una
  sino **dos responsabilidades mezcladas** (resolver tenant / autorizar por permiso). Se cerró en tres
  tandas, cortadas por eso:
  - **Tanda 1 — `resolverTenant` + `tenantDeProfile`:** los **20 sitios que resuelven tenant SIN
    chequear permiso** (Route Handlers, Server Components y Server Actions). `tenantDeProfile` es la
    variante **pura**, para los llamadores que ya leyeron el `profile` por otro motivo y no deben
    pagar una segunda query.
  - **Tanda 2a — `resolverAcceso`:** los sitios que resuelven tenant **y** chequean permiso
    (`consultas`, `estudios`, PDFs). Devuelve un **resultado discriminado** en vez de `null`, para que
    el llamador distinga *"sin permiso"* de *"sin tenant"*. De paso, **`lib/utils/verificar-permiso.ts`
    se reimplementó como wrapper fino sobre el canon**, sin tocar su firma ni sus llamadores.
  - **Tanda 2b — OR + turnero:** `resolverAcceso` pasó a aceptar **un permiso o un array** (alcanza
    tener cualquiera) y se migraron los **7 sitios de `api/turnero/*`**, normalizando de paso su
    criterio `permiso === false` a **fail-closed**. El GET de la agenda pasó a pedir
    **`ver_turnos` OR `gestionar_turnos`**, que es lo que la RLS ya exigía desde la 039.
  - **Ninguna resolución de tenant o permiso quedó a mano en `src/app/api/`.** Ver `CLAUDE.md` →
    nota técnica 24.
- **✅ RESUELTO (T3, T4 y T5) — el "grupo (C)" del turnero (7 `any` de datos de dominio).** Al
  diagnosticarlo se vio que **no era un grupo homogéneo**, y ése fue el motivo del corte en tres
  tandas: 2 se resolvían con **`BloqueoAgenda`, que ya existía** (T3), 3 dependían de crear
  `TurnoConPaciente` (T4), 1 era el buscador de pacientes —**otro endpoint y otro shape**, nada que
  ver con el turno— (T5), y 1 era el estado del calendario.
  ⚠ **Hallazgo que reordenó el plan:** `selectedEvent` **no tapaba un tipo sino una UNIÓN** — un mismo
  estado alimenta los **dos** modales, que leen campos **disjuntos**—, así que tiparlo como
  `TurnoConPaciente` a secas **no compilaba**. De ahí la unión discriminada de T4, que **espeja lo que
  `extendedProps` ya llevaba** (`{ type, raw }`).
- **Nota: tipar los handlers de FullCalendar NO tipó `event.extendedProps`.** Es
  `Record<string, any>` **por diseño de la librería**, así que el `const { type, raw } = ...` sigue
  devolviendo `any` después de L2. **Es esperado y no es deuda nueva** —el linter ni lo marca, porque
  no hay anotación explícita—: lo **contuvo** el grupo (C) en **T4**, poniéndole tipo al **destino**
  (la unión `SelectedEvent`) con **una sola aserción explícita y comentada** en el punto donde el dato
  vuelve a entrar desde FullCalendar. ⚠ El `any` de `extendedProps` **sigue ahí y va a seguir**: es de
  la librería. Que el turnero no tenga `any` **declarados** no significa que ese punto sea type-safe
  por arte de magia — lo sostiene esa aserción.
- **✅ RESUELTO (2026-08-21) — Prolijidad del turnero.** Los cuatro ítems chicos que este punto
  arrastraba desde el diagnóstico de L2 se cerraron en una tanda dedicada. ⚠ Tres de las cuatro
  descripciones originales resultaron **inexactas** y se corrigen acá en vez de arrastrarse:
  - ✅ **Los 2 `throw new Error(errorData.error)` sin fallback** (el `onSubmit` de `turno-form.tsx` y
    el de `block-slot-modal.tsx`) ahora llevan `|| 'Error al guardar'`, en el mismo molde que el
    `|| 'Error al eliminar'` que los `onDelete` ya tenían. Sin el fallback el toast mostraba
    literalmente **"undefined"**.
    ⚠ **Precisión que faltaba:** el bug **no era alcanzable** con los endpoints actuales — los cuatro
    del turnero devuelven `error` en **todas** sus salidas de fallo (incluidas las de rate limit y
    las de Zod), y en los caminos raros (500 con HTML, body vacío, red caída) `response.json()`
    **lanza antes** de llegar al `new Error`. El arreglo es **defensivo y de simetría**, no
    correctivo.
  - ✅ **`@fullcalendar/core` declarado en `package.json`** (`^6.1.20`, igual que sus hermanos).
    ⚠ **La descripción vieja era FALSA en el punto que más importaba: NO era una "dependencia
    transitiva", era una PEER dependency** (`"peer": true` en `package-lock.json`; los cuatro
    paquetes declarados la listan en `peerDependencies`). No estaba en el árbol por colgar de un
    padre, sino porque **npm ≥7 auto-instala las peers** — y con `--legacy-peer-deps`, un flag que
    se usa habitualmente para destrabar conflictos, **habría desaparecido**. Riesgo distinto y mayor
    que el de una transitiva.
    ⚠ **Y el segundo dato que faltaba:** `calendar-view.tsx` no solo la usa en `import type`, tiene un
    **import de VALOR** (`import esLocale from '@fullcalendar/core/locales/es'`). Faltando la
    dependencia **no rompía solo `tsc`: rompía el bundle**, y con él el locale del calendario.
  - ✅ **El helper duplicado `formatDateToIsoOutput` se eliminó**, y los dos formularios pasaron a
    usar el canon (`parseFechaHoraAR`).
    ⚠ **La descripción vieja lo minimizaba.** No era "simple duplicación, candidato a `lib/utils/`":
    era `new Date(localString).toISOString()`, o sea **el antipatrón que el JSDoc de
    `parseFechaHoraAR` prohíbe textualmente**, y con la agravante de que **su mitad inversa ya
    estaba extraída en otro archivo** (`lib/utils/fecha-input.ts`) **con otro criterio de zona** (la
    del navegador). El par estaba partido, y eso convertía la deduplicación en un cambio delicado:
    tocar un solo lado **corrompe fechas en silencio**. Ver el ítem de la unificación de zona del
    turnero en *Bugs menores detectados* y `CLAUDE.md` → **nota técnica 25**.
  - ✅ **Indentación normalizada a pasos de 2** en los dos archivos.
    ⚠ **La descripción vieja decía "los bloques `onDelete`/`onSubmit`". El de `onSubmit` NO estaba
    a 4 espacios:** su cuerpo, el `try`, el `fetch` y el `catch/finally` ya estaban bien; lo único
    desalineado era **su literal `payload`**. El bloque realmente afectado era `onDelete` completo.
    Se aprovechó para alinear también el JSX con indentación impar (el dropdown de sugerencias de
    pacientes, sobre todo). ⚠ Se hizo **al final y en un commit propio**, con el diff verificado
    como **exclusivamente de espacios** (`diff -w` vacío, mismo conteo de líneas).
- **📌 REFERENCIA (no es una tarea) — inventario de las llamadas imperativas a la API de
  FullCalendar.** Se conserva tal cual: **no describe trabajo pendiente**, dice **dónde mirar
  primero** si el warning de `flushSync` reaparece. Relevado al cerrar B2, ver `CLAUDE.md` → nota
  técnica 21.
  - **Quedan 4 llamadas imperativas** y **ninguna reporta el warning hoy**, por eso no se tocaron.
    **`refetchEvents()` en el efecto de `[activeCategories]` es la única estructuralmente igual a la
    que hubo que diferir** (llamada imperativa síncrona dentro de un `useEffect`) — **es el primer
    lugar donde mirar**. Las otras tres (`refetchEvents()` en `handleEventDrop` / `handleEventResize`
    y en `refreshAction`) corren en **handlers de evento**, fuera del render de React, así que son
    seguras.
  - ⚠ **Sigue exacto tras la tanda de prolijidad:** ese trabajo no agregó ni quitó ninguna llamada
    imperativa. Lo único que se eliminó de `calendar-view.tsx` en tandas recientes fueron callbacks
    **pasivos** (`viewDidMount`/`datesSet`), que no son llamadas a la API.
- **✅ RESUELTO (Grupo 4, 2026-08-16) — la convención de prefijo `_` se ADOPTÓ formalmente.**
  `eslint.config.mjs` define ahora `argsIgnorePattern: '^_'`, `varsIgnorePattern: '^_'` y conserva el
  `ignoreRestSiblings: true` que ya tenía. **Se preservó la severidad `warn`** de
  `eslint-config-next` y el resto de los defaults de la regla.
  - **El conteo de este ítem se quedaba corto:** decía 8 lugares (`_req` ×5, `_request` ×3); el censo
    encontró **15** — faltaban `_pid`, dos `_prevState` y **cuatro `_` pelados** en callbacks
    (`.map((_, i) => …)`), que un barrido por nombre no ve.
  - **Fue preventivo, como el ítem anticipaba: no silenció ni un warning.** El lint quedó en cero
    antes y después. Se verificó con un **control positivo** (sondas por `--stdin`): un `_x` sin usar
    queda mudo y un `x` sin usar sigue warneando, o sea que la regla no se apagó de más.
  - ⚠ **La "nota de coherencia" era peor de lo que decía: eran 4 falsos, no 2.** Además de los dos
    `_request` de `consultas/[id]`, los `_req` de los PDF de **pedidos** y **certificados** también se
    usaban (`getBaseUrl(_req)`, 45 líneas más abajo). **Los 4 se renombraron** a `request`/`req`, así
    que el prefijo ya no le miente a nadie. Los **11 `_` restantes son estructurales** (firmas
    impuestas, placeholders posicionales, rest siblings) y se conservan.
  - **El costo sigue vigente y asumido:** de acá en más cualquier identificador que empiece con `_`
    deja de reportarse. Renombrar un unused legítimo en vez de borrarlo deja al linter mudo.
- **Plan de las tandas restantes** (nota de planificación, no compromiso de fecha). ⚠ **Ninguna es
  limpieza de lint**: la serie **L1→L4** agotó el lint mecánico y el bloque **T1→T6** agotó los tipos
  de dominio. Lo que queda es de otra naturaleza.
  - ~~**Tanda "tipos de dominio"**~~ **✅ HECHA (T1–T6, 2026-08-05).** Estaba anotada **dos veces** en
    este mismo plan (duplicación previa); ambas entradas quedan cerradas por el ítem ✅ de arriba.
  - ~~**Los 6 `any` sueltos**~~ **✅ CERRADOS (serie "lint a 0", 2026-08-06).** Dos por **borrado** del
    archivo que los contenía (`historia-clinica-form.tsx`, código muerto), y los otros cuatro por
    tipado. **La pista de `perfil/page.tsx:34` se confirmó**: era arrastre de código muerto, y se
    cerró **anotando**, dejando la deduplicación contra `obtenerAsistentes()` como tanda propia. Ver
    el ítem 🏁 de arriba.
  - ~~**Tanda "efectos y estado derivado"**~~ **✅ HECHA (sub-tandas 4 y 5, 2026-08-06).** Se hicieron
    **por separado**, como estaba previsto: `onboarding-client.tsx:44` derivando en render (con el
    guard del timer conservado) y `calendar-view.tsx:47` con **`useSyncExternalStore`**.
    ⚠ **La advertencia de este plan sobre B2 resultó EXAGERADA, y conviene dejarlo escrito:** decía
    que *"cambia comportamiento en móvil"*. **No lo cambió.** `getServerSnapshot` se usa **también en
    el render de hidratación**, así que la secuencia de valores (`false` en SSR → `false` al hidratar
    → valor real tras montar) es **idéntica** a la del `useState + useEffect`, y FullCalendar sigue
    montando con los mismos `initialView` y `editable` que antes. Lo que sí apareció fue **otra cosa**,
    imposible de anticipar desde el análisis de tipos: el warning de **`flushSync`** al llamar
    `api.changeView()` desde el efecto (ver el ítem 🏁 y `CLAUDE.md` → nota técnica 21).
  - **Tandas ya decididas que viven FUERA de esta sección** (se listan acá solo como índice, para que
    el plan no dé la impresión de que el lint es todo lo que queda):
    - ~~**Fix RLS de bloqueos de agenda**~~ **✅ HECHA (migración 033 + guardas de "0 filas",
      2026-08-06).** Se creó `bloqueos_update` y se abrieron `bloqueos_delete` y `turnos_delete` al
      asistente con `gestionar_turnos`; H1, H2 y H3 cerrados, **H5 sigue abierto** (va con la tanda
      del helper de tenant). → Bloque A → *"Agenda y RLS — bug raíz resuelto y seguimientos"*.
    - **Fix de la obra social cargada como `obra_social_otro`** — en **dos capas** (código: `select` +
      fallback en los formularios y el dashboard; datos: cargar IOSEP al catálogo). → Bloque A →
      *"Bugs menores detectados"* y *"Datos / catálogo"*.
    - **Extraer el helper de tenant a `lib/`** — duplicado inline en ~14 endpoints. Anotado arriba,
      en el ítem ✅ de los Route Handlers.
  - **💡 CANDIDATA FUTURA (idea, NO pendiente activo) — que `z.input` del schema de consulta deje de
    ser `unknown`.** `numericOptional` en `consulta.schema.ts` usa **`z.coerce.number()`**, cuyo input
    es `unknown` y **absorbe la unión**, así que `ConsultaFormInput` deja los 12 campos numéricos en
    `unknown`. Es **lo único** que haría de `field.value` un tipo útil y volvería innecesaria la
    conversión explícita de `numericProps` (ver L4). ⚠ **Pero NO es lint:** ese schema lo usan las
    **dos Route Handlers** (`api/consultas/route.ts:97` y `api/consultas/[id]/route.ts:102`,
    `safeParse`), así que tocarlo **cambia la validación server-side de todas las consultas**.
    Anotado como idea por si alguna vez vuelve a molestar; **hoy no hay nada roto**.
  - **Tanda "mensajes de error propios" (producto + seguridad, NO lint).** `perfil/actions.ts`
    devuelve al usuario el **mensaje crudo de Postgres** (p. ej. *"duplicate key value violates unique
    constraint …"*), con nombres de tablas y constraints: es **UX pobre** y una **fuga leve de
    detalles del esquema**. L3c **preservó ese comportamiento a propósito** (el requisito era no
    cambiar lo que ve el usuario). Cuando se haga, **`mensajeDeError` es el punto natural donde
    interceptar** y mapear a textos propios.
    ✅ **DESBLOQUEADA (2026-08-05):** estaba detrás de *"verificar L3c primero"* —porque el fix
    **elimina** el mensaje crudo que la verificación necesitaba comparar— y **esa verificación ya está
    hecha y confirmada** (ver el ítem ✅ de L3c más arriba). Se puede encarar cuando se quiera.
    ⚠ **Dato útil que dejó el diagnóstico de L3c:** desde `/perfil` **no hay forma de provocar un
    error de base a mano** (sin UNIQUE en `profiles`, el único CHECK sobre una columna que no se
    escribe, validaciones de app que son superconjunto de los `NOT NULL`, y RLS que en UPDATE filtra
    en vez de abortar). Si esta tanda necesita probar sus mensajes nuevos, va a tener que **forzar el
    error igual que se forzó la verificación**: una columna inexistente en el `.update()`, temporal.
- **✅ YA ESTABA RESUELTO (verificado en el Grupo 5, 2026-08-17) — el nudo de tipos de
  `consulta-detail.tsx`.** (Abierto 2026-07-30.) Al ir a ejecutarlo se verificó contra el código y
  **los tres `as any` / `: any` ya no existían**: el `useForm` ya llevaba **los tres genéricos**
  (`useForm<ConsultaFormInput, unknown, ConsultaFormData>`, sin cast en el `resolver`) y
  `numericProps` ya estaba tipado. Se resolvió en una tanda intermedia sin cerrar este ítem.
  - **Lo único que seguía vivo era el tercer punto** —la prop **`mode`** desestructurada y nunca
    usada—, y se limpió junto con el **Frente 1** del Grupo 5 (ver el ítem de la hora del próximo
    control, en *Bugs menores detectados*).
  - El **porqué** de la forma correcta quedó documentado en `CLAUDE.md` → **Convenciones de código**
    (los tres genéricos cuando `z.input` ≠ `z.output`, y la trampa de que `z.coerce.number()` vuelve
    el INPUT `unknown`). Lo que sigue es el diagnóstico original, conservado como registro:
  - `:215` — `resolver: zodResolver(consultaSchema) as any`. `consultaSchema`
    (`src/lib/validations/consulta.schema.ts`) termina en un **`.transform()`** que pasa los `''`
    de los campos numéricos a `null`, así que **`z.input` ≠ `z.output`** y por eso el archivo
    exporta los dos tipos (`ConsultaFormInput` / `ConsultaFormData`). El `as any` tapa
    exactamente ese desajuste. **Fix correcto:** el tercer genérico de react-hook-form →
    `useForm<ConsultaFormInput, unknown, ConsultaFormData>({ resolver: zodResolver(consultaSchema) })`,
    sin cast.
  - `:333` — `const numericProps = (field: any)`. **Fix correcto:**
    `ControllerRenderProps<ConsultaFormInput, FieldPath<ConsultaFormInput>>`. **Depende del
    anterior:** si cambia el genérico del `useForm`, cambia este tipo.
  - `:198` — `mode` desestructurado y nunca usado (el componente distingue por `consulta ? …`).
  - ⚠ El cambio **propaga** a `form.getValues()`, `form.setValue()` (`:279`, `:281`, `:292`) y al
    `field` de cada `FormField` (12 campos numéricos): hay que **compilar** para confirmar que la
    combinación RHF 7 + Zod 4 + `@hookform/resolvers` acepta la firma sin arrastrar otros errores.
- **✅ RESUELTO (2026-08-20) — el `currentView` "sin usar" de `calendar-view.tsx` se eliminó.**
  Este ítem estaba abierto como **decisión pendiente** desde el 2026-07-30 y pedía textualmente
  *"evaluar antes si ese re-render hace falta para el turnero"*. Se evaluó y **no hacía falta**:
  - **Qué se borró:** el `const [, setCurrentView] = useState('timeGridWeek')` (con su comentario) y
    los props **`viewDidMount` y `datesSet`** del `<FullCalendar>`, que eran sus únicos llamadores.
    Los props se fueron **enteros**, no como arrow vacías: `datesSet` es un punto de extensión
    legítimo de FullCalendar y un handler vacío invita a que alguien le cuelgue algo sin contexto.
  - **Por qué el re-render no sostenía nada:** ningún elemento del JSX depende del tipo de vista ni
    del rango de fechas —el título, los botones de navegación y el indicador de vista activa los
    pinta FullCalendar en su **propio DOM**—; no se lee la API de FullCalendar en el cuerpo del
    render (las 6 apariciones de `calendarRef` están en efectos, en el microtask o en handlers); y
    el único punto donde el tipo de vista decide qué se pinta (`eventContent`, que alterna entre el
    componente de mes y el de semana) lo obtiene de **`arg.view.type`**, el argumento que le pasa
    FullCalendar, no del estado.
  - ⚠ **Dato que además desinflaba la premisa:** en **navegación de fechas** el setter recibía
    siempre el mismo string y **React hacía bail-out sin re-renderizar**. El re-render sólo ocurría
    en los cambios de vista, donde era redundante — FullCalendar ya se había re-renderizado solo.
  - **La viñeta "Dato nuevo (2026-08-06)"** sobre el timing del `setCurrentView` respecto del
    microtask **dejó de aplicar** y se eliminó con el ítem. ⚠ El `queueMicrotask` en sí **no se
    tocó** y sigue plenamente vigente (`CLAUDE.md` → nota técnica 21).
- **✅ RESUELTO (2026-08-20) — `CATEGORIA_STYLES` dejó de exportarse.** La constante de estilos de
  categorías de `calendar-view.tsx` estaba declarada con `export` pero sus 4 usos eran todos
  internos del propio archivo; el único símbolo que alguien importa de ese módulo es `CalendarView`.
  Se quitó la palabra `export` y quedó local. **No se cambió** ni el nombre, ni el tipo, ni el
  contenido, ni los lugares donde se usa.

### Datos / catálogo
- **✅ RESUELTO (migración 045, 2026-08-20) — "Particular / Sin obra social": la ambigüedad se
  cerró eliminando la fila del catálogo.** El ítem original pedía *"verificar que no haya
  duplicación/ambigüedad"*; la verificación (2026-08-08) confirmó que sí la había, porque el texto
  existía **dos veces**: como **fila real** en la seed de `obras_sociales` (migración 001) y como
  **opción hardcodeada** del `<Select>` de `patient-form.tsx`. Las dos se veían idénticas en la UI y
  guardaban cosas distintas —la del catálogo escribía `obra_social_id = <id de esa fila>`; la
  hardcodeada deja al paciente **sin ninguna obra social**—, así que dos pacientes igualmente
  particulares quedaban modelados distinto según cuál de las dos clickeó quien hizo el alta, y
  cualquier filtro o agrupación por obra social los separaba.
  - **DECISIÓN DE PRODUCTO TOMADA: "sin obra social" se modela como AUSENCIA** — `obra_social_id
    IS NULL` y sin texto libre —, **nunca como una fila de catálogo**. El catálogo enumera
    coberturas, y "no tener cobertura" no es una cobertura. El literal pasó a ser un valor de
    **presentación**, no de datos.
  - ✅ **La fila se eliminó del catálogo** (migración **045**, gemela `MIGRACION-21`, ya aplicada),
    con un `UPDATE` previo que suelta la FK de los pacientes que la apuntaran — obligatorio, porque
    `pacientes.obra_social_id` no declara `ON DELETE` y el `DELETE` habría abortado con 23503.
    Idempotente: busca **por nombre** (no por id, que es un artefacto de la secuencia `SERIAL`) y
    afecta 0 filas si no existe.
  - ✅ **La opción hardcodeada del formulario SE QUEDA**, que es la que sobrevive de las dos.
  - ✅ **El literal se unificó** en la constante compartida `SIN_OBRA_SOCIAL_LABEL`
    (`lib/pacientes/obra-social.ts`), aplicada como fallback en los consumidores. Ver `CLAUDE.md` →
    Mapa de helpers compartidos.
  - ✅ **El listado de `/pacientes` ganó la opción de filtro** "Particular / Sin obra social", con
    el centinela `FILTRO_SIN_OBRA_SOCIAL` en la URL.
  - ⚠ **La descripción que este ítem traía del handler era FALSA y no se arrastra al cierre.**
    Decía que la rama `particular` escribía `obra_social_id = undefined` y `obra_social_otro = ''`.
    Hace tiempo que escribe **`null` y `null`**, ambos explícitos: el `undefined` se perdía en el
    `JSON.stringify` del submit y la columna conservaba el valor viejo (era un bug real, arreglado
    por su cuenta), y un `''` en `obra_social_otro` lo colapsa a `null` el `.transform()` del
    `pacienteSchema`. Las referencias a líneas del ítem viejo (`:244`, `:72-74`) también estaban
    corridas.
- **✅ RESUELTO PARCIALMENTE (migración 035, 2026-08-07) — faltaban obras sociales de la zona en el
  catálogo (IOSEP). CAPA 2 del bug de obra social; NO es código.** Detectado al diagnosticar el bug de
  la obra social que no se muestra (ver Bloque A → "Bugs menores detectados").
  - ✅ **IOSEP cargada.** La 035 la inserta con `ON CONFLICT (nombre) DO NOTHING` (idempotente:
    `obras_sociales.nombre` es `TEXT NOT NULL UNIQUE`). **No se tocó el seed de la 001** a propósito:
    esa migración ya está aplicada, editarla no cambiaría la base real y —como la secuencia no corre
    desde cero— daría la **falsa impresión** de que IOSEP está cargada en un entorno nuevo.
  - ⬜ **SIGUE ABIERTO — revisar qué OTRAS obras sociales comunes de la zona faltan**, para que en
    adelante se elijan de la lista (`obra_social_id`) en vez de escribirse a mano. Es tarea de
    **datos/catálogo** y **requiere al médico**: no se decide por criterio técnico.
  - ⬜ **SIGUE ABIERTO y es OPCIONAL — reasignar los pacientes ya cargados** de `obra_social_otro` a
    `obra_social_id` (p. ej. pasar a Paula a la IOSEP del catálogo). Sería una **migración de datos
    aparte**, y **no hace falta** para que se vean bien: con la Capa 1 ya resuelta, el texto libre se
    muestra correctamente.
  - **Nota:** `obra_social_otro` **no se elimina** — es intencional y seguirá existiendo para las
    obras sociales que no estén en la lista (decisión de producto registrada en el ítem del bug).

---

## Bloque B — Seguridad

La app maneja **datos sensibles de salud** de pacientes y debe adecuarse a la normativa
argentina de protección de datos (**Ley 25.326**, que clasifica los datos de salud como
"datos sensibles" con protección reforzada, y la normativa de la **Agencia de Acceso a la
Información Pública**). Hallazgos:

### Verificación pública de documentos (`/verificar/[codigo]`) — minimización de datos
- **✅ RESUELTO (migración 025, 2026-07-22) — minimización de datos.** La función
  `verificar_documento` ya **no expone** el DNI completo ni el contenido clínico. Ahora
  devuelve `paciente_dni_masked` (solo los últimos 3 dígitos) y **omite** el contenido.
  La página `src/app/verificar/[codigo]/page.tsx` consume la nueva forma y se quitó el
  bloque "Contenido Clínico". El nombre del paciente se mantiene (sin él la verificación
  no cumple su función).
- **✅ RESUELTO (migración 025) — hardening de la función.** `verificar_documento` ahora
  fija `SET search_path = public`, y se **revocó `EXECUTE` de PUBLIC** dejándolo solo para
  `service_role` (el rol del admin client) y `postgres`.
- **✅ RESUELTO (2026-07-24) — enumeración de códigos.** `codigo_verificacion` = 12 chars hex de
  `md5(random())`. Se agregó rate limit **30/min por IP** en `/verificar/[codigo]`
  (`src/app/verificar/[codigo]/page.tsx`), que corta el scraping/enumeración sin fricción para el
  uso legítimo; al superarlo responde una tarjeta neutra que no revela si el código existe.

### Aislamiento por tenant a nivel base de datos
- **✅ RESUELTO (migración 050, diciembre de 2026) — dos huecos en `profiles`, severidad ALTA.**
  Encontrados el 2026-12-16; verificados como cerrados en la base el 2026-12-18.
  - **Lectura:** la política `profiles_select` tenía la rama `get_user_role(auth.uid()) =
    'medico'` **sin filtro de consultorio**: cualquier médico leía el perfil de todos los
    usuarios (nombre, DNI, matrículas, firma digitalizada, sello y permisos).
  - **Escritura (el grave):** `profiles_update_own` dejaba actualizar la fila propia sin
    limitar columnas, y `authenticated` tenía UPDATE sobre todas. Un usuario podía cambiarse
    `role`, `medico_id` y sus permisos, y así entrar como asistente con todo habilitado al
    consultorio que quisiera.
  - **Por qué eran graves hoy:** el registro como médico está abierto (ver *Autenticación,
    sesiones y registro*), así que cualquiera podía hacerlo.
  - **Arreglo:** lectura acotada al propio consultorio, y UPDATE propio acotado a siete
    columnas de datos personales. Detalle y regla que queda: `CLAUDE.md` → nota técnica 51.
  - **Señales de uso indebido (revisadas el 2026-12-16): ninguna.** Los 6 asistentes
    vinculados tenían solicitud aprobada y no había usuarios nuevos en 30 días. ⚠ No descarta
    un uso pasado que se haya deshecho. La valoración legal de eso, si hiciera falta, es de un
    abogado.
- **✅ RESUELTO (migración 051, 2026-12-21) — seis casos de "la app respeta la regla, la base
  no la obliga".** Los tres anotados el 2026-12-16 y tres que aparecieron al relevar el
  2026-12-18. Todos requerían ser un usuario **del mismo consultorio**. Se vieron leyendo
  las reglas y el código; nunca se explotaron con una sesión real.
  - Una **consulta finalizada** se podía editar.
  - Se podía **borrar un paciente con su historia clínica** en cascada. El más serio.
  - Un **pedido o certificado emitido** se podía alterar, y uno anulado, volver a emitido.
  - El **PDF guardado** de un documento se podía pisar.
  - Un asistente **sin permiso de finalizar** podía crear una consulta ya finalizada.
  - Quien recibía un **mensaje** podía cambiarle cualquier columna.
  - Detalle, trampas y cómo se probó: `CLAUDE.md` → nota técnica 53.
- **⬜ ABIERTO (anotado el 2026-12-18) — lo que la 051 dejó afuera, a propósito.** Ninguno
  pierde historia clínica cargada en consultas.
  - **Un paciente que solo tiene turnos se puede borrar desde la base.** Los turnos quedan
    sin paciente. La regla 9 cuenta los turnos como actuación, pero solo lo frena el conteo
    del endpoint.
  - **La tabla vieja `historia_clinica` sigue en cascada.** Es el modelo anterior, dormido.
    Tenía 9 filas al 2026-12-18, 4 de ellas de pacientes sin consultas; **no se miró si
    tienen contenido**. Antes de darla de baja hay que mirarlo.
  - **Un estudio subido lo puede borrar el médico**, y la base también le deja borrar el
    archivo. Es una decisión anterior, no un hueco, pero conviene revisarla con el mismo
    criterio de conservación.
  - **Sobre un borrador de consulta** un usuario con permiso puede cambiar por API directa
    columnas que la app no toca (a qué paciente pertenece, quién lo creó). Limitarlo por
    columna obligaría a ampliar el GRANT cada vez que se agregue un parámetro clínico; se
    decidió no hacerlo ahora. Revisarlo en la generalización.
  - **`recetas`:** cuando se emitan, mismas reglas que pedidos y certificados.
  - **Un comentario del código quedó falso:** en el DELETE de pacientes dice que su conteo
    es "la única barrera real". Desde la 051 la clave foránea es la segunda. Corregirlo en
    la próxima rama que pase por ese archivo.
  - **Si dos personas actúan a la vez** (una carga una consulta mientras otra borra al
    paciente), ahora la base lo frena, pero la app responde un error genérico.
- **✅ RESUELTO (migración 054, 2026-12-28) — privilegios que nadie usaba.** Sin sesión ya
  no hay ningún privilegio sobre el esquema público; con sesión quedó solo leer y escribir
  filas (fuera TRUNCATE, que no pasa por RLS, y otros tres); las funciones auxiliares de
  las políticas ya no se ejecutan sin sesión; y los privilegios por defecto de las tablas
  nuevas quedaron igual de acotados. Ver `CLAUDE.md` → nota técnica 57. Lo que dejó abierto:
  - **⬜ Con sesión, las funciones auxiliares contestan sobre cualquier usuario.** Quien
    conozca el id de otro usuario puede averiguar su rol, su consultorio y sus permisos,
    aunque sea de otro consultorio. Gravedad baja (los ids no son públicos), pero cuenta
    para un producto abierto. La salida es que solo contesten sobre el propio usuario o
    el propio consultorio; hay que revisarlo contra todas las políticas que las usan.
  - **⬜ Borrar `check_asistente_ver_hc` y `check_asistente_editar_agenda`.** Ninguna
    política ni función las usa. Con ellas pueden irse las dos columnas viejas de
    `profiles` que leen, si tampoco las usa el código.
  - **⬜ Una función nueva sigue naciendo ejecutable por cualquiera.** No se puede cambiar
    por esquema. Queda como regla de cada migración (nota técnica 56).
  - **⬜ Menor:** en algunas tablas un usuario con sesión conserva el privilegio de
    escribir aunque ninguna política se lo permita (por ejemplo, el catálogo de obras
    sociales). No es un hueco; quitarlo las dejaría con las dos barreras.
  - **⬜ Menor:** las cuatro funciones de trigger siguen ejecutables por cualquiera. La API
    no las expone.
- **⬜ MENOR — varias políticas de UPDATE no tienen `WITH CHECK` explícito.** No es un hueco
  (sin él se reusa el `USING`), pero escribirlo las hace legibles. Y `avatar_url` quedó en el
  GRANT de `profiles` aunque la app no la escribe.
- **✅ RESUELTO para `estudios` (migración 026, 2026-07-22) — políticas de Storage por tenant.**
  El bucket `estudios` se creó **por migración** (privado, 10 MB, MIME pdf/jpeg/png/webp) con
  4 políticas RLS sobre `storage.objects` que **no** usan `auth.role() = 'authenticated'` a
  secas: aíslan por tenant comparando el primer segmento del path
  (`storage.foldername(name)[1]` = `medico_id`) contra `get_medico_id()`, atadas a
  `ver_historia_clinica` (el `DELETE` además exige rol médico). Además se **endurecieron las 4
  políticas de la tabla `estudios`** (antes cualquier asistente del tenant accedía; ahora
  exigen `check_permiso('ver_historia_clinica')`). Reconstruido en `schema.sql` → sección
  STORAGE.
- **✅ RESUELTO para `documentos` (migración 027, 2026-07-23) — políticas de Storage por tenant.**
  El bucket `documentos` (privado, 5 MB, solo `application/pdf`) se creó **por migración**, con 3
  políticas RLS sobre `storage.objects` aisladas por tenant (mismo patrón: `foldername(name)[1]`
  = `medico_id` contra `get_medico_id()`): select exige `ver_pedidos` OR `ver_certificados`;
  insert/update exigen `crear_pedidos` OR `crear_certificados`. **Sin política de DELETE a
  propósito** (regla 5: los documentos no se borran, solo se anulan) — difiere de `estudios`, que
  sí permite DELETE al médico. Reconstruido en `schema.sql` → sección STORAGE. **Pendiente
  todavía:** el bucket `difusion` **no existe**; cuando se agregue, versionar sus políticas con
  el mismo patrón.
- **✅ RESUELTO (migración 033, 2026-08-06) — faltaba la política de UPDATE en `bloqueos_agenda`.**
  La tabla tenía `SELECT`, `INSERT` y `DELETE` pero **nunca tuvo `bloqueos_update`** (desde la `005`),
  mientras que su hermana `turnos` **sí** tenía `turnos_update`: editar un bloqueo no persistía nada y
  el usuario recibía un **falso éxito**. La 033 la creó espejando `turnos_update`, y de paso
  **reemplazó `bloqueos_delete` y `turnos_delete`** —que eran solo-médico mientras los endpoints ya
  dejaban pasar al asistente, el mismo falso positivo— por el criterio de la agenda
  (`get_medico_id()` + `check_permiso('gestionar_turnos')`). Se sumaron **guardas de "0 filas"** en
  los endpoints. Detalle completo, decisión de producto, estado de H1–H5 y seguimientos abiertos en
  **Bloque A → "Agenda y RLS — bug raíz resuelto y seguimientos"**.
  > ⚠ **Lección transversal, no solo de esta tabla:** una **denegación de RLS en `UPDATE`/`DELETE`
  > no produce error** — el `USING` filtra filas y la operación devuelve 0 filas en silencio (solo
  > un `WITH CHECK` violado levanta `42501`). Cualquier endpoint que escriba y **no chequee cuántas
  > filas tocó** puede estar reportando éxito sin haber escrito nada. Vale tenerlo presente al
  > auditar el resto de los endpoints de escritura.
- **✅ RESUELTO para `bloqueos_agenda` (migración 037, 2026-08-07) — lectura sin permiso + rol
  `{public}`.** `bloqueos_select` era **tenant-only** (un asistente sin ningún permiso de agenda podía
  leer los bloqueos por PostgREST directo) y las 4 políticas se evaluaban para `{public}`. La 037 pide
  ahora **`ver_turnos` OR `gestionar_turnos`** y normaliza las cuatro a `TO authenticated`. Detalle y
  el porqué del `OR` en **Bloque A → "Agenda y RLS"**.
  - ✅ **El mismo hueco en `turnos` quedó CERRADO por la migración 039 (2026-08-11).** `turnos_select`
    exigía **solo `ver_turnos`**, así que un asistente con `gestionar_turnos` y sin `ver_turnos`
    escribía turnos que no podía leer —404 falsos y **falsos negativos de solapamiento**—. Desde la
    039 pide el **mismo `USING` que `bloqueos_select`**: `ver_turnos` OR `gestionar_turnos`. Las dos
    tablas de la agenda quedaron con el mismo criterio de lectura. Detalle en **Bloque A → "Agenda y
    RLS"**.
    ✅ **Y el ROL también quedó cerrado (migración 042, 2026-08-18):** las 4 políticas de `turnos`
    pasaron a `TO authenticated`, dentro de la normalización de las **49** que no declaraban `TO` en
    **18 tablas**. Detalle en **Bloque A → "Agenda y RLS"**.
- **`consultas_delete` se endureció (migración 038, 2026-08-08) — nota de seguridad.** La política
  ahora exige, además del tenant, que la fila esté en **`estado = 'borrador'`**. Es **defensa en
  profundidad de la regla de negocio 1 y de la Ley 26.529**: una consulta **finalizada** pasó a ser
  **imborrable desde la base**, para todos los roles y por cualquier vía (endpoint, PostgREST directo
  o un script futuro), sin depender de que el código se acuerde de chequearlo. El mismo cambio abrió
  el borrado de **borradores** al asistente **autor** (`creado_por`), que antes no podía y recibía un
  falso éxito. Ver Bloque A → *"descartar un BORRADOR de consulta"*.
- **RLS de tablas:** el modelo con `get_medico_id()` + `check_permiso()` está bien
  aplicado en las tablas de datos (ver `schema.sql`). Verificar dos huecos:
  - **Difusión** no tiene permiso granular: cualquier asistente vinculado ve/crea posts
    (`nav-items.ts` y RLS de `difusion_posts` no filtran por permiso). **Confirmado
    intencional** (decisión de producto, `CLAUDE.md` → nota técnica 14). El envío por email
    (2026-07-27) **hereda ese criterio**: `POST /api/difusion/enviar` valida solo pertenencia al
    tenant, sin chequeo de rol, así que cualquier asistente vinculado puede **enviar un
    comunicado a todos los pacientes**. Si alguna vez se restringe difusión con un permiso
    granular, este endpoint es uno de los lugares a atar.
  - ✅ **RESUELTO y AMPLIADO (migración 046 + tanda 1 de mensajería, 2026-08-21).** El ítem pedía
    *"confirmar que los grupales no filtren entre tenants"*. Los **grupales** ya estaban bien
    (`mensajes_ver` los acotaba con `medico_id = get_medico_id()`), pero la auditoría encontró
    **dos huecos peores que el que se sospechaba**:
    - **Ninguna** de las 4 políticas exigía **`acceso_mensajeria`**. El permiso nació en la `015`,
      **dos migraciones antes** que la mensajería (`017`), y cuando llegó su "uso futuro" nadie lo
      cableó a la RLS: quedó colgado ~30 migraciones. Un asistente con el permiso en FALSE que le
      pegara a **PostgREST directo** leía, escribía y borraba igual — la app lo frenaba, la base no.
      Era el **tercer y último** caso del mismo hueco en el esquema (`consultas` → `025`,
      `estudios` → `026`); con la 046 **no queda ninguna tabla en esa situación**.
    - El **tenant se aplicaba SOLO a la rama grupal**. Las dos ramas de mensajes **individuales**
      (`remitente_id = auth.uid()` y `destinatario_id = auth.uid()`) comparaban contra el usuario y
      **no miraban `medico_id`**, así que un individual **sobrevivía a un cambio de médico**: el
      asistente desvinculado seguía viendo los mensajes del consultorio anterior.
    **La 046** reescribió las 4 con `ALTER POLICY` (modifica **solo las expresiones**; el rol ya
    estaba en `authenticated` desde la 042) y le fijó `SET search_path = public` a
    **`get_medico_id()`**, la única `SECURITY DEFINER` del esquema que no lo tenía — y la más usada.
    **La tanda 1** hizo lo propio del lado de la app: las **siete** server actions de mensajería
    pasaron a validar el id, exigir el permiso y filtrar por tenant (`resolverAcceso`).
    ⚠ **Auditoría previa sobre la base viva:** 42 mensajes / 2 tenants, **cero** individuales con
    `medico_id` desalineado y **cero** huérfanos → el filtro nuevo **no ocultó nada** a nadie.
    ⚠ **Regla de producto establecida:** el tenant manda **también** sobre los individuales.
    ⚠ **Asimetría DELIBERADA leer/borrar** (el titular borra un individual entre asistentes pero no
    lo lee) y su consecuencia en el `DELETE … RETURNING`: `CLAUDE.md` → **nota técnica 29**.
    - ⬜ **PENDIENTE de UNA LÍNEA, para la próxima migración que toque el dominio:** el
      `COMMENT ON COLUMN public.profiles.acceso_mensajeria` sigue diciendo
      *"(preparado para uso futuro)"*, texto que puso la `015`. Con la 046 **dejó de ser futuro**:
      la columna la exigen las 4 políticas de `mensajes_internos`. Es solo el comentario —ningún
      comportamiento depende de él—, así que no justifica una migración propia; sí conviene
      corregirlo cuando haya una.
  - **`mensajes_lecturas` quedó FUERA de la 046, a propósito — no es un olvido.** No tiene columna
    de tenant (sus columnas son `mensaje_id`, `user_id`, `leido_at`) y sus dos políticas ya acotan a
    `user_id = auth.uid()`: un usuario solo ve **sus propias lecturas**, así que **no hay fuga de
    datos ajenos**. Aplicarle el mismo criterio exigiría un `EXISTS` contra `mensajes_internos`
    (patrón `estudios`), que es un cambio con su propio diseño y se decide aparte. ⚠ Sigue **sin
    política de UPDATE**: los upserts van con `ignoreDuplicates` (ver Bloque A).

### Autorización a nivel de APLICACIÓN (defensa en profundidad sobre la RLS)

> Los tres ítems de acá abajo eran el **mismo hallazgo repetido**: la RLS frenaba de verdad, pero la
> aplicación no chequeaba nada, así que el usuario recibía un **error genérico** (o directamente un
> formulario que iba a fallar) donde correspondía un **403 con motivo**. Cerrados en el Grupo 4
> (2026-08-16) con `resolverAcceso`.

- **✅ RESUELTO (2026-08-16) — endpoints de pedidos, certificados y pacientes sin chequeo de permiso
  en la app.** `GET`/`POST` de `/api/pedidos` y `/api/certificados`, y `GET`/`POST` de
  `/api/pacientes` (colección), resolvían tenant con `resolverTenant` y **no miraban el permiso**:
  solo los frenaba la RLS. Ahora piden con `resolverAcceso` **exactamente lo mismo que la política de
  esa tabla** — los `GET` el permiso de lectura (`ver_pedidos` / `ver_certificados` /
  `ver_pacientes`) y los de escritura el de creación/edición (`crear_pedidos` /
  `crear_certificados` / `editar_pacientes`).
  ⚠ El alta de pacientes exige **`editar_pacientes`**: no existe un `crear_pacientes`, y es el mismo
  permiso que pide `pacientes_insert`.

- **✅ RESUELTO (2026-08-16) — cuatro formularios se abrían por URL sin chequear permiso.**
  `/pedidos/nuevo`, `/certificados/nuevo` y `/pacientes/nuevo` no consultaban `profiles` ni llamaban
  a `verificarPermiso`, y el `?edit=true` de la ficha solo miraba `archivado`. Un asistente sin el
  permiso veía el formulario completo y **el rechazo llegaba recién al guardar**. Las tres páginas
  llevan ahora la guarda con `resolverAcceso` (`sin-permiso` → `/sin-acceso`, `sin-tenant` →
  `/dashboard`, `sin-perfil` → `/login`) y el `?edit=true` quedó gateado por el permiso.
  ⚠ **Es autorización, no UX:** distinto del grisado de botones, que es solo la capa visible.

- **✅ RESUELTO (2026-08-16) — el turnero autorizaba con un criterio que ABRÍA ante un valor
  inesperado.** Sus 7 sitios preguntaban `profile?.<permiso> === false`, que con un permiso
  `null`/`undefined` **no dispara el guard**. Era seguro **solo porque las columnas son
  `BOOLEAN NOT NULL DEFAULT FALSE`** — o sea, por una constraint de la base y no por el código.
  Al migrar a `resolverAcceso` pasaron al criterio **fail-closed** (`!permiso`), que ante lo
  inesperado deniega. **Cambio estrictamente más restrictivo: no habilita nada que estuviera
  cerrado**, y con las columnas actuales no altera ningún caso real.

- **✅ RESUELTO (2026-08-20) — la página de historia clínica leía al paciente sin filtro de tenant
  en el código.** `(app)/pacientes/[id]/historia/page.tsx` consultaba `pacientes` con `.eq('id', id)`
  a secas, apoyándose enteramente en la RLS, **teniendo el `tenantMedicoId` ya resuelto tres líneas
  más arriba** y usándolo en la query de `consultas` de abajo. Se le agregó
  `.eq('creado_por', tenantMedicoId)`, con el mismo comentario justificativo que usa el listado.
  - **No era explotable:** `pacientes_select` exige `creado_por = get_medico_id()`, así que un
    paciente ajeno ya devolvía 0 filas y caía en el mismo `notFound()`. Es **defensa en profundidad**,
    y no cambia qué filas vuelven.
  - ⚠ **La columna es `creado_por`, NO `medico_id`** (`pacientes` es la excepción del esquema). En
    ese mismo archivo conviven las dos formas y **ambas son correctas**: la query de `consultas` sí
    usa `medico_id`. No unificarlas.
  - ⬜ **SIGUE ABIERTO — el mismo patrón queda en otras 6 queries a `pacientes`**, todas cubiertas
    por la RLS y ninguna explotable: las **dos** de `(app)/pacientes/[id]/page.tsx` (la de
    `generateMetadata` y la principal), `(app)/pacientes/[id]/estudios/page.tsx`,
    `api/pacientes/[id]/historia/pdf/route.ts`, y las de `dashboard/{stats-cards,recent-patients}.tsx`.
    ⚠ Dos de ellas llevan un comentario que dice que se apoyan en la RLS **a propósito**, así que no
    fue un olvido. El candidato más claro si se decide cerrarlo es `(app)/pacientes/[id]/page.tsx`,
    hermano directo del que sí se corrigió.
    *(Distinto es el caso de `/pedidos` y `/certificados`: esas tablas **no tienen** columna de
    tenant directa —su tenant es indirecto vía `pacientes`—, así que la excepción del criterio las
    cubre y ahí no hay nada que agregar.)*

### Autenticación, sesiones y registro
- **⚠ Auto-registro como médico (riesgo conocido, aceptado por ahora).** `handle_new_user`
  acepta `role` desde `raw_user_meta_data` con whitelist `('medico','asistente')`, y el form de
  registro ofrece elegir "médico" (`src/app/(auth)/actions.ts:93-96`). Cualquiera que llegue a
  `/registro` puede crearse como **médico** y abrir un tenant propio. **Solución prevista:** un
  **panel de administración con aprobación de altas de médicos**; hasta entonces se deja como
  está. **Severidad ALTO.** Ubicación del backend: `supabase/migrations/_historico/014_security_fixes.sql`
  (`handle_new_user`; hoy la función vive también en el `§5` del baseline).
- **✅ RESUELTO (migración 031 + `src/lib/rate-limit.ts`, 2026-07-24) — rate limiter efectivo.**
  El rate limiter vivía en un `Map` en memoria del proceso: en Vercel serverless los contadores
  no se compartían entre instancias y **el login no tenía protección real de fuerza bruta**.
  Ahora el conteo persiste en `public.rate_limits` (RLS on sin políticas) vía la función atómica
  `check_rate_limit` (EXECUTE solo `service_role`), llamada con el admin client (el login ocurre
  sin sesión). **Fail-open** con timeout de 2s. Límites: login 5/min (IP+email), registro 3/min
  (IP), `/verificar/[codigo]` 30/min (IP); las rutas API conservan sus límites por `user.id`. La
  limpieza de ventanas viejas se sumó al cron de recordatorios. Migrar a Redis a futuro sería
  reescribir solo ese módulo (interfaz aislada). Ver `schema.sql` → sección RATE LIMITING.
- **✅ RESUELTO (2026-07-24) — H6: comparación del `CRON_SECRET` no timing-safe.**
  `api/cron/recordatorios/route.ts` comparaba el bearer con `!==` (fuga de timing). Ahora usa
  `crypto.timingSafeEqual` (helper `safeEqual` que iguala por longitud primero, sin lanzar).
- **✅ RESUELTO (2026-07-24) — H7: `getIp` caía a `'unknown'`.** El helper de IP mejoró la
  extracción (`x-forwarded-for` primer valor → `x-real-ip`, ambos con `trim()`). Cuando de verdad
  no hay ningún header (solo fuera de Vercel: dev local) se mantiene `'unknown'` a propósito
  —documentado en el código—: en Vercel `x-forwarded-for` siempre está y no es falsificable, y el
  login igual diferencia por email en la key. Se descartó fail-open-en-unknown (un atacante podría
  desactivar el límite borrando el header).
- **Sesiones/tokens:** sesión en cookies vía `@supabase/ssr`; `proxy.ts` valida con
  `getUser()` en cada request. Revisar expiración/refresh y flags de cookie
  (`HttpOnly`/`Secure`/`SameSite`) en el entorno productivo (los fija `@supabase/ssr`, no el
  repo; A VERIFICAR en producción, DevTools → Application → Cookies).

### Transporte, cabeceras y cifrado
- **⏸ Endurecer la CSP — Fases 1a y 1b HECHAS y en producción; la Fase 2 (sacar
  `script-src 'unsafe-inline'`) queda CONGELADA.** Estado al **2026-08-25**:
  > **DECISIÓN TOMADA (2026-08-25): el trabajo sobre la CSP se congela.** La CSP **permisiva
  > actual sigue vigente y sigue protegiendo**; la endurecida sigue en **report-only** y **NO
  > debe activarse**. La bloquean **DOS cosas independientes** —abajo—, y una de ellas dejaría
  > la aplicación **inaccesible**. No es un "falta un empujón": es un alto deliberado.
  - **✅ Fase 1a — enforcement (`next.config.ts`, 2026-07-28).** Se agregaron `object-src 'none'`
    y **`base-uri 'self'` + `form-action 'self'`** — estas dos **no heredan de `default-src`**, así
    que hasta ahora estaban **sin restricción**: era un agujero real (inyección de `<base>`,
    posteo de formularios a terceros). Se sumó `upgrade-insecure-requests` **solo en producción**
    (en dev se entra por IP de LAN sobre HTTP y forzar https rompería ese acceso). Se **quitaron
    permisos muertos**: `fonts.googleapis.com` (`style-src`), `fonts.gstatic.com` (`font-src`) —
    Inter la auto-hostea `next/font` — y `https://*.supabase.co` (`img-src`) — Storage se sirve
    por proxy same-origin, el navegador nunca pega a Supabase por imágenes.
  - **✅ Fix `font-src 'self' data:` (2026-07-29). ⚠ NO volver a quitar el `data:`:** FullCalendar
    embebe su fuente de íconos `fcicons` como `data:application/x-font-ttf`; sin `data:` el
    turnero pierde los íconos (violación real vista en producción).
  - **✅ Fase 1b — CSP de ensayo en report-only (`src/proxy.ts`, 2026-07-29).** El middleware
    emite `Content-Security-Policy-Report-Only` con **nonce por request**, conviviendo con la CSP
    de enforcement (que sigue siendo el piso). **No bloquea nada.** Ensaya
    `script-src 'self' 'nonce-…' 'strict-dynamic'` **sin `'unsafe-inline'`**; el resto de las
    directivas copia la enforcement. Sin `report-uri`/`report-to`: las violaciones se leen en la
    consola del navegador.
  - **⚠⚠ SON DOS BLOQUEANTES INDEPENDIENTES, NO UNO CON UN SUB-PENDIENTE. Esta lista decía lo
    contrario y estaba AL REVÉS** — trataba lo de las rutas prerenderizadas como algo
    "subordinado" y afirmaba que arreglarlo "no destraba nada mientras el nonce no se propague".
    **Es exactamente al revés: el segundo bloqueante sobrevive al primero.** Aunque la plataforma
    se arreglara mañana, `/login` y `/registro` seguirían **sin nonce**, y con `'strict-dynamic'`
    activo el navegador **ignora `'self'`** → sus scripts quedarían **BLOQUEADOS**. `/login` es la
    **puerta de entrada de la aplicación**: **activar el enforcement hoy la dejaría inaccesible.**

  - **BLOQUEANTE 1 — el nonce se pierde entre el middleware y el renderizador, EN LA PLATAFORMA.
    El código del proyecto es correcto.** Medición del **2026-08-25**, contra producción y contra
    local:
    | Medición | `<script>` totales | con nonce |
    |---|---|---|
    | Ruta **dinámica**, `next start` **local** | 16 | **16** |
    | **La misma ruta dinámica**, en **producción** | 16 | **0** |
    - **Descartado que sea CACHÉ:** la respuesta de producción llegó con **indicación explícita de
      fallo de caché y edad cero** — o sea **generada en el momento** para ese pedido, no servida
      de un almacenamiento intermedio.
    - **Descartado que el diferenciador sea el TARGET DE BUILD:** se compiló **con salida
      standalone y sin ella**, y el HTML resultante fue **idéntico byte por byte** en las dos
      rutas probadas.
    - **Turbopack ya estaba descartado** (el mismo build local sí inyecta el nonce).
    - **Conclusión:** el eslabón que falla es la propagación de los **request headers del
      middleware a la función de render** en la plataforma de despliegue. El middleware corre como
      **Edge Function separada**; `NextResponse.next({ request: { headers } })` propaga por el
      mecanismo interno **`x-middleware-override-headers`**, y Next extrae el nonce del **request
      header** (`node_modules/next/dist/server/app-render/app-render.js:166`): si el header no
      cruza, no hay nonce que inyectar. **No hay nada que arreglar en este repositorio.**
  - **BLOQUEANTE 2 — `/login` y `/registro` se PRERENDERIZAN en build time, y por eso NUNCA van a
    recibir nonce. NO es un fallo de plataforma: es POR DISEÑO.** Un documento congelado en build
    **no puede** llevar un valor que se genera **por request**. Es una propiedad del
    prerenderizado, no un bug — y por lo tanto **no se arregla esperando a que la plataforma
    mejore**. La salida documentada es forzar esas rutas a dinámicas con `await connection()` en
    cada page
    (`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md:195-217`), a costa
    de perder su prerenderizado. **Es una decisión pendiente, no una tarea mecánica.**
  - **Alternativas a explorar si el nonce no se puede propagar:** CSP por **hashes** de los
    scripts, o **`experimental.sri`** (Subresource Integrity generada por Next). ⚠ **Las dos
    esquivan el bloqueante 1 pero también el 2**, que es su principal atractivo: no dependen de
    que nada se genere por request.
  - **⚠ Nota permanente de MÉTODO: para contar `<script>` nonceados, la opción de CONTEO de grep
    MIENTE.** El HTML que emite Next viene **en una sola línea**, y esa opción cuenta **líneas
    que coinciden**, no coincidencias: devuelve siempre **0 o 1**. Así, "ningún script nonceado"
    y "los 16 nonceados" **dan el mismo número**, y dos mediciones opuestas parecen idénticas.
    **Costó tiempo real en este diagnóstico.** Se cuenta bien con la opción de
    **solo-coincidencias** canalizada a un contador de líneas. Vale para cualquier conteo sobre
    HTML servido. Registrado en `CLAUDE.md` → **nota técnica 38**.
  - **Nota permanente: `style-src 'unsafe-inline'` es IRREDUCTIBLE — no intentar sacarlo.**
    Radix/shadcn (y Sonner, FullCalendar) fijan **atributos `style=""`** para posicionar
    popovers/selects/diálogos, y **los nonces NO aplican a atributos `style`** (solo a elementos
    `<style>`/`<script>`). Sacarlo rompería el posicionamiento.
- **Ya presentes:** HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy`, la CSP de enforcement (`next.config.ts`, endurecida en la Fase 1a) y la
  CSP de ensayo en report-only (`src/proxy.ts`, Fase 1b).
- **En reposo:** Supabase cifra el storage/DB en reposo por defecto — documentarlo como
  control existente. Datos sensibles guardados como **base64 en columnas** (`firma_url`,
  `logo_url`, y binarios de estudios) — revisar tamaño y exposición.
- **Logs:** ✅ verificado (diagnóstico 2026-07-24) que ni `SUPABASE_SERVICE_ROLE_KEY` ni datos de
  pacientes crudos se loguean (los `console.error` loguean el objeto error; el cron avisa "NO
  loguear datos personales" y solo loguea el `turno.id`). El admin client se usa en `/verificar`
  y en actualización de permisos, sin filtrar la key.
- **`/verificar/[codigo]` — enumeración de códigos:** ✅ mitigado con rate limit **30/min por IP**
  (2026-07-24). El código es de 12 hex; el límite corta el scraping sin fricción para el uso real.

### Comunicaciones a pacientes — consentimiento y baja (Ley 25.326)
- **⚠ Falta el opt-out de difusión. Bloqueante de go-live.** Desde 2026-07-27 la app **envía
  emails a los pacientes** (difusión por Resend), pero no registra el **consentimiento** para
  recibirlos ni ofrece un mecanismo de **baja**. Marcado como TODO en el pie de
  `src/lib/email/difusion-template.ts`. Detalle y alcance del trabajo en Bloque A → "Difusión —
  opt-out / consentimiento".

### Residencia de datos — transferencia internacional (Ley 25.326)
- **⚠⚠ ACTUALIZACIÓN (2026-12-08) — EL BLOQUEANTE YA SE CRUZÓ.** El ítem de abajo decía que
  había que migrar *antes de cargar el primer paciente real*. **Hay pacientes reales cargados
  desde septiembre de 2026** y el proyecto **sigue en `us-east-1`** (verificado el 2026-12-03).
  - **Magnitud al 2026-12-03:** 68 pacientes y unas 26 consultas
    por mes desde septiembre. Cada mes que pasa la mudanza es más pesada.
    ⚠ **Ese conteo era global e incluía cuentas de prueba.** Precisión del 2026-12-14: los
    datos reales son los de **un solo consultorio**. El consultorio con más actividad, que por
    fechas y volumen es el real, tiene **58 pacientes y 87 consultas finalizadas**, unas 25 por
    mes desde septiembre. La conclusión no cambia: son datos de salud reales en `us-east-1`.
  - **Decisión del 2026-12-08:** la migración **se posterga, sin fecha** ("después lo vemos").
    No está en el orden de la hoja de ruta.
  - *Recomendación, todavía no decidida:* encararla **antes** de las secciones nuevas. La
    tanda de estética terminó el 2026-12-11, cada mes suma unas 26 consultas a mudar, y
    Estadísticas y Contabilidad agregan tablas que también habría que mover.
  - **Mientras tanto:** toda migración de esquema toca historia clínica real (verificación
    previa siempre), y la difusión por email **no debe usarse con pacientes reales** hasta
    tener la baja voluntaria.
  - La valoración legal de la situación actual corresponde a un abogado, no a este archivo.
- **Migrar la región de Supabase antes de producción.** El proyecto está hoy en un
  servidor de **EE.UU. (North Virginia)**. La Ley 25.326 regula la **transferencia
  internacional** de datos personales: antes de cargar el **primer paciente real** hay que
  **migrar el proyecto a una región de protección adecuada (UE)** o resolver el
  **consentimiento expreso** del paciente para la transferencia. Aplica **antes de
  producción**; en desarrollo con datos de prueba no aplica. La migración de región requiere
  **plan Pro de Supabase**. Es un bloqueante de go-live, no un pulido opcional.

### Defensa en profundidad — borrado de documentos a nivel base
- **✅ RESUELTO (migración 025, 2026-07-22).** Se dropearon las políticas RLS
  `pedidos_delete` y `certificados_delete`. Sin política de `DELETE`, Postgres niega el
  borrado aunque alguien llegue por otra vía (service role o un cliente que reintroduzca la
  llamada). El borrado físico ya estaba quitado a nivel de aplicación; esto lo cierra a nivel
  base. `schema.sql` actualizado.

### RLS huérfanas en `consultas` (hallazgo de la auditoría)
- **✅ RESUELTO (migración 025, 2026-07-22).** La auditoría de la base real encontró dos
  políticas huérfanas (`medico_full_access`, `asistente_access`) que existían solo en la base
  (no en migraciones) y daban a **cualquier asistente vinculado** acceso `ALL` a las consultas
  del tenant, salteando `check_permiso()` (rompía la regla de negocio 1 a nivel base). Se
  dropearon ambas; quedan solo las correctas (`consultas_select/insert/update/delete`).

---

## Bloque C — Estético

Unificación visual y pulido de interfaz. El sistema resultante está documentado en
`DESIGN.md`; las trampas que dejó, en `CLAUDE.md` → notas técnicas 32–35.

> **Diciembre de 2026:** hubo una segunda pasada estética (sidebar, contenedor del título,
> fechas del calendario, día actual, límite de la vista mes y estados del turno). Está
> registrada en Bloque A → *Tanda de diciembre de 2026*, y sus valores y mediciones en
> `DESIGN.md`. Las trampas que dejó: `CLAUDE.md` → notas técnicas 43 y 45.

### ✅ CERRADOS por la tanda de pulido visual

- **✅ Colores fuera del sistema de tokens.** Toda la app migró a tokens semánticos: se
  crearon las familias `success` / `warning` / `info` (con su `-foreground`) y la variante
  **`-strong`** para texto. Barrido final: **cero** clases de paleta cruda de Tailwind fuera
  de `/verificar`. ⚠ **`/verificar/[codigo]` queda afuera A PROPÓSITO** — ver `DESIGN.md` →
  *Excepciones deliberadas*. No es deuda.
- **✅ Layout inconsistente entre secciones.** De las **22 páginas con UI** del área autenticada,
  **21 usan `shared/page-header`** —17 directo y 4 a través del componente que renderiza su
  contenido (los detalles de pedido, certificado y difusión, y la historia clínica)— y todas
  siguen el mismo patrón de contenedor. La 22ª es `/sin-acceso`, una pantalla de estado vacío
  centrada que no lleva encabezado de sección a propósito.
  ⚠ **El diagnóstico original estaba mal en dos puntos:** daba por "consistentes" a
  pacientes, pedidos, certificados y notas —que en realidad tenían anchos distintos entre
  sí (`max-w-5xl`, `max-w-3xl`, sin acotar)— y **omitía por completo** las páginas de
  detalle, formulario y perfil, más la historia clínica.
- **✅ Fuente mono fantasma.** ⚠ **El ítem describía mal la consecuencia.** No era que
  faltara *cargar* una fuente: `--font-mono` apuntaba a `--font-geist-mono`, una variable
  que **no existía en ningún archivo**. Una `var()` sin definir invalida la declaración en
  silencio, así que los ~19 usos de `font-mono` (DNI, N° de afiliado, matrícula, códigos de
  verificación) **renderizaban en Inter**, no en monoespaciada. Resuelto apuntando a una
  **pila del sistema**, sin cargar nada por red.
- **✅ Radios hardcodeados.** ⚠ **El ítem apuntaba al blanco equivocado.** `rounded-xl` y
  `rounded-2xl` **SÍ pertenecen** a la escala del proyecto: `@theme inline` redefine
  `--radius-xl` y `--radius-2xl` sobre `--radius`. Lo que estaba realmente fuera de escala
  eran **4 usos de `rounded` a secas** (el default de Tailwind, 0.25rem), ya llevados a
  `rounded-sm` / `rounded-md`.
- **✅ Componentes stub sin usar.** ⚠ **El ítem se contradecía con el propio archivo**, que
  ya los daba por eliminados en *Limpieza de código muerto* (2026-07-23) — y con distinto
  número: acá decía 12, allá 11. Queda **1**, a propósito: `lib/pdf/receta-template.tsx`.
- **✅ Dark mode a medias.** **Descartado como decisión de producto**: no existe y no se va a
  implementar. Se eliminaron el bloque de tokens alternativo, las 91 clases con prefijo de
  tema y la declaración de la variante. ⚠ La que quedó en `globals.css` la deja **inerte**;
  borrarla la reactivaría por preferencia del sistema operativo — ver `CLAUDE.md` → nota 34.
- **✅ Contraste / accesibilidad — AHORA COMPLETO (medición del 2026-08-25).** El sistema
  sostiene dos umbrales verificados: **4.5:1 para texto** (variante `-strong`) y **3:1 para
  íconos** (token base). Lo que quedaba abierto —los tintes de categoría del turnero y el texto
  secundario sobre fondo tenue— **se midió con instrumento validado: 13 pares, 12 conformes.**
  - **La única no conforme: la barra de acento y el punto de la categoría `recordatorio`**,
    contra su propio tinte de fondo → **2.23–2.27** frente a un umbral de **3:1**. Falla porque
    ese **ámbar es el color más claro de las cinco categorías**.
  - **DECISIÓN TOMADA: no se cambia el color.** Bajo el criterio de contraste de **elementos no
    textuales**, un componente cuya información **está disponible por otra vía** no constituye
    fallo: el evento lleva además **ícono y texto**, ambos **por encima de 7:1**.
  - ⚠⚠ **CONSECUENCIA QUE HAY QUE CONOCER ANTES DE TOCAR EL TURNERO: el ícono de categoría NO es
    decorativo — es lo que sostiene esa conformidad.** Quien lo elimine por criterio visual
    convierte una excepción tolerada en un **fallo real**, y **sin ningún error visible**. Está
    documentado donde lo va a leer quien toque el color: `DESIGN.md` → *Colores de las categorías
    del turnero*, junto a la tabla; y `CLAUDE.md` → **nota técnica 37**.
  - ⚠ **Dato secundario con poca holgura:** el **texto secundario sobre fondo tenue** da **4.83**
    contra un umbral de **4.5**. Conforme, pero por 0.33: **si se toca la paleta neutra hay que
    volver a medirlo.**
- **✅ Bloqueo dibujado a media franja** (el ítem cosmético de acá abajo, ampliado
  2026-08-11). Resuelto con `slotEventOverlap={false}` en el calendario: los eventos
  solapados se reparten el ancho en columnas limpias, sin encaballarse. Se conserva el
  registro porque explica el porqué de esa opción.

### Tareas chicas de barrido

Cosas menores que no bloquean nada y conviene resolver juntas.

- **✅ RESUELTO (2026-08-25, migración 048) — se eliminó la columna `turnos.color`.**
  Era una **columna zombi**: se **validaba** (`colorHexSchema`) y se **escribía**, pero **ningún
  código la leía para renderizar** — el color de un evento sale de su `categoria`. En la base no
  había CHECK, índice, vista, función ni política que dependiera de ella, así que el `DROP COLUMN`
  no arrastró nada (va **sin `CASCADE`** a propósito: una dependencia inesperada debe hacer
  fallar la migración, no llevarse el objeto por delante).
  - **Qué salió del código, además de la columna:** el campo en el schema de validación de turnos
    (sus **dos** ocurrencias — la del schema base y la del de actualización), sus **dos**
    declaraciones de tipo, la línea del insert del endpoint del turnero, las **tres** semillas del
    formulario y el helper **`colorHexSchema`**, que quedó sin consumidores.
  - ⚠ **El PATCH de un turno individual NO necesitó tocarse**, aunque persistía la columna: hacía
    `.update()` con el objeto **entero** devuelto por el schema de actualización, así que la
    escritura latente **desapareció sola** al sacar el campo de ahí. Vale la pena recordarlo: una
    columna puede escribirse desde un archivo que **no la nombra en ninguna línea**.
  - **Intactos:** el sistema de categorías completo (variables y clases de categoría en
    `globals.css`, `constants/turno-categorias.ts`, el selector del formulario) y el array de
    tipos de certificado.
  - Documentado en `CLAUDE.md` → nota técnica 7 (numeración) y `DESIGN.md` → *Colores de las
    categorías del turnero*.
- **✅ RESUELTO (2026-08-25) — se eliminó el mapa huérfano `CERTIFICADO_TIPO_LABELS`.**
  `src/lib/validations/pedido.schema.ts` lo exportaba y **nadie lo importaba** (una sola
  aparición en todo el repo: su propia declaración). Se borró **solo el huérfano**; la copia
  privada y viva `TIPO_LABELS` de `src/lib/pdf/certificado-template.tsx` **no se tocó**, igual
  que el array de tipos y el tipo TS que deriva de él, los dos en uso.
  - **⚠ La objeción que este ítem levantaba —"hay que decidir primero qué texto lee el paciente"—
    resultó NO APLICABLE hoy, por un motivo que el ítem no registraba:** verificado que
    **`certificados.tipo` no se carga desde ningún formulario**, que el schema lo declara
    **opcional y de redacción libre**, y que **todos los certificados existentes lo tienen en
    NULL**. Con `tipo` nulo la plantilla resuelve cadena vacía, así que **la etiqueta de tipo
    nunca se imprime**: borrar el mapa exportado no pudo cambiar nada de lo que ve un paciente.
  - **⚠ Pero la divergencia sigue latente y hay que resolverla SI ALGUNA VEZ se habilita la carga
    del tipo desde la UI**, porque los dos mapas **no decían lo mismo**:

    | clave | huérfano (ya eliminado) | vivo (plantilla PDF) |
    |---|---|---|
    | `reposo` | Reposo | **Reposo Médico** |
    | `otro` | Otro | **Certificado Médico** |

    *(`aptitud_fisica`, `diagnostico` y `libre_deuda` coincidían.)* Qué texto lee el paciente lo
    define **el médico**, no una limpieza de código. Queda registrado en `CLAUDE.md` → regla de
    negocio 5.
- **✅ RESUELTO (2026-08-25) — el QR de pantalla y el del PDF comparten una sola fuente de
  verdad.** `components/shared/qr-verificacion.tsx` derivaba la base **solo del header `Host`**,
  ignorando `NEXT_PUBLIC_SITE_URL`, mientras que `getBaseUrl` prioriza la env var (lo que manda la
  **nota técnica 11**, escrita justamente porque el `Host` lo controla el cliente). Ahora el
  componente **importa y usa `getBaseUrl`**: no hay dos derivaciones, hay una función.
  - **La firma del helper se amplió a un tipo ESTRUCTURAL** —cualquier objeto con cabeceras que
    tengan un método de lectura— en vez del tipo request de Next. Así acepta **tanto** el request
    de un Route Handler **como** las cabeceras de un Server Component, **sin casts** y **sin tocar
    los 4 llamadores existentes**. Detalle y justificación en `CLAUDE.md` → **nota técnica 36**.
  - ⚠ **LÍMITE, y no es menor: esto corrige el QR de PANTALLA, que se recalcula en cada render.
    Los PDF YA EMITIDOS conservan el QR grabado al momento de emisión y NO se regeneran** (regla
    de negocio 5: el PDF congelado es inmutable). **No hubo backfill.** Un documento emitido con
    una base incorrecta sigue como está; lo que manda sobre el estado es igual la página
    `/verificar/[codigo]`, y el código textual permite verificarlo a mano.
  - ⚠ **Observación abierta, señalada y NO resuelta:** `getBaseUrl` vive en el módulo de
    utilidades de **PDF**, que se declara a sí mismo **pesado y solo-servidor** (usa el admin
    client y renderiza el motor de PDF), pero **ya no es un helper de PDF** — ahora lo consume un
    componente de pantalla. Mudarlo a un módulo neutro sería **mecánico** (no tiene ninguna
    dependencia del resto de ese archivo: se muda entero y quedan 5 imports que reapuntar), pero
    **es otra tarea y no se hizo**.

### Registro histórico

- **✅ RESUELTO — COSMÉTICO (2026-08-08, ampliado 2026-08-11) — un bloqueo creado sobre un turno que
  NO ocupa la franja se dibujaba a MEDIA FRANJA. Severidad MUY BAJA.** Efecto secundario visible del criterio de
  solapamiento: cuando un turno no ocupa, se puede crear un bloqueo encima de él, y ahí
  **FullCalendar apila los eventos solapados** y el bloqueo se pinta con la mitad del ancho, como si
  cubriera medio horario.
  - **⚠ La SUPERFICIE se amplió con la Tanda A del Grupo 2 (2026-08-10), y el conjunto cambió — no
    solo creció.** Antes (`6cd48c2`) los estados que no ocupaban eran **dos**: `cancelado` y
    `pendiente_confirmar`. Ahora son **tres**: **`cancelado`, `ausente` y `reprogramado`** — y
    **`pendiente_confirmar` volvió a OCUPAR**, así que ese camino al bug desapareció y aparecieron
    dos nuevos. Fuente única del criterio: `src/lib/agenda/solapamiento.ts` (`CLAUDE.md` → nota 23).
  - **Es solo pintura:** el bloqueo cubre el rango completo y se respeta al agendar; lo único raro es
    el ancho del evento.
  - **✅ Cómo se resolvió:** `slotEventOverlap={false}` en `<FullCalendar>`. Con el default
    (`true`) el motor de la grilla horaria **duplica el ancho** de cada columna, así que el
    segundo evento arrancaba a mitad de franja y quedaba encimado; con `false` se reparten el
    ancho limpio y los dos se ven completos. ⚠ **`eventOverlap` NO servía**: es una opción de
    **interacción** (limita el arrastre), no de dibujo, y habría restringido la UI a menos de lo
    que el servidor permite. `eventOrder` quedó en su default: una vez que ningún evento tapa a
    otro, el orden solo decide qué columna ocupa cada uno.
