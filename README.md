# Lexicon Classicum

Diccionario escolar de latín y griego. La web **1.4.1** incorpora Gaffiot 2016, Bailly 4.8, Collatinus, Eulexis y repertorios de respaldo. Uso docente no comercial.

[Motor compartido y conexión de aplicaciones](integraciones/v1/README.md) · [Pruebas de reconocimiento, glosas y morfología](docs/consulta-escolar.md)

En 1.2.1 las lecturas indican el dialecto o registro que aporta Eulexis. En *μεγάλαι* se separa el dativo singular dórico y eólico de las dos lecturas de plural. El dativo plural ático es *μεγάλαις*.

La versión 1.2 incorpora glosas españolas para los bancos escolares, la *Biblioteca* y el *Epítome* de Pseudo-Apolodoro, la *Anábasis* de Jenofonte y las guerras de las Galias y civil de César. El [informe de cobertura](docs/consulta-escolar.md) distingue entre el acceso a un significado y la elección de la lectura en contexto. Las sesiones nuevas de las aplicaciones conectadas consultan la versión publicada de Lexicon.

## Análisis latino de Scrinium · C34

[Motor combinado para Examinator y Cuadernos](integraciones/c34/README.md) · [Comparación con el lector y Lexicon por separado](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/blob/main/docs/lexicon-comparacion.md)

## Motor escolar C32

