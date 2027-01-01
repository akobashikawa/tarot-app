# SPEC 53 — Landing page de Virtual Tarot

> **Estado:** Aprobado
> **Depende de:** SPEC 41, SPEC 45, SPEC 48
> **Fecha:** 2027-01-01
> **Objetivo:** Publicar en GitHub Pages una landing estática en la raíz del sitio que presenta Virtual Tarot y enlaza a la app montada en `/app/`, con HTML y CSS puros, sin JavaScript ni build de la app.

## Por qué existe este spec

El repo solo contiene la app: `public/` se sirve con `npm run serve` en `:8000` y no hay nada que la presente ni un flujo de publicación. El repo es ahora público y puede usar GitHub Pages, pero:

1. **Pages desde rama solo publica `/` o `/docs`.** `public/` no se puede publicar tal cual como sitio. Mover la app a `/docs` rompería rutas, pruebas y documentación.
2. **La app ya está lista para vivir en un subdirectorio.** Todas sus rutas son relativas (`styles/…`, `js/…`, `decks/<id>/deck.json`, `decks/<id>/img/…`, `spreads/<id>.json`, `guia.html`). Montarla en `/app/` no exige tocar `public/`.
3. **La landing es otro artefacto, no otra pantalla de la app.** Es una página de lectura con scroll vertical, SEO y sin gestos de puntero. Cargar Vue o Interact ahí sería peso muerto; compartir los tokens de color y el arte real de las cartas sí tiene sentido.
4. **HTML y CSS puros bastan.** El alcance es presentación, enlaces y tres cartas reales. Con cero JavaScript no hay trackers, cookies ni estados de carga que mantener.

No cambia nada de la app: ni `public/`, ni sus contratos, ni la persistencia. La landing no escribe en `localStorage`; comparte origen con la app, pero no toca `tarot:settings:v1`.

## Alcance

**In:**

- Landing en `landing/`:
  - `index.html` — página única, `lang="es"`, HTML semántico, un solo `<h1>`;
  - `landing.css` — hoja propia; enlaza `tokens.css` y no redeclara `--z-*`, `--tone-*` ni `--surface-*`;
  - `favicon.svg` — icono simple de carta;
  - `robots.txt` y `sitemap.xml` — con la URL absoluta del sitio;
  - `assets/og.png` — imagen Open Graph 1200×630 generada offline y versionada.
- Contenido de la landing:
  - hero con marca «Virtual Tarot», una frase de propuesta y dos acciones: «Abrir la baraja» → `app/` y «Ver la guía» → `app/guia.html`;
  - muestra de tres cartas reales de `rws` («XVII: LA ESTRELLA», «XVIII: LA LUNA», «XIX: EL SOL») con sus miniaturas, más el dorso de la baraja; nombres tomados literalmente de `public/decks/rws/deck.json`;
  - rasgos: gestos de puntero, barajas y tiradas, teclado, sin cuentas ni instalación;
  - «Cómo se juega» en tres pasos genéricos (deslizar, colocar, voltear) con enlace a la app; sin duplicar la tabla de atajos ni `COMMAND_CATALOG`;
  - pie con enlace al repo `https://github.com/akobashikawa/tarot-app`, créditos del arte (Rider-Waite-Smith / Pamela Colman Smith y Tarot de Marsella, dominio público) y nota de que las preferencias se guardan solo en el navegador.
- SEO y metadatos en `landing/index.html`: `<title>`, `meta description`, `canonical`, `og:type`, `og:title`, `og:description`, `og:url`, `og:image` (absoluta, `assets/og.png`), `og:locale`, `twitter:card=summary_large_image`, `favicon.svg`.
- Script de composición `scripts/build-site.mjs` (Node puro, sin dependencias):
  - exporta `composeSite({ root, outDir })` y se ejecuta como CLI;
  - reconstruye `_site/` desde cero en cada ejecución;
  - copia `landing/` en la raíz de `_site/`;
  - copia `public/` completa en `_site/app/`;
  - copia `public/styles/tokens.css` a `_site/tokens.css`;
  - copia a `_site/assets/cards/` las imágenes del manifiesto `CARD_IMAGES` desde `public/decks/rws/img/`.
