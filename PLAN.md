# PLAN — Administrador general y preferencias persistentes (SPEC 15)

> **Estado:** Completado · SPEC 15 implementado e integrado
> **Rama:** `spec-15-administrador-general`
> **Spec:** [`specs/15-administrador-general.md`](specs/15-administrador-general.md)
> **Última actualización:** 2026-12-05

Las tareas completadas se marcan con `- [x]`; las pendientes, con `- [x]`.

## Objetivo

Convertir el administrador de tiradas en un administrador general con pestañas
para elegir mazo y tirada, cargar recursos por id, alternar la visibilidad de
las franjas y persistir esas preferencias en `localStorage`.

## Resultado esperado

- Una pantalla de administrador con pestañas «Mazos», «Tiradas» y «Ajustes».
- Mazo y tirada activos restaurados al recargar, con fallback documentado.
- Tirada por defecto independiente de la activa.
- Visibilidad persistente de la barra de debug y de la franja superior.
- Confirmación antes de reiniciar la partida desde el administrador.
- Sin persistir la partida, el zoom, el scroll, el puntero ni la pestaña abierta.
- Documentación de producto y de comportamiento actual actualizada.

## Estado actual

| Fase | Contenido | Estado | Commit |
| --- | --- | --- | --- |
| 0 | Preparación y decisiones | Completada | `ffdaf38`, `7fd6de0` |
| 1 | Preferencias y almacenamiento | Completada | `f06339b` |
| 2 | Arranque con preferencias | Completada | `e805616` |
| 3 | Pantalla del administrador y pestañas | Completada | `828d763` |
| 4 | Pestaña «Mazos» | Completada | `2dd59f8` |
| 5 | Pestaña «Tiradas» | Completada | `ee0def4` |
| 6 | Pestaña «Ajustes» y visibilidad | Completada | `d700916` |
| 7 | Selección, confirmación y reinicio | Completada | `d6b0833` |
| 8 | Auditoría de persistencia | Completada | `docs: auditar persistencia (paso 8)` |
| 9 | Documentación | Completada | `docs: actualizar documentación (paso 9)` |
| 10 | Verificación final y cierre | Completada | `docs: cerrar SPEC 15 como implementado` |

## Convenciones de trabajo

- Implementar un paso, probarlo en el navegador, mostrar resumen y diff, y
  pausar antes de continuar.
- Mantener un commit por paso, con mensajes en español y prefijo `feat:`,
  `fix:` o `docs:`.
- No hay toolchain, bundler, lint ni tests automatizados: abrir
  `public/index.html` o servirlo por HTTP y probar manualmente.
- Usar `python3 -m http.server 8765 --directory public` para las pruebas por
  HTTP; probar también `file://` en los pasos que lo requieran.
- Identificadores en inglés; comentarios, textos de interfaz y datos visibles
  en español.
- No modificar `specs/.spec-config.yml`.
- No implementar en SPEC 15 la creación, edición, duplicación, borrado,
  importación o exportación de mazos/tiradas; eso pertenece a SPEC 19.

## Fase 0 — Preparación y decisiones

### Tareas

- [x] Revisar y aprobar SPEC 15.
- [x] Separar SPEC 15 (selección, administración y persistencia) de SPEC 19
      (creación, edición, duplicación, importación y exportación).
- [x] Confirmar las decisiones de diseño:
  - [x] Una sola pantalla `'admin'` con pestañas.
  - [x] Entrada por esquina inferior derecha y por botón «⚙ Admin».
  - [x] Persistencia en `tarot:settings:v1` con solo ids y booleanos.
  - [x] Confirmación solo cuando hay cartas colocadas.
  - [x] Tirada activa y tirada por defecto coexisten.
  - [x] «Cargar por id» registra y selecciona sin activar.
- [x] Documentar el contexto técnico en `KNOWLEDGE.md` y las lecciones en
      `LESSONS.md`.
- [x] Crear la rama `spec-15-administrador-general`.
- [x] Verificar que no se modifica `specs/.spec-config.yml`.

### Prueba manual

- [x] La spec aprobada contiene alcance, modelo de datos, plan, criterios,
      decisiones y riesgos.
- [x] Las decisiones acordadas con el usuario quedan reflejadas en la spec.

## Fase 1 — Preferencias y almacenamiento (Paso 1)

### Tareas

- [x] Añadir `SETTINGS_STORAGE_KEY = 'tarot:settings:v1'`.
- [x] Añadir `DEFAULT_SETTINGS` con `version`, `activeDeckId`,
      `activeSpreadId`, `defaultSpreadId`, `showDebugBar` y
      `showSpreadStrip`.
- [x] Implementar `readSettings()`:
  - [x] Validar JSON y forma del objeto.
  - [x] Aceptar solo `version === 1`.
  - [x] Validar ids con `DECK_ID_PATTERN` y `SPREAD_ID_PATTERN`.
  - [x] Validar los booleanos.
  - [x] Devolver siempre un objeto completo con defaults ante cualquier error.
- [x] Implementar `writeSettings(patch)`:
  - [x] Fusionar el parche con `storedSettings`.
  - [x] Escribir con `version: 1` dentro de `try/catch`.
  - [x] Marcar `storageAvailable = false` y avisar si falla.
  - [x] Conservar el parche en memoria para la sesión.
- [x] Implementar `clearSettings()`:
  - [x] Eliminar la clave.
  - [x] Restablecer la copia en memoria a los defaults.
  - [x] Gestionar el fallo de `localStorage`.
- [x] Inicializar `defaultSpreadId`, `showDebugBar` y `showSpreadStrip`
      desde las preferencias.
- [x] Eliminar la constante muerta `DEFAULT_SPREAD_STORAGE_KEY`.
- [x] Exponer `storageAvailable` para la pestaña «Ajustes».

### Prueba manual

- [x] Escribir la clave a mano, recargar y comprobar los valores aplicados.
- [x] Corromper el JSON y recargar: vuelven los defaults sin romper la app.
- [x] Guardar una versión distinta y comprobar que se ignoran los valores.
- [x] Bloquear `localStorage` y comprobar que la app arranca.

### Commit

- [x] `f06339b feat: preferencias persistentes del administrador (SPEC 15 paso 1)`

## Fase 2 — Arranque con preferencias (Paso 2)

### Tareas

- [x] Sustituir los dos `onMounted` por un único arranque secuenciado.
- [x] Resolver la precedencia:
  - [x] `?deck` / `?spread` de la URL, solo para la sesión.
  - [x] `activeDeckId` / `activeSpreadId` persistidos.
  - [x] Default persistido o constante de respaldo.
  - [x] Definiciones embebidas.
- [x] Aplicar fallback ante error de carga o id inválido.
- [x] Registrar `rws` por HTTP sin activarlo cuando el mazo activo es otro.
- [x] No intentar registrar `rws` por `file://`.
- [x] No escribir preferencias durante el arranque.
- [x] Mantener los ganchos `?deck=<id>` y `?spread=<id>`.

### Prueba manual

- [x] Guardar `french` y `three-cards` como activos y recargar.
- [x] Guardar ids inexistentes y comprobar el fallback.
- [x] Abrir con `?deck=rws` y `?spread=celtic-cross` y comprobar la prioridad.
- [x] Comprobar que los ganchos no modifican la clave persistida.
- [x] Comprobar que la app arranca sin errores.

### Commit

- [x] `e805616 feat: arranque con preferencias persistidas (SPEC 15 paso 2)`

## Fase 3 — Pantalla del administrador y pestañas (Paso 3)

### Tareas

- [x] Renombrar `'adminSpreads'` a `'admin'`.
- [x] Añadir `adminTab`, `adminReturnScreen`, `openAdmin(tab = null)`,
      `closeAdmin` y `switchAdminTab`.
- [x] Añadir las pestañas «Mazos», «Tiradas» y «Ajustes».
- [x] Mover la lista, el JSON y «Usar como default» de tiradas a «Tiradas».
- [x] Cambiar el botón de la pantalla de tiradas a «⚙ Admin» y hacer que abra
      «Tiradas».
- [x] Añadir la rama de esquina inferior derecha en el `end` del arrastre.
- [x] Hacer dinámica la etiqueta del botón de volver («← Mazo» o
      «← Tiradas») y volver a la pantalla de origen.
- [x] Mantener la esquina superior izquierda abriendo la pantalla de tiradas.
- [x] Recordar la última pestaña durante la sesión sin persistirla.

### Prueba manual

- [x] Abrir el administrador por ambas entradas.
- [x] Cambiar de pestaña y volver a la pantalla de origen.
- [x] Comprobar que los gestos de la pantalla del mazo no cambian.
- [x] Comprobar que la esquina superior izquierda sigue funcionando.

### Commit

- [x] `828d763 feat: pantalla de administración con pestañas (SPEC 15 paso 3)`

## Fase 4 — Pestaña «Mazos» (Paso 4)

### Tareas

- [x] Listar `availableDecks` con nombre, `id`, número de cartas y `ACTIVO`.
- [x] Seleccionar una fila y mostrar su definición JSON en solo lectura.
- [x] Implementar «Usar este mazo»:
  - [x] Deshabilitarlo si el mazo ya es el activo.
  - [x] Pedir confirmación solo si hay cartas colocadas.
  - [x] Cancelar sin tocar mazo, tirada, cartas ni preferencias.
  - [x] Reiniciar mazo y tirada.
  - [x] Persistir solo `activeDeckId`.
- [x] Implementar «Cargar por id»:
  - [x] Validar el formato del id.
  - [x] Mostrar estado de carga.
  - [x] Registrar y seleccionar el mazo sin activarlo.
  - [x] Mostrar errores inline y no cambiar el mazo activo.
- [x] Reutilizar estilos de fila y acción del administrador.
- [x] Exponer `availableDecks`, `currentDeckId`, `selectedDeckId`,
      `selectedDeckJson`, `selectDeck`, `useSelectedDeck`, `deckIdInput`,
      `loadDeckById`, `adminError` e `isLoadingResource`.

### Prueba manual

- [x] Alternar `french` y `rws`.
- [x] Cargar `rws` por id y comprobar que no se activa.
- [x] Probar un id inválido, un 404 y un JSON roto.
- [x] Comprobar que cancelar conserva mazo, tirada y cartas.
- [x] Comprobar que la selección se conserva al cambiar de pestaña.
- [x] Recargar y comprobar el mazo activo persistido.

### Commit

- [x] `2dd59f8 feat: pestaña de mazos del administrador (SPEC 15 paso 4)`

## Fase 5 — Pestaña «Tiradas» (Paso 5)

### Tareas

- [x] Mantener la lista, el JSON y «Usar como default».
- [x] Añadir el distintivo `ACTIVA` junto a `DEFAULT`.
- [x] Implementar «Usar esta tirada»:
  - [x] Activar y reiniciar mazo y tirada.
  - [x] No cambiar la tirada por defecto.
  - [x] Persistir solo `activeSpreadId`.
- [x] Actualizar «Usar como default»:
  - [x] Fijar la tirada activa y la default.
  - [x] Pedir confirmación solo si hay cartas.
  - [x] Persistir `defaultSpreadId` y `activeSpreadId`.
  - [x] Deshabilitarlo si la seleccionada ya es la default.
- [x] Implementar «Cargar por id» con validación, carga, error inline y
      selección sin activar.
- [x] Seleccionar la tirada activa al abrir el administrador.
- [x] Conservar la selección de cada pestaña.

### Prueba manual

