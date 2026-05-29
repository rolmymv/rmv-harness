<!--
ES: Especificación del slice ANT-01 (captura de gasto hormiga). Artefacto de la fase Spec.
EN: Specification for slice ANT-01 (capture small expense). Spec-phase artifact.
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/spec
Líder: rmv-requirements · Gate de fase: seguridad como criterios de aceptación.
-->

# Spec — ANT-01: Captura de gasto hormiga

**Estado:** DRAFT → listo para Design · **Fecha:** 2026-05-29

## 1. Propósito
Permitir registrar un gasto hormiga en < 10 segundos mediante un flujo de ≤ 3 toques explícitos,
sin cuenta ni conexión, con persistencia exclusivamente local.

## 2. Alcance

**Dentro:** flujo de captura (monto, categoría, nota opcional); modelo `Expense` + invariantes;
categoría de sistema "General" (renombrable, no borrable); aparición inmediata en el listado;
persistencia local cifrada en reposo; funcionamiento offline.

**Fuera de ANT-01:** edición/borrado de gasto (ANT-09), persistencia real (ANT-02), dashboard
(ANT-05), gestión de categorías (ANT-03), selección de moneda (fuera de MVP), fecha editable
(fuera de MVP), multiusuario (fuera de MVP).

## 3. Modelo de datos — `Expense`

| Campo | Tipo | Regla |
|---|---|---|
| `id` | String | auto (UUID), inmutable |
| `monto` | Integer | entero positivo estricto (> 0), sin decimales |
| `categoriaId` | String | referencia válida; default = id de "General" |
| `fechaHora` | DateTime | asignada al guardar; no editable en ANT-01 |
| `nota` | String? | opcional; máx 140 chars; saneada, sin HTML |
| `moneda` | String | fija global (e.g. "COP"); no editable por gasto |

**Invariantes:** I-01 monto entero > 0 · I-02 sin separador decimal · I-03 categoría nunca huérfana
("General" siempre existe) · I-04 nota ≤ 140 chars · I-05 nota sin HTML/CSV inyectable · I-06
fechaHora asignada por el sistema · I-07 "General" no borrable.

## 4. Supuestos confirmados
Monto entero (sin decimales) · "General" renombrable pero no borrable · moneda fija global ·
fechaHora automática no editable · MVP sin cuenta/backend · offline · captura en ≤ 3 toques.

## 5. Requisitos funcionales y criterios de aceptación (Dado/Cuando/Entonces)

- **RF-01 / CA-01 — Captura en ≤ 3 toques.** Dado el home, cuando toca "+" (foco en monto, toque 1), selecciona categoría (toque 2) y "Guardar" (toque 3), entonces el gasto queda registrado en ≤ 3 toques (digitar el monto no cuenta).
- **RF-02 / CA-02 — Teclado numérico nativo.** Al abrir el formulario, el foco está en monto y el teclado es el numérico nativo del SO.
- **RF-03 / CA-03 — "General" preseleccionada.** Sin categorías creadas, "General" aparece seleccionada y permite guardar sin tocar ningún chip. (CA-03b: con varias categorías, preselecciona la última usada o "General" la primera vez.)
- **RF-04 / CA-04 — Nota opcional.** Con monto válido y categoría, "Guardar" sin nota registra el gasto con nota vacía.
- **RF-05 / CA-05 — Aparición inmediata.** Al guardar, el sheet se cierra y el gasto aparece como **primer ítem del listado ordenado por `fechaHora` descendente**, **sin acción de refresco del usuario** y visible en el mismo ciclo de render (≤ 300 ms tras cerrar el sheet).
- **RF-06 / CA-06 — Offline.** En modo avión, el flujo completo registra el gasto sin errores de conectividad.
- **RF-07 / CA-07 — Validación de monto.** Con monto vacío o "0", "Guardar" está deshabilitado. (CA-07b: con entero positivo, se habilita.)
- **RF-08 / CA-08 — Monto entero.** El campo no acepta separador decimal; conserva solo la parte entera.
- **CA-04b — Nota en el límite.** Una nota de **exactamente 140 caracteres se acepta** sin error; 141+ se trunca a 140 al persistir.
- **CA-08b — Ceros a la izquierda.** Un monto ingresado con ceros a la izquierda (e.g. "007") se **normaliza** al entero equivalente (7) antes de guardar.

## 6. Criterios de aceptación de seguridad (primera clase · bloqueantes para Apply)

- **CA-SEC-1 — Cifrado en reposo (R1 ABIERTO, ALTO).** Los datos se persisten cifrados con el mecanismo de plataforma (SQLCipher/EncryptedSharedPreferences/Keychain). Acceso directo al archivo sin clave no expone datos. **Bloquea Apply.**
- **CA-SEC-2 — Validación de monto.** Rechaza float/negativo/cero/no numérico antes de persistir; doble validación UI + negocio.
- **CA-SEC-3 — Saneamiento de nota.** Elimina/escapa etiquetas HTML; **neutraliza inyección CSV prefijando con apóstrofo (`'`) toda nota cuyo primer carácter sea `=`, `+`, `-`, `@`, TAB o CR** antes de exportar/persistir; trunca a 140 chars.
- **CA-SEC-4 — Exclusión de backups del SO.** Datos marcados para exclusión de backup nativo (allowBackup=false / NSURLIsExcludedFromBackupKey).
- **CA-SEC-5 — Cero secretos.** Sin secretos embebidos; secret-scan en CI que falla el build si detecta.
- **CA-SEC-6 — Alcance negativo.** Spoofing/Elevation/Repudiation fuera de ANT-01 como decisión documentada; el diseño no introduce vectores nuevos.

## 7. Riesgos de fase
- **R1** cifrado en reposo sin definir a nivel plataforma — **ALTO, bloquea Apply** (→ Design/CA-SEC-1).
- **R2** preselección "última categoría usada" requiere estado persistente — Bajo (decisión de Design).
- **R3** saneamiento CSV/HTML puede diferir entre plataformas — Bajo (Design fija la librería).

## 8. Siguiente fase
**Design**: arquitectura de capas, mecanismo de cifrado en reposo (resuelve R1/CA-SEC-1), librería
de saneamiento (R3), stack de persistencia local y stack móvil (gate de confirmación greenfield),
flujo UX detallado del sheet de captura.

## 9. Revisión QA (rmv-qa)

**Veredicto inicial: GATE QA OBSERVA → resuelto.** Observaciones incorporadas:
- CA-05: se eliminó la vaguedad ("de primero / sin recargar") con criterio objetivo (orden por `fechaHora` desc, sin refresco del usuario, ≤ 300 ms).
- CA-SEC-3: se concretó la "neutralización CSV" (prefijo `'` ante `= + - @ TAB CR`).
- Casos límite agregados: CA-04b (nota de 140 chars exactos) y CA-08b (ceros a la izquierda).

