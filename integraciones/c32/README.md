# Lexicon Classicum · Motor escolar C32

[Descargar el motor y sus índices](https://github.com/ArchaiosMagister/LexiconClassicum/releases/tag/lexicon-c32) · [Consultar el control por curso, asignatura, banco y unidad](cobertura.csv)

## Qué se ha comprobado en Generador

Se han recorrido los bancos completos de examen y repaso de 2026/27 y 2027/28. Las cifras cuentan las apariciones de las palabras, también las repetidas, y cada oración en la edición y banco donde se ofrece.

| Asignatura | Unidades por curso | Oraciones | Palabras | Incidencias de cobertura |
|---|---:|---:|---:|---:|
| Latín 4.º ESO | 8 | 1.518 | 8.061 | 0 |
| Latín I | 10 | 2.895 | 18.973 | 0 |
| Griego I | 14 | 2.706 | 21.360 | 0 |
| Total | 32 | 7.119 | 48.394 | 0 |

La comprobación ejecutó el sitio empaquetado en Chromium, con un perfil limpio y el vocabulario exigible visible. Se compararon el identificador, la unidad y el texto de cada oración con el banco fuente. Se formaron 568 lotes de hasta 14 oraciones, sin mezclar unidades, asignaturas ni tipos de banco. Se cotejaron las palabras en su orden original y los enunciados y traducciones disponibles antes de agrupar las entradas repetidas. También se revisó el glosario de impresión de la página en ambos idiomas, con 31.193 entradas agrupadas por idioma. La prueba detecta huecos, avisos de traducción pendiente y determinados restos de etiquetas lexicográficas.

Esta prueba mide cobertura y permite detectar regresiones. No certifica que cada acepción sea la mejor posible ni que todos los análisis sintácticos sean inequívocos. Quedaron 280 propuestas de agrupación verbal en latín para revisión, contabilizadas aparte. El recuento cubre el banco de oraciones de Generador. Las pruebas de Scrinium comprueban la integración en Examinator y Cuadernos.

## Lecturas y contexto

- El glosario de Generador incluye 604 fichas bilingües de apoyo aplicables a 2.212 apariciones. Se comprueba que la oración, su identificador, la posición y la palabra coinciden. El recuento incluye lecturas preventivas. Los cambios de banco obligan a revisar las coincidencias que hayan variado.
- En latín se consideran el verbo regente, la presencia de acusativo y la coordinación. En el pasaje de César con *instituit*, se proponen *munire*, *comportare* y *exspectare* como infinitivos de presente activo. También se comprueba el orden inverso en *Caesar constituit frumentum comportare*.
- En griego se usan la concordancia inmediata con el artículo y el régimen de preposiciones de caso único, como ἐν. Se conserva la ambigüedad cuando las pistas permiten más de una lectura. ἅμαξαν remite a ἄμαξα, –ης (ἡ) ‘carro’.
- Los lectores se conservan. Las decisiones docentes tienen prioridad sobre la ayuda automática y las alternativas siguen disponibles. Las propuestas contextuales son orientativas.

## Versiones y comprobaciones

[Generador](https://github.com/ArchaiosMagister/GeneradorExamenes/tree/45d22a14ec290bbf9b8337c9192731d2e731a17d) usa el cargador y lexicon-c27.bin, cuyo nombre se conserva por compatibilidad. La compilación de los dos cursos incorpora scripts/bank-readings.json. [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/5b5dbe0e76afefefcde37aa5c0f6b4eb7a6dc894) integra el motor mediante scripts/lexicon-backup.mjs y lexicon-backup/puente.mjs.

En la carpeta Lexicon-C32 del ZIP extraído, ejecutar con Python 3 y Node 22 o posterior.

~~~sh
python3 verificar.py
node --test contexto.test.mjs
node verificar.mjs generador scrinium
~~~

Para repetir el control de cobertura, usar la versión enlazada del repositorio de Generador y Chromium con Playwright. Desde la raíz de ese repositorio se prepara y sirve el sitio en una carpeta nueva.

~~~sh
destino="$(mktemp -d)/sitio"
bash scripts/pack-site.sh "$destino" "$(git rev-parse HEAD)"
python3 -m http.server 8278 --bind 127.0.0.1 --directory "$destino"
~~~

En otra terminal, desde la carpeta de esta integración, indicar la ruta del repositorio de Generador. Si Playwright se instaló en otro directorio, se puede indicar la ruta absoluta de su módulo mediante PLAYWRIGHT_PATH. Cada línea del resultado corresponde a un lote. Cualquier incidencia produce un código de salida distinto de cero.

~~~sh
generador=/ruta/al/repositorio/GeneradorExamenes
for curso in 2026 2027; do
  for grupo in l g; do
    node comprobar-bancos.mjs "$generador" http://127.0.0.1:8278/ "$curso" "$grupo" || exit 1
  done
done
~~~

C32 identifica la integración escolar y es independiente de la versión del diccionario personal. [Créditos y condiciones por recurso](scrinium/lexicon-backup/licenses/Lexicon.txt). Uso docente no comercial. El paquete conserva las licencias y excluye los borradores docentes y los diccionarios completos de Gaffiot y Bailly.