- [x] Activar `three-cards` sin cambiar la default `celtic-cross`.
- [x] Fijar la default en ambos sentidos.
- [x] Cargar una tirada por id y comprobar que no se activa.
- [x] Probar id inválido, 404 y JSON roto.
- [x] Cancelar y aceptar ambas acciones con cartas colocadas.
- [x] Recargar y comprobar tirada activa y default.
- [x] Comprobar que la selección se conserva al cambiar de pestaña.

### Commit

- [x] `ee0def4 feat: pestaña de tiradas del administrador (SPEC 15 paso 5)`

## Fase 6 — Pestaña «Ajustes» y visibilidad (Paso 6)

### Tareas

- [x] Añadir los interruptores de `showDebugBar` y `showSpreadStrip`.
- [x] Aplicar `v-if` a `.debug-bar` y `.spread-strip`.
- [x] Persistir cada cambio en su booleano.
- [x] Mostrar nota de almacenamiento y aviso cuando falla `localStorage`.
- [x] Implementar «Restaurar valores por defecto»:
  - [x] Pedir confirmación siempre.
  - [x] Borrar la clave con `clearSettings`.
  - [x] Volver a `rws` por HTTP o al mazo de respaldo disponible.
  - [x] Volver a `celtic-cross`.
  - [x] Mostrar ambas franjas.
  - [x] Reiniciar la partida con la ruta de reinicio.
  - [x] Actualizar las selecciones internas del administrador.
- [x] Comprobar que la franja oculta deja de bloquear gestos y de ser objetivo
      de doble toque.

### Prueba manual

- [x] Ocultar y mostrar cada franja; recargar y comprobar la persistencia.
- [x] Con la franja superior oculta, arrastrar una carta desde esa banda.
- [x] Con la franja oculta, comprobar que el doble toque no abre Tiradas.
- [x] Comprobar que la esquina superior izquierda sigue abriendo Tiradas.
- [x] Restaurar con cartas: cancelar y aceptar.
- [x] Recargar tras restaurar y comprobar los valores por defecto.
- [x] Simular un fallo de escritura en `localStorage` y comprobar el aviso y
      que los cambios duran la sesión.

### Commit

- [x] `d700916 feat: pestaña de ajustes y visibilidad de franjas (SPEC 15 paso 6)`

## Fase 7 — Selección, confirmación y ruta de reinicio (Paso 7)

### Tareas

- [x] Crear `restartGame(deckId, spreadId)` como ruta explícita del
      administrador, sin depender de la guardia del arranque.
- [x] En `restartGame`:
  - [x] Fijar el mazo activo.
  - [x] Reponer el mazo desde su definición.
  - [x] Vaciar la tirada.
  - [x] Reiniciar puntero, arrastre y `dragSource`.
  - [x] Reiniciar modo de caras (`faceUp` y `deckFaceUp`).
  - [x] Cancelar barajado, conteo, armado y sus temporizadores.
  - [x] Limpiar toques pendientes, temporizadores y `deckTapPointer`.
  - [x] Limpiar selección, pellizco y punteros de la vista.
  - [x] Detener animaciones de salida.
  - [x] Marcar `shouldFitView` para ajustar la vista al volver a Tiradas.
- [x] Hacer que `changeSpread` sea un envoltorio de `restartGame` para el
      arranque y uso interno.
- [x] Usar `restartGame` en:
  - [x] «Usar este mazo».
  - [x] «Usar esta tirada».
  - [x] «Usar como default».
  - [x] «Restaurar valores por defecto».
- [x] Persistir solo después de una acción válida y confirmada si hay cartas.

### Prueba manual

- [x] Cancelar cada acción con cartas y comprobar que no cambia nada.
- [x] Aceptar cada acción y comprobar el reinicio completo.
- [x] Verificar que se escribe solo el campo correspondiente.
- [x] Verificar el ajuste de zoom/pan al volver a Tiradas.
- [x] Comprobar que el arranque con preferencias sigue funcionando.

### Commit

- [x] `d6b0833 refactor: ruta de reinicio única del administrador (SPEC 15 paso 7)`

## Fase 8 — Auditoría de persistencia (Paso 8)

### Tareas

- [x] Revisar `readSettings` y confirmar que devuelve siempre un objeto
      completo con `DEFAULT_SETTINGS`.
- [x] Revisar que se ignoran campos ausentes, de tipo incorrecto, con
      `version` distinta de `1` y con ids de formato inválido.
- [x] Revisar `writeSettings` y confirmar que fusiona el parche, escribe
      `version: 1` y conserva los cambios en memoria si falla.
- [x] Revisar `clearSettings` y confirmar que borra la clave y restablece la
      copia en memoria.
- [x] Ejecutar la matriz de recarga:
  - [x] Clave ausente.
  - [x] JSON válido con todos los campos.
  - [x] JSON corrupto.
  - [x] `version` distinta de `1`.
  - [x] Campo de tipo incorrecto.
  - [x] Id con formato inválido.
  - [x] Id válido pero inexistente.
  - [x] `localStorage` bloqueado.
  - [x] `localStorage` sin cuota.
- [x] Comprobar la escritura exacta de cada acción:
  - [x] Activar mazo: solo `activeDeckId`.
  - [x] Activar tirada: solo `activeSpreadId`.
  - [x] Usar como default: `defaultSpreadId` y `activeSpreadId`.
  - [x] Interruptor de la barra de debug: solo `showDebugBar`.
  - [x] Interruptor de franja: solo `showSpreadStrip`.
  - [x] Restaurar: elimina `tarot:settings:v1`.
- [x] Confirmar que el arranque no escribe preferencias.
- [x] Confirmar que `?deck` y `?spread` no escriben y no se persisten.
- [x] Confirmar que `adminTab` no se persiste.
- [x] Confirmar que un fallo de `localStorage` no rompe la app y que «Ajustes»
      muestra el aviso.
- [x] Revisar la consola: sin errores; solo avisos intencionados de fallback.
- [x] Anotar los resultados en el resumen del paso.

### Prueba manual

- [x] Recargar con cada variante de la matriz y comprobar mazo, tirada,
      default y visibilidad.
- [x] Comprobar que los ids desconocidos caen al fallback sin errores.
- [x] Comprobar que los cambios hechos sin almacenamiento duran la sesión.
- [x] Comprobar que recargar después de un fallo de almacenamiento no rompe la
      app.

### Resultado

- Matriz de recarga: 7/7 casos correctos.
  - Clave ausente y valores válidos restauran el estado esperado.
  - JSON corrupto, versión distinta, tipos incorrectos e ids con formato
    inválido caen a los defaults.
  - Ids válidos pero inexistentes intentan cargarse y terminan en el fallback
    documentado.
  - La clave no se reescribe durante el arranque en ningún caso.
- Escritura por acción: 6/6 casos correctos.
  - Activar mazo cambia solo `activeDeckId`.
  - Activar tirada cambia solo `activeSpreadId`.
  - Usar como default cambia `defaultSpreadId` y `activeSpreadId`.
  - Cada interruptor cambia solo su booleano.
  - Restaurar elimina la clave.
- Arranque, `?deck`, `?spread` y pestaña del administrador: la clave queda
  intacta; los parámetros mandan en la sesión y `adminTab` no se persiste.
- `localStorage` bloqueado: la app arranca con defaults, los cambios duran la
  sesión, «Ajustes» muestra el aviso y restaurar sigue funcionando.
- `localStorage` sin cuota: el cambio se aplica en memoria, se muestra el aviso
  y la clave no se crea.
- Un fallo de escritura conserva los cambios en memoria: al recuperar el
  almacenamiento, el siguiente guardado incluye los cambios anteriores.
- No se encontraron defectos ni se requieren cambios de código.
- Avisos esperados: JSON corrupto, versión no soportada, parámetros de URL
  inválidos y 404 de recursos inexistentes. No hay excepciones de JavaScript;
  el estado limpio no genera errores ni advertencias.

### Commit

- [x] `docs: auditar persistencia de SPEC 15 (paso 8)`

## Fase 9 — Documentación (Paso 9)

### Tareas

- [x] Actualizar `README.md`:
  - [x] Describir el administrador general y sus pestañas.
  - [x] Documentar la persistencia de mazo, tirada, default y franjas.
  - [x] Explicar las entradas por esquina y botón.
  - [x] Explicar la restauración de valores por defecto.
- [x] Actualizar `AGENTS.md`:
  - [x] Comportamiento actual del administrador.
  - [x] Clave `tarot:settings:v1` y qué se persiste.
  - [x] Alcance de SPEC 15 y límites frente a SPEC 19.
- [x] Verificar que la documentación describe lo implementado y no promete
      funciones de SPEC 19.
- [x] Revisar que se mantienen las convenciones de identificadores y textos.
- [x] Probar el recorrido completo por HTTP y por `file://`.

### Prueba manual

- [x] Recorrer las tres pantallas y las tres pestañas por HTTP.
- [x] Recorrer las tres pantallas y las tres pestañas por `file://`.
- [x] Comprobar que el README y AGENTS coinciden con el comportamiento real.

### Resultado

- `README.md` describe el administrador actual, sus tres pestañas, la
  persistencia y la restauración, y deja SPEC 19 y posteriores como pendientes.
- `AGENTS.md` describe el comportamiento actual de SPEC 01–15, la carga de
  mazos/tiradas, el administrador, `tarot:settings:v1`, la ruta de reinicio y
  los límites frente a SPEC 19.
- Se eliminaron las afirmaciones obsoletas de que la app no usaba
  `localStorage` y del fallback en memoria de SPEC 08.
- HTTP: se recorrieron Mazos (`french` + `rws`), Tiradas (`celtic-cross` y las
  variantes de tres cartas) y Ajustes.
- `file://`: arranca con el onboarding incrustado (una carta `VIRTUAL TAROT` y
  una posición `QUIEN SOY`); «Cargar por id» muestra el error inline de `fetch`
  y no cambia el recurso activo; restaurar vuelve al onboarding. En el
  navegador de prueba `localStorage` funcionó por `file://`; si el navegador lo
  bloquea, la app muestra el aviso de Ajustes.
- Sin errores de JavaScript. En `file://` los únicos avisos son los `fetch`
  bloqueados por CORS al intentar cargar recursos externos, esperados en ese
  protocolo.

### Commit

- [x] `docs: actualizar documentación de SPEC 15 (paso 9)`

## Fase 10 — Verificación final y cierre

### Tareas

- [x] Revisar el checklist de aceptación de la spec completa.
- [x] Probar la app por HTTP y por `file://`.
- [x] Comprobar que siguen funcionando:
  - [x] Gestos cardinales y de esquina.
  - [x] Barajado por pulsación larga.
  - [x] Doble toque de la cima y de la franja.
  - [x] Pantalla de tiradas.
  - [x] Zoom y pan.
- [x] Comprobar que no hay errores en consola con el estado limpio.
- [x] Ejecutar `git diff --check` y `git status --short`.
- [x] Verificar que `specs/.spec-config.yml` no cambió.
- [x] Marcar la spec como Implementado.
- [x] Integrar la rama en `main` mediante merge o PR.
- [x] Verificar que `main` queda limpio y actualizado.
- [x] Marcar las casillas finales de este plan.

## Checklist de aceptación

### Entradas y navegación

- [x] La esquina inferior derecha abre el administrador y el puntero vuelve al
      centro.
- [x] La esquina superior izquierda sigue abriendo la pantalla de tiradas.
- [x] «⚙ Admin» abre el administrador en «Tiradas».
- [x] El botón de volver regresa a la pantalla de origen con la etiqueta
      correcta.
- [x] La esquina recuerda la última pestaña usada durante la sesión.
- [x] Cambiar de pestaña no pierde la selección de cada una.

### Mazos

- [x] La pestaña lista `rws` y `french` por HTTP (solo `french` por
      `file://`) con nombre, id, cartas y `ACTIVO`.
