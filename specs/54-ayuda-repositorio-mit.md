# SPEC 54 — Repositorio y licencia MIT en la ayuda

> **Estado:** Implementado
> **Depende de:** SPEC 41, SPEC 42, SPEC 45, SPEC 53
> **Fecha:** 2027-01-01
> **Objetivo:** Añadir al final de la ayuda un enlace al repositorio en GitHub con la mención de la licencia MIT, publicar el archivo `LICENSE` y extender esa referencia a la landing, la guía y el README.

## Por qué existe este spec

La ayuda termina hoy en el enlace a la guía completa (`public/guia.html`), pero no dice dónde está el código ni bajo qué licencia se publica. Con el repo ya público y el sitio en GitHub Pages (SPEC 53), conviene que la propia ayuda cierre con esa referencia.

El cambio es de plantilla, estilos, una constante y documentación. No toca comandos, gestos, estado ni persistencia. La URL del repositorio se define una vez en `public/js/app.js` (`REPO_URL`, junto a `DOCS_URL`) y la plantilla solo lee `repoUrl`, siguiendo la fuente única que ya usa `docsUrl`.

## Alcance

**In:**

- `LICENSE` en la raíz con el texto MIT y titular `akobashikawa` (año 2027).
- `public/js/app.js`: constante `REPO_URL = 'https://github.com/akobashikawa/tarot-app'` y exposición `repoUrl: REPO_URL` en `setup()`.
- `public/index.html`: al final de `.help-column`, después de `.help-doc`, un párrafo `.help-repo` con:
  - enlace «Código en GitHub» (`:href="repoUrl"`, `target="_blank"`, `rel="noopener noreferrer"`) para no perder la lectura;
  - texto «Licencia MIT».
