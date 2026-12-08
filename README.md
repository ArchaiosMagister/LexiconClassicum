# MagisterGaffiot

PWA de consulta personal del Gaffiot 2016, sin servidor ni registro. Versión candidata: 0.2.3.

## Consulta
- PDF 2016 e índice locales opcionales: enlace a la página física mediante coincidencia textual única, con PDF verificado por SHA-256 y asociación al JSON original. No se asignan páginas a las entradas sin evidencia suficiente.
- Navegación móvil: tras seleccionar un resultado se desplaza al artículo; alternativa de copia accesible aunque el portapapeles no esté disponible.
- Traducción opcional francés-castellano mediante la API `Translator` del navegador (sin servicio remoto de traducción ni claves). Traduce una selección del usuario o las glosas francesas identificadas en Acepciones, sin sustituir el original. En navegadores incompatibles se puede copiar el texto francés; la traducción automática no está garantizada en iPad/iPhone. Las traducciones son efímeras y no revisadas.
- Actualización explícita desde Ajustes, con activación de la nueva caché y recarga controlada sin borrar los datos IndexedDB.
- Descarga expresa del JSON original (o importación del mismo archivo), comprobando tamaño y huella Git.
- Búsqueda directa, normalización gráfica y homógrafos; búsqueda por prefijo.
- Marcado TeX interpretado sin ejecutar TeX ni HTML. Vista estructurada por marcas editoriales, e íntegra y fuente literal.
- Collatinus únicamente a petición: el botón independiente solicita el análisis de una palabra latina. Los cuatro recursos fijados de Scrinium/Examinator se descargan en la primera consulta de la sesión, se verifican y se mantienen en memoria; no se instalan ni se guardan en IndexedDB. El análisis se ejecuta en el dispositivo y no envía la consulta al proveedor. La búsqueda normal del Gaffiot no inicia Collatinus.
- Almacenamiento local IndexedDB, caché de aplicación independiente y tema adaptable.
- Tipografía de consulta seleccionable: Palatino (predeterminada, con alternativas del sistema) o Gentium Plus. Preferencia persistente; Gentium incluye las cuatro variantes originales, disponibles offline tras almacenar la aplicación. La fuente literal conserva su tipografía monoespaciada.
- En la vista por acepciones, los separadores y saltos explícitos delimitan bloques visuales. Se presenta la cita clásica marcada por `cl`, sus referencias y el texto francés inmediato cuando una referencia numerada acaba en coma y la continuación tiene un límite inequívoco. Casos dudosos, referencias cruzadas y glosas con marcado mezclado conservan el flujo original. No se altera ni se redistribuye el JSON.
- Acceso externo a la búsqueda de facsímiles de 1934 en Lexilogos y al PDF completo de 2016; se distinguen ambas ediciones. El JSON examinado no incluye la paginación del PDF de 2016.

Para probar: servir el directorio por HTTP local (p. ej. `python3 -m http.server 8000`) o HTTPS. Abrir la raíz. `node --test` ejecuta las pruebas del núcleo. No necesita npm para la aplicación.

## Límites de 0.2.3
No constituye una edición nueva ni certificada del diccionario. La vista estructurada usa marcas explícitas y una regla conservadora de presentación, examinada en cinco muestras de 60 registros del JSON original; no certifica todas las correspondencias. Las pruebas unitarias son sintéticas y no reproducen las entradas originales. Pendientes: revisión filológica de las correspondencias candidatas y de las macros menos frecuentes, pruebas en iPad/iPhone reales del motor de traducción local, generación y auditoría del índice con el PDF real y pruebas WebKit/iPad de rendimiento y almacenamiento. No se ofrece número de página ficticio. El enlace de 1934 busca el lema en un servicio externo y no certifica la ubicación exacta de cada homógrafo; el enlace de 2016 abre el documento completo salvo que se haya importado un PDF con su índice local; el enlace local es una coincidencia automática, no una cita certificada.

## Fuentes
Gaffiot 2016, komarov-1.1 (2 de mayo de 2016), Gérard Gréco, Mark De Wilde, Bernard Maréchal y Katsuhiko Ôkubo. © Gérard Gréco 2015–2016; fuente consultada 23.10.2017; conversión JSON: https://github.com/Gaffiot/digital-gaffiot-json. Última versión de la fuente: http://gerardgreco.free.fr/spip.php?article47. CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/. El archivo no se redistribuye ni modifica: la presentación se deriva localmente para consulta personal. No exportar ni difundir adaptaciones de la fuente sin autorización.

