// Outil de passage : place les panneaux officiels de la préfecture sur la carte. À retirer après usage.
const SPEC=`Angervilliers|a:3 rue du Château
Arpajon|p:mairie|r:rue victor hugo|r:rue édouard herriot|r:avenue hoche|r:boulevard jean jaurès|r:porte de paris|r:avenue de la république|a:59 rue de la libération|a:18 boulevard abel cornaton|x:limours+roche;r:route de limours|r:place de châtres|r:route d'égly|a:1 rue des gouelles
Authon-la-Plaine|a:5 place de l'église;p:mairie
Auvers-Saint-Georges|a:2 rue brément
Avrainville|p:mairie;r:rue de la mairie|r:rue de la forêt|r:route d'arpajon
Boissy-sous-Saint-Yon|r:rue jean moulin;p:kazétimus|r:rue du puits grès;p:foyer jean jaurès|p:cimetière;r:rue pasteur|x:avenue de paris+jaune;r:sablière jaune|r:rue des écoles;p:école
Bouray-sur-Juine|a:18 rue de la mairie|p:salle polyvalente|x:lardy+verdun|x:grande rue+fremigny|r:route de boinveau;p:boinveau
Brétigny-sur-Orge|x:croix louis+charles de gaulle;p:espace nelson mandela|a:184 boulevard de france|a:11 avenue de la commune de paris|a:48 rue du bois de châtres|a:1 rue des figuiers|a:10 rue louis armand|a:1 avenue des oiseaux|a:6 rue de verdun|a:33 boulevard de la république|a:44 rue de la mairie|a:4 rue aimé césaire|p:école claudie haigneré;r:rue jacqueline de romilly|r:rue henri douard;p:espace jules verne|a:220 rue du bois de châtres|r:avenue salvador allende;p:résidence la fontaine|p:résidence de la sablière|r:avenue jules marquis;p:parc du carouge|r:rue du docteur babin|r:rue albert camus|x:charles de gaulle+albert camus;p:résidence la marinière
Breuillet|p:la tuilerie;r:place de la tuilerie|x:courte pluche+malassis|r:rue de la savalerie|a:18 rue des écoles|r:place du marché|a:42 grande rue|r:route de bruyères-le-châtel;p:espace environnemental|p:école port sud;r:avenue surcouf|r:rue de la fosse ronde|x:solles+vendanges|x:sources+volumier|r:impasse des clozeaux
Breux-Jouy|p:mairie|p:église;r:place de l'église
Chamarande|p:mairie;r:rue du commandant arnoux
Chatignonville|a:8 grande rue;p:mairie
Chauffour-lès-Étréchy|p:mairie
Cheptainville|a:5 rue du ponceau|a:1 rue du village|a:5 route de marolles|a:42 route de marolles
Corbreuse|r:mail des grandes ouches;p:école|p:mairie
Dourdan|p:mairie;r:esplanade jean moulin|p:croix saint-jacques;r:rue jules ferry|a:27 rue jubé de la pérelle|r:boulevard des alliés;p:école maternelle|r:allée rigal|p:école charles péguy;r:rue fortin|r:rue d'orsonville;p:centre technique municipal|r:rue raymond laubier|r:rue du potelet;r:le potelet|p:rouillon;r:rouillon|x:beaurepaire+soufflets|x:ermitage+gaudrée;r:rue de l'ermitage|r:faubourg de chartres;p:gare routière|r:rue pierre sémard;p:gare|p:église
Égly|a:4 grande rue|p:gare;r:avenue de la gare|a:11 rue des écoles|r:rue de la fausse clairette|p:école jean moulin;r:rue fernand hébuterne|p:école jules michelet;r:rue théophile le tiec|r:avenue de la mare aux bourguignons|a:26 grande rue
Étréchy|a:2 boulevard de la gare|a:12 boulevard des lavandières|p:le roussay;r:rue du roussay|r:rue de fontaineliveau|a:18 avenue foch|a:16 rue saint-exupéry|p:mairie|r:avenue de cocatrix;r:clos morin|x:vaucelas+touchet;p:vaucelas|a:18 rue de la butte saint-martin
Guibeville|r:rue du château;p:mairie
Janville-sur-Juine|p:gillevoisin;r:place du château|r:rue d'auvers|p:mairie;r:rue alphonse martin|r:allée henri dunant|r:chemin des plaquières;p:parc de pocancy
La Forêt-le-Roi|r:place de l'église;p:église
La Norville|a:3 rue pasteur|p:école la galanderie;r:avenue anatole france|a:1 rue pasteur|x:charcot+commune de paris;p:complexe sportif
Lardy|a:70 grande rue|a:5 route de saint-vrain|a:35 rue de verdun|r:rue rené cassin;p:maison des jeunes
Le Plessis-Pâté|p:mairie;r:avenue gilbert fergant|r:avenue des tourelles;p:tennis|x:leudeville+corbeil;r:route de leudeville
Le Val-Saint-Germain|p:école;r:rue du village|a:14 rue du village|r:rue du marais;p:le marais
Les Granges-le-Roi|p:église|p:mairie;r:rue des popineaux
Leudeville|p:mairie;r:rue de la croix boissée
Leuville-sur-Orge|p:mairie;r:rue jules ferry|p:salle florence leblond;r:ruelle du parc|p:école élémentaire;r:avenue du parc
Marolles-en-Hurepoix|p:salle des fêtes;r:avenue du lieutenant agoutin|p:cosec;p:gymnase|a:1 avenue charles de gaulle|p:école maternelle;r:rue de gaillon|p:gare;r:rue de la gare|r:route de cheptainville|r:place des tilleuls;x:rue du centre+tilleuls|a:42 avenue des clozeaux|p:lavoir;r:route d'évry|x:chemin de paris+capucines|a:3 grande rue|x:potager+fauvettes
Mauchamps|a:1 place saint-jean;p:mairie
Mérobert|r:rue du souvenir;p:mairie|r:rue de la plaine;p:aubray
Plessis-Saint-Benoist|r:place de l'église;p:église
Richarville|p:mairie
Roinville|r:chemin de malassis;p:mairie
Saint-Chéron|r:rue paul payenneville|r:avenue de dourdan|r:rue du coteau sud|r:rue du vieux châtres|r:route de la petite beauce|r:rue de la rémarde;p:la tuilerie|p:baville;p:lavoir|r:rue de chantropin|p:gare;r:place de la gare|r:allée des châtaigniers|r:allée du pont de bois
Saint-Cyr-sous-Dourdan|p:mairie|r:rue du pont rué
Saint-Escobille|r:rue du château;p:mairie
Saint-Germain-lès-Arpajon|x:chanteloup+eutrope;r:rue de chanteloup|a:10 chemin du bois des fosses|r:rue de marcoussis|p:école joliot curie;r:rue de la commune de paris|r:rue de la boëlle|a:44 route de leuville|a:3 rue rené dècle|a:21 rue rené dècle|x:aulnay+grillères;r:rue des grillères|p:école jules vallès;a:24 résidence jules vallès|p:école paul langevin;r:route de corbeil|x:chaudet+dame blanche|p:gare|r:rond-point du 19 mars 1962;r:place du 19 mars 1962|r:rue du stade
Saint-Maurice-Montcouronne|a:5 rue de bourguignette;p:mairie|p:ardenelle|x:folleville+bruyères;p:la belle étoile
Saint-Sulpice-de-Favières|r:rue du four à chaux;p:école
Saint-Vrain|p:mairie|p:salle beltoise;r:route de bouray|r:rue de la croix blanche|a:1 allée des fleurs
Saint-Yon|p:mairie;r:rue des cosnardières
Sermaise|a:280 avenue paul blot;p:mairie|p:lavoir;r:avenue paul blot
Souzy-la-Briche|a:4 chemin des sources;p:mairie
Torfou|p:mairie
Villeconin|r:place de l'église;p:école
Villeneuve-sur-Auvers|a:5 impasse de l'ancien clos;p:mairie`;
const n=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),sl=s=>n(s).replace(/[^a-z]/g,'');
const U='https://data.geopf.fr/',J=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(u);if(r.ok)return await r.json();if(r.status<500&&r.status!=429)return{e:r.status+' '+(await r.text()).slice(0,200)}}catch{}await new Promise(r=>setTimeout(r,700*(i+1)))}return{e:'echec'}};
const f=x=>x.toFixed(6),out=[],V={};
const ville=c=>V[c]??=J(U+'geocodage/search?limit=8&type=municipality&q='+encodeURIComponent(c)).then(j=>(j.features||[]).find(x=>x.properties.depcode=='91'&&sl(x.properties.city||x.properties.name)==sl(c))?.properties.citycode);
const R={};
const routes=i=>R[i]??=(async()=>{let L=[],s=0;for(;;){const j=await J(U+'wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:troncon_de_route&SRSNAME=EPSG:4326&OUTPUTFORMAT=application/json&COUNT=1000&STARTINDEX='+s+'&CQL_FILTER='+encodeURIComponent(`insee_commune_gauche='${i}' OR insee_commune_droite='${i}'`));if(j.e)return{e:j.e};L.push(...j.features);if(j.features.length<1000)break;s+=1000}
 return L.map(x=>({t:n(['nom_voie_ban_gauche','nom_voie_ban_droite','nom_collaboratif_gauche','nom_collaboratif_droite','cpx_toponyme_route_nommee','cpx_numero'].map(k=>x.properties[k]).join(' ')),g:x.geometry.coordinates.map(p=>[p[1],p[0]]),k:x}))})();
