import {signatures} from './person-index.mjs';
const records=`
lab|GC|Labienus|Titus Labienus, –i|Tito Labieno|lugarteniente de César en la Galia y después partidario de Pompeyo
cae|GC|Caesar/is|Iulius, –i Cæsar, –aris|Julio César|general romano que dirigió la conquista de la Galia
pom|GC|Pompeius|Gnaeus Pompeius Magnus, –i|Gneo Pompeyo Magno|general romano enfrentado a César en la guerra civil
ver|G|Vercingetorix/Vercingetorig|Vercingetorix, –igis|Vercingétorix|jefe arverno que dirigió la rebelión gala del 52 a. C.
ari|G|Ariovistus|Ariovistus, –i|Ariovisto|rey de los suevos derrotado por César
amb|G|Ambiorix/Ambiorig|Ambiorix, –igis|Ambiórix|caudillo de los eburones que atacó a Sabino y Cota
dum|G|Dumnorix/Dumnorig|Dumnorix, –igis|Dúmnorix|noble heduo y hermano de Diviciaco
div|G|Diviciacus Divitiacus|Diviciacus, –i|Diviciaco|heduo aliado de César y hermano de Dúmnorix
org|G|Orgetorix/Orgetorig|Orgetorix, –igis|Orgetórix|noble helvecio que promovió la emigración de su pueblo
ind|G|Indutiomarus|Indutiomarus, –i|Induciomaro|caudillo trévero rival de Cingétorix
com|G|Commius|Commius, –i|Comio|rey de los atrébates
cas|G|Cassivellaunus|Cassivellaunus, –i|Casivelauno|jefe britano que combatió a César
tas|G|Tasgetius|Tasgetius, –i|Tasgecio|rey de los carnutes
cat|G|Catuvolcus Catuuolcus|Catuvolcus, –i|Catuvolco|rey de una parte de los eburones
con|G|Convictolitavis/Convictolitav|Convictolitavis, –is|Convictolitavis|magistrado de los heduos
cri|G|Critognatus|Critognatus, –i|Critognato|noble arverno que intervino en el consejo de Alesia
lit|G|Litaviccus Litavicus|Litaviccus, –i|Litavico|heduo que promovió la ruptura con César
luc|G|Lucterius|Lucterius, –i|Lucterio|jefe cadurco que defendió Uxeloduno
drap|G|Drappes/Drappet|Drappes, –etis|Drapes|jefe senón aliado de Lucterio
cam|G|Camulogenus|Camulogenus, –i|Camulógeno|jefe de los aulercos que se enfrentó a Labieno
vcs|G|Vercassivellaunus|Vercassivellaunus, –i|Vercasivelauno|arverno emparentado con Vercingétorix
sabi|G|Titurius Sabinus|Quintus Titurius Sabinus, –i|Quinto Titurio Sabino|legado de César muerto en la emboscada de los eburones
cot|G|Aurunculeius Cotta|Lucius Aurunculeius, –i Cotta, –ae|Lucio Aurunculeyo Cota|legado de César muerto junto a Sabino
qui|G|Cicero/Ciceron|Quintus Tullius, –i Cicero, –onis|Quinto Tulio Cicerón|legado de César y hermano del orador
mar|-|Cicero/Ciceron|Marcus Tullius, –i Cicero, –onis|Marco Tulio Cicerón|orador romano y cónsul en el 63 a. C.
tre|GC|Trebonius|Gaius Trebonius, –i|Gayo Trebonio|legado de César en la Galia y en el asedio de Marsella
vol|GC|Volusenus|Gaius Volusenus Quadratus, –i|Gayo Voluseno Cuadrato|oficial de César que exploró la costa de Britania
can|GC|Caninius|Gaius Caninius Rebilus, –i|Gayo Caninio Rébilo|legado de César en la Galia y durante la guerra civil
bac|G|Baculus|Publius Sextius Baculus, –i|Publio Sextio Báculo|centurión de la duodécima legión
pul|G|Pullo/Pullon|Titus, –i Pullo, –onis|Tito Pulón|centurión rival de Voreno
vor|G|Vorenus|Lucius Vorenus, –i|Lucio Voreno|centurión rival de Pulón
cur|C|Curio/Curion|Gaius Scribonius, –i Curio, –onis|Gayo Escribonio Curión|tribuno de la plebe y general de César en África
afr|C|Afranius|Lucius Afranius, –i|Lucio Afranio|general pompeyano vencido en la campaña de Ilerda
pet|C|Petreius|Marcus Petreius, –i|Marco Petreyo|general pompeyano en Hispania
juba|C|Iuba Juba|Iuba, –ae|Juba I|rey de Numidia aliado de los pompeyanos
sci|C|Scipio/Scipion|Quintus Caecilius Metellus, –i Scipio, –onis|Quinto Cecilio Metelo Escipión|suegro de Pompeyo y jefe de las fuerzas de Siria
bib|C|Bibulus|Marcus Calpurnius Bibulus, –i|Marco Calpurnio Bíbulo|almirante de la flota de Pompeyo
lib|C|Libo/Libon|Lucius Scribonius, –i Libo, –onis|Lucio Escribonio Libón|comandante naval pompeyano
vat|C|Vatinius|Publius Vatinius, –i|Publio Vatinio|oficial de César que intentó negociar con los pompeyanos
cal|C|Calenus|Quintus Fufius Calenus, –i|Quinto Fufio Caleno|legado de César en la guerra civil
cra|C|Crastinus|Gaius Crastinus, –i|Gayo Crastino|veterano de César muerto en Farsalia
ach|C|Achillas|Achillas, –ae|Aquilas|comandante egipcio implicado en la muerte de Pompeyo
cle|C|Cleopatra|Cleopatra, –ae|Cleopatra VII|reina de Egipto y hermana de Ptolomeo XIII
pot|C|Pothinus|Pothinus, –i|Potino|ministro de Ptolomeo XIII
vib|C|Vibullius|Lucius Vibullius Rufus, –i|Lucio Vibulio Rufo|oficial pompeyano enviado por César como intermediario
acu|C|Acilius|Marcus Acilius, –i|Marco Acilio|oficial cesariano destinado a Sicilia
var|C|Varro/Varron|Marcus Terentius, –i Varro, –onis|Marco Terencio Varrón|legado de Pompeyo en la Hispania Ulterior
ant|GC|Antonius|Marcus Antonius, –i|Marco Antonio|tribuno de la plebe y colaborador de César
bru|GC|Brutus|Decimus Iunius Brutus, –i|Décimo Junio Bruto|comandante de la flota de César contra los vénetos y en Marsella
por|C|Cato/Caton|Marcus Porcius, –i Cato, –onis|Marco Porcio Catón|Catón el Joven, adversario de César
div2|-|Diviciacus|Diviciacus, –i|Diviciaco|antiguo rey de los suesiones con dominio en Britania
lca|-|Caesar/is|Lucius, –i Cæsar, –aris|Lucio César|legado de César en la Galia
lcs|-|Caesar/is|Lucius, –i Cæsar, –aris|Lucio César|hijo del legado de César y mensajero de Pompeyo
sca|-|Caesar/is|Sextus, –i Cæsar, –aris|Sexto César|pariente de Julio César enviado a recibir la legión de Varrón en Hispania
pms|-|Pompeius|Gnaeus Pompeius, –i|Gneo Pompeyo el Joven|hijo de Pompeyo Magno al mando de naves egipcias
aes|E|Aeneas|Aeneas, –ae|Eneas|héroe troyano, hijo de Venus y Anquises
did|E|Dido/Didon|Dido, –onis|Dido|reina y fundadora de Cartago
tur|E|Turnus|Turnus, –i|Turno|jefe de los rútulos y rival de Eneas
asc|E|Ascanius Iulus|Ascanius, –i|Ascanio|hijo de Eneas, llamado también Julo
anc|E|Anchises|Anchises, –ae|Anquises|padre de Eneas
lav|E|Lavinia|Lavinia, –ae|Lavinia|hija del rey Latino
evn|E|Evander/Evandr Evandrus|Evander, –dri|Evandro|rey arcadio y padre de Palante
han|NR|Hannibal/Hannibal|Hannibal, –alis|Aníbal|general cartaginés que cruzó los Alpes
ham|N|Hamilcar/Hamilcar|Hamilcar, –aris|Amílcar Barca|general cartaginés y padre de Aníbal
mil|N|Miltiades|Miltiades, –is|Milcíades|general ateniense vencedor en Maratón
the|N|Themistocles|Themistocles, –is|Temístocles|estratego ateniense en la batalla de Salamina
ari3|N|Aristides|Aristides, –is|Arístides|político ateniense llamado el Justo
cim|N|Cimon/Cimon|Cimon, –onis|Cimón|general ateniense e hijo de Milcíades
lys|N|Lysander/Lysandr|Lysander, –dri|Lisandro|general espartano vencedor en Egospótamos
alc|N|Alcibiades|Alcibiades, –is|Alcibíades|político y general ateniense
thr|N|Thrasybulus|Thrasybulus, –i|Trasíbulo|ateniense que contribuyó a restaurar la democracia
con2|N|Conon/Conon|Conon, –onis|Conón|almirante ateniense vencedor en Cnido
iph|N|Iphicrates|Iphicrates, –is|Ifícrates|general ateniense conocido por sus reformas militares
chb|N|Chabrias|Chabrias, –ae|Cabrias|general ateniense del siglo IV a. C.
dat|N|Datames|Datames, –is|Datames|sátrapa persa de Capadocia
epa|N|Epaminondas|Epaminondas, –ae|Epaminondas|general tebano vencedor en Leuctra
pel|N|Pelopidas|Pelopidas, –ae|Pelópidas|general tebano y compañero de Epaminondas
age|N|Agesilaus|Agesilaus, –i|Agesilao II|rey de Esparta
pho|N|Phocion/Phocion|Phocion, –onis|Foción|político y general ateniense
tim|N|Timoleon/Timoleont|Timoleon, –ontis|Timoleón|general corintio que intervino en Sicilia
att|N|Atticus|Titus Pomponius Atticus, –i|Tito Pomponio Ático|amigo y corresponsal de Cicerón
rom|R|Romulus|Romulus, –i|Rómulo|fundador legendario de Roma
aug|R|Octavianus|Octavianus, –i|Octaviano|heredero de César, futuro Augusto
tra|R|Traianus|Traianus, –i|Trajano|emperador romano conquistador de Dacia
pyr|R|Pyrrhus|Pyrrhus, –i|Pirro|rey del Epiro que combatió contra Roma
odo|O|Ulixes/Ulix|Ulixes, –is|Ulises|rey de Ítaca y esposo de Penélope
med|O|Medea|Medea, –ae|Medea|hija de Eetes y esposa de Jasón
pia|P|Pyrgopolynices|Pyrgopolynices, –is|Pirgopolinices|soldado fanfarrón de la comedia de Plauto
pla|P|Palaestrio/Palaestrion|Palaestrio, –onis|Palestrión|esclavo que organiza el engaño del soldado
xen|X|Ξενοφῶν/Ξενοφῶντος|Ξενοφῶν, –ῶντος|Jenofonte|ateniense que dirigió la retirada de los Diez Mil junto a otros estrategos
cyr|X|Κῦρος|Κῦρος, –ου|Ciro el Joven|príncipe persa que se rebeló contra Artajerjes II
art|X|Ἀρταξέρξης|Ἀρταξέρξης, –ου|Artajerjes II|rey persa y hermano de Ciro el Joven
clr|X|Κλέαρχος|Κλέαρχος, –ου|Clearco|general espartano al servicio de Ciro el Joven
tis|X|Τισσαφέρνης|Τισσαφέρνης, –ους|Tisafernes|sátrapa persa que combatió a Ciro el Joven
chi|X|Χειρίσοφος|Χειρίσοφος, –ου|Quirísofo|general espartano de los Diez Mil
pro|X|Πρόξενος|Πρόξενος, –ου|Próxeno|estratego beocio que invitó a Jenofonte a la expedición
men|X|Μένων/Μένωνος|Μένων, –ωνος|Menón|estratego tesalio del ejército de Ciro
ari4|X|Ἀριαῖος|Ἀριαῖος, –ου|Arieo|comandante persa del ejército de Ciro
seu|X|Σεύθης|Σεύθης, –ου|Seutes|príncipe tracio que contrató a los mercenarios griegos
par|X|Παρύσατις/Παρυσατιδος|Παρύσατις, –ιδος|Parisátide|madre de Ciro y Artajerjes
soc|KT|Σωκράτης Σωκράτη|Σωκράτης, –ους|Sócrates|filósofo ateniense y protagonista del diálogo de Platón
kri|K|Κρίτων/Κρίτωνος|Κρίτων, –ωνος|Critón|amigo de Sócrates que lo visita en prisión
prt|T|Πρωταγόρας|Πρωταγόρας, –ου|Protágoras|sofista de Abdera
era|L|Ἐρατοσθένης|Ἐρατοσθένης, –ους|Eratóstenes|hombre a quien Eufileto reconoce haber dado muerte en el discurso de Lisias
her|AB|Ἡρακλῆς Ἡρακλέους Ἡρακλεῖ Ἡρακλέα Ἡράκλεις|Ἡρακλῆς, –έους|Heracles|héroe hijo de Zeus y Alcmena
the2|AB|Θησεύς Θησέως Θησέα Θησεῖ|Θησεύς, –έως|Teseo|héroe ateniense que mató al Minotauro
ody|AB|Ὀδυσσεύς Ὀδυσσέως Ὀδυσσέα Ὀδυσσεῖ|Ὀδυσσεύς, –έως|Odiseo|rey de Ítaca y esposo de Penélope
aga|AB|Ἀγαμέμνων/Ἀγαμέμνονος|Ἀγαμέμνων, –ονος|Agamenón|rey de Micenas y jefe de la expedición contra Troya
mel|AB|Μενέλαος|Μενέλαος, –ου|Menelao|rey de Esparta y esposo de Helena
ach2|AB|Ἀχιλλεύς Ἀχιλλέως Ἀχιλλέα Ἀχιλλεῖ|Ἀχιλλεύς, –έως|Aquiles|héroe hijo de Peleo y Tetis
jas|A|Ἰάσων/Ἰάσονος|Ἰάσων, –ονος|Jasón|jefe de los argonautas
per|A|Περσεύς Περσέως Περσέα Περσεῖ|Περσεύς, –έως|Perseo|héroe que decapitó a Medusa
cad|A|Κάδμος|Κάδμος, –ου|Cadmo|fundador mítico de Tebas
pcr|G|Crassus|Publius Licinius Crassus, –i|Publio Licinio Craso|oficial de César que dirigió la campaña de Aquitania
mcr|-|Crassus|Marcus Licinius Crassus, –i|Marco Licinio Craso|triunviro y colega de Pompeyo en el consulado
mcy|-|Crassus|Marcus Licinius Crassus, –i|Marco Licinio Craso el Joven|cuestor de César durante la campaña de la Galia
cin|G|Cingetorix/Cingetorig|Cingetorix, –igis|Cingétorix|jefe trévero rival de Induciomaro
dun|G|Dumnacus|Dumnacus, –i|Dumnaco|jefe de los andes que asedió Lémono
dom|C|Domitius|Lucius Domitius Ahenobarbus, –i|Lucio Domicio Enobarbo|partidario de Pompeyo que defendió Corfinio
oct|C|Octavius|Marcus Octavius, –i|Marco Octavio|comandante de la flota de Pompeyo
fab|GC|Fabius|Gaius Fabius, –i|Gayo Fabio|legado de César en la Galia y en Hispania
ep|G|Eporedorix/Eporedorig|Eporedorix, –igis|Eporedórix|noble heduo que avisó a César del plan de Litavico
vra|C|Varus|Publius Attius Varus, –i|Publio Atio Varo|comandante pompeyano en África
kat|N|Cato/Caton|Marcus Porcius, –i Cato, –onis|Marco Porcio Catón|Catón el Viejo, censor romano
dion|N|Dion/Dion|Dion, –onis|Dión|político siracusano discípulo de Platón
timo|N|Timotheus|Timotheus, –i|Timoteo|general ateniense e hijo de Conón
eum|N|Eumenes|Eumenes, –is|Éumenes de Cardia|secretario de Alejandro Magno
catil|I|Catilina|Lucius Sergius, –i Catilina, –ae|Lucio Sergio Catilina|senador acusado por Cicerón de conspirar contra la República
old|-|Κῦρος|Κῦρος, –ου|Ciro el Grande|fundador del Imperio aqueménida
dar|X|Δαρεῖος|Δαρεῖος, –ου|Darío II|rey persa y padre de Ciro el Joven y Artajerjes II
qva|-|Varus|Sextus Quintilius Varus, –i|Sexto Quintilio Varo|cuestor de Domicio en Corfinio
lsp|C|Lentulus|Publius Cornelius Lentulus, –i Spinther, –eris|Publio Cornelio Léntulo Espínter|partidario de Pompeyo que se refugió en Corfinio
lcr|-|Lentulus|Lucius Cornelius Lentulus, –i Crus, –uris|Lucio Cornelio Léntulo Crus|cónsul del 49 a. C. y adversario de César
ptx|C|Ptolomaeus|Ptolomaeus, –i|Ptolomeo XIII|rey de Egipto y hermano de Cleopatra VII
ptp|-|Ptolomaeus|Ptolomaeus, –i|Ptolomeo XII Auletes|padre de Cleopatra VII y Ptolomeo XIII
sx|G|Sextius|Titus Sextius, –i|Tito Sextio|legado de César en la Galia
prc|G|Procillus|Gaius Valerius Procillus, –i|Gayo Valerio Procilo|intérprete enviado por César ante Ariovisto
cab|G|Caburus|Gaius Valerius Caburus, –i|Gayo Valerio Caburo|padre de Procilo, recibió la ciudadanía romana
divc|G|Divico/Divicon|Divico, –onis|Divicón|jefe helvecio que encabezó la embajada ante César
cor|G|Correus|Correus, –i|Correo|jefe belóvaco que combatió a César
vrm|G|Viridomarus|Viridomarus, –i|Viridómaro|noble heduo que se unió a la rebelión gala
vix|G|Viridovix/Viridovig|Viridovix, –igis|Viridóvix|caudillo de los unelos enfrentado a Sabino
adt|G|Adiatunnus|Adiatunnus, –i|Adiatuano|jefe de los sociates
arp|G|Arpineius|Gaius Arpineius, –i|Gayo Arpineyo|caballero romano enviado a parlamentar con Ambiórix
teu|G|Teutomatus|Teutomatus, –i|Teutómato|rey de los nitióbroges
mand|G|Mandubracius|Mandubracius, –i|Mandubracio|joven trinovante que buscó la protección de César
bog|G|Boduognatus|Boduognatus, –i|Boduognato|caudillo de los nervios en la batalla del Sabis
gal|G|Galba|Servius Sulpicius, –i Galba, –ae|Servio Sulpicio Galba|legado de César que invernó en Octoduro
gb2|-|Galba|Galba, –ae|Galba|rey de los suesiones durante la campaña contra los belgas
pau|N|Pausanias|Pausanias, –ae|Pausanias|general espartano vencedor en Platea
smo|T|Σιμωνίδης Σιμωνίδην|Σιμωνίδης, –ου|Simónides de Ceos|poeta cuya composición se comenta en el diálogo
pro2|T|Πρόδικος|Πρόδικος, –ου|Pródico de Ceos|sofista interesado en las distinciones entre palabras
alc2|T|Ἀλκιβιάδης Ἀλκιβιάδην|Ἀλκιβιάδης, –ου|Alcibíades|ateniense que interviene en la conversación con Protágoras
cal2|T|Καλλίας|Καλλίας, –ου|Calias|ateniense que hospeda a Protágoras
hip|T|Ἱππίας|Ἱππίας, –ου|Hipias de Élide|sofista que participa en el diálogo
pit|T|Πιττακός|Πιττακός, –οῦ|Pítaco de Mitilene|sabio cuya máxima se discute en el diálogo
sim|K|Σιμμίας|Σιμμίας, –ου|Simias|tebano dispuesto a ayudar a Sócrates
ceb|K|Κέβης Κέβητα Κέβητος|Κέβης, –ητος|Cebes|tebano del círculo de Sócrates
zeu|AB|Ζεύς Διός Διί Δία Ζεῦ|Ζεύς, Διός|Zeus|soberano de los dioses olímpicos
pos|AB|Ποσειδῶν/Ποσειδῶνος|Ποσειδῶν, –ῶνος|Posidón|dios del mar y hermano de Zeus
apl|AB|Ἀπόλλων/Ἀπόλλωνος|Ἀπόλλων, –ωνος|Apolo|dios hijo de Zeus y Leto
hera|AB|Ἥρα Ἥραν Ἥρᾳ Ἥρας|Ἥρα, –ας|Hera|diosa hermana y esposa de Zeus
ath|AB|Ἀθηνᾶ Ἀθηνᾶν Ἀθηνᾷ|Ἀθηνᾶ, –ᾶς|Atenea|diosa hija de Zeus y protectora de Atenas
hel|B|Ἑλένη Ἑλένης Ἑλένην Ἑλένῃ|Ἑλένη, –ης|Helena|esposa de Menelao llevada a Troya
pen|B|Πηνελόπη Πηνελόπης Πηνελόπην Πηνελόπῃ|Πηνελόπη, –ης|Penélope|esposa de Odiseo y madre de Telémaco
tel|B|Τηλέμαχος|Τηλέμαχος, –ου|Telémaco|hijo de Odiseo y Penélope
pri|AB|Πρίαμος|Πρίαμος, –ου|Príamo|rey de Troya y padre de Héctor
hec|B|Ἕκτωρ/Ἕκτορος|Ἕκτωρ, –ορος|Héctor|hijo de Príamo y defensor de Troya
min|AB|Μίνως Μίνωα Μίνωος Μίνῳ|Μίνως, –ωος|Minos|rey mítico de Creta
ant2|A|Ἀμφιτρύων/Ἀμφιτρύωνος|Ἀμφιτρύων, –ωνος|Anfitrión|esposo de Alcmena
eur|A|Εὐρυσθεύς Εὐρυσθέως Εὐρυσθέα Εὐρυσθεῖ|Εὐρυσθεύς, –έως|Euristeo|rey que encargó a Heracles sus trabajos
alc3|A|Ἀλκμήνη Ἀλκμήνης Ἀλκμήνην Ἀλκμήνῃ|Ἀλκμήνη, –ης|Alcmena|madre de Heracles
fer|A|Φερεκύδης Φερεκύδην|Φερεκύδης, –ου|Ferécides|autor citado como fuente de tradiciones míticas
ky|X|Κλεάνωρ/Κλεάνορος|Κλεάνωρ, –ορος|Cleánor|estratego arcadio del ejército griego
mir|X|Μιθραδάτης Μιθραδάτην|Μιθραδάτης, –ου|Mitrídates|persa que había estado al servicio de Ciro
neo|X|Νέων/Νέωνος|Νέων, –ωνος|Neón de Ásine|oficial que sustituyó a Quirísofo
dex|X|Δέξιππος|Δέξιππος, –ου|Dexipo|espartano que abandonó el ejército con una nave
ana|X|Ἀναξίβιος|Ἀναξίβιος, –ου|Anaxibio|almirante espartano al que acudieron los Diez Mil
eus|X|Εὐκλείδης Εὐκλείδην|Εὐκλείδης, –ου|Euclides de Fliunte|adivino que se encontró con Jenofonte
ail|X|Ἀγησίλαος|Ἀγησίλαος, –ου|Agesilao II|rey de Esparta
rox|X|Ἀβροκόμας|Ἀβροκόμας, –ου|Abrócomas|comandante persa al servicio de Artajerjes
dcv|-|Domitius|Gnaeus Domitius Calvinus, –i|Gneo Domicio Calvino|general de César que mandó el centro en Farsalia
cqu|C|Cassius|Quintus Cassius Longinus, –i|Quinto Casio Longino|tribuno de la plebe al que César confió la Hispania Ulterior
clu|-|Cassius|Lucius Cassius Longinus, –i|Lucio Casio Longino|oficial de César enviado a Tesalia
cga|-|Cassius|Gaius Cassius Longinus, –i|Gayo Casio Longino|comandante de las naves sirias de Pompeyo
ccm|C|Marcellus|Gaius Claudius Marcellus, –i|Gayo Claudio Marcelo|cónsul del 49 a. C. junto con Léntulo Crus
mcm|-|Marcellus|Marcus Claudius Marcellus, –i|Marco Claudio Marcelo|antiguo cónsul que intervino en el debate del Senado
mbb|C|Marcellinus|Publius Cornelius Lentulus Marcellinus, –i|Publio Cornelio Léntulo Marcelino|oficial de César al mando de la novena legión
rog|GC|Roscius|Lucius Roscius Fabatus, –i|Lucio Roscio Fábato|legado en la Galia y mediador entre Pompeyo y César
sbl|C|Staberius|Lucius Staberius, –i|Lucio Estaberio|oficial pompeyano al mando de Apolonia
fav|C|Favonius|Marcus Favonius, –i|Marco Favonio|senador del bando de Pompeyo
cde|C|Caelius|Marcus Caelius Rufus, –i|Marco Celio Rufo|pretor que promovió la cancelación de deudas
mln|C|Milo/Milon|Titus Annius, –i Milo, –onis|Tito Anio Milón|exiliado romano aliado de Celio Rufo
`;

