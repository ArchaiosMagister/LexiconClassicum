# Lexicon Classicum y Scrinium · C34

[Informe y detalle de los 50 textos](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/blob/main/docs/lexicon-comparacion.md) · [Código de Scrinium evaluado](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/c93c929d77365058d16d6d353d8b53fd397d3d36)

Esta actualización se aplica a los análisis latinos nuevos de **Examinator** y **Cuadernos**. Ambos conservan las lecturas del lector latino, cotejan las propuestas de Lexicon por posición y resuelven ambigüedades con el contexto. Cuadernos inicia las dos consultas en paralelo. Si falla la carga de Lexicon, sigue disponible el lector. Los documentos guardados conservan sus decisiones. El diccionario personal y Generador mantienen su edición anterior.

- El infinitivo se contrasta con su regente, las coordinaciones, la puntuación y las marcas de segunda persona. El sistema distingue un infinitivo de una forma personal en contextos como *comportare … instituit*.
- La concordancia, el régimen de las preposiciones y el auxiliar ayudan a decidir entre formas homónimas. Por ejemplo, *ortum est* puede proceder de *orior*, mientras que en *erat portentum* se conserva el sustantivo.
- Los nombres y prenombres se contrastan con sus vecinos y las variantes con el diccionario. La ortografía del pasaje se conserva. Una lectura propuesta queda abierta a revisión.
- Las glosas escolares completan campos vacíos o restos de etiquetas lexicográficas. Las entradas docentes tienen prioridad.

## Contenido y reproducción

Esta carpeta contiene los cambios de integración sobre la [base escolar C32](../c32/README.md). Mantiene sus índices y [condiciones de uso](../c32/scrinium/lexicon-backup/licenses/Lexicon.txt). El código compilable completo está en el repositorio de Scrinium. Los cuatro archivos de esta carpeta siguen las mismas rutas relativas que en ese repositorio.

Desde la raíz de Lexicon se pueden ejecutar las pruebas aisladas con Node.js 22 o superior.

```sh
node --test integraciones/c34/scrinium/tests/latin-fusion.test.mjs
```

El [procedimiento de evaluación](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/blob/main/docs/lexicon-comparacion.md#reproducción) requiere el banco y la compilación docente de Scrinium. No se distribuyen copias adicionales de los bancos ni de los índices.
