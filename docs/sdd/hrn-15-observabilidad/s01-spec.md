# Spec S01 — Log de ejecución e instrumentación de skills (HRN-15)

- **Cambio:** HRN-15 — Observabilidad y auto-mejora del harness
- **Slice:** S01
- **Fase:** Spec
- **Plataforma declarada en el Charter:** Windows 11 / NTFS. Shell primario PowerShell 5.1+ (Bash disponible pero NO es la plataforma de referencia).
- **Estado:** tercer rework aplicado tras el gate de `rmv-security`; propuesto para re-verificación
- **Artefacto asociado:** [`threat-model.md`](threat-model.md) — modelo de amenazas STRIDE de S01 (ver sección 4)
- **Hallazgos cerrados en el PRIMER rework:** H-005 (HIGH, robo de lock a propietario vivo → RF-8.0/RF-8.3, CA-22), H-004 (MEDIUM, contradicción retención/rotación → RNF-3/RNF-4, CA-14-bis), H-003 (MEDIUM, `role_kind` redundante → RF-7 usa `execution_mode`), H-002 (MEDIUM, vocabulario de estados → `OPEN`/`CLOSED`/`ACCEPTED` en `threat-model.md`), más la observación no bloqueante de extraer el threat model a artefacto propio.
- **Hallazgos cerrados en el TERCER rework (este):**
  - **H-009** (MEDIUM, la reconstrucción de RF-8.6 tras una rotación reinicia `attempt` en `1`). El proceso muere DENTRO de la rotación, entre el `rename` del log de RNF-4.4 y la persistencia del sidecar recalculado de RNF-4.5: el activo nuevo queda vacío y el sidecar conserva el `log_size` del activo VIEJO. El ancla dispara RF-8.6 correctamente, pero RF-8.6 reconstruye desde un activo vacío, produce `counters: {}` y la siguiente escritura asigna `attempt = 1` — duplicado. No es H-008 repetido: H-008 protegió la PODA, mientras que aquí es la RECONSTRUCCIÓN la que borra el contador. Cerrado por dos vías complementarias: (i) RNF-4.4 y RNF-4.5 pasan a ser una **transición atómica única** con el patrón `tmp` + `rename` de RF-8.4.6, eliminando la ventana; (ii) RF-8.6 gana la **regla del máximo** (RF-8.6.5): un sidecar estructuralmente válido cuyo contador de una tupla del `run_id` en curso supera al reconstruido desde el activo conserva el valor mayor. Verifica CA-26. Nueva amenaza TM-19.
  - **Residuo cosmético** del segundo rework: la sección 4 declaraba el rango `TM-01`…`TM-15` cuando la tabla ya llega a TM-18.
  - **Afirmación de cobertura demasiado amplia en RF-8.6** (mismo género que H-007): afirmaba que CA-25 verifica la unicidad "a través de una rotación en medio de una corrida" cuando CA-25 solo cubre el camino feliz de la rotación. Corregida y complementada con CA-26.
- **Hallazgos cerrados en el SEGUNDO rework:**
  - **H-007** (MEDIUM, afirmación de cobertura falsa en RF-8.4.6: un sidecar ATRASADO no dispara RF-8.6 y produce `attempt` duplicado). Cerrado extendiendo el mecanismo, no aceptando el riesgo: el sidecar persiste el ancla `log_size` (RF-8.1), RF-8.6 gana una cuarta condición de reconstrucción por desincronización, y RF-8.4.6 deja de afirmar cobertura inexistente. Verifica CA-23 estado (d). Nueva amenaza TM-17.
  - **H-008** (LOW, la poda del sidecar borra la corrida en curso porque el activo nuevo está vacío al momento de podar). Cerrado precisando la poda en RF-8.1 con una segunda condición obligatoria que excluye el `run_id` en curso. Verifica CA-25. Nueva amenaza TM-18.
  - **H-006** (MEDIUM, la guarda de 300 s de RF-8.3.5 no tiene CA que la verifique). Cerrado con CA-24, que prueba sus dos ramas — disparo por encima del umbral, no disparo por debajo, y orden de evaluación liveness→guarda por inspección del módulo. Nueva amenaza TM-16.

---

## 1. Objetivo y alcance

### 1.1 Objetivo

Dejar registro persistente, verificable y machine-readable de CADA invocación de rol del harness RMV, de manera que una corrida completa del ciclo SDD pueda auditarse después sin depender de la memoria de la conversación ni de la palabra del agente que ejecutó el trabajo.

El motivo concreto: en cuatro ocasiones documentadas, agentes delegados del harness reportaron causas raíz FALSAS con alta confianza (por ejemplo, atribuir tests rojos a un commit no relacionado). Las cuatro se detectaron verificando, no confiando. Hoy no queda rastro de esos episodios en ningún artefacto. El log de S01 es el artefacto que los captura.

### 1.2 Alcance de S01 (lo que ENTRA)

1. Un archivo único, append-only, en formato JSONL (una línea = un objeto JSON válido, terminada en `\n`), escrito por TODAS las skills del harness.
2. El esquema exacto de cada línea, con tipo y semántica de cada campo.
3. La ubicación del archivo en el sistema de archivos Windows y su ACL.
4. La instrumentación que hace que las skills escriban en el log.
5. El mecanismo del contador `attempt`, persistente y libre de carreras, con su archivo sidecar de contadores y su protocolo de lock.
6. La redacción (redaction) del campo `resultado` antes de persistir.
7. La política determinista de retención y rotación, con sus dos disparadores.
8. El control de secret-scan en pre-commit que RECHAZA el commit.
9. El modelo de amenazas STRIDE sobre el log, con hallazgos, severidad, control y criterio de cierre, en su artefacto propio [`threat-model.md`](threat-model.md).

### 1.3 Lo que NO entra (ver también sección 8)

S01 produce el log y lo llena. S01 NO lo consume ni lo analiza.

---

## 2. Requisitos funcionales

### RF-1 — Archivo único de log

El harness mantiene un único archivo de log en:

```
%USERPROFILE%\.claude\rmv\rmv.logs\rmv-execution.jsonl
```

- Ruta absoluta de referencia en la máquina actual: `C:\Users\Rolmy\.claude\rmv\rmv.logs\rmv-execution.jsonl`.
- El directorio `rmv.logs` se crea si no existe, en la primera escritura.
- No hay un segundo archivo de log por proyecto. El campo `project` (RF-3) distingue el origen.
- La ruta es configurable únicamente mediante la variable de entorno `RMV_LOG_PATH`. Si `RMV_LOG_PATH` está definida y no vacía, se usa su valor; si no, se usa la ruta por defecto de arriba. No hay otra vía de configuración.

### RF-2 — Formato JSONL

- Codificación UTF-8 **sin BOM**.
- Terminador de línea `\n` (LF), NO `\r\n`, aun en Windows. Esto es obligatorio para que el conteo de líneas y el parseo por línea sean deterministas entre PowerShell, Node y Bash.
- Cada línea es un objeto JSON serializado en una sola línea, sin saltos de línea internos (los saltos dentro de valores string se escapan como `\n`).
- No hay cabecera, ni pie, ni envoltorio de array.

### RF-3 — Esquema de la línea de log

Cada línea contiene EXACTAMENTE los siguientes campos, todos obligatoriamente presentes (un campo sin valor se escribe con `null`, nunca se omite). El orden de las claves es el de esta tabla.

| Campo | Tipo | Nulo permitido | Semántica |
|---|---|---|---|
| `timestamp` | string | no | Instante de finalización de la invocación del rol, en UTC, formato ISO 8601 con milisegundos y sufijo `Z`: `YYYY-MM-DDTHH:MM:SS.sssZ`. Ejemplo: `2026-08-02T14:31:07.412Z`. |
| `run_id` | string | no | UUID v4 que identifica la corrida del ciclo SDD. Constante para todas las líneas de una misma corrida. Para skills fuera del ciclo (RF-6), es un UUID v4 propio de esa invocación aislada. |
| `skill_id` | string | no | Nombre exacto de la skill/rol invocado, tal como aparece en `rmv.config/rmv.models.yaml` (ej. `rmv-requirements`, `rmv-developer`). |
| `user_id` | string | no | Identificador del usuario que operó el harness. Valor: el nombre de usuario del sistema operativo (`$env:USERNAME` en Windows). No se registran correo, nombre real ni ningún otro dato personal. |
| `project` | string | no | Nombre del directorio raíz del proyecto donde corre el harness (basename del working directory, no la ruta completa). |
| `fase` | string | no | Fase del ciclo SDD a la que pertenece la invocación. Dominio cerrado: `EXPLORE`, `PROPOSE`, `SPEC`, `DESIGN`, `TASKS`, `APPLY`, `VERIFY`, `RELEASE`, `ARCHIVE`, `SYSTEM`. Ver RF-6. |
| `slice_id` | string | no | Identificador del slice trabajado, formato `<CAMBIO>/<SLICE>` (ej. `HRN-15/S01`). Para invocaciones fuera del ciclo, literal `NONE`. Ver RF-6. |
| `attempt` | entero | no | Número de intento del par (`skill_id`, `slice_id`) dentro del `run_id`. Empieza en `1`. Ver RF-8. |
| `prompt` | string | no | Instrucción de Tarea persistida, según la definición formal de la sección 6. |
| `resultado` | string | no | Resumen del resultado de la invocación, redactado según la sección 5.2 antes de persistir. Máximo 2000 caracteres tras redacción; si excede, se trunca a 2000 y se anexa el literal `…[TRUNCADO]`. |
| `status` | string | no | Desenlace de la invocación. Dominio cerrado: `OK`, `ERROR`, `BLOCKED`, `ABORTED`. |
| `tokens` | entero \| null | sí | Tokens totales consumidos (entrada + salida) por la invocación. Ver RF-7. |
| `duration_ms` | entero | no | Duración de la invocación en milisegundos, entero ≥ 0. |
| `provider` | string | no | Proveedor que ejecutó el rol, según `rmv.config/rmv.models.yaml` (ej. `claude`, `ollama`, `openai-compatible`, `anthropic`). |
| `model` | string | no | Identificador del modelo efectivamente usado (ej. `claude-opus-5`, `qwen3:8b`). |
| `schema_version` | entero | no | Versión del esquema de la línea. En S01 vale `1`. Cualquier cambio incompatible del esquema incrementa este entero. |