const people=new Map(records.trim().split('\n').map(line=>{
 const [id,,lemmas,head,name,description]=line.split('|');
 return [id,{id,lemmas:lemmas.split(' ').map(s=>s.split('/')[0]),head,name,description,meaning:'“'+name+'” ('+description+')'}];
}));
const titles={G:'César · De bello Gallico',C:'César · De bello civili',N:'Cornelio Nepote',R:'Eutropio',E:'Virgilio · Eneida',O:'Ovidio · Heroidas',P:'Plauto · Miles gloriosus',I:'Cicerón · In Catilinam',X:'Jenofonte · Anábasis',A:'Pseudo-Apolodoro · Biblioteca',B:'Pseudo-Apolodoro · Epítome',T:'Platón · Protágoras',K:'Platón · Critón',L:'Lisias · Discurso I'};
const anchors=new Map();
for(const line of signatures.trim().split('\n')){
 const [work,id,keys]=line.split(' ');
 if(!people.has(id)||!titles[work]||keys.length%17)throw Error('Índice de personas inválido');
 for(let i=0;i<keys.length;i+=17)anchors.set(keys.slice(i,i+17),{id,source:titles[work]});
}
const norm=s=>s.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replaceAll('æ','ae').replaceAll('j','i').replaceAll('ς','σ');
function signature(words,offset){
 let a=0,b=0;
 for(const c of offset+' '+words.join(' ')){
  a=(Math.imul(31,a)+c.codePointAt(0))>>>0;
  b=(Math.imul(131,b)+c.codePointAt(0))>>>0;
 }
 return offset+a.toString(16).padStart(8,'0')+b.toString(16).padStart(8,'0');
}
// A column is one compatible case. Never infer a person from a praenomen alone.
const names={
 Titus:'Titus Titi Tito Titum Tito Tite',
 Labienus:'Labienus Labieni Labieno Labienum Labieno Labiene',
 Gaius:'Gaius Gai Gaio Gaium Gaio Gai',
 Iulius:'Iulius Iulii Iulio Iulium Iulio Iuli',
 Caesar:'Caesar Caesaris Caesari Caesarem Caesare Caesar',
 Marcus:'Marcus Marci Marco Marcum Marco Marce',
 Quintus:'Quintus Quinti Quinto Quintum Quinto Quinte',
 Tullius:'Tullius Tullii Tullio Tullium Tullio Tulli',
 Cicero:'Cicero Ciceronis Ciceroni Ciceronem Cicerone Cicero',
 Gnaeus:'Gnaeus Gnaei Gnaeo Gnaeum Gnaeo Gnaee',
 Pompeius:'Pompeius Pompei Pompeio Pompeium Pompeio Pompei',
 Magnus:'Magnus Magni Magno Magnum Magno Magne'
};
const initials={Titus:'t',Gaius:'c',Marcus:'m',Quintus:'q',Gnaeus:'cn'};
const patterns=[
 ['cae','Gaius Iulius Caesar'],['mar','Marcus Tullius Cicero'],['qui','Quintus Tullius Cicero'],
 ['pom','Gnaeus Pompeius Magnus'],['lab','Titus Labienus'],['cae','Iulius Caesar']
].map(([id,s])=>[id,s.split(' ').map(key=>({key,forms:names[key].split(' ').map(norm)}))]);
function compound(text,parts,i,pattern){
 if(i+pattern.length>parts.length)return false;
 if(pattern[0].key==='Iulius'&&i){
  const before=parts[i-1];
  if(/^(?:l|lucius|lucii|lucio|lucium|sex|sextus|sexti|sexto|sextum|ti|tiberius|tiberio|tiberium|c|gaius|gaio|gaium|gai)$/u.test(before.key)&&/^\.?\s*$/u.test(text.slice(before.end,parts[i].start)))return false;
 }
 let cases=[0,1,2,3,4,5];
 for(let j=0;j<pattern.length;j++){
  const t=parts[i+j],{key,forms}=pattern[j];
  if(!t.upper)return false;
  const gap=j?text.slice(parts[i+j-1].end,t.start):'';
  if(j&&!/^\s+$/u.test(gap)&&!(j===1&&initials[pattern[0].key]===parts[i].key&&/^\.\s*$/u.test(gap)))return false;
  if(!j&&initials[key]===t.key&&text[t.end]==='.')continue;
  cases=cases.filter(n=>forms[n]===t.key);
  if(!cases.length)return false;
 }
 return true;
}
export function identifyPeople(text){
 if(typeof text!=='string')return [];
 const parts=Array.from(text.matchAll(/\p{L}[\p{L}\p{M}]*/gu),m=>({start:m.index,end:m.index+m[0].length,key:norm(m[0]),upper:/^\p{Lu}/u.test(m[0])}));
 const words=parts.map(t=>t.key),hits=[];
 for(let i=0;i<parts.length;i++){
  const t=parts[i];
  if(!t.upper)continue;
  const match=patterns.find(([,p])=>compound(text,parts,i,p));
  let id=match?.[0],source='Nombre compuesto',n=match?.[1].length??1;
  if(!match){
   for(let j=Math.max(0,i-6);j<=i&&j+7<=words.length;j++){
    const anchor=anchors.get(signature(words.slice(j,j+7),i-j));
    if(!anchor)continue;
    if(id&&id!==anchor.id){id=null;break;}
    ({id,source}=anchor);
   }
  }
  if(!id)continue;
  const last=parts[i+n-1],person=people.get(id);
  const lemmas=match?[match[1].at(-1).key]:person.lemmas;
  const preceding=parts[i-1];
  const initial={lcs:'l',lca:'l',cae:'c',lab:'t',sca:'sex'}[id];
  const abbreviated=!match&&initial&&preceding?.key===initial&&preceding.upper&&/^\.[ \t\u00a0]*$/u.test(text.slice(preceding.end,t.start));
  hits.push({...person,lemmas:[...lemmas],start:abbreviated?preceding.start:t.start,end:last.end,anchor:last.start,source});
  i+=n-1;
 }
 return hits;
}

