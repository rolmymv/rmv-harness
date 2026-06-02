<!--
ES: Threat-model de ant-01-budget-persistence. Estado: FINAL (sembrado en Explore; finalizado en Design por rmv-security con STRIDE).
EN: Threat-model for ant-01-budget-persistence. State: FINAL (seeded in Explore; finalized in Design by rmv-security with STRIDE).
Topic-key engram: rmv/antsexpenses/ant-01-budget-persistence/threat-model
-->

# Threat Model (FINAL) — ant-01-budget-persistence

**STATUS: FINAL** · Fase / Phase: **Design** · Gatekeeper: **rmv-security**

> ES: Slice **local-only** (sin red, sin cuenta, sin backend). El riesgo dominante NO es
> confidencialidad sino **integridad + validación de input**. Veredicto: **sin hallazgos
> críticos/altos abiertos** → **NO bloquea Apply**.
> EN: Local-only slice. Dominant risk = integrity + input validation, not confidentiality.
> Verdict: no open critical/high findings → does NOT block Apply.

---

## 1. Activos / Assets
| Activo / Asset | Sensibilidad / Sensitivity | Propiedad clave / Key property | Nota / Note |
|---|---|---|---|
| Monto del presupuesto / Budget amount | baja-media / low-med | Integridad / Integrity | Financiero personal de baja sensibilidad; no PII fuerte ni credenciales. |
| Moneda ISO 4217 / Currency | baja / low | Integridad / Integrity | Relevante para validación/whitelist. |
| Registro de persistencia local (SQLite) / Local store | media / medium | Integridad + Disponibilidad / Integrity + Availability | Su **integridad** es el activo real; la confidencialidad la cubre el sandbox del SO. |

---

## 2. STRIDE aplicado al slice / STRIDE applied to the slice

> ES: STRIDE evaluado en contexto **local-only, single-user, sin red, sin cuenta, sin backend**, con
> persistencia SQLite local tras un puerto y dinero como entero menor-unidad. Justificación por categoría.
> EN: STRIDE under a local-only, single-user, no-network, no-account, no-backend context.

| Categoría STRIDE | ¿Aplica? | Justificación / Justification | Hallazgos / Findings |
|---|:---:|---|---|
| **S — Spoofing** | **NO** | Sin AuthN/identidad: un único usuario, dispositivo propio, sin sesiones ni credenciales. La identidad la garantiza el desbloqueo del dispositivo (fuera de alcance del slice). No hay sujeto que suplantar dentro del proceso. | — |
| **T — Tampering** | **SÍ (dominante)** | El store SQLite local puede alterarse/corromperse (bug, fallo de escritura, edición externa con root/jailbreak, write parcial). Además el **input del usuario** es el vector de manipulación realista: montos negativos/cero/overflow/decimales/locale, moneda fuera de ISO 4217. | **R2, R3, R4** |
| **R — Repudiation** | **NO** | App mono-usuario sin obligación de auditoría ni no-repudio; no hay terceros ni transacciones disputables. No se requiere log de auditoría. (Sí se prohíbe loguear el monto — eso es Information Disclosure, R6, no repudio.) | — |
| **I — Information disclosure** | **PARCIAL** | Sin red ⇒ no hay exfiltración remota. El dato es financiero personal de **baja sensibilidad** y vive en el **sandbox privado del SO**. Vectores residuales de baja severidad: storage en claro accesible con root/jailbreak (R1), otras apps si se usara storage compartido (R5), backups del SO (R6), fuga por logs/telemetría (mitigado por BR-P5). | **R1, R5, R6** |
| **D — Denial of Service** | **PARCIAL (local)** | Sin superficie de red ⇒ no hay DoS remoto. Vector local realista = **store corrupto/ilegible que crashea el arranque** o niega el uso de la app. Se trata como integridad+disponibilidad: rehidratación defensiva con degradación segura. | **R4** |
| **E — Elevation of privilege** | **NO** | Sin servidor, sin roles, sin escalamiento de permisos dentro de la app. Cualquier escape del sandbox (root/jailbreak) es una amenaza a nivel SO/dispositivo, **fuera del límite de confianza** del slice. | — |

