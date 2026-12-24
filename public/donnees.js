// Les mairies et les partis. Les adresses des panneaux sont dans la base : il faut un compte pour les lire.

// Commune|e-mail|téléphone. Les 47 communes de la 3e circonscription, et Ollainville (4e), suivie aussi.
const MAIRIES=`Angervilliers|contact@ville-angervilliers.fr|01 64 59 02 06
Arpajon|standard@arpajon91.fr|01 69 26 15 05
Authon-la-Plaine|mairiedauthonlaplaine@orange.fr|01 64 95 51 07
Auvers-Saint-Georges|mairie@auvers-saint-georges.fr|01 60 80 34 01
Avrainville|mairie@avrainville.fr|01 64 91 30 08
Boissy-sous-Saint-Yon|mairie@boissy-ssy.fr|01 64 91 92 93
Bouray-sur-Juine|accueil.mairie@bouraysurjuine.fr|01 69 27 44 36
Brétigny-sur-Orge|cabinetdumaire@mairie-bretigny91.fr|01 69 88 40 40
Breuillet|mairie@ville-breuillet.fr|01 69 94 60 40
Breux-Jouy|mairie@breux-jouy.fr|01 64 58 41 41
Chamarande|mairie@chamarande.fr|01 60 82 20 11
Chatignonville|mairiechatignonville@orange.fr|01 64 95 51 80
Chauffour-lès-Étréchy|mairiechauffour@wanadoo.fr|01 60 80 26 26
Cheptainville|accueil@cheptainville.fr|01 69 14 82 12
Corbreuse|mairie@corbreuse.fr|01 64 59 40 63
Dourdan|secretariat-dg@dourdan.fr|01 60 81 14 14
Égly|mairie-egly@mairie-egly.fr|01 69 26 28 00
Étréchy|secretariat@ville-etrechy.fr|01 60 80 33 77
Guibeville|mairie.guibeville@wanadoo.fr|01 64 90 26 33
Janville-sur-Juine|mairie@janville-sur-juine.fr|01 69 27 40 13
La Forêt-le-Roi|laforetleroi@wanadoo.fr|01 64 95 71 22
La Norville|mairie@lanorville91.fr|01 69 26 19 00
Lardy|maire@ville-lardy.fr|01 69 27 14 00
Le Plessis-Pâté|mairie@leplessispate.fr|01 60 85 59 00
Le Val-Saint-Germain|courrieradm@mairie-du-val-st-germain.com|01 64 59 00 10
Les Granges-le-Roi|accueil@lesgrangesleroi.com|01 64 59 73 54
Leudeville|mairie@leudeville.fr|01 69 14 81 52
Leuville-sur-Orge|mairie@leuville.fr|01 60 85 29 60
Marolles-en-Hurepoix|mairie@marolles-en-hurepoix.fr|01 69 14 14 40
Mauchamps|mairie@mauchamps.org|01 60 82 20 79
Mérobert|mairie.merobert@wanadoo.fr|09 62 32 20 17
Ollainville|accueil@mairie-ollainville91.fr|01 69 26 19 19
Plessis-Saint-Benoist|mairie.plessis-saint-benoit@wanadoo.fr|01 64 95 51 26
Richarville|mairie-richarville@wanadoo.fr|01 64 95 70 67
Roinville|contact@mairie-roinville.fr|01 64 59 72 82
Saint-Chéron|contact@saint-cheron.fr|01 69 14 13 00
Saint-Cyr-sous-Dourdan|mairie@saint-cyr-sous-dourdan.fr|01 64 59 01 29
Saint-Escobille|mairieescobille@wanadoo.fr|01 64 95 52 62
Saint-Germain-lès-Arpajon|maire@ville-sgla.fr|01 69 26 26 20
Saint-Maurice-Montcouronne|accueil@mairie-smm91.fr|01 64 58 91 55
Saint-Sulpice-de-Favières|mairie@saint-sulpice-de-favieres.fr|01 64 58 42 33
Saint-Vrain|mairie@saint-vrain91.fr|01 64 56 13 63
Saint-Yon|mairie@saint-yon.fr|01 64 58 40 54
Sermaise|secretariat@sermaise.fr|01 64 59 82 27
Souzy-la-Briche|mairie@souzylabriche.fr|01 60 80 36 25
Torfou|mairie.torfou@wanadoo.fr|01 60 82 39 40
Villeconin|mairie.villeconin@wanadoo.fr|01 60 80 36 08
Villeneuve-sur-Auvers|mairie-villeneuve-sur-auvers@wanadoo.fr|01 60 80 42 25`.split('\n').map(l=>{const[c,m,t]=l.split('|');return{c,m,t}});

// Position de chaque panneau : [latitude, longitude, 1 si approximative]

// Partis proposés comme affiches : Nom|sigle ou nom court|couleur de repère, par ordre alphabétique.
// Règle : au moins un député, ou un candidat déclaré à la présidentielle de 2027 (relevé du 24 décembre 2026).
// Les couleurs ne servent qu'à les distinguer sur la carte. Ne changez pas un nom : l'historique y est rattaché.
const PARTIS=`Debout la France|DLF|#3F74C6
Équinoxe|Équinoxe|#0E8C86
Génération écologie|GÉ|#5E9E2E
Horizons|Horizons|#1597B5
Identité-Libertés|IDL|#4A4E9E
La Convention|Convention|#B8436B
La France humaniste|LFH|#64748B
La France insoumise|LFI|#C2391B
Les Écologistes|Écologistes|#2B9348
Les Patriotes|Patriotes|#56479B
Les Républicains|LR|#0B63BD
Les Ruches|Ruches|#C99700
Lutte ouvrière|LO|#A11212
Mouvement démocrate|MoDem|#E8710A
Nous France|Nous France|#3C8DA3
Nouvelle Énergie|Nvl Énergie|#2C7FB8
NPA-Révolutionnaires|NPA-R|#B0243C
Parti animaliste|Animaliste|#3F8F80
Parti communiste français|PCF|#D11F1F
Parti radical|Radical|#B5831A
Parti socialiste|PS|#DB3A74
Place publique|Place publique|#D4587E
Rassemblement national|RN|#1D3A70
Reconquête|Reconquête|#34406B
Renaissance|Renaissance|#EDB200
Révolution permanente|RP|#861A2A
Solution démocratique|SD|#6B7280
Union des démocrates et indépendants|UDI|#7A4FA3
Union des droites pour la République|UDR|#3355A0
Union populaire républicaine|UPR|#5B3A86`;