- [x] Seleccionar un mazo muestra su JSON en solo lectura.
- [x] «Usar este mazo» se deshabilita si ya está activo.
- [x] Usar un mazo reinicia mazo y tirada y actualiza el distintivo.
- [x] Con cartas, cancelar conserva todo.
- [x] «Cargar por id» registra y selecciona sin activar; los errores se
      muestran inline y no cambian el mazo activo.

### Tiradas

- [x] La pestaña lista `three-cards` y `celtic-cross` con posiciones,
      `DEFAULT` y `ACTIVA`.
- [x] Seleccionar una fila muestra su JSON de definición.
- [x] «Usar esta tirada» reinicia sin cambiar la default.
- [x] «Usar como default» fija ambas y se deshabilita si ya es la default.
- [x] Con cartas, cancelar no cambia nada.
- [x] «Cargar por id» registra y selecciona sin activar; los errores se
      muestran inline y no cambian la tirada activa.

### Ajustes y visibilidad

- [x] Los interruptores muestran u ocultan las franjas de inmediato.
- [x] Con la franja superior oculta, el arrastre funciona en esa banda y el
      doble toque ya no abre Tiradas.
- [x] La esquina superior izquierda sigue funcionando con la franja oculta.
- [x] Restaurar pide confirmación, borra la clave, vuelve a los defaults,
      muestra las franjas y reinicia la partida.
- [x] Recargar después de restaurar mantiene los valores por defecto.

### Persistencia y robustez

- [x] Recargar restaura mazo activo, tirada activa, default y visibilidad
      cuando los recursos están disponibles.
- [x] Valores ausentes, corruptos, de otra versión o con id desconocido caen
      al fallback sin errores.
- [x] Con `localStorage` bloqueado o sin cuota, la app funciona, los cambios
      duran la sesión y «Ajustes» avisa.
- [x] `?deck` y `?spread` mandan durante la sesión y no se persisten.
- [x] La pestaña del administrador no se persiste.
- [x] El registro de `rws` al arrancar no lo activa ni reinicia la partida.
- [x] No hay errores en consola con el estado limpio.

### Documentación y convenciones

- [x] `README.md` y `AGENTS.md` describen el administrador general, la
      persistencia y el alcance de SPEC 15.
- [x] Los identificadores nuevos están en inglés y los textos visibles en
      español.
- [x] No se modificó `specs/.spec-config.yml`.
- [x] Los gestos, el barajado, el doble toque, la pantalla de tiradas y el
      zoom/pan siguen funcionando.

## Riesgos a vigilar

- `localStorage` bloqueado, sin cuota o con JSON corrupto: la app debe seguir
  funcionando con valores en memoria y un aviso claro.
- Cambiar de mazo o tirada no debe borrar una partida sin confirmación.
- Ocultar la franja superior no debe romper el arrastre ni la única entrada a
  tiradas en móvil.
- Un recurso cargado por id solo vive en la sesión; no prometer persistencia
  de definiciones.
- Los 404 de las pruebas de error generan un error de red esperado en consola;
  no confundirlo con un error de la aplicación.
- El arranque no debe escribir preferencias ni activar `rws` al registrarlo.

## Comandos de verificación

```bash
# Servidor local para pruebas HTTP
python3 -m http.server 8765 --directory public

# Abrir en el navegador
# http://localhost:8765/

# Prueba por file://
# file:///home/antonio/studio/tarot-app/public/index.html

# Estado del repositorio
git status --short
git diff --check
```


## SPEC 18 — Datos de arranque y onboarding

> **Estado:** Implementado · SPEC 18 integrado
> **Rama:** `spec-18-onboarding-datos-arranque`
> **Spec:** [`specs/18-onboarding-datos-arranque.md`](specs/18-onboarding-datos-arranque.md)

### Objetivo

Sacar los datos de producto de `public/index.html` y dejar como único fixture
embebido un onboarding mínimo, guardado como islas JSON, para que la app
arranque por `file://` sin red.

### Cambios

- [x] Exportar la baraja francesa a `public/decks/french/deck.json`.
- [x] Sustituir el bloque de la baraja francesa por `built-in-onboarding-deck`.
- [x] Sustituir `embeddedSpreads` por `built-in-onboarding-spread`.
- [x] Inicializar `availableDecks` y `availableSpreads` con el onboarding.
- [x] Añadir `ONBOARDING_DECK_ID` y `ONBOARDING_SPREAD_ID` al final de las
      cadenas de arranque.
- [x] Mantener `rws` y `celtic-cross` como defaults por HTTP.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.
- [x] Renumerar el CRUD futuro a SPEC 19.

### Prueba manual

- [x] HTTP: arranca con `rws` y `celtic-cross`.
- [x] HTTP con `?deck=onboarding&spread=onboarding`: mazo `VIRTUAL TAROT` y
      posición `QUIEN SOY`.
- [x] `file://`: el onboarding es el respaldo; los recursos externos requieren
      HTTP.
- [x] Sin errores de JavaScript; solo el 404 esperado de `favicon.ico`.


## SPEC 17 — Zonas de descripción contextual

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-17-zonas-descripcion`
> **Spec:** [`specs/17-zonas-descripcion.md`](specs/17-zonas-descripcion.md)
> **Última actualización:** 2026-12-05

### Objetivo

Añadir una zona inferior con la descripción de la carta visible y una zona
superior con la descripción de la posición seleccionada en la pantalla de
tiradas, sin interferir con gestos, zoom ni pan.

### Cambios

- [x] Validar `position.description` como string opcional en `validateSpread`.
- [x] Copiar `description` en `copySpread`.
- [x] Verificar las descripciones de `celtic-cross`, las variantes de
      `three-cards` y el onboarding.
- [x] Añadir `cardDescriptionCard` y `cardDescriptionText`.
- [x] Añadir `positionDescription`, `positionDescriptionText` y
      `positionDescriptionTitle`.
- [x] Añadir la capa global `.description-layer` con las dos zonas.
- [x] Aplicar estilos, scroll, selección de texto y accesibilidad.
- [x] Añadir `showCardDescription` y `showPositionDescription` a
      `DEFAULT_SETTINGS`, lectura, setters, interruptores y restauración.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.
- [x] Verificación final por HTTP y por `file://`, móvil y escritorio.
- [x] Marcar la spec como Implementado.

### Prueba manual

- [x] Una cima boca arriba muestra la descripción; boca abajo la oculta.
- [x] Durante el barajado la zona inferior no parpadea.
- [x] En tiradas, un hueco vacío muestra solo la posición.
- [x] Una carta boca abajo muestra solo la posición; boca arriba, ambas.
- [x] Sin selección y en el administrador no se muestra ninguna zona.
- [x] Los interruptores ocultan cada zona al instante y persisten.
- [x] Un JSON antiguo sin los campos arranca con ambas descripciones visibles.
- [x] Restaurar deja ambas en `true` y borra `tarot:settings:v1`.
- [x] Sin errores de JavaScript; solo el 404 esperado de `favicon.ico`.

### Observaciones

- `cardDescriptionCard` comprueba `showCardDescription` además de las reglas
  del spec; sin esa comprobación el interruptor no tendría efecto.


## SPEC 20 — Simplificar la tirada por defecto

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-20-simplificar-tirada-default`
> **Spec:** [`specs/20-simplificar-tirada-default.md`](specs/20-simplificar-tirada-default.md)
> **Última actualización:** 2026-12-05

### Objetivo

Eliminar «Usar como default» y `defaultSpreadId` para que la tirada activa sea
la única acción y el respaldo sea `celtic-cross` u onboarding.

### Cambios

- [x] Quitar `defaultSpreadId` de `DEFAULT_SETTINGS` y de `readSettings`.
- [x] Quitar el ref, el arranque, `restoreDefaults` y el retorno del `setup`.
- [x] Inicializar tirada y selección con `DEFAULT_SPREAD_ID` y la activa.
- [x] Quitar `applyDefaultSpread`, «Usar como default» y el distintivo `DEFAULT`.
- [x] Registrar `celtic-cross` en la precarga del administrador.
- [x] Mantener la cadena URL → activa → `DEFAULT_SPREAD_ID` → onboarding.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, SPEC 15 y SPEC 18.
- [x] Verificar por HTTP y por `file://`.

### Prueba manual

- [x] La app arranca con `rws` y `celtic-cross`.
- [x] El administrador muestra solo «Usar esta tirada» y el distintivo `ACTIVA`.
- [x] Activar una tirada persiste solo `activeSpreadId`.
- [x] Un JSON antiguo con `defaultSpreadId` se ignora y el campo desaparece
      en la siguiente escritura.
- [x] Restaurar vuelve a `celtic-cross` por HTTP y borra la clave.
- [x] `version: 1` y `tarot:settings:v1` se mantienen.
- [x] Por `file://` arranca con el onboarding.
- [x] `node --check`, `git diff --check` y `specs/.spec-config.yml` sin cambios.

### Observaciones

- Al quitar la default se detectó que `celtic-cross` no se precargaba si la
  tirada activa era una variante; restaurar terminaba en onboarding. Se añadió
  a `PRELOAD_SPREAD_IDS` para que la restauración y la lista del administrador
  cumplan lo documentado.


## SPEC 21 — Ajustes de visibilidad y nombres de las franjas

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-21-ajustes-franjas`
> **Spec:** [`specs/21-ajustes-franjas.md`](specs/21-ajustes-franjas.md)
> **Última actualización:** 2026-12-05

### Objetivo

Ocultar la franja de debug por defecto y simplificar los nombres de los
interruptores de «Ajustes».

### Cambios

- [x] `DEFAULT_SETTINGS.showDebugBar` pasa a `false`.
- [x] `restoreDefaults` deja `showDebugBar` en `false`.
- [x] «Zona de debug inferior» pasa a «Franja de debug».
- [x] «Franja superior de la tirada» pasa a «Franja de tirada».
- [x] Actualizar la nota de restauración.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y SPEC 20.
- [x] Verificar HTTP y `file://`.

### Prueba manual

- [x] Con la clave ausente, la franja de debug no aparece.
- [x] Con `showDebugBar: true` persistido, la franja sigue apareciendo.
- [x] Restaurar oculta la franja de debug y borra la clave.
- [x] «Ajustes» muestra «Franja de debug» y «Franja de tirada».
- [x] No quedan los nombres antiguos en la interfaz.
- [x] `node --check`, `git diff --check` y `specs/.spec-config.yml` sin cambios.


## SPEC 22 — Variantes de descripción con control explícito

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-22-variantes-descripcion`
> **Spec:** [`specs/22-variantes-descripcion.md`](specs/22-variantes-descripcion.md)
> **Última actualización:** 2026-12-05

### Objetivo

Mostrar las descripciones asociadas de cartas y posiciones y recorrerlas con
flechas anterior/siguiente con etiqueta, sin cambiar el contrato JSON.

### Cambios

- [x] Añadir `CARD_DESCRIPTION_VARIANTS` y `POSITION_DESCRIPTION_VARIANTS`.
- [x] Añadir `buildDescriptionVariants`.
- [x] Validar `description-inverted`, `description-extra` y `description-alt`.
- [x] Copiar `description-alt` en `copySpread`.
- [x] Añadir índices, variantes y flechas anterior/siguiente para carta y posición.
- [x] Reiniciar el índice al cambiar de carta o posición.
- [x] Añadir estilos de cabecera, etiquetas, flechas y título centrado.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, SPEC 17 y este PLAN.
- [x] Verificación final por HTTP y por `file://`, móvil y escritorio.

### Prueba manual

