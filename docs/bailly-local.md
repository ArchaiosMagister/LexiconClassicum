# Importación privada del Bailly 2020
Fuente oficial: https://chaerephon.e-monsite.com/pages/litterature/grec-ancien/bailly2020.html (4.8, 06/12/2026). Descarga: https://chaerephon.e-monsite.com/medias/files/bailly.zip. Edición digital Gérard Gréco, André Charbonnet, Mark De Wilde, Bernard Maréchal y colaboradores; adaptación StarDict André Charbonnet. Licencia de la edición digital CC BY-NC-ND 4.0: https://bailly.app/à-propos. Conservar archivo original, créditos y licencia. No publicar ni redistribuir el JSON convertido; no se incluye corpus en este repositorio. La conversión es privada, iniciada por el usuario.

En Mac/Linux, desde la raíz, Python 3.9 o posterior:

    python3 scripts/convert-bailly.py ~/Downloads/bailly.zip .lexicon-local/bailly.json

También admite el directorio descomprimido. No sobrescribe archivos. El JSON mantiene orden de índice, homógrafos (ordinal), campos textuales originales con HTML/marcas editoriales sin limpiar, binarios en base64, sinónimos y metadatos IFO originales; no es aún un análisis semántico de las acepciones. Si existen recursos adicionales en el ZIP, se inventarían pero no se convierten; conservar ZIP. El adaptador de visualización futuro debe tratar el HTML como no confiable, nunca insertarlo directamente.

Verificaciones: tamaño de índice, número de artículos/sinónimos, límites y cobertura completa del .dict, decodificación estricta UTF-8, reconstrucción byte a byte de cada artículo y ambos índices, SHA-256 por archivo descomprimido y artículo. Informe agregado al finalizar. La versión real debe comprobarse con el archivo original: el entorno actual no pudo descargarlo. No confundir los 14 casos sintéticos con una auditoría de la edición 4.8. No fijar cifras por anticipado.

    python3 -m unittest discover -s tests -p test_convert_bailly.py -v

Especificación: https://github.com/huzheng001/stardict-3/blob/master/dict/doc/StarDictFileFormat
