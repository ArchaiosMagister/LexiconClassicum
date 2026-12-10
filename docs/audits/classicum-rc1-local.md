# Cualificación local de Lexicon Classicum 1.0.0-rc.1

## Referencias iniciales

- [48600968643 · Interfaz bilingüe](https://github.com/ArchaiosMagister/MagisterGaffiot/actions/runs/48600968643). Chromium y WebKit correctos.
- [48600968694 · Morpheus local](https://github.com/ArchaiosMagister/MagisterGaffiot/actions/runs/48600968694). Código, Chromium y WebKit correctos.
- [48600968496 · Piloto del editor](https://github.com/ArchaiosMagister/MagisterGaffiot/actions/runs/48600968496). Chromium y WebKit correctos.

## Aplicación y contrato portátil

La prueba privada carga Gaffiot, Bailly 4.8, Eulexis y el archivo Morpheus completos desde disco. Ambos navegadores verifican homógrafos, búsqueda flexionada, formatos y copia enriquecida, rechazo de archivos inválidos, cambio de service worker, lectura de un almacenamiento anterior y reapertura sin red. Durante la fase offline no se observan solicitudes de aplicación al servidor. Las comprobaciones de actualización gestionadas por el navegador se contabilizan aparte.

El empaquetado publica localmente un manifiesto de código con huellas por archivo. El ensayo portátil pasa 10 casos latinos y 12 griegos en cada navegador. Dos aplicaciones del mismo origen mantienen independientes sus instalaciones. Se verifica la reapertura offline de un bloque de paradigmas ya derivado y la derivación offline de otro bloque. El visor de Gaffiot abre, indexa y renderiza el PDF original después de volver a abrir la PWA sin conexión.

## Acepciones y traducción

La extracción obtiene 120.757 fragmentos franceses de 83.356 de los 110.646 artículos de Bailly. Conserva rutas editoriales y tramos de fuente. Las remisiones, notaciones y casos sin extracción utilizable siguen accesibles en el artículo íntegro. El usuario puede elegir un fragmento francés directamente en dicho artículo.

Bergamot traduce en ambos navegadores los 53 fragmentos de *sumo* y las 16 glosas breves de regresión. Las pruebas incluyen respuestas vacías, descarga interrumpida, reintento, traducción desde la copia y reapertura offline. La conexión francés-catalán de Apertium se verificó con una frase sintética. La prueba de interfaz usa una respuesta simulada para evitar transmitir glosas.

## GeneradorExamenes

Con la integración opcional activa se probaron las ediciones de latín y griego desde menú y vista previa, las formas de Collatinus y Eulexis, y los candidatos de Morpheus. El XML del documento Word coincide con la exportación sin integración y se generan PDF de ambos idiomas. Las pruebas de copias de seguridad cubren conflictos, recuperación, rollback e importación v1/v2. El HTML autónomo se regenera byte a byte desde el código de base. La prueba del editor reabre sin conexión y consulta de nuevo las formas.

Queda por comprobar el almacenamiento de larga duración y el pegado enriquecido en un iPad físico. La traducción al valenciano/catalán requiere un motor compatible del navegador o el servicio en línea opcional. Se conservan las auditorías y los materiales privados de partida.