- Scripts de `package.json`: `site:build` (`node scripts/build-site.mjs`) y `site:serve` (build y `python3 -m http.server 8000 --directory _site`). `serve` y `test` no cambian.
- `.gitignore`: añade `_site/`.
- Workflow `.github/workflows/pages.yml`: en `push` a `main` y `workflow_dispatch`, ejecuta `npm test`, ejecuta `npm run site:build`, sube `_site/` como artefacto de Pages y despliega. Permisos `contents: read`, `pages: write`, `id-token: write`; concurrencia `pages` sin cancelar despliegues en curso; Node 24; sin `npm ci` (ni el build ni las pruebas usan `node_modules`).
- Configuración manual de una sola vez: en GitHub, Settings → Pages → Source = «GitHub Actions».
- Pruebas: `tests/build-site.test.js` y `tests/landing.test.js` (sin red, sin DOM, sin reloj real).
- Documentación vigente: `AGENTS.md` (preview del sitio y publicación), `KNOWLEDGE.md` (mapa de archivos y layout del sitio) y sección de SPEC 53 en `PLAN.md`.

**Fuera de alcance:**

- Modificar cualquier archivo de `public/` (app, `guia.html`, `tokens.css`, barajas, tiradas, scripts o estilos).
- JavaScript en la landing: sin `landing.js`, sin Vue, sin Interact, sin `js/app.js`.
- Analítica, píxeles, cookies, formularios, newsletter o cualquier backend/servicio externo.
- Internacionalización: solo español; sin selector de idioma.
- Dominio propio o `CNAME`: la URL es la del proyecto en GitHub Pages.
- Publicar la app en la raíz del sitio, mover `public/` a `/docs` o a la raíz del repo.
- Capturas generadas desde la app en ejecución, arte nuevo de cartas o generación de imágenes en runtime.
- Prometer funcionamiento offline (la app no tiene service worker).
- Cambiar el diseño, los gestos o el contenido de la app y de la guía.

## Modelo de datos

No se introducen datos persistidos ni estructuras en runtime. La landing no escribe `localStorage` ni hace `fetch`. Los contratos nuevos son de archivos:

```text
_site/
├── index.html
├── landing.css
├── tokens.css              ← copia byte a byte de public/styles/tokens.css
├── favicon.svg
├── robots.txt
├── sitemap.xml
├── assets/
│   ├── og.png              ← 1200×630, ≤ 300 KB
│   └── cards/
│       ├── back-03.webp            ← dorso, desde public/decks/rws/img/
│       ├── major_17.thumb.webp     ← La Estrella
│       ├── major_18.thumb.webp     ← La Luna
│       └── major_19.thumb.webp     ← El Sol
└── app/                    ← copia exacta de public/
```

Manifiesto de imágenes en `scripts/build-site.mjs` (única lista de qué se copia):

```js
// relative al directorio public/decks/rws/img/
export const CARD_IMAGES = [
  'back-03.webp',
  'major_17.thumb.webp',
  'major_18.thumb.webp',
  'major_19.thumb.webp',
];
```

Base URL del sitio, literal en `landing/index.html`, `landing/robots.txt` y `landing/sitemap.xml`, y fijada por prueba:

```text
https://akobashikawa.github.io/tarot-app/
```

La landing referencia las imágenes como `assets/cards/<archivo>` y los estilos como `tokens.css` y `landing.css`; nunca rutas hacia `../public/`. El CTA principal usa el enlace relativo `app/`, válido tanto en `_site` local como en Pages.

## Plan de implementación

