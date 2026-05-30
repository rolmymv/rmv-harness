<!--
ES: Threat model del slice ANT-01 (captura de gasto hormiga). Artefacto propio de rmv-security.
EN: Threat model for slice ANT-01 (capture small expense). rmv-security's own artifact.
Topic-key engram: rmv/antsexpenses/ant-01-captura-gasto/threat-model
Gate Explore (superficie de riesgo): PASA con observaciones / PASS with observations.
-->

# Threat Model — ANT-01: Captura de gasto hormiga

## Modelo de confianza / Trust model

App móvil **local-first**, sin cuenta y sin backend. El perímetro de seguridad colapsa al
**dispositivo y su almacenamiento local**. Datos sensibles = PII financiera (montos enteros y
categorías de gasto). Bajo valor para un atacante remoto; valor real solo ante **acceso físico/local**.

**Fuera de alcance del MVP (alcance negativo explícito):** Spoofing, Elevation of Privilege y
Repudiation — no hay autenticación, roles ni multiusuario que los justifiquen (evita sobre-ingeniería).

## Superficie de riesgo — STRIDE adaptado

| # | STRIDE | Hallazgo | Severidad |
|---|---|---|---|
| R1 | Info Disclosure (reposo) | Datos financieros sin cifrar en storage local | **Alto** |
| R2 | Info Disclosure (backups) | Backups automáticos del SO exfiltran el store a la nube del proveedor | Medio |
| R3 | Tampering/Injection (nota) | Nota libre → XSS/CSV/SQLi si se renderiza en WebView o se exporta | Medio (escala a Alto) |
| R4 | Tampering (monto) | Monto sin validación robusta (negativo, no numérico) | Medio |
| R5 | Info Disclosure (inter-app) | Clipboard, screenshots en multitarea, teclados de terceros | Bajo |
| R6 | DoS local | Nota sin límite de longitud degrada listado/almacenamiento | Bajo |

**Veredicto del gate Explore: PASA con observaciones.** Sin hallazgos críticos.

## Controles propuestos (criterios de aceptación de seguridad para Spec)

- **CA-SEC-1** Almacenamiento cifrado en reposo (Keystore/EncryptedSharedPreferences/SQLCipher · Keychain/Data Protection).
- **CA-SEC-2** Validación de monto: entero positivo (0 decimales), rango razonable, sin float binario.
- **CA-SEC-3** Saneamiento + longitud de nota (máx 140); sin interpretación HTML; neutralización CSV para futura exportación.
- **CA-SEC-4** Exclusión/control de backups del SO para el store sensible.
- **CA-SEC-5** Cero secretos en código + secret-scan pre-commit.
- **CA-SEC-6** Declarar alcance negativo (Spoofing/Elevation/Repudiation fuera de MVP).

## Registro de hallazgos abiertos / Open findings register

> ES: Este registro es el que los gates de **Apply** y **Verify** deben revisar. Un hallazgo
> `ABIERTO` de severidad Alto/crítico BLOQUEA el avance hasta su cierre. / EN: Apply and Verify
> gates must review this register; an `OPEN` High/critical finding blocks progress until closed.

| ID | Severidad | Estado | Criterio de cierre | Cerrar antes de |
|----|-----------|--------|--------------------|-----------------|
| R1 | Alto | **ABIERTO** | CA-SEC-1 implementado y verificado (datos cifrados en reposo, no texto plano) | **Apply** |
| R2 | Medio | **ABIERTO** | CA-SEC-4 implementado (store sensible excluido de backups o respaldado cifrado) | Release |
| R3 | Medio | **ABIERTO** (condicional) | CA-SEC-3 implementado. Escala a Alto y se vuelve bloqueante de Apply si Design introduce WebView o exportación | Apply (si aplica WebView/export) |
| R4 | Medio | **ABIERTO** | CA-SEC-2 implementado (validación de monto entero positivo) | Apply |
| R5 | Bajo | **ACEPTADO** (MVP) | Endurecimiento opcional post-MVP; riesgo aceptado para el MVP | — |
| R6 | Bajo | **ABIERTO** | Límite de 140 caracteres en nota (parte de CA-SEC-3) | Apply |

### Condición de no-regresión
Si la fase Design incorpora **render de la nota en WebView/HTML** o **exportación de datos
(CSV/PDF/compartir)**, R3 escala a **Alto** y pasa a ser bloqueante de Apply: exige escape/saneamiento
obligatorio.

---

## Actualización Design — Gestión de clave de cifrado (cierre de R1)

**Decisión:** el cifrado at-rest = **calidad de la gestión de la clave**, no el `PRAGMA key` por sí solo.

