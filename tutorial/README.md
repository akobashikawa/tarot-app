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

Abre el editor de Motion Canvas en `http://localhost:9000/`. En «Video
Settings», selecciona el exportador «Video (FFmpeg)» y pulsa «RENDER». Los
renders se guardan bajo `tutorial/output/`, que está excluido de Git.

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

La escena Motion Canvas sigue siendo un ejemplo mínimo; los clips capturados
serán la base visual del tutorial en el siguiente paso de SPEC 56.
