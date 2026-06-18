# Charter — IA Develop Harness Mejoras v0.3.x

> Fecha: 2026-06-17
> Origen: Análisis comparativo RMV vs Gentle-AI

## Objetivo

Cerrar las 4 brechas identificadas donde Gentle-AI supera al harness: distribución, skill discovery, documentación pública y soporte multi-agente.

## Visión

El harness RMV pasa de "plataforma configurada manualmente" a un sistema instalable, descubrible y documentado — sin perder su ventaja en rigor, DevSecOps y routing multi-proveedor.

## Definition of Done (DoD)

- [ ] Script de onboarding en un comando (Windows + Unix)
- [ ] Skill discovery automático sin necesidad de `skill-registry refresh`
- [ ] README estructurado público que comunique la arquitectura del harness
- [ ] Skills adaptadas para funcionar en Cursor y Windsurf (fase futura)

## Constraints

- No romper compatibilidad con el harness existente (`rmv.config/`, `rmv.router/`, 18 roles)
- Mantener Claude Code como runtime primario; los demás son extensión
- Sin tokens cloud (Engram sigue local por defecto)
- Conventional commits, sin atribución AI en git
