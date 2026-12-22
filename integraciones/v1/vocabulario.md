# Vocabulario de una lectura F04

Tras completar la lectura y aplicar las decisiones docentes, usar `api.buildVocabulary?.(resultado)`. Si falta la función, conservar el constructor del lector. Cada elemento de `entries` agrupa una lengua y una clave léxica, en orden de aparición. Cada par `{token, choice}` conserva el contexto, la traducción y la selección originales por referencia. Tratar esas referencias como datos de solo lectura. Las palabras sin selección inequívoca pasan a `unresolved`. Esta vista no modifica el formato del documento.