// Attach only to the matching name in this occurrence, never to the dictionary
// record. A different occurrence of the same lemma can denote another person.
export function annotatePeople(tokens,text,locked){
 const people=identifyPeople(text);
 const byStart=new Map(people.map(person=>[person.anchor,person]));
 // Some hosts reuse one dictionary row per lemma across all occurrences.
 const ambiguous=new Set(),owners=new Map();
 for(const t of tokens)for(const c of t.cands??[]){
  if(!c.lemma)continue;
  const key=norm(c.lemma),owner=byStart.get(t.s)?.id;
  if(owners.has(key)&&owners.get(key)!==owner)ambiguous.add(key);
  owners.set(key,owner);
 }
 return {people,tokens:tokens.map(t=>{
  const person=byStart.get(t.s);
  if(!person||locked(t)||t.e!==person.end||t.w!==text.slice(t.s,t.e))return t;
  const cands=t.cands?.map(c=>{
   if(locked(c)||c.note||!c.lemma||ambiguous.has(norm(c.lemma))||!person.lemmas.some(l=>norm(l)===norm(c.lemma)))return c;
   return {...c,person,wordHead:c.head,wordTrad:c.trad,head:person.head,trad:person.meaning,proper:true,source:'Lexicon · '+person.source};
  });
  return {...t,person,cands};
 })};
}

