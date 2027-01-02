# SPEC 56 — Tutorial en vídeo con Motion Canvas y reproductor de YouTube

> **Estado:** Aprobado
> **Depende de:** SPEC 27, SPEC 39, SPEC 53
> **Fecha:** 2027-01-01
> **Objetivo:** Crear con Motion Canvas un tutorial silencioso de Virtual Tarot, listo para YouTube, y añadir a la landing un reproductor embebido que solo se cargue cuando la persona lo despliegue.

## Por qué existe este spec

La landing explica las funciones con texto e imágenes, pero no muestra el recorrido de una lectura en movimiento. Un tutorial corto puede enseñar el uso real de la app y cómo copiar una lectura sin enviar información a un servicio de IA desde la aplicación.

El sitio publicado es estático y la landing no usa JavaScript. Por eso el proyecto de Motion Canvas y sus dependencias quedan aislados del `package.json` raíz, y el reproductor se revela con HTML nativo. El vídeo se alojará en YouTube; el MP4 no se añade a Git ni a GitHub Pages.

## Alcance

**Dentro:**

- Crear un proyecto aislado de Motion Canvas en `tutorial/`, con dependencias fijadas en su propio `package.json` y `package-lock.json`.
- Capturar el comportamiento de la app real en un navegador local y usar esas capturas como base visual, añadiendo títulos, rótulos y transiciones con Motion Canvas.
- Crear un tutorial en español de 60–90 segundos, horizontal 16:9 a 1920×1080, sin narración.
- Mostrar, en este orden, la selección de Rider-Waite-Smith y Marsella; el mapa de gestos y el barajado; la elección de la Cruz Celta; la colocación y el volteo de cartas; y la copia de la lectura.
- Representar el paso posterior a «Copiar lectura» con una interfaz de IA genérica simulada. No conectar con una IA real ni transmitir datos.
- Generar un MP4 H.264 listo para subir, subtítulos españoles WebVTT y una miniatura/poster reutilizable en YouTube y la landing.
- Añadir a la landing una sección «Tutorial» con un poster y un `<details>` nativo que revele el iframe de YouTube al desplegarlo. El iframe usará `youtube-nocookie.com`, carga diferida y no tendrá reproducción automática.
- Esperar a que el usuario suba el vídeo y proporcione su ID de YouTube antes de integrar el embed definitivo.
- Mantener la landing sin JavaScript y conservar la copia de privacidad existente, que se refiere a la aplicación de tarot.
- Actualizar `AGENTS.md` para documentar el proyecto aislado y sus comandos de render.
- Añadir o actualizar pruebas de landing y de composición para cubrir recursos, poster, enlace al iframe y ausencia de recursos externos de YouTube antes de desplegar el reproductor.

**Fuera de alcance:**

- Subir el vídeo a YouTube, acceder a una cuenta, escoger su visibilidad o cambiar los metadatos del canal. El usuario realiza la subida y entrega el ID.
- Añadir un MP4 a Git, al sitio compuesto o a GitHub Pages.
- Integrar una API, servicio o marca de IA reales.
- Añadir voz, música con licencia o doblajes en otros idiomas.
- Cambiar la app, sus comandos, persistencia o flujo de lectura.
- Añadir JavaScript a la landing, usar autoplay o cargar el reproductor de YouTube al abrir la página.
- Crear versiones verticales, varios tutoriales o una herramienta de edición de vídeo.

## Modelo de datos

No se introducen estructuras de datos ni estado persistido en la aplicación. Se añaden artefactos de autoría y publicación:

```text
tutorial/
  package.json
  package-lock.json
  README.md
  .gitignore
  src/
    project.ts
    scenes/
      tutorial.tsx
    capture/
      record-app.mjs
  captions/
    es.vtt
  output/                         # ignorado por Git
    virtual-tarot-tutorial.mp4
    tutorial-poster.jpg

landing/
  assets/
    tutorial-poster.jpg           # poster versionado y copiado al sitio
  index.html                      # sección y embed con el ID facilitado
  landing.css                     # layout adaptable 16:9
```

`tutorial/output/` contendrá los renders locales para revisión y subida; no se publica ni se versiona. `tutorial/captions/es.vtt` y el poster versionado forman parte de las fuentes mantenidas.

El iframe final tendrá la forma `https://www.youtube-nocookie.com/embed/<video-id>`. `<video-id>` se reemplaza por el ID real facilitado por el usuario; no se deja un valor ficticio en el sitio publicado.