### No aplica (por diseño, sin red) / Not applicable (by design, no network)
TLS/cifrado en tránsito · CSRF/SSRF · AuthN/AuthZ remota y sesiones server-side · rate limiting/WAF/API security · secret management · SQL injection como vector **remoto**. **Nota SQLi local:** al usar `expo-sqlite`, toda consulta DEBE ser **parametrizada** (nunca interpolación de strings); aunque el input es del propio usuario, la parametrización es control de higiene obligatorio y queda cubierta por C1/C3 (ver §4).

---

## 3. Registro de hallazgos definitivo / Final findings register

> ES: Severidad post-control. Estado `mitigado` = control diseñado en la spec/design con AC testeable que
> lo cierra; `aceptado` = riesgo residual ratificado con justificación. **Fase límite** = fase en la que el
> criterio de cierre DEBE estar satisfecho.
> EN: Post-control severity. `mitigado`/`mitigated` = control with testable AC; `aceptado`/`accepted` = ratified residual.

| ID | Hallazgo / Finding | STRIDE | Severidad inicial | Severidad residual | Estado | Control | Criterio de cierre / Closure criterion | Fase límite |
|----|---|:---:|:---:|:---:|---|:---:|---|:---:|
| **R2** | Validación de monto (negativos, 0, overflow, decimales, locale, float binario) | T | medio (candidato bloqueante) | **bajo** | **mitigado** | C1 | AC-08..AC-12 verdes (>0, tope 999.999.999,99, 2 decimales, parseo locale-aware canónico, entero menor-unidad/Decimal nunca float). Un inválido NUNCA persiste (BR-A5). | **Verify** |
| **R4** | Corrupción / lectura inválida al rehidratar (crash o % inválido) | T, D | medio (candidato bloqueante) | **bajo** | **mitigado** | C3 | AC-14 + AC-15 verdes (lectura defensiva, degradación a "sin-presupuesto" sin crash, esquema versionado validado antes de aceptar el dato). | **Verify** |
| **R3** | Moneda no validada contra ISO 4217 | T | bajo | **bajo** | **mitigado** | C2 | AC-13 verde (selección cerrada; texto libre y código no-ISO rechazados). | **Verify** |
| **R1** | Presupuesto en claro en storage local | I | bajo | **bajo** | **aceptado** | C4 | Veredicto §5: storage privado del sandbox; cifrado en reposo diferido como defensa en profundidad opcional (no requisito MVP). | **Release (revisión)** |
| **R5** | Acceso de otras apps si se usa storage compartido/externo | I | bajo | **bajo** | **mitigado** | C4 | AC-16 verde: store en storage **privado** de la app (no world-readable, no externo). | **Verify** |
| **R6** | Filtración vía backups del SO y/o logs/telemetría | I | bajo-info | **bajo-info** | **aceptado** | C5 | Decisión explícita de minimización (solo monto+moneda+versión, BR-P2) y prohibición de loguear el monto (BR-P5/AC-16). Inclusión en backups del SO documentada como aceptada para MVP (Q7). | **Release (revisión)** |
| **R7** | Minimización de datos (no recolectar de más) | I | info | **info** | **mitigado** | C5 | BR-P2/AC-16: solo monto + moneda + metadatos de versión. | **Verify** |

### Decisión sobre R2 y R4 (candidatos bloqueantes) / R2 & R4 decision
ES: Ambos eran **medios candidatos a bloqueante** en Explore. La spec los convirtió en **reglas de negocio
con AC testeables** (R2 → BR-A1..A5 / AC-08..12; R4 → BR-P3/P4 / AC-14/15). Con C1 y C3 **diseñados y
verificables**, su severidad residual baja a **bajo** y pasan a **mitigado**. **NO escalan a alto.** El cierre
real se confirma en **Verify** cuando esos AC estén verdes; quedar abiertos sin esos tests pasando reactivaría
el bloqueo.
EN: Both were medium blocker-candidates. The spec turned them into testable rules (C1/C3 designed and
verifiable), so residual severity drops to low → mitigated, NOT escalated to high. Final closure verified at Verify.

---

