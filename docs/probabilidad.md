# Propuestas de caso y lema

Lexicon devuelve en `complete().probabilistic` propuestas por aparición. Cada evidencia conserva la forma anterior, la etiqueta propuesta, el número de ejemplos coincidentes y el total observado. Las lecturas completas también aparecen en `contextual`. La aplicación debe mantener la decisión del docente. Un caso probable puede corresponder a varios géneros o números y entonces el campo de morfología queda vacío.

El estimador binario para la etiqueta más frecuente es (aciertos + 1) / (observaciones + 2). El caso se estima entre los nominales anotados tras la palabra anterior. El lema se estima con la palabra anterior y la actual. Se exigen 25 observaciones y una estimación de al menos 0,94. Es una frecuencia suavizada de entrenamiento, sin garantía de calibración fuera del corpus. Se conservan las marcas griegas, equiparando el grave al agudo. Se excluyen del entrenamiento las particiones de prueba.

## Fuentes y reproducción

Los recuentos en proiel-counts.mjs son una adaptación de [UD Latin PROIEL](https://github.com/UniversalDependencies/UD_Latin-PROIEL) y [UD Ancient Greek PROIEL](https://github.com/UniversalDependencies/UD_Ancient_Greek-PROIEL), Dag Haug y proyecto PROIEL, bajo [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Se distribuyen bajo esa misma licencia. El script scripts/fit-probability.mjs fija las revisiones y genera los recuentos a partir de los datos de entrenamiento.

Las pruebas externas incluyen [UD Latin Perseus](https://github.com/UniversalDependencies/UD_Latin-Perseus) y [UD Ancient Greek Perseus](https://github.com/UniversalDependencies/UD_Ancient_Greek-Perseus), Giuseppe G. A. Celano, Daniel Zeman y Federica Gamba (latín), [CC BY-NC-SA 2.5](https://creativecommons.org/licenses/by-nc-sa/2.5/). Solo se publican métricas agregadas. El trabajo precision de la comparativa descarta oraciones idénticas a las de entrenamiento tras normalización, verifica los recuentos y compara las propuestas con el primer candidato de Lexicon en los mismos casos. Cada terna representa propuestas, aciertos por orden y aciertos del modelo. La prueba de los bancos escolares comprueba cobertura, conservación de reglas y bloqueos docentes.

La prueba registra por separado los aciertos ganados y perdidos frente al orden del diccionario. La primera alternativa es una referencia de comparación. El sistema anterior se abstenía en estos huecos. La nueva capa sigue sin seleccionar lecturas automáticamente. Las decisiones de caso y de lema se puntúan por separado, incluso cuando coinciden en una misma aparición.

## Límites de aplicación

El modelo de caso solo interviene tras preposiciones de régimen estable. La vecindad de un artículo no prueba concordancia. En griego, la estimación de lema se limita a palabras gramaticales frecuentes y evita decidir entre variantes de diccionario o entre τις y τίς. La primera evaluación de Perseus motivó estas restricciones. La partición adicional de desarrollo de PROIEL se incorporó después y nunca se emplea para ajustar los recuentos. La publicación exige cero pérdidas individuales frente a la primera alternativa en todas las particiones comprobadas.

## Desambiguación por régimen entre lemas

Cuando falta una estimación de lema, la propuesta puede apoyarse en el caso si todas las lecturas indican caso y solo un candidato admite el esperado. Se exigen al menos 100 observaciones del régimen y probabilidad suavizada de 0,95. En griego se exige además coincidencia de forma, lema y caso con rank-reader.mjs. La confianza comunicada corresponde al caso. El campo evidence.lemma queda vacío. Si persiste ambigüedad de género o número, se deja vacía la lectura completa.

Para un solo lema se añaden μέχρι, ἄχρι y ἐνώπιον con genitivo. Secundum necesita una lectura preposicional inequívoca porque también puede ser una forma de secundus. Las variantes tipográficas se normalizan solo al consultar el régimen.

### Comparación local con 8b41679

Con los candidatos de lector-latino 6e3a05c y lector-griego e3ca505, se compararon las salidas de predict sobre pares adyacentes de tokens UD con caso anotado en el segundo. Se usaron dev y test de PROIEL y Perseus en ambas lenguas salvo dev de Perseus latino. Se omitieron las fronteras de frase y se usó la lista completa de formas de cada lector, sin seleccionar una lectura previa.

| Lengua | Pares | Propuestas adicionales | Caso correcto | Primer caso corregido | Propuestas anteriores modificadas |
| --- | ---: | ---: | ---: | ---: | ---: |
| Latín | 17 471 | 12 | 12 | 8 | 0 |
| Griego | 35 840 | 11 | 11 | 0 | 0 |

La comparación es exploratoria. Se consultaron las particiones para ajustar los filtros. Los pares aislados no reproducen la resolución de frases completas, las correcciones manuales ni la cobertura del diccionario web. Los lectores de esta prueba no aportan la categoría de la preposición en la entrada del modelo, por lo que secundum se comprueba por separado en las pruebas unitarias.

## Ampliación contextual tras 1162688

La etapa complementaria solo propone caso para una lectura léxica única con varios casos posibles. Usa combinaciones de preposición y forma, algunas preposiciones aisladas y secuencias griegas de preposición y artículo. Exige 15 ejemplos y una frecuencia suavizada de al menos 0,94. Para genitivos tras artículo exige unanimidad y para pares latinos con ablativo exige testimonios de ambos bancos. La frecuencia describe el patrón observado. No mide la certeza de un análisis individual.

Los recuentos de context-counts.mjs adaptan los cuatro conjuntos de entrenamiento citados arriba, PROIEL y Perseus, bajo CC BY-NC-SA 3.0 con atribución a ambos proyectos. Para reproducirlos se necesitan los archivos de las revisiones fijadas en scripts/fit-probability.mjs dentro de build/ud, con nombres como laPROIEL-train.conllu y grcPerseus-test.conllu. La comparación requiere los dos lectores en directorios hermanos de LexiconClassicum.

```sh
node scripts/fit-context.mjs
git show 1162688:probability.mjs | sed "s|from './|from '../|g" > build/baseline-prob.mjs
node scripts/compare-context.cjs
```

En siete particiones dev y test, tras descartar frases idénticas a las de entrenamiento normalizadas, se evaluaron 53.231 posiciones con caso anotado. Se conservaron las 2.168 propuestas anteriores y se añadieron 103 griegas y 37 latinas. Las 140 coincidieron en caso con UD. En 20 de ellas el primer análisis del lector tenía otro caso o carecía de él. Se usan ventanas de hasta tres palabras separadas por espacios y candidatos del lector para la última palabra. La prueba mide el caso, sin certificar el lema ni el análisis completo. Se consultaron errores de estas particiones durante el ajuste, por lo que la comparación sirve como control de regresiones y requiere validación independiente.

## Participios y homógrafos

`node scripts/fit-participles.mjs` genera participle-counts.mjs con los mismos cuatro conjuntos de entrenamiento, atribuciones y licencia CC BY-NC-SA 3.0 indicados arriba. Se admiten pares de palabras con ocho o más testimonios y unanimidad en la lectura participial nominativa y el número. Se obtienen 23 patrones latinos con auxiliar pospuesto y 10 griegos con artículo antepuesto. La frecuencia suavizada describe el patrón observado. El lector debe ofrecer alternativas y una única lectura participial compatible. La propuesta queda sin certificar y se omite si ya hay una propuesta para la posición.

`node scripts/check-participles.cjs` usa los lectores hermanos del proyecto en ventanas de dos palabras, omitiendo oraciones de entrenamiento normalizadas. En dev y test se observaron 65 pares latinos y 29 griegos cubiertos por el modelo. Hubo 48 propuestas latinas y 20 griegas. Coincidieron con UD en participio, nominativo y número 47 y 20 respectivamente. La discrepancia en laPROIEL-dev corresponde a «per ea quae facta sunt». El modelo propone plural donde UD marca femenino singular. Se mantiene la discrepancia en el cómputo. Esta comprobación no valida lema, género, voz o tiempo ni mide la precisión sobre texto continuo.

## Formas personales

Los 340 patrones latinos y 195 griegos de finite-counts.mjs proceden de las cuatro particiones de entrenamiento de PROIEL y Perseus indicadas arriba, bajo CC BY-NC-SA 3.0. El patrón une la forma verbal con una palabra anterior (<) o posterior (>). Se requieren al menos siete ejemplos unánimes del par, veinte casos de la lectura en la forma aislada y al menos el 95 % de coincidencia para esa forma. Los recuentos se refieren al corpus, sin garantía de acierto para una nueva aparición.

La propuesta exige un único análisis compatible del lector, respeta las selecciones y no se superpone a propuestas anteriores. Se descarta ante indicios contradictorios, cantidades latinas expresas, límites de frase y lecturas editadas. Cuando un lema ofrece distintas personas, una sola partícula débil no basta.

Para reproducir el control con la etapa personal desactivada se puede generar la referencia local con estos comandos desde la raíz. Durante el desarrollo se usó la copia del motor anterior a la ampliación.

```sh
node scripts/fit-finite.mjs
sed -e '/clauseReadings/d' -e '/distanceReadings/d' -e '/^import finiteCounts/d' -e '/^ addFinite(tokens/d' -e '/^const finiteIndex=/,$d' -e "s|from './|from '../|g" probability.mjs > build/pre-finite.mjs
node scripts/check-finite.cjs dev
node scripts/check-finite.cjs test
node scripts/coverage-senses.mjs
```

La comparación usa oraciones UD con palabras separadas por espacios y solicita candidatos de los lectores para las formas del modelo. Elimina las oraciones duplicadas tras normalización, dando prioridad a entrenamiento, desarrollo y prueba en ese orden. Compara lema, tiempo, modo, persona y número. No comprueba la voz. La primera pasada sobre prueba obtuvo 182 coincidencias de 191 propuestas y una pérdida respecto a la primera lectura. Se restringió el uso de partículas ambiguas tras examinar esa pérdida. Por ello la repetición final es un control de regresión, no una validación independiente.

| Partición | Posiciones de formas del modelo | Propuestas nuevas | Coincidencias | Mejoras sobre primera lectura | Pérdidas |
|---|---:|---:|---:|---:|---:|
| Desarrollo latín | 699 | 90 | 90 | 0 | 0 |
| Desarrollo griego | 510 | 44 | 44 | 22 | 0 |
| Prueba latín | 951 | 91 | 91 | 0 | 0 |
| Prueba griego | 594 | 56 | 53 | 30 | 0 |

Las tres diferencias finales corresponden a dos grafías de εἰμί en ejemplos de ἦν y al lema εἶμι frente a εἰμί en τίς εἶ. Se mantienen como discrepancias. Las propuestas complementan el motor. Una propuesta acertada que coincide con la primera lectura no se cuenta como mejora. La comparación de casos y la de participios se ejecutan por separado.

## Cobertura de acepciones

El informe cuenta los cien primeros lemas normalizados de cada lengua entre sustantivos, adjetivos, verbos y auxiliares en los datos de entrenamiento. Cuenta una coincidencia si hay al menos una identidad revisada para el lema. No implica que estén cubiertos todos sus homónimos o significados. Los ejemplos de spanish-senses.mjs son ilustrativos y se muestran separados de las citas de corpus.

## Concordancia y régimen a distancia

La etapa `syntax/1` solo completa huecos. Examina de una a cuatro palabras interpuestas sin atravesar puntuación, salto de línea, cambio de lengua o de oración, ni ediciones protegidas. Exige un único análisis compatible entre alternativas del lector. Cada indicio incluye la palabra de apoyo y sus posiciones en `evidence.syntax`. No se asigna una probabilidad numérica a estas reglas ni se encadenan sus inferencias.

- `subject` busca persona y número a partir de un sujeto anterior. `nominative` distingue el nominativo del vocativo con un verbo posterior inequívoco.
- `agreement` comprueba caso, género y número entre sustantivo y modificador, incluido el artículo griego. Las lecturas que agrupan varios casos no se dividen. La concordancia por sí sola no distingue lemas de idéntica flexión.
- `infinitive` comprueba el régimen de un verbo modal en ambos órdenes. `accusative-infinitive` exige además un acusativo interpuesto y un verbo de la lista de regentes.

La comprobación requiere los lectores hermanos, los corpus ya indicados y grc-lector.json del paquete local en build/site2/build/reference. Durante la implementación se conservó una copia de probability.mjs anterior al cambio. Para regenerar la referencia sin la última etapa y ejecutar la comparación se puede usar lo siguiente.

```sh
sed -e '/clauseReadings/d' -e '/^import {distanceReadings}/d' -e '/^ for(const h of distanceReadings/d' -e "s|from './|from '../|g" probability.mjs > build/pre-distance.mjs
node scripts/check-distance.cjs dev
node scripts/check-distance.cjs test
```

El control compara las salidas previas completas con las de la nueva versión tras excluir las propuestas de sintaxis. Obtiene las alternativas de ambos lectores para toda la oración y aplica las decisiones deterministas antes de las probabilísticas. Los tokens UD se unen con espacios y se eliminan oraciones repetidas. Para el verbo personal se comprueban lema, modo, tiempo, persona y número. Para el infinitivo se comprueban lema y forma no personal. En los nominales se contrastan lema, caso, número y género cuando se expresa. No se verifica el árbol de dependencias ni se certifica una traducción.

| Partición | Tokens | Propuestas anteriores | Nuevas | Coincidencias | Mejoras frente a primera lectura |
|---|---:|---:|---:|---:|---:|
| Desarrollo latín | 13.723 | 474 | 6 | 6 | 5 |
| Desarrollo griego | 35.576 | 627 | 19 | 18 | 0 |
| Prueba latín | 24.853 | 621 | 16 | 16 | 13 |
| Prueba griego | 33.999 | 770 | 12 | 12 | 0 |

La diferencia en ταῖς τοιαύταις ὄψεσι enfrenta el femenino ὄψις con el neutro ὄψος de UD. Se mantiene en el recuento. La revisión de δούλαις motivó el bloqueo de los empates entre lemas. Se usaron ambas particiones para depurar las reglas, de modo que estas cifras son controles de regresión. Las 18 mejoras se limitan al latín. No se observó ninguna pérdida en la repetición final.

## Absolutos, participios y subordinadas

El motor local devuelve en `complete().constructionSuggestions` indicios sobre fragmentos del texto, con etiqueta en español, tipo, posiciones y texto originales. La extensión señalada abarca el nexo y el predicado o las palabras concordantes. Puede ser menor que la oración completa. La etiqueta `participle-agreement` solo expresa compatibilidad morfológica.

La etapa `clauses/1` añade una propuesta por palabra únicamente cuando distingue una lectura del lector y la posición sigue libre. Las sugerencias conservan `certified: false`. En «his rebus cognitis» la marca `ambiguousCase` mantiene abierto el dativo frente al ablativo. En «ἡλίου ἀνατέλλοντος» los homónimos impiden fijar una única entrada. Una nota idéntica a la copia de procedencia `lexicalNote` es información lexicográfica en esta etapa. Una nota modificada, una nota en la palabra o una edición marcada bloquean el análisis. La información nominal latina viaja en `im`.

### Reproducción

Con los mismos requisitos que la comparación a distancia, desde la raíz del proyecto, se puede reconstruir el control anterior a las construcciones, ejecutar las dos comparaciones y verificar el motor empaquetado servido localmente. La última orden usa Playwright y acepta CHROMIUM_PATH para seleccionar el ejecutable.

```sh
sed -e '/clauseReadings/d' -e 's/prior=\[\],constructions/prior=[]/' -e "s|from './|from '../|g" probability.mjs > build/pre-clause.mjs
node scripts/check-distance.cjs dev --clauses
node scripts/check-distance.cjs test --clauses
node scripts/check-clause-package.cjs http://127.0.0.1:8431/
```

| Partición | Tokens | Propuestas anteriores | Nuevas | Aciertos | Mejoras sobre primera lectura |
|---|---:|---:|---:|---:|---:|
| Desarrollo latín | 13.723 | 480 | 3 | 3 | 1 |
| Desarrollo griego | 35.576 | 646 | 8 | 7 | 2 |
| Prueba latín | 24.853 | 637 | 7 | 7 | 4 |
| Prueba griego | 33.999 | 782 | 12 | 11 | 5 |

El control conserva las propuestas anteriores y no detectó pérdidas frente a la primera lectura en esta ejecución. Se comparan el lema y los rasgos de las formas personales descritos antes. En participios se comprueban lema, forma participial, caso, género y número, sin verificar tiempo ni voz. Las discrepancias son εἰμί frente a ἐιμί y ἀπό + προλείπω frente a ἀπό-προλείπω. Se mantuvieron como fallos. Ambas particiones se consultaron durante los ajustes.

### Comprobación sintáctica separada

| Grupo | Indicios | Relación comprobada en UD |
|---|---:|---:|
| Nexo y verbo subordinado | 234 | 218 |
| Ablativo absoluto | 3 | 3 |
| Genitivo absoluto | 7 | 5 |
| Concordancia de participio | 112 | 31 |

Se comprueba el nexo marcado como `mark` con el modo esperado, admitiendo el predicado de una cópula o auxiliar. En los absolutos se exige sujeto del participio y una cláusula adverbial. En otras concordancias se cuenta el sujeto del participio o la modificación nominal mediante `acl` o `amod`. En 28 casos adicionales el participio y el nombre dependen de la misma palabra. Eso no basta para confirmar la relación. La ausencia de una dependencia directa puede obedecer a la convención del corpus o a una asociación incorrecta. Los indicios no deben usarse como árboles sintácticos ni como selecciones automáticas.

[Modelo de casos latinos especiales y evaluación con LASLA](casos-especiales.md)
