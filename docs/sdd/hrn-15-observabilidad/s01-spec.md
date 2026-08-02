# Spec S01 — Log de ejecución e instrumentación de skills (HRN-15)

- **Cambio:** HRN-15 — Observabilidad y auto-mejora del harness
- **Slice:** S01
- **Fase:** Spec
- **Plataforma declarada en el Charter:** Windows 11 / NTFS. Shell primario PowerShell 5.1+ (Bash disponible pero NO es la plataforma de referencia).
- **Estado:** propuesto para gate de seguridad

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
5. El mecanismo del contador `attempt`, persistente y libre de carreras.
6. La redacción (redaction) del campo `resultado` antes de persistir.
7. La política determinista de retención y rotación.
8. El control de secret-scan en pre-commit que RECHAZA el commit.
9. El modelo de amenazas STRIDE sobre el log, con hallazgos, severidad, control y criterio de cierre.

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
- La clasificación `llm-pure` / `executor` de cada rol se declara en `rmv.config/rmv.models.yaml` bajo la clave `role_kind`, con dominio cerrado `llm-pure | executor`.

### RF-8 — Mecanismo del contador `attempt`

**Decisión:** el contador `attempt` NO vive en memoria de ningún proceso. `rmv-orchestrator` se despacha por invocación y no conserva estado entre invocaciones; un contador en memoria produciría `attempt` repetidos y rompería la unicidad de la tupla identificadora. El log es la única fuente de verdad persistente en S01.

El mecanismo es **read-then-append bajo un lock de archivo exclusivo de todo el sistema**, implementado así:

1. Antes de escribir, `appendExecutionRecord` adquiere un lock creando el archivo `rmv-execution.jsonl.lock` en el mismo directorio, con `fs.open(lockPath, 'wx')` (flag `wx` = crear en exclusiva; falla si ya existe). En NTFS esta creación es atómica.
2. Si la creación del lock falla con `EEXIST`, se reintenta con backoff de 25 ms, hasta 200 intentos (5 s de techo). Agotados los reintentos, la escritura se aborta, se emite el fallo por stderr y la ejecución del rol continúa (RF-5.4).
3. Los locks huérfanos se manejan por edad: si el `mtime` del archivo de lock tiene más de 30 s, el proceso que intenta adquirirlo lo borra y reintenta. Nota de plataforma: NO se usa comprobación de proceso vivo por señal — `SIGKILL` y la semántica de señales POSIX no existen en Windows; la edad del lock es el criterio.
4. Con el lock en la mano, el proceso:
   a. Lee el log completo línea por línea.
   b. Cuenta las líneas cuya tupla (`run_id`, `skill_id`, `slice_id`) coincide con la del registro a escribir; llamemos `n` a ese conteo.
   c. Asigna `attempt = n + 1`.
   d. Abre el log con `fs.open(logPath, 'a')` (append) y escribe la línea con una sola llamada de escritura.
   e. Ejecuta `fsync` sobre el descriptor y lo cierra.
5. Libera el lock borrando el archivo `.lock`, en un bloque `finally` (se libera también si la escritura falló).
6. El archivo `.lock` está excluido de git (sección 5.1).

**Unicidad:** la tupla (`run_id`, `skill_id`, `slice_id`, `attempt`) es única en todo el log. Esta es la propiedad que el mecanismo debe preservar y que CA-8 verifica bajo concurrencia.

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

### RNF-3 — Retención

- El archivo activo retiene registros de los últimos **30 días naturales**, medidos sobre el campo `timestamp`.
- Los archivos rotados (RNF-4) se conservan **90 días naturales** desde su fecha de rotación; cumplido el plazo, se eliminan.

### RNF-4 — Rotación determinista

**Decisión única, sin disyunción.** La rotación se dispara por tamaño y se ejecuta por movimiento del archivo:

1. Antes de cada escritura, con el lock ya adquirido (RF-8), el módulo consulta el tamaño del archivo activo.
2. Si el tamaño es **≥ 50 MiB (52 428 800 bytes)**, se rota ANTES de escribir la nueva línea.
3. Rotar significa: renombrar `rmv-execution.jsonl` a `rmv-execution.<YYYYMMDDTHHMMSSZ>.jsonl` (marca UTC del instante de rotación) en el mismo directorio, y crear un archivo activo nuevo y vacío con la ACL de RNF-1.
4. Tras rotar, se eliminan los archivos rotados cuya marca UTC en el nombre tenga más de 90 días.
5. NO se eliminan líneas individuales del archivo activo. NO existe la operación "eliminar el registro más antiguo". La única forma de retirar contenido es la rotación completa descrita aquí.
6. La retención de 30 días de RNF-3 se materializa en la rotación: en cada rotación se eliminan además los archivos rotados que ya excedieron los 90 días; el archivo activo no se poda línea a línea.

### RNF-5 — Rendimiento

La escritura de una línea, incluyendo adquisición de lock, lectura para el conteo de `attempt`, escritura y `fsync`, completa en **≤ 250 ms** sobre un log de 50 MiB en la máquina de referencia. Este techo es el que hace tolerable el read-then-append de RF-8.

### RNF-6 — Compatibilidad

El log y su instrumentación no modifican el contrato existente de `rmv.config/rmv.models.yaml` más allá de la clave aditiva `role_kind` (RF-7), ni el contrato de invocación de `rmv_invoke`. El harness sigue funcionando si el log está deshabilitado o falla (RF-5.4).

---

## 4. Modelo de amenazas STRIDE sobre el log

**Activo protegido:** `rmv-execution.jsonl`. Es un archivo que concentra, en un único punto, instrucciones de tarea (`prompt`), resultados de ejecución (`resultado`), identidad de usuario (`user_id`) y trazabilidad de proyecto. Es un objetivo de valor tanto para exfiltración como para manipulación.

**Superficie:** sistema de archivos local (NTFS), los procesos del harness (Claude Code, router MCP, Node), el repositorio git del proyecto y cualquier proceso que corra bajo la misma cuenta de usuario.

**Escala de severidad:** CRITICAL / HIGH / MEDIUM / LOW.
**Estados:** ABIERTO / MITIGADO / ACEPTADO.