1. Crear `scripts/build-site.mjs` con `composeSite({ root, outDir })` y `CARD_IMAGES`; añadir `site:build`, `site:serve` a `package.json` y `_site/` a `.gitignore`. Crear `tests/build-site.test.js`: composición completa en un directorio temporal (`_site` con landing en raíz, `app/` idéntico a `public/`, `tokens.css` idéntico al original, imágenes del manifiesto presentes), limpieza de archivos obsoletos al recomponer, y ausencia de rutas absolutas de raíz (`href="/`, `src="/`) en `public/index.html` y `public/guia.html`. Verificar con `npm test`.
2. Crear `landing/index.html` con la estructura semántica vacía (cabecera, `main` con secciones, pie) y `landing/landing.css` enlazando `tokens.css`: fondo `var(--surface-base)`, tipografía del sistema, escala de espaciado, ancho máximo de lectura y rejilla responsive. Crear `landing/favicon.svg`. Verificar con `npm run site:serve` en `http://localhost:8000/`.
3. Rellenar el contenido: hero y CTAs (`app/`, `app/guia.html`), muestra de cartas (dorso + tres miniaturas con `alt` y nombre visible tomado de `deck.json`), rasgos, «Cómo se juega» en tres pasos y pie (repo, créditos, nota de privacidad). Animación solo CSS para la muestra de cartas, envuelta en `prefers-reduced-motion: no-preference`; foco visible; responsive sin scroll horizontal desde 320 px.
4. Añadir metadatos y SEO en el `<head>` (título, descripción, canonical, Open Graph y Twitter con URL absoluta, `og:image` a `assets/og.png`), `landing/robots.txt` y `landing/sitemap.xml`. Generar offline `landing/assets/og.png` (1200×630, ≤ 300 KB; PIL disponible) y versionarlo. Comprobar el HTML renderizado en `site:serve` y con las herramientas del navegador (sin 404 de recursos).
5. Crear `tests/landing.test.js`: enlaces y recursos locales resuelven en `_site`; CTA a `app/` y guía a `app/guia.html`; enlace al repo; sin `<script>`, sin archivos `.js` en `landing/`, sin URLs externas salvo el repo y la base URL en metadatos/robots/sitemap; `lang="es"`, un solo `<h1>`, `alt` en las imágenes; `landing.css` enlaza `tokens.css` y no declara `--z-*`, `--tone-*` ni `--surface-*`; las tres cartas y sus miniaturas existen en `public/decks/rws/deck.json` e `img/`; `og.png` es PNG 1200×630 y ≤ 300 KB; `robots.txt` y `sitemap.xml` usan la base URL. Ejecutar `npm test`.
6. Crear `.github/workflows/pages.yml` (test, build, artefacto y despliegue). Tras el primer push a `main` y con Pages en «GitHub Actions», verificar `https://akobashikawa.github.io/tarot-app/` y que `/app/` arranca con `rws` y `celtic-cross`, que `app/guia.html` carga y que los enlaces de la landing funcionan.
7. Actualizar `AGENTS.md` (scripts `site:build`/`site:serve`, layout y publicación), `KNOWLEDGE.md` (mapa de archivos y layout del sitio) y `PLAN.md` (sección de SPEC 53). Ejecutar `npm test`.

## Criterios de aceptación

