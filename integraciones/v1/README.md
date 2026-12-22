# Un motor escolar para varias aplicaciones

La compilación web de Lexicon genera un cliente pequeño, un manifiesto de versión y los módulos del motor bajo una ruta que lleva la huella SHA-256 del código y de las referencias a los datos. El contrato es `lexicon-school/1`. El cliente busca `/LexiconClassicum/engine-v1.json` en el mismo origen. Una publicación de Lexicon actualiza el manifiesto sin exigir recompilar los lectores ya conectados. Una sesión abierta mantiene la revisión que cargó. Para tomar la nueva basta volver a abrir la aplicación.

## Conexión inicial

Las aplicaciones que incluían una copia fija necesitan una publicación inicial del adaptador. Las correcciones sucesivas compatibles se distribuyen publicando únicamente Lexicon. Los archivos HTML autónomos, las instalaciones sin conexión y los lectores que aún no incorporan el cliente mantienen su motor interno.

Ejecutar desde Lexicon si se trabaja con copias sin conectar de estas aplicaciones. El instalador comprueba los puntos de inserción y evita repetir la integración. Los pasos de compilación habituales de cada aplicación se mantienen. En Generador se debe regenerar `offline.html` con `node scripts/build-offline.mjs` en su carpeta.

```sh
node integraciones/v1/instalar.mjs scrinium ../Scrinium
node integraciones/v1/instalar.mjs generador ../GeneradorExamenes
node integraciones/v1/instalar.mjs kibotos ../Kibotos
```

- Scrinium conserva el lector, el análisis contextual, los identificadores y las preferencias de Examinator y Cuadernos. Se enriquecen las propuestas en castellano antes de la combinación propia de cada editor.
- Generador consulta Lexicon en el respaldo del glosario. Se conserva el mecanismo de equivalencias valencianas y la copia autónoma del lector.
- Kibotos incorpora la consulta en el corpus público y en el panel de Eulexis. Muestra las alternativas sin sustituir el análisis de la edición.

No se envían palabras, frases ni documentos a un servicio de análisis. El navegador descarga código e índices compartidos del mismo origen y realiza las consultas localmente. Las descargas de índices pueden depender de la lengua y la inicial. Los documentos y decisiones guardados se conservan. Se rechazan manifiestos de versiones incompatibles y rutas no válidas. Si falla la carga o supera ocho segundos, el lector conserva el resultado local en esa consulta.

## Otras aplicaciones del mismo origen

Se puede incluir una copia de [cliente.mjs](cliente.mjs) con la PWA consumidora y cargar el motor de forma diferida. La versión publicada del cliente se sirve también en `/LexiconClassicum/client-v1.mjs`. Esta interfaz presupone que los sitios comparten un origen de confianza, como los proyectos de una misma cuenta de GitHub Pages.

```js
import {withLexiconSchool} from './cliente.mjs';

const rows = await withLexiconSchool([], api =>
  api.analyzeWords(['τιμῆς', 'δόξης'], {language:'grc'}));
for (const {input, entries} of rows) {
  for (const {lemma, meaning, meaningLanguage, lines} of entries) {
    console.log(input, lemma, meaning, meaningLanguage, lines.map(line => line.text));
  }
}
```

`analyzeWords` admite hasta 500 palabras por lote y las lenguas `la` y `grc`. Conserva el orden y devuelve las lecturas con campos de enunciado, declinación y tema. `selected` queda vacío. Las glosas con idioma sin declarar llevan `und` y `provisional`. Para consumidores F04, `api.complete(resultado, texto, idioma)` completa huecos respetando las posiciones UTF-16 y las identidades. Solo propone un lema nuevo cuando hay una única opción con identidad comprobable. No se asigna una lectura morfológica a una forma ambigua.

## Comprobación integrada

Servir las aplicaciones compiladas bajo el mismo origen en las rutas `/LexiconClassicum/`, `/GeneradorExamenes/`, `/ThesaurusScriptorumLatinorum/` y `/Kibotos/`. El control con Playwright usa perfiles nuevos en Chromium y WebKit. Comprueba los dos lectores, el panel de Kibotos, los campos protegidos, los temas y el comportamiento con un manifiesto incompatible.

```sh
node scripts/shared-browser-smoke.mjs http://127.0.0.1:8964/
```

## Reglas compartidas y revisión

El método `complete` conserva la selección del lector y ofrece en campos separados las sugerencias de contexto (`contextual`), los nombres y expresiones del repertorio PAU (`unitSuggestions`) y las coincidencias con la edición griega (`editorialGreek`). Cada aplicación decide qué mostrar. Al abrir un documento guardado deben conservarse sus correcciones. Una coincidencia literal con un pasaje editado no certifica el resto de la frase.

- `api.contextRules.contextualReadings(tokens,text)` coteja candidatos F04 de una lectura nueva. `combineLatin`, `recoverNames`, `markPraenomina`, `identifyNumerals` y `schoolGlosses` admiten los contratos de Scrinium. Las funciones de integración que llaman al lector nativo necesitan el adaptador del editor.
- `api.suggestUnits(text)` utiliza el repertorio de Scrinium en modo de sugerencia. `api.vocabularyPlan` permite consultar las unidades por selección.
- `api.courseVocabulary` aporta las funciones puras `analyze`, `passivePhrases`, `entries`, `classifyVocabularyEntry` y `vocabularyGroups` de Generador. Reciben los datos y el banco de la aplicación. [Vocabulario F04](vocabulario.md).
- `api.contextRules` incluye la validación de dependencias, el análisis de etiquetas, la crasis, la elisión y los enunciados escolares de Kibotos. `editorialGreek(text)` exige una ventana literal del corpus público. Las predicciones automáticas quedan excluidas de esta referencia.

Las pruebas de integración usan Generador 6e4e900, Scrinium 69bdc29 y Kibotos 0380cf4. La comparación de salidas mide compatibilidad. La auditoría de contexto distingue los testimonios revisados, las propuestas pendientes de precisión y los controles de integridad sin respuesta docente. Las funciones nuevas requieren que los consumidores las invoquen. La actualización por manifiesto cubre las llamadas ya conectadas.
