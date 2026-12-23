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
