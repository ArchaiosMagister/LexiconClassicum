# Reconocimiento y traducción de formas

La entrada unificada distingue los alfabetos. El modo Griego reserva la transliteración para evitar confundir una palabra latina con una transcripción. La lista de lemas conserva los homógrafos por ordinal. La consulta de una forma y la lectura de un artículo son operaciones separadas.

## Orden de consulta

1. Collatinus o Eulexis conserva cada lectura, con sus identificadores. En griego se comprueban la revisión y el lema al cruzarlos con Lector Griego. En latín se distinguen las glosas castellanas de las marcadas `ia`, que carecen de idioma declarado.
2. Se prueban las elisiones griegas con apóstrofo y algunas variantes latinas ante un fallo del análisis. La variante latina debe volver a pasar por el motor.
3. Hay un índice inverso de 2.049.385 formas latinas normalizadas generado a partir de los paradigmas de Collatinus. Se abre por inicial. Incluye la forma completa, el identificador de lema y las etiquetas de las lecturas. El índice griego de enunciados usa las etiquetas del mismo paquete Eulexis.
4. Se cotejan vocabulario docente, Universal Dependencies, GLAUx, Gorman, UniMorph, Morpheus y un suplemento escolar. Las recuperaciones limitadas al lema se identifican en pantalla. El último recurso son las [definiciones breves de Logeion y Perseus](https://github.com/helmadik/shortdefs), en inglés. Los enlaces a Logeion son voluntarios.
5. Cada forma ofrece sus lecturas por separado. El subrayado es manual. Los temas de la tercera latina se obtienen del modelo y del enunciado. Por convención escolar, *canis* e *iuvenis* se señalan como casos mixtos con flexión consonántica y genitivos *canum* e *iuvenum*. Se distinguen de *urbs*, de genitivo plural *urbium*. Véanse [Allen y Greenough, § 62](https://dcc.dickinson.edu/grammar/latin/3rd-declension-liquid-and-nasal-stems-m-f) y [los temas mixtos en el material de la Junta de Andalucía](https://edea.juntadeandalucia.es/bancorecursos/file/2f867afe-f3db-4c3e-8c57-8e4c82433528/1/es-an_2018062212_9112443.zip/23__los_temas_mixtos.html). En la [primera griega](https://latin.santiagoapostol.net/gramatica_griega/primera_declinacion.html) se cotejan nominativo y genitivo para distinguir α, η y alternancia α/η. Si faltan datos se omite el rasgo.

## Cobertura de la versión 1.2

[Informe de las dos pasadas y del lector de Kibotos](audits/consulta-escolar-2026-12.json)

| Muestra | Apariciones | Lema directo | Con lema y glosa en castellano | Solo provisional |
|---|---:|---:|---:|---:|
| Generador, latín | 27.034 | 27.022 | 27.034 | 0 |
| Generador, griego | 21.388 | 21.251 | 21.388 | 0 |
| Kibotos, banco griego | 2.170 | 2.128 | 2.170 | 0 |
| Scrinium, banco latino | 42.209 | 42.085 | 42.209 | 0 |
| Pseudo-Apolodoro, Biblioteca I–III | 27.261 | 26.915 | 27.261 | 0 |
| Pseudo-Apolodoro, Epítome I–VII | 7.907 | 7.703 | 7.907 | 0 |
| Jenofonte, Anábasis I–VII | 57.172 | 55.804 | 57.172 | 0 |
| César e Hircio, De bello Gallico I–VIII | 51.300 | 51.161 | 51.300 | 0 |
| César, De bello civili I–III | 32.338 | 32.249 | 32.338 | 0 |
| **Total** | **268.779** | **266.318** | **268.779** | **0** |

En los bancos escolares se han resuelto las 39 apariciones sin glosa y las 2.835 que dependían de una glosa provisional. El repertorio castellano revisado contiene 3.243 identidades de Collatinus, incluidos homónimos. Se han modificado 199 glosas. Las demás conservan la redacción breve tras revisar el vocabulario y las correspondencias de nombres propios. Para aplicar cada glosa deben coincidir el identificador de Collatinus y el lema. El lector conserva el texto original y las correcciones del profesor. Fuera de la muestra pueden aparecer otras entradas con el marcador original `ia`.

Cada aparición debe disponer de al menos una pareja de lema y glosa española. Se comprueba también que ninguna de las alternativas ofrecidas lleve una glosa provisional. La consulta se repite con el motor publicado para los lectores. Se conservan las repeticiones, se deduplican por cadena los pasajes de Scrinium y se cuentan por separado los bancos y las obras completas, incluso si comparten pasajes. Los alfabetos se normalizan a NFC y se guardan las elisiones. Una forma con datos de flexión incompletos puede aportar un lema y su significado. Cada lector aplica sus propios filtros y respeta las elecciones previas.

La medida es de cobertura léxica sobre los mismos textos empleados para mejorar el repertorio. La elección contextual de homónimos, sentidos y análisis sigue en manos del lector. No se ha revisado manualmente cada una de las apariciones. Los numerales reciben su valor y los nombres propios, su equivalente o transcripción. Hay errores de transcripción y restos editoriales que no permiten recuperar la palabra completa. Por ejemplo, *Εὐρυ…* queda identificado como comienzo de nombre ante una laguna de la edición. El recuento incluye ese fragmento identificado.

## Ediciones y criterios

- [Pseudo-Apolodoro, Biblioteca y Epítome](https://github.com/PerseusDL/canonical-greekLit/tree/daa9bbe6fd77ade271b9fd90838dddd1edb6ea55/data/tlg0548), edición de J. G. Frazer, 1921. [Jenofonte, Anábasis](https://github.com/PerseusDL/canonical-greekLit/tree/daa9bbe6fd77ade271b9fd90838dddd1edb6ea55/data/tlg0032/tlg006), edición de E. C. Marchant, 1904. Se recorre el cuerpo griego, incluidas citas y supresiones transmitidas, separando las notas y la bibliografía. Se recompone *παραβάτης* donde la fuente divide la palabra. Otra comprobación recorre los pasajes tal como los muestra Kibotos, incluidas las uniones accidentales al ocultar marcas editoriales. Esta segunda muestra se solapa con la anterior y se informa aparte.
- [César e Hircio, De bello Gallico, edición de T. Rice Holmes, y César, De bello civili, edición de A. G. Peskett](https://github.com/PerseusDL/canonical-latinLit/tree/0700a6b7e010707367502a83e08e99ebbbb3666c/data/phi0448), 1914. Se recorren las líneas de texto de Scrinium sin los encabezados. Se ofrecen lecturas alternativas manteniendo la grafía consultada, entre ellas [II milia en II, 40](https://latin.packhum.org/loc/448/2/65/821-826%2C1191-1196) frente a H milia, y [illatis en II, 2](https://www.r-site.org/f_lat/caesar/caesar_de_bello_civili.pdf) frente a Ibitis. Hay grafías como *mi* por *IIII* o *dic* por *die* que también pueden corresponder a palabras independientes. Las propuestas no se aplican como enmiendas al texto fuente.
- Perseus Digital Library, Tufts University. Se conservan las fuentes y licencias de las ediciones [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). El informe publica recuentos agregados. El glosario latino adaptado de Collatinus de Yves Ouvrard y Philippe Verkerk se distribuye con su [licencia GPL](../vendor/collatinus/GPL-3.txt).

## Reproducción

Se usaron los datos de Generador `637b383`, Scrinium `80517ae` y Kibotos `b0a5069`. Compilar primero Scrinium y Lexicon e instalar Playwright para Chromium y WebKit. Servir en local los sitios de prueba bajo las [rutas de integración](../integraciones/v1/README.md). El control comprueba las huellas de las cinco ediciones, falla si faltan glosas o quedan provisionales y guarda únicamente recuentos y excepciones de forma predeterminada.

```sh
node scripts/audit-corpora.mjs http://127.0.0.1:8965/LexiconClassicum/ ../GeneradorExamenes ../Scrinium ../Kibotos build/web
SHARED=1 node scripts/audit-corpora.mjs http://127.0.0.1:8965/LexiconClassicum/ ../GeneradorExamenes ../Scrinium ../Kibotos build/motor
node scripts/audit-kibotos.mjs http://127.0.0.1:8965/
node scripts/shared-browser-smoke.mjs http://127.0.0.1:8965/
```

Con el lanzador de la web local en el puerto 8765, `node scripts/launcher-browser-smoke.mjs site` comprueba el buscador y `node scripts/backup-browser-smoke.mjs` bloquea las cuatro fuentes principales, prueba la recuperación y comprueba también Logeion de forma aislada.
