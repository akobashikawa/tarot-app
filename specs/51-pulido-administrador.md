# SPEC 51 — Pulido de la pantalla de administración

> **Estado:** Implementado
> **Depende de:** SPEC 15, SPEC 41, SPEC 42, SPEC 46, SPEC 47, SPEC 48
> **Fecha:** 2026-12-28
> **Objetivo:** Quitar el botón de ayuda redundante de la cabecera del administrador, añadir un título de pantalla con foco y hacer que la acción de activar un mazo o una tirada se distinga claramente de las opciones de la lista.

## Por qué existe este spec

La pantalla de administración acumula tres problemas de jerarquía visual:

1. El botón «? Ayuda» de la fila de pestañas duplica el acceso a la ayuda: al entrar desde la ayuda, el botón fijo «← Ayuda» ya cumple esa función, y Ajustes conserva «Ver guía y atajos».
2. La pantalla no tiene título: solo hay `<h2>` de sección, así que no se anuncia ni se muestra de forma evidente que se está en el administrador (la ayuda sí tiene `<h1>` con foco).
3. «Usar este mazo» comparte borde, fondo translúcido, radio y acento dorado con las filas de mazos disponibles y con la fila seleccionada; parece una opción más y no la acción que aplica la selección.

El cambio es de plantilla, estilos y foco. No cambia el modelo de selección/activación, los comandos, los atajos ni la persistencia.

## Alcance

**In:**

- Botón de ayuda del administrador:
  - se elimina el botón «? Ayuda» de `.admin-tabs-row` en `public/index.html`;
  - se conserva el botón fijo «← Ayuda» cuando el administrador se abrió desde la ayuda;
  - se conserva la sección «Ayuda» de Ajustes con su botón «Ver guía y atajos»;
  - `?`, `F1` y `Esc` mantienen su comportamiento actual en el administrador.
- Título de pantalla:
  - la pantalla de administración muestra un `<h1>` «Administrador» al inicio de `.admin-content`, antes de la fila de pestañas;
  - el título usa una clase compartida `.app-screen-title` definida en `public/styles/screens.css`;
  - la ayuda pasa a usar la misma clase en lugar de `.help-title`;
  - `.help-title` desaparece de `help.css` y de la plantilla;
  - al entrar en el administrador el título recibe el foco, igual que el título de la ayuda, sin anillo de foco visible.
- Acción principal:
  - `.admin-action` pasa a ser el único control relleno de la pantalla: fondo dorado sólido, texto oscuro y negrita;
  - las filas `.admin-row` siguen siendo controles fantasma;
  - `.admin-row.selected` usa un anillo y un tinte neutros, sin relleno dorado;
  - el botón «Usar este mazo» y «Usar esta tirada» comparten el nuevo estilo primario;
  - «Restaurar valores por defecto» conserva su variante destructiva `.admin-action.danger`, sobrescribiendo también el color del texto;
  - «Ver guía y atajos» usa un estilo secundario (`.admin-secondary`) para no competir con la acción principal;
  - el estado deshabilitado de `.admin-action` sigue atenuado y sin relleno.
- Accesibilidad:
  - el `<h1>` del administrador lleva `id`/`aria-labelledby` coherentes con el patrón de la ayuda;
  - el foco programático del título sigue el patrón de `helpTitleRef` y el `watch(activeScreen)`.
- Pruebas de contrato de estilos para el título compartido; verificación manual del foco, la navegación y la jerarquía visual.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Volver a colocar «? Ayuda» en una esquina fija del administrador.
- Eliminar la sección «Ayuda» de Ajustes o el botón «Ver guía y atajos».
- Activar un mazo o una tirada con un solo toque en su fila.
- Mostrar el nombre del mazo seleccionado en la etiqueta del botón («Usar «RWS»»).
- Mover el botón de acción dentro de la fila seleccionada o convertirlo en una barra flotante.
- Cambiar la selección, la vista previa JSON, la confirmación con cartas colocadas, «Cargar por id» o la persistencia.
- Cambiar el contenido de la ayuda, sus tablas, su glosario o `public/guia.html`.
- Añadir, quitar o reasignar comandos, teclas o gestos.
- Rediseñar el resto de pantallas o las pestañas del administrador.