- [x] Una carta con tres descripciones muestra etiquetas y flechas y recorre las tres.
- [x] Una posición con dos descripciones muestra etiquetas y flechas y recorre las dos.
- [x] El ciclo vuelve a la primera variante.
- [x] El índice se reinicia al cambiar de carta o posición.
- [x] Sin variantes extra no aparece control.
- [x] Las flechas avanzan y retroceden con clic real.
- [x] El título de la carta queda centrado entre las flechas.
- [x] El texto sigue siendo seleccionable.
- [x] El administrador sigue ocultando las zonas.


## SPEC 23 — Modo enfoque para ocultar las franjas

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-23-modo-enfoque`
> **Spec:** [`specs/23-modo-enfoque.md`](specs/23-modo-enfoque.md)
> **Última actualización:** 2026-12-05

### Objetivo

Ocultar y mostrar de golpe la franja de tirada y las dos descripciones con un
tap contextual y la tecla `F`, sin tocar las preferencias.

### Cambios

- [x] Añadir `overlaysHidden` y `overlayStatus`.
- [x] Ocultar con `v-if` franja de tirada, descripción de carta y de posición.
- [x] Detectar el puntero como objetivo de tap en el mazo.
- [x] Alternar con tap en el fondo vacío de la tirada.
- [x] Añadir la tecla `F`, ignorando inputs y administrador.
- [x] Añadir anuncio `aria-live` con `.sr-only`.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.
- [x] Verificación final por HTTP y por `file://`, móvil y escritorio.

### Prueba manual

- [x] Tap simple en el puntero oculta y muestra franja y descripciones.
- [x] Doble tap en el puntero sigue volteando la carta.
- [x] Tap en el fondo vacío de la tirada oculta y muestra.
- [x] Tap en un hueco selecciona y no alterna el modo enfoque.
- [x] La tecla `F` alterna fuera de inputs.
- [x] Escribir `f` en un input no alterna.
- [x] Al mostrar de nuevo se respetan las preferencias individuales.
- [x] El estado no se guarda en `localStorage`.
- [x] `node --check`, `git diff --check` y `specs/.spec-config.yml` sin cambios.
- [x] Por `file://` funcionan el tap del puntero y la tecla `F`.

## SPEC 24 — Capas de UI y feedback de gesto

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-24-capas-feedback-gesto`
> **Spec:** [`specs/24-capas-feedback-gesto.md`](specs/24-capas-feedback-gesto.md)
> **Última actualización:** 2026-12-05

### Objetivo

Declarar una escala única de capas y situar el feedback de gesto (cuadrantes,
semicírculos y puntero arrastrado) por encima de las descripciones, sin cambiar
la detección ni las acciones de los gestos.

### Cambios

- [x] Añadir los tokens `--z-*` en `:root`.
- [x] Sustituir los `z-index` literales de las capas globales.
- [x] Quitar los `35` duplicados de `.card-description` y `.position-description`.
- [x] Agrupar cuadrantes y semicírculos en `.gesture-feedback-layer`.
- [x] Subir el puntero a la capa de feedback mientras se arrastra.
- [x] Actualizar comentarios, SPEC 17, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] Cuadrantes inferior izquierdo y derecho visibles sobre la descripción.
- [x] Semicírculo inferior visible sobre la descripción.
- [x] Puntero visible durante el arrastre sobre la franja inferior.
- [x] Flechas, scroll y selección del panel funcionan tras soltar.
- [x] `top-left` abre tiradas y `bottom-right` abre el administrador.
- [x] Focus mode, «Ajustes» y pantalla de tiradas sin cambios.
- [x] Sin errores de JavaScript; por `file://` los fetch externos caen al
      fallback de onboarding.

### Verificación

- Automatizada con Playwright sobre HTTP y `file://`: esquinas inferior
  izquierda/derecha y semicírculo inferior visibles sobre la descripción,
  puntero en la capa 36 durante el arrastre y de vuelta en la 10 al soltar,
  flechas de descripción operativas, `top-left`/`bottom-right` con sus
  acciones, focus mode, «Ajustes» y zoom de tiradas.
- Capas observadas: puntero `10`, franjas `20`, tiradas `30`, descripciones
  `35`, feedback `36`, administrador `40`.

## SPEC 25 — Franja de tirada bajo demanda

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-25-vista-previa-tirada`
> **Spec:** [`specs/25-vista-previa-tirada.md`](specs/25-vista-previa-tirada.md)
> **Última actualización:** 2026-12-06

### Objetivo

Ocultar la franja al arrancar y mostrarla u ocultarla con el tap del puntero;
si la cima está boca arriba, el mismo tap muestra u oculta su descripción. El
doble toque sobre la franja visible abre la pantalla de tirada.

### Cambios

- [x] Añadir `spreadStripRevealed` y `showSpreadStripVisible`.
- [x] Ligar la descripción de la cima en el mazo al revelado.
- [x] Cambiar el tap del puntero para alternar el revelado; el doble toque
      sigue volteando.
- [x] Restaurar el doble toque de la franja visible, `stripRef` y sus estilos.
- [x] Mantener `F` y el fondo de la tirada como alternancia del modo enfoque.
- [x] Hacer que `F` muestre la franja y la descripción posible si no hay nada
      visible, y que active el revelado del mazo.
- [x] Volver a «Franja de tirada» en «Ajustes» y actualizar la documentación.

### Prueba manual

- [x] Al arrancar no hay franja ni descripción de la cima.
- [x] Voltear la cima sin revelar no muestra la descripción.
- [x] Tap en el puntero: aparece la franja; si la cima está boca arriba,
      también su descripción.
- [x] Otro tap oculta ambos; con la cima boca abajo, el tap muestra solo la
      franja.
- [x] Doble toque en el puntero voltea; doble toque en la franja visible abre
      tiradas; la esquina superior izquierda también.
- [x] `showSpreadStrip` desmarcado oculta la franja; la descripción sigue su
      preferencia y el revelado.
- [x] `F` y el fondo de la tirada ocultan y muestran; el revelado se conserva.
- [x] Al presionar `F` al arrancar, sin revelado previo, se muestra la franja
      y, si la cima está boca arriba, su descripción.
- [x] El interruptor se llama «Franja de tirada» y conserva su valor por
      defecto/restauración en `true`.
- [x] `spreadStripRevealed` no se persiste.
- [x] Sin errores de JavaScript; por `file://` los `fetch` externos caen al
      fallback de onboarding.

### Verificación

- Automatizada con Playwright sobre HTTP (1000×800) y `file://`: arranque sin
  franja ni descripción, revelado con tap, descripción condicionada a la cima
  boca arriba, ocultado, doble toque en la franja y en el puntero, esquina
  superior izquierda, modo enfoque, `F` mostrando lo posible al arrancar y
  preferencia desmarcada.
- En `file://` solo aparecen los errores esperados de CORS de los `fetch`
  externos; la app cae al onboarding.

## SPEC 26 — Mazo físico y mapa de gestos

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-26-mazo-fisico-gestos`
> **Spec:** [`specs/26-mazo-fisico-gestos.md`](specs/26-mazo-fisico-gestos.md)
> **Última actualización:** 2026-12-06

### Objetivo

Convertir el mazo en una pila con orientación por carta y reasignar los gestos:
abajo devuelve la última carta colocada, abajo-izquierda gira el mazo y
arriba-derecha lo restablece.

### Cambios

- [x] Añadir `faceUp` por carta y `deckIndex` de ejecución en `buildDeck`.
- [x] Eliminar `deckFaceUp`, el `faceUp` global y `outgoingFaceUp`.
- [x] Izquierda/derecha/barajado conservan la orientación; derecha entra desde
      la izquierda y no mueve la cima anterior durante el arrastre.
- [x] Colocar con la orientación de la carta; historial de colocaciones en los
      dos caminos.
- [x] Giro inferior izquierdo con `rotateY` y el intercambio en el canto.
- [x] Devolución abajo LIFO, descenso del stack, entrada desde arriba y
      `.settling`.
- [x] Restablecimiento superior derecho con confirmación y mazo/tirada
      actuales.
- [x] Temporizadores de respaldo de salida/entrada y guardias de
      `isIncoming`/`isTurningDeck`.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, este PLAN y notas en
      SPEC 02/04/05/06/07/14/17.

### Prueba manual

- [x] Doble toque persistente; izquierda/derecha conservan; la siguiente asoma
      con su propia orientación; mazo de una carta en `file://`.
- [x] Derecha: durante el arrastre la cima no se mueve ni descubre la
      siguiente; al soltar, la carta del fondo entra desde la izquierda.
- [x] Barajado: conserva la orientación de cada carta.
- [x] Arriba: coloca con su orientación; la nueva cima trae la suya; historial.
- [x] Abajo: devuelve la última colocada (LIFO), conserva su orientación y
      vacía la posición; sin cartas no hace nada.
- [x] Preview abajo: el stack desciende sin voltear la cima ni descubrir la
      siguiente; el semicírculo inferior se enciende.
- [x] Preview abajo-izquierda: el stack baja/inclina sin voltear ni descubrir;
      el cuadrante inferior izquierdo se enciende.
- [x] Giro: invierte el orden y voltea todas las cartas; la nueva cima es la
      del fondo, volteada; dos giros restauran; `rotateY`.
- [x] Restablecimiento superior derecho: orden original, dorsos y tirada
      vacía; conserva mazo/tirada activos y preferencias; confirma solo si hay
      estado.
- [x] Doble toque en una carta colocada: la voltea y la orientación persiste;
      si vuelve al mazo, se conserva.
- [x] Descripción inferior y carta siguiente leen el `faceUp` de su propia
      carta.
- [x] No quedan `deckFaceUp` ni un `faceUp` global; contrato JSON y
      persistencia sin cambios.
- [x] Documentación y notas de los specs revisados.
- [x] HTTP y `file://` sin errores de JavaScript; en `file://` solo los CORS
      esperados de los `fetch` externos.
- [x] `specs/.spec-config.yml` sin cambios.

### Verificación

- Automatizada con Playwright sobre HTTP (1000×800): doble toque persistente;
  izquierda/derecha con orientación propia; siguiente con su orientación;
  derecha con la cima quieta durante el arrastre y la del fondo entrando desde
  la izquierda después (x ≈ −1238 → −682 → 142 → 253); colocaciones con
  orientación; previews; devolución LIFO con la carta entrando desde arriba
  (`rect.y` ≈ −1046 a 90 ms); dos giros que restauran orden y orientaciones;
  reset con y sin confirmación.
- `file://`: onboarding de una carta; izquierda/derecha, abajo sin cartas y
  arranque sin JavaScript roto; solo los CORS esperados de los `fetch`
  externos.
- El navegador headless no pinta todas las transiciones CSS de la sesión; los
  estados inline, las posiciones y los datos finales se verificaron, y los
  temporizadores de respaldo cubren el caso de `transitionend` perdido.