- [x] `npm run site:build` deja `_site/` con la landing en la raíz, `app/` idéntico a `public/`, `tokens.css` idéntico a `public/styles/tokens.css` y las cuatro imágenes de `CARD_IMAGES` en `assets/cards/`.
- [x] Reejecutar `npm run site:build` elimina archivos obsoletos de `_site/` y produce el mismo resultado.
- [x] `_site/index.html` carga sus estilos (`tokens.css`, `landing.css`) y todas sus imágenes y enlaces locales sin 404.
- [x] El CTA principal apunta a `app/` y el secundario a `app/guia.html`; el pie enlaza `https://github.com/akobashikawa/tarot-app`.
- [x] La landing no contiene `<script>` ni referencias a archivos `.js`; `landing/` no contiene archivos `.js`.
- [x] `landing/landing.css` enlaza `tokens.css` y no declara propiedades `--z-*`, `--tone-*` ni `--surface-*`.
- [x] La muestra usa `back-03.webp`, `major_17.thumb.webp`, `major_18.thumb.webp` y `major_19.thumb.webp`, copiadas desde `public/decks/rws/img/`; los nombres visibles coinciden con `public/decks/rws/deck.json`.
- [x] `landing/index.html` tiene `lang="es"`, un solo `<h1>`, `alt` en todas las imágenes, `title`, `meta description`, `canonical`, `og:title`, `og:description`, `og:url`, `og:image` absoluta, `og:locale`, `twitter:card` y `favicon.svg`.
- [x] `landing/assets/og.png` es un PNG de 1200×630 y pesa 300 KB o menos.
- [x] `landing/robots.txt` y `landing/sitemap.xml` usan la base URL `https://akobashikawa.github.io/tarot-app/`.
- [x] No hay URLs externas en la landing salvo el enlace al repo y la base URL en metadatos, `robots.txt` y `sitemap.xml`; no hay fuentes externas, CDN, cookies ni trackers.
- [x] La página se ve completa y usable con JavaScript desactivado y sin scroll horizontal a 320 px, 768 px y 1280 px.
- [x] La animación de la muestra se desactiva con `prefers-reduced-motion: reduce`; el foco de teclado es visible; la jerarquía de encabezados es correlativa y las secciones tienen `aria-labelledby` o títulos propios.
- [x] El copy no promete funcionamiento offline, cuentas, sincronización ni instalación.
- [x] `public/index.html` y `public/guia.html` no usan rutas absolutas de raíz.
- [x] `package.json` conserva `test`, `test:watch` y `serve`, y añade `site:build` y `site:serve`; `_site/` está en `.gitignore`.
- [x] `.github/workflows/pages.yml` ejecuta `npm test` y `npm run site:build`, sube `_site/` y despliega en `push` a `main` y `workflow_dispatch`, con permisos `contents: read`, `pages: write`, `id-token: write` y concurrencia `pages`.
- [ ] El sitio desplegado sirve la landing en `https://akobashikawa.github.io/tarot-app/` y la app en `https://akobashikawa.github.io/tarot-app/app/`, con `rws` y `celtic-cross` cargadas y `app/guia.html` operativa. *(Pendiente: requiere push a `main` y Pages en «GitHub Actions».)*
- [x] Ningún archivo de `public/` ni ninguna prueba existente cambia.
- [x] `npm test` pasa con las pruebas nuevas.
- [x] `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` reflejan la landing, el script de composición y el despliegue.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/build-site.test.js` | `composeSite` arma `_site/` en un directorio temporal: landing en raíz, `app/` copia exacta de `public/`, `tokens.css` idéntico, imágenes del manifiesto, limpieza de obsoletos, ausencia de rutas absolutas de raíz en `public/index.html` y `public/guia.html`. |
| `tests/landing.test.js` | Contratos de `landing/` y del HTML compuesto: enlaces y recursos locales, CTAs, repo, sin JS ni scripts, tokens sin duplicar, cartas contra `deck.json`, metadatos y URL absoluta, `og.png` 1200×630 ≤ 300 KB, `robots.txt`/`sitemap.xml`, `lang="es"`, un `<h1>`, `alt`. |

### Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | `npm run site:serve` y abrir `http://localhost:8000/` | Landing completa, sin errores ni 404 en la consola de red |
| 2 | Pulsar «Abrir la baraja» | Abre `/app/`; arranca `rws` con `celtic-cross`; los gestos responden igual que con `npm run serve` |
| 3 | Pulsar «Ver la guía» | Abre `app/guia.html` con los tokens compartidos |
| 4 | Desactivar JavaScript y recargar la landing | Se ve completa; los enlaces funcionan |
| 5 | Reducir la ventana a 320 px y ampliarla a 1280 px | Sin scroll horizontal; la muestra y las secciones se reordenan |
| 6 | Activar `prefers-reduced-motion` en el sistema | La animación de la muestra no se reproduce |
| 7 | Recorrer la página solo con Tab | Foco visible en los enlaces y en ambas acciones; orden lógico |
| 8 | Ver el código fuente o las herramientas de desarrollo | Un `<h1>`, metadatos completos, sin `<script>`, sin peticiones externas salvo abrir el repo |
| 9 | Hacer push a `main` | El workflow pasa pruebas, publica y el sitio queda disponible en Pages |
| 10 | Abrir la app en Pages y cambiar de baraja/tirada, usar la cuadrícula y copiar una lectura | Se comporta igual que en local; la landing no altera `tarot:settings:v1` |

## Decisiones