## Plan de implementación

1. Crear el esqueleto de `tutorial/` con dependencias aisladas, lockfile, documentación de uso y exclusión de los renders generados. Verificar que `npm test` y el sitio estático existente siguen funcionando sin instalar Motion Canvas en la raíz.
2. Añadir `record-app.mjs` para servir/capturar secuencias de la app local sin llamadas de red a servicios de IA. Producir capturas comprobables de la selección de baraja, gestos, barajado, Cruz Celta, cartas y copia.
3. Crear la escena Motion Canvas con las capturas reales, rótulos en español y la simulación genérica de IA. Renderizar una primera versión MP4 ejecutable desde `tutorial/`.
4. Añadir `tutorial/captions/es.vtt` y el poster 16:9. Renderizar la versión final y revisar manualmente el orden del recorrido, legibilidad de rótulos, sincronía de subtítulos, duración, resolución y ausencia de narración. Entregar el MP4, el VTT y la miniatura al usuario para su subida a YouTube.
5. Tras recibir el ID del vídeo subido, añadir a `landing/index.html` la sección semántica con `<details>`, poster y `<iframe>` de `youtube-nocookie.com`; enlazarla desde la navegación. Añadir a `landing/landing.css` el layout adaptable y los estados de foco de teclado.
6. Extender `tests/landing.test.js` y `tests/build-site.test.js` para fijar el poster, la sección, el embed y la copia exacta del recurso compuesto. Ejecutar `npm test`, `npm run site:build` y verificar el embed en un navegador antes de cerrar la spec.

## Criterios de aceptación

- [ ] `tutorial/` tiene su propio `package.json` y `package-lock.json`; `package.json` y `package-lock.json` de la raíz no incorporan dependencias de Motion Canvas ni de Playwright.
- [ ] El proyecto documenta comandos para instalar dependencias y renderizar el tutorial desde `tutorial/`.
- [ ] La captura usa la app real servida localmente; el recorrido y sus estados no dependen de llamadas a servicios externos.
- [ ] El MP4 final es H.264, 1920×1080, 16:9 y dura entre 60 y 90 segundos.
- [ ] El vídeo no contiene narración y muestra la selección RWS/Marsella, gestos, barajado, Cruz Celta, colocación/volteo y copia de lectura.
- [ ] La escena de IA es claramente genérica y simulada; no usa APIs ni envía una lectura real.
- [ ] `tutorial/captions/es.vtt` es un WebVTT válido, en español y sincronizado con los rótulos del tutorial.
- [ ] `tutorial/output/` está excluido de Git; el MP4 final no aparece en `_site/` ni en el repositorio.
- [ ] `landing/assets/tutorial-poster.jpg` es una imagen 16:9 válida, existe en `_site/assets/` y puede usarse como miniatura de YouTube.
- [ ] La landing conserva cero JavaScript, cero estilos inline y no contacta a `youtube-nocookie.com` al abrirse antes de desplegar el bloque del reproductor.
- [ ] Al desplegar el bloque, la landing muestra un iframe con el ID real facilitado, `title` descriptivo, `loading="lazy"`, `referrerpolicy="strict-origin-when-cross-origin"` y sin autoplay.
- [ ] El poster y el reproductor conservan proporción 16:9 sin desbordamiento horizontal en anchos de 320, 390, 600, 900 y 1280 px.
- [ ] La sección puede abrirse con teclado; el resumen de `<details>` tiene nombre accesible y foco visible.
- [ ] Los tests permiten como único recurso externo nuevo el host `www.youtube-nocookie.com` en el iframe; los recursos estáticos locales se resuelven desde el sitio compuesto.
- [ ] `npm test` pasa y `npm run site:build` compone la landing y la app intacta.
- [ ] Tras configurar el ID real, el vídeo puede reproducirse desde la landing y los subtítulos españoles pueden seleccionarse en el reproductor de YouTube.

## Pruebas