## SPEC 27 — Copiar la lectura como Markdown

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-27-copiar-lectura`
> **Spec:** [`specs/27-copiar-lectura.md`](specs/27-copiar-lectura.md)
> **Última actualización:** 2026-12-06

### Objetivo

Copiar la lectura actual de la tirada al portapapeles como Markdown legible, con
un botón en la pantalla de tiradas y sin persistir nada.

### Cambios

- [x] Añadir `formatReadingDate`, `getPrimaryDescription` y
      `formatReadingMarkdown` como funciones puras.
- [x] Incluir título con fecha local, mazo y tirada con ids, todas las
      posiciones y la variante principal de cada descripción.
- [x] Copiar `description-alt` como `[Alternativa: ...]` y
      `description-extra` como `[Datos: ...]`.
- [x] Copiar cartas boca abajo como `(boca abajo, sin revelar)` y posiciones
      vacías como `—`; no copiar `description-inverted`.
- [x] Añadir `copyTextToClipboard` y `fallbackCopyToClipboard`.
- [x] Añadir `.spreads-actions`, el botón `📋 Copiar`, `placedCardCount`,
      `copyStatus` y el temporizador de 2,4 s.
- [x] Excluir `.copy-button` y `.spreads-actions` de `onPointerDown`.
- [x] Compactar los botones en pantallas estrechas.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] Sin cartas, el botón está deshabilitado.
- [x] Con una carta, copia y muestra `✓ Copiado`; vuelve a `📋 Copiar`.
- [x] El Markdown de la cruz celta incluye metadatos, `[Alternativa: ...]`,
      `[Datos: ...]`, posiciones vacías y la carta principal.
- [x] La carta boca abajo se copia sin nombre ni descripción.
- [x] No aparece la variante invertida.
- [x] El fallback copia cuando se fuerza el fallo de la API.
- [x] Arrastrar desde el botón no mueve el pan de la tirada.
- [x] Sin claves nuevas en `localStorage`.
- [x] Layout correcto a 320×568 y 390×844.
- [x] `file://` arranca con onboarding y copia la lectura; solo CORS esperados.
- [x] `specs/.spec-config.yml` sin cambios.

### Verificación

- Automatizada con Playwright sobre HTTP: el formateador con la cruz celta real
  genera título, mazo/tirada con ids, `[Alternativa: ...]`, `[Datos: ...]`,
  posiciones vacías y carta boca arriba; la carta boca abajo omite nombre y
  significado; `description-inverted` no aparece; el texto termina en un solo
  salto de línea.
- Botón: deshabilitado sin cartas; habilitado con una carta; clic real con
  `✓ Copiado` y vuelta a `📋 Copiar` a los ~2,4 s; estado accesible
  sincronizado.
- Fallback: se forzó el fallo de `navigator.clipboard.writeText` y el respaldo
  copió igualmente.
- Gestos: un arrastre sintético que nace en `.copy-button` no cambia `pan`.
- Sin claves en `localStorage`; layout comprobado a 320×568 y 390×844.
- `file://`: la lectura copiada desde el onboarding llegó como
  `# Lectura 2026-12-06 17:57`, mazo `VIRTUAL TAROT (onboarding)`, tirada
  `PRIMEROS PASOS (onboarding)` y `**Carta:** (boca abajo, sin revelar)`.

## SPEC 28 — Etiqueta de la variante actual

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-28-etiqueta-variante-actual`
> **Spec:** [`specs/28-etiqueta-variante-actual.md`](specs/28-etiqueta-variante-actual.md)
> **Última actualización:** 2026-12-06

### Objetivo

Mostrar la etiqueta de la variante actual en las zonas de descripción de carta y
posición, incluso cuando solo hay una.

### Cambios

- [x] Añadir `cardDescriptionCurrentLabel` y
      `positionDescriptionCurrentLabel` como valores derivados.
- [x] Exponerlos en el `return` de `setup()`.
- [x] Añadir `.description-current-label` en las dos zonas, entre la cabecera
      y el texto.
- [x] Estilar la etiqueta centrada, compacta y con `ellipsis`.
- [x] Mantener las flechas y etiquetas laterales solo con más de una variante.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] Carta con solo `description`: `Al derecho`, sin flechas.
- [x] Carta con `description-extra`: `Al derecho` → `Invertida` → `Datos`.
- [x] Posición con solo `description`: `Lectura principal`, sin flechas.
- [x] Posición con `description-alt`: `Lectura principal` ↔
      `Lectura alternativa`.
- [x] Carta boca abajo o sin descripción: sin panel ni etiqueta.
- [x] A 320×568 la etiqueta no desborda y los paneles siguen con scroll.
- [x] La copia Markdown no cambia.
- [x] Sin claves nuevas en `localStorage`.
- [x] `file://`: `Lectura principal` en la posición y `Al derecho` en la carta.
- [x] `specs/.spec-config.yml` sin cambios.

### Verificación

- Playwright sobre HTTP: etiqueta `Al derecho` en la carta, ciclo completo
  `Al derecho` → `Invertida` → `Datos`, `Lectura principal` ↔
  `Lectura alternativa` en la posición, y ausencia de flechas cuando solo hay
  una variante.
- A 320×568: etiqueta visible, sin desbordamiento y con el panel manteniendo su
  scroll.
- `file://`: confirmado manualmente con el onboarding; la posición muestra
  `Lectura principal` y la carta boca arriba `Al derecho`, sin errores de
  JavaScript distintos de los CORS esperados.
- La copia Markdown y la persistencia no se tocaron.

### Ajuste posterior

- [x] Ocultar en móvil (≤600 px) las etiquetas laterales de
      anterior/siguiente; las flechas y la etiqueta actual permanecen.

## SPEC 29 — Cartas invertidas

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-29-cartas-invertidas`
> **Spec:** [`specs/29-cartas-invertidas.md`](specs/29-cartas-invertidas.md)
> **Última actualización:** 2026-12-06

### Objetivo

Soportar cartas invertidas de forma opt-in, con la orientación como estado de
cada carta y el barajado como único punto de re-orientación del mazo, sin
alterar las lecturas ya formadas.

### Cambios

- [x] `reversed: false` en `buildDeck`; `isReversed` y `orientationOf` puros.
- [x] `reversedCards` booleano, por defecto `false`, validado, persistido y
      restaurado a `false`.
- [x] `applyDeckOrientation` en el barajado: solo cartas ocultas, al azar o al
      derecho; después Fisher-Yates. La tirada no se toca.
- [x] Render `.is-reversed` sin espejo en mazo, siguiente y cartas colocadas;
      180° extra en la mini-carta, incluidas las posiciones cruzadas.
- [x] Descripción inicial según orientación y watcher de `reversed`.
- [x] Markdown con `· Invertida` y `[Al derecho: …]`.
- [x] Checkbox «Barajar puede invertir» con ayuda en «Ajustes».
- [x] `hasGameStateToLose` incluye `reversed` y el mensaje de confirmación.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN actualizados.

### Prueba manual

- [x] Opción apagada: barajar no invierte ninguna carta.
- [x] Opción activada: barajar invierte solo cartas ocultas (33/78 en la prueba).
- [x] Boca arriba conserva su orientación al barajar; la tirada permanece vacía.
- [x] Colocar una carta invertida la copia con su orientación; desactivar la
      opción no la cambia; el gesto abajo la devuelve con la misma orientación.
- [x] Desactivar + barajar deja las ocultas al derecho; la boca arriba conserva
      `reversed`.
- [x] Checkbox persiste tras recargar; `restoreDefaults` lo deja en `false` y
      borra la clave.
- [x] Descripción: etiqueta «Invertida» y texto `description-inverted`.
- [x] Markdown: `· Invertida`, `[Al derecho: …]`, `[Datos: …]`; boca abajo oculta.
- [x] Render: matriz determinante +1; «THE FOOL» del revés sin espejo.
- [x] Posición cruzada: `rotate(90deg)` exterior + cara invertida, 270°.
- [x] Giro de mazo: un giro invierte orden y `faceUp` y conserva `reversed`;
      dos giros restauran todo.
- [x] Restablecer pide confirmación con una carta invertida y no la pide sin
      estado.
- [x] HTTP sin errores de JavaScript. `file://` revisado por código: no añade
      `fetch` ni rutas nuevas y el onboarding pasa por `buildDeck`.

### Verificación

- Playwright sobre HTTP: barajado con opción activada (33/78 invertidas),
  barajado con opción apagada (0 ocultas invertidas, 1 boca arriba conservada),
  descripción «Invertida», Markdown con referencia al derecho, checkbox y
  persistencia, `restoreDefaults`, giro doble y confirmación de restablecer.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola del navegador: 0 errores.
- `specs/.spec-config.yml` sin cambios.


## SPEC 30 — Retirar el atajo `F` y unificar el toggle de overlays

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-30-retirar-atajo-f`
> **Spec:** [`specs/30-retirar-atajo-f.md`](specs/30-retirar-atajo-f.md)
> **Última actualización:** 2026-12-07

### Objetivo

Dejar el toggle de overlays con un único comando y retirar la tecla `F` antes
de añadir el control por teclado (SPEC 31).

### Cambios

- [x] Borrar `onKeyDown` y su registro global de `keydown`.
- [x] Llamar a `toggleOverlays` desde el temporizador del tap del puntero,
      conservando la ventana de ~300 ms del doble toque.
- [x] Retirar `toggleSpreadStripRevealed` y dejar `spreadStripRevealed` como
      pestillo de un solo sentido.
- [x] Anunciar el cambio desde el tap del puntero con `overlayStatus`.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, este PLAN y las
      notas de SPEC 23 y SPEC 25.

### Prueba manual

- [x] `F` no hace nada en ninguna pantalla.
- [x] Arranque con franja y descripciones ocultas.
- [x] Tap del puntero: revela; otro tap oculta; la descripción solo aparece con
      la cima boca arriba.
- [x] Doble toque en el puntero voltea sin alternar los overlays.
- [x] Doble toque en la franja visible abre la tirada.
- [x] Ocultar en la tirada y volver al mazo: el tap recupera la visibilidad.
- [x] Ocultar en el mazo y pasar a la tirada: las descripciones siguen ocultas.
- [x] `spreadStripRevealed` no vuelve a `false` en la sesión.

### Verificación

- Playwright sobre HTTP: estados de `overlaysHidden` y de la franja tras cada
  tap, doble toque en el puntero y en la franja, ocultar en la tirada y
  recuperar en el mazo, descripción condicionada a la cima boca arriba.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola del navegador: 0 errores.
- `tarot:settings:v1` y `specs/.spec-config.yml` sin cambios.


## SPEC 31 — Control por teclado

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-31-control-por-teclado`
> **Spec:** [`specs/31-control-por-teclado.md`](specs/31-control-por-teclado.md)
> **Última actualización:** 2026-12-07

### Objetivo

Operar el mazo y la tirada con el teclado mediante una capa de comandos
compartida con los gestos, con `S` como el tap de overlays y un cursor de
posición en la tirada.

### Cambios

- [x] Extraer las acciones de carta del gesto: `placeTopCard`,
      `advanceDeckAnimated`, `bringBottomAnimated` y `recallLastPlaced`.
- [x] Añadir `KEYMAPS`, `commands`, `isDeckBusy`, `dispatch`, la ranura única de
      intención y `onKeyDown`; `restartGame` vacía la ranura.
- [x] `S` en ambas pantallas sobre `toggleOverlays`, sin alias.
- [x] Cursor de tirada sobre `selectedPosition`: números 1–10, `N`/`P`,
      flechas y `Enter`/`Espacio`.
- [x] `B` para barajar y `Ctrl`/`Cmd`+`C` para copiar.
- [x] Reflejo del atajo, último comando en la franja de debug y ayuda generada
      desde `KEYMAPS` en «Ajustes» con `?`/`F1`.
- [x] Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] Las teclas del mazo equivalen a sus gestos; las flechas a `W`/`A`/`D`/`X`.
- [x] `event.repeat`, modificadores y campos editables ignorados; `Esc` cierra
      el administrador.
- [x] `S` alterna overlays y coincide con el tap del puntero.
- [x] `B` baraja con ciclo visual y respeta «Barajar puede invertir».
- [x] Los números 1–10 solo seleccionan; `N`/`P` y flechas con vuelta.
- [x] `Enter`/`Espacio` colocan o voltean y dejan la posición al frente.
- [x] La descripción superior sigue al cursor; con overlays ocultos no aparece.
- [x] `Ctrl`/`Cmd`+`C` copia con cartas, respeta el texto seleccionado y no
      copia sin cartas.