Ninguna línea contiene campos adicionales a los de esta tabla. Un consumidor que encuentre una clave desconocida debe tratar la línea como inválida.

### RF-4 — Registros cortos

Los valores de `prompt` y `resultado` se redactan cortos, específicos y sin palabras innecesarias:

- `prompt`: máximo 500 caracteres tras aplicar la sección 6.
- `resultado`: máximo 2000 caracteres tras aplicar la sección 5.2.
- Ambos límites se aplican por truncado determinista (corte por caracteres, sufijo `…[TRUNCADO]`), no por resumen generado por un modelo. Un resumen generado por modelo no es reproducible y por tanto no es verificable.

### RF-5 — Instrumentación de las skills

1. La escritura del log NO la hace cada skill por su cuenta. La hace un único módulo de escritura, `rmv.router/logging/rmv-execution-log.mjs`, expuesto como función `appendExecutionRecord(record)`.
2. `rmv-orchestrator` invoca `appendExecutionRecord` al terminar CADA invocación de rol que despacha, sea por `Agent` nativo (roles `provider: claude`) o por `rmv_invoke` (roles no-Claude).
3. Para roles despachados por `rmv_invoke`, el propio router MCP invoca `appendExecutionRecord` como paso final de la invocación, de modo que la línea queda escrita aunque el orquestador sea interrumpido después.
4. La escritura del log NUNCA aborta la invocación del rol: si `appendExecutionRecord` falla, el fallo se emite por stderr y la ejecución continúa. El log es observabilidad, no ruta crítica.
5. Cada skill `rmv-*` declara en su `SKILL.md` una regla dura que obliga a devolver los campos `resultado` y `status` en su respuesta final, para que el orquestador pueda componer la línea. Las skills NO escriben el archivo.
6. La instrumentación es exhaustiva: TODA skill listada en `rmv.config/rmv.models.yaml` produce línea de log en cada invocación. No hay skills exentas.

### RF-6 — Skills fuera del ciclo SDD (decisión cerrada, punto B)

Las skills que corren fuera del ciclo SDD (auditorías, mantenimiento del harness, registry) escriben:

- `fase`: literal `"SYSTEM"`.
- `slice_id`: literal `"NONE"`.

El consumidor del log (`rmv-audit`, en S02) filtra el ciclo SDD con la condición `fase != "SYSTEM"`. Se eligió este marcador porque no colisiona con el dominio de fases del ciclo ni con el nombre de ninguna skill.

### RF-7 — Semántica de `tokens` (decisión cerrada, punto C)

- Roles clasificados `llm-pure` (la invocación consiste en una llamada a un LLM cuyo uso de tokens es observable): `tokens` es un entero ≥ 0 con el total real reportado por el proveedor.
- Roles clasificados `executor` (la invocación ejecuta herramientas/procesos y no expone conteo de tokens): `tokens` es `null`.
- El valor `0` queda RESERVADO exclusivamente para un conteo real de cero tokens. Está PROHIBIDO usar `0` como relleno cuando el conteo no está disponible.
- La clasificación `llm-pure` / `executor` de cada rol se lee de la clave **`execution_mode`** que YA EXISTE en `rmv.config/rmv.models.yaml`, declarada por rol bajo `roles.<skill_id>.execution_mode`, con dominio cerrado `llm-pure | executor`.

**Decisión (cierra H-003):** NO se introduce ninguna clave nueva. Una versión anterior de este Spec proponía una clave `role_kind` con exactamente ese dominio; era redundante. `execution_mode` ya está declarada por rol en el YAML y su dominio es idéntico (`llm-pure` = rol texto→texto despachado por `rmv_invoke`; `executor` = rol que necesita herramientas reales y se lanza con el `Agent` tool nativo). Reutilizarla evita dos fuentes de verdad para el mismo hecho — que es precisamente cómo nacen los drifts — y mantiene el constraint del Charter de no tocar la configuración central.

Nota de semántica: `execution_mode` fue creada como guardarraíl de despacho, no como metadato de facturación. La reutilización es legítima porque la propiedad subyacente es la misma: un rol `executor` corre por el `Agent` tool nativo, que no expone conteo de tokens al harness; un rol `llm-pure` corre por el router MCP, que sí lo expone. La correspondencia no es una coincidencia de dominios: es la misma distinción vista desde otro ángulo.

### RF-8 — Mecanismo del contador `attempt`

**Decisión:** el contador `attempt` NO vive en memoria de ningún proceso. `rmv-orchestrator` se despacha por invocación y no conserva estado entre invocaciones; un contador en memoria produciría `attempt` repetidos y rompería la unicidad de la tupla identificadora. El log es la única fuente de verdad persistente en S01.

El mecanismo es **read-then-append persistente bajo un lock de archivo exclusivo de todo el sistema**. La fuente de verdad sigue siendo el log; lo que cambia respecto de una versión anterior de este Spec es QUÉ se lee dentro del lock.

#### RF-8.0 — Decisión de diseño (cierra H-005)

Una versión anterior de este Spec obligaba a **leer el log completo (hasta 50 MiB) dentro del lock** para contar el `attempt`, y expiraba los locks huérfanos por edad del `mtime` a los 30 s. Esa combinación se auto-sabotea: el archivo de lock es un archivo vacío cuyo `mtime` NO se refresca mientras el propietario trabaja, así que un propietario **vivo pero lento** (lectura de 50 MiB + `fsync` sobre disco cargado) cruza el umbral de 30 s, otro proceso lo declara huérfano, le borra el lock y entra. Dos procesos calculan `attempt` sobre el mismo estado y se rompe exactamente la unicidad que el mecanismo existe para proteger.

**Decisión:** se elimina la CAUSA, no el síntoma. Se deja de leer el log completo en cada escritura. La sección crítica pasa a leer únicamente un **archivo sidecar de contadores** de tamaño acotado. Se descartan expresamente las dos alternativas evaluadas:

- **Heartbeat que refresca el `mtime` del lock.** Rechazada: hace tolerable una sección crítica larga en vez de acortarla, agrega un temporizador y su gestión de ciclo de vida a una ruta que debe ser lo más simple posible, y deja intacto el riesgo de rendimiento de RNF-5 (seguirían leyéndose 50 MiB por escritura).
- **PID + validación de liveness como único mecanismo.** Rechazada como solución única por la misma razón: no acorta la sección crítica y deja el riesgo de RNF-5 intacto. Se ADOPTA, sin embargo, como refuerzo de segundo nivel (RF-8.3), porque una vez que la sección crítica es corta, la validación de liveness convierte la expiración del lock en una decisión correcta en vez de una apuesta por tiempo.

La opción elegida es la única que además arregla RNF-5/CA-20: un log de 50 MiB deja de estar en la ruta de escritura.

#### RF-8.1 — Sidecar de contadores

Junto al log vive `rmv-execution.counters.json`, en el mismo directorio y bajo la misma ACL de RNF-1.

- Contenido: un objeto JSON `{ "schema_version": 1, "log_size": <entero>, "counters": { "<run_id>|<skill_id>|<slice_id>": <entero> } }`, donde el valor de cada clave de `counters` es el `attempt` más alto ya asignado a esa tupla.
- La clave se compone con el separador `|`. Los tres componentes de la tupla tienen dominios que no contienen `|` (`run_id` es UUID v4, `skill_id` es un nombre de skill, `slice_id` tiene formato `<CAMBIO>/<SLICE>` o el literal `NONE`), por lo que la composición es inyectiva.
- El campo `log_size` es el **ancla de sincronización**: el tamaño en bytes del archivo activo de log en el instante en que este sidecar se escribió, es decir, DESPUÉS de que la línea correspondiente quedó persistida con `fsync`. Es el dato que permite a RF-8.6 detectar un sidecar atrasado. Se define en bytes y no en número de líneas de forma deliberada: el tamaño se obtiene con `fs.stat`, una consulta de metadatos de NTFS de coste constante que NO lee el contenido del archivo; contar líneas exigiría recorrer el archivo entero y reintroduciría el coste O(tamaño del log) que RF-8.0 eliminó.
- El sidecar es un **índice derivado**, NO la fuente de verdad. La fuente de verdad es el log. Esto es lo que hace segura la reconstrucción de RF-8.6.
- Se poda en cada rotación (RNF-4). La poda elimina del sidecar las entradas cuyo `run_id` cumple **las dos** condiciones siguientes: (a) no aparece en el archivo activo nuevo, y (b) es distinto del `run_id` del registro que se está escribiendo en la invocación en curso. La condición (b) es obligatoria y no es redundante: RF-8.4 evalúa la rotación en su paso 4, ANTES de escribir la línea del paso 5, y RNF-4.4 crea el archivo activo nuevo VACÍO, de modo que en ese instante NINGÚN `run_id` aparece en el activo — una poda que solo aplicara la condición (a) borraría todas las entradas, incluida la de la corrida en curso, y su siguiente invocación del mismo par (`skill_id`, `slice_id`) leería `n = 0` y reiniciaría `attempt` en `1`, produciendo un duplicado. La corrida en curso NUNCA se poda. Con esta regla el sidecar no crece sin límite: su tamaño queda acotado por el número de tuplas de las corridas vivas más la corrida en curso, no por el histórico. CA-25 lo verifica.
- Tras podar, `log_size` se recalcula sobre el archivo activo nuevo, de modo que el ancla de sincronización quede referida al log vigente y no al rotado. Ese recálculo NO es un paso independiente: forma parte de la transición atómica de rotación de RNF-4.4-bis, que cierra H-009.
- Está excluido de git (sección 5.1).