El adaptador del marcado y el motor de análisis proceden del proyecto [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/8061def707690189f1d3b5aa2f2c3cf1326ea182); el motor Examinator declara GPL v3 en su código. Sus ficheros originales se obtienen directamente del repositorio de origen con autorización expresa del usuario.

Gentium Plus: archivos originales de [Google Fonts](https://github.com/google/fonts/tree/main/ofl/gentiumplus), cotejados con sus huellas Git. Licencia SIL Open Font License 1.1 en `fonts/OFL.txt`.

## Índice local de páginas (experimental)
En un Mac con Node.js y Poppler (pdftotext), descargar el JSON original y obtener el PDF auténtico de 2016. Ejecutar desde el repositorio:

```sh
node scripts/index-pages.mjs gaffiot.json Gaffiot2016.pdf paginas.json
```

Importar juntos el PDF y paginas.json en Ajustes. El índice contiene únicamente ordinales y números de página, huellas y metadatos, sin reproducir el texto del diccionario. Las páginas son las posiciones físicas del archivo, no necesariamente los números impresos. El generador exige coincidencia única de cabecera y comienzo del artículo; omite entradas ambiguas, cortadas o con diferencias de extracción. No se ha ejecutado todavía sobre el PDF auténtico. La apertura por #page depende del visor del navegador, especialmente en iOS. Conservar y utilizar estas copias localmente.

## Traducción experimental multiplataforma
Se ha preparado un generador independiente de los recursos de Bergamot y los seis ficheros de modelos tiny franceses/ingleses/españoles con huellas verificables. Para probar la preparación (Node 22, npm, tar, conexión):

```sh
node scripts/prepare-bergamot.mjs build/bergamot
```

La descarga de los modelos comprimidos suma 32.6 MB, sin contar el motor. Servir el directorio generado bajo `build/bergamot/` en el mismo origen de la PWA. En Ajustes se ofrece la instalación explícita de los recursos; después de comprobar sus huellas se guardan en una caché separada. El botón Traducir prioriza la API nativa; si no existe, usa Bergamot (fr→en→es), y permite elegir expresamente este último cuando ambos están disponibles. El código de integración y su protocolo se prueban con dobles de prueba. Además, el flujo independiente Bergamot real-browser smoke prepara los modelos, instala los recursos mediante la PWA y prueba una traducción sin conexión en Chromium y WebKit (Linux); no equivale a una certificación en dispositivos iOS reales. El paquete no se publica todavía ni se descarga por defecto. No se envían artículos a un servicio de traducción.

La instalación parcial puede reanudarse o eliminarse desde Ajustes. El paquete npm se comprueba también contra una huella SHA-512 fijada, además de las seis huellas SHA-256 de los modelos.

Si el origen Git LFS no entrega los binarios, el preparador intenta el registro histórico 0.3.4 de Firefox Translations. Los seis tamaños comprimidos coinciden entre ambos registros y se verifican también las huellas SHA-256 de los ficheros descomprimidos. Es posible preparar los recursos desde una carpeta local con `BERGAMOT_MODELS_DIR=/ruta/a/modelos node scripts/prepare-bergamot.mjs build/bergamot`. La disponibilidad de las descargas se comprueba por separado en la prueba real de navegador.

## Navegación y auditoría del corpus
Las remisiones `latv` que contienen un solo lema abren una búsqueda exacta, sin aproximaciones por prefijo; las numeradas simples como `a 3` seleccionan sólo el homógrafo 3; las listas y expresiones ambiguas conservan el texto. El botón Atrás recupera la consulta y el homógrafo seleccionado. La búsqueda por prefijo utiliza un límite de 70 y avisa si hay más resultados. El flujo Real Gaffiot corpus audit descarga el original verificado, recorre todas las entradas y comprueba la conservación de tokens, los ordinales y las remisiones; sólo imprime estadísticas agregadas, no texto del diccionario.

La auditoría inicial de 0.1.9 verificó 72.163 de 72.163 registros, 7.647 de 7.880 remisiones simples y 42.230 agrupaciones de citas, de las cuales 38.794 contienen una glosa candidata. Son cifras estructurales, no una certificación filológica individual. En 0.1.10 se distingue la tipografía de cabeceras, género gramatical, étimos griegos y remisiones numeradas.
La prueba WebKit bloquea todo el origen HTTP tras la instalación, con una navegación nueva sin acceso a los recursos del servidor. Chromium mantiene además el modo offline emulado. No se equipara la prueba de WebKit en Linux a la de un iPad real.

La auditoría de 0.1.10 resolvió 8.008 de 8.257 remisiones candidatas. El flujo Real dictionary browser smoke comprueba, con el JSON original y el motor de Collatinus, la instalación, homógrafos, ligaduras, navegación a una remisión numerada, retorno, preferencia tipográfica y consulta flexionada explícita mediante Collatinus antes de dejar de servir el origen HTTP; la búsqueda directa se prueba offline. El flujo se ejecuta en Chromium y WebKit; resultados sujetos al estado de las acciones.

A partir de 0.1.13 no se requiere instalación de Collatinus. El historial conserva los candidatos de un análisis ya solicitado para regresar a ese resultado sin repetirlo. La primera consulta requiere conexión y descarga aproximadamente 11,3 MB de recursos. Los datos del diccionario, el PDF y el traductor se mantienen independientes. La antigua caché morfológica de las versiones de desarrollo ya no se utiliza.

La versión 0.1.13 muestra la cobertura del índice importado (entradas con página / total), incluye un enlace a una copia alternativa del PDF y añade el flujo diagnóstico Gaffiot 2016 PDF source probe. El flujo comprueba que la copia candidata tenga evidencia textual de la edición Komarov de 2016, recuento de páginas coherente, huella y coincidencias con el JSON fijado; imprime sólo estadísticas agregadas. Una coincidencia textual automática no certifica por sí sola el ejemplar ni su paginación impresa. No se publica el PDF ni un índice derivado en las acciones. Puede repetirse con `node scripts/probe-pdf.mjs /ruta/al/Gaffiot2016.pdf`.

La copia Komarov 2016 localizada en Alesia Jura tiene 44.366.323 bytes y 1.440 páginas físicas. El SHA-256 queda fijado en `VERIFIED_PDF`. El primer cotejo dio 33.057 coincidencias directas sin inversiones. El índice v2 conserva las coincidencias fuertes, busca anclas breves dentro de intervalos de hasta tres páginas delimitados por ellas y distingue las ubicaciones estimadas entre dos coincidencias fuertes de la misma página. Las estimadas no se presentan como exactas. Se conservan los índices v1 importados. El enlace del PDF completo apunta ahora a la copia verificada, no a la URL antigua que devolvió HTTP 404. La comprobación de la edición y las coincidencias textuales no equivalen a certificar todos los folios impresos.

## Visor e indexación en la PWA (0.2.0)
Preparar el sitio completo con `node scripts/build-release.mjs site`. El PDF Komarov fijado puede importarse solo, sin índice previo: SHA-256, extracción por páginas, cotejo en el worker del diccionario y almacenamiento local. Se conserva la importación PDF + JSON generada con Poppler. El visor interno muestra una página física en canvas, con salto, navegación y zoom, y conserva la alternativa de abrir el PDF original. El motor y sus recursos se descargan expresamente al importar o abrir un PDF; se verifican y guardan aparte de la caché principal. PDF.js 6.0.227 (Apache-2.0), https://github.com/mozilla/pdf.js; el paquete incluye la licencia original. La cobertura real de PDF.js debe medirse por separado de Poppler. El paquete de publicación no contiene el Gaffiot ni su PDF ni un índice derivado.

Desde 0.2.1, Traducir incluye tanto las glosas de citas como los fragmentos franceses del texto principal que no están marcados como latín, griego ni referencia. Son candidatos automáticos, no una segmentación filológica certificada; el original permanece visible. Los artículos muy extensos se dividen en bloques seleccionables y se mantiene la traducción manual de una selección.

La prueba Chromium del PDF real con PDF.js obtuvo 33.045 coincidencias directas, 10.396 corroboradas, 25.225 estimadas y 3.497 sin localizar. La prueba WebKit detectó un fallo al almacenar un File/Blob en IndexedDB. En 0.2.2 el PDF se guarda en bloques ArrayBuffer de 4 MiB mediante una única transacción, con lectura de los registros Blob anteriores. No se descarta la copia previa si la nueva transacción falla.

0.2.3 añade un intervalo de búsqueda de hasta seis páginas para entradas sin coincidencia, delimitado por dos anclas textuales (no por estimaciones). No se presenta como página exacta. La PWA incorpora iconos PNG y Apple touch, instalación a petición, y una solicitud de almacenamiento persistente cuyo resultado depende del navegador.
