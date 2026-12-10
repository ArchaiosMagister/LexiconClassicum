# Lexicon Classicum 1.0.0-rc.1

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
