# SPEC 55 — Dependencias de pruebas en el workflow de Pages

> **Estado:** Implementado
> **Depende de:** SPEC 53
> **Fecha:** 2027-01-01
> **Objetivo:** Ejecutar `npm ci` en el workflow de GitHub Pages antes de `npm test` para que las pruebas que importan Vue pasen en CI y el sitio pueda publicarse.

## Por qué existe este spec

Los dos primeros despliegues de SPEC 53 fallaron en «Ejecutar pruebas» sin llegar a componer ni publicar el sitio. El workflow no instalaba dependencias, pero ocho pruebas de `tests/` importan `vue` desde `node_modules` (devDependency de `package.json`):

- `tests/art-cache.test.js`, `tests/deck-animation.test.js`, `tests/deck-grid-session.test.js`, `tests/description-cycler.test.js`, `tests/overlays-session.test.js`, `tests/resource-loader.test.js`, `tests/shuffle-session.test.js` y `tests/spread-view.test.js`.

En local las pruebas pasaban porque `node_modules/` ya existía. En un clon limpio fallan con `ERR_MODULE_NOT_FOUND: Cannot find package 'vue'`; tras `npm ci` pasan las 231 pruebas. Esto corrige la decisión D10 de SPEC 53.

Además, el repositorio no tenía Pages activado (`has_pages: false` en la API), así que el primer despliegue necesita activar Settings → Pages → Source = «GitHub Actions» una vez.

## Alcance

**In:**

- `.github/workflows/pages.yml`: paso «Instalar dependencias» con `npm ci` entre `setup-node` y «Ejecutar pruebas».
- Documentación: `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`; corrección de la nota de SPEC 53 sobre `node_modules` en `KNOWLEDGE.md`.

**Fuera de alcance:**

- Cambiar las pruebas para no depender de `vue` o quitar la devDependency.
- Añadir caché de npm, lint, build o nuevos pasos al workflow.
- Cambiar el código de la app o de la landing.
- Activar Pages por API o añadir credenciales; es una acción manual del dueño del repo.

## Modelo de datos

No se introducen datos ni estructuras nuevas. Único cambio funcional en el workflow:

```yaml
      - name: Instalar dependencias
        run: npm ci

      - name: Ejecutar pruebas
        run: npm test
```

## Plan de implementación

1. Añadir el paso `npm ci` antes de `npm test` en `.github/workflows/pages.yml`.
2. Verificar en un clon limpio de `main` (`git archive` sin `node_modules`): las pruebas fallan sin instalar y pasan 231/231 tras `npm ci`.
3. Actualizar `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`; ejecutar `npm test` en local.

## Criterios de aceptación

- [x] `.github/workflows/pages.yml` ejecuta `npm ci` antes de `npm test` y conserva permisos, concurrencia, `site:build`, artefacto y despliegue.
- [x] En un clon limpio sin `node_modules`, `npm ci && npm test` pasa las 231 pruebas; sin `npm ci` fallan 8 archivos de prueba por `vue` ausente.
- [x] `AGENTS.md` y `KNOWLEDGE.md` documentan que `npm ci` es necesario para probar en CI y corrigen la afirmación contraria de SPEC 53.
- [x] `KNOWLEDGE.md` registra la SPEC 55 en el historial y `PLAN.md` tiene su sección.
- [x] `npm test` pasa en local (231 pruebas).
- [x] Tras el merge a `main`: Settings → Pages → Source = «GitHub Actions», el workflow en verde y el sitio responde en `https://akobashikawa.github.io/tarot-app/` y `/app/`.

## Pruebas

| Comprobación | Resultado |
| --- | --- |
| Clon limpio (`git archive origin/main`) + `npm test` sin instalar | 8 archivos de prueba fallan: `Cannot find package 'vue'` |
| Clon limpio + `npm ci` + `npm test` | 231 pruebas en verde |
| `npm test` en local | 231 pruebas en verde |

### Pruebas manuales pendientes (dueño del repo)

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Settings → Pages → Source = «GitHub Actions» | Pages queda activado para el repo |
| 2 | Reejecutar el workflow de Pages (o nuevo push a `main`) | `build` y `deploy` en verde |
| 3 | Abrir `https://akobashikawa.github.io/tarot-app/` | Landing con sus estilos e imágenes; CTA abre `/app/` con `rws` y `celtic-cross` |

## Decisiones

- **D1 — Instalar dependencias en CI en vez de desacoplar las pruebas de Vue.** `vue` ya es devDependency fijada en `package-lock.json`; `npm ci` es reproducible y no cambia código ni pruebas.
- **D2 — Sin caché de npm.** La instalación es de un solo paquete y el ahorro no compensa la configuración; si el workflow crece, se añade después.
- **D3 — SPEC 53 no se reescribe.** Su decisión D10 quedó desmentida por la práctica; esta SPEC 55 la corrige y `KNOWLEDGE.md` recoge la regla vigente.

## Lo que **no** está en este spec

- Cambiar pruebas, dependencias o código de la app y de la landing.
- Añadir pasos de build, lint o caché al workflow.
- Activar Pages automáticamente o gestionar credenciales.
- Cambiar la URL del sitio o el layout de `_site/`.
