# Orden contextual de lecturas

Los recuentos y pesos de rank-la.mjs y rank-grc.mjs son adaptaciones de [UD Latin PROIEL](https://github.com/UniversalDependencies/UD_Latin-PROIEL) y [UD Ancient Greek PROIEL](https://github.com/UniversalDependencies/UD_Ancient_Greek-PROIEL) de Dag Haug y el proyecto PROIEL (CC BY-NC-SA 3.0), [UD Latin Perseus](https://github.com/UniversalDependencies/UD_Latin-Perseus) de Giuseppe G. A. Celano, Daniel Zeman y Federica Gamba y [UD Ancient Greek Perseus](https://github.com/UniversalDependencies/UD_Ancient_Greek-Perseus) de Giuseppe G. A. Celano y Daniel Zeman (CC BY-NC-SA 2.5). Estos modelos se distribuyen bajo [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/).

El programa `node scripts/train-order.mjs` lee únicamente los cuatro archivos de entrenamiento de las revisiones fijadas en el código. Genera en build/rank los datos JSON que se exportan como módulos. Extrae frecuencias de formas y lemas, transiciones de caso en secuencias de tres posiciones y pesos de una regresión logística multinomial para los casos nominales. No necesita documentos de usuario.

## Interpretación

El orden en analyzeWords se aplica a los candidatos de cada forma. Para consultar el orden de origen, usar la opción `order: 'source'`. La vista rankSentence devuelve propuestas separadas por posición UTF-16 y complete las entrega en ranking. La opción de perfil guarded mantiene la prioridad inicial si falta evidencia de forma o hay poca separación entre las puntuaciones de caso. El perfil experimental sin filtro se puede reproducir con `profile: 'full'` en orderEntries y rankSentence. Las puntuaciones no son probabilidades calibradas. No se asigna un número, género o identidad docente a partir de un caso ambiguo.

La comparación usa los trabajadores de Genuensis sin modificarlos. El primer resultado se utiliza cuando no hay prioridad explícita. Los vectores de resultados contienen Lexicon anterior, lector externo y Lexicon candidato, en ese orden. Las métricas independientes excluyen además las frases repetidas en el entrenamiento de Perseus. Cada cambio de acierto y error se registra por aparición. Ninguna mejora de la media garantiza conservar el acierto individual.

El perfil predeterminado strict solo admite sustituciones de lema con al menos cien ejemplos unánimes y exige una diferencia de 12 puntos para cambiar un caso ambiguo. Los perfiles guarded y full son experimentales. El control de publicación falla ante cualquier pérdida individual de lema o de lema y caso. Las filas REVIEW identifican los contextos públicos afectados por el perfil guarded o el predeterminado.

Si los dos lemas admiten un mismo caso, strict respeta la prioridad de origen aunque haya unanimidad en el entrenamiento. La prueba también comprueba el primer lema sin contexto.