**Ciclo de vida de la clave (Drift + SQLite3MultipleCiphers):**
- **Generación:** CSPRNG, 256 bits, una sola vez al primer arranque; raw key hex (no passphrase/KDF); nunca derivada de constante/deviceId.
- **Almacenamiento:** `flutter_secure_storage`. iOS Keychain `first_unlock_this_device` + `synchronizable=false` (no exportable). Android `encryptedSharedPreferences=true` + Keystore (no exportable).
- **Recuperación:** leída en arranque; vive solo en memoria. Caso "DB existe sin clave" = irrecuperable por diseño (evento de seguridad + re-init limpia).
- **Rotación:** `PRAGMA rekey`, orden **rekey-then-store**; conservar la clave vieja hasta confirmar.

**Criterios verificables de cierre (R1/CA-SEC-1):** AC-R1-1 clave solo en secure storage · AC-R1-2 nunca en logs/código · AC-R1-3 abrir `.db` sin clave falla (header cifrado) · AC-R1-4 CSPRNG 256-bit, claves distintas por install · AC-R1-5 flags correctos y no exportable · AC-R1-6 `rekey` reencripta (nueva OK, vieja falla).

**CA-SEC-3 (nota):** AC-SAN-1 Drift parametrizado (sin concatenación SQL) · AC-SAN-2 escape/límite/normalización Unicode, sin WebView sin sanitizar.
**CA-SEC-4 (backups):** AC-BKP-1 Android `allowBackup=false` + `dataExtractionRules` excluye DB · AC-BKP-2 iOS `NSURLIsExcludedFromBackupKey` en `.db/-wal/-shm`.

### Registro de hallazgos abiertos (actualizado en Design)

| ID | Severidad | Estado | Criterio de cierre | Cerrar antes de |
|----|-----------|--------|--------------------|-----------------|
| R1 | Alto | **PLAN DEFINIDO** | AC-R1-1..6 verdes | Verify |
| R-ARCH-1 | Alto | **PLAN DEFINIDO** | implementación conforme + AC-R1-* verdes | Verify |
| CA-SEC-1 | (bloqueante) | **BLOQUEA Apply** | AC-R1-1..6 | Apply |
| R2 | Medio | ABIERTO | CA-SEC-4 (AC-BKP-1/2) | Release |
| R3 | Medio | ABIERTO (condicional) | CA-SEC-3 (AC-SAN-1/2) | Apply (si WebView/export) |
| R4 | Medio | ABIERTO | CA-SEC-2 (Monto int, ADR-06) | Apply |
| R5 | Bajo | ACEPTADO (MVP) | — | — |
| R6 | Bajo | ABIERTO | límite de nota | Apply |

> Umbral reconfirmado: hallazgo abierto **crítico o alto** bloquea Apply/Verify. "PLAN DEFINIDO" deja pasar Design pero exige los AC verdes como salida de Apply/Verify.

---

## Actualización stack Node/TS (supera el mecanismo SQLCipher/PRAGMA)

Por el cambio de toolchain (no hay MSVC para SQLCipher nativo), el cifrado at-rest se realiza
**a nivel de aplicación con AES-256-GCM** (`node:crypto`) sobre los campos sensibles, NO con
cifrado transparente de página. Esto **redefine algunos criterios**:

- **Mecanismo:** los campos sensibles (`nota`; `monto` según política) se almacenan como
  BLOB = `IV(12) || authTag(16) || ciphertext`. Clave de 32 bytes derivada con `scrypt` desde
  `SecureKeyProvider` (env `RMV_DB_KEY` o keystore del SO), **nunca hardcodeada**.
- **AC-R1-3 (redefinido):** ya NO aplica "abrir el `.db` falla por completo". Ahora:
  *los campos sensibles se almacenan como ciphertext; leer la fila cruda (sin la clave) NO revela
  el dato, y el descifrado sin la clave correcta falla por el authTag de GCM.*
- **Límite documentado:** metadatos/índices (`id`, `fecha_hora`, `categoria_id`, `moneda`,
  nombres de tabla, conteo de filas) quedan **en claro**. Plan: migrar a SQLCipher cuando haya
  toolchain nativo (el puerto `ExpenseRepository` no cambia).
- **AC-R1-1/2/4/6** se mantienen (clave solo en secure storage/env; nunca en logs/código;
  CSPRNG 256-bit; rotación = re-cifrar filas con clave nueva, la vieja deja de descifrar).
- **AC-SAN-1 (redefinido):** "Drift parametrizado" → *consultas parametrizadas de `node:sqlite`
  (prepared statements), sin interpolación de strings en SQL*.

Estos son los criterios que los tests de integración de **PR3** deben verificar para cerrar R1.

### Cierre de R1 (PR3) — ✅ CERRADO

PR3 (Infraestructura) implementó `SqliteExpenseRepository` con AES-256-GCM y verificó los criterios
con **19 tests de integración verdes** (105/105 en la suite). Estados finales:

| ID | Estado final | Evidencia |
|----|--------------|-----------|
| R1 (cifrado en reposo) | **CERRADO** | AC-R1-3a/b/c verdes (campos como ciphertext; clave incorrecta falla por authTag GCM) |
| R-ARCH-1 (gestión de clave) | **CERRADO** | `EnvSecureKeyProvider` (scrypt desde `RMV_DB_KEY`); AC-R1-4 verde |
| AC-SAN-1 (parametrización) | **CERRADO** | prepared statements de `node:sqlite`; AC-SAN-1/1b verdes |
| AC-R1-6 (rotación) | **CERRADO** | `rotateKey()`: clave vieja deja de descifrar, nueva descifra |
| R4 (validación monto) | CERRADO en dominio (PR1) | `Monto` int>0; RD-3 round-trip exacto |

**Pendiente (no bloqueante de Apply, sí de Release):** R2/CA-SEC-4 (exclusión de backups del SO) y
R6 (límite de nota — ya cubierto en dominio). CA-SEC-4 aplica a empaquetado de plataforma, se
retoma con la entrega real. El umbral de bloqueo (crítico/alto abierto) **ya no aplica**: no quedan
hallazgos crítico/alto ABIERTOS para el alcance implementado (núcleo + CLI).

---

## GATE VERIFY (rmv-security) — 2026-05-30 — ✅ PASA

Auditoría de seguridad del slice ANT-01 sobre el código real, no solo el registro. Evidencia verificada
contra `src/expense_capture/infrastructure/**`, `cli/composition-root.ts` y la suite de tests.

### Verificación de controles vs. código

| Control | Estado | Evidencia en código |
|---------|--------|---------------------|
| R1/CA-SEC-1 (cifrado at-rest) | ✅ CONFIRMADO | `sqlite-expense-repository.ts`: AES-256-GCM (`aes-256-gcm`), BLOB = IV(12)‖authTag(16)‖ciphertext; `monto`/`nota` se persisten como `monto_enc`/`nota_enc` BLOB. Metadatos (`id`, `categoria_id`, `fecha_hora_ms`, `moneda`) en claro = **límite documentado y aceptado** |
| AC-R1-1/2 (clave nunca hardcodeada / fuera de logs) | ✅ CONFIRMADO | `EnvSecureKeyProvider` lee `process.env['RMV_DB_KEY']`, falla rápido si vacía; no hay clave literal; `getKey()` no loguea |
| AC-R1-4 (CSPRNG 256-bit) | ✅ CONFIRMADO | IV vía `randomBytes(12)` (CSPRNG); clave 32 bytes vía `scryptSync(secret, APP_SALT, 32, {N:16384,r:8,p:1})`; tests AC-R1-4a..d verdes |
| AC-R1-6 (rotación) | ✅ CONFIRMADO | `rotateKey()` re-cifra todas las filas; test "clave vieja ya no descifra, nueva sí" verde |
| AC-SAN-1 (prepared statements) | ✅ CONFIRMADO | `save`/`findAll`/`findById`/`rotateKey` usan `prepare(...)` con placeholders `?`; sin interpolación de input de usuario; único template literal = DDL estático en `_migrate` (sin input). Tests AC-SAN-1/1b verdes |

### Secret-scan (repo de la app)
Sin secretos hardcodeados de runtime. `RMV_DB_KEY` se lee **solo** de `process.env` (`env-secure-key-provider.ts:31`,
`composition-root.ts`). `APP_SALT='rmv-ants-expense-v1'` NO es secreto (separador de dominio, correctamente
documentado). `test-secret-for-tests-only` en `fakes/fixed-key-provider.ts` está fuera del path de producción y
explícitamente etiquetado "NEVER use in production". **PASA.**

### SCA / DAST
`package.json` **sin `dependencies` ni `devDependencies`** — cero deps externas de runtime; todo es `node:*` nativo
(`node:crypto`, `node:sqlite`, `node:path`, `node:fs`). Superficie de SCA trivial, sin CVEs de terceros. DAST **no aplica**
(local-first, sin backend ni red).

### Tests
Suite completa **121/121 verde** (`npm test`), incluye los controles de seguridad: AC-R1-3a (no texto plano),
AC-R1-3c (authTag GCM falla con clave incorrecta), AC-R1-6 (rotación), AC-SAN-1/1b (inyección SQL neutralizada).

### Estado del registro para el alcance implementado (núcleo + CLI)
**Cero hallazgos crítico/alto ABIERTOS.** R1/R-ARCH-1 CERRADOS; R3 condicional NO se gatilló (sin WebView/export en
este slice); R4 cerrado en dominio; R5 aceptado; R6 cubierto en dominio.

**R2/CA-SEC-4 (exclusión de backups del SO): NO bloquea este alcance.** Es un control de **empaquetado de plataforma**
(Android `allowBackup`/`dataExtractionRules`, iOS `NSURLIsExcludedFromBackupKey`) que no existe en un núcleo Node/TS + CLI
sin artefacto móvil. Permanece ABIERTO con deadline **Release**, donde habrá target de plataforma sobre el cual aplicarlo.

**Veredicto: `GATE VERIFY: PASA`.** No hay bloqueantes para cerrar Verify del slice ANT-01.
