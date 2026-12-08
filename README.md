# MagisterGaffiot

PWA de consulta personal del Gaffiot 2016, sin servidor ni registro. Primera base de desarrollo: 0.1.5.

## Consulta
- Navegación móvil: tras seleccionar un resultado se desplaza al artículo; alternativa de copia accesible aunque el portapapeles no esté disponible.
- Traducción opcional francés-castellano mediante la API `Translator` del navegador (sin servicio remoto de traducción ni claves). Traduce una selección del usuario o las glosas francesas identificadas en Acepciones, sin sustituir el original. En navegadores incompatibles se puede copiar el texto francés; la traducción automática no está garantizada en iPad/iPhone. Las traducciones son efímeras y no revisadas.
- Actualización explícita desde Ajustes, con activación de la nueva caché y recarga controlada sin borrar los datos IndexedDB.
- Descarga expresa del JSON original (o importación del mismo archivo), comprobando tamaño y huella Git.
- Búsqueda directa, normalización gráfica y homógrafos; búsqueda por prefijo.
- Marcado TeX interpretado sin ejecutar TeX ni HTML. Vista estructurada por marcas editoriales, e íntegra y fuente literal.
- Motor morfológico opcional: descarga local de los cuatro recursos fijados de Scrinium/Examinator, sin copiar esos recursos a este repositorio. Se conservan todos los candidatos de Collatinus para consultas de una sola palabra.
- Almacenamiento local IndexedDB, caché de aplicación independiente y tema adaptable.
- Tipografía de consulta seleccionable: Palatino (predeterminada, con alternativas del sistema) o Gentium Plus. Preferencia persistente; Gentium incluye las cuatro variantes originales, disponibles offline tras almacenar la aplicación. La fuente literal conserva su tipografía monoespaciada.
- En la vista por acepciones, los separadores y saltos explícitos delimitan bloques visuales. Se presenta la cita clásica marcada por `cl`, sus referencias y el texto francés inmediato cuando una referencia numerada acaba en coma y la continuación tiene un límite inequívoco. Casos dudosos, referencias cruzadas y glosas con marcado mezclado conservan el flujo original. No se altera ni se redistribuye el JSON.
- Acceso externo a la búsqueda de facsímiles de 1934 en Lexilogos y al PDF completo de 2016; se distinguen ambas ediciones. El JSON examinado no incluye la paginación del PDF de 2016.

Para probar: servir el directorio por HTTP local (p. ej. `python3 -m http.server 8000`) o HTTPS. Abrir la raíz. `node --test` ejecuta las pruebas del núcleo. No necesita npm para la aplicación.

## Límites de 0.1.5
No constituye una edición nueva ni certificada del diccionario. La vista estructurada usa marcas explícitas y una regla conservadora de presentación, examinada en cinco muestras de 60 registros del JSON original; no certifica todas las correspondencias. Las pruebas unitarias son sintéticas y no reproducen las entradas originales. Pendientes: auditoría exhaustiva de macros y ampliación de las correspondencias verificadas, análisis de grupos (p. ej. perfectos deponentes), motor de traducción local compatible con iPad/iPhone, índice de páginas cotejado contra el PDF y pruebas WebKit/iPad de rendimiento y almacenamiento. No se ofrece número de página ficticio. El enlace de 1934 busca el lema en un servicio externo y no certifica la ubicación exacta de cada homógrafo; el enlace de 2016 abre el documento completo.

## Fuentes
Gaffiot 2016, komarov-1.1 (2 de mayo de 2016), Gérard Gréco, Mark De Wilde, Bernard Maréchal y Katsuhiko Ôkubo. © Gérard Gréco 2015–2016; fuente consultada 23.10.2017; conversión JSON: https://github.com/Gaffiot/digital-gaffiot-json. Última versión de la fuente: http://gerardgreco.free.fr/spip.php?article47. CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/. El archivo no se redistribuye ni modifica: la presentación se deriva localmente para consulta personal. No exportar ni difundir adaptaciones de la fuente sin autorización.

El adaptador del marcado y el motor de análisis proceden del proyecto [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/8061def707690189f1d3b5aa2f2c3cf1326ea182); el motor Examinator declara GPL v3 en su código. Sus ficheros originales se obtienen directamente del repositorio de origen con autorización expresa del usuario.

Gentium Plus: archivos originales de [Google Fonts](https://github.com/google/fonts/tree/main/ofl/gentiumplus), cotejados con sus huellas Git. Licencia SIL Open Font License 1.1 en `fonts/OFL.txt`.
