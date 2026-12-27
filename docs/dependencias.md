# Lexicon Classicum · Dependencias sintácticas y prueba independiente

## Ampliación conservadora de cobertura

La segunda pasada (`links/2`) añade candidatos sin sustituir ni reordenar los anteriores. Usa frecuencias morfosintácticas de formas y contexto de PROIEL y Perseus, con cinco particiones para excluir la propia partición al entrenar. Exige una diferencia de 0,25 frente al segundo candidato y puntuaciones mínimas de 0,90 para adjetivos y sujetos y 0,85 para participios. Limita los nuevos sujetos al griego a tres posiciones como máximo. Con varios candidatos exige 0,93. Las puntuaciones sirven para ordenar propuestas, sin certificar el análisis.

| Muestra | Aciertos / propuestas antes → después | Precisión | Cobertura |
|---|---:|---:|---:|
| Regresión CIRCSE, UDante y PTNK | 1646/1949 → 1765/2081 | 84,45 → 84,81 % | 14,79 → 15,86 % |
| Control ITTB | 9207/9938 → 9860/10622 | 92,64 → 92,83 % | 27,40 → 29,35 % |
| Independiente LLCT | 647/1154 → 803/1319 | 56,07 → 60,88 % | 6,09 → 7,56 % |

La primera versión ampliada añadió 363 sujetos correctos de 425 en ITTB. Bajaba la precisión y se desactivó esa ampliación latina. Las tres muestras originales y las 20.608 oraciones de ITTB se consideran ahora controles de ajuste. No se repitió una prueba ciega griega en esta fase.

