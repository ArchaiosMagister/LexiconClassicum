# Importación privada del Bailly 2020
Fuente oficial: https://chaerephon.e-monsite.com/pages/litterature/grec-ancien/bailly2020.html (4.8, 06/12/2026). Descarga: https://chaerephon.e-monsite.com/medias/files/bailly.zip. Edición digital Gérard Gréco, André Charbonnet, Mark De Wilde, Bernard Maréchal y colaboradores; adaptación StarDict André Charbonnet. Licencia de la edición digital CC BY-NC-ND 4.0: https://bailly.app/à-propos. Conservar archivo original, créditos y licencia. El repositorio guarda el conversor. La edición web docente incorpora el JSON íntegro comprimido, junto con el aviso original de licencia. Se conserva además esta vía de importación privada.

En Mac/Linux, desde la raíz, Python 3.9 o posterior:

    python3 scripts/convert-bailly.py ~/Downloads/bailly.zip .lexicon-local/bailly.json

También admite el directorio descomprimido. No sobrescribe archivos. El JSON mantiene orden de índice, homógrafos (ordinal), campos textuales originales con HTML/marcas editoriales sin limpiar, binarios en base64, sinónimos y metadatos IFO originales; incorpora `bibliography` si el paquete incluye `biblio.2020`, texto y huella de la licencia, inventario del ZIP y SHA-256 del archivo original; no es aún un análisis semántico de las acepciones. Si existen recursos adicionales en el ZIP, se inventarían pero no se convierten; conservar ZIP. El visor interpreta el marcado mediante una lista de elementos permitidos.

Verificaciones: tamaño de índice, número de artículos/sinónimos, límites y cobertura completa del .dict, decodificación estricta UTF-8, reconstrucción byte a byte de cada artículo y ambos índices, SHA-256 por archivo descomprimido y artículo. Informe agregado al finalizar. El titular del proyecto aportó el ZIP original de 4.8. Auditoría real local: 110.646 artículos (32.608.026 bytes sin comprimir), 4.385 registros bibliográficos (729.283 bytes), 115.031 reconstrucciones exactas, cero bytes sin indexar y cero errores UTF-8. 1.549 claves con numeral volado, 977 grupos y 2.019 registros agrupados por base NFC sin numeral. SHA-256 del ZIP: 659bfdc1fc3ac203e75fb2b945644ba1181c3615e996478e455d675271783e35. El repositorio de fuentes excluye ambos archivos. La semántica editorial sigue siendo un proceso posterior.

    python3 -m unittest discover -s tests -p test_convert_bailly.py -v

Especificación: https://github.com/huzheng001/stardict-3/blob/master/dict/doc/StarDictFileFormat
