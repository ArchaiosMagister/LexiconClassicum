# Bailly 4.8: extracción de evidencias del corpus real

El ZIP original privado de Bailly 4.8 incluye 110.646 artículos y 4.385 registros bibliográficos. El conversor del PR #8 conserva ambos sin pérdidas. La auditoría local se ejecutó sobre el JSON convertido, SHA-256 a23262413c51639d7550b105a36067f0034d22646c2b9624c592ee4a6ef5cbad.

El módulo bailly-editorial.mjs no modifica los artículos. Es reutilizable por el futuro worker y devuelve coordenadas UTF-16 en la cadena HTML original. El índice separa ordinal y numeral volado: la búsqueda sin numeral reúne los homógrafos; se puede precisar con numeral volado o decimal final. Mantiene el comportamiento NFC, por mayúsculas y respaldo sin acentos de los normalizadores previos.

Cabeceras: se interpretan únicamente los bloques editoriales iniciales rojos, morados y verde oscuro, incluyendo anidación. Los 36.046 candidatos nominales contienen indicación de artículo y notación de genitivo; ésta puede ser una terminación o una lista de variantes, no un genitivo completo certificado. Los 2.331 casos con solo artículo explícito conservan el género/número y no inventan genitivo. Las 51.721 cabeceras restantes quedan conservadas, pendientes de clasificación.

Verbos: los tiempos con etiqueta editorial reconocible y formas completas directamente escritas se extraen con offsets exactos. La voz indica solo el contexto de la etiqueta, no una inferencia morfológica (por ejemplo, el bloque pass. puede incluir el perfecto medio-pasivo). Se mantienen variantes; las abreviaturas, formas no atestiguadas y calificadores desconocidos quedan sin expansión. La vista ampliada de momento contiene evidencia, no un paradigma docente aprobado.

Acepciones: candidatos a marcas de nivel 1 (letras), 2 (romanos) y 3 (arábigos), conservando el resto del HTML. Las referencias y candidatos a cita no son una separación certificada de cita/traducción; se enlazan únicamente contra coincidencias normalizadas del repertorio bibliográfico, con lista de todos los ordinales. No se resuelven conflictos por frecuencia ni se atribuye una obra concreta por simple coincidencia. Las marcas de caracteres privados (417 artículos) se conservan; se deberá comprobar su representación en iPad y fuentes disponibles. No se redistribuyen fuentes.

Auditoría privada:
    node scripts/audit-bailly-editorial.mjs /ruta/privada/bailly.json
Pruebas:
    node --test tests/bailly-editorial.test.mjs

Resultado agregado en docs/audits/bailly-4.8-editorial.json; no contiene texto del diccionario. La auditoría comprueba recuperación de cada ordinal y offsets, no certifica individualmente todas las clasificaciones. No se añade el corpus ni se modifica la interfaz o publicación.