- `public/styles/help.css`: reglas `.help-repo` (separador superior y tamaño) y `.help-repo-license`; el enlace reutiliza `.help-doc-link`.
- `landing/index.html`: el pie añade «· Licencia MIT» junto al enlace existente al repositorio.
- `public/guia.html`: párrafo final con enlace a GitHub en pestaña nueva y «Licencia MIT».
- `README.md`: nota en «Ayuda» y sección «Licencia» (MIT para el código; arte RWS y Marsella de dominio público).
- Pruebas: `tests/help.test.js`.
- Documentación: `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Cambiar la licencia del arte de las barajas (dominio público) o de las dependencias vendorizadas (Vue MIT e Interact MIT conservan sus licencias).
- Añadir avisos de licencia dentro del código, cabeceras por archivo o un `NOTICE`.
- Enlazar el repositorio desde otras pantallas de la app (administrador, tirada, baraja) o desde el diagrama de la ayuda.
- Cambiar el texto, los estilos o el comportamiento de los comandos y pantallas existentes.
- Añadir JavaScript a la landing (sigue siendo HTML y CSS puros).

## Modelo de datos

No se introducen datos persistidos ni estructuras de estado. Contratos nuevos:

```js
// public/js/app.js
const REPO_URL = 'https://github.com/akobashikawa/tarot-app';
// setup() expone: repoUrl: REPO_URL,
```

```text
LICENSE   // MIT License · Copyright (c) 2027 akobashikawa
```

`landing/index.html`, `public/guia.html` y `README.md` repiten la URL del repositorio como enlaces estáticos; `tests/help.test.js` fija que todas apunten al mismo repositorio.

## Plan de implementación

1. Crear `LICENSE` con el texto MIT y titular `akobashikawa`; crear `specs/54-ayuda-repositorio-mit.md`.
2. Añadir `REPO_URL` en `public/js/app.js`, exponer `repoUrl` en `setup()` y cerrar la ayuda en `public/index.html` con el bloque `.help-repo`; estilizarlo en `public/styles/help.css` reutilizando `.help-doc-link`.
3. Actualizar el pie de `landing/index.html`, el pie de `public/guia.html` y `README.md` con la referencia al repositorio y a la licencia MIT.
4. Añadir `tests/help.test.js` y ejecutar `npm test`.
5. Actualizar `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`; verificar la ayuda en el navegador y cerrar la spec.

## Criterios de aceptación

- [x] `LICENSE` existe en la raíz, empieza por «MIT License» e incluye `Copyright (c) 2027 akobashikawa` y el texto MIT completo.
- [x] `public/js/app.js` define `REPO_URL` con `https://github.com/akobashikawa/tarot-app` y expone `repoUrl: REPO_URL`.
- [x] La ayuda muestra al final, debajo de «Leer la guía completa», el enlace «Código en GitHub» y el texto «Licencia MIT».
- [x] El enlace de la ayuda usa `repoUrl` (no la URL literal en la plantilla), `target="_blank"` y `rel="noopener noreferrer"`.
- [x] `public/styles/help.css` contiene `.help-repo` y `.help-repo-license`; el enlace reutiliza el estilo `.help-doc-link`.
- [x] La ayuda se sigue cerrando con `Esc`, `?`, `F1`, `E` y el botón de volver sin cambios; el enlace no interfiere con los atajos.
- [x] El pie de `landing/index.html` muestra «Código en GitHub · Licencia MIT» y la landing sigue sin JavaScript.
- [x] El pie de `public/guia.html` enlaza a GitHub en pestaña nueva y menciona «Licencia MIT».
- [x] `README.md` documenta la referencia en la ayuda y añade la sección «Licencia».
- [x] `tests/help.test.js` cubre la constante, la posición y atributos del bloque, los estilos, el `LICENSE`, la landing, la guía y el README.
- [x] `npm test` pasa con las pruebas nuevas; las pruebas existentes no cambian.
- [x] `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` reflejan la SPEC 54.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/help.test.js` | `REPO_URL`/`repoUrl` en `app.js`; bloque `.help-repo` al final de la ayuda con `:href`, `target` y `rel`; estilos en `help.css`; texto MIT y titular del `LICENSE`; referencia y licencia en landing, guía y README. |

### Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Abrir la ayuda desde la baraja y bajar al final | Debajo de «Leer la guía completa» aparecen «Código en GitHub» y «Licencia MIT» |
| 2 | Pulsar «Código en GitHub» | Abre el repositorio en una pestaña nueva sin perder la app |
| 3 | Pulsar «Leer la guía completa» | Sigue funcionando igual; la guía muestra al pie «Código en GitHub · Licencia MIT» |
| 4 | Cerrar la ayuda con `Esc` o el botón de volver tras tabular hasta el enlace | Se cierra y vuelve a la pantalla de origen |
| 5 | Ver el pie de la landing | «Código en GitHub · Licencia MIT» junto al enlace al repositorio |
| 6 | Ver la ayuda a 320 px de ancho | El bloque del repositorio no desborda ni tapa el resto |

## Decisiones

- **D1 — La URL del repositorio vive en `REPO_URL` en `app.js`.** La plantilla lee `repoUrl`, igual que `docsUrl`; cambiar el repo o mover la constante no obliga a tocar el HTML de la ayuda.
- **D2 — El enlace se abre en pestaña nueva con `rel="noopener noreferrer"`.** Mantiene la partida en curso, como ya hace el enlace a la guía.
- **D3 — El enlace reutiliza `.help-doc-link`.** Evita duplicar estilos de enlace dorado en `help.css`; solo se añaden el contenedor `.help-repo` y el texto secundario `.help-repo-license`.
- **D4 — Titular `akobashikawa` y año 2027.** El repo es de esa cuenta y el cambio se hace en 2027; si se quiere el nombre real, basta editar `LICENSE` y `tests/help.test.js`.
- **D5 — El MIT cubre el código; el arte sigue siendo dominio público.** Los créditos del pie de la landing se mantienen y el `README` separa ambas cosas.
- **D6 — La mención también va en landing, guía y README.** Son las tres puertas públicas del proyecto; dejar la licencia solo en la app dejaría sin referencia a quien llega por la landing o la guía.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La URL del repo cambia en `app.js` y no en landing/guía/README | `tests/help.test.js` fija el mismo repositorio en las cuatro referencias; actualizar la constante y las tres estáticas en el mismo cambio |
| El bloque del repo desborda en móvil | Solo usa texto corto y el estilo de enlace existente; verificación manual a 320 px |
| El enlace recibe foco por tabulación y `Enter` lo abre en vez de actuar sobre la pantalla | La ayuda no tiene comando de pantalla con `Enter`; el comportamiento es el estándar de un enlace |

## Lo que **no** está en este spec

- Cambiar la licencia del arte o de las dependencias vendorizadas.
- Añadir cabeceras de licencia por archivo o un archivo `NOTICE`.
- Enlazar el repositorio desde otras pantallas o desde el diagrama de la ayuda.
- Añadir JavaScript a la landing o cambiar su estructura y estilos.
- Modificar comandos, atajos o persistencia.

Cada uno de esos puntos, si llega, va en su propia spec.