## Modelo de datos

Este spec no introduce estructuras de datos nuevas, estado persistente ni comandos nuevos. Reutiliza el estado existente de SPEC 15/41/47.

Contratos de plantilla y estilos que fija el spec:

```html
<!-- public/index.html: administrador -->
<div class="admin-screen app-screen" ...>
  <button class="back-button" @click="closeScreen">{{ backLabel }}</button>
  <div class="admin-content">
    <h1 id="admin-title" ref="adminTitleRef" class="app-screen-title" tabindex="-1">Administrador</h1>
    <div class="admin-tabs-row">
      <nav class="admin-tabs" ...>...</nav>
      <!-- sin botón «? Ayuda» -->
    </div>
    <!-- ... -->
  </div>
</div>
```

```html
<!-- public/index.html: ayuda -->
<h1 id="help-title" ref="helpTitleRef" class="app-screen-title" tabindex="-1">Ayuda</h1>
```

```css
/* public/styles/screens.css */
.app-screen-title {
  margin: 0 0 8px;
  color: rgba(255, 255, 255, 0.95);
  font-size: 1.6rem;
  font-weight: normal;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  outline: none;
}
```

- `adminTitleRef` es una `ref` de DOM efímera en `setup()`, análoga a `helpTitleRef`; no se persiste.
- El `watch(activeScreen)` existente añade `if (screen === 'admin') nextTick(() => adminTitleRef.value?.focus());`.
- `setup()` devuelve `adminTitleRef` porque la plantilla lo lee (SPEC 46).
- Las clases `.admin-action`, `.admin-row`, `.admin-row.selected`, `.admin-action.danger` y `.admin-secondary` viven solo en `public/styles/admin.css`.
- `.app-screen-title` se declara una sola vez en `public/styles/screens.css`; `help.css` y `admin.css` no la duplican.

## Plan de implementación

1. Retirar el botón «? Ayuda» de `.admin-tabs-row` en `public/index.html` y actualizar los comentarios de `admin.css` y `help.css` que mencionan su presencia en la cabecera del administrador. Comprobar que el administrador sigue siendo alcanzable desde la tirada, que «← Ayuda» vuelve a la ayuda y que «Ver guía y atajos», `?` y `F1` siguen abriendo la ayuda.
2. Mover el estilo del título a `public/styles/screens.css` como `.app-screen-title`, cambiar la clase del `<h1>` de la ayuda en `index.html` y eliminar `.help-title` de `help.css`. Comprobar que la ayuda se ve igual.
3. Añadir el `<h1>` «Administrador» en `.admin-content`, con `id="admin-title"`, `tabindex="-1"` y `ref="adminTitleRef"`; exponer `adminTitleRef` desde `setup()` y enfocarlo en la rama `admin` del `watch(activeScreen)`. Comprobar que al abrir el administrador el foco queda en el título y no se dibuja anillo.
4. Reestilizar la jerarquía de acciones en `admin.css`: `.admin-action` relleno dorado con texto oscuro y negrita; `.admin-row.selected` con anillo/tinte neutro; `.admin-action.danger` con su color de texto propio; nueva `.admin-secondary` para «Ver guía y atajos» y aplicación de la clase en la plantilla. Verificar el estado deshabilitado y el hover.
5. Actualizar `tests/styles.test.js` con el contrato del título compartido (definido en `screens.css` y no duplicado en otras hojas) y ejecutar `npm test`.
6. Actualizar `README.md` (secciones Ayuda/Administrador), `AGENTS.md` (resumen de SPEC 51), `KNOWLEDGE.md` y `PLAN.md` con el comportamiento nuevo.

## Criterios de aceptación