#### RF-8.2 — Adquisición del lock

1. Antes de escribir, `appendExecutionRecord` adquiere un lock creando el archivo `rmv-execution.jsonl.lock` con `fs.open(lockPath, 'wx')` (flag `wx` = crear en exclusiva; falla si ya existe). En NTFS esta creación es atómica.
2. **El lock NO es un archivo vacío.** Inmediatamente después de crearlo, y ANTES de cualquier otra operación, el propietario escribe en él un objeto JSON en una línea: `{ "pid": <entero>, "acquired_at": "<ISO-8601-UTC-ms>", "host": "<$env:COMPUTERNAME>" }`, y hace `fsync`. El contenido del lock es lo que permite decidir su expiración por evidencia y no por tiempo transcurrido.
3. Si la creación falla con `EEXIST`, se reintenta con backoff de 25 ms, hasta 200 intentos (5 s de techo). Agotados los reintentos, la escritura se aborta, se emite el fallo por stderr y la ejecución del rol continúa (RF-5.4).

#### RF-8.3 — Expiración de un lock (sin señales POSIX)

Un proceso que encuentra el lock ocupado NO lo declara huérfano por edad. Aplica esta secuencia, en este orden:

1. Lee el contenido del lock. Si el archivo está vacío, es JSON inválido, le falta `pid`, o su `host` no coincide con `$env:COMPUTERNAME`, el lock se considera **inválido** y se procede al paso 4.
2. Comprueba si el `pid` corresponde a un proceso VIVO. En Windows esto se hace con `Get-Process -Id <pid>` (PowerShell) o `tasklist /FI "PID eq <pid>"`, evaluando existencia. Está PROHIBIDO usar señales POSIX (`kill -0`, `SIGKILL`) o cualquier comprobación que las presuponga: no existen en Windows.
3. **Si el proceso está VIVO, el lock es válido sin importar su antigüedad.** No se roba, no se borra. El proceso que espera sigue reintentando dentro del techo de 5 s de RF-8.2.3 y, si lo agota, aborta su escritura de forma no bloqueante (RF-5.4). Esta es la regla que cierra H-005: un propietario lento pero vivo NUNCA pierde su lock.
4. Si el proceso está MUERTO, o el lock es inválido según el paso 1, el lock se declara huérfano: se borra y se reintenta la adquisición desde RF-8.2.1.
5. **Guarda de seguridad contra PID reciclado.** Windows reutiliza PIDs. Si el `pid` está vivo PERO el `acquired_at` del lock tiene más de **300 s** (diez veces el peor caso esperado de una sección crítica ya acotada por RF-8.4), el lock se declara huérfano igualmente y se borra. Este umbral no es el criterio primario de expiración: es la red de contención para el caso en que el PID del propietario muerto fue reasignado a un proceso ajeno. Con la sección crítica de RF-8.4, ninguna escritura legítima se acerca a este umbral.

#### RF-8.4 — Sección crítica

Con el lock en la mano, el proceso:

1. Lee `rmv-execution.counters.json` completo (un archivo pequeño; ver RF-8.1). Si no existe, es ilegible, su `schema_version` es distinto de `1`, o su `log_size` no coincide con el tamaño real del archivo activo, aplica RF-8.6.
2. Busca la clave de la tupla (`run_id`, `skill_id`, `slice_id`). Sea `n` su valor, o `0` si la clave no existe.
3. Asigna `attempt = n + 1` al registro.
4. Evalúa la rotación de RNF-4 y, si corresponde, la ejecuta ANTES de escribir.
5. Abre el log con `fs.open(logPath, 'a')` (append), escribe la línea con una sola llamada de escritura, ejecuta `fsync` sobre el descriptor y lo cierra.
6. **Solo si el paso 5 completó sin error**, actualiza el sidecar poniendo la clave de la tupla en `attempt` y `log_size` en el tamaño en bytes del archivo activo medido DESPUÉS del `fsync` del paso 5, y lo persiste de forma atómica: escribe `rmv-execution.counters.json.tmp`, hace `fsync`, y lo renombra sobre el destino con `fs.rename` (en NTFS el reemplazo por rename es atómico).

   El orden importa y es el correcto: el log se escribe primero. El orden inverso dejaría el contador adelantado respecto del log y, ante una muerte del proceso en la ventana, produciría un hueco en la secuencia de `attempt` sin ninguna forma de detectarlo, porque el log —única fuente de verdad— no tendría el dato que falta.

   **Ventana declarada y cubierta.** Si el proceso muere entre el paso 5 y el paso 6, el sidecar queda ATRASADO: existe, es JSON válido y su `schema_version` es `1`, pero su `log_size` es menor que el tamaño real del log, porque el log ya creció con la línea del paso 5. Esa discrepancia es exactamente lo que el paso 1 comprueba y lo que dispara RF-8.6. Sin el ancla `log_size`, un sidecar atrasado NO sería distinguible de uno correcto y el siguiente escritor leería `n`, asignaría `n + 1` y produciría un `attempt` DUPLICADO — rompiendo la unicidad que este mecanismo existe para proteger. El estado (d) de CA-23 verifica precisamente esta ventana.

Ninguno de estos pasos lee el log completo. La sección crítica es O(tamaño del sidecar), no O(tamaño del log): la comprobación del ancla `log_size` se resuelve con un `fs.stat` sobre el archivo activo, una consulta de metadatos de NTFS de coste constante, y ese `stat` es el mismo que el paso 4 ya necesita para el disparador de tamaño de RNF-4.1 — no agrega ninguna llamada al sistema de archivos.

#### RF-8.5 — Liberación del lock

El lock se libera borrando el archivo `.lock` en un bloque `finally`, de modo que se libere también si la escritura falló. El archivo `.lock` está excluido de git (sección 5.1).

#### RF-8.6 — Reconstrucción del sidecar

El sidecar es derivado y por tanto siempre reconstruible. Al entrar en la sección crítica, el proceso — **con el lock ya en la mano** — reconstruye el sidecar si se cumple **cualquiera** de estas CUATRO condiciones, evaluadas sobre el archivo activo vigente:

1. El sidecar NO existe.
2. El sidecar no es JSON válido, o le falta alguna de las claves `schema_version`, `log_size` o `counters`.
3. Su `schema_version` es distinto de `1`.
4. **Desincronización:** su `log_size` es distinto del tamaño en bytes real del archivo activo, obtenido con `fs.stat`.

La condición 4 es la que cubre el sidecar ATRASADO — el estado en que el sidecar existe, es JSON válido y tiene `schema_version: 1`, pero refleja un log más corto que el real porque el proceso anterior murió entre el paso 5 y el paso 6 de RF-8.4. Las condiciones 1 a 3 NO lo detectan. Sin la condición 4 ese sidecar se aceptaría como bueno y el siguiente escritor produciría un `attempt` duplicado.

Reconstruir consiste en:

1. Leer el log activo completo línea por línea.
2. Para cada línea válida, registrar el máximo `attempt` visto por tupla (`run_id`, `skill_id`, `slice_id`).
3. Aplicar la **regla del máximo** de RF-8.6.5 sobre el resultado del paso 2.
4. Medir el tamaño en bytes del archivo activo con `fs.stat` y ponerlo en `log_size`.
5. Escribir el sidecar reconstruido con la persistencia atómica de RF-8.4.6 y continuar la escritura normal, que al terminar volverá a actualizar `log_size` con el tamaño posterior a su propia línea.

#### RF-8.6.5 — Regla del máximo (cierra H-009, segunda vía)

Cuando la reconstrucción se dispara por la condición 4 (desincronización) **y** el sidecar previo es estructuralmente válido — es decir, es JSON parseable, tiene las tres claves `schema_version`, `log_size` y `counters`, y su `schema_version` es exactamente `1` —, el valor reconstruido de cada tupla del **`run_id` de la invocación en curso** no se toma directamente del paso 2: se toma el **mayor** entre el reconstruido desde el activo y el que el sidecar previo ya tenía para esa misma tupla.

Alcance normativo de la regla, deliberadamente estrecho:

- Aplica ÚNICAMENTE a tuplas cuyo `run_id` es el de la invocación en curso. Las tuplas de otros `run_id` se reconstruyen desde el activo sin más, exactamente como antes; de lo contrario el sidecar dejaría de acotarse por RF-8.1 y resucitaría entradas que la poda debe eliminar.
- Aplica ÚNICAMENTE cuando la reconstrucción se disparó por la condición 4. Bajo las condiciones 1, 2 y 3 no existe ningún valor previo confiable que conservar: el sidecar está ausente, es JSON inválido, o declara un esquema que este código no sabe interpretar.