- **D1 — Landing en este repo, en `landing/`.** Comparte tokens, arte y flujo de PRs; un repo aparte duplicaría la identidad visual y separaría la documentación.
- **D2 — Publicar con GitHub Actions componiendo `_site/`.** Pages desde rama solo admite `/` o `/docs`; componer un artefacto deja `public/` intacta en `/app/` y evita mover la app.
- **D3 — Landing en la raíz y app en `/app/`.** La landing es la puerta de entrada; la app conserva todas sus rutas relativas y no se toca. Descartado dejar la app en la raíz con la landing en `/landing/`, que esconde la presentación.
- **D4 — HTML y CSS puros, cero JavaScript.** No hay interacción que lo requiera; la animación es CSS. Sin runtime de Vue, sin trackers ni cookies por construcción.
- **D5 — Contenido de cartas estático, sin `fetch` al JSON de la baraja.** Mejor SEO y sin estados de carga; el vínculo con `deck.json` se garantiza con prueba, no en ejecución.
- **D6 — Una sola definición de tokens.** La landing enlaza la copia de `public/styles/tokens.css` que genera el build y no redeclara `--z-*`, `--tone-*` ni `--surface-*`. Descartado duplicar valores en `landing.css` o mover `tokens.css` a una carpeta compartida (mover tocaría la app).
- **D7 — Imágenes copiadas por manifiesto, sin duplicar binarios en `landing/`.** Se reutilizan las miniaturas existentes (≤ 16 KB cada una) y el dorso actual (37 KB); sin arte de 640 px ni capturas. El presupuesto de la página es ≤ 120 KB de imágenes.
- **D8 — Sin eventos, colas ni analítica.** La landing no tiene trabajo asíncrono ni backend; añadir un bus o un script de métricas sería sobreingeniería y rompería el «cero JavaScript».
- **D9 — URL de proyecto literal y fijada por prueba.** `https://akobashikawa.github.io/tarot-app/` en HTML, `robots.txt` y `sitemap.xml`. Un dominio propio con `CNAME` queda para otra spec; entonces se actualizan las apariciones y la prueba.
- **D10 — El workflow no instala dependencias.** Ni el build ni `node --test` usan `node_modules` (Vue está vendorizado); `npm ci` añadiría red y tiempo sin beneficio. El workflow ejecuta `npm test` antes de publicar.
- **D11 — `og.png` se genera offline y se versiona.** Es un recurso estático más; nunca se genera en runtime. PIL está disponible en el entorno.
- **D12 — Sin `.nojekyll`.** El despliegue por artefacto de Pages no ejecuta Jekyll.
- **D13 — La guía se enlaza, no se duplica.** «Ver la guía» apunta a `app/guia.html`; la landing no repite atajos ni glosario.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Algún cambio futuro introduce rutas absolutas de raíz en `public/` y rompe `/app/` en Pages | Prueba en `tests/build-site.test.js` sobre `public/index.html` y `public/guia.html`; verificación de la app en Pages tras el primer despliegue |
| La landing se desactualiza respecto a la app | Copy breve y estable, sin tablas de atajos ni datos de contratos; enlaza a la app y a la guía |
| Pages no está configurado en «GitHub Actions» | Paso manual documentado en `KNOWLEDGE.md`; el workflow falla con error visible hasta configurarlo |
| Cambio de URL o dominio propio deja metadatos y `sitemap.xml` apuntando al sitio anterior | Base URL fijada por prueba en un solo lugar del test; actualizar HTML, `robots.txt`, `sitemap.xml` y la prueba |
| La landing y la app comparten origen y `localStorage` | La landing no escribe almacenamiento; ninguna prueba asume aislamiento de origen |
| Imágenes de la muestra o `og.png` engordan la página | Presupuesto ≤ 120 KB en imágenes de la página y ≤ 300 KB para `og.png`, verificados en pruebas |
| Contraste o foco insuficientes en tema oscuro | Uso de los tokens existentes, foco visible propio, revisión manual de las pruebas 5 y 7 |

## Lo que **no** está en este spec

- Tocar `public/`: app, guía, tokens, barajas, tiradas, contratos, estilos o pruebas existentes.
- JavaScript en la landing, Vue, Interact, analítica, cookies o servicios externos.
- Formularios, newsletter, contacto o backend.
- Inglés u otros idiomas, selector de idioma o i18n.
- Dominio propio, `CNAME` o certificados.
- Publicar la app en la raíz del sitio o mover `public/` a `/docs`.
- Capturas automatizadas, arte nuevo o generación de imágenes en runtime.
- Service worker, funcionamiento offline o instalación como aplicación.
- Cambiar el diseño o el comportamiento de la app.

Cada uno de esos puntos, si llega, va en su propia spec.