| Comprobación | Resultado esperado |
| --- | --- |
| `npm --prefix tutorial ci` | Instala dependencias del proyecto aislado usando su lockfile. |
| Comando de render documentado en `tutorial/README.md` | Produce `tutorial/output/virtual-tarot-tutorial.mp4` y `tutorial/output/tutorial-poster.webp`. |
| Validación de `tutorial/captions/es.vtt` | Archivo WebVTT válido, en español y con tiempos dentro de la duración final. |
| `npm test` | Pasa todas las pruebas existentes y las nuevas de landing/sitio compuesto. |
| `npm run site:build` | El poster y la sección de landing aparecen en `_site/`; el MP4 no aparece allí. |
| Navegador antes de desplegar `<details>` | No se solicita ningún recurso de YouTube. |
| Navegador al desplegar `<details>` | Aparece el iframe del ID real y puede reproducir el vídeo sin autoplay. |
| Navegador a 320, 390, 600, 900 y 1280 px | La sección no desborda, mantiene el 16:9 y el resumen es operable con teclado. |
| Revisión manual del MP4 final | Recorrido completo, interfaz real, texto legible, subtítulos sincronizados y sin narración. |

### Paso manual del usuario

1. Subir `tutorial/output/virtual-tarot-tutorial.mp4` a su cuenta de YouTube y cargar `tutorial/captions/es.vtt` como subtítulos.
2. Entregar el ID del vídeo antes de integrar el iframe definitivo. El vídeo debe permitir reproducción embebida y estar disponible para la audiencia del sitio.
3. Probar el reproductor de la landing después de que el sitio se despliegue.

## Decisiones

- **D1 — Motion Canvas queda en `tutorial/`.** Mantiene el sitio y la app estáticos, evita dependencias en la raíz y proporciona un proyecto reproducible con lockfile propio.
- **D2 — Capturas de la app real con composición Motion Canvas.** Conserva la fidelidad del producto y permite animar explicaciones sin recrear la interfaz de la app.
- **D3 — Vídeo alojado en YouTube, no en GitHub Pages.** Evita añadir un archivo de vídeo grande al repositorio y al sitio compuesto.
- **D4 — El usuario sube el vídeo y entrega el ID.** No se guardan credenciales ni se automatizan acciones en una cuenta de YouTube; el embed final usa un ID real, nunca uno de ejemplo.
- **D5 — `youtube-nocookie.com` dentro de `<details>`.** La landing no establece el iframe hasta que la persona elige desplegar el reproductor; no hay autoplay. Se conserva la landing sin JavaScript.
- **D6 — Sin voz y con subtítulos WebVTT.** El tutorial es comprensible sin audio y el texto puede activarse como pista de subtítulos en YouTube.
- **D7 — IA simulada y genérica.** Enseña el destino del Markdown sin sugerir que la app integra una IA ni enviar datos a un tercero.
- **D8 — La frase de privacidad existente se refiere a la app.** No se cambia por el embed: el iframe se mantiene cerrado hasta que la persona decide mostrar el reproductor.
- **D9 — El MP4 es un artefacto local de entrega.** Solo se entrega para subirlo a YouTube; no se almacena en Git ni se sirve desde Pages, así que no hace falta fijar un presupuesto de tamaño para GitHub.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| YouTube no puede contactarse hasta que se despliegue el reproductor | Mantener el iframe en un `<details>` inicialmente cerrado, comprobar las solicitudes de red antes y después de abrirlo en un navegador. |
| El ID de YouTube aún no existe al terminar el render | No integrar un ID ficticio; detener la integración final hasta que el usuario suba el vídeo y comparta el ID. |
| La UI o los nombres de atajos cambian después de grabar | Capturar la app actual, generar el tutorial desde una secuencia reproducible y revisar el MP4 final contra la versión de la rama. |
| Motion Canvas añade dependencias o scripts pesados a la app | Mantener el proyecto y su lockfile bajo `tutorial/`; no cambiar los scripts ni dependencias de la raíz salvo que una necesidad de CI se apruebe por separado. |
| Los subtítulos no se pueden seleccionar en el embed | Entregar y cargar el VTT como pista de YouTube y verificar el control «CC» después de subir el vídeo. |

## Lo que **no** está en esta spec

- Subir o administrar vídeos desde la cuenta de YouTube del usuario.
- Añadir el vídeo MP4 al sitio estático, al repositorio o a GitHub Pages.
- Integrar una IA real, usar marcas de terceros dentro de la simulación o transmitir lecturas.
- Incorporar JavaScript, autoplay, analítica o un reproductor distinto de YouTube.
- Producir voz, música, doblajes, formatos verticales o más tutoriales.
- Cambiar la app, sus datos, gestos o persistencia.

Cada uno de esos cambios, si se quiere, requiere otra spec.