## 4. Trazabilidad control → AC / Control-to-AC traceability
| Control | Aborda / Addresses | AC que lo cierran / Closing ACs |
|:---:|---|---|
| **C1** dinero entero menor-unidad/Decimal + locale-aware + tope + >0 | R2 | AC-08, AC-09, AC-10, AC-11, AC-12 |
| **C2** moneda enum ISO 4217 selección cerrada | R3 | AC-13 |
| **C3** lectura defensiva + default seguro + esquema versionado | R4 | AC-14, AC-15 |
| **C4** storage privado (+cifrado en reposo OPCIONAL) | R1, R5 | AC-16 |
| **C5** minimización + decisión de backups + no-log del monto | R6, R7 | AC-16 (+ BR-P2/BR-P5) |
| **Higiene SQLi local** consultas parametrizadas en expo-sqlite | T (hardening) | Cubierto por diseño del adaptador (rmv-architect/rmv-data); verificar en code-review |

---

## 5. Veredicto: "sin cifrado en reposo en MVP" (C4) / Encryption-at-rest verdict

**VEREDICTO: RATIFICADO (aceptable con justificación documentada).**
**VERDICT: RATIFIED (acceptable, documented justification).**

ES: Se **acepta** no cifrar en reposo en el MVP. Razones:
1. **Sensibilidad baja:** el dato es un único monto de presupuesto personal + un código de moneda. No es PII
   fuerte, ni credenciales, ni secretos, ni dato de salud/financiero regulado.
2. **Límite de confianza:** el dato vive en el **storage privado del sandbox del SO** (Android/iOS),
   inaccesible a otras apps por diseño (R5 mitigado por C4). El atacante con acceso al fichero ya tiene
   **root/jailbreak**, es decir control del dispositivo — escenario fuera del límite de confianza del slice.
3. **Dispositivo del propio usuario, single-user:** no hay multi-tenant ni datos de terceros que proteger.
4. **Costo/beneficio:** cifrar añade gestión de claves (Keystore/Keychain) y complejidad de migración para
   proteger un activo de baja sensibilidad ya protegido por el sandbox. El beneficio marginal no justifica el
   costo en el MVP.

**Condiciones de la ratificación / Conditions:**
- El cifrado en reposo (EncryptedSharedPreferences/Keychain/Keystore) queda como **defensa en profundidad
  OPCIONAL** y se **reevalúa en Release** y obligatoriamente **antes de cualquier slice que agregue datos de
  mayor sensibilidad** (p. ej. cuentas vinculadas, notas con PII, sync nube). R1 y R6 quedan **aceptados con
  revisión en Release**, no cerrados de forma permanente.
- Se mantiene la prohibición dura de loguear el monto (BR-P5) y la minimización (BR-P2).

EN: Not encrypting at rest is accepted for the MVP — low-sensitivity personal data, OS sandbox already isolates
it from other apps, attacker with file access already owns the device (out of trust boundary), single-user own
device, and key-management cost outweighs marginal benefit. Encryption stays as OPTIONAL defense-in-depth,
re-evaluated at Release and mandatory before any higher-sensitivity slice. R1/R6 accepted with Release review.

---

## 6. Gate de Design → Apply / Design → Apply gate

| Criterio del gate / Gate criterion | Resultado / Result |
|---|---|
| STRIDE aplicado con justificación por categoría | ✅ §2 |
| Cada hallazgo con severidad/estado/criterio de cierre/fase límite | ✅ §3 |
| R2/R4 (candidatos bloqueantes) resueltos | ✅ mitigados (C1/C3 + AC), no escalan a alto |
| Veredicto explícito sobre cifrado en reposo | ✅ §5 RATIFICADO con condiciones |
| **Hallazgos críticos o altos ABIERTOS** | **0** |
| ¿Bloquea Apply? / Blocks Apply? | **NO** |

> ES: **No queda ningún hallazgo crítico o alto abierto.** El gate de Apply se cumple. Los hallazgos `mitigado`
> deben confirmarse verdes en **Verify**; R1/R6 `aceptado` se reabren en Release solo si cambia la sensibilidad.
> EN: No open critical/high findings. Apply gate passes. Mitigated findings to be confirmed green at Verify.