| ID | Amenaza | STRIDE | Sev. | Estado | Control mitigante | Criterio de cierre | Fase límite |
|---|---|---|---|---|---|---|---|
| TM-01 | Un secreto presente en el resultado de un rol (API key, token, contraseña) se persiste en claro en el log y luego se filtra. | Information Disclosure | CRITICAL | MITIGADO | Redacción por regex sobre `resultado` y `prompt` ANTES de persistir (sección 5.2), con las 6 categorías obligatorias. | CA-11 pasa: un corpus con las 6 categorías se persiste con `[REDACTED:<categoría>]` y ninguna coincidencia del secreto original en el archivo. | Verify de S01 |
| TM-02 | El log se commitea al repositorio y queda publicado en el remoto. | Information Disclosure | CRITICAL | MITIGADO | El log vive fuera del repo (`%USERPROFILE%\.claude\rmv\rmv.logs`), y `.gitignore` excluye `rmv.logs/`, `*.jsonl` y `*.jsonl.lock` (sección 5.1). | CA-12 pasa: `git check-ignore` confirma la exclusión y `git status --porcelain` no lista ningún artefacto del log. | Verify de S01 |
| TM-03 | Un secreto se introduce en el CÓDIGO de la instrumentación y se commitea; `.gitignore` no lo previene. | Information Disclosure | CRITICAL | ABIERTO | Hook `pre-commit` con secret-scan que RECHAZA el commit (sección 5.3). | CA-13 pasa: un commit con un secreto de prueba sale con exit code distinto de 0 y no crea commit. | Apply de S01 |
| TM-04 | Un proceso que corre bajo otra cuenta local lee el log y obtiene prompts, resultados e identidad. | Information Disclosure | HIGH | MITIGADO | ACL NTFS restrictiva vía `icacls` (RNF-1): solo el usuario propietario y `SYSTEM`. | CA-10 pasa: la salida de `icacls` sobre el directorio no contiene ACE para `BUILTIN\Users` ni `Everyone`. | Verify de S01 |
| TM-05 | Un agente reescribe o borra líneas del log para ocultar una causa raíz falsa que reportó antes. | Tampering | HIGH | MITIGADO | Append-only estricto (RNF-2): apertura solo en modo `a`, sin API de reescritura; rotación solo por movimiento de archivo completo. | CA-9 pasa: el hash SHA-256 del prefijo de bytes previo a N escrituras es idéntico antes y después. | Verify de S01 |
| TM-06 | Dos invocaciones concurrentes calculan el mismo `attempt` y la tupla identificadora deja de ser única; la auditoría posterior lee una historia falsa. | Tampering | HIGH | MITIGADO | Lock exclusivo de archivo `wx` + read-then-append dentro del lock (RF-8). | CA-8 pasa: 20 escrituras concurrentes producen 20 líneas con `attempt` 1..20 sin repetición ni hueco. | Verify de S01 |
| TM-07 | Un rol omite escribir su línea y su ejecución desaparece del registro; la corrida auditada parece limpia. | Repudiation | HIGH | MITIGADO | Instrumentación exhaustiva y centralizada en el orquestador y en el router (RF-5), no en cada skill. | CA-6 pasa: una corrida sintética de N invocaciones produce exactamente N líneas, una por invocación. | Verify de S01 |
| TM-08 | Una línea se escribe con `skill_id` o `user_id` falsificado por el propio agente que reporta. | Spoofing | MEDIUM | MITIGADO | `skill_id` lo fija el despachador (orquestador/router) a partir del binding de `rmv.models.yaml`, no lo aporta el agente; `user_id` se toma de `$env:USERNAME`, no del contenido del agente. | CA-7 pasa: un agente que devuelve `skill_id` en su respuesta no altera el `skill_id` persistido. | Verify de S01 |
| TM-09 | Un agente inunda el log con escrituras y agota el disco, deteniendo el harness. | Denial of Service | MEDIUM | MITIGADO | Rotación por tamaño a 50 MiB con purga de rotados a 90 días (RNF-4); techo de 500/2000 caracteres por línea (RF-4). | CA-14 pasa: superado el umbral, el archivo activo se rota y su tamaño vuelve por debajo de 50 MiB. | Verify de S01 |
| TM-10 | Un lock huérfano bloquea toda escritura y el log deja de registrar en silencio. | Denial of Service | MEDIUM | MITIGADO | Expiración de lock por `mtime` > 30 s + techo de reintentos de 5 s + fallo no bloqueante con reporte por stderr (RF-8.2, RF-8.3, RF-5.4). | CA-15 pasa: con un `.lock` de más de 30 s presente, la escritura completa y el archivo `.lock` queda borrado. | Verify de S01 |
| TM-11 | Se persiste contenido de archivos de configuración o de entorno como parte del `prompt`, ampliando la superficie de fuga. | Information Disclosure | MEDIUM | MITIGADO | Definición formal de Instrucción de Tarea con lista explícita de exclusiones (sección 6). | CA-16 pasa: un prompt compuesto con contenido de archivo inyectado persiste solo la Instrucción de Tarea. | Verify de S01 |
| TM-12 | Un consumidor futuro asume un esquema distinto del persistido y deriva conclusiones falsas. | Tampering | LOW | MITIGADO | `schema_version` obligatorio en cada línea (RF-3) y validación estricta pre-escritura (RF-9). | CA-4 pasa: toda línea tiene `schema_version: 1` y validador rechaza claves extra. | Verify de S01 |

**Regla de bloqueo:** ningún hallazgo CRITICAL o HIGH en estado ABIERTO permite avanzar más allá de su fase límite. Al momento de este Spec, TM-03 está ABIERTO con fase límite Apply de S01.

---

## 5. Controles de seguridad

### 5.1 Exclusión de git