- [x] Un comando repetido se ejecuta una vez al quedar libre; los destructivos
      se descartan.
- [x] La ayuda se genera desde `KEYMAPS` y se abre con `?`/`F1`; la esquina o
      el lado se iluminan con el atajo.

### Verificación

- Playwright sobre HTTP: navegación y acciones del mazo, cola y descartes,
  `S` frente al tap, barajado con y sin inversión, cursor con números,
  flechas y `Enter`/`Espacio`, copia con y sin selección, ayuda y reflejo del
  atajo.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola del navegador: 0 errores.
- `tarot:settings:v1` y `specs/.spec-config.yml` sin cambios.


## SPEC 32 — Pulido del control por teclado

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-32-pulido-del-teclado`
> **Spec:** [`specs/32-pulido-del-teclado.md`](specs/32-pulido-del-teclado.md)
> **Última actualización:** 2026-12-07

### Objetivo

Completar el teclado con el volteo de la cima y la inversión de las flechas
verticales, y hacer visible la posición seleccionada de la tirada.

### Cambios

- [x] `Enter`, `NumpadEnter` y `Espacio` voltean la cima (`flipTopCard`).
- [x] `↑` siguiente y `↓` anterior; `←`/`→`, `N`/`P` sin cambios.
- [x] Anillo ámbar en `.slot.selected`, con variante para posiciones giradas
      (`.crossed.selected::before`).
- [x] `Enter`/`Espacio` cedidos a botones y enlaces enfocados; `blur()` del
      foco que queda en una pantalla oculta.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, este PLAN y la nota de SPEC 31.

### Prueba manual

- [x] `Enter`/`Espacio`/`NumpadEnter` voltean; no durante animaciones; sin
      scroll ni cambio de overlays.
- [x] El doble toque sigue volteando y el tap pendiente se cancela.
- [x] `↑` sube el número con vuelta y `↓` lo baja; `←`/`→`/`N`/`P` igual.
- [x] Anillo visible con hueco vacío y con carta, vertical y girada; `z-index: 5`.
- [x] Botones enfocados (Admin, Copiar, Volver) responden a `Enter`/`Espacio` y
      los atajos vuelven tras cambiar de pantalla.
- [x] La ayuda lista `Enter / Espacio — Voltear la cima`.

### Verificación

- Playwright sobre HTTP: volteo, guard durante animación, limpieza del tap,
  flechas con vuelta, anillo (estilos computados en las cuatro combinaciones),
  botones enfocados y recuperación de los atajos.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola del navegador: 0 errores (solo el 404 de `favicon.ico`).
- `tarot:settings:v1` y `specs/.spec-config.yml` sin cambios.


## SPEC 33 — Mostrar con `S` y ocultar con `Esc`

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-33-mostrar-y-ocultar`
> **Spec:** [`specs/33-mostrar-y-ocultar.md`](specs/33-mostrar-y-ocultar.md)
> **Última actualización:** 2026-12-07

### Objetivo

Convertir `S` en «mostrar» y `Esc` en «ocultar», con una jerarquía de `Esc`
que cierra primero las descripciones y después vuelve al mazo.

### Cambios

- [x] `showOverlays` idempotente para `S`; `KeyS` y la etiqueta de ayuda.
- [x] `hideOverlays` idempotente para `Esc`.
- [x] `spreadsOverlaysVisible` por textos renderizados.
- [x] Jerarquía de `Esc`: admin, descripciones de la tirada, mazo.
- [x] Ayuda, `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, este PLAN y SPEC 31.

### Prueba manual

- [x] `S` muestra; otra pulsación no oculta.
- [x] `Esc` oculta en el mazo; con todo oculto no hace nada.
- [x] Tirada sin selección: `Esc` vuelve al mazo a la primera.
- [x] Tirada con selección: primer `Esc` oculta; segundo vuelve.
- [x] Con las preferencias de descripción apagadas, `S` no muestra nada y
      `Esc` vuelve.
- [x] `Esc` en el administrador lo cierra.
- [x] El tap del puntero y el fondo de la tirada siguen alternando.
- [x] La ayuda describe mostrar/ocultar y la jerarquía.

### Verificación

- Playwright sobre HTTP: mostrar idempotente, ocultar con `Esc`, jerarquía de
  capas, preferencias apagadas, administrador y taps.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola del navegador: 0 errores (solo el 404 de `favicon.ico`).
- `tarot:settings:v1` y `specs/.spec-config.yml` sin cambios.

## SPEC 34 — Fuente única del mapa de zonas y reasignación de esquinas

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-34-esquinas-y-fuente-unica-de-gestos`
> **Spec:** [`specs/34-esquinas-y-fuente-unica-de-gestos.md`](specs/34-esquinas-y-fuente-unica-de-gestos.md)
> **Última actualización:** 2026-12-07

### Objetivo

Una sola tabla zona→comando y esquinas reasignadas: administrador arriba a la
derecha (donde está su botón), reset abajo a la izquierda (la menos accesible) y
volteo del mazo abajo a la derecha (la más accesible y reversible).

### Cambios

- [x] `ZONE_COMMANDS` y `KEY_GRID`; `DECK_KEYMAP` y `KEY_FEEDBACK` derivados.
- [x] `gestureCommand` y `stackTransform` por comando (no por esquina literal).
- [x] El `pointerup` despacha por la tabla con `dispatch(..., { flash: false })`.
- [x] Esquinas: superior derecha admin, inferior derecha volteo, inferior
      izquierda reset; superior izquierda sin cambios.
- [x] Teclado: `E` admin en mazo y tirada, `C` volteo y `Z` reset solo en el
      mazo; se retira `C` de la tirada; `Ctrl`/`Cmd`+`C` intacto.
- [x] Feedback: cuadrantes y semicírculos solo en el mazo; en la tirada `E`
      enciende «⚙ Admin» (`FLASH_MS`, `COMMAND_BUTTONS`).
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, este PLAN y las referencias
      adelantadas de SPEC 32/33 (el barajado sostenido pasa a SPEC 36).

### Prueba manual

- [x] Las cuatro esquinas y los cuatro lados, por gesto y por tecla.
- [x] El preview de arrastre sigue al volteo (inferior derecha) y la esquina
      del reset (inferior izquierda) no desplaza el mazo.
- [x] El reset confirma solo con estado; cancelar no cambia nada y confirmar
      restaura el orden sin tocar preferencias.
- [x] `C` no hace nada en la tirada y `Ctrl`/`Cmd`+`C` sigue copiando.
- [x] La ayuda de «Ajustes» se regenera con el mapa nuevo.
- [x] `file://` arranca con el fixture `onboarding` y sin errores de JS.

### Verificación

- Playwright sobre HTTP: esquinas y lados con gesto real, teclas `E`/`C`/`Z`,
  destellos por pantalla (zona en el mazo, botón en la tirada), preview del
  stack, confirmación del reset y ayuda generada.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola del navegador: 0 errores (solo el 404 de `favicon.ico`).
- Chromium headless sobre `file://`: fixture `onboarding` renderizado
  (`VIRTUAL TAROT` / `QUIEN SOY`) y sin errores de JS de la app.
- `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` sin
  cambios.

## SPEC 35 — Tonos del feedback por comando

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-35-tonos-del-feedback`
> **Spec:** [`specs/35-tonos-del-feedback.md`](specs/35-tonos-del-feedback.md)
> **Última actualización:** 2026-12-07

### Objetivo

Que el cuadrante, el semicírculo y el destello del botón identifiquen el grupo
semántico del comando con un color, colgado del comando y definido en tokens
fáciles de experimentar.

### Cambios

- [x] Tokens `--tone-*-bg` / `--tone-*-glow` en `:root` y clases `.tone-*` que
      solo los asignan; la regla base de zonas usa las variables con respaldo
      dorado.
- [x] `COMMAND_TONES`, `toneOf` y `zoneTone` (el tono depende del comando, no de
      la zona).
- [x] `litCorner` / `litSide` con `{ zone, tone }`; `flashZone(zone, tone)` y
      `flashFeedback` con el tono del comando.
- [x] `zoneClass` para las 8 zonas y `adminButtonClass` para «⚙ Admin».
- [x] Puntos `.key-tone` en la ayuda: 8 filas del mazo + `E` en la tirada.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] Cada tecla de zona enciende su cuadrante o semicírculo con el tono de su
      grupo (8/8).
- [x] El gesto y la tecla del mismo comando comparten tono.
- [x] `E` en el mazo enciende arriba-derecha en turquesa; `E` en la tirada
      destella el botón turquesa sin iluminar zonas.
- [x] Reset rojo abajo-izquierda, volteo dorado abajo-derecha, tirada morada.
- [x] La ayuda muestra los puntos y no los muestra en filas sin tono.
- [x] El puntero agarrado y el círculo de barajado siguen dorados.
- [x] Captura a 390×844 con carta boca arriba y panel de descripción: los cuatro
      tonos se distinguen; el rojo y el dorado sobre el panel no tapan el texto.
- [x] Cambiar solo los tokens de `:root` cambia los colores sin tocar
      componentes.

### Verificación

- Playwright sobre HTTP: 8 teclas con su clase y color computado, gestos ↙ y ↗,
  botón `flash tone-admin`, 9 puntos de ayuda y ausencia de zonas en la tirada.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Captura móvil 390×844 (`/tmp/opencode/spec35-paleta-movil.png`) con el estado
  real (carta boca arriba, franja y descripción visibles) y los cuatro tonos
  encendidos.
- Chromium headless sobre `file://`: fixture `onboarding` renderizado y sin
  errores de JS de la app.
- Consola: solo el 404 de `favicon.ico`.
- `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` sin
  cambios.

## SPEC 37 — Superficies por pantalla

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-37-superficies-por-pantalla`
> **Spec:** [`specs/37-superficies-por-pantalla.md`](specs/37-superficies-por-pantalla.md)
> **Última actualización:** 2026-12-07

### Objetivo

Tirada morada y administrador cian con un degradado radial centrado que termina
en la base neutra; mazo neutro; dorso de la carta neutro; todo en tokens.

### Cambios

- [x] `--surface-base`, `--surface-deck`, `--surface-spreads` y
      `--surface-admin` en `:root`.
- [x] `body, html` usa `--surface-deck` plano.
- [x] `.spreads-screen` y `.admin-screen` usan sus degradados centrados,
      terminando en `--surface-base`.
- [x] Dorso neutro en `.card .back`, en la carta colocada y en la miniatura de
      la franja; la imagen del dorso no cambia.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] El mazo sigue plano y neutro, sin degradado.
- [x] La tirada se ve morada y el admin cian, ambos centrados y fundidos en la
      base; sin negro puro.
- [x] El dorso del mazo, el de la carta colocada y el de la miniatura son
      neutros; ya no queda azul en el archivo.
- [x] Los paneles y textos siguen legibles sobre las superficies teñidas.
- [x] Los tonos de feedback y la ayuda no cambian.

### Verificación

- Playwright sobre HTTP: valores computados de las tres superficies y de los
  tres dorsos.
- Capturas 390×844: `/tmp/opencode/s37-deck.png`,
  `/tmp/opencode/s37-spreads-back.png`, además de las de la tirada y el admin.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola: solo el 404 de `favicon.ico`.
- `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` sin
  cambios.

## SPEC 38 — Halo de la posición seleccionada boca arriba

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-38-halo-seleccion-boca-arriba`
> **Spec:** [`specs/38-halo-seleccion-boca-arriba.md`](specs/38-halo-seleccion-boca-arriba.md)
> **Última actualización:** 2026-12-07

### Objetivo

