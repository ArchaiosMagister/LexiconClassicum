import {foldGreekSearch} from './greek-query.mjs';
// ID escolar estable (no reutilizar) | forma documentada (o grupo de formas) | lema | significado escolar.
// Las lecturas editoriales quedan separadas. Nunca se aplican reglas de
// "corrección" por distancia ortográfica a otras palabras de los alumnos.
const latin=`
1|Abistamene|Abistamenes|Abistámenes, gobernador de Capadocia
2|Adbucilli|Adbucillus|Adbucilo, jefe alóbroge
3|Adiatunnus|Adiatunnus|Adiátuno, jefe de los sociates
4|adscendissent|ascendo|subir, ascender
5|adscitis|adscisco|admitir, incorporar
6|adstruxerunt|adstruo|construir encima, añadir
7|Aeduae Haeduae|Aeduus|eduo, de los eduos
8|Andebrogium|Andebrogius|Andebrogio
9|Aníbal|Hannibal|Aníbal, general cartaginés
10|April|Aprilis|abril, de abril
11|Arguetius|Arguetius|Arguecio
12|assuefacti|assuefacio|acostumbrar, habituar
13|Atrebatas|Atrebates|atrébates, pueblo belga
14|Balventio|Balventius|Balvencio, centurión romano
15|Belica|Belica|Bélica, nombre de una puerta
16|Catamantaloedis|Catamantaloedes|Catamantaledes, rey de los sécuanos
17|Catuvolci Catuvolco|Catuvolcus|Catuvolco, rey de los eburones
18|Cavarillus|Cavarillus|Cavarilo, jefe eduo
19|ccc|CCC|trescientos
20|Cimberium|Cimberius|Cimberio, jefe suevo
21|circumirentur circumiri|circumeo|rodear, recorrer
22|Cochem|Coche|Coche, ciudad de Mesopotamia
23|cognossent cognosset|cognosco|conocer, averiguar
24|conanda|conor|intentar, emprender
25|Conconnetodumno|Conconnetodumnus|Conconetodumno, jefe carnute
26|consuesset|consuesco|acostumbrarse, soler
27|Convictolitavem Convictolitavi Convictolitavim Convictolitavis|Convictolitavis|Convictolitavis, magistrado eduo
28|Coriosolitas Coriosolites|Coriosolites|coriosolitas, pueblo de la Galia
29|Cotuato|Cotuatus|Cotuato, jefe carnute
30|Curici|Curicum|Cúrico, puerto del Adriático
31|denum|deni|de diez en diez, diez cada uno
32|Diviacus|Diviacus|Divíaco
33|Divico|Divico|Divicón, jefe helvecio
34|Domnilaus|Domnilaus|Domnilao
35|Donnotauro|Donnotaurus|Donnotauro
36|Drappete Drappetem Drappeti Drappetis|Drappes|Drapes, jefe de los sénones
37|duodenum|duodeni|de doce en doce, doce cada uno
38|Duratio Duratium|Duratius|Duracio, jefe de los pictones
39|Esuvios|Esuvii|esuvios, pueblo galo
40|exiri|exeo|salir, marcharse
41|explicitius|explicitus|más sencillo, más fácil de ejecutar
42|faciundo|facio|hacer, realizar
43|Fleginatem|Fleginas|Fleginate, natural de Plasencia
44|Fulginius|Fulginius|Fulginio, centurión romano
45|Gutruatum|Gutruatus|Gutruato, instigador de la revuelta de los carnutes
46|Hispalim|Hispalis|Híspalis, Sevilla
47|HS|sestertius|sestercio, moneda romana
48|iniretur iniri|ineo|entrar en, emprender, iniciar
49|Ligerim|Liger|Loira, río de la Galia
50|Lingonas|Lingones|lingones, pueblo galo
51|Litavicci Litavicco Litaviccum Litaviccus|Litaviccus|Litavico, jefe eduo
52|maturrime|mature|lo antes posible, muy pronto
53|Metropolim|Metropolis|Metrópolis, ciudad de Tesalia
54|Metropolitum|Metropolitae|habitantes de Metrópolis
55|munitissumis|munitus|muy bien fortificado
56|Nammeius|Nammeius|Nameyo, legado helvecio
57|Nantuatium|Nantuates|nantuates, pueblo alpino
58|Nasuam|Nasua|Nasua, jefe suevo
59|necessitatium|necessitas|necesidad, obligación
60|nisurum|nitor|esforzarse, intentar
61|Olloviconis|Ollovico|Olovicón, rey de los nitiobriges
62|Orcyniam|Orcynia|Orcinia, nombre griego de la selva Hercinia
63|Parthomasire|Parthomasiris|Partomasiris, rey de Armenia
64|perficiundi|perficio|llevar a término, completar
65|planiciem|planities|llanura
66|Pomponianam|Pomponianus|de Pomponio
67|praemuniit|praemunio|fortificar de antemano, proteger
68|praetereuntur|praetereo|pasar de largo, omitir
69|procucurrerunt procucurrissent procucurrit|procurro|correr hacia delante, salir corriendo
70|promuntoriis|promunturium|promontorio, cabo
71|Ptianii|Ptianii|ptianios, pueblo de Aquitania
72|Pulione|Pulio|Pulión, centurión
73|Qu|Quintus|Quinto, nombre romano
74|quacum|qui + cum|con la cual, con quien
75|quantasvis|quantusvis|tan grande como se quiera
76|quartamdecimam|quartus decimus|decimocuarto
77|Raucilli Raucillus|Raucillus|Raucilo, noble alóbroge
78|rediri|redeo|volver, regresar
79|Rhascypolis|Rhascypolis|Rascípolis, príncipe tracio
80|Sabim|Sabis|Sabis, río de la Galia
81|Sacrativirum|Sacrativir|Sacrativiro
82|Sallyas|Sallyes|salios, pueblo de la Galia meridional
83|secuntur|sequor|seguir
84|Sibusates|Sibusates|sibusates, pueblo de Aquitania
85|Sotiatium|Sotiates|sociates, pueblo de Aquitania
86|Tarcondarius|Tarcondarius|Tarcondario
87|Tranquilinam|Tranquilina|Tranquilina, emperatriz romana
88|Troucillum|Troucillus|Troucilo, noble galo
89|Valetiacus|Valetiacus|Valetíaco, magistrado eduo
90|Veleius|Veleius|Veleyo
91|Vercassivellauno Vercassivellaunum|Vercassivellaunus|Vercasivelauno, jefe arverno
92|Vertico Verticone|Vertico|Verticón, noble nervio
93|Vertisco|Vertiscus|Vertisco, jefe de los remos
94|Verucloetius|Verucloetius|Veruclecio, legado helvecio
95|vii|VII|siete
96|Viridovicem|Viridovix|Viridóvix, jefe de los unelos
97|Voccionis|Voccio|Vocción, rey de los nóricos
98|Volcatium Volcatius|Volcatius|Volcacio
99|vulgum|vulgus|pueblo, multitud
100|x|X|diez
`;
const variants=`
101|accesum|accessus|acceso, acercamiento
102|acepto|accipio|recibir, aceptar
103|ae|ac|y (lectura ac)
104|alduas|Alduas|Alduas, variante transmitida junto a Dubis, río Doubs
105|antigua|antiquus|antiguo
106|Apolonium|Apollonius|Apolonio
107|appelaverunt|appello|llamar, denominar
108|Atataucos|Atuatuci|aduáticos, pueblo belga
109|Buttio|Bruttium|Brucio, región de Italia
110|caetrarorum|caetratus|soldado provisto de escudo ligero
111|carciter|circiter|alrededor de, aproximadamente
112|cicumsistens|circumsisto|rodear, cercar
113|circunventis|circumvenio|rodear, cercar
114|commitit|committo|encomendar, entablar
115|conspexitz|conspicio|divisar, ver
116|debemos|debeo|deber (lectura debemus)
117|Demostrabo|demonstro|mostrar, indicar
118|el|et|y (lectura et)
119|eratad|sum + ad|estaba junto a (erat ad)
120|fammam|flamma|llama
121|H|II|dos (lectura II en De bello civili II, 40)
122|Hiardam|Hiarbas|Yarbas, rey de Numidia
123|igneni|ignis|fuego
124|inicuo|iniquus|desfavorable, desigual, injusto
125|Lacterius|Lucterius|Lucterio, jefe cadurco
126|Laebadiam|Lebadea|Lebadea, ciudad de Beocia
127|Massillienses|Massiliensis|marsellés, de Marsella
128|miltibusque|miles + -que|y a los soldados
129|morantibiis|moror|demorarse, detenerse
130|nimfam|nympha|ninfa
131|occissus|occido|matar
132|ocultaverunt|occulto|ocultar
133|Percurssoribus|percussor|asesino
134|Phyrrum|Pyrrhus|Pirro, rey de Epiro
135|precipitaverunt|praecipito|precipitar, arrojar
136|procesisset|procedo|avanzar
137|reciplentes|recipio|recibir, recobrar
138|supendere|suspendo|colgar, suspender
139|tor|tormentum|máquina de guerra (primera parte de tor-mentisque)
140|Tugurinis|Tigurini|tigurinos, grupo helvecio
141|vlim|volo|querer, desear (lectura velim)
`;
const greek=`
142|Αἰνίας|Αἰνία|Enia, región de la costa tracia
143|Βάρθας|Βάρθας|Bartas
144|Βέλεσυς Βελέσυος|Βέλεσυς|Belesis, sátrapa persa
145|Βιθυνοί Βιθυνούς Βιθυνοῖς Βιθυνῶν|Βιθυνός|bitinio, de Bitinia
146|Βιλσάτου|Βιλσάτης|Bilsates
147|Βοΐσκος|Βοΐσκος|Boísco, púgil tesalio
148|Γάνον|Γάνος|Gano, ciudad tracia
149|Γλοῦν Γλοῦς|Γλοῦς|Glus, militar persa
150|Γυμνιάς|Γυμνιάς|Gimnias, ciudad del interior del Ponto
151|Δάναν|Δάνα|Dana, ciudad de Capadocia
152|Δάρδατος|Δάρδας|Dardas, río de Siria
153|Δέρνης|Δέρνης|Dernes, sátrapa de Fenicia y Arabia
154|Δαισήνωρ|Δαισήνωρ|Disénor
155|Δαμαράτου|Δαμάρατος|Demarato
156|Δαρδανεύς Δαρδανεῖ|Δαρδανεύς|dardanio, de Dárdano
157|Δαφναγόραν|Δαφναγόρας|Dafnágoras
158|διακαθάρασαν|διακαθαίρω|limpiar por completo, purificar
159|διηγκυλωμένους|διαγκυλόω|disponer la correa de la jabalina para lanzarla
160|Διοπίθης|Διοπίθης|Diopites
161|Δρίλαις Δρίλας|Δρῖλαι|drilas, pueblo del Ponto
162|εἰσκρυβῆναι|εἰσκρύπτω|esconder dentro, ocultarse
163|εἴτουν|εἴτουν|o bien, es decir
164|Εὐοδέα|Εὐοδεύς|Evodeo, capitán griego
165|Εὐρονόμη|Εὐρονόμη|Eurónome
166|Ζήλαρχον Ζήλαρχος|Ζήλαρχος|Zelarco
167|Ζαπάταν|Ζαπάτας|Zapatas, río de Asiria
168|Θήχης|Θήχης|Teques, monte desde el que se divisa el mar
169|Θαδύτιος|Θαδύτιος|Taditio
170|Θαψακηνοί|Θαψακηνός|habitante de Tápsaco
171|Θρίασος|Θρίασος|Tríaso
172|Θύμβριον|Θύμβριον|Timbrio, ciudad de Frigia
173|Κάρκασον|Κάρκασος|Cárcaso, río
174|Κάρσος|Κάρσος|Carso, río
175|Καΐκου|Κάϊκος|Caico, río de Misia
176|Καΰστρου|Κάϋστρος|Caístro, río de Asia Menor
177|καθεζόμενος|καθέζομαι|sentarse, estar sentado
178|Καλαμήτιδος|Καλάμητις|Calamétide
179|Καλλιλέοντα|Καλλιλέων|Calileón
180|Καλυδωνεύς|Καλυδωνεύς|calidonio, de Calidón
181|Καλχηδόνα Καλχηδόνι Καλχηδόνος|Καλχηδών|Calcedonia, ciudad del Bósforo
182|Καρδούχεια|Καρδούχειος|de los carducos
183|Καρδούχους Καρδούχων Καρδοῦχοι|Καρδοῦχος|carduco, habitante de las montañas al norte de Asiria
184|Καστωλοῦ|Καστωλός|Castolo, localidad de Lidia
185|κατέκαινον κατέκανε κατακάνοιεν κατακαίνειν κατακαίνοι κατακαίνοντες κατακαίνωμεν κατακανεῖν κατακανόντες κατακανών κατακεκονότες|κατακαίνω|matar, dar muerte
186|κατασκεψάμενος|κατασκέπτομαι|examinar, reconocer el terreno
187|κατοδυράμενος κατοδυραμένη|κατοδύρομαι|lamentarse, llorar por
188|κατωρύοντο|κατωρύομαι|aullar, gritar con fuerza
189|Κερασουντίοις Κερασουντίους Κερασουντίων Κερασούντιοι|Κερασούντιος|de Cerasunte
190|Κερτωνοῦ|Κερτωνός|Certono, ciudad de Misia
191|Κλεαγόρου|Κλεαγόρας|Cleágoras
192|Κολοσσάς|Κολοσσαί|Colosas, ciudad de Frigia
193|Κομανίας|Κομανία|Comania
194|Κορύλα Κορύλαν Κορύλας|Κορύλας|Córilas, gobernante de Paflagonia
195|Κοτυωρίτας Κοτυωριτῶν Κοτυωρῖται|Κοτυωρίτης|habitante de Cotiora
196|Λεστορίδης|Λεστορίδης|Lestórides
197|Λουσιάτης|Λουσιάτης|de Lusos, en Arcadia
198|Λουσιέα Λουσιεύς|Λουσιεύς|de Lusos, en Arcadia
199|Λύαμμος|Λύαμμος|Líamo
200|Μάρδοι|Μάρδος|mardo, miembro de un pueblo persa
201|Μάρψιος|Μάρψιος|Marpsio
202|Μάσκα Μάσκαν|Μάσκας|Mascas, río de Mesopotamia
203|Μαισάδης Μαισάδου|Μαισάδης|Mesades, padre de Seutes
204|Μαρωνείτης|Μαρωνείτης|habitante de Maronea
205|μαχεσθῆναι|μάχομαι|luchar, combatir
206|Μεγαφέρνην|Μεγαφέρνης|Megafernes
207|Μεθυδριεύς|Μεθυδριεύς|de Metidrio, en Arcadia
208|Μελανδῖται|Μελανδίτης|melandita, miembro de un pueblo tracio
209|Μηδόσαδες|Μηδοσάδης|Medósades, enviado de Seutes
210|Μιλτοκύθης|Μιλτοκύθης|Miltócites, jefe tracio
211|Μυρίανδον|Μυρίανδος|Miriando, ciudad costera de Siria
212|Μόλεβος|Μόλεβος|Mólebo
213|Ναυσικλείδης|Ναυσικλείδης|Nausiclides
214|Οἰνότροφοι|Οἰνότροφοι|Enótrofas, hijas de Anio
215|παραβάτης|παραβάτης|guerrero que va en el carro junto al auriga
216|παρεσπειραμένον|παρασπειράομαι|estar enroscado al lado de
217|Παριανούς|Παριανός|habitante de Pario
218|Πασίωνος|Πασίων|Pasión, general griego
219|Πατηγύας|Πατηγύας|Pategias, persa del séquito de Ciro
220|Παφλαγονίαν Παφλαγονίας|Παφλαγονία|Paflagonia, región de Asia Menor
221|περιέρραψε|περιρράπτω|coser alrededor, envolver cosiendo
222|περιίασι|περίειμι|ir alrededor, recorrer
223|περιαναστάς|περιανίστημι|levantarse alrededor, ponerse en pie
224|περικαταλαμβανομένη|περικαταλαμβάνω|rodear por completo, cercar
225|περιχαρέντες|περιχαίρω|alegrarse mucho
226|Πολυνίκῳ Πολύνικον Πολύνικος|Πολύνικος|Polinico
227|Σελινοῦς|Σελινοῦς|Selinunte, nombre de río y de ciudad
228|Σιττάκη|Σιττάκη|Sítace, ciudad de Babilonia
229|Σκιλλοῦντι|Σκιλλοῦς|Escilunte, población de Élide
230|Σκυθηνῶν|Σκυθηνοί|escitenos, pueblo del Ponto
231|Σμίκρητα Σμίκρητος|Σμίκρης|Esmicres, general arcadio
232|συγκαταλέγεται συγκαταλέγουσι|συγκαταλέγω|incluir en una lista, contar entre
233|συγκαταστρέψαιντο|συγκαταστρέφω|ayudar a someter, conquistar junto con
234|Συμαίων|Σύμαιος|de Sime
235|συναπιέναι|συνάπειμι|irse juntos, acompañar
236|Τάοχοι Ταόχους Ταόχων|Τάοχοι|taocos, pueblo de las montañas de Armenia
237|Τέλμιος|Τέλμιος|Telmio
238|Τήρους|Τήρης|Teres, rey tracio
239|Ταμώ|Ταμώς|Tamos, almirante de Ciro
240|Τημνίτην|Τημνίτης|de Temno
241|Τιβαρηνούς Τιβαρηνοί|Τιβαρηνός|tibareno, habitante del Ponto
242|Τρανίψαι|Τρανίψαι|tranipsas, pueblo tracio
243|Τριήνου|Τρίηνος|Trieno, posible padre de Escila
244|Τρικκαίων|Τρικκαῖος|de Trica, ciudad de Tesalia
245|Τυριάειον|Τυριάειον|Tirieo, ciudad de Frigia
246|Φρένιος|Φρένιος|Frenio
247|Φρασίας|Φρασίας|Frasias
248|Φρυνίσκος|Φρυνίσκος|Frinisco, general aqueo
249|Χάλον|Χάλος|Calo, río de Siria
250|Χαρμάνδη|Χαρμάνδη|Carmande, ciudad junto al Éufrates
251|Ἀβροζέλμην|Ἀβροζέλμης|Abrozelmes
252|Ἀλαίου|Ἀλαῖος|Aleo, epíteto de Apolo
253|Ἀλκάροψ|Ἀλκάροψ|Alcárope
254|Ἀμφιδήμου|Ἀμφίδημος|Anfidemo
255|ἀμφιτροχάσας|ἀμφιτροχάζω|correr alrededor
256|ἀνέθορεν|ἀναθρῴσκω|levantarse de un salto
257|ἀνίσχει|ἀνίσχω|levantar, surgir, salir el sol
258|ἀναφυομένους ἀναφυομένων ἀνεφύοντο|ἀναφύω|hacer brotar, nacer, volver a crecer
259|ἀνεθάλπετο|ἀναθάλπω|reanimar, recobrar fuerzas
260|ἀπέπριζε|ἀποπρίζω|cortar con una sierra
261|ἀπήχθημαί ἀπηχθημένος|ἀπεχθάνομαι|hacerse odioso, granjearse el odio
262|ἀπεκύλισε ἀποκυλίσας|ἀποκυλίω|apartar haciendo rodar
263|ἀπεσπέρμηνεν|ἀποσπερμαίνω|eyacular
264|ἀποδόξῃ|ἀποδοκέω|parecer desaconsejable, decidir en contra
265|ἀποθανατισθείς|ἀποθανατίζω|hacer inmortal
266|ἀποτεκεῖν|ἀποτίκτω|dar a luz
267|Ἀρτάοζος|Ἀρτάοζος|Artaozo
268|Ἀρτίμας|Ἀρτίμας|Artimas, sátrapa de Lidia
269|Ἀρταγέρσην Ἀρταγέρσης|Ἀρταγέρσης|Artagerses, jefe persa
270|Ἀρτακάμας|Ἀρτακάμας|Artacamas
271|Ἀρταπάτης Ἀρταπάτου|Ἀρταπάτης|Artapates, cortesano de Ciro
272|Ἀρτούχα|Ἀρτούχας|Artucas
273|Ἀρχέμολος|Ἀρχέμολος|Arquémolo
274|Ἀρχαγόραν Ἀρχαγόρας|Ἀρχαγόρας|Arcágoras
275|Ἀρύστας|Ἀρύστας|Aristas, soldado arcadio
276|Ἀσιδάτην Ἀσιδάτης|Ἀσιδάτης|Asidates, noble persa
277|Ἀστύλοχος|Ἀστύλοχος|Astíloco
278|ἀφαλλόμενος|ἀφάλλομαι|saltar desde, apearse de un salto
279|Ἁλισάρνης|Ἁλισάρνα|Halisarna, ciudad de Misia
280|Ἁρμήνην Ἁρμήνῃ|Ἁρμήνη|Harmene, puerto del Ponto
281|ἐγγεγυημένος|ἐγγυάω|dar en garantía, prometer en matrimonio
282|ἐμφάγοιεν ἐμφαγόντας|ἐνεσθίω|comer algo, tomar alimento
283|ἐνθορών|ἐνθρῴσκω|saltar dentro, lanzarse sobre
284|ἐξέθορε|ἐκθρῴσκω|saltar fuera, salir de un salto
285|ἐξιφούλκει|ξιφουλκέω|desenvainar la espada
286|Ἐπύαξα|Ἐπύαξα|Epíaxa, reina de Cilicia
287|Ἑκατωνύμῳ Ἑκατώνυμος|Ἑκατώνυμος|Hecatónimo, embajador de Sinope
288|Ἡρακλεώτιδος|Ἡρακλεῶτις|territorio de Heraclea
289|Ἰασονίαν|Ἰασόνιος|de Jasón
290|Ἰκόνιον|Ἰκόνιον|Iconio, ciudad de Frigia
291|Ἰταμένης|Ἰταμένης|Itamenes
292|Ἱππόδοχος|Ἱππόδοχος|Hipódoco
293|Ὀφρύνιον|Ὀφρύνιον|Ofrinio, ciudad de la Tróade
294|ὑπέστρωσε|ὑποστορέννυμι|extender por debajo, poner como lecho
295|Ῥαδάμανθυν Ῥαδάμανθυς Ῥαδαμάνθυος|Ῥαδάμανθυς|Radamantis
296|Ῥαθίνης|Ῥαθίνης|Ratines, militar persa
297|Ῥηγίου|Ῥήγιον|Regio, ciudad del sur de Italia
298|Ῥοιτείῳ|Ῥοίτειον|Reteo, localidad de la Tróade
299|Ῥωπάρας|Ῥωπάρας|Roparas
300|Ῥόδην|Ῥόδη|Rode
301|Ῥῆσον Ῥῆσος|Ῥῆσος|Reso, rey tracio
`;
const latinReadings=`
302|Ararim|Arar|Árar, río Saona
303|Baculo Baculus|Baculus|Báculo, centurión romano
304|Durus|Durus|Duro, sobrenombre romano
305|Citam|Cita|Cita, sobrenombre de Gayo Fufio
306|Correo Correum Correus|Correus|Correo, jefe de los belóvacos
307|Durati|Duratius|Duracio, jefe de los pictones
308|Caninus|Caninus|Canino, sobrenombre romano
309|Acutius|Acutius|Acucio
310|Iocis Ioco Iocus|locus|lugar, posición (lectura con l inicial)
311|Iocari|loco|colocar, situar (lectura locari)
312|Ibitis|infero|causar, infligir (lectura illatis en De bello civili II, 2)
313|phalanga|phalanx|falange, formación cerrada de infantería
314|Caesaremque Caesarisque|Caesar|César (con -que, y)
315|Germanosque Germanisque Germanorumque|Germanus|germano (con -que, y)
316|Gallosque Gallique|Gallus|galo (con -que, y)
317|Gallicisque|Gallicus|galo, de la Galia (con -que, y)
318|Cantabrisque|Cantabri|cántabros (con -que, y)
319|Bruttiisque|Bruttii|brucios (con -que, y)
320|Cycladibusque|Cyclades|islas Cícladas (con -que, y)
321|Scipionemque|Scipio|Escipión (con -que, y)
322|Spintherque|Spinther|Espínter (con -que, y)
323|dic|dies|día (variante dic por die en De bello civili)
324|mi|IIII|cuatro (grafía mi en la transcripción de De bello civili)
325|ii|II|dos, en numeración romana
326|i|I|uno, en numeración romana
327|v|V|cinco, en numeración romana
328|mentisque|tormentum|máquinas de guerra (en tor-mentisque, De bello civili)
`;
const greekReadings=`
367|Ἱππό|Ἱππόμαχος|Hipómaco (nombre truncado al omitir una supresión editorial)
368|ι|ἰῶτα|iota, décima letra griega, diez en numeración alfabética (en la Biblioteca también queda aislada al final de λέγει, «dice»)
329|Βριάρεων|Βριάρεως|Briareo, uno de los Hecatónquiros
330|Ῥέα|Ῥέα|Rea, madre de Zeus
331|Ἰφιανάσσης Ἰφιάνασσα|Ἰφιάνασσα|Ifianasa
332|Ῥόδῳ Ῥόδον|Ῥόδος|Rodas, isla del Egeo
333|Ἀρείας|Ἀρεία|Area, hija de Cleoco
334|Φαέθων|Φαέθων|Faetón
335|Ῥηξήνορος|Ῥηξήνωρ|Rexénor
336|Σόλοις|Σόλοι|Solos, ciudad de Cilicia
337|Κορσωτή|Κορσωτή|Corsote, ciudad junto al río Mascas
338|Καιναί|Καιναί|Cenas, ciudad a orillas del Tigris
339|Μέσπιλα|Μέσπιλα|Méspila, ciudad de Asiria
340|Κεντρίτην|Κεντρίτης|Centrites, río fronterizo de Armenia
341|Ἅρπασον|Ἅρπασος|Hárpaso, río
342|Δρακόντιον Δρακοντίῳ|Δρακόντιος|Draconcio, espartano
343|Κερασοῦντα Κερασοῦντος Κερασοῦντι|Κερασοῦς|Cerasunte, ciudad del Ponto
344|Ἴριος|Ἶρις|Iris, río del Ponto
345|Κάλπης|Κάλπη|Calpe, puerto de Bitinia
346|Χρυσόπολιν Χρυσοπόλει|Χρυσόπολις|Crisópolis, ciudad del Bósforo
347|Ἀρηξίων|Ἀρηξίων|Arexión, adivino arcadio
348|Θυνῶν Θυνοί|Θυνός|tino, miembro de un pueblo tracio
349|Πολυνίκου|Πολύνικος|Polinico
350|Κοῖτοι|Κοῖτοι|coitos, pueblo del Ponto
351|Δαΐφρων|Δαΐφρων|Daifrón
352|Κάλαϊν Κάλαϊς|Κάλαϊς|Calais, hijo de Bóreas
353|Κῷ|Κῶς|Cos, isla del Egeo
354|Λαΐου Λαΐῳ|Λάϊος|Layo, padre de Edipo
355|Φρασίος|Φράσιος|Frasio, adivino chipriota
356|Ἀγλαΐας Ἀγλαΐην Ἀγλαΐης|Ἀγλαΐα|Aglaya
357|Ἀλωάδας|Ἀλωάδης|Alóada, hijo de Aloeo
358|Ἀχαΐας|Ἀχαΐα|Acaya, región del Peloponeso
359|Ἴσχυϊ|Ἴσχυς|Isquis, hermano de Ceneo
360|Ῥοῖκός|Ῥοῖκος|Reco, centauro
361|Ῥόδη|Ῥόδη|Rode
362|Βασίας|Βασίας|Basias
363|Πισιδῶν|Πισίδης|pisidio, habitante de Pisidia
364|Ταμώς|Ταμώς|Tamos, almirante de Ciro
365|Ψάρον|Ψάρος|Psaro, río de Cilicia
366|Εὐρυ|Εὐρυ…|Euri…, comienzo de un nombre propio perdido
`;
const numbers={γ:3,δ:4,ζ:7,θ:9,ια:11,ιβ:12,κβ:22,κγ:23,λ:30,μ:40,μγ:43,μδ:44,ν:50,νζ:57,ξ:60,π:80,ρ:100,αιγ:1013};
const normalize=word=>word.normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC').toLowerCase().replaceAll('ϐ','β');
const byForm={la:new Map(),grc:new Map()},byLemma={la:new Map(),grc:new Map()};
function register(language,lines,source='Léxico de los textos',alternative=false){
  for(const line of lines.trim().split('\n')){
    const [schoolId,forms,lemma,meaning]=line.split('|');
    const entry={lemma,meaning,source,schoolId,alternative};
    for(const word of forms.split(' '))byForm[language].set(alternative?word.normalize('NFC'):normalize(word),entry);
    if(source==='Léxico de los textos'&&!lemma.includes('+'))byLemma[language].set(normalize(lemma),entry);
  }
}
register('la',latin);
register('la',variants,'Variante textual · lectura propuesta');
register('grc',greek);
register('la',latinReadings,'Lectura documentada · César',true);
register('grc',greekReadings,'Lectura documentada · Pseudo-Apolodoro y Jenofonte',true);
// Only relax an unaccented query where all documented spellings agree.
const relaxed=new Map();
for(const table of [byForm.grc,byLemma.grc]){
  for(const [form,entry] of table){
    const key=foldGreekSearch(form);
    if(key.length<4||entry.alternative||entry.lemma.includes('…'))continue;
    if(!relaxed.has(key))relaxed.set(key,entry);
    else if(relaxed.get(key)?.lemma!==entry.lemma)relaxed.set(key,null);
  }
}
export function corpusEntry(language,word){
  if(language==='grc'&&Object.hasOwn(numbers,word)){
    return {schoolId:String(2000+numbers[word]),lemma:word==='αιγ'?'͵αιγʹ':word+'ʹ',meaning:'Numeral griego · '+numbers[word],source:'Numeración griega'};
  }
  if(language==='la'&&/^[hH]$/u.test(word)&&word!=='H')return;
  const k=normalize(word);
  const exact=byForm[language].get(word.normalize('NFC'))??byForm[language].get(k)??byLemma[language].get(k);
  if(exact)return exact;
  if(language==='grc'&&!/\p{M}/u.test(word.normalize('NFD'))){
    const entry=relaxed.get(foldGreekSearch(word));
    if(entry)return {...entry,source:'Léxico de los textos · consulta sin acentos'};
  }
}

