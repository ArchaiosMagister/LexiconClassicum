# Aclaraciones del vocabulario escolar

La consulta escolar entrega la traducción en `meaning` y la aclaración en `note` cuando procede. El puente de las aplicaciones usa `trad` y `note`. La interfaz decide las comillas y los paréntesis. Los campos no llevan esos signos exteriores. La búsqueda inversa busca en las traducciones.

| Entrada | Traducción | Aclaración |
| --- | --- | --- |
| Aurelianus · 26085 | de Aureliano | |
| Aurelianus · 26086 | Aureliano | emperador romano |
| μετέχω · 62001 | participar en | + gen. |
| Σκιλλοῦς · corpus 229 | Escilunte | población de Élide |
| Sparte · 20814 | Esparta, Lacedemonia | |

## Alcance y criterio

El [censo](glosas-censo.json) cuenta registros por fuente. Hay duplicados entre repertorios, homónimos, remisiones y entradas sin traducción. No se deben sumar como lemas diferentes. Se recorren Collatinus, el Lector Griego y las series de apoyo escolar enumeradas por el generador. La revisión combina clasificación por patrones, excepciones por identidad y examen de casos ambiguos. No certifica una lectura humana de cada acepción. Los diccionarios originales, las definiciones francesas de Gaffiot y Bailly, el respaldo inglés de Logeion y las ediciones personales quedan intactos.

* Se conserva el conjunto de traducciones equivalentes. Las identificaciones de personas, pueblos y lugares, los epítetos, las indicaciones editoriales y el régimen se pueden presentar aparte.
* Una preposición castellana exigida por el verbo sigue en la traducción. En «participar en» el genitivo expresa la construcción griega. La ficha de μετέχω mantiene la redacción de la fuente en el registro original.
* Las restricciones de otra acepción o forma flexiva no se extienden automáticamente a toda la entrada. Un paréntesis también puede contener un argumento de la traducción, como «agua» en «sacar (agua)».
* Los registros se cotejan por repertorio, identidad y glosa de partida. La etiqueta de procedencia provisional se conserva. Una nueva glosa no hereda ciegamente la nota anterior.

## Datos y verificación

El [catálogo utilizado en ejecución](../school-note-data.mjs) asocia a cada clave el texto breve de partida, la traducción escolar y la nota. Las claves de Collatinus y del Lector Griego se distinguen de las revisiones, el corpus y el vocabulario docente. Las fichas docentes usan la posición en la edición fijada.

Los siguientes archivos de auditoría conservan el contexto para el trabajo editorial. No se cargan como notas generales en la interfaz.

* [Pasajes con régimen](glosas-regimen.jsonl). Identidad, lema y segmentos que contienen el signo +, con sus límites y las marcas detectadas. El signo también puede aparecer en una construcción o remisión. Se conserva el segmento completo para interpretar su alcance.
* [Paréntesis internos](glosas-scoped.jsonl). Identidad, lema y pares de posición y texto en la fuente completa. Pueden coexistir con una aclaración general. Las posiciones son índices UTF-16 desde cero.
* [Decisiones sobre textos problemáticos](glosas-review.jsonl). Identidad, lema, texto breve, fuente y criterio aplicado. Se conservan las anomalías originales para poder cotejarlas.

Para regenerar los datos desde la raíz con los índices de la edición instalada en `build/reference`, se ejecuta `node scripts/audit-school-notes.mjs`. La opción `--check` comprueba la reproducibilidad de los archivos y contrasta las fichas anotadas de ambos motores con la consulta escolar. Los casos de regresión se ejecutan con `node --test school-notes.test.mjs`.