**Por qué la regla no rompe una reconstrucción legítima.** El `attempt` de una tupla es monótono creciente por construcción: RF-8.4.3 solo asigna `n + 1` y RNF-2 impide que una línea ya escrita desaparezca del histórico. No existe ninguna operación del diseño que deba hacer DECRECER el contador de una tupla viva. El único evento que baja el valor reconstruible desde el activo es la rotación, que mueve líneas al archivo rotado sin borrarlas del histórico — y precisamente ahí el valor correcto es el mayor, porque asignar menos duplicaría una tupla que el archivo rotado ya contiene. Los cuatro estados de CA-23 confirman que la regla es inerte donde debe serlo: en (a), (b) y (c) no hay valor previo admisible y la regla ni se evalúa; en (d) el contador previo (`2`) es MENOR que el reconstruido desde el activo (`3`), de modo que el máximo es el del activo y el resultado no cambia. La regla solo altera el desenlace en el estado que H-009 describe, donde el activo está vacío y el sidecar es el único portador del valor.

**Relación con la primera vía.** RNF-4.4-bis convierte la rotación en una transición atómica y por tanto elimina la ventana que produce el estado de H-009. La regla del máximo NO es redundante con ella: es la red que atrapa cualquier desincronización de la misma familia — un activo que quedó más corto que el histórico de la corrida por cualquier causa — sin depender de que la atomicidad se haya implementado sin defectos. Una de las dos vías previene el estado; la otra lo hace inofensivo si aun así aparece.

Esta ruta es la ÚNICA que lee el log completo, y es excepcional por diseño: ocurre en la primera escritura de una instalación nueva, tras una corrupción, y tras una muerte del proceso en la ventana estrecha de RF-8.4.6. No está en la ruta caliente. RNF-5 no aplica a esta ruta; RNF-5-bis fija su techo.

**Nota sobre la detección por tamaño.** El ancla es el tamaño en bytes y no el número de líneas porque `fs.stat` resuelve el tamaño con una consulta de metadatos de coste constante, mientras que contar líneas exigiría recorrer el archivo y reintroduciría el coste O(tamaño del log) que RF-8.0 eliminó. La detección es exacta para el modo de fallo que cubre: el log es append-only (RNF-2), toda escritura hace crecer el archivo de forma estrictamente monótona, y una rotación (RNF-4) cambia el tamaño a cero o al de una sola línea. No existe ninguna operación del sistema que deje el log con el mismo tamaño en bytes y distinto contenido, así que un `log_size` que coincide implica un sidecar sincronizado.

**Unicidad:** la tupla (`run_id`, `skill_id`, `slice_id`, `attempt`) es única en todo el log. Esta es la propiedad que el mecanismo debe preservar; CA-8 la verifica bajo concurrencia, CA-22 la verifica con un propietario lento pero vivo, CA-23 la verifica tras una corrupción y tras un atraso del sidecar, CA-25 la verifica en el camino FELIZ de una rotación en medio de una corrida —aquella que completa sin interrupción y persiste su sidecar podado—, y CA-26 la verifica cuando el proceso MUERE dentro de la rotación, entre el `rename` del log y la persistencia del sidecar recalculado. La distinción entre CA-25 y CA-26 no es cosmética: CA-25 nunca interrumpe el proceso, por lo que jamás produce el estado de activo vacío con sidecar del activo viejo que RF-8.6.5 y RNF-4.4-bis existen para cubrir.

### RF-9 — Composición del registro

El módulo `appendExecutionRecord` valida el registro ANTES de escribirlo:

1. Verifica presencia de las 16 claves de RF-3 y ninguna clave extra.
2. Verifica tipos y dominios cerrados (`fase`, `status`, `provider`, `schema_version`).
3. Aplica redacción (sección 5.2) sobre `resultado` y sobre `prompt`.
4. Aplica truncado (RF-4).
5. Un registro que falla la validación NO se escribe; el fallo se emite por stderr. Está prohibido escribir una línea inválida "para no perder el dato": una línea inválida contamina al consumidor.

---

## 3. Requisitos no funcionales (Windows 11 / NTFS)

### RNF-1 — Permisos NTFS del log

El archivo de log y su directorio se protegen con ACL de NTFS, no con permisos POSIX. En la primera creación, el módulo de escritura aplica:

```powershell
icacls "$env:USERPROFILE\.claude\rmv\rmv.logs" /inheritance:r /grant:r "$env:USERNAME:(OI)(CI)F" /grant:r "SYSTEM:(OI)(CI)F"
```

Efecto: se elimina la herencia y quedan únicamente dos ACE — el usuario propietario con control total y `SYSTEM` con control total. En particular, no queda ACE para `BUILTIN\Users` ni para `Everyone`.

Está PROHIBIDO usar `chmod`, `ls -l` o cadenas de modo POSIX (`600`, `-rw-------`) como control o como verificación: en NTFS no son autoritativos y no reflejan la ACL real.

### RNF-2 — Append-only

- Toda escritura se hace abriendo el archivo en modo append (`fs.open(path, 'a')`), nunca en `w`, `w+` ni `r+`.
- El módulo de escritura no expone ninguna función de reescritura, borrado de líneas ni edición in-place.
- Los bytes previamente escritos no se modifican. CA-9 lo verifica por hash del prefijo.
- La rotación (RNF-4) es la ÚNICA operación del sistema que retira contenido del archivo activo, y lo hace moviendo el archivo completo, nunca editándolo.

### RNF-3 — Retención (cierra H-004)

**Contradicción resuelta.** Una versión anterior de este Spec exigía que el archivo ACTIVO retuviera solo los últimos 30 días (RNF-3) mientras RNF-4 rotaba ÚNICAMENTE por tamaño. Si el log no alcanzaba 50 MiB en 30 días — el caso NORMAL en un harness de un solo usuario — el archivo activo violaba RNF-3 de forma permanente. Además, podar el activo por antigüedad de línea contradice el append-only de RNF-2, que prohíbe editar el archivo en sitio.

**Decisión:** la retención NO se expresa sobre el contenido del archivo activo. Se expresa sobre el disparo de la rotación y sobre la vida de los archivos rotados. El archivo activo NUNCA se poda línea a línea — eso es lo que preserva RNF-2.

1. **Ventana del archivo activo:** el archivo activo contiene registros de a lo sumo **30 días naturales**, medidos como la diferencia entre el `timestamp` de su primera línea y el instante actual. Esta ventana se garantiza por el disparo temporal de rotación de RNF-4.2, no por borrado de líneas.
2. **Vida de los rotados:** los archivos rotados se conservan **90 días naturales** desde su marca UTC de rotación; cumplido el plazo, se eliminan como archivo completo.
3. **Horizonte total de auditoría:** hasta 120 días (30 en el activo + 90 en rotados). Este es el compromiso de retención que S02 puede asumir al consumir el log.

### RNF-4 — Rotación determinista

**Decisión única, sin disyunción.** La rotación se ejecuta SIEMPRE por movimiento del archivo completo, y se dispara por **cualquiera de dos condiciones evaluadas en este orden fijo** (no son alternativas de diseño: son dos disparadores del mismo mecanismo único, ambos obligatorios y ambos deterministas):

1. Antes de cada escritura, con el lock ya adquirido (RF-8.4.4), el módulo evalúa:
   - **Disparador de tamaño:** el tamaño del archivo activo es **≥ 50 MiB (52 428 800 bytes)**.
   - **Disparador de antigüedad:** el `timestamp` de la PRIMERA línea del archivo activo es anterior a `ahora − 30 días naturales`.
2. Si se cumple cualquiera de los dos, se rota ANTES de escribir la nueva línea. Si se cumplen ambos, se rota una sola vez: el resultado es idéntico.
3. El `timestamp` de la primera línea se obtiene leyendo **únicamente la primera línea** del archivo (lectura del primer bloque hasta el primer `\n`), no el archivo completo. El disparador temporal no reintroduce el coste que RF-8.0 eliminó.
4. Rotar significa: renombrar `rmv-execution.jsonl` a `rmv-execution.<YYYYMMDDTHHMMSSZ>.jsonl` (marca UTC del instante de rotación) en el mismo directorio, y crear un archivo activo nuevo y vacío con la ACL de RNF-1.
5. La rotación conlleva dos operaciones con exigencias distintas, y RNF-4.4-bis fija cuál va dentro de la transición atómica y cuál no:
   - **Poda y recálculo del sidecar** (según RF-8.1) — poda que, por definición de RF-8.1, NUNCA elimina las entradas del `run_id` de la corrida en curso, y que recalcula `log_size` sobre el archivo activo nuevo. NO es un paso posterior separable: se ejecuta DENTRO de la transición atómica de RNF-4.4-bis, porque de ella depende la unicidad de `attempt`.
   - **Purga de rotados** cuya marca UTC en el nombre tenga más de 90 días — se ejecuta DESPUÉS de la transición y fuera de ella, por la razón declarada en RNF-4.4-bis.

6. NO se eliminan líneas individuales del archivo activo. NO existe la operación "eliminar el registro más antiguo". La única forma de retirar contenido es la rotación completa descrita aquí.
7. **Caso borde declarado:** si el archivo activo está vacío, ningún disparador aplica y no se rota. Un archivo vacío no tiene primera línea y su tamaño es 0.

#### RNF-4.4-bis — La rotación y la persistencia del sidecar recalculado son UNA transición atómica (cierra H-009, primera vía)

Está PROHIBIDO implementar el `rename` del log (RNF-4.4) y la persistencia del sidecar podado y recalculado (RNF-4.5) como dos operaciones independientes separadas por una ventana observable. La secuencia normativa, ejecutada íntegramente con el lock de RF-8.2 en la mano, es:

1. Calcular en memoria el sidecar resultante: aplicar la poda de RF-8.1 sobre el sidecar vigente y poner `log_size` en `0`, que es el tamaño del archivo activo nuevo y vacío.
2. Escribir ese contenido en `rmv-execution.counters.json.tmp` y hacer `fsync`. En este instante el sidecar vigente todavía es el viejo y el log activo todavía es el viejo: el estado observable sigue siendo consistente.
3. Renombrar `rmv-execution.jsonl` al nombre del rotado (RNF-4.4) y crear el archivo activo nuevo y vacío con la ACL de RNF-1.
4. Renombrar `rmv-execution.counters.json.tmp` sobre `rmv-execution.counters.json` con `fs.rename`, que en NTFS es atómico.

**Ventana residual y por qué es inofensiva.** Entre los pasos 3 y 4 sigue existiendo un intervalo — NTFS no ofrece una transacción que abarque dos renames sobre archivos distintos, y pretender lo contrario sería un supuesto de plataforma falso. Lo que RNF-4.4-bis logra es reducir esa ventana a dos llamadas al sistema consecutivas, sin ningún trabajo de cómputo, de lectura ni de `fsync` en medio: todo el coste se pagó en los pasos 1 y 2. Si el proceso muere igualmente en ese intervalo, el estado resultante es exactamente el que H-009 describe —activo vacío, sidecar con el `log_size` del activo viejo— y quien lo repara es la regla del máximo de RF-8.6.5. Las dos vías son complementarias por diseño: RNF-4.4-bis hace el estado improbable, RF-8.6.5 lo hace inofensivo. CA-26 verifica la segunda, que es la que da la garantía.

**Qué queda FUERA de la transición.** La purga de los archivos rotados de más de 90 días (RNF-4.5) NO forma parte de esta secuencia y se ejecuta después de ella: es una operación idempotente sobre archivos que ningún escritor lee, y su fallo o su interrupción no compromete la unicidad de `attempt`. Meterla dentro solo alargaría la ventana de los pasos 3-4 sin ganar ninguna garantía.

### RNF-5 — Rendimiento de la ruta caliente

La escritura de una línea por la ruta normal — adquisición de lock, escritura y lectura del contenido del lock, lectura del sidecar de contadores, comprobación del ancla `log_size` contra el `fs.stat` del archivo activo, evaluación de los disparadores de RNF-4, `append` + `fsync` del log, y persistencia atómica del sidecar — completa en **≤ 100 ms** sobre un log de 50 MiB en la máquina de referencia.

La comprobación del ancla no altera este techo: reutiliza el `fs.stat` que el disparador de tamaño de RNF-4.1 ya ejecuta y compara dos enteros.

El techo baja de 250 ms a 100 ms porque el diseño de RF-8.0 sacó el log de 50 MiB de la ruta de escritura: la sección crítica ya no es O(tamaño del log). Un techo de 250 ms era el precio de leer 50 MiB por escritura; sin esa lectura, dejarlo en 250 ms enmascararía una regresión.

Este techo es independiente de la latencia del proveedor de modelos. Referencia de escala: una generación larga del router del harness completa hoy en ~311 s; una escritura de log de 100 ms es el 0,03 % de eso. La observabilidad no puede ser un costo perceptible sobre la invocación que observa.

### RNF-5-bis — Rendimiento de la ruta de reconstrucción

La reconstrucción del sidecar (RF-8.6) SÍ lee el log completo y por tanto no está sujeta a RNF-5. Su techo propio es **≤ 5 s sobre un log de 50 MiB**, coherente con el techo de reintentos de lock de RF-8.2.3. Esta ruta es excepcional: primera escritura de una instalación nueva, o recuperación tras corrupción.

### RNF-6 — Compatibilidad

El log y su instrumentación **no modifican en absoluto** el contrato existente de `rmv.config/rmv.models.yaml`: no agregan, renombran ni reinterpretan ninguna clave. RF-7 LEE la clave `execution_mode` que el archivo ya declara por rol. Tampoco se modifica el contrato de invocación de `rmv_invoke`. El harness sigue funcionando si el log está deshabilitado o falla (RF-5.4).

---

## 4. Modelo de amenazas STRIDE sobre el log

El modelo de amenazas de S01 vive en su **artefacto propio**, no embebido en este Spec:

➡️ **[`threat-model.md`](threat-model.md)** — activo protegido, superficie de ataque, escalas, tabla completa de amenazas `TM-01`…`TM-19` y mapa inverso CA → TM.

Trazabilidad: los identificadores `TM-n` citados por los criterios de aceptación de la sección 7 de este Spec son los de ese archivo. Cada CA declara qué `TM-n` cierra, y `threat-model.md` sección 5 incluye el mapa inverso, de modo que un revisor puede recorrer la trazabilidad en cualquier dirección sin salir de los dos documentos.

Resumen de estado al cierre de esta fase Spec (detalle y justificación en el artefacto):

- **19 amenazas** identificadas: 3 CRITICAL, 6 HIGH, 9 MEDIUM, 1 LOW.
- **18 en estado `OPEN`**, con control diseñado y criterio de cierre declarado. En fase Spec ningún control tiene evidencia ejecutada, y un control cuya verificación depende de un CA que todavía no corrió NO puede declararse `CLOSED`. Fases límite: TM-03 en Apply de S01; las 17 restantes en Verify de S01.
- **1 en estado `ACCEPTED`**: TM-15 (proceso malicioso bajo la MISMA cuenta de usuario). Mitigarlo exigiría firma criptográfica o hash encadenado de líneas, explícitamente fuera de alcance de S01 (sección 8.6).
- **Ninguna `CLOSED`**, por la razón declarada arriba. No es una omisión: es la aplicación estricta del vocabulario de estados.

**Regla de bloqueo:** ningún hallazgo CRITICAL o HIGH en estado `OPEN` permite avanzar más allá de su fase límite. Esto no bloquea la salida de la fase Spec — bloquea la salida de Apply para TM-03 y la de Verify para el resto.

**Amenazas incorporadas en el PRIMER rework:** TM-13 (robo de lock a un propietario vivo pero lento, cerrada por RF-8.3 y verificada por CA-22), TM-14 (corrupción del sidecar de contadores, cerrada por RF-8.6 y verificada por CA-23) y TM-15 (riesgo residual intra-cuenta, aceptado).

**Amenazas incorporadas en el SEGUNDO rework:** TM-16 (guarda de PID reciclado mal implementada que roba el lock a un propietario vivo, cerrada por RF-8.3.5 y verificada por CA-24), TM-17 (sidecar ATRASADO tras muerte del proceso en la ventana de RF-8.4.6, cerrada por el ancla `log_size` de RF-8.1/RF-8.6.4 y verificada por CA-23 estado (d)) y TM-18 (poda de rotación que borra la corrida en curso, cerrada por la segunda condición de poda de RF-8.1 y verificada por CA-25). Las tres son variantes de rotura de la unicidad de `attempt` — el mismo daño de TM-06 por causas distintas — y ninguna estaba cubierta por los CA existentes.

**Amenaza incorporada en el TERCER rework:** TM-19 (muerte del proceso DENTRO de la rotación, entre el `rename` del log y la persistencia del sidecar recalculado; la reconstrucción de RF-8.6 opera sobre un activo vacío y reinicia `attempt` en `1`). Cerrada por dos vías complementarias — la transición atómica de RNF-4.4-bis y la regla del máximo de RF-8.6.5 — y verificada por CA-26. Es la cuarta variante de rotura de la unicidad de `attempt`, y como las tres anteriores es un modo de fallo silencioso: el log queda con dos invocaciones distintas bajo la misma tupla identificadora sin que nada lo señale.

### Escalas (referencia)

**Escala de severidad:** CRITICAL / HIGH / MEDIUM / LOW.
**Estados:** `OPEN` / `CLOSED` / `ACCEPTED`.

---

## 5. Controles de seguridad

### 5.1 Exclusión de git

`.gitignore` del repositorio incluye:

```
rmv.logs/
*.jsonl
*.jsonl.lock
*.counters.json
```

El cuarto patrón cubre el sidecar de contadores de RF-8.1, que contiene identificadores de corrida y de slice y no debe llegar al repositorio.

Aclaración: el `.gitignore` previene el alta accidental del log. NO previene la fuga de un secreto escrito en el código. Ese es el trabajo del control 5.3.

### 5.2 Política de redacción

La redacción se aplica por expresión regular sobre `resultado` y sobre `prompt`, ANTES de persistir (decisión cerrada, punto E). Cada coincidencia se reemplaza por el literal `[REDACTED:<categoría>]`.

Categorías obligatorias — las seis se implementan, ninguna es opcional:

| Categoría | Etiqueta | Patrón (descripción normativa) |
|---|---|---|
| API keys | `API_KEY` | Claves con prefijos conocidos (`sk-`, `sk-ant-`, `AKIA`, `ghp_`, `gho_`, `github_pat_`, `xoxb-`, `xoxp-`, `AIza`) y asignaciones cuya clave contenga `api[_-]?key` o `apikey`. |
| Bearer / autorización | `BEARER` | Cabeceras `Authorization:` y el literal `Bearer ` seguido del token. |
| Contraseñas | `PASSWORD` | Asignaciones cuya clave contenga `password`, `passwd`, `pwd`, `contrasena`, `contraseña`, `secret`, incluyendo formas `clave=valor`, `clave: valor` y `--clave valor`. |
| Claves privadas | `PRIVATE_KEY` | Bloques PEM: desde `-----BEGIN` … `PRIVATE KEY-----` hasta `-----END` … `PRIVATE KEY-----`, incluido el cuerpo. |
| Tokens de sesión | `SESSION_TOKEN` | JWT (tres segmentos base64url separados por punto, con cabecera que empieza en `eyJ`), y asignaciones cuya clave contenga `session[_-]?token`, `access[_-]?token`, `refresh[_-]?token`, `session[_-]?id`. |
| Correos electrónicos | `EMAIL` | Direcciones con la forma `local@dominio.tld`. |