- [x] La cabecera del administrador ya no muestra el botón «? Ayuda».
- [x] Al abrir el administrador desde la ayuda, el botón de volver dice «← Ayuda» y regresa a la ayuda.
- [x] «Ver guía y atajos» sigue disponible en la pestaña Ajustes y abre la ayuda.
- [x] `?` y `F1` abren o cierran la ayuda desde el administrador, y `Esc` cierra capas como hasta ahora.
- [x] El administrador muestra el `<h1>` «Administrador» antes de las pestañas.
- [x] Al entrar en el administrador, `document.activeElement` es el `<h1>` del título y no se ve anillo de foco.
- [x] La ayuda conserva su `<h1>` «Ayuda» con el mismo estilo y el mismo foco al entrar.
- [x] `.app-screen-title` está definida solo en `screens.css`; `.help-title` ya no existe en la plantilla ni en las hojas.
- [x] «Usar este mazo» y «Usar esta tirada» son los únicos controles con relleno dorado sólido y texto oscuro en negrita.
- [x] Las filas de mazos y tiradas siguen siendo fantasma; la fila seleccionada se distingue con un anillo/tinte neutro y el distintivo `ACTIVO`/`ACTIVA` conserva su dorado.
- [x] El botón deshabilitado de aplicar mazo/tirada se ve atenuado y sin relleno.
- [x] «Restaurar valores por defecto» conserva la apariencia destructiva y su texto es legible.
- [x] «Ver guía y atajos» usa el estilo secundario y no parece la acción principal del administrador.
- [x] Tocar una fila de mazo o tirada solo actualiza la selección y la vista previa JSON; no activa, no reinicia y no persiste.
- [x] «Cargar por id» sigue registrando y seleccionando sin activar.
- [x] No se añaden claves en `localStorage`, comandos, teclas ni gestos.
- [x] `npm test` pasa con las pruebas actualizadas.
- [x] La matriz manual de la sección Pruebas se verifica en navegador.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` reflejan los cambios.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/styles.test.js` | `.app-screen-title` se declara en `screens.css` y no se duplica en otras hojas; se mantienen los contratos existentes de tokens, capas y orden de cascada. |

### Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Abrir la ayuda y pulsar «⚙ Admin» | Entra el administrador; el foco está en el `<h1>` «Administrador» sin anillo; no hay «? Ayuda» en la cabecera; volver dice «← Ayuda» y regresa a la ayuda |
| 2 | Abrir el administrador desde «⚙ Admin» de la tirada | Volver dice «← Tiradas»; no hay «? Ayuda»; `?`/`F1` abren la ayuda y `Esc` la cierra volviendo al administrador |
| 3 | Ir a Ajustes y pulsar «Ver guía y atajos» | Abre la ayuda; al cerrarla con «← Admin» o `Esc`, el foco vuelve al botón de Ajustes |
| 4 | Recorrer las tres pestañas del administrador | El título «Administrador» se mantiene visible y no hay botón «? Ayuda» |
| 5 | Seleccionar otro mazo en Mazos | Cambia el JSON y la fila seleccionada (anillo neutro); el mazo activo y la tirada no cambian; «Usar este mazo» queda habilitado y con relleno dorado |
| 6 | Pulsar «Usar este mazo» sin cartas colocadas y con cartas colocadas | Activa, reinicia y persiste; con cartas pide confirmación y cancelar no cambia nada |
| 7 | Seleccionar el mazo ya activo | El botón queda deshabilitado y atenuado; la fila conserva `ACTIVO` |
| 8 | Cargar un mazo por id | Se registra y selecciona sin activarse; el botón primario queda habilitado |
| 9 | Repetir 5–8 en la pestaña Tiradas | Mismo comportamiento y mismo estilo primario en «Usar esta tirada» |
| 10 | Revisar Ajustes en escritorio y móvil | «Ver guía y atajos» se ve secundario; «Restaurar valores por defecto» se ve destructivo y legible; ningún otro control simula un botón primario dorado |
| 11 | Recargar la página | No hay estado ni persistencia nuevos; arranca en el mazo |

