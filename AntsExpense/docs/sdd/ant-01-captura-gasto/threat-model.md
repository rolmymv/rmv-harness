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