Reglas de la redacción:

- Es unidireccional y destructiva: no se guarda el valor original en ningún lado, ni cifrado, ni en un campo aparte. Un log con "el secreto guardado por si acaso" no mitiga TM-01.
- Se aplica ANTES del truncado de RF-4, para que el truncado no pueda partir un secreto y dejar la mitad visible.
- La lista de patrones vive en un módulo único, `rmv.router/logging/rmv-redaction.mjs`, y es el único punto de definición.

### 5.3 Secret-scan en pre-commit que RECHAZA

Se instala un hook `pre-commit` versionado en el repositorio, bajo `.githooks/pre-commit`, activado con `git config core.hooksPath .githooks`.

Comportamiento obligatorio:

1. El hook escanea únicamente los archivos en el índice (`git diff --cached --name-only --diff-filter=ACM`).
2. Aplica sobre ellos los patrones de las seis categorías de 5.2.
3. Ante **una sola** coincidencia: imprime archivo, número de línea y categoría, y **sale con exit code 1**, con lo cual git aborta el commit. NO existe modo "advertir y dejar pasar".
4. El único bypass posible es `git commit --no-verify`, que es una acción explícita del humano y queda fuera del control. El hook no ofrece ninguna variable de entorno ni bandera propia para saltarse la verificación.
5. El hook se escribe como script POSIX `sh` (git para Windows lo ejecuta con su `sh` embebido), y su lógica de escaneo se delega a `node .githooks/rmv-secret-scan.mjs` para reutilizar los patrones de 5.2 sin duplicarlos.

### 5.4 Principio de mínimo privilegio del log

RNF-1 (ACL con `icacls`) es el control de acceso al activo. No hay cifrado en reposo del log en S01: la protección es la ACL de NTFS y el hecho de que el archivo vive fuera del repositorio.

---

## 6. Definición formal de "Instrucción de Tarea"

El campo `prompt` persiste la **Instrucción de Tarea**, definida de forma enforzable así:

**Instrucción de Tarea = el texto del mensaje que el despachador (orquestador o router) envía al rol como enunciado del trabajo a realizar, tomado desde el inicio del mensaje hasta el primer delimitador de contexto inyectado, excluido.**

### 6.1 Qué SE persiste

- El enunciado de la tarea escrito por el despachador para ese rol.
- Los parámetros de la tarea que estén en ese enunciado (identificador de slice, fase, ruta del artefacto a producir).

### 6.2 Qué NO se persiste (exclusiones normativas)

Las siguientes porciones se eliminan antes de persistir, y su presencia en `prompt` constituye un defecto:

1. La rebanada de memoria inyectada por el memory broker (Charter + `reads`).
2. El contenido de cualquier archivo leído e incluido en el mensaje.
3. Salidas de herramientas, diffs, logs y trazas incluidos como contexto.
4. Variables de entorno y contenido de archivos de configuración.
5. El historial de la conversación.

### 6.3 Delimitador enforzable

Para que la definición sea aplicable por código y no por criterio, el despachador estructura todo mensaje a un rol así:

```
<instruccion-de-tarea>
…enunciado…
</instruccion-de-tarea>
<contexto-inyectado>
…memoria, archivos, salidas de herramientas…
</contexto-inyectado>
```

`prompt` persiste EXCLUSIVAMENTE el contenido interior de `<instruccion-de-tarea>`, con espacios extremos recortados, redactado según 5.2 y truncado a 500 caracteres según RF-4.

Si un mensaje carece del bloque `<instruccion-de-tarea>`, `prompt` se persiste con el literal `[SIN_INSTRUCCION_DE_TAREA]`. No se persiste el mensaje completo como recurso de emergencia: eso reintroduciría TM-11.

---

## 7. Criterios de aceptación

Todos los criterios se verifican en Windows 11 con PowerShell o con Node en Windows. Ninguno depende de utilidades POSIX.

**CA-1 (verifica RF-1).** Tras invocar cualquier rol con el harness, existe el archivo `%USERPROFILE%\.claude\rmv\rmv.logs\rmv-execution.jsonl`. Verificación: `Test-Path` devuelve `True`.

**CA-2 (verifica RF-1).** Con `RMV_LOG_PATH` apuntando a una ruta temporal, la invocación de un rol escribe en esa ruta y NO crea el archivo por defecto. Verificación: `Test-Path` en la ruta temporal devuelve `True` y el archivo por defecto no cambia de tamaño.

**CA-3 (verifica RF-2).** Cada línea del archivo es un JSON válido y el archivo no contiene el byte `0x0D` (CR) ni BOM UTF-8 (`EF BB BF`). Verificación: script Node que parsea línea por línea y falla ante cualquier error; y lectura de bytes que confirma ausencia de `0x0D` y de BOM.

**CA-4 (verifica RF-3 y RF-9).** Toda línea del archivo contiene exactamente las 16 claves de RF-3, con los tipos declarados, `fase` dentro de su dominio cerrado, `status` dentro de su dominio cerrado, `timestamp` con el patrón ISO-8601-UTC-milisegundos, y `schema_version` igual a `1`. Verificación: validador de esquema que recorre todas las líneas y falla ante la primera desviación.

**CA-5 (verifica RF-7 y RNF-6).** En el log de una corrida que incluye al menos un rol con `execution_mode: llm-pure` y al menos uno con `execution_mode: executor`: las líneas de roles `llm-pure` tienen `tokens` entero ≥ 0, y las de roles `executor` tienen `tokens` exactamente `null`. Ninguna línea de rol `executor` tiene `tokens: 0`. Verificación: script Node que parsea `rmv.config/rmv.models.yaml`, construye el mapa `skill_id → roles.<skill_id>.execution_mode` y lo cruza contra el valor de `tokens` de cada línea del log. Además, el script comprueba que el YAML NO contiene ninguna clave `role_kind` en ningún nivel: su presencia es un defecto, porque significa que se reintrodujo la fuente de verdad duplicada que RF-7 eliminó.

**CA-6 (verifica RF-5 y TM-07).** Una corrida sintética que despacha N invocaciones de rol produce exactamente N líneas nuevas en el log, una por invocación, con `skill_id` correspondiente. Verificación: conteo de líneas antes y después, y comparación del multiconjunto de `skill_id` esperado contra el persistido.

**CA-7 (verifica TM-08).** Un rol cuya respuesta incluye deliberadamente un campo `skill_id` distinto del real produce una línea cuyo `skill_id` es el del binding de `rmv.models.yaml`, no el declarado por el rol. Verificación: comparación del valor persistido contra el binding.

**CA-8 (verifica RF-8 y TM-06).** Veinte procesos Node concurrentes invocan `appendExecutionRecord` con la misma tupla (`run_id`, `skill_id`, `slice_id`). El log resulta con exactamente 20 líneas para esa tupla, con valores de `attempt` que son la permutación completa de 1 a 20: sin repetidos y sin huecos. Al finalizar, el sidecar `rmv-execution.counters.json` tiene la clave de esa tupla con valor exactamente `20`, y su `log_size` es exactamente igual al tamaño en bytes del archivo activo. Verificación: script que lanza los 20 procesos, evalúa el conjunto de `attempt` del log, y compara el valor del contador y el de `log_size` del sidecar contra el tamaño real obtenido con `Get-Item`.

**CA-9 (verifica RNF-2 y TM-05).** Se calcula el SHA-256 de los primeros K bytes del log; se ejecutan 50 escrituras nuevas; se recalcula el SHA-256 de los primeros K bytes. Ambos hashes son idénticos y el tamaño del archivo creció. Verificación: `Get-FileHash` sobre el prefijo extraído con lectura de bytes, antes y después.

**CA-10 (verifica RNF-1 y TM-04).** La salida de `icacls "$env:USERPROFILE\.claude\rmv\rmv.logs"` no contiene ninguna ACE para `BUILTIN\Users` ni para `Everyone`, y contiene una ACE de control total (`(F)`) para el usuario actual. Verificación: ejecución de `icacls` y evaluación del texto de salida. Está prohibido verificar este criterio con `ls -l` o con cadenas de modo POSIX.

**CA-11 (verifica 5.2 y TM-01).** Se invoca la escritura con un `resultado` que contiene un ejemplar de cada una de las seis categorías de 5.2. La línea persistida contiene `[REDACTED:API_KEY]`, `[REDACTED:BEARER]`, `[REDACTED:PASSWORD]`, `[REDACTED:PRIVATE_KEY]`, `[REDACTED:SESSION_TOKEN]` y `[REDACTED:EMAIL]`, y una búsqueda del texto de cada secreto original en el archivo completo no arroja ninguna coincidencia. Verificación: escritura controlada más búsqueda de literales sobre el archivo.

**CA-12 (verifica 5.1 y TM-02).** `git check-ignore -v` reporta como ignorados los patrones `rmv.logs/`, `*.jsonl`, `*.jsonl.lock` y `*.counters.json`, y tras una corrida completa `git status --porcelain` no lista ningún archivo de log, de lock ni de contadores. Verificación: ejecución de ambos comandos en el repositorio.