Reforzar el anillo de la posición seleccionada cuando su carta está boca
arriba, para que se distinga sobre la cara clara, sin tocar los estados vacío
ni boca abajo.

### Cambios

- [x] Clase `card-face-up` en el `.slot` de la tirada, derivada de
      `position.card?.faceUp`.
- [x] Regla `.slot.selected.card-face-up:not(.crossed)` con separador oscuro,
      anillo ámbar de 5 px y halo de 30 px.
- [x] La misma regla para la posición girada sobre
      `.crossed.selected.card-face-up::before`, excluyendo la caja vertical
      invisible.
- [x] Spec corregida con `:not(.crossed)` y `README.md`, `AGENTS.md`,
      `KNOWLEDGE.md` y este PLAN.

### Prueba manual

- [x] Vacío seleccionado: idéntico a SPEC 32.
- [x] Boca abajo seleccionado: idéntico a SPEC 32.
- [x] Boca arriba seleccionado: separador oscuro, anillo ámbar reforzado y
      halo mayor; el ámbar no toca el crema.
- [x] Girada boca arriba: el anillo reforzado va sobre el contorno acostado y
      la caja vertical sigue invisible.
- [x] Al voltear la carta colocada, el anillo cambia entre normal y reforzado.
- [x] La posición activa blanca y el `z-index: 5` no cambian.

### Verificación

- Playwright sobre HTTP: clases y valores computados de los cuatro casos.
- Capturas 390×844 de las cuatro variantes.
- `node --check` sobre el script de la app: sin errores de sintaxis.
- Consola: solo el 404 de `favicon.ico`.
- `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` sin
  cambios.

## SPEC 49 — Mazo en cuadrícula y franja al colocar

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-49-mazo-en-cuadricula`
> **Spec:** [`specs/49-mazo-en-cuadricula.md`](specs/49-mazo-en-cuadricula.md)
> **Última actualización:** 2026-12-14

### Objetivo

Dar al mazo una presentación en cuadrícula accesible desde la esquina inferior
izquierda para localizar y voltear cartas, revelando la franja al colocar una
carta cuando las preferencias lo permitan.

### Cambios

- [x] `core/deck-grid.js` puro: tamaño 4/9, páginas, clamp, cartas con
      `deckIndex`, página por índice y ventana de montaje.
- [x] `ui/deck-grid-session.js`: página, tamaño, selección, scroll sync,
      resize que conserva el primer índice visible y `reset()`.
- [x] Catálogo: `openDeckGrid` en `bottom-left` (tono `deck`, `KeyZ`),
      comandos de selección, página y `flipGridCard`; `resetDeckAndSpread`
      fuera del catálogo y `resetGame()` solo para la ayuda.
- [x] Pantalla `deckGrid` en `screenStack`, `KEYMAPS`, higiene de foco, `Esc`,
      `Q` y botón «← Mazo».
- [x] `index.html` + `styles/grid.css`: páginas 2×2/3×3, scroll-snap vertical,
      indicador de página, miniaturas solo en la ventana montada.
- [x] Doble toque/click con `grid-tap` y cancelación por 10 px; el toque simple
      no hace nada.
- [x] `revealOnPlacement()` en `overlays-session.js` respetando
      `showSpreadStrip`, llamado tras colocar de verdad en `placeTopCard`.
- [x] Ayuda derivada (tabla y gesto nuevos, diagrama QWERTY con `Z` en tono
      `deck`, glosario con «Cuadrícula») y documentación actualizada.

### Prueba manual

- [x] `Z` y abajo-izquierda abren el grid; `Q` y arriba-izquierda siguen
      abriendo la tirada.
- [x] Abajo-izquierda ya no reinicia; «⟲ Reiniciar» de la ayuda conserva
      confirmación y vuelve al mazo.
- [x] Grid: solo cartas restantes, orden actual, dorso/cara/invertida, página 0
      al reabrir.
- [x] 4 cartas hasta 600 px y 9 desde 601 px; scroll con snap y solo páginas
      adyacentes montadas.
- [x] Doble toque/click voltea solo `faceUp`; `reversed` y el orden no cambian.
- [x] Flechas, `Enter`/`Espacio`, `PageUp`/`PageDown`, `Esc`, `Q` y «← Mazo».
- [x] Colocar con gesto arriba o `ArrowUp` revela la franja con la preferencia
      activa, incluso en modo enfoque; con la preferencia apagada no cambia.
- [x] Ayuda, guía y documentación reflejan el nuevo mapa y el grid.
- [x] Recargar no persiste página ni presentación; `tarot:settings:v1` sin
      cambios.

### Verificación automática

- `npm test`: 191 pruebas en verde (incluye `deck-grid.test.js`,
  `deck-grid-session.test.js`, catálogo, `overlays-session.test.js` y
  contratos de CSS).
- `node --check public/js/app.js`: sin errores.
- Chromium por CDP sobre HTTP: 13 comprobaciones de aceptación (Q/Z, gesto
  abajo-izquierda, 4/9 cartas, snap, páginas montadas, doble click, teclado,
  reapertura en página 0, revelado de franja con preferencia activa/apagada,
  ayuda y reinicio con confirmación) y arrastre dentro del grid sin cambios de
  orden ni de `faceUp`.

## SPEC 50 — Selección, carta ampliada y corte

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-50-seleccion-ampliada-y-corte`
> **Spec:** [`specs/50-seleccion-ampliada-y-corte.md`](specs/50-seleccion-ampliada-y-corte.md)
> **Última actualización:** 2026-12-15

### Objetivo

Completar la interacción de la cuadrícula con selección, volteo, carta ampliada
y corte en la carta seleccionada, y hacer que el toque sobre la carta del mazo
alterne los mismos overlays que el puntero.

### Cambios

- [x] `core/deck-grid.js`: `cutDeckAt` (rotación pura sin mutar; índice
      inválido devuelve copia), `resolveGridTap` (select/flip/expand) y
      `wrapDeckIndex` (recorrido circular).
- [x] `ui/deck-grid-session.js`: `isExpanded`, `expandedDeckIndex`,
      `expandSelectedCard` (solo boca arriba), `collapseExpanded` y
      `moveExpanded`; limpieza en `reset()` y al menguar el mazo.
- [x] `core/tap-detector.js`: `onDouble` recibe el contexto del primer toque,
      conservando los callbacks existentes.
- [x] Catálogo y mapas: `cutDeckAtSelected` (`KeyK` en grid y ampliada),
      `expandPreviousCard`, `expandNextCard`, `toggleExpandedOverlays`,
      `openDeckScreen` con `KeyQ` en las tres pantallas y
      `keymapDeckGridExpanded`.
- [x] `app.js`: selección inmediata, toque simple/doble con `resolveGridTap`,
      ampliada abierta/cerrada, navegación circular, `Esc` por capas, `Q` al
      mazo, `gridExpandedCard` y `canCutGrid`.
- [x] Corte: handler `cutDeckAtSelected`, botón «Cortar» con el mismo estado
      que `K`, selección 0, página 0, scroll arriba y ampliada conservada.
- [x] `index.html` + `styles/grid.css`: capa local opaca `.grid-expanded`,
      carta ampliada con arte final y miniatura como marcador, cabecera por
      encima y `touch-action: manipulation`; descripción global reutilizada.
- [x] Overlays y mazo: `hideOverlays()` al abrir la ampliada, toggle
      compartido con revelado del pestillo desde `deckGrid`, descripción de la
      carta ampliada y tap simple sobre `'pointer'` o `'card'` en el mazo.
- [x] Ayuda derivada: tabla «Carta ampliada», texto de `Esc` y glosario de doce
      términos; `README.md`, `guia.html`, `AGENTS.md`, `KNOWLEDGE.md` y este
      PLAN actualizados.

### Prueba manual y de navegador

- [x] Toque en carta no seleccionada la selecciona al instante; en la
      seleccionada voltea tras la ventana de doble toque.
- [x] Doble toque en seleccionada boca arriba abre la ampliada sin voltear; en
      no seleccionada o boca abajo equivale a un toque simple.
- [x] Ampliada: capa opaca, arte final + miniatura, `faceUp`/`reversed` (`R` en
      el mazo) e `imageFit: contain` (marseille).
- [x] Descripción: arranca oculta al abrir; toque/`Enter`/`Espacio`/`S` la
      alternan; flechas del panel ciclan sin navegar cartas; boca abajo no
      muestra descripción.
- [x] Navegación circular con flechas y `PageUp`/`PageDown`; selección y página
      acompañan y se conservan al cerrar con doble toque o `Esc`.
- [x] `Q` en la ampliada vuelve directo al mazo; segundo `Esc` cierra el grid.
- [x] «Cortar» y `K`: deshabilitados sin selección, con una carta o en la cima;
      carta del medio a la cima, anteriores al fondo en orden, `faceUp`
      conservado, selección 0, página 0, scroll arriba y tirada intacta.
- [x] Corte en la ampliada: sigue abierta con la misma carta en el índice 0 y el
      botón se deshabilita.
- [x] Mazo: tap simple sobre la carta alterna los mismos overlays que el puntero
      respetando preferencias; doble toque sobre la carta sigue volteando.
- [x] Recarga tras ampliar/cortar arranca en el mazo; `tarot:settings:v1` sin
      cambios y sin claves nuevas.
- [x] Ayuda: tabla «Carta ampliada», `K`/«Cortar», `Q`, `Esc` y glosario.

### Verificación automática

- `npm test`: 207 pruebas en verde (`deck-grid`, `deck-grid-session`,
  `tap-detector`, `command-catalog`, `overlays-session`, `styles` incluidos).
- `node --check public/js/app.js`: sin errores.
- Chromium por CDP sobre HTTP: 12 comprobaciones de aceptación (toques,
  ampliada, descripción, navegación circular, capas de `Esc`/`Q`, corte con
  tecla/botón/ampliada, tirada intacta, sin persistencia nueva, tap de carta
  del mazo con preferencias, visibilidad compartida al volver al mazo,
  `contain`/`reversed` y ayuda), sin excepciones ni errores de consola.

## SPEC 51 — Pulido de la pantalla de administración

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-51-pulido-administrador`
> **Spec:** [`specs/51-pulido-administrador.md`](specs/51-pulido-administrador.md)
> **Última actualización:** 2026-12-29

### Objetivo

Quitar el botón de ayuda redundante de la cabecera del administrador, añadir un
título de pantalla con foco y hacer que la acción de activar un mazo o una
tirada se distinga claramente de las opciones de la lista.

### Cambios

- [x] `index.html`: retirado «? Ayuda» de `.admin-tabs-row` y añadido el
      `<h1 id="admin-title" ref="adminTitleRef" class="app-screen-title"
      tabindex="-1">Administrador</h1>`.
- [x] `screens.css` / `help.css`: `.app-screen-title` compartido y eliminada
      `.help-title`; la ayuda conserva su `<h1>` con `id="help-title"`.
- [x] `app.js`: `adminTitleRef` expuesto y foco del título en la rama `admin`
      de `watch(activeScreen)`, sin pisar el foco que `closeHelp` devuelve al
      control de origen cuando se vuelve a Ajustes.
- [x] `admin.css`: `.admin-action` relleno dorado con texto oscuro y negrita;
      `.admin-row.selected` con anillo/tinte neutro; `.admin-action.danger`
      sobrescribe el color; nueva `.admin-secondary` para «Ver guía y atajos»;
      estado deshabilitado legible.
- [x] `tests/styles.test.js`: contrato de `.app-screen-title` única en
      `screens.css`, ausencia de `.help-title` y ausencia de `.help-button` en
      la pantalla de administración.
- [x] Documentación: `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este `PLAN.md`.

### Verificación automática

