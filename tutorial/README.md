# Tutorial de Virtual Tarot

Proyecto aislado de Motion Canvas para componer y renderizar el tutorial en
vídeo. Sus dependencias y renders no forman parte del proyecto estático ni de
las dependencias npm de la raíz.

## Preparar el proyecto

Desde la raíz del repositorio:

```sh
npm --prefix tutorial ci
```

## Abrir el editor y renderizar

```sh
npm --prefix tutorial start
```

Abre el editor de Motion Canvas en `http://localhost:9000/` para revisar y
editar la composición. Para crear el MP4 de entrega, ejecuta desde la raíz:

```sh
npm --prefix tutorial run render
```

El render usa FFmpeg y las capturas ya generadas para evitar el problema de
fotogramas blancos del exportador del editor en Chromium. FFmpeg y FFprobe (con
el filtro `xfade`) deben estar disponibles en `PATH`. Produce
`tutorial/output/virtual-tarot-tutorial.mp4` en H.264, 1920×1080 y 30 fps; el
script comprueba que dure entre 60 y 90 segundos y guarda la miniatura
`tutorial/output/tutorial-poster.jpg` (1280×720). Si FFmpeg o FFprobe no están
disponibles en `PATH`, puedes indicar `FFMPEG_PATH` y `FFPROBE_PATH`. En Linux,
si faltan las fuentes Liberation Sans, indica sus
rutas con `TUTORIAL_FONT` y `TUTORIAL_FONT_BOLD`.

## Capturar la app

Instala el navegador de captura una vez:

```sh
npm --prefix tutorial exec -- playwright install chromium
```

Después captura las escenas locales:

```sh
npm --prefix tutorial run capture
```

El script sirve `public/` solo en loopback, bloquea solicitudes externas y
guarda los vídeos WebM bajo `tutorial/output/captures/`. Si ya tienes Chromium
instalado en otra ruta, puedes indicar `CHROMIUM_PATH=/ruta/a/chromium`.

El proyecto Motion Canvas conserva la composición editable en
`src/scenes/tutorial.tsx`; el render local alternativo toma las mismas capturas
para generar el MP4 mientras se resuelve la incompatibilidad del exportador con
los vídeos en Chromium.
