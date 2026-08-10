# Modelo de amenazas STRIDE — Log de ejecución del harness (HRN-15 / S01)

- **Cambio:** HRN-15 — Observabilidad y auto-mejora del harness
- **Slice:** S01
- **Artefacto de referencia:** [`s01-spec.md`](s01-spec.md)
- **Plataforma declarada en el Charter:** Windows 11 / NTFS. Shell primario PowerShell 5.1+.
- **Fase:** Spec (tercer rework — incorpora TM-19; el segundo incorporó TM-16, TM-17 y TM-18)

Este documento es el artefacto propio del modelo de amenazas de S01. El Spec lo referencia y no lo
duplica. Los identificadores `TM-n` de esta tabla son los que citan los criterios de aceptación de la
sección 7 del Spec.

---

## 1. Activo protegido

`rmv-execution.jsonl` — el archivo único de log definido en RF-1 del Spec.

Es un archivo que concentra, en un único punto:

- **Instrucciones de tarea** (`prompt`): el enunciado del trabajo despachado a cada rol.
- **Resultados de ejecución** (`resultado`): el desenlace reportado por cada rol.
- **Identidad de usuario** (`user_id`): el nombre de usuario del sistema operativo.
- **Trazabilidad de proyecto** (`project`, `run_id`, `slice_id`, `fase`).

Es un objetivo de valor tanto para **exfiltración** (concentra material sensible que en otro caso
estaría disperso y sería efímero) como para **manipulación** (es el artefacto que permite auditar si
un agente reportó una causa raíz falsa; borrar o alterar una línea destruye exactamente esa
evidencia).

## 2. Superficie de ataque

1. **Sistema de archivos local (NTFS).** El archivo y su directorio, la ACL que los protege, y el
   archivo sidecar de contadores y su lock (RF-8 del Spec).
2. **Procesos del harness.** Claude Code, el router MCP (`rmv-model-router`) y los procesos Node
   que escriben el log.
3. **Repositorio git del proyecto.** Vía de publicación accidental hacia un remoto.
4. **Cualquier proceso que corra bajo la misma cuenta de usuario.** La ACL de RNF-1 no separa
   procesos dentro de la misma cuenta; ese límite se declara explícitamente en la sección 4.
5. **Los propios agentes delegados.** Son parte interesada: el log registra su comportamiento, por
   lo que tienen incentivo para omitir o falsear su propia línea.

## 3. Escalas

**Severidad:** CRITICAL / HIGH / MEDIUM / LOW.

**Estados:** OPEN / CLOSED / ACCEPTED.

Semántica de los estados, aplicada de forma estricta en fase Spec:

- **OPEN** — el control está diseñado pero su verificación depende de un criterio de aceptación que
  todavía NO se ejecutó. En fase Spec, **todo control cuya evidencia de cierre es un CA pendiente
  está OPEN**, por bien diseñado que esté el control. Un control sin evidencia ejecutada no es un
  control cerrado: es una promesa.
- **CLOSED** — existe evidencia ejecutada y reproducible de que el control funciona.
- **ACCEPTED** — el riesgo residual se acepta de forma explícita, con justificación, y NO hay
  intención de mitigarlo en este slice.

**Regla de bloqueo:** ningún hallazgo CRITICAL o HIGH en estado OPEN permite avanzar más allá de su
fase límite. Al cierre de la fase Spec, ningún hallazgo tiene evidencia ejecutada, por lo que todos
los hallazgos mitigables están OPEN con su fase límite declarada. Esto no bloquea la salida de Spec:
bloquea la salida de la fase límite de cada uno.

---

## 4. Tabla de amenazas