La evaluación final utilizó el archivo train de [LLCT r2.17](https://github.com/UniversalDependencies/UD_Latin-LLCT/tree/r2.17), ajeno al entrenamiento y al ajuste. Se excluyeron 375 oraciones cortas, 777 duplicadas y 1035 con secuencias ya vistas de ocho palabras, incluyendo en el filtro [ITTB r2.17](https://github.com/UniversalDependencies/UD_Latin-ITTB/tree/r2.17) y los bancos anteriores. Quedaron 5102 oraciones, 123329 tokens y 10621 relaciones de referencia. Se añadieron 155 aciertos entre 159 adjetivos y uno entre seis participios. En estos documentos medievales la precisión total en participios sigue siendo baja (78/484). La mejora agregada no garantiza igual eficacia en otros géneros.

Los recuentos en `docs/evaluacion/{cobertura,ittb-inicial,llct}.jsonl` siguen el orden propuestas, aciertos. El verificador compara también cada propuesta de la primera pasada, incluidos los intervalos y las puntuaciones. Para reproducir, preparar los datos de la sección histórica y guardar los dos archivos train adicionales en build/fresh con sus nombres originales. Las huellas de esta versión sustituyen a las históricas para los archivos modificados.

```sh
# Solo si se vuelve a entrenar la ampliación
node scripts/fit-extension.mjs
OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=1 python scripts/fit-links.py --extension
# Evaluación con modelos ya preparados
sha256sum --quiet -c docs/evaluacion/huellas-cobertura.sha256
node scripts/dependency-data.cjs fresh la la_ittb
node scripts/dependency-data.cjs fresh la la_llct
node scripts/check-coverage.mjs la-dev grc-dev la-la_circse la-la_udante grc-grc_ptnk la-la_ittb la-la_llct
```

## Resultado histórico de la primera pasada

El modelo local `links/1` propuso 1.949 relaciones entre 118.758 tokens de 4.869 oraciones. Coincidieron con el corpus 1.646 y discreparon 303. La precisión de las propuestas fue del **84,45 %**. El motor recuperó el **14,79 %** de las 11.128 relaciones de referencia de las clases evaluadas. La abstención es frecuente, sobre todo a distancia.

| Muestra independiente | Oraciones | Tokens | Aciertos / propuestas | Precisión | Referencias |
|---|---:|---:|---:|---:|---:|
| Latín clásico · CIRCSE | 1.607 | 24.790 | 495 / 560 | 88,39 % | 4.704 |
| Latín medieval · UDante | 1.691 | 54.624 | 864 / 1.016 | 85,04 % | 4.386 |
| Griego de la Septuaginta · PTNK | 1.571 | 39.344 | 287 / 373 | 76,94 % | 2.038 |

| Relación | Aciertos / propuestas | Precisión | Recuperadas / existentes |
|---|---:|---:|---:|
| Sujeto y verbo personal | 654 / 751 | 87,08 % | 654 / 4.210 |
| Sustantivo y adjetivo | 750 / 904 | 82,96 % | 750 / 4.971 |
| Sustantivo y participio | 242 / 294 | 82,31 % | 242 / 1.947 |
| Al menos una palabra intercalada | 606 / 739 | 82,00 % | 606 / 5.963 |
| Al menos tres palabras intercaladas | 79 / 90 | 87,78 % | 79 / 1.558 |

Las dos últimas filas se solapan con las anteriores y entre sí. La distancia permite evaluar el orden discontinuo, aunque por sí sola no demuestra un hipérbaton. Las 90 propuestas más alejadas solo recuperan el 5,07 % de las relaciones de ese grupo.

## Qué aporta el modelo

Para los mismos 1.949 objetivos y tipos de relación, elegir siempre el sustantivo compatible más próximo dio 1.636 aciertos. El modelo ganó 3 en CIRCSE y 7 en UDante, sin pérdidas en estas comparaciones emparejadas. Hubo empate en PTNK. La diferencia global es de 0,51 puntos porcentuales. La aportación observada está principalmente en seleccionar dónde emitir una sugerencia. Para los participios hubo empate en los tres corpus. Los adjetivos griegos requieren especial atención, con 56 aciertos de 91.

El motor anterior comunicaba indicios de concordancia y construcciones. Al proyectar esos indicios a pares de palabras, se obtuvieron 62 coincidencias de 93 propuestas. Su finalidad y cobertura son diferentes. Esta cifra sirve de contexto y no mide una ganancia causal de precisión. Se mantienen los campos previos y se añade una lista separada. No se ha medido el comportamiento de las aplicaciones consumidoras desplegadas.

## Uso e interpretación

`complete().dependencySuggestions` y `dependencies(tokens,text)` devuelven los extremos de cada relación por sus posiciones en el texto original. Los campos `nounStart`, `nounEnd`, `partnerStart` y `partnerEnd` son índices de cadena de JavaScript. Los finales son exclusivos. `kind` distingue verbo personal (v), adjetivo (a) y participio (p). La puntuación ordena hipótesis. No es una probabilidad calibrada. Los resultados incluyen etiqueta española y `certified: false`. No sustituyen selecciones, glosas ni decisiones morfológicas.

La ventana abarca hasta diez posiciones en ambos sentidos. Se comprueba concordancia y se respetan cortes de frase, idioma, puntuación, bloqueos y notas. Se entrenaron tres conjuntos de árboles con 93.641 pares candidatos de los lectores sobre los entrenamientos PROIEL y Perseus. El modelo considera distancia, competencia, número de análisis, posición de artículos, preposiciones y otras palabras intercaladas. Exige una ventaja de 0,20 sobre el segundo candidato. Los mínimos son 0,78 para sujetos, 0,72 para participios y 0,77 para adjetivos, o 0,67 para adjetivos separados. Se descartan conflictos entre funciones. El enlace no implica una selección de lema o sentido.

La prueba compara parejas de posiciones y clase de relación. Se exige sustantivo o nombre propio. Se comprueban sujetos nominales de verbos personales, modificadores adjetivales y participios modificadores o con sujeto propio. Se admiten las etiquetas UD amod y nmod con adjetivo, acl, amod y nmod con participio y nsubj con sus subtipos. La definición de referencia no impone el límite de diez posiciones. No se evalúan pronombres como sujetos, la dirección interna de las dos clases de relación participial ni árboles completos.

## Independencia y reproducción

Los ajustes usaron entrenamiento y desarrollo de PROIEL y Perseus. La prueba independiente utilizó las tres particiones completas de cada banco externo de Universal Dependencies r2.17, nunca para ajustar reglas o umbrales. Las etiquetas externas solo entran en la comprobación. El predictor recibe las formas tokenizadas y candidatos de los lectores, sin análisis de referencia. Se reconstruye el texto con espacios, por lo que la puntuación que el banco no tokeniza no actúa como barrera.

Se excluyeron 67 oraciones de menos de tres palabras, una repetida y 26 con ocho palabras seguidas presentes en los bancos anteriores. Se normalizaron mayúsculas, diacríticos, puntuación y variantes u/v e i/j. La comparación incluyó todas las particiones locales anteriores de PROIEL y Perseus, más desarrollo y prueba de ITTB y LLCT r2.16. No se garantiza que cada forma o fragmento breve sea inédito en todos los recursos lexicográficos de los lectores. PTNK utiliza proyección de relaciones desde el hebreo. Los resultados de la Septuaginta no permiten generalizar al griego ático.

Se fijaron los archivos y sus huellas antes de la evaluación, sin reajuste posterior. Véanse `docs/evaluacion/huellas.sha256`, `filtro.txt`, `desarrollo.jsonl` e `independiente.jsonl`. En los JSONL cada par contiene el total y los aciertos. `sameTargets` se empareja en el total y por tipo. Las distancias de cada método se calculan sobre sus propias parejas.

Para reproducir desde la raíz se necesitan los lectores hermanos, el diccionario griego empaquetado y los bancos indicados en docs/probabilidad.md. Guardar los archivos CoNLL-U con nombres originales en build/blind y los cuatro de ITTB y LLCT en build/blind/old. Usar Python con NumPy y scikit-learn 1.8 para regenerar los modelos. Con el modelo guardado puede omitirse el bloque de entrenamiento.

```sh
mkdir -p build/deps
node scripts/dependency-data.cjs reserve
node scripts/dependency-data.cjs fit la
node scripts/dependency-data.cjs fit grc
node scripts/fit-links.mjs
OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=1 python scripts/fit-links.py
node scripts/check-links.mjs dev
sha256sum --quiet -c docs/evaluacion/huellas.sha256
node scripts/dependency-data.cjs blind la
node scripts/dependency-data.cjs blind grc
node scripts/check-links.mjs blind
```

Fuentes externas de evaluación [CIRCSE](https://github.com/UniversalDependencies/UD_Latin-CIRCSE/tree/r2.17), [UDante](https://github.com/UniversalDependencies/UD_Latin-UDante/tree/r2.17) y [PTNK](https://github.com/UniversalDependencies/UD_Ancient_Greek-PTNK/tree/r2.17). Los datos externos permanecen en la carpeta local de trabajo. El modelo derivado de los entrenamientos PROIEL y Perseus conserva la atribución y la licencia CC BY-NC-SA 3.0 indicadas en docs/probabilidad.md.
