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

La escena actual es un ejemplo mínimo para comprobar que la instalación y la
configuración del editor funcionan. Se reemplazará por el tutorial en los
siguientes pasos de SPEC 56.