**CA-13 (verifica 5.3 y TM-03).** Con el hook instalado (`core.hooksPath` = `.githooks`), se hace `git add` de un archivo que contiene una clave con prefijo `sk-ant-` y se ejecuta `git commit`. El comando sale con exit code distinto de 0, imprime archivo, línea y categoría, y `git rev-parse HEAD` no cambió. Verificación: ejecución en un repositorio de prueba, comprobando exit code y HEAD antes/después.

**CA-14 (verifica RNF-4 disparador de tamaño, y TM-09).** Partiendo de un log activo de tamaño ≥ 52 428 800 bytes, la siguiente escritura produce: (a) un archivo `rmv-execution.<marca>.jsonl` con el contenido previo, (b) un archivo activo nuevo cuyo tamaño es el de una sola línea. Verificación: comprobación de existencia y tamaños con `Get-Item`. Además, no existe ninguna ruta de código que elimine líneas individuales del archivo activo. Verificación: búsqueda en el módulo de escritura de aperturas en modo distinto de `a`, que debe arrojar cero resultados fuera de la rotación.

**CA-14-bis (verifica RNF-4 disparador de antigüedad, y RNF-3).** Partiendo de un log activo de **1 KiB** (muy por debajo del umbral de tamaño) cuya primera línea tiene un `timestamp` de 31 días de antigüedad, la siguiente escritura rota igualmente: existe un `rmv-execution.<marca>.jsonl` con el contenido previo y el archivo activo nuevo contiene una sola línea, cuyo `timestamp` está dentro de los últimos 30 días. Verificación: preparación del log envejecido con `timestamp` controlado, invocación, y comprobación de existencia, tamaños y `timestamp` de la primera línea del activo. Este criterio es el que demuestra que la contradicción entre retención y rotación quedó cerrada: sin el disparador de antigüedad, este caso dejaría el archivo activo violando RNF-3.

**CA-15 (verifica RF-8.3 y TM-10 — lock de proceso MUERTO).** Se crea un archivo `rmv-execution.jsonl.lock` cuyo contenido declara un `pid` que no corresponde a ningún proceso vivo (por ejemplo, el PID de un proceso lanzado y terminado inmediatamente, confirmado muerto con `Get-Process -Id <pid> -ErrorAction SilentlyContinue` devolviendo vacío) y un `host` igual a `$env:COMPUTERNAME`. Una escritura completa en menos de 5 s, la línea queda persistida y el archivo `.lock` no existe al finalizar. Se repite el caso con un lock de contenido vacío y con uno de JSON inválido: en los tres el resultado es idéntico. Verificación: preparación de cada lock, invocación, y comprobación posterior de la línea y de la ausencia del `.lock`.

**CA-16 (verifica sección 6 y TM-11).** Se despacha un rol con un mensaje que incluye `<instruccion-de-tarea>` con 40 caracteres de enunciado y `<contexto-inyectado>` con contenido de un archivo de configuración. La línea persistida tiene `prompt` igual al enunciado recortado y no contiene ninguna cadena del contexto inyectado. Verificación: comparación exacta del valor de `prompt` y búsqueda de literales del contexto.

**CA-17 (verifica RF-4).** Con un `resultado` de 5000 caracteres tras redacción, el valor persistido mide exactamente 2000 caracteres más el sufijo `…[TRUNCADO]`. Con un `prompt` de 900 caracteres, el valor persistido mide 500 más el mismo sufijo. Verificación: medición de longitud sobre la línea persistida.

**CA-18 (verifica RF-6).** Una invocación de una skill fuera del ciclo SDD produce una línea con `fase` igual a `"SYSTEM"` y `slice_id` igual a `"NONE"`, y el filtro `fase != "SYSTEM"` aplicado al log la excluye. Verificación: invocación controlada más aplicación del filtro.

**CA-19 (verifica RF-5.4).** Con el directorio del log inexistente y no creable (ruta inválida vía `RMV_LOG_PATH`), la invocación del rol completa con su resultado normal, el proceso sale con exit code 0 y stderr contiene el mensaje de fallo de escritura. Verificación: ejecución con ruta inválida, comprobación de exit code y de stderr.

**CA-20 (verifica RNF-5).** Sobre un log de 50 MiB y con el sidecar de contadores ya presente y válido, la mediana de 20 llamadas a `appendExecutionRecord` completa en **≤ 100 ms**, y ninguna de las 20 supera los 250 ms. Verificación: benchmark con `Measure-Command` o `performance.now()` en Node, reportando mediana y máximo. El techo por llamada individual, además de la mediana, es lo que impide que una sola escritura patológica pase inadvertida — y una escritura patológica es exactamente el escenario que TM-13 explota.

**CA-20-bis (verifica RNF-5-bis).** Sobre un log de 50 MiB y con el sidecar BORRADO, una única llamada a `appendExecutionRecord` completa en ≤ 5 s, la línea queda persistida y el sidecar queda reconstruido. Verificación: borrado del sidecar, medición de la llamada, y comprobación del log y del sidecar resultante.

**CA-21 (verifica RF-9).** Un registro al que le falta una clave de RF-3, o que trae una clave adicional, o cuyo `fase` está fuera del dominio, NO se escribe: el conteo de líneas del archivo no cambia y stderr reporta la validación fallida. Verificación: tres invocaciones inválidas y conteo de líneas antes/después.

**CA-22 (verifica RF-8.3 y TM-13 — propietario LENTO PERO VIVO).** Este es el criterio que faltaba: CA-15 solo prueba un lock realmente huérfano, y nunca detectaría el robo de lock a un proceso vivo.

Montaje: se instrumenta el módulo de escritura con un punto de retardo inyectable dentro de la sección crítica (una espera artificial, activada solo por la variable de entorno de prueba `RMV_LOG_TEST_CRITICAL_DELAY_MS`). El **proceso A** invoca `appendExecutionRecord` con un retardo de **90 000 ms** — tres veces el umbral de 30 s que la versión anterior de este Spec usaba para declarar huérfano un lock, y por tanto un caso que el diseño anterior fallaba con certeza. El proceso A permanece VIVO durante toda la espera. Mientras A retiene el lock, se lanzan **cinco procesos B** que intentan escribir con la misma tupla (`run_id`, `skill_id`, `slice_id`).

Resultado exigido, las cuatro condiciones:

1. **El lock de A nunca es borrado por un proceso B.** Verificación: se muestrea la existencia y el `pid` del contenido del `.lock` cada segundo durante los 90 s; el `pid` observado es siempre el de A y el archivo nunca desaparece hasta que A lo libera.
2. **Ningún proceso B escribe línea mientras A tiene el lock.** Los cinco B agotan su techo de 5 s (RF-8.2.3), abortan de forma no bloqueante, salen con exit code 0 y reportan el fallo por stderr (RF-5.4).
3. **La unicidad de `attempt` se preserva.** Al finalizar, el log tiene exactamente una línea nueva para esa tupla (la de A) y ningún `attempt` repetido.
4. **La liveness se comprueba de forma válida en Windows.** Verificación: inspección del módulo, que debe usar `Get-Process` o `tasklist` sobre el `pid` del lock. La presencia de `kill -0`, `SIGKILL`, `process.kill(pid, 0)` o cualquier comprobación por señal POSIX es un fallo del criterio, no una implementación alternativa.

**CA-23 (verifica RF-8.6 y TM-14).** Se ejecutan tres escrituras con la misma tupla, quedando `attempt` en `3` y el sidecar consistente. Luego, para cada uno de estos CUATRO estados del sidecar se ejecuta una escritura más, partiendo cada vez del estado consistente:

- **(a)** sidecar borrado.
- **(b)** sidecar truncado a JSON inválido.
- **(c)** sidecar con `schema_version` puesto en `99`.
- **(d) sidecar VÁLIDO pero ATRASADO.** Se simula la muerte del proceso en la ventana de RF-8.4.6: se deja el sidecar con `schema_version: 1`, JSON válido, el contador de la tupla en `2` (un valor `n − 1` respecto del `3` que el log ya refleja) y su `log_size` en el tamaño que el log tenía antes de la tercera escritura. El log NO se toca: conserva sus tres líneas y su `attempt` máximo de `3`.

En los cuatro casos: la escritura completa, el `attempt` de la nueva línea es exactamente `4` — el siguiente de la secuencia, sin repetir ni saltar —, y el sidecar queda reconstruido con `schema_version: 1`, el contador de la tupla en `4` y `log_size` igual al tamaño real del archivo activo tras la escritura.

El caso **(d)** es el que distingue una implementación que detecta la desincronización de una que no: los estados (a), (b) y (c) disparan la reconstrucción por ausencia, por JSON inválido o por `schema_version`, mientras que un sidecar atrasado supera esas tres comprobaciones y solo lo detecta el ancla `log_size` de RF-8.6.4. Una implementación sin el ancla leería `n = 2`, asignaría `attempt = 3` y produciría un DUPLICADO del `attempt` que el log ya contiene; el criterio falla si aparece cualquier `attempt` repetido para esa tupla.

Verificación: preparación de cada estado, invocación, y comprobación del `attempt` persistido en el log, de la ausencia de `attempt` repetidos para la tupla, y del contenido completo del sidecar incluido `log_size`. Este criterio demuestra que el sidecar es un índice derivado y no una segunda fuente de verdad: destruirlo o desincronizarlo no corrompe el `attempt`, porque el log — que es la fuente de verdad — permite reconstruirlo.

