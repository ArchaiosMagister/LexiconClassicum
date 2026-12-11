# Lexicon Classicum

Diccionario de consulta personal con Gaffiot 2016 para latín y Bailly 4.8 para griego. Versión **1.0.0**.

## Uso

En macOS, abre **Abrir Lexicon Classicum.command** en la carpeta del sitio estático. El lanzador abre la webapp en [127.0.0.1:8765](http://127.0.0.1:8765/) y mantiene la misma dirección para conservar los diccionarios instalados en cada navegador. La apertura directa de `index.html` muestra cómo iniciar la aplicación.

La edición personal se prepara con `node scripts/build-release.mjs build/rc-site --local-resources .lexicon-local`. Conserva juntos `rc-site` y `rc-site.resources`. El lanzador instala en el navegador los JSON verificados de Gaffiot, Bailly y Eulexis desde la carpeta vecina, y prepara Collatinus desde el propio sitio. El servidor escucha sólo en la interfaz local. La carpeta vecina se reserva a la copia personal. La compilación normal de publicación se ejecuta sin `--local-resources` y mantiene las importaciones manuales.

1. Seleccionar Latín o Griego. Importar el Gaffiot o Bailly original desde Ajustes y esperar la verificación de la huella. Favoritos e historial se guardan por separado.
2. Buscar un lema o una forma flexionada. El buscador ofrece lemas mientras se escribe. Se pueden elegir con el puntero o con las flechas y Enter. Si falta el lema, se consulta Collatinus o Eulexis. También se puede pulsar el botón del motor. El buscador griego muestra las letras griegas al teclear transliteración latina como `anthropos` o `physis` y Beta Code como `a)/nqrwpos`. En Ajustes se puede fijar la escritura.
3. En latín se ofrece el enunciado docente y la cabecera Gaffiot. En griego, el formato ampliado muestra las formas explícitas de Bailly y permite consultar variantes de Eulexis y, con el archivo `.lcmorph` instalado, formas generadas por Morpheus. Las variantes e identidades se mantienen separadas por fuente.
4. Copiar el enunciado o añadir un significado. La traducción automática castellana funciona tras instalar Bergamot desde el mismo sitio. El valenciano/catalán depende del traductor local del navegador o de una consulta explícita a Apertium. En griego se elige una acepción del Bailly, con el francés disponible al lado del artículo íntegro.
5. Se puede importar el PDF Komarov 2016 de Gaffiot como recurso independiente. El visor lo verifica e indexa localmente.

Tras instalar los recursos, la PWA funciona sin conexión. Ajustes permite solicitar almacenamiento persistente. Eulexis y Morpheus se preparan localmente con sus archivos verificados. Las descargas iniciales y la opción explícita de traducción en línea necesitan conexión. [Motor reutilizable y contrato de integración](docs/lexicon-classicum.md). [Conservación y restauración privadas](docs/conservacion.md).

## Paginación y límites

La edición PDF cotejada contiene 1.440 páginas físicas y 44.366.323 bytes; SHA-256 `20b59aee5c322423474e7f33d7737a05fed7ab9a8b06c8b6deb50fb4c7fa8b47`. [Ejemplar cotejado](https://www.alesiajura.fr/Dico_latin_franc_Gaffiot%202016.pdf).

La auditoría del JSON verificó las 72.163 entradas. El cotejo Poppler obtuvo 33.057 coincidencias directas, 10.399 corroboradas y 25.215 estimadas, sin inversiones de orden. La extracción PDF.js en Chromium y WebKit obtuvo 33.045 directas, 10.396 corroboradas y 25.225 estimadas. Las estimadas se etiquetan como aproximadas; si falta una página, puede ofrecerse un intervalo delimitado por anclas textuales. La página física no equivale necesariamente al folio impreso. No se asigna un número ficticio.

La agrupación de citas y los fragmentos franceses son interpretaciones locales del marcado original, no una edición filológicamente certificada. No se afirma que todas las correspondencias ejemplo/glosa estén revisadas. Las pruebas WebKit en Linux no sustituyen la prueba en iPad/iPhone reales.

## Preparación y validación

Node.js 22. `node --test` ejecuta las pruebas unitarias. `node scripts/build-release.mjs site` prepara el paquete estático completo con PDF.js y Bergamot verificados; servir `site/` por HTTPS o localhost. El flujo Release package preview genera el paquete sin publicar. Publish Lexicon Classicum Pages se ejecuta al actualizar main o manualmente en esa rama, y requiere configurar GitHub Pages para Actions. No se despliega desde la rama de desarrollo.

`node scripts/package-core.mjs build/lexicon-core --complete` genera el motor combinado para otras webapps. La cualificación privada se ejecuta con `node scripts/classicum-local-smoke.mjs chromium` y `node scripts/classicum-local-smoke.mjs webkit`, con los recursos verificados en `.lexicon-local/` y Bergamot preparado en `build/bergamot/`.

Los flujos de navegador comprueban el JSON original, homógrafos, ligaduras, remisiones, Collatinus explícito y consulta offline; traducción neuronal con el origen inaccesible; importación del PDF auténtico, cobertura, renderizado no vacío y reapertura offline. La auditoría del corpus y el cotejo Poppler son independientes. No se suben el PDF, el JSON original ni índices derivados a los artefactos.

Para generar un índice local alternativo con Poppler: `node scripts/index-pages.mjs gaffiot.json Gaffiot2016.pdf paginas.json`; importar ambos archivos juntos. Se conserva la compatibilidad con índices anteriores.

## Fuentes y licencias

- Gaffiot 2016, komarov-1.1 (2 de mayo de 2016), Gérard Gréco, Mark De Wilde, Bernard Maréchal y Katsuhiko Ôkubo. © Gérard Gréco 2015–2016; fuente consultada 23.10.2017. [Edición original](http://gerardgreco.free.fr/spip.php?article47), [conversión JSON](https://github.com/Gaffiot/digital-gaffiot-json), [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). El archivo original no se modifica ni redistribuye; la presentación se deriva localmente para consulta personal. No exportar ni difundir adaptaciones de la fuente sin autorización.
- Collatinus/Examinator, recursos fijados de [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/8061def707690189f1d3b5aa2f2c3cf1326ea182), GPL v3 según el código de Examinator. Los cuatro archivos fijados se conservan en `vendor/collatinus/` con sus huellas Git originales y atribución. Se sirven desde MagisterGaffiot únicamente bajo petición; no se necesita Scrinium para compilar ni para analizar. Se conserva la licencia y `FUENTES.md`. El PDF y el JSON original de Gaffiot siguen siendo importaciones independientes.
- Gentium Plus: [Google Fonts](https://github.com/google/fonts/tree/main/ofl/gentiumplus), SIL Open Font License 1.1, `fonts/OFL.txt`.
- PDF.js 6.0.227: [Mozilla PDF.js](https://github.com/mozilla/pdf.js), Apache 2.0, licencia en el paquete opcional.
- Bergamot 0.4.9 y modelos Firefox Translations. La instalación verifica los archivos y el traductor funciona localmente. [Fuentes y licencia MPL 2.0](experimental/BERGAMOT-NOTICE.md).
- Bailly 2020 4.8 conserva los metadatos y licencias de su edición StarDict original. [Instalación](docs/bailly-install.md).
- Eulexis conserva el código, la licencia GPL 3 y la atribución del lector fijado. [Procedencia](vendor/eulexis/PROVENANCE.md).
- Morpheus utiliza formas generadas con Alpheios mediante Libmorpheus. Cada grupo conserva el identificador de consulta, sus rasgos y variantes. [Aviso del paquete](vendor/morpheus/libmorpheus-data-NOTICE) · [Procedencia de los datos](vendor/morpheus/MORPHEUS-DATA.json).

## Herramientas de lectura y copia
La tarjeta del lema reúne la cabecera y las desinencias/géneros marcados al inicio del artículo. La copia HTML conserva cursivas, ligaduras originales y género en redonda; dispone de alternativa de texto plano. El formato docente se limita a paradigmas con patrones explícitos o comprobados; en caso contrario se conserva el original. La copia con significado permite elegir fragmentos, editar la traducción, elegir francés (predeterminado), castellano, valenciano/catalán, inglés u otro idioma manualmente. La traducción automática a idiomas distintos del castellano depende del traductor nativo del navegador; Bergamot sólo admite castellano vía inglés. Se incluye copia de ejemplos y referencia, índice de acepciones, búsqueda interna, favoritos/historial local, navegación por ordinal, cantidades vocálicas y lectura bilingüe. La fuente original nunca se reescribe.

El formato docente usa las cabeceras explícitas, los patrones de abreviación cotejados y los testimonios de Collatinus para resolver abreviaturas compatibles. Conserva las alternativas y señala el cotejo. Si quedan partes ambiguas, mantiene la cabecera del Gaffiot. El formato docente se copia sin cantidades vocálicas.

El flujo de prueba del diccionario comprueba también el contrato HTML/texto del portapapeles con un adaptador de prueba, el diálogo de significado, las preferencias, el historial y favoritos persistentes, la búsqueda interna y el ancho móvil. El cotejo del corpus comprueba los 12 modelos docentes contra la fuente real y la construcción de enunciados de todas las entradas. El pegado enriquecido real en Word/Pages de iPad debe probarse físicamente.

El diálogo incluye vista previa enriquecida seleccionable, alternativa de texto plano plegada, filtro para artículos largos y atributo de idioma en el HTML copiado. Si el navegador no admite HTML en el portapapeles, se informa explícitamente y se conserva la vista previa con cursivas.

## Infraestructura de validación
Las pruebas Chromium y WebKit usan la imagen oficial de Playwright 1.51.1 sobre Ubuntu Noble, con navegadores y dependencias del sistema preinstalados. No ejecutan apt ni reinstalan navegadores en cada prueba. Las acciones conservan una caché npm y, para Bergamot, una caché direccionada por SHA-256; cada modelo recuperado se comprueba de nuevo y se descarga otra vez si no coincide. No se cachean el diccionario ni el PDF original. Estas cachés quedan fuera del paquete estático de publicación.

La 0.3.4 elimina las tarjetas y organiza la consulta como diccionario: buscador, lista plana y artículo continuo. Traducción desde el artículo o el diálogo de copia: si no hay motor compatible instalado, se puede descargar el motor castellano directamente desde la consulta (unos 50 MB); después funciona offline. Se prefiere Bergamot instalado y se gestiona el fallo del traductor nativo. Los artículos se traducen en grupos más cortos, con resultados incrementales.

La prueba integral de traducción ahora instala el diccionario original, pulsa Traducir sin motor nativo, provoca un error temporal de descarga y verifica el reintento, traduce el significado del artículo y el diálogo de copia, y repite la traducción sin conexión. Una búsqueda con un único resultado muestra directamente el artículo; el enunciado de copia se consulta en Más para evitar duplicarlo.

La traducción reintenta las respuestas vacías con normalización tipográfica y, en Bergamot, con las dos etapas por separado. Los fragmentos no traducidos se conservan en francés, no interrumpen los demás ni se presentan como una traducción. El otro motor disponible recibe únicamente los fragmentos pendientes. Se indica si la traducción es parcial, también al copiar significados. Las pruebas incluyen respuestas vacías deterministas y glosas cortas con el motor real.

La consulta Traducir procesa el artículo completo en una sesión del motor, excepto artículos excepcionalmente extensos (límite de 600 fragmentos o 160.000 caracteres por parte). Una selección de texto es una opción explícita, no sustituye al artículo por defecto. Se expanden las abreviaturas francesas inequívocas qqn y qqch sólo en la entrada al motor; el original permanece intacto. Las traducciones se distinguen con ES y se comprueba el artículo real SUMO, incluidas las acepciones iniciales y tardías, en una pantalla móvil de Chromium y WebKit.

Si el traductor nativo no devuelve todos los resultados, la siguiente consulta ofrece la descarga explícita del motor local en vez de insistir con el mismo motor. Para fragmentos que no se logran traducir se ofrece un enlace explícito a Google Translate; no se transmite nada automáticamente. El enlace contiene un único fragmento pendiente (máximo 1.800 caracteres). La traducción automática vía inglés puede confundir el infinitivo con el imperativo; no es una traducción lexicográfica revisada.

La traducción en línea es una acción explícita dentro del artículo y el diálogo de copia, mediante la API pública Apertium (fra→spa y fra→cat). No se envían consultas al abrir un artículo ni de forma automática. Sólo se envían los fragmentos franceses solicitados, en lotes acotados, sin credenciales ni datos de usuario. El servicio público puede fallar o limitar el uso; se mantiene el motor local y la alternativa web. La traducción local realiza una prueba de funcionamiento al iniciar el modelo, antes de anunciar resultados. La prueba en un dispositivo iOS real sigue pendiente.

La API de Apertium usa el servidor principal y, ante un error temporal, su servidor beta del mismo proveedor. Las sondas externas comprobaron traducciones reales de francés a castellano y catalán, con CORS. La prueba de interfaz con respuestas deterministas es independiente de la sonda real; no equivale a certificar el servicio externo ni el hardware iOS.

## Cristal opcional en la edición compilada
La integración visual está aislada del motor lexicográfico. `scripts/build-release.mjs` añade al sitio ya copiado una carpeta óptica con hash de contenido, las dos opciones sincronizadas Clásico/Cristal/Automático (Ajustes de lectura/aplicación de latín y Ajustes de aplicación/almacenamiento de griego) y las entradas de precaché. Clásico es el valor inicial. Motor, superficie, CSS y runtime son copias locales de ScholaGlass DOM 0.1.0-rc.1, commit `3242df4fdb3f154838b1fc568f009c1f947d1104`; fuentes MIT originales verificadas contra `bd3f6213581817b8f376e4183882c1b5e5683b1c`. La óptica se limita a tres botones persistentes de cabecera y la lente de lengua; no captura artículos, búsquedas, resultados, diálogos, notas ni PDF. Los módulos de léxico, diccionarios, análisis, traducción, almacenamiento, recursos privados y distribución portátil permanecen intactos. Sin Sweep; paleta verde/azul y oscuro de Lexicon. Los archivos fuente de la PWA siguen en clásico para los ensayos existentes; la edición compilada funciona sin depender de Schola ni CDN. Se añade CI propia de la capa óptica con el shell bilingüe real (sin descargar diccionarios), píxeles en Chromium, selección táctil, entradas nativas, tema y preferencias, recarga y activación offline. Integración visual separada, actualizada sobre la rama principal de Lexicon Classicum 1.0.0 (1b675d1); no se modifica ni se vuelve a etiquetar esa versión del motor. Validar de nuevo el paquete compilado y su funcionamiento offline antes de integrar la apariencia. No publicar esta rama automáticamente.


### Segunda fase visual · Lexicon Classicum 1.0

El acabado se extiende a la interfaz de búsqueda de ambas lenguas, selector de lengua, controles fijos de cabecera y consulta, ajustes, interruptores existentes, menús de acepciones, diálogos de consulta/copia y avisos. Se mantienen la lista plana y el artículo continuo, la tipografía, la selección de texto y los controles nativos. Los paneles y diálogos entran mediante muestras del muelle original, sin alterar sus dimensiones ni foco; los encabezados de entrada y avisos reciben transiciones breves. El contorno de selección utiliza el muelle original de desplazamiento y una capa inerte de recorte propia; no puede producir scroll ni interceptar clics. El selector mantiene su popup de sistema y el interruptor conserva su único pomo. Los reflejos táctiles de respaldo y pulsación CSS se aplican a acciones no destructivas.

Hasta seis lentes WebGL sobre controles fijos, seis animaciones y dos contornos. Se utiliza el shader local original y una textura procedural calculada únicamente a partir de colores, lengua y geometría. No se lee el DOM para obtener esa textura, ni siquiera en cabecera; búsquedas, resultados, artículos, consultas guardadas, PDF y traducciones no se copian al lienzo. Los fondos y tintas del control se conservan; se calcula la opacidad máxima compatible con un contraste objetivo de 4,5:1 ante mezclas extremas de blanco/negro. Las lentes se retiran con diálogos abiertos, pantalla oculta, movimiento reducido o Clásico; no se añade captura de pantalla ni barrido global. Los archivos MIT originales y el inventario de distribución permanecen idénticos. El CSS propio de la edición compilada sustituye la importación de reglas de respaldo genéricas que eliminaban el fondo de los controles.

Se amplía la CI óptica a controles nativos, interruptor, diálogo real, límites, privacidad procedural y capturas iPad/móvil de ambas lenguas. El ensayo conserva activación offline en Chromium y preferencia compartida, sin descargar diccionarios ni enviar consultas. No se toca el motor 1.0, sus datos, formatos, almacenamiento, API, HTML fuente ni worker fuente. La edición histórica sin compilar sigue clásica; se requieren nuevas validaciones y revisión visual antes de publicar.


### Cristal: robustez de color y navegación

La capa visual admite colores CSSOM `color(srgb ...)` y porcentajes sin alterar el contraste mínimo de 4,5:1. Un contorno decorativo eliminado por una reconstrucción nativa se vuelve a insertar; si desaparece su lienzo óptico, se vuelve a registrar la superficie a través de su sesión. El motor MIT, las funciones de la aplicación y sus datos no se modifican. Se añaden casos de regresión; pendiente CI de esta revisión.


### Cristal: tercera fase de la edición compilada

Elasticidad PULL del motor original en los botones fijos de biblioteca, tema y ajustes, reutilizando la superficie probada de Syntaxis 0336d738. Se comprobó previamente la igualdad byte a byte de la superficie de partida. Solo se estira la geometría del shader, dentro de su margen de lienzo; el botón, texto, foco y región de clic no cambian. Ratón/lápiz; el toque conserva su gesto nativo. Los avisos usan el resorte ARRIVE de GlassToast (omega 16, zeta .6). La lente queda asociada al tema y la lengua de su registro, ocultándose por CSS inmediatamente al cambiar de paleta, también cuando el tema sigue al sistema. Se reevalúa el contraste al finalizar transiciones nativas de color. Pruebas reales de la edición compilada offline, geometría elástica, cancelación, cambio de lengua/tema y preservación de consultas; sin tocar el motor léxico, sus diccionarios, HTML o worker fuente ni la versión 1.0.0. Pendiente nueva CI; no publicar todavía.


### Reposo óptico de la candidata compilada

Se sustituye la superficie por la revisión de Syntaxis bcc5067 (ambos navegadores en verde); se verificó igualdad byte a byte del punto de partida. Los movimientos inactivos y posiciones repetidas no despiertan WebGL, y la liberación de un puntero distinto no altera el tirón activo. Se conserva el foco, el toque nativo, el motor original y los límites GPU. Regresión del contador wake y cancelación, además de validación de consultas offline. No se toca el motor léxico, diccionarios, HTML o worker fuente ni la edición 1.0.0. Candidata sin fusionar/publicar hasta nueva CI y coordinación de publicación. No se ha medido el consumo físico.


### Respuesta táctil breve de la candidata compilada

Se sustituye la superficie común por la revisión de Syntaxis 602919d, probada en Chromium y WebKit; se ha cotejado la igualdad byte a byte del punto de partida. PULSE=.16 s de GlassLayer en los mismos comandos PULL de biblioteca, tema y ajustes, sin generar clics ni modificar su área pulsable. Cancelación en arrastre, desplazamiento, cambio de visibilidad, estado deshabilitado y movimiento reducido. Se conservan el reposo gráfico, las consultas, el foco nativo y el aislamiento de datos léxicos. Pruebas numéricas y de geometría con dos eventos consecutivos, recuperación y exclusiones. Sin cambios en motor léxico, diccionarios, HTML/worker fuente o versión 1.0.0; candidata sin publicar, nueva CI y comprobación física pendientes.