`.gitignore` del repositorio incluye:

```
rmv.logs/
*.jsonl
*.jsonl.lock
```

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

**CA-5 (verifica RF-7).** En el log de una corrida que incluye al menos un rol `llm-pure` y al menos un rol `executor`: las líneas de roles `llm-pure` tienen `tokens` entero ≥ 0, y las de roles `executor` tienen `tokens` exactamente `null`. Ninguna línea de rol `executor` tiene `tokens: 0`. Verificación: consulta sobre el log cruzada con `role_kind` de `rmv.models.yaml`.

**CA-6 (verifica RF-5 y TM-07).** Una corrida sintética que despacha N invocaciones de rol produce exactamente N líneas nuevas en el log, una por invocación, con `skill_id` correspondiente. Verificación: conteo de líneas antes y después, y comparación del multiconjunto de `skill_id` esperado contra el persistido.

**CA-7 (verifica TM-08).** Un rol cuya respuesta incluye deliberadamente un campo `skill_id` distinto del real produce una línea cuyo `skill_id` es el del binding de `rmv.models.yaml`, no el declarado por el rol. Verificación: comparación del valor persistido contra el binding.

**CA-8 (verifica RF-8 y TM-06).** Veinte procesos Node concurrentes invocan `appendExecutionRecord` con la misma tupla (`run_id`, `skill_id`, `slice_id`). El log resulta con exactamente 20 líneas para esa tupla, con valores de `attempt` que son la permutación completa de 1 a 20: sin repetidos y sin huecos. Verificación: script que lanza los 20 procesos y evalúa el conjunto de `attempt`.

**CA-9 (verifica RNF-2 y TM-05).** Se calcula el SHA-256 de los primeros K bytes del log; se ejecutan 50 escrituras nuevas; se recalcula el SHA-256 de los primeros K bytes. Ambos hashes son idénticos y el tamaño del archivo creció. Verificación: `Get-FileHash` sobre el prefijo extraído con lectura de bytes, antes y después.

**CA-10 (verifica RNF-1 y TM-04).** La salida de `icacls "$env:USERPROFILE\.claude\rmv\rmv.logs"` no contiene ninguna ACE para `BUILTIN\Users` ni para `Everyone`, y contiene una ACE de control total (`(F)`) para el usuario actual. Verificación: ejecución de `icacls` y evaluación del texto de salida. Está prohibido verificar este criterio con `ls -l` o con cadenas de modo POSIX.

**CA-11 (verifica 5.2 y TM-01).** Se invoca la escritura con un `resultado` que contiene un ejemplar de cada una de las seis categorías de 5.2. La línea persistida contiene `[REDACTED:API_KEY]`, `[REDACTED:BEARER]`, `[REDACTED:PASSWORD]`, `[REDACTED:PRIVATE_KEY]`, `[REDACTED:SESSION_TOKEN]` y `[REDACTED:EMAIL]`, y una búsqueda del texto de cada secreto original en el archivo completo no arroja ninguna coincidencia. Verificación: escritura controlada más búsqueda de literales sobre el archivo.

**CA-12 (verifica 5.1 y TM-02).** `git check-ignore -v` reporta como ignorados los patrones `rmv.logs/`, `*.jsonl` y `*.jsonl.lock`, y tras una corrida completa `git status --porcelain` no lista ningún archivo de log ni de lock. Verificación: ejecución de ambos comandos en el repositorio.

**CA-13 (verifica 5.3 y TM-03).** Con el hook instalado (`core.hooksPath` = `.githooks`), se hace `git add` de un archivo que contiene una clave con prefijo `sk-ant-` y se ejecuta `git commit`. El comando sale con exit code distinto de 0, imprime archivo, línea y categoría, y `git rev-parse HEAD` no cambió. Verificación: ejecución en un repositorio de prueba, comprobando exit code y HEAD antes/después.

