# Conservación privada de Lexicon Classicum 1.0

Requisito de cierre ratificado por el profesor en el PR #16. No confundir el paquete portable público, que excluye datos privados, con una copia maestra de conservación. No subir esta copia, diccionarios originales, paquetes privados, datos personales ni dependencias locales con credenciales a GitHub, a releases o a artefactos públicos.

## Inventario mínimo

- **Código e historial:** bundle Git verificable de todas las referencias útiles del repositorio original (incluidos los tags), un checkout limpio de la revisión estable, código y avisos de los motores, scripts, documentación y manifiestos. Registrar SHA del commit y tag. No incluir configuración de credenciales, tokens ni repositorios privados ajenos.
- **Distribuciones ya construidas:** sitio estático completo (incluidos Bergamot, modelos y PDF.js), paquete portable estable y su SHA-256. Conservar también los instaladores y scripts que permiten servir el sitio por localhost sin red.
- **Collatinus:** originales fijados de vendor/collatinus, comprobados por scripts/collatinus-assets.mjs, y catálogo escolar generado de la versión estable.
- **Eulexis:** carpeta local de recursos importados y paquete eulexis-local.json verificado. El paquete tiene 28.770.984 bytes, SHA-256 df91d6022de006f005babf6ca25411fbd3feb3dc9f9e71492206d3d4dc7178b9. Conservar, cuando estén autorizados, los originales de adquisición aparte. La compilación de la carpeta importada a JSON se puede repetir localmente con scripts/pack-eulexis.mjs; prepare-eulexis.mjs requiere red para la primera adquisición.
- **Morpheus:** morpheus-alpheios-0.6.0.lcmorph (15.683.517 bytes), manifiestos, scripts de generación y, cuando estén disponibles y autorizados, código, datos de partida y dependencias de generación de la edición fijada. No asumir que conservar el paquete generado permite reproducir las formas desde las fuentes; comprobarlo por separado.
- **Diccionarios:** Gaffiot y Bailly originales verificados que el usuario tenga autorizados, sus metadatos/avisos de licencia y, si está disponible, PDF Gaffiot 2016 cotejado. Guardar originales intactos; no redistribuir adaptaciones. Registrar qué originales están presentes. Los recursos de Gaffiot y Bailly no forman parte del ZIP público.
- **Entorno de reconstrucción:** Node 22, Python 3, versiones de npm y herramientas exactas, paquetes npm y modelos verificados en una caché exportable, navegador y dependencias de prueba compatibles con el sistema de destino. Conservar instaladores autorizados para los sistemas previstos y sus huellas; un conjunto de ejecutables para un sistema no garantiza reconstrucción en otro. Las herramientas de adquisición en línea no constituyen una restauración offline por sí mismas.
- **Integridad:** inventario de archivos y tamaños, SHA-256, procedencia, versión y licencia de cada grupo. Registrar faltantes de forma explícita. Crear el archivo privado solo fuera del checkout, sin enlazarlo desde el sitio ni desde el repositorio. Conservar dos copias independientes (Mac y Dropbox u otro soporte privado).

## Prueba de recuperación

1. Extraer la copia en un directorio nuevo. Verificar las huellas antes de ejecutar código o importar datos. Comprobar el bundle Git con git bundle verify y restaurar el commit/tag estable en una carpeta nueva.
2. Desactivar la red externa. Servir el sitio estático guardado en localhost, iniciar un perfil de navegador limpio e importar exclusivamente los recursos de la copia. Comprobar Collatinus (sumo, amem, glosa), Eulexis (λύω, ἐπέβαλον), Gaffiot y Bailly, variantes Morpheus, traducción local y, si se conserva el PDF, su consulta. Verificar recarga sin red.
3. En otro directorio, reproducir el paquete portable con Node 22 y Python 3, comprobar el ZIP con scripts/lexicon-distribution.py y comparar su manifiesto. Reconstruir también el sitio estático utilizando solo dependencias/modelos conservados y documentar el resultado. Si alguna herramienta necesita acceso a npm, GitHub o modelos remotos, falta cerrar la reconstrucción completa: no declarar éxito solo por poder servir una copia ya compilada.
4. Si se conservan los datos originales de adquisición, probar aparte la regeneración de los paquetes Eulexis y Morpheus. Registrar diferencias y limitaciones.
5. Conservar informe de restauración con revisiones, huellas, versiones, sistema, navegador y resultados. Mantener el ZIP y sus huellas fuera de GitHub.

La prueba de recuperación completa es un requisito de aceptación de la copia maestra, no un supuesto derivado de las pruebas normales de CI. Esta documentación no implica que la copia privada ya exista ni que se hayan recibido los archivos privados.
