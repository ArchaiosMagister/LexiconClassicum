# Cierre de la fase experimental — 11 de diciembre de 2026

Rama: `experiment/fraseologia-comun-20261211`. Código y datos de auditoría cualificados: `13d9c4533ec8a2b746bbac9b2ae619746d8dab43`. No es una autorización de lanzamiento, ni una certificación filológica del diccionario.

## Resultados reproducibles

- [Check](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48880696020): 633/633 pruebas, sin fallos ni omitidas.
- [Evaluación contextual](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48880695986): 23 corpus, 494 ejemplos, 520 objetivos positivos y 156 controles negativos. 516/520 objetivos estrictos. Tres objetivos históricos se reconocen por una regla distinta, específica de elisión (519/520 incluyendo estas coincidencias separadas); no se han reetiquetado los corpus originales. Los 509 objetivos de los primeros 21 corpus tienen reconocimiento estricto o mediante esa regla.
- 145/156 controles negativos respetados; diez emiten hipótesis competidoras no confirmadas, uno no evaluable por datos nativos. Se mantienen los resultados originales y las advertencias. Cero confirmaciones automáticas.
- [Navegador](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48880695976) y [aplicación bilingüe](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48880695953): éxito.
- [Cotejo Gaffiot](https://github.com/ArchaiosMagister/LexiconClassicum/actions/runs/48880696036): éxito; 81.981 identidades latinas; 2.469 enunciados originalmente incompletos; 210 identidades con propuesta documentada, más cinco completadas como candidatos por enmienda editorial, sin solapamiento. 2.254 sin propuesta ni compleción editorial.

## Análisis contextual

Se han cubierto la coordinación de genitivos, los pronombres intercalados, los adjetivos con magis, la construcción contrastiva non ... sed, la elisión jónica y una construcción atributiva griega larga con 15 palabras interpuestas. Cada testigo exige identidad original, etiqueta y ancla exactas. No se generaliza a todo hipérbaton: se exige el patrón estructural verificado y se limita el número de combinaciones.

En el caso nuevo long-attributive:3, πολεμίους tiene una lectura masculina y otra masculina/femenina de acusativo plural (etiqueta 374). La segunda compite con el artículo exterior. Se conserva la abstención; no se elimina una lectura de Eulexis ni se cambia el objetivo para mejorar la métrica. Los diez controles con hipótesis corresponden a problemas de dependencia o categoría; no acreditan resolución sintáctica. En dem:13:14, el control específico de δʼ no es evaluable por el procedimiento original, aunque el testigo de la partícula δέ se reconoce mediante consulta separada en la construcción larga. No se cuenta como control superado.

## Inventario léxico

Las 332 discrepancias congeladas están clasificadas por identidad, con evidencia nativa y, cuando existe, cotejo independiente. Hay 67 identidades con enmienda editorial y 265 con advertencia (157 prioritarias y 108 no prioritarias). De las 211 prioritarias, 54 tienen enmienda y 157 advertencia; ninguna queda sin clasificar. Las advertencias no equivalen a correcciones, ni las enmiendas a certificaciones.

Las enmiendas LC-LA-0070 a 0072 incorporan exsugo, macresco y lascivio; las lecturas originales y su procedencia se conservan. En los dos primeros se retiran del resultado efectivo las familias antiguas erróneas, sin generar paradigmas nuevos a partir del perfecto corregido. Lascivio conserva las variantes nativas con aviso. Renodo mantiene el conflicto entre fuentes. Las 108 advertencias adicionales no cambian por sí solas el formato del enunciado ni convierten variantes legítimas en errores.

Los 2.469 enunciados originalmente incompletos se clasifican en 210 propuestas documentadas, cinco candidatos a compleción editorial, 68 consultas nativas ambiguas o ausentes, 319 sin coincidencia independiente y 1.867 con evidencia independiente insuficiente. No se afirma que los 2.254 restantes tengan necesariamente un supino, un genitivo o un género recuperable. La opción de salida privada de la auditoría conserva los testigos y motivos por identidad.

## Límites y siguiente paso

Se cierra esta tanda de implementación y auditoría reproducible; quedan abiertos el cotejo filológico de las advertencias y la recuperación basada en nuevas fuentes. No se certifica ninguna interpretación ambigua. El cotejo privado de Bailly/Morpheus y la confirmación de los registros curriculares no se repiten ni se declaran resueltos sin acceso a los materiales y revisión docente. Los repositorios de aplicaciones y la revisión privada de Codex no se han modificado.

Para una eventual integración autorizada: partir de esta rama, conservar las identidades y los enunciados originales, revisar los cambios del contrato y de interfaz, ejecutar las pruebas de cada aplicación con datos privados locales, verificar persistencia y reversibilidad de las confirmaciones, y volver a comparar los corpus y los informes. No publicar, fusionar ni modificar otros repositorios sin autorización expresa.

## Archivos de referencia

- [Evaluación contextual final](audits/context-closure-qualification-20261211.json).
- [Revisión integral de discrepancias](audits/principal-comprehensive-review-20261211.json).
- [Estado efectivo por identidad](audits/principal-effective-review-status-20261211.json).
- [Recuperación y cotejo final de enunciados](audits/latin-citation-closure-20261211.json).