- `npm test`: 208 pruebas en verde.
- `node --check public/js/app.js`: sin errores.

### Prueba manual

- [x] Título «Administrador» con foco al entrar (sin anillo) y sin «? Ayuda»
      en la cabecera; «← Ayuda» vuelve a la ayuda y «Ver guía y atajos»,
      `?`/`F1` y `Esc` mantienen sus capas.
- [x] Al cerrar la ayuda desde Ajustes, el foco vuelve al botón «Ver guía y
      atajos» (con «← Admin» y con `Esc`).
- [x] Mazos y Tiradas: la fila seleccionada usa anillo/tinte neutro, el
      distintivo `ACTIVO`/`ACTIVA` conserva el dorado y solo «Usar este mazo»
      y «Usar esta tirada» se pintan como botones rellenos dorados con texto
      oscuro; deshabilitado atenuado sin relleno, `.danger` legible y «Ver guía
      y atajos» secundario.
- [x] Seleccionar una fila solo cambia la vista previa JSON; «Cargar por id»
      registra y selecciona sin activar; con cartas colocadas cancelar la
      confirmación no cambia nada y aceptar reinicia y persiste.
- [x] `localStorage` solo contiene `tarot:settings:v1`, sin claves nuevas.
- [x] Revisión visual en escritorio (1280×900) y móvil (390×844).

### Verificación de navegador

- Chromium por CDP sobre HTTP: apertura de ayuda y administrador desde ayuda,
  tiradas y `?`/`F1`; foco del título; capas de `Esc`; foco de retorno desde
  Ajustes; estilos computados de filas, acción principal, deshabilitado,
  secundaria, destructiva y distintivo; activación y carga por id de mazos y
  tiradas; confirmación con cartas colocadas (cancelar y aceptar); persistencia
  y ausencia de errores de consola.

## SPEC 52 — Terminología «baraja» en la interfaz

> **Estado:** Implementado · verificación final completada
> **Rama:** `spec-52-terminologia-baraja`
> **Spec:** [`specs/52-terminologia-baraja.md`](specs/52-terminologia-baraja.md)
> **Última actualización:** 2026-12-31

### Objetivo

Sustituir el término visible «mazo»/«Mazos» por «baraja»/«Barajas» en toda la
interfaz, sus mensajes, la ayuda, la guía, la copia de lectura y las
descripciones de datos, sin cambiar identificadores, contratos ni comportamiento.

### Cambios

- [x] `public/index.html`: botones «← Baraja», pestaña y encabezado «Barajas»,
      acción «Usar esta baraja», nota de restauración, estado vacío de la
      cuadrícula, `<caption>Baraja</caption>`, isla de onboarding y comentarios.
- [x] `public/js/app.js`: `backLabel.deck`, confirmaciones, errores inline y
      avisos de carga, fila global de `Esc` y glosario con el término `Baraja`.
- [x] `public/js/core/command-catalog.js`: etiquetas de volver, giro y corte
      con «baraja» (la ayuda derivada las hereda).
- [x] `public/js/core/reading.js`: cabecera Markdown `- **Baraja:**`.
- [x] `public/js/core/deck-contract.js`: `la baraja debe ser un objeto` y
      `Baraja inválida:`.
- [x] `public/js/ui/resources.js`: `noun: 'baraja'`, plantillas con artículo
      femenino y error de onboarding `Error en la ${kind.noun} de onboarding:`.
- [x] `public/guia.html`, `public/decks/rws/deck.json`,
      `public/decks/marseille/deck.json` y la descripción de onboarding.
- [x] Comentarios vigentes de `public/js/` y `public/styles/`.
- [x] Pruebas actualizadas de lectura, contrato de baraja y cargador de
      recursos; títulos de prueba de otros módulos alineados.
- [x] Documentación: `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y este `PLAN.md`.

### Verificación automática

- `npm test`: 208 pruebas en verde.
- `node --check public/js/app.js` y `node --check` sobre
  `public/js/core/*.js` y `public/js/ui/*.js`: sin errores.
- JSON válido en `rws`, `marseille`, `french` y `celtic-cross`.
- `grep` de `mazo`/`Mazo` en `public/`: sin coincidencias; los identificadores
  `deck`, las claves JSON, las rutas, los ids y `tarot:settings:v1` no cambian.

## SPEC 53 — Landing page de Virtual Tarot

> **Estado:** Implementado en rama · verificación local completada · despliegue pendiente
> **Rama:** `spec-53-landing-page`
> **Spec:** [`specs/53-landing-page.md`](specs/53-landing-page.md)
> **Última actualización:** 2027-01-01

### Objetivo

Publicar en GitHub Pages una landing estática en la raíz del sitio que presenta
Virtual Tarot y enlaza a la app montada en `/app/`, con HTML y CSS puros, sin
JavaScript ni build de la app.

### Cambios

- [x] `landing/index.html`: página única en español con hero, muestra de cartas
      reales de `rws`, rasgos, «Cómo se juega», pie con repo, créditos y
      privacidad; metadatos SEO/OG/Twitter con la URL del proyecto.
- [x] `landing/landing.css`: hoja propia responsive sin declarar `--z-*`,
      `--tone-*` ni `--surface-*`; animaciones solo con
      `prefers-reduced-motion: no-preference`; foco visible.
- [x] `landing/favicon.svg`, `landing/robots.txt`, `landing/sitemap.xml` y
      `landing/assets/og.png` (1200×630, 128.966 B, generada offline con PIL).
- [x] `scripts/build-site.mjs`: `composeSite({ root, outDir })` y
      `CARD_IMAGES`; `_site/` con la landing en la raíz, `public/` en `app/`,
      `tokens.css` y `assets/cards/`.
- [x] `package.json` (`site:build`, `site:serve`) y `.gitignore` (`_site/`).
- [x] `.github/workflows/pages.yml`: `npm test`, `npm run site:build`,
      artefacto y despliegue en Pages en `push` a `main` o `workflow_dispatch`.
- [x] `tests/build-site.test.js` y `tests/landing.test.js`.
- [x] Documentación: `AGENTS.md`, `KNOWLEDGE.md` y este `PLAN.md`; `public/`
      sin cambios.

### Verificación automática

- `npm test`: 226 pruebas en verde (18 nuevas).
- `npm run site:build`: `_site/` con la landing en la raíz y `app/` idéntica a
  `public/`; todas las rutas HTTP de la landing y de `/app/` responden 200.
- Verificación de navegador (Chromium por CDP sobre `http://localhost:8123/`):
  - 1280×900, 768×900 y 320×720 (viewport emulado): sin scroll horizontal
    (320: `scrollWidth` 320, `clientWidth` 320), un solo `<h1>`, sin
    `<script>`, las cuatro imágenes cargadas, 8 peticiones locales 200, sin
    peticiones externas ni errores de consola.
  - `prefers-reduced-motion: reduce`: `transition-duration: 0s`,
    `animation-name: none`, `scroll-behavior: auto`; con `no-preference`:
    transición de 0.25 s y scroll suave.
  - `/app/` arranca con `rws` y `celtic-cross` (200 en
    `app/decks/rws/deck.json`, `app/spreads/celtic-cross.json` y arte relativo
    bajo `/app/`); único 404, `/favicon.ico` (preexistente: la app no declara
    icono).

### Verificación pendiente (requiere push y Pages)

- [ ] Activar Settings → Pages → Source = «GitHub Actions».
- [ ] Hacer push/merge a `main` y comprobar
      `https://akobashikawa.github.io/tarot-app/`, `/app/` y
      `/app/guia.html` en producción.
- [ ] Tras verificar, marcar el criterio de despliegue de la spec y cambiar su
      estado a Implementado.

## SPEC 54 — Repositorio y licencia MIT en la ayuda

> **Estado:** Implementado · verificación completada
> **Rama:** `spec-54-ayuda-repositorio-mit`
> **Spec:** [`specs/54-ayuda-repositorio-mit.md`](specs/54-ayuda-repositorio-mit.md)
> **Última actualización:** 2027-01-01

### Objetivo

Añadir al final de la ayuda un enlace al repositorio en GitHub con la mención
de la licencia MIT, publicar el archivo `LICENSE` y extender esa referencia a
la landing, la guía y el README.

### Cambios

- [x] `LICENSE`: texto MIT con `Copyright (c) 2027 akobashikawa`.
- [x] `public/js/app.js`: `REPO_URL` junto a `DOCS_URL` y `repoUrl: REPO_URL`
      en el `setup()`.
- [x] `public/index.html`: bloque `.help-repo` al final de la ayuda, tras
      `.help-doc`, con «Código en GitHub» (`:href="repoUrl"`, pestaña nueva,
      `rel="noopener noreferrer"`) y «Licencia MIT».
- [x] `public/styles/help.css`: `.help-repo` y `.help-repo-license`; el
      enlace reutiliza `.help-doc-link`.
- [x] `landing/index.html`: pie con «Código en GitHub · Licencia MIT».
- [x] `public/guia.html`: párrafo final con enlace a GitHub y «Licencia MIT».
- [x] `README.md`: nota en «Ayuda» y sección «Licencia».
- [x] `tests/help.test.js`.
- [x] Documentación: `AGENTS.md`, `KNOWLEDGE.md` y este `PLAN.md`.

### Verificación automática

- `npm test`: 231 pruebas en verde (5 nuevas).
- `node --check public/js/app.js`: sin errores.

### Prueba manual

- [x] La ayuda muestra al final «Código en GitHub» y «Licencia MIT» debajo de
      «Leer la guía completa»; el enlace abre el repositorio en pestaña nueva.
- [x] La ayuda se sigue cerrando con `Esc`, `?`, `F1`, `E` y el botón de volver.
- [x] Landing y guía muestran la referencia al repositorio y la licencia MIT.

## SPEC 55 — Dependencias de pruebas en el workflow de Pages

> **Estado:** Implementado en rama · pendiente de merge y activación de Pages
> **Rama:** `spec-55-pages-ci`
> **Spec:** [`specs/55-pages-ci.md`](specs/55-pages-ci.md)
> **Última actualización:** 2027-01-01

### Objetivo

Ejecutar `npm ci` en el workflow de GitHub Pages antes de `npm test` para que
las pruebas que importan Vue pasen en CI y el sitio pueda publicarse.

### Diagnóstico

- Los dos primeros runs del workflow de Pages (`53179691023` y `53181165083`)
  fallaron en el paso «Ejecutar pruebas» y no llegaron a componer ni desplegar.
- Causa: ocho pruebas de UI importan `vue` desde `node_modules`, que no se
  instalaba en CI. En local pasaban porque `node_modules/` ya existía.
- `https://api.github.com/repos/akobashikawa/tarot-app/pages` devuelve 404 y
  `has_pages: false`: Pages aún no está activado en el repo.

### Cambios

- [x] `.github/workflows/pages.yml`: paso «Instalar dependencias» (`npm ci`)
      antes de «Ejecutar pruebas».
- [x] `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`; corrección en `KNOWLEDGE.md` de
      la nota de SPEC 53 sobre `node_modules`.

### Verificación automática

- `git archive origin/main` en limpio + `npm ci` + `npm test`: 231 pruebas en
  verde; sin `npm ci` fallan 8 archivos por `Cannot find package 'vue'`.
- `npm test` en local: 231 pruebas en verde.

### Pendiente (dueño del repo)

- [ ] Merge de `spec-55-pages-ci` a `main`.
- [ ] Settings → Pages → Source = «GitHub Actions».
- [ ] Workflow en verde y comprobar `https://akobashikawa.github.io/tarot-app/`
      y `/app/`; después marcar el criterio pendiente de SPEC 55 y de SPEC 53.