const m=(a,b)=>Math.hypot((a[0]-b[0])*111200,(a[1]-b[1])*111200*Math.cos(a[0]*Math.PI/180));
async function un(id,c,q){const i=await ville(c),k=q[0],t=q.slice(2);if(!i)return id+'|commune inconnue '+c;
 if(k=='a'||k=='r'){const j=await J(U+`geocodage/search?limit=1&citycode=${i}${k=='r'?'&type=street':''}&q=${encodeURIComponent(t+' '+c)}`),x=j.features?.[0];return x?`${id}|${k}|${f(x.geometry.coordinates[1])},${f(x.geometry.coordinates[0])}|${x.properties.type}|${x.properties.score.toFixed(2)}|${x.properties.name}`:`${id}|${k}|rien ${j.e||''}|${t}`}
 if(k=='p'){const j=await J(U+`geocodage/search?limit=3&index=poi&citycode=${i}&q=${encodeURIComponent(t)}`),L=j.features||[];return L.length?L.map(x=>`${id}|p|${f(x.geometry.coordinates[1])},${f(x.geometry.coordinates[0])}|${(x.properties.category||[])[0]}|${x.properties.score.toFixed(2)}|${x.properties.toponym}`).join('\n'):`${id}|p|rien|${t}`}
 const L=await routes(i);if(L.e)return id+'|x|'+L.e;const[A,B]=t.split('+').map(w=>L.filter(s=>(' '+s.t+' ').includes(' '+n(w)+' ')));let b=null;for(const s of A)for(const p of s.g)for(const r of B)for(const q of r.g){const d=m(p,q);if(!b||d<b.d)b={d,p,q}}
 return b?`${id}|x|${f((b.p[0]+b.q[0])/2)},${f((b.p[1]+b.q[1])/2)}|ecart ${Math.round(b.d)} m||${t}`:`${id}|x|rien ${A.length}/${B.length} sur ${L.length}|${t}|${L[0]?Object.keys(L[0].k.properties).filter(k=>/nom|topo/.test(k)).join(','):''}`}
(async()=>{const T=[];for(const l of SPEC.split('\n')){const[c,...a]=l.split('|');a.forEach((s,i)=>s.split(';').forEach(q=>T.push([sl(c)+'-'+(i+1),c,q])))}
 let k=0;const go=async()=>{while(k<T.length){const i=k++;out[i]=await un(...T[i]).catch(e=>T[i][0]+'|erreur '+e.message);document.title=k+'/'+T.length}};await Promise.all([...Array(6)].map(go));document.getElementById('o').textContent=out.join('\n');document.title='FINI '+T.length})();
