# Garantías de integración: no perder funciones docentes

Revisión de 10/12/2026. El paquete portable no sustituye automáticamente la lógica de GeneradorExamenes ni Scrinium. La versión rc.2 incorpora ayudas conservadoras para lotes y glosas, no un nuevo motor sintáctico.

| Función actual | Situación y condición para sustituir |
|---|---|
| Generador: índice docente y progresión por UD | Mantenerlo íntegro, con prioridad de enunciado/traducción del profesor. Lexicon no decide admisión ni sorteo. |
| Generador: análisis contextual Collatinus y desambiguación | Mantener morphology-engine.js y morphology-readers.js; la nueva fachada no expone el etiquetador contextual equivalente. Comparar por contexto, no solo por palabra. |
| Generador: perífrasis, deponentes y auxiliar sum/eimí; palabras intercaladas, noli + infinitivo, supino + iri | Mantener lector de pares y su detección; analyzeWords solo analiza palabras. Validar estos casos y todas las opciones de edición antes de retirar código. |
| Generador: citas escolares sin diccionario (incluidos defectivos, impersonales, irregulares, género, genitivo, conjugación mixta) | Mantener collatinusSchoolCitation y las fichas del profesor. rc.3 añade schoolCitation reutilizando el algoritmo de Generador por identidad de Collatinus; las propuestas se muestran con evidencia, se contrastan con el lector original y no sustituyen por defecto. |
| Generador: offline.html bajo file:// | Mantener lectores incrustados. El motor portable requiere origen adecuado y workers; probar PWA y HTML autónomo por separado. |
| Scrinium: lematización por texto, expresiones pluriverbales y nombres compuestos, vocabulario separado, cantidades y formato breve/ampliado | Mantener reconocimiento y proyección de Scrinium; integrar solo consultas complementarias a Lexicon. |
| Scrinium: edición y restauración de significado/enunciado | Conservar almacenamiento y claves propias; no guardar glosas automáticas encima de preferencias ni congelar el formato verbal al editar una traducción. Mantener homógrafos separados. |
| Ambos: diccionario opcional, traducción local/online | Motor morfológico sin Gaffiot/Bailly; traducción sin sobrescribir preferencias. Castellano local si el host instala un proveedor; catalán como propuesta valenciana, revisar norma. |
| Ambos: modo sin conexión, caché y datos | Usar manifiesto, copia local, instalar datos en cada aplicación, no mezclar namespaces. No activar migración ni purgar almacenamiento automáticamente. |
| Ambos: exportaciones y bancos cerrados | Comparar Word/XML, PDF y edición bidireccional; bancos de ejercicios y criterios académicos invariantes. |

Referencias inspeccionadas: GeneradorExamenes main, morphology-engine.js, morphology-readers.js, offline-lemmas.js, docs/control-evidencia-academica.md; piloto pilot/lexicon-core-20261210. Scrinium (ThesaurusScriptorumLatinorum) main, scripts/vocabulary-corrections.mjs, scripts/scrinium-lexico/recognizer.mjs, scripts/scrinium-lexico/vocabulary-projection.mjs y docs/scrinium-lexico.md. La prueba de navegador portable se amplía para consumir la fachada completa y comprobar la traducción simulada y los lotes tolerantes. No sustituye a la regresión del editor real de cada aplicación ni a la prueba en iPad físico.

## Criterio de aceptación

Integrar primero en modo consulta/fallback sin cambios persistentes. Comparar resultados de la versión antigua y nueva por forma, contexto, identificador y procedencia, incluyendo ausencia de datos y ambigüedad. No equiparar identificadores entre distintas fuentes o versiones. Aplicar solo resultados inequívocos que no contradigan una decisión docente; revisar discrepancias. Exigir pruebas reales Chromium/WebKit, exportaciones, caché, copias de seguridad y PWA. Los recursos y modelos privados se prueban localmente. Antes de retirar código, demostrar paridad por función en cada aplicación y mantener una reversión.

La comprobación `Complete portable RC - GeneradorExamenes editor parity` construye la fachada completa y ejecuta las pruebas del editor real, desde la revisión anfitriona fijada 3835dbc755ce3688483caa8b4039fbfa3d351641. El stager temporal solo adapta la aceptación del manifiesto y elimina el overlay redundante; conserva los hashes de los archivos anfitriones. Compara los resultados originales, Word XML, PDF generado, edición bidireccional, paradigmas y reapertura offline. La revisión de producción de Generador no se toca. Este control no certifica por sí solo todos los casos ni la futura integración que use Lexicon como proveedor activo.

La auditoría de enunciados escolares recorre todas las identidades nativas de Collatinus, mide cobertura y verifica casos conocidos. No transfiere un banco de vocabulario ni certifica cada propuesta. El componente portable rc.3 no se activa en el editor de producción.