| ID | Amenaza | STRIDE | Sev. | Estado | Control mitigante | Criterio de cierre | Fase límite |
|---|---|---|---|---|---|---|---|
| TM-01 | Un secreto presente en el resultado de un rol (API key, token, contraseña) se persiste en claro en el log y luego se filtra. | Information Disclosure | CRITICAL | OPEN | Redacción por regex sobre `resultado` y `prompt` ANTES de persistir (Spec 5.2), con las 6 categorías obligatorias. | CA-11 pasa: un corpus con las 6 categorías se persiste con `[REDACTED:<categoría>]` y ninguna coincidencia del secreto original en el archivo. | Verify de S01 |
| TM-02 | El log se commitea al repositorio y queda publicado en el remoto. | Information Disclosure | CRITICAL | OPEN | El log vive fuera del repo (`%USERPROFILE%\.claude\rmv\rmv.logs`), y `.gitignore` excluye `rmv.logs/`, `*.jsonl`, `*.jsonl.lock` y `*.counters.json` (Spec 5.1). | CA-12 pasa: `git check-ignore` confirma la exclusión y `git status --porcelain` no lista ningún artefacto del log. | Verify de S01 |
| TM-03 | Un secreto se introduce en el CÓDIGO de la instrumentación y se commitea; `.gitignore` no lo previene. | Information Disclosure | CRITICAL | OPEN | Hook `pre-commit` con secret-scan que RECHAZA el commit (Spec 5.3). | CA-13 pasa: un commit con un secreto de prueba sale con exit code distinto de 0 y no crea commit. | Apply de S01 |
| TM-04 | Un proceso que corre bajo otra cuenta local lee el log y obtiene prompts, resultados e identidad. | Information Disclosure | HIGH | OPEN | ACL NTFS restrictiva vía `icacls` (Spec RNF-1): solo el usuario propietario y `SYSTEM`. | CA-10 pasa: la salida de `icacls` sobre el directorio no contiene ACE para `BUILTIN\Users` ni `Everyone`, y sí una ACE `(F)` para el usuario actual. | Verify de S01 |
| TM-05 | Un agente reescribe o borra líneas del log para ocultar una causa raíz falsa que reportó antes. | Tampering | HIGH | OPEN | Append-only estricto (Spec RNF-2): apertura solo en modo `a`, sin API de reescritura; rotación solo por movimiento del archivo completo. | CA-9 pasa: el hash SHA-256 del prefijo de bytes previo a N escrituras es idéntico antes y después. | Verify de S01 |
| TM-06 | Dos invocaciones concurrentes calculan el mismo `attempt` y la tupla identificadora deja de ser única; la auditoría posterior lee una historia falsa. | Tampering | HIGH | OPEN | Lock exclusivo `wx` con PID + timestamp en el contenido, sección crítica acotada al sidecar de contadores (Spec RF-8). | CA-8 pasa: 20 escrituras concurrentes producen 20 líneas con `attempt` 1..20 sin repetición ni hueco. | Verify de S01 |
| TM-07 | Un rol omite escribir su línea y su ejecución desaparece del registro; la corrida auditada parece limpia. | Repudiation | HIGH | OPEN | Instrumentación exhaustiva y centralizada en el orquestador y en el router (Spec RF-5), no en cada skill. | CA-6 pasa: una corrida sintética de N invocaciones produce exactamente N líneas, una por invocación. | Verify de S01 |
| TM-13 | Un proceso propietario del lock que está VIVO pero es lento excede el umbral de expiración; otro proceso declara el lock huérfano, lo borra y entra. Dos procesos calculan `attempt` sobre el mismo estado y la unicidad se rompe — el mismo daño de TM-06, causado por el propio mecanismo de recuperación. | Tampering | HIGH | OPEN | Sección crítica acotada a la lectura del sidecar de contadores (tamaño O(nº de tuplas de la corrida), no O(tamaño del log)); expiración del lock por liveness del PID mediante `Get-Process`/`tasklist`, NO por edad sola (Spec RF-8.3). | CA-22 pasa: con el propietario vivo y una sección crítica artificialmente extendida por encima del umbral de edad, ningún proceso concurrente le roba el lock y la unicidad de `attempt` se preserva. | Verify de S01 |
| TM-16 | La guarda contra PID reciclado (Spec RF-8.3.5) se implementa mal — umbral en unidades equivocadas, o evaluada ANTES de la comprobación de liveness en vez de después — y pasa a borrar el lock de propietarios vivos y legítimos. Es el único mecanismo del diseño que borra el lock de un proceso vivo, y una implementación defectuosa lo convierte en el criterio primario de expiración, reintroduciendo el robo de lock por edad que TM-13 cierra. Dos procesos calculan `attempt` sobre el mismo estado y la unicidad se rompe. | Tampering | HIGH | OPEN | Orden de evaluación normativo en Spec RF-8.3: liveness del `pid` con `Get-Process`/`tasklist` PRIMERO (RF-8.3.2-3), guarda de `acquired_at` > 300 s DESPUÉS y únicamente dentro de la rama en que el proceso resultó vivo (RF-8.3.5). El umbral es diez veces el peor caso de una sección crítica ya acotada por RF-8.4. | CA-24 pasa en sus dos ramas: (a) `acquired_at` de 310 s sobre un PID vivo dispara la expiración y la escritura completa, mientras que `acquired_at` de 290 s NO la dispara y el escritor agota su techo de 5 s; (b) la inspección del módulo confirma que la comparación de umbral se evalúa después de la liveness y solo en su rama positiva. | Verify de S01 |
| TM-08 | Una línea se escribe con `skill_id` o `user_id` falsificado por el propio agente que reporta. | Spoofing | MEDIUM | OPEN | `skill_id` lo fija el despachador (orquestador/router) a partir del binding de `rmv.models.yaml`, no lo aporta el agente; `user_id` se toma de `$env:USERNAME`, no del contenido del agente. | CA-7 pasa: un agente que devuelve `skill_id` en su respuesta no altera el `skill_id` persistido. | Verify de S01 |
| TM-09 | Un agente inunda el log con escrituras y agota el disco, deteniendo el harness. | Denial of Service | MEDIUM | OPEN | Rotación por tamaño (≥50 MiB) o por antigüedad de la línea más vieja (>30 días), con purga de rotados a 90 días (Spec RNF-4); techo de 500/2000 caracteres por línea (Spec RF-4). | CA-14 pasa: superado el umbral de tamaño, el archivo activo se rota y su tamaño vuelve por debajo de 50 MiB. | Verify de S01 |
| TM-10 | Un lock huérfano de un proceso realmente muerto bloquea toda escritura y el log deja de registrar en silencio. | Denial of Service | MEDIUM | OPEN | Expiración del lock por PID muerto verificado (Spec RF-8.3) + techo de reintentos de 5 s + fallo no bloqueante con reporte por stderr (Spec RF-8.2, RF-5.4). | CA-15 pasa: con un `.lock` cuyo PID no corresponde a ningún proceso vivo, la escritura completa y el `.lock` queda liberado. | Verify de S01 |
| TM-11 | Se persiste contenido de archivos de configuración o de entorno como parte del `prompt`, ampliando la superficie de fuga. | Information Disclosure | MEDIUM | OPEN | Definición formal de Instrucción de Tarea con delimitadores y lista explícita de exclusiones (Spec sección 6). | CA-16 pasa: un prompt compuesto con contenido de archivo inyectado persiste solo la Instrucción de Tarea. | Verify de S01 |
| TM-14 | El sidecar de contadores se corrompe o se borra, y `attempt` se reinicia produciendo tuplas duplicadas. | Tampering | MEDIUM | OPEN | El sidecar es un índice DERIVADO, no la fuente de verdad: ante sidecar ausente, ilegible o con `schema_version` desconocido, se reconstruye leyendo el log completo dentro del lock y se reescribe de forma atómica (Spec RF-8.6, condiciones 1 a 3). El log append-only permite siempre esa reconstrucción. | CA-23 pasa en sus estados (a), (b) y (c): borrado, corrompido y con `schema_version` desconocido, la siguiente escritura lo reconstruye y `attempt` continúa la secuencia sin repetir ni saltar. | Verify de S01 |
| TM-17 | El proceso muere en la ventana entre el `fsync` del log (Spec RF-8.4.5) y el `rename` del sidecar (RF-8.4.6). El sidecar queda ATRASADO: existe, es JSON válido y su `schema_version` es `1`, por lo que supera las tres condiciones de reconstrucción originales de RF-8.6 y se acepta como bueno. El siguiente escritor lee `n`, asigna `n + 1` y produce un `attempt` DUPLICADO del que el log ya contiene. La ventana es estrecha pero real, y el modo de fallo es silencioso: la auditoría posterior lee dos invocaciones distintas con la misma tupla identificadora. | Tampering | MEDIUM | OPEN | El sidecar persiste el ancla de sincronización `log_size` — el tamaño en bytes del archivo activo medido tras el `fsync` de su línea (Spec RF-8.1) — y RF-8.6 gana una CUARTA condición de reconstrucción: `log_size` distinto del tamaño real del archivo activo obtenido con `fs.stat`. El ancla es exacta para este modo de fallo porque el log es append-only (RNF-2) y crece de forma estrictamente monótona. El coste es nulo en la ruta caliente: reutiliza el `fs.stat` que el disparador de tamaño de RNF-4.1 ya ejecuta. | CA-23 pasa en su estado (d): con el sidecar válido, `schema_version: 1` y el contador en `n − 1` respecto del log, la siguiente escritura detecta la desincronización, reconstruye, y el `attempt` persistido no repite ninguno ya presente en el log. | Verify de S01 |
| TM-18 | La poda del sidecar en la rotación (Spec RNF-4.5) se implementa de forma literal como "eliminar las entradas cuyo `run_id` no aparece en el archivo activo nuevo". Como RF-8.4 evalúa la rotación ANTES de escribir la línea y RNF-4.4 crea el activo nuevo VACÍO, ningún `run_id` aparece en él y la poda borra TODAS las entradas, incluida la de la corrida en curso. La siguiente invocación del mismo par (`skill_id`, `slice_id`) lee `n = 0`, reinicia `attempt` en `1` y duplica la tupla. | Tampering | MEDIUM | OPEN | La poda de Spec RF-8.1 exige DOS condiciones conjuntas para eliminar una entrada: que su `run_id` no aparezca en el activo nuevo Y que sea distinto del `run_id` del registro en curso. La corrida en curso nunca se poda. El acotamiento del sidecar se preserva: su tamaño queda ligado a las corridas vivas más la corrida en curso, no al histórico. | CA-25 pasa: forzada una rotación por tamaño en medio de una corrida, el `attempt` de la línea posterior continúa la secuencia (`3`, no `1`), la entrada de la corrida en curso sobrevive en el sidecar, y las entradas de un `run_id` ajeno sí se podan. | Verify de S01 |
| TM-19 | El proceso muere DENTRO de la rotación, entre el `rename` del log activo (Spec RNF-4.4) y la persistencia del sidecar podado y recalculado (RNF-4.5). El activo nuevo queda en 0 bytes y el sidecar conserva intacto el `log_size` del activo VIEJO. El ancla de TM-17 detecta correctamente la desincronización y dispara RF-8.6, pero la reconstrucción original leía ÚNICAMENTE el archivo activo: sobre un activo vacío produce `counters: {}`, la siguiente escritura lee `n = 0` y asigna `attempt = 1`, duplicando la tupla que el archivo rotado ya contiene. Es distinta de TM-18: allí el daño lo causa la PODA y se evita protegiendo la entrada en curso; aquí la poda ni llegó a persistirse y el daño lo causa la RECONSTRUCCIÓN. El modo de fallo es silencioso y sobrevive a la rotación, que es justamente cuando el histórico deja de estar en el activo. | Tampering | MEDIUM | OPEN | Dos vías complementarias. (i) Spec RNF-4.4-bis convierte el `rename` del log y la persistencia del sidecar recalculado en una transición atómica única con el patrón `tmp` + `rename` de RF-8.4.6: el sidecar resultante se serializa y se sincroniza ANTES de tocar el log, de modo que entre los dos renames no queda cómputo, lectura ni `fsync`. Reduce la ventana a dos llamadas al sistema consecutivas, pero no la elimina — NTFS no ofrece una transacción sobre dos archivos distintos. (ii) Spec RF-8.6.5 añade la regla del máximo: ante una reconstrucción disparada por la condición 4 sobre un sidecar estructuralmente válido, el contador de cada tupla del `run_id` en curso conserva el MAYOR entre el reconstruido desde el activo y el que el sidecar previo ya tenía. La regla es segura porque `attempt` es monótono creciente por construcción (RF-8.4.3 solo asigna `n + 1`; RNF-2 impide que una línea desaparezca del histórico), de modo que ningún escenario legítimo exige que el contador de una tupla viva DECREZCA. Su alcance es estrecho por diseño: solo el `run_id` en curso y solo bajo la condición 4, para no romper el acotamiento del sidecar de RF-8.1. | CA-26 pasa: con el activo en 0 bytes, el histórico de la tupla en un archivo rotado y el sidecar conservando el `log_size` del activo viejo, la escritura siguiente asigna `attempt = 3` y no `1`; la unión de activo y rotado no contiene ningún `attempt` repetido para la tupla; el sidecar queda con el contador en `3` y `log_size` igual al tamaño real del activo; y una entrada sembrada de un `run_id` ajeno NO sobrevive, lo que fija el alcance estrecho de la regla del máximo. Además, la inspección del módulo confirma el orden de RNF-4.4-bis. | Verify de S01 |
| TM-12 | Un consumidor futuro asume un esquema distinto del persistido y deriva conclusiones falsas. | Tampering | LOW | OPEN | `schema_version` obligatorio en cada línea (Spec RF-3) y validación estricta pre-escritura (Spec RF-9). | CA-4 pasa: toda línea tiene `schema_version: 1` y el validador rechaza claves extra. | Verify de S01 |
| TM-15 | Un proceso malicioso que corre bajo LA MISMA cuenta de usuario lee, altera o borra el log. | Tampering / Information Disclosure | MEDIUM | ACCEPTED | Ninguno en S01. La ACL de RNF-1 separa cuentas, no procesos dentro de una cuenta. Cerrarlo exigiría firma criptográfica o hash encadenado de líneas, explícitamente fuera de alcance (Spec sección 8.6). | No aplica: riesgo residual aceptado. Se reevalúa si S02 expone el log fuera de la máquina local. | — (aceptado) |

