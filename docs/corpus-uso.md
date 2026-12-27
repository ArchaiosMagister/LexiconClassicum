# Uso y fuentes

La ficha trabaja con el lema de la entrada seleccionada. Cambiar de entrada vuelve a calcular el resumen. Una consulta por forma puede llevar a varios lemas. Los datos de este apartado no alteran las propuestas del motor probabilístico.

## Ediciones y licencia

Los archivos perseus-la.json.gz y perseus-grc.json.gz son adaptaciones de Universal Dependencies Perseus. Se distribuyen bajo [CC BY-NC-SA 2.5](https://creativecommons.org/licenses/by-nc-sa/2.5/), igual que las fuentes. Créditos a los creadores de las anotaciones de Perseus, Giuseppe G. A. Celano, Daniel Zeman, Federica Gamba y colaboradores. Las revisiones siguientes contienen la atribución completa de cada banco.

| Banco | Particiones | Frases | Palabras con lema | Claves de lema |
| --- | --- | ---: | ---: | ---: |
| [Latín](https://github.com/UniversalDependencies/UD_Latin-Perseus/tree/63aba6ffd132ea5c0f453cad901bbd4547e1e70a) | train, test | 2.273 | 24.715 | 4.626 |
| [Griego antiguo](https://github.com/UniversalDependencies/UD_Ancient_Greek-Perseus/tree/b4bac91d2e3ab80cf7ba8c117d35c1656b345086) | train, dev, test | 13.919 | 178.020 | 13.380 |

Se usan todas las particiones para la consulta descriptiva. No se deben usar estos recuentos como señales del clasificador que se evalúa sobre esas mismas frases.

## Método

Se cuentan los tokens con identificador entero y lema con letras, excluida la puntuación. El puesto equivale a uno más el número de lemas de mayor frecuencia. Los resultados son propios de la muestra de cada lengua. La distribución de géneros, épocas y autores es desigual. Los homógrafos que comparten clave no se distinguen. En latín se unifican cantidad, ligaduras, i/j y u/v. En griego se mantienen los acentos salvo equivalencia de grave y agudo.

Se conservan hasta tres ejemplos por lema con la forma documentada en el texto de la frase. Se da preferencia a pasajes breves y autores distintos. Las citas muestran autor, obra y la división disponible en el campo subdoc de [Perseus Treebank 2.1](https://github.com/PerseusDL/treebank_data/tree/bf4334f0af5e13d16b04c1cccd6237e683ac6f5f/v2.1). La división puede abarcar un capítulo, una elegía o una sección, según el texto. El identificador técnico de UD se conserva en «Referencia de Perseus». El número de frase nunca se interpreta como verso. Se omiten los intervalos globales de Suetonio y del Himno a Deméter. Los archivos de Augusto y Tácito carecen de divisiones. De 16.192 frases, 377 quedan sin localización precisa. El resaltado se obtiene alineando los tokens en orden con la frase original normalizada en NFC. Se conserva la posición de cada aparición, incluso si hay dos formas idénticas. Las colocaciones son parejas léxicas unidas por la misma dependencia y en la misma dirección al menos dos veces. Se muestran hasta seis por frecuencia, con una frase por pareja. La repetición de una relación no implica que sea una locución fija.

La comparación usa la glosa escolar, las [definiciones breves inglesas de Logeion y Perseus](https://github.com/helmadik/shortdefs/tree/53d50e3f304cf78dc1d5ef890e4fa50d58d3d747) y el artículo de Gaffiot o Bailly. Los fragmentos franceses dependen de la estructura del artículo. El índice alfabético ordena las claves de las definiciones breves y permite iniciar una búsqueda local. No garantiza una correspondencia uno a uno con las entradas del diccionario francés.

## Concordancias

La cabecera muestra primero el significado en español. Las correcciones docentes de la lectura latina prevalecen sobre la glosa escolar. Los artículos originales y las glosas extranjeras se consultan de manera opcional.

En **Uso → Concordancias**, los filtros de autor, obra, forma y rasgo se combinan. Se presentan cinco apariciones por página. La forma distingue las mayúsculas y los acentos del pasaje.

Las etiquetas en español recogen la categoría, el caso, el género, el número, el grado y los rasgos verbales disponibles en UD. Pueden ser menos precisas que una descripción de gramática escolar. Se respeta la anotación del pasaje y no se completa con conjeturas.

## Reproducción

Guardar los archivos la_perseus-ud-PART.conllu y grc_perseus-ud-PART.conllu de las revisiones citadas en build/ud como laPerseus-PART.conllu y grcPerseus-PART.conllu, sustituyendo PART por cada partición de la tabla. Guardar en build/trees los XML originales de v2.1/Latin/texts y v2.1/Greek/texts de la revisión de Perseus citada arriba, manteniendo los nombres que figuran antes de @ en sent_id. Ejecutar `node scripts/build-corpus-use.mjs` en la raíz y comprobar los datos con `node --test tests/corpus-use.test.mjs`. Los cuatro índices comprimidos forman parte de la caché local de la aplicación.
