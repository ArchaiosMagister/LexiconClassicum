# Propuestas de caso y lema

Lexicon devuelve en `complete().probabilistic` propuestas por aparición. Cada evidencia conserva la forma anterior, la etiqueta propuesta, el número de ejemplos coincidentes y el total observado. Las lecturas completas también aparecen en `contextual`. La aplicación debe mantener la decisión del docente. Un caso probable puede corresponder a varios géneros o números y entonces el campo de morfología queda vacío.

El estimador binario para la etiqueta más frecuente es (aciertos + 1) / (observaciones + 2). El caso se estima entre los nominales anotados tras la palabra anterior. El lema se estima con la palabra anterior y la actual. Se exigen 25 observaciones y una estimación de al menos 0,94. Es una frecuencia suavizada de entrenamiento, sin garantía de calibración fuera del corpus. Se conservan las marcas griegas, equiparando el grave al agudo. Se excluyen del entrenamiento las particiones de prueba.

## Fuentes y reproducción

Los recuentos en proiel-counts.mjs son una adaptación de [UD Latin PROIEL](https://github.com/UniversalDependencies/UD_Latin-PROIEL) y [UD Ancient Greek PROIEL](https://github.com/UniversalDependencies/UD_Ancient_Greek-PROIEL), Dag Haug y proyecto PROIEL, bajo [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Se distribuyen bajo esa misma licencia. El script scripts/fit-probability.mjs fija las revisiones y genera los recuentos a partir de los datos de entrenamiento.

Las pruebas externas incluyen [UD Latin Perseus](https://github.com/UniversalDependencies/UD_Latin-Perseus) y [UD Ancient Greek Perseus](https://github.com/UniversalDependencies/UD_Ancient_Greek-Perseus), Giuseppe G. A. Celano, Daniel Zeman y Federica Gamba (latín), [CC BY-NC-SA 2.5](https://creativecommons.org/licenses/by-nc-sa/2.5/). Solo se publican métricas agregadas. El trabajo precision de la comparativa descarta oraciones idénticas a las de entrenamiento tras normalización, verifica los recuentos y compara las propuestas con el primer candidato de Lexicon en los mismos casos. Cada terna representa propuestas, aciertos por orden y aciertos del modelo. La prueba de los bancos escolares comprueba cobertura, conservación de reglas y bloqueos docentes.

La prueba registra por separado los aciertos ganados y perdidos frente al orden del diccionario. La primera alternativa es una referencia de comparación. El sistema anterior se abstenía en estos huecos. La nueva capa sigue sin seleccionar lecturas automáticamente. Las decisiones de caso y de lema se puntúan por separado, incluso cuando coinciden en una misma aparición.

## Límites de aplicación

El modelo de caso solo interviene tras preposiciones de régimen estable. La vecindad de un artículo no prueba concordancia. En griego, la estimación de lema se limita a palabras gramaticales frecuentes y evita decidir entre variantes de diccionario o entre τις y τίς. La primera evaluación de Perseus motivó estas restricciones. La partición adicional de desarrollo de PROIEL se incorporó después y nunca se emplea para ajustar los recuentos. La publicación exige cero pérdidas individuales frente a la primera alternativa en todas las particiones comprobadas.
