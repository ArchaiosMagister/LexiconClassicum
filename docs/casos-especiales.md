# Elección contextual de casos latinos

Dos regresiones logísticas complementan la ordenación previa en LexiconClassicum. La primera evalúa el dativo de sustantivos frecuentes en construcciones de finalidad y doble dativo, como *laborantibus suis auxilio foret* (Salustio, *Jugurtha*). La segunda evalúa el acusativo de medidas y duraciones, como *distantes inter se binos pedes* (César, *De bello Gallico* VII, 23). El corpus anota el caso. No distingue sistemáticamente la función semántica. Las etiquetas de entrenamiento son dativo frente a otros casos y acusativo frente a otros casos en las familias seleccionadas. No se asigna automáticamente una función sintáctica.

## Procedencia y diseño

Los pesos de special-weights.mjs son una adaptación de [LASLA, Université de Liège, enlazado por CIRCSE y LiLa](https://github.com/CIRCSE/LASLA/tree/c2e2bb6500b5ef9c6f5f31df6774423e9bb9fddc), bajo [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Se mantiene esa licencia para los pesos. Los textos originales no se redistribuyen aquí. Las listas de archivos y el ajuste están en scripts/.

Los 107 archivos de entrenamiento aportan 39.036 oraciones y 779.844 palabras tras deduplicar oraciones. Incluyen César, Cicerón, Catón, Livio, Plauto, Séneca y Virgilio. Se extrajeron 1.422 ejemplos nominales para dativo y 2.142 para acusativo, incluidos contrastes como *passus* participio. Se ajustaron los umbrales con 13 archivos de Plinio. No se usaron las etiquetas de los otros autores para calcular los pesos.

Por palabra se consideran hasta cinco vecinos a cada lado. Se usan grafías, terminaciones y señales como la proximidad de *sum*, verbos de envío, posibles destinatarios, cuantificadores y expresiones espaciales o temporales. Se descartan rasgos con menos de cinco apariciones. El ajuste usa 1.300 iteraciones de gradiente con penalización L2. Los umbrales son 0,80 y 0,84, respectivamente. Son puntuaciones internas, sin calibración externa. Hay filtros adicionales de proximidad, ambigüedad y compatibilidad morfológica. Se preservan las correcciones y las decisiones contextuales anteriores. Para *milia* se exige una unidad de distancia.

## Comparación

Se midió el acierto del caso entre las ventanas **en las que interviene el nuevo modelo**. Se comparó con la ordenación de consenso anterior y, si esta se abstenía, la estimación del perfil completo para el mismo primer lema. Se usaron ventanas normalizadas de hasta 11 palabras de LASLA, sin restaurar puntuación. El léxico se obtuvo del motor escolar. No son porcentajes de acierto sobre el total de palabras ni una prueba de traducción.

| Conjunto | Dativo antes → después | Acusativo antes → después | Total antes → después |
|---|---:|---:|---:|
| Plinio, desarrollo | 6 → 10 de 11 | 24 → 29 de 30 | 30 → 39 de 41 |
| Curcio, Salustio, Tácito y corpus pseudocesariano | 20 → 35 de 38 | 81 → 94 de 100 | 101 → 129 de 138 |
| Horacio, Juvenal, Lucrecio, Persio, Propercio y Tibulo | 4 → 6 de 8 | 14 → 14 de 21 | 18 → 20 de 29 |
| Ovidio, control final | 5 → 4 de 5 | 16 → 15 de 19 | 21 → 19 de 24 |

La revisión de prosa y poesía motivó restringir las propuestas a indicios más cercanos y excluir miles de hombres o monedas sin unidad espacial. Los resultados de esas filas son de desarrollo. Los 20 archivos de Ovidio se procesaron después de fijar los filtros, sin reajustarlos. En ese control el resultado empeoró en dos casos. La muestra es pequeña y no demuestra mejora general en verso.

## Reproducción

Se necesita Node.js 22 o superior. La comprobación de las lecturas utiliza Python, Playwright, Chromium y el motor escolar público. Se puede definir CHROMIUM. La caché generada es local. Para cotejar otra edición del diccionario conviene seleccionar otro archivo de caché.

```sh
sh scripts/download-lasla.sh
node scripts/fit-special.mjs build/lasla build/examples.json
sh scripts/download-lasla.sh build/poetry scripts/lasla-blind.txt
node scripts/fit-special.mjs build/poetry build/poetry.json --blind
sh scripts/download-lasla.sh build/ovid scripts/lasla-ovid.txt
node scripts/fit-special.mjs build/ovid build/ovid.json --ovid
for group in examples poetry ovid; do
  python scripts/special-probe.py build/$group.json build/special-lexicon.json
  node scripts/check-special.mjs build/$group.json build/special-lexicon.json
done
node --test special-cases.test.mjs
```

El contador diagnóstico de entrenamiento a 0,90 no aplica los filtros de publicación. Para la tabla se usan issued, correct y baselineCorrect de check-special.mjs.