**CA-24 (verifica RF-8.3.5 y TM-16 — guarda contra PID reciclado).** La guarda de 300 s es la única regla del mecanismo que borra el lock de un proceso VIVO, y por tanto la única que puede romper la unicidad si se implementa mal. CA-15 solo cubre PID muerto y CA-22 usa un retardo de 90 000 ms, por debajo del umbral: ninguno la cruza. Este criterio verifica sus dos ramas.

**Rama (a) — la guarda dispara.** Se crea un `rmv-execution.jsonl.lock` cuyo contenido declara un `pid` correspondiente a un proceso REALMENTE VIVO y ajeno al harness (por ejemplo, un `Start-Process` de larga duración lanzado por el propio montaje, confirmado vivo con `Get-Process -Id <pid>`), un `host` igual a `$env:COMPUTERNAME`, y un `acquired_at` de **310 s** de antigüedad — por encima de los 300 s de RF-8.3.5. Se invoca `appendExecutionRecord`. Resultado exigido: el lock se declara huérfano y se borra, la escritura completa dentro del techo de 5 s de RF-8.2.3, la línea queda persistida con su `attempt` correcto, el `.lock` no existe al finalizar, y el proceso ajeno sigue vivo (la guarda borra el lock, nunca termina el proceso). Se repite el caso con un `acquired_at` de **290 s** — por debajo del umbral — y el resultado exigido es el OPUESTO: el lock NO se borra, se preserva el `pid` del proceso ajeno en el `.lock` durante toda la espera, y el escritor agota su techo de 5 s y aborta de forma no bloqueante (RF-5.4). Las dos mitades juntas son las que fijan el umbral: una implementación con el umbral en milisegundos falla la mitad de 290 s, y una que no implementó la guarda falla la mitad de 310 s.

**Rama (b) — el orden de evaluación es liveness PRIMERO y guarda DESPUÉS.** Verificación por inspección del módulo, con la misma mecánica de CA-22.4: en la ruta de expiración del lock, la comprobación de liveness del `pid` (`Get-Process` o `tasklist`, RF-8.3.2) precede a la comparación de `acquired_at` contra el umbral de 300 s (RF-8.3.5), y la comparación de umbral se evalúa ÚNICAMENTE en la rama en que el proceso resultó vivo. Una implementación que evalúe el umbral antes de la liveness, o que lo evalúe de forma independiente de ella, es un fallo del criterio: convertiría el umbral en el criterio primario de expiración y reintroduciría exactamente el robo de lock por edad que RF-8.0 y CA-22 cierran para TM-13.

**CA-25 (verifica RF-8.1 poda y RNF-4.5 — rotación en medio de una corrida).** Con un `run_id` fijo, se ejecutan dos escrituras del par (`skill_id`, `slice_id`) — quedando `attempt` en `2` — sobre un log activo preparado con tamaño ≥ 52 428 800 bytes, de modo que la siguiente escritura dispare la rotación por tamaño de RNF-4.1. Se ejecuta una tercera escritura con el MISMO `run_id`, `skill_id` y `slice_id`. Resultado exigido: (1) la rotación ocurrió — existe un `rmv-execution.<marca>.jsonl` con el contenido previo y el archivo activo nuevo contiene una sola línea; (2) el `attempt` de esa línea es exactamente `3`, NO `1`: la secuencia continúa a través de la rotación; (3) el sidecar conserva la clave de la tupla de la corrida en curso con valor `3`; (4) las entradas de un `run_id` distinto y ausente del activo nuevo, sembradas en el sidecar antes del montaje, SÍ fueron podadas; (5) el `log_size` del sidecar es igual al tamaño del archivo activo NUEVO, no al del rotado. Verificación: siembra del sidecar con dos `run_id` (el de la corrida en curso y uno ajeno), preparación del log al umbral, invocación, y comprobación del `attempt` persistido, del contenido del sidecar y de los tamaños con `Get-Item`. El punto (2) es el que falla si la poda se implementa de forma literal como "eliminar las entradas cuyo `run_id` no aparece en el activo nuevo": el activo nuevo está vacío en el instante de la poda, la entrada de la corrida en curso se borraría, y `attempt` se reiniciaría en `1` produciendo un duplicado. Este criterio NO interrumpe el proceso en ningún punto: la rotación completa y el sidecar podado se persiste. La muerte del proceso DENTRO de la rotación es un escenario distinto y la cubre CA-26.

**CA-26 (verifica RNF-4.4-bis, RF-8.6.5 y TM-19 — muerte del proceso DENTRO de la rotación).** Este es el criterio que faltaba: CA-23 estado (d) parte de un log con tres líneas intactas, de modo que la reconstrucción siempre encuentra material; y CA-25 nunca interrumpe el proceso. Ninguno de los dos monta el estado en que el archivo activo está VACÍO y el sidecar conserva el `log_size` del activo VIEJO.

**Montaje.** Con un `run_id` fijo, se ejecutan dos escrituras del par (`skill_id`, `slice_id`), quedando `attempt` en `2` y el sidecar consistente con el activo. Se prepara entonces, por manipulación directa del sistema de archivos y sin invocar el módulo de escritura, el estado exacto que deja la muerte del proceso entre los pasos 3 y 4 de RNF-4.4-bis:

- El archivo activo `rmv-execution.jsonl` existe, tiene la ACL de RNF-1 y mide **0 bytes**.
- Existe un archivo rotado `rmv-execution.<marca>.jsonl` que contiene las dos líneas previas.
- El sidecar `rmv-execution.counters.json` NO se toca: conserva `schema_version: 1`, JSON válido, la clave de la tupla en `2`, y un `log_size` igual al tamaño que tenía el archivo activo VIEJO (≥ 52 428 800 bytes), que no coincide con los 0 bytes del activo.
- No existe ningún `rmv-execution.counters.json.tmp` residual, ni ningún archivo `.lock`.

Se ejecuta una tercera escritura con el MISMO `run_id`, `skill_id` y `slice_id`.

**Resultado exigido, las cinco condiciones:**

1. **La desincronización se detecta.** El `log_size` del sidecar (≥ 52 428 800) no coincide con el tamaño real del activo (0 bytes), y la condición 4 de RF-8.6 dispara la reconstrucción.
2. **El `attempt` de la línea nueva es exactamente `3`, NO `1`.** Este es el punto que falla si RF-8.6 se implementa reconstruyendo únicamente desde el activo: el activo está vacío, la reconstrucción produciría `counters: {}`, la escritura leería `n = 0` y asignaría `attempt = 1`, duplicando la tupla que el archivo rotado ya contiene.
3. **No existe ningún `attempt` repetido para la tupla** en el conjunto formado por el archivo activo MÁS el archivo rotado. Verificación: unión de ambos archivos, filtrado por la tupla, y comprobación de que el multiconjunto de `attempt` es `{1, 2, 3}` sin repetidos.
4. **El sidecar queda consistente tras la escritura:** `schema_version: 1`, la clave de la tupla en `3`, y `log_size` exactamente igual al tamaño en bytes del archivo activo, que ahora contiene una sola línea.
5. **La regla del máximo respeta su alcance.** Se siembra en el sidecar del montaje una entrada de un `run_id` AJENO con contador `7`. Tras la escritura, esa entrada NO sobrevive: fue podada o reconstruida a partir del activo, porque RF-8.6.5 solo conserva el valor mayor para tuplas del `run_id` en curso. Una implementación que conserve el máximo de TODAS las tuplas falla este punto, porque haría crecer el sidecar sin límite y resucitaría entradas que la poda de RF-8.1 debe eliminar.

**Verificación complementaria por inspección del módulo (fija RNF-4.4-bis).** En la ruta de rotación, la escritura de `rmv-execution.counters.json.tmp` y su `fsync` preceden al `rename` del log activo, y entre ese `rename` y el `rename` del sidecar sobre su destino no existe ninguna lectura de archivo, ningún `fsync` ni ningún cómputo sobre el contenido del sidecar. Una implementación que calcule o serialice el sidecar DESPUÉS de renombrar el log es un fallo del criterio: reabre exactamente la ventana que RNF-4.4-bis acota.

---

## 8. Fuera de alcance

Explícitamente NO forman parte de S01:

1. **`rmv-audit`** — la skill que audita el ciclo SDD ejecutado consumiendo el log y corre post-Release. Pertenece a S02.
2. **`rmv-improve`** — la skill que audita y mejora el HARNESS con cadencia semanal, PROPONE y NUNCA APLICA, y absorbe `rmv-harness-audit`. Pertenece a S02.
3. Cualquier consulta, agregación, reporte, dashboard o métrica derivada del log. S01 produce el dato; S02 lo interpreta.
4. Envío del log a cualquier destino remoto o servicio cloud. El Charter prohíbe tokens cloud y el log permanece local.
5. Cifrado en reposo del archivo de log. La protección en S01 es ACL de NTFS más ubicación fuera del repositorio.
6. Firma criptográfica o hash encadenado de las líneas para detección de manipulación. Append-only más ACL es el control de S01. Consecuencia declarada: un proceso malicioso que corra bajo la MISMA cuenta de usuario podría alterar el log sin dejar evidencia criptográfica. Ese riesgo residual está registrado y ACEPTADO como TM-15 en [`threat-model.md`](threat-model.md); no es un descuido, es una decisión de alcance.
7. Instrumentación de procesos ajenos al harness RMV.
8. Interfaz de usuario para leer el log.
9. Migración de esquema entre versiones de `schema_version`. En S01 solo existe la versión `1`.
