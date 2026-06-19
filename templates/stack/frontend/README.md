# Frontend común — React + TS / shared frontend

ES: El frontend es **cloud-agnóstico** y COMÚN a las plantillas AWS y GCP. No se duplica por cloud:
consume la API del backend por su URL (variable de entorno), sin saber si detrás hay Lambda o
Cloud Functions. Esto reduce la divergencia entre plantillas a solo el backend+infra.
EN: The frontend is **cloud-agnostic** and SHARED across the AWS and GCP templates. Not duplicated
per cloud: it consumes the backend API by URL (env var), unaware whether Lambda or Cloud Functions
sit behind it. This keeps template divergence down to backend+infra only.

## Stack

- React + TypeScript (Next.js recomendado para SSR/SSG cuando aplique).
- La URL de la API se inyecta por variable de entorno (`API_BASE_URL`), nunca hardcodeada.

## Cómo se conecta / How it connects

```ts
// ES: la base de la API viene del entorno — el front no conoce el cloud / EN: API base from env — front is cloud-blind
const API = process.env.API_BASE_URL; // ej. https://.../health
```

> ES: Al arrancar un proyecto, copiá esta carpeta junto a la plantilla de cloud elegida.
> EN: When starting a project, copy this folder alongside the chosen cloud template.
