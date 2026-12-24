// Les panneaux et les mairies. Une ligne par commune : Commune|adresse|adresse…
// m = liste publiée par la mairie, s = source non officielle à confirmer.
// L'identifiant d'un panneau vient de son rang dans la ligne : ajoutez toujours à la fin, ne réordonnez pas.
const PANNEAUX={m:`Lardy|Mairie annexe, 5 bis route de Saint-Vrain|Parking du collège Germaine Tillion, face au 48 rue de Cochet|76 rue de Cochet, dans le virage après la nationale|Gare de Bouray, parvis (Lardy Pâté)|Rue Jacques Cartier, en face de Roady|Rue Jacques Cartier, devant la future salle polyvalente|Grande Rue, face à la mairie|Gare du Bourg, rue de la Roche qui Tourne|Gymnase Grenault, rue de Panserot
Breuillet|École Port-Sud, avenue Surcouf|École Camille Magné, rue des Écoles|Terres Solles, angle rue des Vendanges et rue des Terres Solles|Passage à niveau de la gare Breuillet-Village, face à l'arrêt de bus|Gymnase, rue des Prairies`,
s:`Brétigny-sur-Orge|100 avenue Salvador Allende|2 rue de la Côte de Valorge|4 avenue du Colonel Rozanoff|4 rue Victor Hugo|45 rue de la Mairie|45 rue de la Mairie (2e fiche, doublon possible)
Égly|26 rue Molière
Saint-Germain-lès-Arpajon|1 rue de la Commune de Paris|5 rue des Cendrennes`};

// Commune|e-mail|téléphone
const MAIRIES=`Angervilliers|contact@ville-angervilliers.fr|01 64 59 02 06
Arpajon|standard@arpajon91.fr|01 69 26 15 05
Authon-la-Plaine|mairiedauthonlaplaine@orange.fr|01 64 95 51 07
Auvers-Saint-Georges|mairie@auvers-saint-georges.fr|01 60 80 34 01
Avrainville|mairie@avrainville.fr|01 64 91 30 08
Boissy-sous-Saint-Yon|mairie@boissy-ssy.fr|01 64 91 92 93
Bouray-sur-Juine|accueil.mairie@bouraysurjuine.fr|01 69 27 44 36
Brétigny-sur-Orge|contact@mairie-bretigny91.fr|01 69 88 40 40
Breuillet|mairie@ville-breuillet.fr|01 69 94 60 40
Breux-Jouy|mairie@breux-jouy.fr|01 64 58 41 41
Chamarande|mairie@chamarande.fr|01 60 82 20 11
Chatignonville|mairiechatignonville@orange.fr|01 64 95 51 80
Chauffour-lès-Étréchy|mairiechauffour@wanadoo.fr|01 60 80 26 26
Cheptainville|accueil@cheptainville.fr|01 69 14 82 12
Corbreuse|mairie@corbreuse.fr|01 64 59 40 63
Dourdan|maire@dourdan.fr|01 60 81 14 14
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
const POSITIONS={'s-bretignysurorge-1':[48.622537,2.313917],'s-bretignysurorge-2':[48.609318,2.281319],'s-bretignysurorge-3':[48.602297,2.305764],'s-bretignysurorge-4':[48.607604,2.305962],'s-bretignysurorge-5':[48.611587,2.305127],'s-bretignysurorge-6':[48.611587,2.305377,1],
's-egly-1':[48.580749,2.23114],'s-saintgermainlesarpajon-1':[48.606003,2.255496],'s-saintgermainlesarpajon-2':[48.597867,2.275127],
'm-breuillet-1':[48.574537,2.194788],'m-breuillet-2':[48.569684,2.171942],'m-breuillet-3':[48.573866,2.179283],'m-breuillet-4':[48.564941,2.171712],'m-breuillet-5':[48.569395,2.17952],
'm-lardy-1':[48.532239,2.294152],'m-lardy-2':[48.523569,2.293064],'m-lardy-3':[48.52237,2.28825,1],'m-lardy-4':[48.533205,2.290633],'m-lardy-5':[48.530395,2.288424],'m-lardy-6':[48.5272,2.2887,1],'m-lardy-7':[48.520632,2.265138],'m-lardy-8':[48.520681,2.255786],'m-lardy-9':[48.51706,2.25282]};

// Partis proposés comme affiches : Nom|sigle ou nom court|couleur de repère, par ordre alphabétique.
// Règle : au moins un député, ou un candidat déclaré à la présidentielle de 2027 (relevé du 24 décembre 2026).
// Les couleurs ne servent qu'à les distinguer sur la carte. Ne changez pas un nom : l'historique y est rattaché.
const PARTIS=`Debout la France|DLF|#3F74C6
Équinoxe|Équinoxe|#0E8C86
Génération écologie|GÉ|#5E9E2E
Horizons|Horizons|#1597B5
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
