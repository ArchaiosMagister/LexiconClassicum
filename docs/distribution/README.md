# Distribución portable y actualizaciones de consumidores

Cada aplicación sirve una copia completa, versionada y verificada en su propio origen y ruta. No consulta la webapp de Lexicon, un CDN ni la rama main para analizar palabras. Los originales privados Gaffiot, Bailly, Eulexis y Morpheus se instalan localmente por separado. Las traducciones personales, autorizaciones, bancos y preferencias son responsabilidad del consumidor.

La versión se declara en lexicon-classicum.mjs (LEXICON_VERSION y LEXICON_SCHEMA). El contrato actual es lexicon-classicum/1. Mantener compatibilidad en versiones menores y de mantenimiento; reservar cambios incompatibles para un nuevo esquema/mayor. No cambiar el contenido de una versión ya liberada.

## Previsualización, sin publicación

El workflow Lexicon portable distribution comprueba lista de archivos, SHA-256, ausencia de datos privados, instalación en un host independiente y smoke Chromium/WebKit. Produce ZIP y SHA-256 temporales. No crea una Release en un PR ni en workflow_dispatch.

Localmente, con Node 22 y Python 3:

    node scripts/package-core.mjs build/lexicon-core --complete
    python3 -m unittest discover -s tests -p test_lexicon_distribution.py
    python3 scripts/lexicon-distribution.py build build/lexicon-core dist

## Publicación futura: acción deliberada

Cerrar la cualificación de la versión y sus pruebas reales, incluidas las privadas. Actualizar LEXICON_VERSION, la documentación y los tests que fijan versiones. Fusionar únicamente la revisión aprobada a main. Crear y empujar una etiqueta lexicon-v<version> en el commit aprobado de main. No usar etiquetas para simplemente probar. El workflow verifica que el commit pertenece a main, que la etiqueta coincide exactamente con la versión del manifiesto y que sus propias pruebas pasan.

La Release incluye lexicon-core-<version>.zip y lexicon-core-<version>.zip.sha256. Las versiones alpha/beta/rc son prereleases y no llegan automáticamente a los consumidores. Las estables son elegibles. No se sobrescribe una Release existente; si hay que corregirla, aumentar la versión. No se publica GitHub Pages desde este workflow. SHA-256 verifica integridad, no sustituye a la confianza en el repositorio y la cuenta de publicación. Proteger etiquetas y permisos de release; habilitar inmutabilidad de Releases si está disponible.

## Consumidores

Primero realizar integración de GeneradorExamenes en su rama piloto; preservar el lector contextual, formas compuestas, Word/PDF, offline.html y decisiones docentes. Copiar scripts/lexicon-distribution.py al consumidor, no descargarlo desde una rama mutable en cada actualización. Servir la copia en un directorio dedicado lexicon-core, con adaptadores fuera de él.

Ejemplo para una versión estable futura:

    python3 scripts/lexicon-distribution.py check lexicon-core-1.0.0.zip lexicon-core-1.0.0.zip.sha256
    python3 scripts/lexicon-distribution.py install lexicon-core-1.0.0.zip lexicon-core-1.0.0.zip.sha256 lexicon-core --tag lexicon-v1.0.0 --bootstrap

La instalación candidata exige además --allow-prerelease. Las posteriores actualizaciones no llevan --bootstrap ni --allow-prerelease. Se rechazan archivos inesperados, rutas inseguras, enlaces simbólicos, datos privados, hashes incorrectos, cambios de contenido bajo la misma versión descensos de versión y cambios de versión mayor. Nunca se borran otros directorios. Una copia instalada que contiene archivos ajenos se rechaza, no se sobrescribe.

Cada host debe derivar las rutas shell del manifiesto core-assets.json en build time, con una caché versionada y coherente con la copia local. No instalar nuevas versiones en caliente. Mantener estable la ruta de almacenamiento; separar actualizaciones de código y diccionarios; comprobar migraciones y conservar datos personales. En GeneradorExamenes, verificar offline.html y conservar fallback compatible bajo file://.

La plantilla consumer-update.example.yml es un ejemplo desactivado. Copiar y adaptar tras la integración, fijar LEXICON_UPSTREAM al repositorio canónico tras migración y configurar token de bot/GitHub App de alcance mínimo para crear PR con CI normal (GITHUB_TOKEN no suele disparar workflows de PR). Configurar comandos de pruebas, archivos generados, integración de caché, permisos y protección de ramas antes de activar la programación. No necesita dependencia remota durante el uso ni builds ordinarios. Selecciona releases estables posteriores de la misma versión mayor, verifica el contrato al instalar y propone PR; nunca fusiona ni despliega. Si falla una comprobación, queda vigente la versión anterior. Para revertir, revertir el PR completo en el host, con su caché correspondiente, no ejecutar una actualización descendente.

## Alcance actual

La fachada portable 1.0.0 integra análisis, consulta lexicográfica, paradigmas, API de glosas traducibles, identidades persistentes y sugerencias ligeras con el diccionario instalado. Apertium es opcional, con consentimiento explícito; incluye un adaptador Bergamot local opcional y acepta proveedores inyectados desde el host; los modelos no se distribuyen en el ZIP. Los modelos locales se sirven desde lexicon-translation/bergamot, fuera del directorio reemplazable. Collatinus suministra las glosas originales de idioma declarado y el catálogo escolar. Para las glosas francesas de Gaffiot y Bailly se requiere un proveedor cualificado; la salida catalana para valenciano y la ruta valenciana explícita francés→castellano→modo cat_valencia (opt-in online) se marcan para revisión. Véase docs/lexicon-classicum.md. El catálogo escolar deriva de los datos GPL incluidos. Gaffiot, Bailly, Eulexis y Morpheus siguen fuera del paquete.

El repositorio puede renombrarse posteriormente: el workflow de release utiliza github.repository; el consumidor configura el upstream canónico. Conservar el ID y el historial de MagisterGaffiot al renombrar; si existe un repositorio vacío con el nombre de destino, comprobarlo y apartarlo mediante un renombrado administrativo no destructivo. No copiar a un repositorio nuevo ni borrar el original. Verificar Pages, los enlaces y los datos del navegador tras el cambio. El ZIP de conservación privado se documenta en [Conservación](../conservacion.md).