// The complement remains genitive while the head inflects independently.
const titlesByForm=new Map();
function office(lemma,forms,complement,translation){
 const entry={id:'office:'+lemma+' '+complement,head:lemma+' '+complement,
  name:translation,meaning:'“'+translation+'”',kind:'phrase',source:'Locución latina'};
 for(const form of forms.split(' '))titlesByForm.set(form+' '+complement,entry);
}
const tribunes='tribunus tribune tribuni tribuno tribunum tribunorum tribunis tribunos';
const masters='magister magistri magistro magistrum magistrorum magistris magistros';
office('tribunus',tribunes,'plebis','tribuno de la plebe');
office('tribunus',tribunes,'militum','tribuno militar');
office('magister',masters,'fabrum','jefe de los artesanos');
office('magister',masters,'equitum','jefe de la caballería');
office('praefectus','praefectus praefecte praefecti praefecto praefectum praefectorum praefectis praefectos','fabrum','prefecto de los ingenieros');
export function identifyExpressions(text){
 if(typeof text!=='string')return [];
 const hits=[];
 let previous;
 for(const m of text.matchAll(/\p{L}[\p{L}\p{M}]*/gu)){
  const start=m.index,end=start+m[0].length,key=norm(m[0]);
  if(previous&&/^[ \t\u00a0\u202f]+$/u.test(text.slice(previous.end,start))){
   const entry=titlesByForm.get(previous.key+' '+key);
   if(entry)hits.push({...entry,start:previous.start,anchor:previous.start,end});
  }
  previous={key,start,end};
 }
 return hits;
}
export function identifyUnits(text){
 return [...identifyPeople(text).map(p=>({...p,kind:'name'})),...identifyExpressions(text)].sort((a,b)=>a.start-b.start);
}