**CA-14 (verifica RNF-4 y TM-09).** Partiendo de un log activo de tamaño ≥ 52 428 800 bytes, la siguiente escritura produce: (a) un archivo `rmv-execution.<marca>.jsonl` con el contenido previo, (b) un archivo activo nuevo cuyo tamaño es el de una sola línea. Verificación: comprobación de existencia y tamaños con `Get-Item`. Además, no existe ninguna ruta de código que elimine líneas individuales del archivo activo. Verificación: búsqueda en el módulo de escritura de aperturas en modo distinto de `a`, que debe arrojar cero resultados fuera de la rotación.

**CA-15 (verifica RF-8.3 y TM-10).** Con un archivo `rmv-execution.jsonl.lock` presente y `mtime` de 60 s de antigüedad, una escritura completa en menos de 5 s, la línea queda persistida y el archivo `.lock` no existe al finalizar. Verificación: creación del lock envejecido, invocación, y comprobación posterior.

**CA-16 (verifica sección 6 y TM-11).** Se despacha un rol con un mensaje que incluye `<instruccion-de-tarea>` con 40 caracteres de enunciado y `<contexto-inyectado>` con contenido de un archivo de configuración. La línea persistida tiene `prompt` igual al enunciado recortado y no contiene ninguna cadena del contexto inyectado. Verificación: comparación exacta del valor de `prompt` y búsqueda de literales del contexto.

**CA-17 (verifica RF-4).** Con un `resultado` de 5000 caracteres tras redacción, el valor persistido mide exactamente 2000 caracteres más el sufijo `…[TRUNCADO]`. Con un `prompt` de 900 caracteres, el valor persistido mide 500 más el mismo sufijo. Verificación: medición de longitud sobre la línea persistida.

**CA-18 (verifica RF-6).** Una invocación de una skill fuera del ciclo SDD produce una línea con `fase` igual a `"SYSTEM"` y `slice_id` igual a `"NONE"`, y el filtro `fase != "SYSTEM"` aplicado al log la excluye. Verificación: invocación controlada más aplicación del filtro.

**CA-19 (verifica RF-5.4).** Con el directorio del log inexistente y no creable (ruta inválida vía `RMV_LOG_PATH`), la invocación del rol completa con su resultado normal, el proceso sale con exit code 0 y stderr contiene el mensaje de fallo de escritura. Verificación: ejecución con ruta inválida, comprobación de exit code y de stderr.

**CA-20 (verifica RNF-5).** Sobre un log de 50 MiB, la mediana de 20 llamadas a `appendExecutionRecord` completa en ≤ 250 ms. Verificación: benchmark con `Measure-Command` o `performance.now()` en Node, reportando la mediana.

**CA-21 (verifica RF-9).** Un registro al que le falta una clave de RF-3, o que trae una clave adicional, o cuyo `fase` está fuera del dominio, NO se escribe: el conteo de líneas del archivo no cambia y stderr reporta la validación fallida. Verificación: tres invocaciones inválidas y conteo de líneas antes/después.

---

## 8. Fuera de alcance

Explícitamente NO forman parte de S01:

1. **`rmv-audit`** — la skill que audita el ciclo SDD ejecutado consumiendo el log y corre post-Release. Pertenece a S02.
2. **`rmv-improve`** — la skill que audita y mejora el HARNESS con cadencia semanal, PROPONE y NUNCA APLICA, y absorbe `rmv-harness-audit`. Pertenece a S02.
3. Cualquier consulta, agregación, reporte, dashboard o métrica derivada del log. S01 produce el dato; S02 lo interpreta.
4. Envío del log a cualquier destino remoto o servicio cloud. El Charter prohíbe tokens cloud y el log permanece local.
5. Cifrado en reposo del archivo de log. La protección en S01 es ACL de NTFS más ubicación fuera del repositorio.
6. Firma criptográfica o hash encadenado de las líneas para detección de manipulación. Append-only más ACL es el control de S01.
7. Instrumentación de procesos ajenos al harness RMV.
8. Interfaz de usuario para leer el log.
9. Migración de esquema entre versiones de `schema_version`. En S01 solo existe la versión `1`.
