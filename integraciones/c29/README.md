# Lexicon Classicum · Motor escolar C29

[Descargar la distribución completa](https://github.com/ArchaiosMagister/LexiconClassicum/releases/tag/lexicon-c29)

Esta edición del motor de respaldo de latín y griego conserva los lectores actuales y las decisiones docentes. La numeración C29 corresponde a la integración escolar y es independiente de la versión del diccionario de consulta personal.

## Uso

Descarga y descomprime el ZIP de la publicación. En Lexicon-C29 ejecuta `python3 verificar.py` para comprobar los componentes. Este directorio del repositorio contiene el código de integración y el inventario de la distribución. Los índices, las dependencias completas del motor y el paquete comprimido se entregan en el ZIP.

- [Generador](https://github.com/ArchaiosMagister/GeneradorExamenes/tree/9ab4051c83b93d1a824f625420a8f76ba5dfcf09). Sirve lexicon-loader.js y lexicon-c27.bin juntos, junto a la página que carga el script. Se conserva el nombre del archivo por compatibilidad. Consulta index.html y scripts/build-offline.mjs de esa revisión para la integración y la versión autónoma.
- [Scrinium](https://github.com/ArchaiosMagister/ThesaurusScriptorumLatinorum/tree/cd09b5719d0e94352700b09fe3a32ca58d65be58). El adaptador scripts/lexicon-backup.mjs se ejecuta durante la compilación. Examinator y Cuadernos comparten lexicon-backup. Para consultar directamente el motor desde una página servida en localhost o HTTPS, en la raíz de la carpeta scrinium del ZIP, usa el siguiente módulo.

~~~js
import {query} from './lexicon-backup/puente.mjs';
const {tokens} = await query('εὐλάβειαν ἔχων μή τι γένος ἀϊστωθείη.', 'es');
console.table(tokens.map(t => [t.w, t.cands.find(c => c.lid === t.sel?.lid)?.head]));
~~~

La selección automática puede proponer lecturas contextuales. Se conservan las alternativas para revisión. El motor reconoce variantes con diéresis y abrevia los genitivos regulares de primera y segunda declinación. Los dos consumidores utilizan los mismos índices públicos. No se incluyen borradores docentes ni los diccionarios completos de Gaffiot y Bailly.

[Créditos y condiciones por recurso](scrinium/lexicon-backup/licenses/Lexicon.txt). Uso docente no comercial. Las licencias de cada componente se conservan dentro del paquete.