// Some readers omit TEI milestones, comments and deleted text without
// inserting a separator. Keep the two lemmas distinct and retain the span.
const boundaries=new Map(`
συγκαταλέγεται|συγκαταλέγω|incluir entre|ὡς|ὡς|como, según
ἥρπασεν|ἁρπάζω|raptar|Ἀντιόπην|Ἀντιόπη|Antíope
ἦρχεν|ἄρχω|mandar, dirigir|ὁ|ὁ|el
Εὐρύπυλος|Εὐρύπυλος|Eurípilo|ναῦς|ναῦς|nave
Τενθρήδονος|Τενθρηδών|Tentredón|μ|μʹ|cuarenta
Ἕλλησι|Ἕλλην|griego|Κάλχας|Κάλχας|Calcante
ἔχωσι|ἔχω|tener|τόξα|τόξον|arco, armas de arquero
παῖδες|παῖς|hijo, niño|Δημοφῶν|Δημοφῶν|Demofonte
ἀπέθανε|ἀποθνῄσκω|morir|καὶ|καί|y
καὶ|καί|y|ἀποθανατισθεὶς|ἀποθανατίζω|hacer inmortal
ἐκπεφεύγοι|ἐκφεύγω|escapar|τὰς|ὁ|las
παρέπλει|παραπλέω|navegar a lo largo de|τῶν|ὁ|de los, de las
τούτων|οὗτος|este, esta, esto|δὲ|δέ|y, pero
γεγεννῆσθαι|γεννάω|engendrar|ἔνιοι|ἔνιοι|algunos
κατεζευγμένων|καταζεύγνυμι|uncir|τῶν|ὁ|de los, de las
Ἀσωπίδος|Ἀσωπίς|Asópide|Μέντωρ|Μέντωρ|Méntor
κἂν|κἄν|incluso si, aunque|αὐτὸς|αὐτός|él mismo
αὐτῆς|αὐτός|ella misma, de ella|πρὸς|πρός|hacia, junto a
Ἀθηνᾶ|Ἀθηνᾶ|Atenea|γυμνὴν|γυμνός|desnudo
ὑπερέβαλλον|ὑπερβάλλω|superar, exceder|ὑπερηφανίᾳ|ὑπερηφανία|soberbia, arrogancia
Πελίᾳ|Πελίας|Pelias|ἀγῶνα|ἀγών|certamen
Ἄκαστος|Ἄκαστος|Acasto|δὲ|δέ|y, pero
Πυθίαν|Πυθία|Pitia|ἦλθε|ἔρχομαι|ir, venir
Θήβας|Θῆβαι|Tebas|ἐπὶ|ἐπί|sobre, hacia
`.trim().split('\n').map(line=>{
  const [a,lemma,meaning,b,second,translation]=line.split('|');
  return [a+b,[{lemma,meaning,source:'Separación editorial · '+a},
    {lemma:second,meaning:translation,source:'Separación editorial · '+b}]];
}));
export const splitEditorial=word=>boundaries.get(word.normalize('NFC'));