## Decisiones

- **D1 — Se quita «? Ayuda» de la cabecera y se conserva «Ver guía y atajos».** El botón de volver «← Ayuda» ya resuelve el regreso cuando el administrador se abrió desde la ayuda, y Ajustes mantiene un acceso directo; `?`/`F1` siguen siendo globales. Se descarta eliminar la sección de Ajustes porque el usuario solo pidió retirar el botón de la cabecera.
- **D2 — Título `<h1>` compartido en `screens.css` con foco al entrar.** Sigue el patrón ya probado de la ayuda (SPEC 41) y mejora la jerarquía y el anuncio para lectores de pantalla sin duplicar estilos. Se descarta limitarlo a un `<h2>` visual o no mover el foco, porque no resolvería la orientación accesible.
- **D3 — Se mantiene la activación explícita en dos pasos.** Tocar una fila solo selecciona y muestra su JSON; activar exige pulsar la acción principal. Así se conserva la vista previa sin efectos secundarios, la confirmación solo cuando se va a aplicar, la semántica de «Cargar por id» y la simetría con Tiradas. Se descarta activar con un toque en la fila.
- **D4 — El dorado sólido se reserva para la acción principal.** `.admin-action` pasa a ser el único control relleno; las filas quedan fantasma y la selección usa un anillo neutro. El distintivo `ACTIVO`/`ACTIVA` mantiene el dorado porque indica estado, no acción. Se descarta distinguir solo con texto o tamaño, que ya era insuficiente.
- **D5 — Mismo tratamiento para mazos y tiradas.** Ambas acciones comparten `.admin-action`; la variante `.danger` sobrescribe color y fondo para seguir siendo destructiva, y «Ver guía y atajos» recibe `.admin-secondary` para no parecer la acción principal de Ajustes.
- **D6 — Sin cambios de datos, comandos ni persistencia.** El trabajo es de plantilla, CSS, foco y documentación; no toca `tarot:settings:v1`, el catálogo de comandos, los atajos ni el contenido de la ayuda.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Al quitar «? Ayuda», un usuario en el administrador abierto desde la tirada no ve el acceso a la ayuda | «Ver guía y atajos» permanece en Ajustes y `?`/`F1` funcionan desde cualquier pantalla; se documenta en README y se cubre en la matriz manual |
| La renombrada `.help-title` → `.app-screen-title` deja alguna referencia huérfana | Se actualizan plantilla, hojas y comentarios; `tests/styles.test.js` fija la definición única en `screens.css` |
| El relleno sólido de `.admin-action` alcanza a «Ver guía y atajos» o a la acción destructiva | «Ver guía y atajos» pasa a `.admin-secondary`; `.admin-action.danger` sobrescribe color y fondo; se revisa en escritorio y móvil |
| El foco del título interfiere con la limpieza de foco entre pantallas o con Enter/Espacio | Se usa el mismo `watch(activeScreen)` con `flush: 'post'` que ya enfoca la ayuda; el `<h1>` no es un botón y no captura la activación nativa |
| La selección neutra se confunde con una fila no seleccionada | La fila seleccionada conserva un anillo más claro y fondo distinto; el distintivo de activo sigue en dorado; se verifica visualmente en ambos temas de superficie |

## Lo que **no** está en este spec

- Reintroducir «? Ayuda» como acción fija del administrador.
- Eliminar «Ver guía y atajos» o la sección Ayuda de Ajustes.
- Activar un mazo o una tirada con un solo toque en su fila.
- Etiquetas dinámicas con el nombre del elemento seleccionado.
- Cambiar la selección, la vista previa JSON, las confirmaciones, «Cargar por id» o la persistencia.
- Modificar comandos, atajos, gestos, tablas de la ayuda, glosario o `guia.html`.
- Rediseñar otras pantallas o añadir funciones nuevas al administrador.

Cada uno de esos puntos, si llega, va en su propia spec.