[Integración de Generador, Examinator y Cuadernos](integraciones/c32/README.md) · [Descargar el motor y sus índices](https://github.com/ArchaiosMagister/LexiconClassicum/releases/tag/lexicon-c32)

## Actualizaciones de diccionarios · 1.4.1

Cada lunes a las 04:17 UTC, GitHub Actions comprueba el JSON público de Gaffiot y el archivo StarDict de Bailly. El flujo **Actualizar Gaffiot y Bailly** también admite ejecución manual desde la rama principal. Sin cambios no reconstruye el sitio. Si encuentra novedades, valida la licencia, convierte Bailly sin alterar los artículos, comprueba los índices y la continuidad de las entradas, ejecuta las pruebas y compila antes de registrar las revisiones. Después invoca la publicación de Pages. Una pérdida de entradas, cambio de licencia, homónimo ambiguo o fallo de validación exige revisión en Actions. Las notificaciones de fallos dependen de la configuración de GitHub.

En **Ajustes → Ediciones de los diccionarios** se muestran la revisión instalada, las entradas, la fecha local de instalación y la última consulta al sitio publicado. Las instalaciones anteriores a 1.4.1 pueden carecer de fecha. **Comprobar actualizaciones** consulta el sitio y reintenta descargas pendientes. Las nuevas revisiones se instalan al abrir la web con conexión. Si ya hay una consulta en curso se puede volver a abrir la aplicación. La descarga se verifica antes de sustituir cada diccionario en una transacción independiente. El historial y los favoritos se recuperan por revisión, conservando las claves anteriores. Las correcciones docentes de Collatinus mantienen sus identificadores.

La web publicada es la que recibe ediciones nuevas. El ZIP local consulta los archivos de su propia carpeta. Los índices PDF asociados a una revisión anterior de Gaffiot requieren volver a cotejar el PDF. Las glosas escolares españolas tienen fuentes y revisiones independientes.

## Búsqueda escolar · 1.4.0

Elige **Español** y busca una palabra o expresión, por ejemplo «agua» o «amar». Cada lengua muestra hasta 30 lemas con su glosa y, cuando hay datos, categoría y enunciado. Las acepciones principales preceden a las secundarias. Las coincidencias dentro de expresiones se agrupan aparte. La búsqueda admite vocales sin tilde y distingue ñ de n. Prueba el singular o el infinitivo si falta una forma flexionada.

El índice se construye en el dispositivo con las glosas de Collatinus, la revisión latina de Lexicon y el Lector Griego. Funciona sin conexión tras la instalación y cubre las glosas escolares, no todas las acepciones de los diccionarios. Al pulsar un resultado se consulta el lema, incluidos sus posibles homónimos. Vuelve a Español para recuperar la lista.

En la consulta directa, los originales franceses se despliegan desde cada artículo. El botón Gaffiot mantiene la consulta directa del original.

## Uso

En macOS, abre **Abrir Lexicon Classicum.command** en la carpeta del sitio estático. El lanzador abre la webapp en [127.0.0.1:8765](http://127.0.0.1:8765/) y mantiene la misma dirección para conservar los diccionarios instalados en cada navegador. La apertura directa de `index.html` muestra cómo iniciar la aplicación.

1. Al abrir el sitio compilado se instalan automáticamente los cuatro recursos y los índices de respaldo. Si falla una descarga, se puede reintentar sin reinstalar lo que ya está verificado. Ajustes mantiene la importación manual.
2. En Automático, escribe una palabra en alfabeto latino o griego. La lista muestra los lemas, indicaciones gramaticales y la glosa escolar española disponible. Usa las flechas y Enter, pulsa un resultado o envía la forma completa. Para escribir griego con teclado latino elige Griego y escribe `anthropos`, `physis` o código beta como `a)/nqrwpos`.
3. Lee las acepciones y el análisis. Pulsa una lectura para subrayarla o vuelve a pulsarla para desmarcarla. Se conservan las alternativas y las correcciones docentes. Las glosas provisionales y las definiciones en inglés se identifican junto al lema.
4. Puedes copiar el enunciado, añadir un significado o consultar los paradigmas. La traducción automática del francés al español funciona tras instalar Bergamot. Para valenciano/catalán se utiliza el traductor local del navegador o una consulta explícita a Apertium. El PDF Komarov y el paquete ampliado de paradigmas generados por Morpheus siguen siendo opcionales.

Tras la primera instalación la PWA funciona sin conexión. Puedes solicitar almacenamiento persistente en Ajustes. Se conserva el modo de carpeta privada con `node scripts/build-release.mjs build/rc-site --local-resources .lexicon-local`. El lanzador local debe conservar juntas las carpetas `rc-site` y `rc-site.resources`. El paquete portable de código mantiene su propio contrato. [Motor portable](docs/lexicon-classicum.md) · [Conservación y restauración privadas](docs/conservacion.md).

## Paginación y límites

La edición PDF cotejada contiene 1.440 páginas físicas y 44.366.323 bytes; SHA-256 `20b59aee5c322423474e7f33d7737a05fed7ab9a8b06c8b6deb50fb4c7fa8b47`. [Ejemplar cotejado](https://www.alesiajura.fr/Dico_latin_franc_Gaffiot%202016.pdf).

La auditoría del JSON verificó las 72.163 entradas. El cotejo Poppler obtuvo 33.057 coincidencias directas, 10.399 corroboradas y 25.215 estimadas, sin inversiones de orden. La extracción PDF.js en Chromium y WebKit obtuvo 33.045 directas, 10.396 corroboradas y 25.225 estimadas. Las estimadas se etiquetan como aproximadas; si falta una página, puede ofrecerse un intervalo delimitado por anclas textuales. La página física no equivale necesariamente al folio impreso. No se asigna un número ficticio.

La agrupación de citas y los fragmentos franceses son interpretaciones locales del marcado original, no una edición filológicamente certificada. No se afirma que todas las correspondencias ejemplo/glosa estén revisadas. Las pruebas WebKit en Linux no sustituyen la prueba en iPad/iPhone reales.

## Preparación y validación

Node.js 22 o superior, npm, Python 3 y unzip. `node --test` ejecuta las pruebas unitarias. `node scripts/build-release.mjs site` prepara el paquete estático completo con PDF.js y Bergamot verificados; servir `site/` por HTTPS o localhost. El flujo Release package preview genera el paquete sin publicar. Publish Lexicon Classicum Pages se ejecuta al actualizar main o manualmente en esa rama, y requiere configurar GitHub Pages para Actions. No se despliega desde la rama de desarrollo.

`node scripts/package-core.mjs build/lexicon-core --complete` genera el motor combinado para otras webapps. La cualificación privada se ejecuta con `node scripts/classicum-local-smoke.mjs chromium` y `node scripts/classicum-local-smoke.mjs webkit`, con los recursos verificados en `.lexicon-local/` y Bergamot preparado en `build/bergamot/`.

Los flujos de navegador comprueban el JSON original, homógrafos, ligaduras, remisiones, Collatinus explícito y consulta offline; traducción neuronal con el origen inaccesible; importación del PDF auténtico, cobertura, renderizado no vacío y reapertura offline. La auditoría del corpus y el cotejo Poppler son independientes. La web incluye los JSON verificados comprimidos y los índices de consulta. Los bancos de pruebas y el PDF quedan fuera.

Para generar un índice local alternativo con Poppler: `node scripts/index-pages.mjs gaffiot.json Gaffiot2016.pdf paginas.json`; importar ambos archivos juntos. Se conserva la compatibilidad con índices anteriores.

## Fuentes y licencias

- Gaffiot 2016, komarov-1.1 (2 de mayo de 2016), Gérard Gréco, Mark De Wilde, Bernard Maréchal y Katsuhiko Ôkubo. © Gérard Gréco 2015–2016; fuente consultada 23.10.2017. [Edición original](http://gerardgreco.free.fr/spip.php?article47), [conversión JSON](https://github.com/Gaffiot/digital-gaffiot-json), [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). Se conserva el JSON original íntegro comprimido con gzip. La presentación y las traducciones se producen en el navegador.
- Collatinus/Examinator, recursos fijados de [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/8061def707690189f1d3b5aa2f2c3cf1326ea182), GPL v3 según el código de Examinator. Los cuatro archivos fijados se conservan en `vendor/collatinus/` con sus huellas Git originales y atribución. Se conservan la licencia y `FUENTES.md`. La compilación genera un índice inverso independiente a partir de los paradigmas del motor.
- Gentium Plus: [Google Fonts](https://github.com/google/fonts/tree/main/ofl/gentiumplus), SIL Open Font License 1.1, `fonts/OFL.txt`.
- PDF.js 6.0.227: [Mozilla PDF.js](https://github.com/mozilla/pdf.js), Apache 2.0, licencia en el paquete opcional.
- Bergamot 0.4.9 y modelos Firefox Translations. La instalación verifica los archivos y el traductor funciona localmente. [Fuentes y licencia MPL 2.0](experimental/BERGAMOT-NOTICE.md).
- Los [índices de Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/14b5e650e76029a4b4aad1d0c42fcb932be96b2a/lexicon-backup) aportan glosas de Lector Griego y concordancias de Universal Dependencies, UniMorph, GLAUx, Vanessa Gorman y Morpheus. [Autores y licencias de cada componente](integraciones/c32/scrinium/lexicon-backup/licenses/Lexicon.txt).
- [Definiciones breves de Logeion y Perseus](https://github.com/helmadik/shortdefs/tree/53d50e3f304cf78dc1d5ef890e4fa50d58d3d747), recopiladas por Helma Dik, University of Chicago y Tufts University. Se conservan separadas de las glosas en español.
- Bailly 2020 4.8 conserva los metadatos y licencias de su edición StarDict original. [Instalación](docs/bailly-install.md).
- Eulexis conserva el código, la licencia GPL 3 y la atribución del lector fijado. [Procedencia](vendor/eulexis/PROVENANCE.md).
- Morpheus utiliza formas generadas con Alpheios mediante Libmorpheus. Cada grupo conserva el identificador de consulta, sus rasgos y variantes. [Aviso del paquete](vendor/morpheus/libmorpheus-data-NOTICE) · [Procedencia de los datos](vendor/morpheus/MORPHEUS-DATA.json).

## Herramientas de lectura y copia
La tarjeta del lema reúne la cabecera y las desinencias/géneros marcados al inicio del artículo. La copia HTML conserva cursivas, ligaduras originales y género en redonda; dispone de alternativa de texto plano. El formato docente se limita a paradigmas con patrones explícitos o comprobados; en caso contrario se conserva el original. La copia con significado permite elegir fragmentos, editar la traducción, elegir francés (predeterminado), español, valenciano/catalán, inglés u otro idioma manualmente. La traducción automática a idiomas distintos del español depende del traductor nativo del navegador; Bergamot sólo admite español vía inglés. Se incluye copia de ejemplos y referencia, índice de acepciones, búsqueda interna, favoritos/historial local, navegación por ordinal, cantidades vocálicas y lectura bilingüe. La fuente original nunca se reescribe.

El formato docente usa las cabeceras explícitas, los patrones de abreviación cotejados y los testimonios de Collatinus para resolver abreviaturas compatibles. Conserva las alternativas y señala el cotejo. Si quedan partes ambiguas, mantiene la cabecera del Gaffiot. El formato docente se copia sin cantidades vocálicas.

El flujo de prueba del diccionario comprueba también el contrato HTML/texto del portapapeles con un adaptador de prueba, el diálogo de significado, las preferencias, el historial y favoritos persistentes, la búsqueda interna y el ancho móvil. El cotejo del corpus comprueba los 12 modelos docentes contra la fuente real y la construcción de enunciados de todas las entradas. El pegado enriquecido real en Word/Pages de iPad debe probarse físicamente.

El diálogo incluye vista previa enriquecida seleccionable, alternativa de texto plano plegada, filtro para artículos largos y atributo de idioma en el HTML copiado. Si el navegador no admite HTML en el portapapeles, se informa explícitamente y se conserva la vista previa con cursivas.

## Infraestructura de validación
Las pruebas Chromium y WebKit usan la imagen oficial de Playwright 1.51.1 sobre Ubuntu Noble, con navegadores y dependencias del sistema preinstalados. No ejecutan apt ni reinstalan navegadores en cada prueba. Las acciones conservan una caché npm y, para Bergamot, una caché direccionada por SHA-256; cada modelo recuperado se comprueba de nuevo y se descarga otra vez si no coincide. No se cachean el diccionario ni el PDF original. Estas cachés quedan fuera del paquete estático de publicación.

La 0.3.4 elimina las tarjetas y organiza la consulta como diccionario: buscador, lista plana y artículo continuo. Traducción desde el artículo o el diálogo de copia: si no hay motor compatible instalado, se puede descargar el motor español directamente desde la consulta (unos 50 MB); después funciona offline. Se prefiere Bergamot instalado y se gestiona el fallo del traductor nativo. Los artículos se traducen en grupos más cortos, con resultados incrementales.

La prueba integral de traducción ahora instala el diccionario original, pulsa Traducir sin motor nativo, provoca un error temporal de descarga y verifica el reintento, traduce el significado del artículo y el diálogo de copia, y repite la traducción sin conexión. Una búsqueda con un único resultado muestra directamente el artículo; el enunciado de copia se consulta en Más para evitar duplicarlo.

La traducción reintenta las respuestas vacías con normalización tipográfica y, en Bergamot, con las dos etapas por separado. Los fragmentos no traducidos se conservan en francés, no interrumpen los demás ni se presentan como una traducción. El otro motor disponible recibe únicamente los fragmentos pendientes. Se indica si la traducción es parcial, también al copiar significados. Las pruebas incluyen respuestas vacías deterministas y glosas cortas con el motor real.

La consulta Traducir procesa el artículo completo en una sesión del motor, excepto artículos excepcionalmente extensos (límite de 600 fragmentos o 160.000 caracteres por parte). Una selección de texto es una opción explícita, no sustituye al artículo por defecto. Se expanden las abreviaturas francesas inequívocas qqn y qqch sólo en la entrada al motor; el original permanece intacto. Las traducciones se distinguen con ES y se comprueba el artículo real SUMO, incluidas las acepciones iniciales y tardías, en una pantalla móvil de Chromium y WebKit.

Si el traductor nativo no devuelve todos los resultados, la siguiente consulta ofrece la descarga explícita del motor local en vez de insistir con el mismo motor. Para fragmentos que no se logran traducir se ofrece un enlace explícito a Google Translate; no se transmite nada automáticamente. El enlace contiene un único fragmento pendiente (máximo 1.800 caracteres). La traducción automática vía inglés puede confundir el infinitivo con el imperativo; no es una traducción lexicográfica revisada.

La traducción en línea es una acción explícita dentro del artículo y el diálogo de copia, mediante la API pública Apertium (fra→spa y fra→cat). No se envían consultas al abrir un artículo ni de forma automática. Sólo se envían los fragmentos franceses solicitados, en lotes acotados, sin credenciales ni datos de usuario. El servicio público puede fallar o limitar el uso; se mantiene el motor local y la alternativa web. La traducción local realiza una prueba de funcionamiento al iniciar el modelo, antes de anunciar resultados. La prueba en un dispositivo iOS real sigue pendiente.

La API de Apertium usa el servidor principal y, ante un error temporal, su servidor beta del mismo proveedor. Las sondas externas comprobaron traducciones reales de francés a español y catalán, con CORS. La prueba de interfaz con respuestas deterministas es independiente de la sonda real; no equivale a certificar el servicio externo ni el hardware iOS.

### Prioridad de las traducciones escolares

En consultas automáticas en español, el puente compartido coteja la identidad del lector con el lema y el identificador de Lexicon. Una glosa española inequívoca de una lectura exacta tiene prioridad. Las selecciones de análisis y las correcciones manuales se mantienen. Si falta evidencia, se conserva la propuesta del lector. El anfitrión sigue a cargo de la segmentación y del contexto. En Kibotos la consulta léxica se presenta junto al análisis del pasaje.

La comparación de lectores se ejecuta en GitHub Actions con textos públicos. Cuenta la presencia de al menos una glosa por aparición y contrasta por separado los lemas de Kibotos. Estas medidas no certifican el sentido contextual.

### Personas en contexto

Escribe *Titus Labienus*, *T. Labienum* o *Iulius Cæsar*. En un pasaje pega también las palabras que rodean el nombre. Para abrir las fichas morfológicas usa los botones de cada palabra. Una identificación requiere un nombre compuesto de la lista con casos compatibles o la coincidencia de siete palabras en la posición indexada. La búsqueda funciona en el navegador. El índice contiene firmas de texto, sin consultas remotas por palabra.

El motor expone `identifyPeople(text)`. Devuelve posiciones UTF-16 de inicio y fin, identificador de persona, enunciado, traducción, nota y procedencia. En el puente escolar los homónimos con identidades distintas conservan su traducción común en los glosarios agrupados por lema. Las identificaciones quedan en cada aparición. Las variantes ortográficas y los extractos breves pueden impedir una coincidencia. El repertorio es selectivo.

Fuentes de los pasajes y de las notas escolares: ediciones Perseus de César e Hircio (BG I–VIII y BC I–III), Nepote, Plauto, Virgilio y Ovidio en Scrinium, Eutropio (The Latin Library), discursos y textos del banco PAU de Scrinium, y ediciones Perseus de Pseudo-Apolodoro, Jenofonte, Lisias y Platón distribuidas por Kibotos. Las notas son síntesis editoriales de Lexicon. Para reproducir las firmas, ejecutar `python3 scripts/person-index.py RUTA_SCRINIUM RUTA_KIBOTOS` desde la raíz con las bibliotecas compiladas. Las reglas de atribución por pasaje están en ese script.

Ejemplos de control en las fuentes: [Diviciaco en BG 2.4](https://beta.perseus.tufts.edu/urn%3Acts%3AlatinLit%3Aphi0448.phi001.perseus-eng2%3A2.4/), [los emisarios en BC 1](https://classics.mit.edu/Caesar/civil.1.1.html) y [Ciro en Anábasis 1.1](https://beta.perseus.tufts.edu/urn%3Acts%3AgreekLit%3Atlg0032.tlg006.perseus-eng2%3A1.1/).

La función `identifyUnits(text)` reúne personas y locuciones por posición. Para consultar solo expresiones se usa `identifyExpressions(text)`. Por ejemplo, *tribunos plebis* se enuncia *tribunus plebis* y mantiene las dos lecturas morfológicas.
