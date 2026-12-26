# Orden contextual de lecturas

Los recuentos y pesos de rank-la.mjs y rank-grc.mjs son adaptaciones de [UD Latin PROIEL](https://github.com/UniversalDependencies/UD_Latin-PROIEL) y [UD Ancient Greek PROIEL](https://github.com/UniversalDependencies/UD_Ancient_Greek-PROIEL) de Dag Haug y el proyecto PROIEL (CC BY-NC-SA 3.0), [UD Latin Perseus](https://github.com/UniversalDependencies/UD_Latin-Perseus) de Giuseppe G. A. Celano, Daniel Zeman y Federica Gamba y [UD Ancient Greek Perseus](https://github.com/UniversalDependencies/UD_Ancient_Greek-Perseus) de Giuseppe G. A. Celano y Daniel Zeman (CC BY-NC-SA 2.5). Estos modelos se distribuyen bajo [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/).

El programa `node scripts/train-order.mjs` lee únicamente los cuatro archivos de entrenamiento de las revisiones fijadas en el código. Genera en build/rank los datos JSON que se exportan como módulos. Extrae frecuencias de formas y lemas, transiciones de caso en secuencias de tres posiciones y pesos de una regresión logística multinomial para los casos nominales. No necesita documentos de usuario.

## Interpretación

El orden en analyzeWords se aplica a los candidatos de cada forma. Para consultar el orden de origen, usar la opción `order: 'source'`. La vista rankSentence devuelve propuestas separadas por posición UTF-16 y complete las entrega en ranking. La opción de perfil guarded mantiene la prioridad inicial si falta evidencia de forma o hay poca separación entre las puntuaciones de caso. El perfil experimental sin filtro se puede reproducir con `profile: 'full'` en orderEntries y rankSentence. Las puntuaciones no son probabilidades calibradas. No se asigna un número, género o identidad docente a partir de un caso ambiguo.

La comparación usa los trabajadores de Genuensis sin modificarlos. El primer resultado se utiliza cuando no hay prioridad explícita. Los vectores de resultados contienen Lexicon anterior, lector externo y Lexicon candidato, en ese orden. Las métricas independientes excluyen además las frases repetidas en el entrenamiento de Perseus. Cada cambio de acierto y error se registra por aparición. Ninguna mejora de la media garantiza conservar el acierto individual.

El perfil cautious exige treinta ejemplos unánimes y protege los lemas que comparten un caso con el primero. El margen mínimo de nueve puntos incluye las tres transiciones de trigramas que dependen de la decisión y mantiene los límites de oración. En latín conserva el acusativo inicial frente al nominativo en formas en -a, compatibles con el neutro plural. Se conserva strict como opción para reproducir los umbrales anteriores.

La comparativa utiliza el módulo de ordenación de la revisión publicada 31b29f5 descargado por el flujo de pruebas como baseline-order.mjs. El control de publicación comprueba cada aparición en primer lema, lema contextual y lema con caso. El vector trial recoge ganancias y pérdidas de lema, ganancias y pérdidas conjuntas y pérdidas de primer lema del perfil experimental balanced. Los perfiles balanced, guarded y full pueden desplazar aciertos previos. Los conjuntos reutilizados para detectar errores son pruebas de regresión, sin garantía de generalización a otros textos.

## Árbitro de confianza

El perfil predeterminado consensus conserva las reglas de cautious y consulta rank-consensus.mjs, generado exclusivamente con las particiones train de PROIEL y Perseus citadas arriba. Exige acuerdo unánime de ambos corpus y un mínimo de tres observaciones en cada uno y doce en total. Si ambos respaldan el lema puede reducirse el mínimo de treinta a doce. Si todas las apariciones coinciden también en el caso, el margen contextual mínimo pasa de nueve a seis. El vector extra registra cambios de lema, lema y caso y pérdidas de primer lema frente a cautious.

arbitrateSentence(tokens,text,prior,external) admite votos opcionales {start,end,word,lemma,case} con posiciones UTF-16 y casos UD. Devuelve ranking y review por separado. El acuerdo externo con balanced nunca cambia automáticamente una decisión. Se descartan votos duplicados, desalineados o con selección previa. El motor no consulta servicios externos.

## Régimen y concordancia

En latín el margen general de consensus pasa a ocho y se reduce a cuatro cuando la preposición inmediatamente anterior respalda el caso elegido. En griego se exige además unanimidad de lema y caso entre los dos corpus para reducir el margen a cuatro, o a tres tras una preposición o artículo compatible. Se mantienen los candidatos originales. La comparación fija tanto el código como los datos de consenso de 31b29f5.

## Contraste selectivo con Genuensis

El anfitrión puede pasar los votos ya calculados a `complete(result,text,'es',votos)` con el formato de `arbitrateSentence`. Lexicon calcula su orden habitual y solo ejecuta el perfil balanced en las oraciones con discrepancias admisibles. Así conserva los vecinos necesarios para los trigramas. Los acuerdos de balanced con el lector externo se devuelven en `review` para revisión docente. Sin votos no se inicia otro lector ni se necesita conexión.

La regla de finalidad con *sum* se ejecuta antes del contraste. Exige una lectura de dativo singular documentada para cada miembro de la coordinación y una cópula contigua. En *quæ præsidio et ornamento sit* propone dos dativos de finalidad. En *in præsidio et ornamento sit* la preposición bloquea la propuesta.

## Integración local de Genuensis y comprobación frente a 62837fe

La ruta predeterminada usa la tabla de `rank-reader.mjs`, generada con los lectores de [latín](https://github.com/genuensis/lector-latino/tree/6e3a05c55dfd0514d1bd507a246172f103b49e92) y [griego](https://github.com/genuensis/lector-griego/tree/e3ca505b0e028af68a800673f5dc4565b0b05104). No ejecuta esos programas durante la lectura. Los datos derivados de entrenamiento mantienen las atribuciones y licencias UD indicadas al comienzo de este documento.

Para cada forma con consenso de lema y caso se toman las tres primeras apariciones de cada partición de entrenamiento. Se exige que las seis lecturas coincidan con el consenso. En latín se consulta el contexto del lector para las formas ambiguas. En griego el trabajador devuelve null para contexto y solo se usa la primera lectura léxica. Pasan el filtro 160 formas latinas y 667 griegas. El árbitro únicamente reduce a 1,5 el margen de la mejor trayectoria si el primer caso era vocativo, el caso propuesto es otro y el lema y el caso están respaldados. No cambia la ordenación de lemas. Se reutilizan las probabilidades de transición por tríos de etiquetas sin almacenar texto del usuario.

### Resultados locales

Las frases se excluyen si su secuencia normalizada aparece en cualquiera de los dos entrenamientos de su lengua. La primera variante desplazó un dativo correcto de *diei* en PROIEL latino y se descartó. Las cuatro pruebas iniciales cuentan como regresión tras esa decisión. Las tres últimas particiones se evaluaron después de fijar la restricción al vocativo. ITTB y LLCT son corpus distintos de los de entrenamiento. Se cuentan apariciones, incluidas las repeticiones.

| Partición | Palabras | Con caso | Aciertos de lema y caso previos | Ganados | Perdidos | ms antes | ms después |
|---|---:|---:|---:|---:|---:|---:|---:|
| Latín PROIEL test | 13902 | 7063 | 4739 | 1 | 0 | 91,37 | 84,65 |
| Latín Perseus test | 9121 | 4882 | 3029 | 0 | 0 | 56,74 | 53,96 |
| Griego PROIEL test | 13157 | 7537 | 5748 | 0 | 0 | 85,77 | 84,39 |
| Griego Perseus test | 18560 | 11065 | 8621 | 0 | 0 | 120,57 | 118,77 |
| Latín ITTB test | 25502 | 12020 | 6417 | 0 | 0 | 151,48 | 138,07 |
| Latín LLCT test | 20713 | 13435 | 6835 | 8 | 0 | 114,36 | 103,17 |
| Griego PROIEL dev | 13503 | 7856 | 6002 | 0 | 0 | 88,48 | 85,91 |

Los 97965 aciertos de lema se mantienen. Se recupera el genitivo de *modi* en *cuius modi* y ocho nominativos de *pars*. En ITTB un *modi* nominativo pasa de vocativo a genitivo y continúa mal. Los tiempos son medianas de cinco pasadas alternadas por versión en Node con los candidatos precalculados. Incluyen reglas deterministas, predicción, revisión editorial y orden contextual. Excluyen arranque, carga, análisis morfológico y presentación. La suma de medianas es orientativa.

### Reproducción

1. Preparar la distribución en `build/bench/LexiconClassicum` y los dos lectores con sus archivos JS y data en `build/bench/lector-latino` y `build/bench/lector-griego`, según las revisiones del flujo compare-readers. Servir build/bench en 127.0.0.1 puerto 8965.
2. En build/ud usar los archivos train y test fijados en scripts/fit-probability.mjs y las dos particiones train de Perseus del flujo. Añadir [ITTB](https://github.com/UniversalDependencies/UD_Latin-ITTB/blob/r2.16/la_ittb-ud-test.conllu), [LLCT](https://github.com/UniversalDependencies/UD_Latin-LLCT/blob/r2.16/la_llct-ud-test.conllu) y el dev de PROIEL griego como laITTB-test.conllu, laLLCT-test.conllu y grcDev-test.conllu.
3. Ejecutar `node scripts/capture-genuensis.mjs --train` para regenerar la tabla. Ejecutar el mismo programa sin argumentos y luego con `--extra` para obtener los candidatos en Chromium con Playwright.
4. Para la comparación actual añadir la partición dev latina de PROIEL como laDev-test.conllu y ejecutar también `node scripts/capture-genuensis.mjs --latin-dev`. Las cifras anteriores corresponden a la primera comparación histórica con 62837fe. El comprobador actual usa como referencia el perfil que ya recuperaba nueve casos.

## Segunda comparación por patrones

Se comparó cada aparición con la referencia UD y con la salida real del trabajador correspondiente. En latín se usa el código de la forma que elige contexte y, si falta, la primera lectura. En griego solo está disponible la primera lectura léxica. En las cuatro particiones iniciales, Genuensis acertaba 573 lemas latinos y 1580 griegos que Lexicon fallaba. Cuando ambos acertaban el lema, recuperaba además 1853 casos latinos y cuatro griegos. Esos recuentos describen oportunidades individuales, sin descontar errores en sentido inverso.

- En griego, una partícula, artículo, pronombre o verbo puede ganar a un homógrafo si tiene una única entrada exacta para el lema, al menos 40 apariciones y el 98 % de las observaciones de la forma en entrenamiento. Se mantienen los lemas nominales en conflicto. Una variante más amplia perdió aciertos en κακῶν y ἡμέρας. La nueva regla se aplica después de resolver la secuencia para conservar las lecturas vecinas.
- En latín, si el primer caso era vocativo y el contexto favorece nominativo, el margen baja a 1,5 cuando esos son los dos únicos casos o la firma de entrenamiento es nominativa. Se excluyen formas documentadas en vocativo en entrenamiento, llamadas con o y puntuación próxima de inciso o exclamación. No se convierte indiscriminadamente el acusativo neutro en nominativo.
- Para reducir el coste se evita ordenar candidatos cuando el consenso no podría cambiar el primero. La trayectoria de casos no necesita mapas de estados en los tramos con un solo camino. El motor conserva las correcciones y trabaja sin consultas externas.

Las cuatro primeras filas sirvieron para el diseño. Las otras cuatro se reservaron para la comprobación de esta iteración. Las particiones se habían usado en evaluaciones del proyecto, por lo que constituyen controles de regresión. Las cifras están medidas frente al perfil anterior con los nueve aciertos ya incorporados.

| Partición | Palabras | Nuevos lemas | Nuevos aciertos conjuntos | Pérdidas | ms antes | ms después |
|---|---:|---:|---:|---:|---:|---:|
| Latín PROIEL test | 13902 | 0 | 47 | 0 | 97,76 | 92,99 |
| Latín Perseus test | 9121 | 0 | 67 | 0 | 64,03 | 60,52 |
| Griego PROIEL test | 13157 | 239 | 115 | 0 | 101,62 | 88,96 |
| Griego Perseus test | 18560 | 176 | 56 | 0 | 146,20 | 118,70 |
| Latín ITTB test | 25502 | 0 | 63 | 0 | 173,78 | 158,59 |
| Latín LLCT test | 20713 | 0 | 41 | 0 | 122,74 | 117,99 |
| Griego PROIEL dev | 13503 | 251 | 120 | 0 | 98,88 | 83,79 |
| Latín PROIEL dev | 13729 | 0 | 34 | 0 | 86,14 | 84,31 |

De 128187 palabras, los lemas correctos pasan de 110479 a 111145. En las 70772 formas con caso, los aciertos conjuntos pasan de 46148 a 46691. Las métricas se solapan en 291 formas griegas. Se recuperan 918 apariciones distintas, 845 también acertadas por Genuensis. Ninguna pierde un lema, un caso o un acierto conjunto previo. Un τῷ sigue mal lematizado y 13 cambios de caso latinos siguen sin coincidir con la referencia. La ausencia de pérdidas observadas no garantiza los resultados en otros textos.

Para regenerar la lista de protección ejecutar `node scripts/vocative-guard.mjs` con los dos train latinos. Para verificar los aciertos ejecutar `node scripts/check-genuensis.mjs --quick`. El perfil reader reproduce las decisiones anteriores. El programa registra cada cambio en build/ud/changes.json y falla ante cualquier pérdida individual de lema, caso o ambos. Para medir el tiempo frente a una copia congelada del módulo anterior se usó `node scripts/check-genuensis.mjs --baseline ../build/nine.mjs`. Las rutas de importación de esa copia apuntan al directorio raíz. Se alternaron cinco ejecuciones por versión con los mismos candidatos y se sumaron las medianas de cada partición. La medición excluye carga y análisis morfológico.

## Tercera comparación. Nominativo y acusativo latinos y homógrafos nominales griegos

La referencia de esta iteración es el motor con las 918 recuperaciones anteriores. El perfil `patterns` reproduce sus decisiones. El perfil `reader` sigue disponible para reproducir la referencia de la segunda comparación. Las ocho particiones anteriores se consideran pruebas de regresión, ya que se usaron para descubrir y corregir errores.

En latín el motor admite un nominativo respaldado por la trayectoria de casos ante una forma contigua de *sum* si el número concuerda. En el orden inverso exige un participio de perfecto pasivo. Hay protecciones para el régimen preposicional, el futuro activo perifrástico, los posesivos y la competencia entre participios y sustantivos. Por ejemplo, *ad quod est* y *quid esset facturus* no justifican cambiar el acusativo. En *admiratus est visum*, *visum* también puede ser sustantivo. Ante una preposición identificada que exige acusativo, se permite priorizar este caso si está documentado. Las ganancias medidas en las ocho particiones proceden del paso de acusativo a nominativo. El sentido inverso tiene pruebas específicas, sin ganancia adicional observada en ese conjunto.

En griego, una entrada nominal exacta puede desplazar a un homógrafo si el lema tiene al menos ocho apariciones de la forma y el 95 % del total de entrenamiento. Se exige el 98 % para pasar de un nombre con mayúscula a un nombre con minúscula. El caso debe existir en la entrada. Un artículo contiguo con concordancia puede resolver también un sustantivo frente a un verbo sin caso cuando solo hay un sustantivo exacto compatible. Se evita resolver automáticamente adjetivos con varios casos cuando el artículo y la lectura de partida no concuerdan. Entre las recuperaciones destacan ἡμέρα frente a ἥμερος, Πέρσης frente a Πέρσευς y γῆ frente a Γαῖα. Persisten errores en formas como νέας y καλῆς.

| Partición | Palabras | Nuevos lemas | Nuevos aciertos de lema y caso | Pérdidas | ms antes | ms después |
|---|---:|---:|---:|---:|---:|---:|
| Latín PROIEL test | 13902 | 0 | 69 | 0 | 83,62 | 75,59 |
| Latín Perseus test | 9121 | 0 | 26 | 0 | 53,78 | 47,26 |
| Griego PROIEL test | 13157 | 90 | 88 | 0 | 82,27 | 78,75 |
| Griego Perseus test | 18560 | 45 | 44 | 0 | 107,66 | 101,13 |
| Latín ITTB test | 25502 | 0 | 239 | 0 | 142,65 | 131,15 |
| Latín LLCT test | 20713 | 0 | 122 | 0 | 104,07 | 93,30 |
| Griego PROIEL dev | 13503 | 73 | 70 | 0 | 80,76 | 76,82 |
| Latín PROIEL dev | 13729 | 0 | 66 | 0 | 73,63 | 67,09 |
| Latín ITTB dev nuevo | 25484 | 0 | 258 | 0 | 141,16 | 129,55 |
| Latín LLCT dev nuevo | 20295 | 0 | 120 | 0 | 99,89 | 89,05 |

En las ocho particiones originales los aciertos conjuntos suben de 46691 a 47415 sobre 70772 formas con caso. De los 208 nuevos lemas griegos, 202 también tienen el caso correcto. Los casos latinos correctos aumentan en 593, de los que 522 tienen el lema correcto. Las dos particiones nuevas suman 447 casos recuperados y 378 aciertos conjuntos adicionales sobre 25071 formas con caso. No se detectaron pérdidas individuales en ninguna de las tres métricas. Una sustitución entre dos errores no cuenta como ganancia.

Para reproducir el control adicional, guardar [ITTB dev](https://github.com/UniversalDependencies/UD_Latin-ITTB/blob/r2.16/la_ittb-ud-dev.conllu) y [LLCT dev](https://github.com/UniversalDependencies/UD_Latin-LLCT/blob/r2.16/la_llct-ud-dev.conllu) como laITTBDev-test.conllu y laLLCTDev-test.conllu en build/ud. Ejecutar `node scripts/capture-genuensis.mjs --holdout` con el servidor descrito arriba. Se excluyen las frases normalizadas de ambos entrenamientos y las cinco particiones latinas anteriores. LLCT dev excluye también lo ya visto en ITTB dev. Las repeticiones internas cuentan por aparición.

Ejecutar `node scripts/check-genuensis.mjs --quick` y repetir con `--holdout`. Se guardan los cambios en build/ud/changes.json y build/ud/changes-holdout.json. Para cronometrar se sustituyó `--quick` por `--baseline ../build/previous918.mjs`, copia local del módulo anterior con sus importaciones ajustadas. Se alternaron cinco ejecuciones por versión con los mismos candidatos. La suma de medianas bajó de 728,44 a 671,09 ms en las ocho particiones y de 241,05 a 218,60 ms en las dos nuevas. Se omiten normalizaciones redundantes y se filtran antes las lecturas ya resueltas. Los tiempos miden exclusivamente la fase contextual con candidatos precalculados.
