# MagisterGaffiot

PWA de consulta personal del Gaffiot 2016, sin servidor ni registro. Primera base de desarrollo: 0.1.2.

## Consulta
- Descarga expresa del JSON original (o importación del mismo archivo), comprobando tamaño y huella Git.
- Búsqueda directa, normalización gráfica y homógrafos; búsqueda por prefijo.
- Marcado TeX interpretado sin ejecutar TeX ni HTML. Vista estructurada por marcas editoriales, e íntegra y fuente literal.
- Motor morfológico opcional: descarga local de los cuatro recursos fijados de Scrinium/Examinator, sin copiar esos recursos a este repositorio. Se conservan todos los candidatos de Collatinus para consultas de una sola palabra.
- Almacenamiento local IndexedDB, caché de aplicación independiente y tema adaptable.
- Tipografía de consulta seleccionable: Palatino (predeterminada, con alternativas del sistema) o Gentium Plus. Preferencia persistente; Gentium incluye las cuatro variantes originales, disponibles offline tras almacenar la aplicación. La fuente literal conserva su tipografía monoespaciada.
- En la vista por acepciones, los separadores y saltos explícitos del Gaffiot delimitan bloques visuales; no se deducen correspondencias entre ejemplos y traducciones.

Para probar: servir el directorio por HTTP local (p. ej. `python3 -m http.server 8000`) o HTTPS. Abrir la raíz. `node --test` ejecuta las pruebas del núcleo. No necesita npm para la aplicación.

## Límites de 0.1.2
No constituye una edición nueva ni certificada del diccionario. La vista estructurada usa marcas explícitas; no infiere nuevas acepciones ni asociaciones ejemplo-traducción. Pendientes: auditoría exhaustiva de macros con el corpus real, emparejamiento de ejemplos con traducción mediante evidencia explícita, análisis de grupos (p. ej. perfectos deponentes), traducción local francés-castellano, índice de páginas cotejado contra el PDF y pruebas WebKit/iPad de rendimiento y almacenamiento. No se ofrece traducción ni número de página ficticios.

## Fuentes
Gaffiot 2016, komarov-1.1 (2 de mayo de 2016), Gérard Gréco, Mark De Wilde, Bernard Maréchal y Katsuhiko Ôkubo. © Gérard Gréco 2015–2016; fuente consultada 23.10.2017; conversión JSON: https://github.com/Gaffiot/digital-gaffiot-json. Última versión de la fuente: http://gerardgreco.free.fr/spip.php?article47. CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/. El archivo no se redistribuye ni modifica: la presentación se deriva localmente para consulta personal. No exportar ni difundir adaptaciones de la fuente sin autorización.

El adaptador del marcado y el motor de análisis proceden del proyecto [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/8061def707690189f1d3b5aa2f2c3cf1326ea182); el motor Examinator declara GPL v3 en su código. Sus ficheros originales se obtienen directamente del repositorio de origen con autorización expresa del usuario.

Gentium Plus: archivos originales de [Google Fonts](https://github.com/google/fonts/tree/main/ofl/gentiumplus), cotejados con sus huellas Git. Licencia SIL Open Font License 1.1 en `fonts/OFL.txt`.
