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
