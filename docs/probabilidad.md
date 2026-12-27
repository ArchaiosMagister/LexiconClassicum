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
