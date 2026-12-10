# Lexicon Classicum portable 1.0.0-rc.2

El paquete integra Lexicon Core 0.2.0, Lexicon Paradigms y el lector de Morpheus. Su contrato es `lexicon-classicum/1`. Cada aplicación instala y conserva sus propios recursos, sirve el código en su propio origen y puede funcionar con el diccionario, los motores o ambos.

```sh
node scripts/package-core.mjs build/lexicon-core --complete
```

Copia el directorio `lexicon-core` completo debajo de la ruta de la aplicación. El manifiesto `core-assets.json` fija la versión, las huellas SHA-256, la entrada y las rutas `shell` que debe precargar el service worker. Collatinus verifica y guarda sus archivos grandes al instalar el motor. El paquete contiene código, recursos públicos de Collatinus y atribuciones. Cada archivo original de Bailly, Gaffiot, Eulexis y Morpheus se instala por separado mediante una acción explícita.

```js
import { createLexiconClassicum } from './lexicon-core/lexicon-classicum.mjs';

const lexicon = createLexiconClassicum();
const result = await lexicon.search('ἔλαβον', { language: 'grc' });
const tables = await Promise.all(result.analysis.candidates.map(candidate =>
  lexicon.forCandidate(candidate, { limit: 40, generated: { limit: 5 } })
));
lexicon.close();
```

- `search(query,{language,analyze})` consulta primero el diccionario. Analiza automáticamente si falta la cabecera y acepta `analyze:true` para la consulta manual. Los candidatos y los resultados de diccionario conservan sus identificadores originales y el orden de las coincidencias directas.
- `core.analyze` y `core.analyzeMany` funcionan con los motores instalados. Las operaciones de consulta, extracción e instalación se describen en `docs/lexicon-core.md`. `readEntry` devuelve el registro íntegro y `entry` devuelve evidencia estructurada. `lookupMany` acepta hasta 128 cabeceras por llamada.
- `core.suggest(queries,{language,limit})` devuelve cabeceras e identificadores ordinales del diccionario local para sus prefijos, hasta 20 resultados. Las sugerencias conservan las grafías y los homógrafos de la fuente.
- `forCandidate` devuelve `original` de Eulexis o Collatinus y `generated` de Morpheus cuando procede. `paradigms` conserva paginación, identidades y catálogos. En griego, Morpheus corresponde por la grafía consultada y conserva separados sus grupos nativos. Los estados de disponibilidad son independientes por fuente.
- `morpheus.install(file,onProgress)`, `morpheus.status()` y `morpheus.remove()` gestionan el paquete local `.lcmorph`. Conserva las licencias y el aviso adjuntos al archivo.
- `close()` termina los workers de la instancia. Las aplicaciones pueden mantener una sola instancia activa y compartir el worker latino entre análisis y generación de formas.

Los datos de las instalaciones anteriores se conservan. La PWA usa las mismas bases IndexedDB y cachés verificadas. Las copias portátiles se aíslan por la ruta `lexicon-core` de cada aplicación.

## Contrato de integración añadido en rc.2

- `analyzeWords(words,options)` conserva el orden y las repeticiones y aísla los tokens inválidos (`invalid-input`), sin perder las demás lecturas. El método estricto `core.analyzeMany` no cambia. No segmenta textos ni interpreta perífrasis.
- `search` sigue devolviendo análisis morfológico si falla el diccionario instalado; el error se conserva en `dictionary.error` y no se confunde con una búsqueda sin coincidencias.
- `glosses(ordinal,{language,includeExampleGlosses:false})` extrae candidatos franceses identificados por fuente, ordinal e índice, con rutas/tramos cuando existen. Excluye las glosas de ejemplos de Gaffiot por defecto.
- `translateGlosses(records,{targetLanguage:'es'|'ca'|'ca-ES-valencia',mode:'local'|'online',nativeApi,localApi,onlineConsent:false,signal})` procesa hasta 120 acepciones por llamada. El host proporciona un motor local compatible ya disponible (p. ej. Bergamot o Translator). No descarga modelos ni envía datos por defecto; `mode:'online'` requiere `onlineConsent:true` y usa Apertium con solo las glosas seleccionadas. No traduce lemas, frases de examen ni artículos completos. Devuelve cada propuesta con fuente, proveedor, estado `candidate`, `partial`, `unchanged` o `unavailable`, y `verified:false`. No guardar automáticamente los estados no resueltos como traducciones. `ca-ES-valencia` usa el proveedor catalán y marca necesidad de revisión valenciana: no promete adaptación normativa automática.

La traducción local necesita la instalación y la integración de caché del proveedor en cada host; el paquete no incluye modelos. La capa de traducción no modifica las preferencias ni las traducciones del profesor. Véase `docs/consumer-compatibility.md` antes de sustituir un lector existente.
