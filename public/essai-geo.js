// Outil de passage : place les panneaux officiels de la préfecture sur la carte. À retirer après usage.
const SPEC=`Breux-Jouy|r:rue gabriel péri;a:1 rue du docteur babin;x:peri+babin
Chatignonville|p:église;r:rue de l'église
La Norville|x:peuple+ferte;x:bon puits+ferte;x:bon puit+ferte;a:33 route de la ferté-alais;r:rue du peuple la lance;r:rue du bon puits
Arpajon|p:gare;p:porte de paris;p:gare d'arpajon
Saint-Germain-lès-Arpajon|p:gare d'arpajon;p:rond-point;r:rue du 19 mars 1962;r:place du 19 mars;r:rue de la gare;r:avenue de la gare;p:parking;p:école
Breuillet|p:marché;r:place du marché couvert;p:halle;p:école
Boissy-sous-Saint-Yon|p:salle;p:centre culturel;r:jean moulin;p:stade
Bouray-sur-Juine|p:salle;p:complexe sportif;p:gymnase;p:stade
Marolles-en-Hurepoix|p:complexe sportif;p:salle;p:stade
Brétigny-sur-Orge|p:mandela;p:école haigneré;p:gymnase`;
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
