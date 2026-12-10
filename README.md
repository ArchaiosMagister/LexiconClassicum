# MagisterGaffiot

Diccionario latino de consulta personal basado en Gaffiot 2016. Versión candidata **0.3.9**.

## Uso

1. Descargar o importar el JSON original desde Ajustes. Se comprueba su huella y se almacena localmente.
2. Buscar un lema; pulsar Collatinus sólo para analizar una forma flexionada. La primera consulta de Collatinus de cada sesión requiere conexión; no se instala permanentemente.
3. Elegir Palatino o Gentium Plus, tema y zoom. La vista Acepciones organiza las marcas editoriales; Íntegra y Fuente conservan otras formas de consulta.
4. Opcionalmente, obtener e importar el PDF Komarov 2016 de 44,4 MB desde Ajustes. La aplicación verifica el ejemplar, extrae el texto, genera el índice y lo almacena localmente. Puede abrir una página física en el visor interno, navegar y ampliar.
5. Traducir definiciones o glosas francesas, o un fragmento seleccionado. Se conserva el original. Si no está disponible el traductor nativo del navegador, instalar el motor experimental Bergamot. Su traducción pasa por el inglés y no está revisada.

El diccionario funciona offline. El PDF, el visor y el traductor se descargan expresamente y permanecen independientes del diccionario. La persistencia del almacenamiento depende del navegador; Ajustes permite solicitar protección de datos.

## Paginación y límites

La edición PDF cotejada contiene 1.440 páginas físicas y 44.366.323 bytes; SHA-256 `20b59aee5c322423474e7f33d7737a05fed7ab9a8b06c8b6deb50fb4c7fa8b47`. [Ejemplar cotejado](https://www.alesiajura.fr/Dico_latin_franc_Gaffiot%202016.pdf).

La auditoría del JSON verificó las 72.163 entradas. El cotejo Poppler obtuvo 33.057 coincidencias directas, 10.399 corroboradas y 25.215 estimadas, sin inversiones de orden. La extracción PDF.js en Chromium y WebKit obtuvo 33.045 directas, 10.396 corroboradas y 25.225 estimadas. Las estimadas se etiquetan como aproximadas; si falta una página, puede ofrecerse un intervalo delimitado por anclas textuales. La página física no equivale necesariamente al folio impreso. No se asigna un número ficticio.

La agrupación de citas y los fragmentos franceses son interpretaciones locales del marcado original, no una edición filológicamente certificada. No se afirma que todas las correspondencias ejemplo/glosa estén revisadas. Las pruebas WebKit en Linux no sustituyen la prueba en iPad/iPhone reales.

## Preparación y validación

Node.js 22. `node --test` ejecuta las pruebas unitarias. `node scripts/build-release.mjs site` prepara el paquete estático completo con PDF.js y Bergamot verificados; servir `site/` por HTTPS o localhost. El flujo Release package preview genera el paquete sin publicar. Publish stable Pages se ejecuta al actualizar main o manualmente en esa rama, y requiere configurar GitHub Pages para Actions. No se despliega desde la rama de desarrollo.

Los flujos de navegador comprueban el JSON original, homógrafos, ligaduras, remisiones, Collatinus explícito y consulta offline; traducción neuronal con el origen inaccesible; importación del PDF auténtico, cobertura, renderizado no vacío y reapertura offline. La auditoría del corpus y el cotejo Poppler son independientes. No se suben el PDF, el JSON original ni índices derivados a los artefactos.

Para generar un índice local alternativo con Poppler: `node scripts/index-pages.mjs gaffiot.json Gaffiot2016.pdf paginas.json`; importar ambos archivos juntos. Se conserva la compatibilidad con índices anteriores.

## Fuentes y licencias

- Gaffiot 2016, komarov-1.1 (2 de mayo de 2016), Gérard Gréco, Mark De Wilde, Bernard Maréchal y Katsuhiko Ôkubo. © Gérard Gréco 2015–2016; fuente consultada 23.10.2017. [Edición original](http://gerardgreco.free.fr/spip.php?article47), [conversión JSON](https://github.com/Gaffiot/digital-gaffiot-json), [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). El archivo original no se modifica ni redistribuye; la presentación se deriva localmente para consulta personal. No exportar ni difundir adaptaciones de la fuente sin autorización.
- Collatinus/Examinator, recursos fijados de [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/8061def707690189f1d3b5aa2f2c3cf1326ea182), GPL v3 según el código de Examinator. Los cuatro archivos fijados se conservan en `vendor/collatinus/` con sus huellas Git originales y atribución. Se sirven desde MagisterGaffiot únicamente bajo petición; no se necesita Scrinium para compilar ni para analizar. Se conserva la licencia y `FUENTES.md`. El PDF y el JSON original de Gaffiot siguen siendo importaciones independientes.
- Gentium Plus: [Google Fonts](https://github.com/google/fonts/tree/main/ofl/gentiumplus), SIL Open Font License 1.1, `fonts/OFL.txt`.
- PDF.js 6.0.227: [Mozilla PDF.js](https://github.com/mozilla/pdf.js), Apache 2.0, licencia en el paquete opcional.
- Bergamot 0.4.9 y modelos Firefox Translations: [fuentes y licencia](experimental/BERGAMOT-NOTICE.md); licencia MPL 2.0 completa en el paquete opcional. Los recursos se verifican antes de prepararlos y almacenarlos. No se envían consultas a un servicio remoto de traducción.

## Herramientas de lectura y copia
La tarjeta del lema reúne la cabecera y las desinencias/géneros marcados al inicio del artículo. La copia HTML conserva cursivas, ligaduras originales y género en redonda; dispone de alternativa de texto plano. El formato docente se limita a paradigmas con patrones explícitos o comprobados; en caso contrario se conserva el original. La copia con significado permite elegir fragmentos, editar la traducción, elegir francés (predeterminado), castellano, valenciano/catalán, inglés u otro idioma manualmente. La traducción automática a idiomas distintos del castellano depende del traductor nativo del navegador; Bergamot sólo admite castellano vía inglés. Se incluye copia de ejemplos y referencia, índice de acepciones, búsqueda interna, favoritos/historial local, navegación por ordinal, cantidades vocálicas y lectura bilingüe. La fuente original nunca se reescribe.

El formato docente incluye los doce modelos verbales comprobados en el JSON (amo, moneo, mitto, audio, capio 1, proficiscor, audeo, sum 1, possum, timeo, fero y fio). Para sustantivos sólo se añade la raya a un conjunto limitado de desinencias abreviadas explícitas, sin deducir genitivos completos. El formato docente se copia sin cantidades vocálicas.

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