---

## 5. Trazabilidad hacia el Spec

Cada fila de la tabla anterior cierra contra un criterio de aceptación de la sección 7 del Spec.
Mapa inverso (CA → TM), para que un revisor pueda ir en cualquier dirección:

| CA | Cierra |
|---|---|
| CA-4 | TM-12 |
| CA-6 | TM-07 |
| CA-7 | TM-08 |
| CA-8 | TM-06 |
| CA-9 | TM-05 |
| CA-10 | TM-04 |
| CA-11 | TM-01 |
| CA-12 | TM-02 |
| CA-13 | TM-03 |
| CA-14 | TM-09 |
| CA-15 | TM-10 |
| CA-16 | TM-11 |
| CA-22 | TM-13 |
| CA-23 | TM-14 (estados a, b, c) y TM-17 (estado d) |
| CA-24 | TM-16 |
| CA-25 | TM-18 |
| CA-26 | TM-19 |

TM-15 no tiene CA porque está ACCEPTED: no se mitiga en S01.

CA-25 y CA-26 cierran amenazas DISTINTAS aunque ambas ocurran durante una rotación, y la separación es
deliberada: CA-25 monta el camino feliz —la rotación completa y su sidecar podado se persiste— y cierra
TM-18, que es un defecto de la PODA. CA-26 monta la muerte del proceso DENTRO de la rotación y cierra
TM-19, que es un defecto de la RECONSTRUCCIÓN sobre un activo vacío. Una implementación puede pasar
CA-25 y fallar CA-26: la poda correcta de RF-8.1 no aporta nada cuando esa poda nunca llegó a
persistirse.

CA-23 es el único criterio que cierra DOS amenazas, y lo hace por estados disjuntos y explícitamente
etiquetados: sus estados (a), (b) y (c) —sidecar ausente, JSON inválido y `schema_version` desconocido—
cierran TM-14, mientras que su estado (d) —sidecar válido pero atrasado— cierra TM-17. La separación
importa porque los controles son distintos: TM-14 se cierra con las condiciones 1 a 3 de RF-8.6 y
TM-17 solo con la condición 4, el ancla `log_size`. Una implementación puede pasar (a), (b) y (c) y
fallar (d); por eso el estado (d) no es una variante decorativa del mismo caso.
