'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ico=(n,c='')=>`<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
// Version d'essai : le même code, à une autre adresse, avec une copie des données (supabase/essai.sql). Rien n'y touche la vraie appli.
const ESSAI=/^panneau-affichage-essai\b/.test(location.hostname),VRAIE='https://panneau-affichage.onrender.com/';
if(ESSAI){document.body.classList.add('essai');document.title='ESSAI, tournée d\'affichage';for(const[q,a,v]of[['link[rel=manifest]','href','essai.webmanifest?v=2'],['link[rel=icon]','href','icones/essai-192.png?v=2'],['link[rel=apple-touch-icon]','href','icones/essai-180.png?v=2'],['meta[name=apple-mobile-web-app-title]','content','ESSAI']])document.querySelector(q).setAttribute(a,v)}
// Ne redessine que ce qui a changé : pas de clignotement, et la position de lecture est gardée.
// Espaces insécables devant ? ! : ; » et après « : la ponctuation ne passe jamais seule à la ligne.
const fr=t=>String(t).replace(/ ([?!:;»])/g,'\u00a0$1').replace(/« /g,'«\u00a0');
const peindre=(e,h)=>{h=fr(h);if(e._h===h)return false;e._h=h;e.innerHTML=h;return true};

// ---- Données fixes
const slug=s=>s.normalize('NFD').replace(/[^a-zA-Z]+/g,'').toLowerCase();
const MA=MAIRIES;
// Les adresses arrivent avec les collages, une fois connecté ; une copie reste sur le téléphone pour ouvrir l'appli sans réseau.
let BASE=[],POSITIONS={},baseVue='',CAMP=null;
function poserBase(b){const t=JSON.stringify(b||null);if(t==baseVue)return false;baseVue=t;BASE=[];POSITIONS=b?.pos||{};CAMP=b?.camp||null;
 for(const k of['m','s','o'])for(const l of String(b?.[k]||'').split('\n').filter(Boolean)){const[c,...a]=l.split('|');a.forEach((p,i)=>BASE.push({id:k+'-'+slug(c)+'-'+(i+1),c,p,k,o:k=='o'}))}return true}
// Panneaux officiels (k = o) : ceux que la commune installe pour la présidentielle. Les dates sont dans la base (camp.d et camp.f, jours compris).
// Avant l'ouverture de la campagne ils sont cachés, sauf pour un responsable qui veut les voir sur son téléphone. Après le second tour, ils disparaissent.
const campagne=()=>{if(!CAMP?.d||!CAMP.f)return'';const t=Date.now();return t<Date.parse(CAMP.d+'T00:00')?'avant':t<=Date.parse(CAMP.f+'T23:59:59')?'ouverte':''};
const parleOff=()=>campagne()=='ouverte'||campagne()=='avant'&&R()>2; // avant la campagne, un colleur n'en voit rien, même dans les menus
const officiels=()=>{const c=campagne();return c=='ouverte'||c=='avant'&&R()>2&&!!lit('affoff',0)};
const PA=PARTIS.split('\n').map(l=>{const[nom,sg,co]=l.split('|');return{nom,sg,co}}),PN=Object.fromEntries(PA.map(p=>[p.nom,p]));
const COM=MA.map(m=>m.c).sort((a,b)=>a.localeCompare(b,'fr'));
const K={m:'Confirmé par la mairie',v:'Vérifié sur place',s:'Non officiel, à confirmer',o:'Panneau officiel',x:'Supprimé'};
const OFF={Lardy:1,Breuillet:1}; // communes dont la liste est déjà en ligne
// Droits. Le serveur les vérifie à chaque action ; ici on ne fait que masquer les boutons inutiles.
const NIV={attente:0,lecteur:1,colleur:2,responsable:3,admin:4};
const ROL={lecteur:['Lecture seule','Regarder la carte et préparer une tournée, sans rien modifier.'],colleur:['Colleur',"Noter ses collages, indiquer combien d'affiches il faut par panneau et signaler une affiche arrachée ou recouverte par un autre parti."],responsable:['Responsable','Tout ce que fait un colleur. En plus : ajouter ou supprimer des panneaux, ajouter des affiches, contacter les mairies.'],admin:['Administrateur','Tout faire. En plus : inviter des personnes et gérer leurs accès.']};
const droit=i=>(ROL[i]||['?'])[0],R=()=>NIV[moi?.role]||1;

// ---- État
const lit=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}},pose=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
let S=lit('affsess',null);if(!S?.r)S=null;
let moi=S?lit('affmoi',null):null,CPT=null,ready=false,docs={},posters={},mair={},rem={},regl={};
if(S)poserBase(lit('affbase',null));
let ls=lit('aff',{}),jours=+ls.days||14,vue={c:'carte',f:'liste',m:'mairies',a:'comptes'}[ls.vue]||ls.vue||'carte';
const f={com:'',et:'',q:'',ty:''}; // ville, état, mots cherchés, genre (l : libres, o : officiels)
let cur=null,undo=null,tm,n=0,sw=null,g=null,mute=false,pick=null,tour=lit('afftour',null),busy=false;
let map=null,mk={},fit=null,placing=null,me=null,tl=null,sel=null;
const keep=()=>pose('aff',{vue,days:jours}),keepT=()=>pose('afftour',tour);
const large=matchMedia('(min-width:900px)');

// Une adresse corrigée dans l'appli (c et p dans la fiche) remplace celle de la liste de départ.
const tous_=()=>{const B=new Set(BASE.map(b=>b.id)),su=d=>d?.c&&d?.p?{c:String(d.c),p:String(d.p)}:null;return[...BASE.map(b=>({...b,...su(docs[b.id])})),...Object.entries(docs).filter(([id,d])=>su(d)&&!B.has(id)).map(([id,d])=>({id,...su(d),k:'m'}))].map(b=>{const d=docs[b.id]||{},h=Array.isArray(d.h)?d.h:[];const q=Number.isFinite(d.la)&&Number.isFinite(d.lo)?[d.la,d.lo,d.ap?1:0]:POSITIONS[b.id];return{...b,k:K[d.k]?d.k:b.k,h:h.filter(e=>!e.r),hist:h,gone:!!d.gone,cv:d.cv?.p?d.cv:null,note:d.note||'',ph:typeof d.ph=='string'?d.ph:'',nb:Number.isInteger(d.nb)&&d.nb>0&&d.nb<100?d.nb:b.o?parOff():0,pos:q}})};
// L'appli ne propose aucun parti d'office : rien n'est coché, l'ordre est alphabétique. Chacun choisit.
// Ce qu'un collage a mis sur le panneau : une seule affiche (p), ou le nombre de chacune (a).
const posees=h=>{const L=h.a&&typeof h.a=='object'?Object.entries(h.a).filter(([,n])=>Number.isInteger(n)&&n>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'fr')):[];return L.length?L:[[h.p,1]]},combien=h=>posees(h).reduce((a,l)=>a+l[1],0),lib=(h,f=p=>p)=>posees(h).map(([p,n],i,L)=>(n>1||L.length>1?n+' ':'')+f(p)).join(' et ');
const parOff=()=>Number.isInteger(regl.nb)&&regl.nb>0&&regl.nb<100?regl.nb:1; // affiches par panneau officiel
const affOff=()=>String(regl.aff||''); // si un responsable l'a choisie, c'est la seule affiche proposée sur un panneau officiel
const all=()=>officiels()?tous_():tous_().filter(x=>!x.o);
const genre=x=>!f.ty||!officiels()||(f.ty=='o')==!!x.o;
const byId=()=>Object.fromEntries(all().map(x=>[x.id,x])),un=id=>all().find(x=>x.id==id);
const state=x=>!x.h.length?'never':x.gone||x.cv||Date.now()-x.h[0].at>jours*864e5?'old':'ok';
const ETAT={never:'À coller',old:'À refaire',ok:'En place'},etiq=s=>`<span class="ett ${s}">${ETAT[s]}</span>`;
const when=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),jour=t=>new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long'});
const ago=t=>{const m=Math.floor((Date.now()-t)/6e4);return m<1?"à l'instant":m<60?`il y a ${s_(m,'minute')}`:m<1440?`il y a ${s_(Math.floor(m/60),'heure')}`:`il y a ${s_(Math.floor(m/1440),'jour')}`};
const lieu=x=>encodeURIComponent(x.pos&&!x.pos[2]?x.pos[0]+','+x.pos[1]:x.p+', '+x.c+', Essonne');
const maps=x=>'https://www.google.com/maps/search/?api=1&query='+lieu(x),route=x=>x.pos&&ICI()?lienHere([{x}]):'https://www.google.com/maps/dir/?api=1&destination='+lieu(x);
// Appli de guidage, choisie sur chaque téléphone : Google Maps, ou HERE WeGo qui prend toute la tournée d'un coup.
// Format des liens : https://docs.here.com/wego-pro/docs/share-route-dl (50 arrêts conseillés, 100 au plus).
const ICI=()=>lit('affgps','')=='here',GPS=()=>ICI()?'HERE WeGo':'Google Maps',lienHere=L=>'https://share.here.com/r/mylocation/'+L.map(({x})=>x?`${x.pos[0]},${x.pos[1]},${encodeURIComponent(x.p.replace(/ \(.*/,'').replace(/[,\/?#%]+/g,' ').replace(/ +/g,' ').replace(/^(.{0,38}\S)\s.*$/,(t,d)=>t.length>40?d:t))}`:tour.start.join(',')+','+encodeURIComponent('Retour')).join('/')+'?m=d';
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const mst=m=>mair[slug(m.c)]?.s||(OFF[m.c]?'done':''),finie=m=>['done','non'].includes(mst(m));
const names=()=>Object.values(posters).filter(p=>!p.pt).map(p=>String(p.name)).sort((a,b)=>a.localeCompare(b,'fr'));
const lab=x=>x.p+', '+x.c,par=h=>h.n?' par '+esc(h.n):'',s_=(k,m)=>`${k} ${m}${k>1?'s':''}`,px=k=>`${k} panneau${k>1?'x':''}`,somme=T=>T.reduce((a,x)=>a+x.nb,0);
const remOf=id=>Object.values(rem).filter(m=>m.id==id&&!m.ok);
// Une remarque est une conversation : le premier message, puis la suite dans « f ».
const suiteR=m=>[{t:m.t,at:m.at,by:m.by,n:m.n},...(Array.isArray(m.f)?m.f:[])],mienne=m=>!!m.by&&m.by==moi?.id;
const autre=(m,d)=>d.ia||d.by!=m.by,repR=m=>{const d=suiteR(m).pop();return autre(m,d)?d:null};
const nonLu=m=>mienne(m)&&!!repR(m)&&repR(m).at>(m.lu||0),attend=m=>R()>2&&!mienne(m)&&!m.ok&&!repR(m);
let resp=lit('affresp',null),PTS=[],CLA=new Set(); // la personne responsable des données ; points des mois dont les noms sont effacés ; ceux qui ont choisi d'être classés
let dem=0,demVu=0; // personnes inscrites avec le lien du groupe, qui attendent l'accord d'un administrateur
const nbR=()=>{const L=Object.values(rem);return[L.filter(nonLu).length,L.filter(attend).length]};
const dans=x=>(!f.com||x.c==f.com)&&genre(x);
const passe=(x,e)=>e=='x'?x.k=='x':x.k!='x'&&(!e||(e=='np'?!x.pos:state(x)==e));
const view=()=>{const q=vue=='liste'?norm(f.q.trim()):'';return all().filter(x=>dans(x)&&passe(x,f.et)&&(!q||norm([x.c,x.p,x.h[0]?lib(x.h[0]):'',x.cv?.p||'',x.note].join(' ')).includes(q)))};
const isDone=x=>!!(tour&&x.h[0]&&x.h[0].at>=tour.at);

// Le petit panneau : vide = à coller, coché = à jour, flèche = à recoller, numéro = étape de la tournée.
function panneau(s,o={}){const t=(o.n?'num':s)+(o.o?' of':'');
 const d={ok:'<path class="ds" d="M12.500 16.500l5.200 5.200L28 10.800"/>',old:'<path class="ds" d="M26.500 12.500a7.600 7.600 0 1 0 1 6.500"/><path class="ds" d="M27.500 8v5.200h-5.200"/>',never:'<rect class="pa" x="9.500" y="9" width="21" height="14" rx="2"/>'}[s];
 return`<svg class="pn ${t}${o.x?' x':''}" viewBox="0 0 40 44" aria-hidden="true">${o.bord?'<path class="bl" d="M12 28v13M28 28v13" stroke-width="7" stroke-linecap="round"/><rect class="bl" x="3" y="3" width="34" height="26" rx="6" stroke-width="6"/>':''}<path class="pt" d="M12 28v13M28 28v13"/><rect class="pl" x="3" y="3" width="34" height="26" rx="6"/>${o.o?'<path class="bo" d="M3 6.500V3a5 5 0 0 1 5-5h24a5 5 0 0 1 5 5v3.500z"/>':''}${o.n?(o.n===true?'<path class="ds" d="M12.500 16.500l5.200 5.200L28 10.800"/>':`<text x="20" y="22">${o.n}</text>`):d}${o.q&&!o.n?'<circle class="qc" cx="36" cy="5" r="7"/><text class="qt" x="36" y="9">?</text>':''}</svg>`}
// Une affiche en image : sa photo si on l'a, sinon une feuille de couleur avec le sigle du parti.
let imgs={};
// Un parti « off » a été supprimé des choix par un responsable : ses anciens collages restent visibles.
const off=nom=>!!posters['parti-'+slug(nom)]?.off,choix=()=>PA.map(p=>p.nom).filter(p=>!off(p));
// Les affiches mises en photo par l'équipe, y compris à la place du sigle d'un parti, par ordre alphabétique.
const enPhoto=()=>[...names(),...choix().filter(p=>poster(p)?.im)].sort((a,b)=>a.localeCompare(b,'fr'));
const poster=nom=>Object.values(posters).find(p=>p.name==nom),photo=nom=>imgs[poster(nom)?.im]||'';
const court=nom=>PN[nom]?.sg||nom;
function affiche(nom,im=photo(nom),parti=poster(nom)?.parti){if(im)return`<span class="af"><img src="${esc(im)}" alt=""></span>`;
 const p=PN[nom]||PN[parti],c=p?.co||'#5B6690',t=p?.sg||nom.split(/\s+/).slice(0,3).map(m=>m[0]).join('').toUpperCase(),[a,b,d]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),e=a*.299+b*.587+d*.114>150?'#171D3A':'#fff',k=t.length>6,z=Math.min(k?17:27,(k?66:46)/(t.length*.6)).toFixed(1);
 return`<span class="af"><svg viewBox="0 0 60 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="${c}" d="M0 0h60v80H0z"/><text ${k?'transform="translate(30 40) rotate(-90)"':'x="30" y="40"'} style="font-size:${z}px" fill="${e}">${esc(t)}</text></svg></span>`}
// Ce qu'on voit sur le panneau en ce moment : l'affiche d'un autre, la dernière collée, ou rien.
const vus=x=>x.cv?[x.cv.p]:x.h.length&&!x.gone?posees(x.h[0]).map(l=>l[0]):[];
const paire=L=>L.length>1?`<span class="cote">${L.slice(0,3).map(p=>affiche(p)).join('')}</span>`:affiche(L[0]);
function repere(x,o={}){const s=state(x),v=o.n?[]:vus(x);return v.length?`<span class="mp ${s}${v.length>1?' lg':''}${o.x?' x':''}${x.o?' of':''}">${paire(v)}${s=='never'?'':`<u>${ico(s=='ok'?'check':'rotate-cw')}</u>`}</span>`:panneau(s,{...o,o:x.o})}
const flou=x=>x.k=='s'||!!x.pos?.[2];

// ---- Navigation
const SOUS=['classement','officiels','alertes','affiches','remarques','mairies','comptes','sources'],VUES=['carte','liste','tour','aide','plus',...SOUS];
const permis=v=>VUES.includes(v)&&(v!='mairies'||R()>2)&&(v!='comptes'||R()>3&&!ESSAI)&&(v!='alertes'||!ESSAI)&&(v!='officiels'||parleOff());
// Sur grand écran la carte est toujours là : son onglet devient la liste.
const ici=v=>{v=permis(v)?v:'carte';return v=='carte'&&large.matches?'liste':v};
let dv='carte'; // dernier écran utile, joint aux remarques
function aller(v,pousse){if(placing)unplace();tait();const m=v==vue;vue=ici(v);if(pousse)history.pushState({v:vue},'');else if(history.state?.v)history.replaceState(null,'');if(vue!='plus'&&vue!='remarques')dv=vue;keep();draw();$('v-'+vue).scrollTop=0;if(m&&vue=='carte'){fit=null;pins()}if(vue=='comptes')comptes();if(vue=='alertes')alertes()}
addEventListener('popstate',e=>{const S_=SOUS.includes(vue);if(S_||e.state?.v){vue=!S_&&permis(e.state.v)?e.state.v:'plus';keep();draw();if(vue=='comptes')comptes()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-v],[data-retour],[data-compte],[data-t]');if(!b)return;const d=b.dataset;
 if(d.v)aller(d.v,SOUS.includes(d.v));else if('retour'in d)history.state?.v==vue?history.back():aller('plus');else if('compte'in d)compte();else actT(d.t)});

function draw(){
 if(document.body.classList.contains('out'))return;
 vue=ici(vue);
 const A=all(),V=A.filter(dans);
 if(f.com&&!A.some(x=>x.c==f.com))f.com='';
 $('app').dataset.vue=vue;for(const v of VUES)if(v!='carte')$('v-'+v).hidden=v!=vue;$('v-carte').inert=vue!='carte'&&!large.matches;
 document.querySelectorAll('#nav button').forEach(b=>{const v=b.dataset.v;v==vue||v=='plus'&&SOUS.includes(vue)?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
 document.querySelectorAll('[data-r]').forEach(e=>e.classList.toggle('nor',R()<+e.dataset.r));
 $('who').textContent=initiales();
 const br=nbR(),bt=br[0]+br[1]+dem;$('nbr').hidden=!bt;$('nbr').textContent=bt;$('nbr').setAttribute('aria-label',dem?s_(dem,'demande')+" d'accès":br[0]?s_(br[0],'réponse'):br[1]+' à traiter');
 // filtres
 const nb=e=>V.filter(x=>passe(x,e)).length,P=[['','Tous'],['never','À coller'],['old','À refaire'],['ok','En place'],...(R()>2&&nb('np')?[['np','Sans position']]:[]),...(R()>2&&nb('x')?[['x','Supprimés']]:[])];
 if(!P.some(p=>p[0]==f.et))f.et='';
 document.querySelectorAll('[data-puces]').forEach(z=>{const a=z.contains(document.activeElement);if(peindre(z,P.map(([k,t])=>`<button class="puce" data-et="${k}" aria-pressed="${k==f.et}"><b>${ready?nb(k):''}</b><span>${t}</span></button>`).join(''))&&a)z.querySelector('[aria-pressed=true]')?.focus()});genresUI();
 const C={};A.forEach(x=>{if(x.k!='x')C[x.c]=(C[x.c]||0)+1});if(f.com)C[f.com]??=0;
 peindre($('com'),'<option value="">Toutes les villes</option>'+Object.keys(C).sort((a,b)=>a.localeCompare(b,'fr')).map(c=>`<option value="${esc(c)}">${esc(c)} (${C[c]})</option>`).join(''));$('com').value=f.com;
 ({liste:listeUI,tour:tourUI,aide:aideUI,plus:plusUI,classement:classementUI,officiels:officielsUI,alertes:alertesUI,affiches:affichesUI,remarques:remarquesUI,mairies:mairiesUI,comptes:comptesUI})[vue]?.();
 basUI();pins();choixUI()}
// Libres ou officiels : le choix n'apparaît que si les panneaux officiels sont affichés.
function genresUI(){const o=officiels();if(!o)f.ty='';document.querySelectorAll('[data-genres]').forEach(z=>{z.hidden=!o;if(o)peindre(z,[['','Les deux'],['l','Libres'],['o','Officiels']].map(([k,t])=>`<button type="button" data-ty="${k}" aria-pressed="${k==f.ty}">${t}</button>`).join(''))})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ty]');if(!b)return;f.ty=b.dataset.ty;fit=null;draw();if($('vl').open)villesListe()});
const initiales=()=>(moi?.nom||'').split(/[\s-]+/).filter(Boolean).slice(0,2).map(m=>m[0].toUpperCase()).join('')||'?';
document.addEventListener('click',e=>{const b=e.target.closest('[data-et]');if(!b)return;f.et=b.dataset.et;if(f.et=='np'&&vue=='carte')aller('liste');else draw()});
$('com').onchange=()=>{f.com=$('com').value;draw()};$('q').oninput=()=>{f.q=$('q').value;draw()};

// ---- Liste
function resume(x){const l=x.h[0];return x.cv?`<small>${l?'Recouverte par ':'Affiche d’un autre : '}${esc(x.cv.p)}, ${ago(x.cv.at)}</small>`:l?`<small>${esc(lib(l,posees(l).length>1?court:undefined))}, ${ago(l.at)}${x.gone?'. Arrachée':''}</small>`:''}
function ligne(x){const c=pick&&x.k!='x',r=`<button class="r" ${c?`data-pk="${esc(x.id)}" aria-pressed="${pick.has(x.id)}"`:`data-id="${esc(x.id)}"`}>${repere(x,{x:x.k=='x'})}<span class="tx"><strong>${esc(x.p)}</strong>${x.k=='x'?'':etiq(state(x))}${x.o?'<small class="of">Panneau officiel</small>':''}${resume(x)}${x.nb&&x.k!='x'&&state(x)!='ok'?`<small>${s_(x.nb,'affiche')} à coller</small>`:''}${x.k=='s'?'<small>Adresse à vérifier sur place</small>':''}${x.note?`<small>${esc(x.note)}</small>`:''}</span>${c?`<span class="co">${ico('check')}</span>`:ico('chevron-right')}</button>`;
 return c||x.k=='x'||R()<3?r:`<div class="sw" data-sw="${esc(x.id)}"><button class="sd" tabindex="-1" aria-hidden="true">Supprimer</button>${r}</div>`}
function listeUI(){$('tv2').hidden=!f.com;$('tv2n').textContent=f.com;const G={};view().forEach(x=>(G[x.c]??=[]).push(x));
 if(peindre($('list'),Object.keys(G).sort((a,b)=>a.localeCompare(b,'fr')).map(c=>`<h2 class="gt">${esc(c)}<span>${G[c].length}</span></h2><div class="groupe">${G[c].map(ligne).join('')}</div>`).join('')||`<p class="vide">${f.et=='old'?'Rien à refaire pour le moment.':f.et=='ok'?"Aucune affiche en place pour l'instant.":f.et=='never'?'Tous les panneaux ont déjà une affiche.':ready?'Aucun panneau trouvé. Essayez un autre mot ou une autre ville.':'Chargement…'}</p>`))sw=null}
$('list').onclick=e=>{const b=e.target.closest('[data-id],[data-pk]');if(b)b.dataset.pk?choose(b.dataset.pk):open(b.dataset.id)};
const clip=async(t,m)=>{try{await navigator.clipboard.writeText(t);say(m)}catch{say('Copie refusée par le navigateur.')}};
// Glisser vers la gauche pour supprimer, comme dans Mail : un peu = bouton, à fond = suppression directe.
const SW=112,setX=(e,x)=>{e.x=x;e.lastElementChild.style.transform=x?`translateX(${x}px)`:'';e.firstElementChild.style.width=-x+'px'};
const shut=()=>{const e=sw;if(!e)return;sw=null;e.classList.remove('drag');setX(e,0);setTimeout(()=>{if(sw!=e)e.classList.remove('on')},260)};
const hush=()=>{mute=true;setTimeout(()=>mute=false,350)};
const swDel=async e=>{const x=all().find(a=>a.id==e.dataset.sw);if(!x)return shut();setX(e,-e.offsetWidth);await new Promise(r=>setTimeout(r,220));if(!await save(x.id,{k:'x',kp:x.k},'Panneau supprimé.'))shut()};
$('list').addEventListener('pointerdown',v=>{const e=v.target.closest('.sw');if(sw&&sw!=e){shut();hush();return}
 if(!e||v.pointerType=='mouse'||!v.isPrimary||v.target.closest('.sd'))return;g={e,x:v.clientX,y:v.clientY,b:e.x||0,t:performance.now(),on:false}});
addEventListener('pointermove',v=>{if(!g||!v.isPrimary)return;const dx=v.clientX-g.x,dy=v.clientY-g.y;
 if(!g.on){if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(dy))return;g.on=true;sw=g.e;g.e.classList.add('on','drag')}
 setX(g.e,Math.min(0,g.b+dx))});
const drop=v=>{if(!g||!v.isPrimary)return;const{e,on,b,x,t}=g;g=null;if(!on){if(b){shut();hush()}return}
 hush();e.classList.remove('drag');const w=e.offsetWidth,vx=(v.clientX-x)/(performance.now()-t);
 if(v.type=='pointerup'&&e.x<-w*.55)swDel(e);else if(e.x<-SW/2||v.type=='pointerup'&&vx<-.4&&e.x<-16)setX(e,-SW);else shut()};
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
$('v-liste').addEventListener('scroll',()=>{if(sw&&!g)shut()},{passive:true});
$('list').addEventListener('click',v=>{if(mute){mute=false;v.stopPropagation();v.preventDefault()}else if(v.target.closest('.sd')){v.stopPropagation();swDel(v.target.closest('.sw'))}},true);

// ---- Carte
function pins(){
 if(!window.L||vue!='carte'&&!large.matches)return;
 if(!map){
  map=L.map('map',{zoomControl:false,center:[48.56,2.22],zoom:11});if(matchMedia('(hover:hover) and (pointer:fine)').matches)L.control.zoom({position:'bottomleft',zoomInTitle:'Zoomer',zoomOutTitle:'Dézoomer'}).addTo(map);
  const ign=(l,t)=>L.tileLayer(`https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${l}&STYLE=normal&FORMAT=image/${t}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`,{maxZoom:19,attribution:'© <a href="https://geoservices.ign.fr/" target="_blank" rel="noopener">IGN</a>'});
  map.F=[ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2','png').addTo(map),ign('ORTHOIMAGERY.ORTHOPHOTOS','jpeg')];
  map.attributionControl.setPrefix(false);const zo=()=>{const z=map.getZoom();$('map').classList.toggle('z13',z>=13&&z<15);$('map').classList.toggle('z15',z>=15)};map.on('zoomend',()=>{zo();pins()});new ResizeObserver(()=>map.invalidateSize()).observe($('map'))}
 map.invalidateSize();
 const V=view(),on={},gr=parVille(V);villes(gr);if(f.com||loupe!=null&&map.getZoom()<=loupe)loupe=null;$('tv').hidden=!f.com&&loupe==null||!!tour&&!pick;
 for(const x of V){if(!x.pos||gr)continue;on[x.id]=1;const s=state(x),num=!pick&&tour?tour.ids.indexOf(x.id)+1:0,ch=!!pick?.has(x.id),loin=!pick&&tour&&!num,nn=ch?true:num&&!isDone(x)?num:0,v=vus(x),sig=[s,flou(x),x.pos,nn,loin,sel==x.id,x.k,x.o,v,v.map(photo)].join();
  if(mk[x.id]&&mk[x.id].sig!=sig){mk[x.id].remove();delete mk[x.id]}
  if(!mk[x.id]){const m=mk[x.id]=L.marker([x.pos[0],x.pos[1]],{icon:L.divIcon({className:'pin'+(sel==x.id?' sel':'')+(loin?' loin':''),iconSize:[90,120],iconAnchor:[45,117],html:`<span class="tp">${repere(x,{n:nn,bord:true,x:x.k=='x'})}</span>`}),title:lab(x),alt:lab(x),riseOnHover:true});
   m.on('click',()=>pick?choose(x.id):open(x.id)).addTo(map);m.sig=sig;m.setZIndexOffset(sel==x.id?2000:nn?500:0)}}
 for(const i in mk)if(!on[i]){mk[i].remove();delete mk[i]}
 line();
 const key=f.com+'|'+f.et;if(fit!==key&&!placing){const B=fit===null&&tour?.geo&&!pick?tour.geo:V.filter(x=>x.pos).map(x=>[x.pos[0],x.pos[1]]);fit=key;cadre(B)}}
// De loin, un rond par commune avec son nombre de panneaux : plus lisible que des panneaux empilés.
let vm=[];
function parVille(V){if(f.com||tour&&!pick||placing||sel||map.getZoom()>=13)return null;const G={};for(const x of V)if(x.pos)(G[x.c]??=[]).push(x);return Object.keys(G).length>1?G:null}
function villes(G){vm.forEach(m=>m.remove());vm=[];if(!G)return;
 const L_=Object.entries(G).map(([c,X])=>{const la=X.reduce((a,x)=>a+x.pos[0],0)/X.length,lo=X.reduce((a,x)=>a+x.pos[1],0)/X.length,q=map.latLngToContainerPoint([la,lo]);return{c,X,la,lo,x:q.x,y:q.y,V:[c]}}).sort((a,b)=>b.X.length-a.X.length);
 const foule=L_.length>20;if(foule)reunir(L_);
 // le nom se met du côté où il ne cache rien
 const pres=Math.min(...L_.flatMap((a,i)=>L_.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y)))),D=foule?24:pres<54?20:28,mots=c=>{const i=c.length>14?c.lastIndexOf('-',Math.ceil(c.length/2)+2):-1;return i>0?[c.slice(0,i+1),c.slice(i+1)]:[c]};
 const cache=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),ronds=L_.map(v=>[v.x-D,v.y-D,v.x+D,v.y+D]);
for(const v of L_){const w=v.w=v.V.length>1?[v.V.length+' villes']:mots(v.c),l=Math.max(...w.map(m=>m.length))*9.4+8,h=w.length*20+2,{x,y}=v,q=D*.72;
  v.P={b:[x-l/2,y+D,x+l/2,y+D+h],h:[x-l/2,y-D-h,x+l/2,y-D],d:[x+D,y-h/2,x+D+l,y+h/2],g:[x-D-l,y-h/2,x-D,y+h/2],bd:[x+q,y+q,x+q+l,y+q+h],bg:[x-q-l,y+q,x-q,y+q+h],hd:[x+q,y-q-h,x+q+l,y-q],hg:[x-q-l,y-q-h,x-q,y-q]};v.k='b'}
 const W_=map.getSize(),gene=(v,k)=>{const R_=v.P[k];return L_.reduce((a,o,i)=>a+(o==v?0:3*cache(R_,ronds[i])+cache(R_,o.P[o.k])),0)+40*Math.max(0,4-R_[0],R_[2]-W_.x+4)};
 for(let t=0;t<4;t++)for(const v of L_)v.k=Object.keys(v.P).reduce((m,k)=>gene(v,k)<gene(v,m)-20?k:m,'b');
 for(const v of L_){const w=v.w,k=v.k,n=v.X.length,ch=pick?v.X.filter(x=>pick.has(x.id)).length:0,fini=v.X.every(x=>state(x)=='ok');
  vm.push(L.marker([v.la,v.lo],{icon:L.divIcon({className:'ville '+(D<28?'petit ':'')+k+(ch?' ch':fini?' fini':''),iconSize:[2*D,2*D],iconAnchor:[D,D],html:`<span class="vrond">${ch?`${ch}/${n}`:n}</span><span class="vnom">${w.map(esc).join('<br>')}</span>`}),title:`${v.V.join(', ')}, ${px(n)}`,alt:`${v.V.join(', ')}, ${px(n)}`,riseOnHover:true}).on('click',()=>{if(v.V.length<2){f.com=v.c;return draw()}
   // plusieurs villes sous le même rond : on s'approche, le bouton « Voir toutes les villes » ramène au départ
   loupe??=map.getZoom();const B=L.latLngBounds(v.X.map(x=>[x.pos[0],x.pos[1]]));const h=$('haut').offsetHeight+90,b=$('bas').offsetHeight+44,z=map.getZoom();map.getBoundsZoom(B,false,L.point(68,h+b))>z?map.fitBounds(B,{paddingTopLeft:[34,h],paddingBottomRight:[34,b],maxZoom:14}):map.setView(B.getCenter(),z+1)}).addTo(map))}}
// Pendant la campagne, les 47 communes ont des panneaux : les ronds qui se toucheraient n'en font qu'un, avec le nombre de villes.
let loupe=null;
function reunir(T){for(;;){let m=66,p=null;for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const d=Math.hypot(T[i].x-T[j].x,T[i].y-T[j].y);if(d<m){m=d;p=[i,j]}}
 if(!p)return;const[i,j]=p,a=T[i],b=T[j],n=a.V.length,k=b.V.length,moy=c=>(a[c]*n+b[c]*k)/(n+k);T[i]={c:a.c,X:[...a.X,...b.X],V:[...a.V,...b.V],la:moy('la'),lo:moy('lo'),x:moy('x'),y:moy('y')};T.splice(j,1)}}
$('tv').onclick=$('tv2').onclick=()=>{f.com='';if(loupe!=null){loupe=null;fit='?'}draw()};
const cadre=B=>{if(map&&B?.length)map.fitBounds(B,{paddingTopLeft:[34,$('haut').offsetHeight+44],paddingBottomRight:[34,$('bas').offsetHeight+44],maxZoom:16})};
function line(){if(!map)return;const k=!pick&&tour?.geo?tour.at+'':'';if(tl&&tl.k!=k){tl.remove();tl=null}if(k&&!tl){tl=L.layerGroup([L.polyline(tour.geo,{color:'#fff',weight:9,opacity:.9,interactive:false}),L.polyline(tour.geo,{color:'#2743B5',weight:5,opacity:.85,interactive:false,dashArray:tour.road?null:'8 10'}),...(tour.start?[L.circleMarker(tour.start,{radius:8,color:'#fff',weight:3,fillColor:'#2743B5',fillOpacity:1,interactive:false})]:[])]).addTo(map);tl.k=k}}
$('fond').onclick=()=>{if(!map)return;const s=!map.hasLayer(map.F[1]);map.removeLayer(map.F[s?0:1]);map.addLayer(map.F[s?1:0]);$('map').classList.toggle('sat',s);$('fond').setAttribute('aria-pressed',s)};
$('near').onclick=()=>{if(!map)return;$('near').classList.add('att');const fin=t=>{$('near').classList.remove('att');if(t)say(t)};
 map.off('locationfound locationerror').on('locationfound',e=>{fin();moiIci(e.latlng);map.setView(e.latlng,15)}).on('locationerror',()=>fin('Position introuvable. Autorisez la position dans les réglages du téléphone, puis réessayez.'));map.locate({enableHighAccuracy:true,timeout:12000})};
// bas de la carte : préparer une tournée, ou le prochain arrêt
// Temps et distance : de chaque arrêt au suivant (tour.et), et ce qu'il reste à faire.
const duree=m=>{m=Math.max(1,Math.round(m));return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')},dist=k=>k.toFixed(k<10?1:0).replace('.',',')+' km';
const troncon=i=>{const e=tour?.et?.[tour.start?i:i-1];return e?`${duree(e[1])} de route, ${dist(e[0])}`:''};
function resteUI(d,x){if(!tour?.road)return'';const L=d&&tour.et?tour.et.slice(Math.max(0,tour.ids.indexOf(x.id)-(tour.start?0:1))):null,k=L?L.reduce((n,e)=>n+e[0],0):tour.km,m=L?L.reduce((n,e)=>n+e[1],0):tour.min;return d&&!L?'':`<p class="bilan">${d?'Il reste':'Trajet :'} <b>${dist(k)}</b>, <b>${duree(m)}</b> de route</p>`}
function basUI(){const T=etapes(),d=T.filter(isDone).length,x=T.find(y=>!isDone(y)),q=x&&enCours();
 peindre($('bas'),pick?'':!tour?`<button class="go" data-t="villes">${ico('route')}Préparer une tournée</button>`:
 x?`<div class="arret">${resteUI(d,x)}<button class="r" data-v="tour">${panneau('never',{n:tour.ids.indexOf(x.id)+1})}<span class="tx"><strong>${esc(x.p)}</strong><small>${d?`${d} sur ${T.length} collé${d>1?'s':''}, prochain arrêt`:`Premier arrêt sur ${T.length}`}${x.nb?', '+s_(x.nb,'affiche'):''}</small></span>${ico('chevron-right')}</button><div class="duo"><a class="go" href="${esc(q?.url||route(x))}" target="_blank" rel="noopener">${ico('navigation')}${ditP(q,q?.sur>1?!q.debut:d)}</a><button class="sec" data-${R()>1?'coller':'id'}="${esc(x.id)}">${R()>1?"J'ai collé":'Voir la fiche'}</button></div></div>`:
 `<div class="arret"><div class="r">${panneau('ok')}<span class="tx"><strong>Tournée finie</strong><small>${px(T.length)} sur ${T.length}</small></span></div><button class="go" data-t="end">Terminer</button></div>`);
 $('v-carte').style.setProperty('--bas',$('bas').offsetHeight+26+'px')}
document.addEventListener('click',e=>{const i=e.target.closest('[data-coller]')?.dataset.coller;if(i)coller(i)});
$('bas').addEventListener('click',e=>{const i=e.target.closest('[data-id]')?.dataset.id;if(i)open(i)});
// placer un panneau à la main. Leaflet ignore un déplacement demandé pendant un zoom : on attend la fin.
const versCarte=()=>{fit=f.com+'|'+f.et;if(ici('carte')!=vue)aller('carte');else if(placing)unplace()};
const vise=(c,z)=>{const v=()=>map.setView(c,z,{animate:false});map._animatingZoom?map.once('zoomend',v):v()};
function place(id){const x=un(id);if(!x)return;versCarte();if(!map)return;placing=id;document.body.classList.add('placer');
 if(x.pos)vise([x.pos[0],x.pos[1]],18);
 else{const B=all().filter(a=>a.c==x.c&&a.pos).map(a=>[a.pos[0],a.pos[1]]);if(B.length)map.fitBounds(B,{maxZoom:15});else geo('',x.c).then(g=>g&&placing==id&&map.setView([g.la,g.lo],14))}
 $('plt').textContent='Déplacez la carte pour mettre le pied du panneau au bon endroit : '+lab(x);$('cross').hidden=$('place').hidden=false}
// Nouveau panneau : la carte s'ouvre sur la position du téléphone (p), ou reste où elle est.
function placeNeuf(p){versCarte();if(!map)return;placing='neuf';document.body.classList.add('placer');if(p){moiIci([p.la,p.lo]);vise([p.la,p.lo],18)}pins();
 $('plt').textContent=!p?'Déplacez et zoomez la carte pour mettre le repère sur le panneau.':p.ac>40?`Position peu précise, à ${Math.round(p.ac/10)*10} m près. Déplacez la carte pour mettre le repère sur le panneau.`:'Le repère est là où vous êtes. Si le panneau est à côté, déplacez la carte.';$('cross').hidden=$('place').hidden=false}
const unplace=()=>{placing=null;document.body.classList.remove('placer');$('cross').hidden=$('place').hidden=true};
$('plno').onclick=unplace;
$('plok').onclick=async()=>{const i=placing,c=map.getCenter();if(i=='neuf')return occupe('plok','Recherche…',async()=>{const q={la:+c.lat.toFixed(6),lo:+c.lng.toFixed(6)},a=await adresse(q);if(placing!='neuf')return;unplace();neuf(q,a)});
 if(await save(i,{la:+c.lat.toFixed(6),lo:+c.lng.toFixed(6),ap:false},'Position enregistrée.')){unplace();draw()}};
// Géocodage officiel (IGN / Base adresse nationale). N'accepte que la bonne commune.
async function geo(p,c){try{const j=await(await fetch('https://data.geopf.fr/geocodage/search?limit=5&q='+encodeURIComponent((p+' '+c+' Essonne').trim()),{signal:AbortSignal.timeout(8000)})).json();
 const f=j.features.find(f=>f.properties.depcode=='91'&&slug(f.properties.city||'')==slug(c)&&(!p||f.properties.score>.55&&f.properties.type!='municipality'));
 return f?{la:f.geometry.coordinates[1],lo:f.geometry.coordinates[0],ap:f.properties.type!='housenumber'}:null}catch{return null}}
// L'inverse : l'adresse la plus proche d'un point.
async function adresse(q){try{const j=await(await fetch(`https://data.geopf.fr/geocodage/reverse?limit=1&lat=${q.la}&lon=${q.lo}`,{signal:AbortSignal.timeout(6000)})).json(),a=j.features[0]?.properties;if(!a?.city)return null;
 const no=a.type=='housenumber',p=String(a.name||'').replace(/^(\d\S*(?: (?:bis|ter|quater))?) (\p{Lu})/u,(m,n,l)=>n+' '+l.toLowerCase());return{p:no&&a.distance>30?'Près du '+p:a.type=='municipality'?'':p,c:COM.find(c=>slug(c)==slug(a.city))||'',v:String(a.city)}}catch{return null}}
// Position fraîche : on laisse quelques secondes au téléphone pour l'affiner.
const position=()=>new Promise(r=>{const G=navigator.geolocation;if(!G)return r({e:2});let b=null,t,w,ok=false;const fin=e=>{if(ok)return;ok=true;clearTimeout(t);G.clearWatch(w);r(b||{e})};
 w=G.watchPosition(({coords:c})=>{if(!b)t=setTimeout(fin,5000);if(!b||c.accuracy<b.ac)b={la:c.latitude,lo:c.longitude,ac:c.accuracy};if(c.accuracy<=15)fin()},e=>fin(e.code),{enableHighAccuracy:true,timeout:15000,maximumAge:0})});
const moiIci=q=>{if(me)me.setLatLng(q);else me=L.circleMarker(q,{radius:9,color:'#fff',weight:3,fillColor:'#1A73E8',fillOpacity:1}).addTo(map)};
let cherche=false;
async function ajouterIci(){if(cherche||placing||R()<3)return;if(!ready)return say('Chargement en cours. Réessayez dans un instant.');tait();cherche=true;$('ici').classList.add('att');
 try{const p=await position();if(document.querySelector('dialog[open]')||pick||document.body.classList.contains('out'))return;
  if(p.e)return say(p.e==1?'Position refusée. Autorisez-la dans les réglages du téléphone, ou placez le panneau vous-même.':'Position introuvable. Réessayez dehors, ou placez le panneau vous-même.',()=>{tait();placeNeuf()},'Placer');placeNeuf(p)}
 finally{cherche=false;$('ici').classList.remove('att')}}
$('ici').onclick=ajouterIci;$('edi0').onclick=()=>{$('ed').close();ajouterIci()};

// ---- Fiche d'un panneau
function open(id){const x=un(id);if(!x)return;cur=id;fiche();if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0;sel=id;pins();
 
 if(vue=='carte'&&x.pos&&map&&!large.matches){document.body.classList.add('vise');avant??=[map.getCenter(),map.getZoom()];const p=map.latLngToContainerPoint([x.pos[0],x.pos[1]]),h=innerHeight-$('dlg').offsetHeight;map.panBy([p.x-innerWidth/2,p.y-Math.max(74,h*.62)],{animate:true})}}
let avant=null; // vue de la carte avant l'ouverture d'une fiche
function fiche(){const x=un(cur);if(!x)return;const G=R(),s=state(x),l=x.h[0],del=x.k=='x',v=vus(x),pl=l&&combien(l)>1?'s':'',tot=x.o&&campagne()=='avant',colle=G>1&&!del&&!tot;
 const inf=[x.k=='s'?'Adresse à vérifier sur place : la mairie ne l’a pas confirmée.':'',!x.pos?'Pas encore placé sur la carte.':x.pos[2]?'Placé à peu près sur la carte : regardez aux alentours.':''].filter(Boolean).join(' ');
 $('fi').innerHTML=fr(`<div class="ft"><div><h2 id="fit">${esc(x.p)}</h2><p>${esc(x.c)}</p>${x.o?'<p class="of">Panneau officiel</p>':''}</div></div>
 ${del?'<div class="vu"><p><b>Panneau supprimé</b></p></div>':`<div class="vu ${s}">${v.length?paire(v):''}<p>${etiq(s)}${x.cv?`<b>${esc(x.cv.p)}</b>${l?'A recouvert votre affiche':'Affiche d’un autre'}, ${ago(x.cv.at)}.${l?`<br>Dessous : ${esc(lib(l))}, collée${pl} ${ago(l.at)}${par(l)}.`:''}`:l?`<b>${esc(lib(l))}</b>${x.gone?pl?'Arrachées. Elles avaient été collées':'Arrachée. Elle avait été collée':'Collée'+pl} ${ago(l.at)}${par(l)}.`:''}<span id="nbp"></span></p></div>${colle&&(l||x.cv)?`<button class="ret" data-a="ret">${ico('trash-2')}${pl&&!x.cv?'Retirer ces affiches':'Retirer cette affiche'}</button>`:''}`}
 ${tot&&!del?`<p class="fe">Ce panneau sera installé pour la campagne. Vous pourrez y coller à partir du <b>${jour(CAMP.d+'T12:00')}</b>.</p>`:x.o&&!del?`<p class="fe">Collez seulement sur l'emplacement de votre candidat${regl.num?` : c'est le <b>n° ${esc(regl.num)}</b>`:''}. Les autres sont interdits.</p>`:''}${inf||x.note?`<p class="fe">${esc(inf)}${inf&&x.note?'<br>':''}${esc(x.note)}</p>`:''}${remOf(x.id).map(m=>`<p class="fe"><b>Remarque${par(m)} :</b> ${esc(m.t)}</p>`).join('')}${x.ph&&!del?`<button type="button" class="lieu" data-a="lieu" aria-label="Agrandir la photo de l'endroit">${vueLieu(x.ph)}<span>${ico('image')}L'endroit</span></button>`:''}
 <div class="acs"><a class="ac" href="${esc(route(x))}" target="_blank" rel="noopener">${ico('navigation')}Y aller</a>${colle&&(l||!x.o)?`<button class="ac" data-a="sig">${ico('flag')}${l?'Arrachée ou recouverte':'Un autre parti a collé'}</button>`:''}${G>2&&!del?`<button class="ac" data-a="mod">${ico('pencil')}Modifier le panneau</button>`:''}${G>1&&!del&&!x.ph?`<label class="ac fichier">${ico('camera')}Ajouter une photo de l'endroit<input type="file" accept="image/*" data-photo></label>`:''}</div>
 ${del?(G>2?'<button class="go" data-a="rest">Remettre ce panneau</button>':''):''}
 ${del?'':G>1?`<div class="nb"><span id="nbt">Nombre d'affiches sur ce panneau</span><button type="button" class="rond" data-a="moins" aria-label="Une affiche de moins">−</button><output id="nbv" aria-labelledby="nbt"></output><button type="button" class="rond" data-a="plus" aria-label="Une affiche de plus">+</button></div>`:x.nb?`<div class="nb"><span>Nombre d'affiches sur ce panneau</span><b>${x.nb}</b></div>`:''}
 ${x.hist.length?`<div class="hist"><h3>Derniers collages</h3><ul>${x.hist.slice(0,5).map(h=>`<li>${esc(lib(h))}<small>${esc(when(h.at))}${par(h)}${h.r?', retirée':''}</small></li>`).join('')}</ul>${!del&&x.hist[0].r&&(G>2||G>1&&x.hist[0].by==moi?.id)?`<button class="lien" data-a="un">${ico('undo-2')}Effacer « ${esc(lib(x.hist[0],court))} » de cette liste</button>`:''}</div>`:''}
 ${colle?`<div class="bas"><button class="go" data-a="coller">${ico('check')}J'ai collé ici</button></div>`:''}`);nbUI();if(x.ph&&!del)chargeLieu(x.ph,()=>cur==x.id&&un(x.id)?.ph==x.ph&&$('fi').querySelector('.lieu .vl')?.replaceWith(enNoeud(vueLieu(x.ph))))}
// Nombre d'affiches à prévoir : l'écran suit le doigt, l'enregistrement part une fois le nombre choisi.
let nbT=null;
function nbUI(){const o=$('nbv'),x=un(cur),n=$('nbp');if(n&&x)n.textContent=x.nb&&state(x)!='ok'?`${s_(x.nb,'affiche')} à coller.`:'';if(!o||!x)return;o.textContent=x.nb||'?';$('fi').querySelector('[data-a=moins]').disabled=!x.nb;$('fi').querySelector('[data-a=plus]').disabled=x.nb>98}
function nombre(x,d,apres=nbUI){const v=Math.max(0,Math.min(99,x.nb+d));if(v==x.nb||!ready)return;if(nbT?.id!=x.id){nbSave();nbT={id:x.id,av:x.nb}}
 clearTimeout(nbT.tm);poser(docs,x.id,{...docs[x.id],nb:v||null});apres();nbT.tm=setTimeout(nbSave,900)}
async function nbSave(){const t=nbT;if(!t)return;nbT=null;clearTimeout(t.tm);const v=un(t.id)?.nb||0;if(v==t.av)return;
 const z=await put('panels/'+t.id,{nb:v||null}),nb=nbT?.id==t.id?docs[t.id]?.nb:z?z.doc?.nb:t.av||null;poser(docs,t.id,{...(z?z.doc:docs[t.id]),nb});draw();if(cur==t.id)nbUI();if($('em').open)emMaj();if($('co').open)coUI()}
for(const d of['dlg','em','co'])$(d).addEventListener('close',nbSave);document.addEventListener('visibilitychange',()=>{if(document.hidden)nbSave()});
$('fi').onclick=async e=>{const a=e.target.closest('[data-a]')?.dataset.a,id=cur,x=un(id);if(!a||!x)return;
 if(a=='oter'){ote=true;tous=false;grille()}if(a=='otfin'){ote=false;grille();tait()}
 if(a=='coller'){$('dlg').close();coller(id)}
 if(a=='lieu')voirLieu(id);
 if(a=='moins'||a=='plus')nombre(x,a=='plus'?1:-1);
 if(a=='mod'){$('dlg').close();edite(id)}
 if(a=='rest')save(id,{k:docs[id]?.kp||'m'},'Panneau remis en place.');
 if(a=='sig'){$('dlg').close();signale(id)}
 if(a=='ret'){$('dlg').close();confirme(!x.cv&&combien(x.h[0])>1?'Retirer ces affiches ?':'Retirer cette affiche ?',(x.cv?x.cv.p:lib(x.h[0]))+'. '+lab(x),'Le panneau redevient vide, à coller.','Retirer',async()=>{const z=await ecrire('app_vider',{panneau:id});if(z)fait(id,z.doc,'Affiche retirée.',()=>ecrire('app_vider',{panneau:id,remettre:true}))})}
 if(a=='un'){const quand=x.hist[0].at,z=await ecrire('app_retirer',{panneau:id,quand});if(z)fait(id,z.doc,'Ligne effacée.',()=>ecrire('app_retirer',{panneau:id,quand,remettre:true}))}};
// ---- « J'ai collé » : on touche les affiches une par une, jusqu'à remplir le panneau
let coi=null,coL=[],tous=false,ote=false; // panneau ; affiches posées, dans l'ordre ; tous les partis ouverts ; on enlève des affiches proposées
const CACHE=()=>lit('affcache',[]); // affiches que cette personne ne veut plus voir proposées, sur ce téléphone seulement
// plus : une affiche qu'on vient d'ajouter en photo depuis cette feuille
function coller(id,plus){const x=un(id);if(!x||R()<2)return;if(!plus||coi!=id)coL=x.o&&affOff()?Array(x.nb).fill(affOff()):[];coi=id;ote=false;if(plus&&(!x.nb||coL.length<x.nb))coL.push(plus);
 const H=CACHE();tous=!enPhoto().some(p=>!H.includes(p))&&!recentes().length;$('cop').textContent=lab(x);$('fd').value='';$('fdl').hidden=true;$('fdb').hidden=false;coUI();$('co').showModal();$('co').scrollTop=0}
const recentes=()=>{const H=CACHE(),N=enPhoto();return lit('affrec',[]).filter(p=>PN[p]&&!H.includes(p)&&!off(p)&&!N.includes(p)).slice(0,3)};
const tuileC=p=>{const n=coL.filter(q=>q==p).length;return`<button type="button" class="tu${n?' pris':''}" data-co="${esc(p)}" aria-label="Ajouter ${esc(p)}${n?`, déjà ${n}`:''}">${affiche(p)}${n?`<span class="qt">${n}</span>`:''}<b>${esc(p)}</b></button>`};
function coUI(){const x=un(coi);if(!x)return;const nb=x.nb,k=coL.length,r=nb-k,plein=nb&&r<1;
 peindre($('cos'),`<div class="places${Math.max(nb,k)>8?' pt':''}">${coL.map((p,i)=>`<button type="button" data-ot="${i}" aria-label="Enlever ${esc(p)}">${affiche(p)}</button>`).join('')}${'<i></i>'.repeat(nb?Math.max(0,r):1)}</div>
 <p>${nb?`<b>${k} sur ${nb}.</b> ${plein?"C'est complet.":k?`Encore ${s_(r,'affiche')}.`:nb>1?'Touchez chaque affiche que vous avez collée.':"Touchez l'affiche que vous avez collée."}`:k?`<b>${s_(k,'affiche')}.</b> Touchez-en une autre, ou validez.`:'Touchez chaque affiche que vous avez collée.'}${k?'<small>Pour en enlever une, touchez-la ici.</small>':''}</p>`);$('cotm').hidden=!(k&&nb&&r>1);
 grille(x);$('cnv').textContent=nb||'?';$('cnm').disabled=!nb||nb<=Math.max(1,k);$('cnq').disabled=nb>98;
 $('paste').disabled=!k||!!nb&&r>0;$('paste').textContent=!k?nb>1?'Choisissez les affiches':'Choisissez une affiche':nb&&r>0?`Encore ${s_(r,'affiche')}`:'Valider';$('cod').hidden=!k||!nb||r<1;$('cod').textContent=`Je n'en ai collé que ${k}`}
function grille(x){if(x.o&&affOff())return peindre($('gaf'),`<div class="tus">${tuileC(affOff())}</div>`);
 const H=CACHE(),N=enPhoto().filter(p=>!H.includes(p)),a=[...N,...recentes()],b=[...enPhoto().filter(p=>H.includes(p)),...choix()].filter((p,i,L)=>!a.includes(p)&&L.indexOf(p)==i);
 if(!a.length)ote=false;$('co').classList.toggle('ote',ote);
 peindre($('gaf'),ote?`<p class="doux">Touchez l'affiche à enlever de la liste.</p><div class="tus">${a.map(m=>`<button type="button" class="tu ot" data-ote="${esc(m)}" aria-label="Enlever ${esc(m)}">${affiche(m)}<span class="co">${ico('x')}</span><b>${esc(m)}</b></button>`).join('')}</div><button type="button" class="sec" data-g="otfin">Terminé</button>`:
 `<div class="tus">${a.map(tuileC).join('')}${R()>2?`<button type="button" class="tu" data-g="neuf"><span class="vi">${ico('camera')}</span><b>Mon affiche en photo</b></button>`:''}${tous?'':`<button type="button" class="tu" data-g="tous"><span class="vi">${ico('layout-grid')}</span><b>Tous les partis</b></button>`}</div>${tous?`<h3 class="st">Tous les partis</h3><div class="tus">${b.map(tuileC).join('')}</div>`:''}${a.length?`<button type="button" class="lien" data-g="oter">Enlever une affiche de la liste</button>`:''}`)}
$('cos').onclick=e=>{const i=e.target.closest('[data-ot]')?.dataset.ot;if(i!==undefined)coL.splice(+i,1);else return;coUI()};
$('cotm').onclick=()=>{const x=un(coi),p=coL[coL.length-1];while(x&&coL.length<x.nb)coL.push(p);coUI()};
$('gaf').onclick=e=>{const d=e.target.closest('[data-co],[data-ote],[data-g]')?.dataset,x=un(coi);if(!d||!x)return;if(d.ote)return oter(d.ote);
 if(d.co){if(x.nb&&coL.length>=x.nb){if(x.nb>1)return say('Le panneau est complet. Pour changer, touchez une affiche tout en haut.');coL=[]}if(!coL.includes(d.co)&&new Set(coL).size>9)return say('10 affiches différentes au maximum.');coL.push(d.co);tait();return coUI()}
 if(d.g=='neuf'){$('co').close();return editeAff(null,coi)}
 ote=d.g=='oter';if(d.g=='otfin')tait();if(ote)tous=false;if(d.g=='tous')tous=true;coUI();if(d.g=='tous')$('gaf').querySelector('.st').scrollIntoView({block:'center',behavior:'smooth'})};
// Enlever une affiche des propositions : rien n'est effacé, elle reste dans « Tous les partis ».
function oter(m){const av={affcache:CACHE(),affrec:lit('affrec',[])};pose('affcache',[...new Set([...av.affcache,m])]);pose('affrec',av.affrec.filter(p=>p!=m));coUI();if(!ote){tous=true;coUI()}
 say(`${m} enlevé de la liste.`,()=>{for(const k in av)pose(k,av[k]);tous=false;coUI();tait()})}
for(const[i,d]of[['cnm',-1],['cnq',1]])$(i).onclick=()=>{const x=un(coi);if(x)nombre(x,x.nb?d:Math.max(1,coL.length),coUI)};
$('fdb').onclick=()=>{$('fdl').hidden=false;$('fdb').hidden=true;$('fd').focus()};
$('paste').onclick=()=>envoie('paste');$('cod').onclick=()=>envoie('cod');
async function envoie(bouton){const id=coi,x=un(id),L=coL,v=$('fd').value,at=v?new Date(v).getTime():null;if(!x||!L.length)return;if(at>Date.now()+6e4)return say('Cette date est dans le futur.');
 const C={};for(const p of L)C[p]=(C[p]||0)+1;const m=Object.keys(C).reduce((a,p)=>C[p]>C[a]?p:a);
 await occupe(bouton,'Enregistrement…',async()=>{const av=(docs[id]?.h||[]).map(h=>h.at),z=await ecrire('app_coller',{panneau:id,affiche:m,quand:at,...(L.length>1?{affiches:C}:{})});if(!z)return;
  // nombre jamais indiqué : ce qu'on vient de coller le donne
  let doc=z.doc;if(!x.nb){const y=await put('panels/'+id,{nb:L.length});if(y)doc=y.doc}
  if(!(x.o&&affOff())){pose('affcache',CACHE().filter(p=>!C[p]));pose('affrec',[...Object.keys(C).filter(p=>PN[p]),...lit('affrec',[]).filter(p=>!C[p])].slice(0,3))}
  const q=doc.h.find(h=>h.by==moi.id&&!av.includes(h.at))?.at;fait(id,doc,()=>'Collage enregistré.'+(finPartie(id)||encore(at)),()=>ecrire('app_retirer',{panneau:id,quand:q}))})}
// ---- Photo de l'endroit : pour reconnaître où est le panneau. On ne garde pas qui l'a prise.
// Elle ne se télécharge que si on la regarde, puis reste sur le téléphone (cache « lieux »), même sans réseau.
const vueLieu=i=>imgs[i]?`<img class="vl" src="${esc(imgs[i])}" alt="">`:'<span class="vl att"></span>',enNoeud=h=>{const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild};
const boite=()=>caches.open('lieux').catch(()=>null);
async function chargeLieu(i,fini){if(!imgs[i])try{const c=await boite(),r=await c?.match('/lieu/'+i);let d=r?await r.text():'';if(!d){d=(await api('app_images',{ids:[i]}))[i];if(!d)return;c?.put('/lieu/'+i,new Response(d)).catch(()=>{})}imgs[i]??=enUrl(d)}catch{return}fini()}
let lid=null;
function voirLieu(id){const x=un(id);if(!x?.ph)return;lid=id;$('lip').textContent=lab(x);$('lic').innerHTML=vueLieu(x.ph);$('lia').hidden=R()<2||x.k=='x';if(!$('lieu').open)$('lieu').showModal();chargeLieu(x.ph,()=>{if(lid==id&&un(id)?.ph==x.ph)$('lic').innerHTML=vueLieu(x.ph)})}
document.addEventListener('click',e=>{const i=e.target.closest('[data-lieu]')?.dataset.lieu;if(i)voirLieu(i)});
document.addEventListener('change',async e=>{const c=e.target;if(!c.matches('[data-photo]'))return;const fic=c.files[0],id=c.closest('#lieu')?lid:cur,av=un(id)?.ph;c.value='';if(!fic||!id)return;say('Envoi de la photo…');
 let u;try{u=await reduire(fic,true)}catch{return say("Cette photo ne s'ouvre pas. Essayez avec une capture d'écran.")}
 const z=await ecrire('app_photo_lieu',{panneau:id,image:u});if(!z)return;if(z.doc?.ph){imgs[z.doc.ph]=enUrl(u);boite().then(b=>b?.put('/lieu/'+z.doc.ph,new Response(u))).catch(()=>{})}
 poser(docs,id,z.doc);draw();if(cur==id)fiche();if($('lieu').open)voirLieu(id);
 say(av?'Photo changée.':'Photo ajoutée. Merci !',()=>photoLieu(id,av))});
// Remettre l'ancienne photo, ou l'enlever s'il n'y en avait pas.
async function photoLieu(id,av){const z=await ecrire('app_photo_lieu',{panneau:id,...(av?{remettre:av}:{})});if(!z)return;poser(docs,id,z.doc);draw();tait();if(cur==id)fiche();if($('lieu').open)av?voirLieu(id):$('lieu').close()}
$('lis').onclick=()=>{const id=lid,x=un(id);if(!x)return;$('lieu').close();confirme('Supprimer cette photo ?',lab(x),'Plus personne ne la verra.','Supprimer',async()=>{const z=await ecrire('app_photo_lieu',{panneau:id});if(!z)return;poser(docs,id,z.doc);draw();if(cur==id)fiche();say('Photo supprimée.',()=>photoLieu(id,x.ph))})};
// Signaler : arrachée, recouverte par un autre parti, ou de nouveau en place
let sid=null;
function signale(id){const x=un(id);if(!x)return;sid=id;$('sg0p').textContent=lab(x);const l=x.h.length;
 $('sgc').innerHTML=`${l&&(x.cv||x.gone)?`<button class="go" data-g="ok">${ico('check')}Mon affiche est bien là</button>`:''}${x.cv&&!l?`<button class="sec" data-g="rien">Plus rien dessus</button>`:''}${l&&!x.gone?`<button class="sec" data-g="vide">${ico('file-x-2')}Arrachée, il n'y a plus rien</button>`:''}
 <h3 class="st">${l?'Recouverte par un autre parti ? Touchez-le':"L'affiche d'un parti ? Touchez-le"}</h3><div class="tus">${PA.map(p=>`<button class="tu" data-c="${esc(p.nom)}">${affiche(p.nom)}<b>${esc(p.nom)}</b></button>`).join('')}</div>`;$('sg0').showModal();$('sg0').scrollTop=0}
$('sgc').onclick=async e=>{const b=e.target.closest('[data-g],[data-c]');if(!b)return;const id=sid,x=un(id),d=b.dataset,z=await(d.c?ecrire('app_couvrir',{panneau:id,affiche:d.c}):d.g=='rien'?ecrire('app_couvrir',{panneau:id,affiche:null}):ecrire('app_abimee',{panneau:id,oui:d.g=='vide'}));if(!z)return;
 fait(id,z.doc,d.c?`${x.h.length?'Recouverte par':'Affiche vue :'} ${d.c}.`:d.g=='vide'?'Affiche signalée arrachée.':d.g=='ok'?'Affiche de nouveau en place.':'Signalement retiré.',()=>x.cv?ecrire('app_couvrir',{panneau:id,affiche:x.cv.p}):x.h.length?ecrire('app_abimee',{panneau:id,oui:x.gone}):ecrire('app_couvrir',{panneau:id,affiche:null}))};

// ---- Ajouter ou modifier un panneau
let edi=null,ng=null; // panneau modifié ou « new » ; position du nouveau panneau s'il vient de la carte
$('nc').innerHTML=`<option value="">Choisissez la ville</option>${COM.map(c=>`<option>${esc(c)}</option>`).join('')}`;
function edite(id){const x=id&&un(id);edi=x?id:'new';ng=null;$('edt').textContent=x?'Modifier le panneau':'Nouveau panneau';$('edp').textContent=x?lab(x):'';$('eda').hidden=!x;$('fkl').hidden=!!x?.o;$('edi0').hidden=!!x;$('fk').value=x&&!x.o?x.k:'m';$('fo').value=x?x.note:'';$('fnb').value=x?.nb||'';$('na').value=x?x.p:'';$('nc').value=x?x.c:f.com;$('edv').hidden=true;$('sv').textContent=x?'Enregistrer':'Ajouter ce panneau';fnbUI();$('ed').showModal();$('ed').scrollTop=0}
// Devant le panneau : la position est connue, il reste à dire combien d'affiches il faut.
const metres=(x,q)=>km([x.pos[0],x.pos[1]],[q.la,q.lo])*1000;
function neuf(q,a){edite();ng=q;$('edp').textContent='Placé sur la carte.';$('fkl').hidden=$('edi0').hidden=true;$('na').value=a?.p||'';$('nc').value=a?.c||'';fnbUI();
 // le même panneau est peut-être déjà noté : positions précises à 40 m, approximatives à 150 m
 const pr=all().filter(x=>x.pos&&x.k!='x'&&!x.o).map(x=>[metres(x,q),x]).filter(([m,x])=>m<=(x.pos[2]?150:40)).sort((a,b)=>a[0]-b[0])[0];
 const h=pr?`<b>Déjà sur la carte, tout près :</b> ${esc(lab(pr[1]))}.<button type="button" class="mini" data-deja="${esc(pr[1].id)}">C'est ce panneau</button>`:a&&!a.c?`<b>Vous êtes à ${esc(a.v)}</b>, hors des ${COM.length} communes suivies. Si c'est une erreur, choisissez la ville.`:!a?"Adresse introuvable. Écrivez l'adresse ou un repère.":'';
 $('edv').innerHTML=fr(h);$('edv').hidden=!h}
$('edv').onclick=e=>{const i=e.target.closest('[data-deja]')?.dataset.deja,x=i&&un(i),q=ng;if(!x)return;if(x.pos?.[2]&&q)return save(i,{la:q.la,lo:q.lo,ap:false},'Position corrigée.');$('ed').close();open(i)};
function fnbUI(){const v=parseInt($('fnb').value)||0;$('fnm').disabled=v<1;$('fnq').disabled=v>98;$('fnh').textContent=ng?"À remplir : combien d'affiches faut-il pour ce panneau ?":v?'':'Laissez vide si vous ne savez pas.'}
$('fnb').oninput=fnbUI;for(const[i,d]of[['fnm',-1],['fnq',1]])$(i).onclick=()=>{$('fnb').value=Math.max(0,Math.min(99,(parseInt($('fnb').value)||0)+d))||'';fnbUI()};
$('new').onclick=()=>edite();
$('edf').onsubmit=async e=>{e.preventDefault();const k=edi!='new'&&un(edi)?.o?'o':$('fk').value,note=$('fo').value.trim(),nb=Math.min(99,Math.max(0,parseInt($('fnb').value)||0))||null;
 const p=$('na').value.replace(/[\s|]+/g,' ').trim(),c=$('nc').value,q=ng,x=edi!='new'&&un(edi);
 if(x){if(!p){$('na').focus();return say("Indiquez l'adresse du panneau.")}const v=c||x.c;if(p==x.p&&v==x.c)return save(x.id,{k,note,nb},'Fiche enregistrée.');
  // adresse corrigée : le repère ne bouge que s'il était absent ou approximatif
  return occupe('sv','Enregistrement…',async()=>{const g=!x.pos||x.pos[2]?await geo(p,v):null;await save(x.id,{c:v,p,k,note,nb,...(g&&(!x.pos||!g.ap)?g:{})},'Adresse corrigée.')})}
 if(!c){$('nc').focus();return say('Choisissez la ville.')}if(!p){$('na').focus();return say("Indiquez l'adresse du panneau.")}
 if(q){if(!nb){$('fnl').scrollIntoView({block:'center',behavior:'smooth'});return say("Indiquez le nombre d'affiches avec le bouton\u00a0+.")}
  return occupe('sv','Enregistrement…',async()=>{f.com=f.et='';fit='|';await save('p-'+nid(),{c,p,k:'v',note,nb,h:[],...q,ap:false},'Panneau ajouté sur la carte.')})}
 await occupe('sv','Recherche de l’adresse…',async()=>{const g=await geo(p,c);if(edi!='new'||!$('ed').open)return;await save('p-'+nid(),{c,p,k,note,nb,h:[],...(g||{})},g?(g.ap?'Panneau ajouté, position approximative.':'Panneau ajouté sur la carte.'):'Panneau ajouté. Adresse introuvable : ouvrez sa fiche, puis Modifier, pour le placer.')})};
$('pl2').onclick=()=>{$('ed').close();place(edi)};
$('dl').onclick=()=>{const x=un(edi);$('ed').close();if(x)confirme('Supprimer ce panneau ?',lab(x),'Il disparaît de la carte et de la liste. Vous pourrez le retrouver dans la liste, avec le filtre « Supprimés ».','Supprimer',()=>save(x.id,{k:'x',kp:x.k},'Panneau supprimé.'))};
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// ---- Messages, confirmations, feuilles
// Le message se met dans la feuille du dessus, sinon on ne pourrait pas toucher « Annuler ».
const dessus=()=>$('lieu').open?$('lieu'):document.querySelector('dialog[open]')||document.body;
function say(t,u,l='Annuler'){dessus().append($('toast'));$('tt').textContent=fr(t);undo=u;$('tu').hidden=!u;$('tu').textContent=l;$('toast').hidden=false;clearTimeout(tm);tm=setTimeout(tait,l!='Annuler'?25000:u?8000:5000)}
const tait=()=>{$('toast').hidden=true};
$('tu').onclick=()=>undo&&undo();$('toast').onclick=e=>{if(!e.target.closest('button'))tait()};
let did=null;
function confirme(t,p,s,b,fn){$('cft').textContent=fr(t);$('cfp').textContent=p;$('cfs').textContent=fr(s);$('cfy').textContent=b;did=fn;$('cf').showModal()}
$('cfn').onclick=()=>$('cf').close();$('cfy').onclick=()=>{const fn=did;did=null;$('cf').close();fn?.()};
const occupe=async(b,t,fn)=>{const h=$(b).innerHTML;$(b).disabled=true;$(b).textContent=t;try{await fn()}finally{if($(b)){$(b).disabled=false;$(b).innerHTML=h}}};
document.querySelectorAll('dialog').forEach(d=>{let y=null,dy=0;
 d.addEventListener('close',()=>{d.style.translate='';if(d.contains($('toast')))dessus().append($('toast'));if(d.id=='dlg'){cur=null;sel=null;document.body.classList.remove('vise');pins();setTimeout(()=>{if(avant&&!$('dlg').open){if(map&&map.getZoom()==avant[1]&&!placing)map.panTo(avant[0]);avant=null}},0)}if(d.id=='ac')$('ao').value=$('an').value='';if(d.id=='lk')$('ivu').value=''});
 d.addEventListener('click',e=>{if(e.target.closest('[data-fermer]'))return d.close();if(e.target==d&&d.classList.contains('feuille')){const r=d.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)d.close()}});
 // tirer la feuille vers le bas pour la fermer
 d.addEventListener('pointerdown',e=>{if(large.matches||!e.isPrimary||!e.target.closest('.poignee,.tf,.ft')||e.target.closest('button,a'))return;y=e.clientY;dy=0;d.style.transition='none'});
 d.addEventListener('pointermove',e=>{if(y===null)return;dy=Math.max(0,e.clientY-y);d.style.translate=`0 ${dy}px`});
 const fin=e=>{if(y===null)return;y=null;d.style.transition='';if(e.type=='pointerup'&&dy>90)d.close();else d.style.translate=''};d.addEventListener('pointerup',fin);d.addEventListener('pointercancel',fin)});

// ---- Réseau
const SB='https://rfajeswrceyvcwgwyegd.supabase.co',KEY='sb_publishable_RCeoalItQlWLTk18VrN4Og__cm1iiuK';
async function http(m,p,b,t){const c=new AbortController(),w=setTimeout(()=>c.abort(),15000);
 try{const x=await fetch(SB+p,{method:m,headers:{apikey:KEY,'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:b===undefined?undefined:JSON.stringify(b),signal:c.signal});
  const z=await x.text();let j=null;try{j=z?JSON.parse(z):null}catch{}
  if(x.ok)return j;const e=new Error(j?.message||j?.msg||x.status);e.s=x.status;e.c=String(j?.error_code||j?.code||'');throw e}finally{clearTimeout(w)}}
// ---- Session : jeton d'accès d'une heure, renouvelé tout seul. Un verrou évite que deux onglets le renouvellent en même temps.
const lireS=()=>{try{const v=JSON.parse(localStorage.getItem('affsess')||'null');return v?.r?v:null}catch{return S}};
const garder=v=>{S=v;try{v?localStorage.setItem('affsess',JSON.stringify(v)):localStorage.removeItem('affsess')}catch{}};
const sess=j=>({a:j.access_token,r:j.refresh_token,x:Date.now()+j.expires_in*1000});
const MEL=i=>i+'@panneau-affichage.invalid',connecter=(i,p)=>http('POST','/auth/v1/token?grant_type=password',{email:MEL(i),password:p}).then(sess);
const frais=v=>v.x-Date.now()>6e4;let rf=null;
function jeton(mort){if(S&&!mort&&frais(S))return Promise.resolve(S.a);
 return rf??=(async()=>{const go=async()=>{const v=lireS()||S,fin=()=>Object.assign(new Error('session'),{out:true});if(!v)throw fin();if(v.a!=mort&&frais(v)){S=v;return v.a}
   try{const w=sess(await http('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:v.r}));garder(w);return w.a}
   catch(e){throw e.s>=400&&e.s<500&&e.s!=429?fin():e}};
  return navigator.locks?navigator.locks.request('affsess',go):go()})().finally(()=>rf=null)}
async function api(f,a={}){const go=t=>http('POST','/rest/v1/rpc/'+(ESSAI?'essai_':'')+f,a,t);
 try{const t=await jeton();try{return await go(t)}catch(e){if(e.s!=401||e.c.startsWith('PT'))throw e;return await go(await jeton(t))}}
 catch(e){if(S&&(e.out||e.c=='PT401')){e.out=true;partir('Vous êtes déconnecté. Reconnectez-vous. Si ça ne marche plus, demandez à votre administrateur.')}throw e}}
const rate=e=>{if(e.out)return;say(e.c?.startsWith('PT')?e.message:'Non enregistré. Vérifiez la connexion et réessayez.');if(e.c=='PT403')load()};
// Écriture. Renvoie {doc} (la fiche telle que la base l'a gardée) ou false.
async function ecrire(fn,a){n++;if(!ready){say("Chargement en cours : rien n'a été enregistré.");return false}
 try{const doc=await api(fn,a);n++;return{doc}}catch(e){rate(e);return false}}
const put=(path,data)=>ecrire('app_ecrire',{chemin:path,data:data||null});
const poser=(o,i,d)=>{d?o[i]=d:delete o[i]};
// On n'envoie que ce qui change : deux personnes peuvent modifier le même panneau.
async function save(id,ch,t){const old=docs[id],p='panels/'+id,z=await put(p,ch);if(!z)return false;
 const inv=old||!id.startsWith('p-')?Object.fromEntries(Object.keys(ch).map(k=>[k,old?.[k]??null])):null;
 fait(id,z.doc,t,()=>put(p,inv));return true}
function fait(id,doc,t,annule){poser(docs,id,doc);document.querySelectorAll('dialog[open]').forEach(d=>d.close());draw();say(typeof t=='function'?t():t,async()=>{const z=await annule();if(z){poser(docs,id,z.doc);draw();tait()}})}

// ---- Tournée : choix des panneaux, ordre le plus court, liens Google Maps
const etapes=()=>{if(!tour)return[];const M=byId();return tour.ids.map(i=>M[i]).filter(x=>x&&x.k!='x')},pt=x=>x[0]+','+x[1];
$('pback').checked=lit('affback',1)!=0;$('pback').onchange=()=>pose('affback',$('pback').checked?1:0);
function tourUI(){const Z=$('v-tour');
 if(!tour){peindre(Z,`<header class="tete"><h1>Tournée</h1></header><div class="depart">
 <svg class="dessin" viewBox="0 0 300 132" aria-hidden="true"><path d="M44 104C84 134 108 60 152 84s62 34 104-22" fill="none" stroke="var(--bleu)" stroke-width="3.500" stroke-dasharray="1 9" stroke-linecap="round"/>${[[24,58,1],[132,38,2],[236,16,3]].map(([a,b,c])=>`<svg x="${a}" y="${b}" width="44" height="48">${panneau('never',{n:c})}</svg>`).join('')}</svg>
 <h2>Préparez votre tournée</h2>${liste(['Cochez les villes où vous allez.','L’appli trouve le chemin le plus court.',GPS()+' vous guide de panneau en panneau.'])}
 <button class="go" data-t="villes">Choisir les villes</button><button class="sec" data-t="choisir">Choisir panneau par panneau</button></div>`);return}
 const T=etapes(),d=T.filter(isDone).length,sv=T.find(x=>!isDone(x)),G=d==T.length?[]:parties(byId()),en=G.find(p=>!p.fini),h=Math.floor((tour.min||0)/60),m=Math.round((tour.min||0)%60);
 const rs=T.filter(x=>!isDone(x)),nt=somme(rs),nq=rs.filter(x=>!x.nb).length;
 const nm=l=>(l.a==l.b?'Panneau '+l.a:`Panneaux ${l.a} à ${l.b}`)+(l.home?' et retour':'');
 peindre(Z,`<header class="tete"><h1>Ma tournée</h1></header><div class="resume"><dl><div><dt>${T.length>1?'panneaux':'panneau'}</dt><dd>${T.length}</dd></div>${tour.road?`<div><dt>${tour.back?'retour compris':'de route'}</dt><dd>${tour.km.toFixed(tour.km<10?1:0).replace('.',',')} km</dd></div><div><dt>au volant</dt><dd>${h?h+' h '+String(m).padStart(2,'0'):m+' min'}</dd></div>`:''}</dl>
 <div class="jauge" role="img" aria-label="${d} sur ${T.length} collés">${T.map(x=>`<i class="${isDone(x)?'ok':''}"></i>`).join('')}</div>
 ${nt||nq&&R()>1?`<p class="emp">${ico('image')}<span>${nt?`<b>${s_(nt,'affiche')} ${d?'encore à coller':'à emporter'}</b>`:''}${nq?`<small>${nt?`Le nombre manque pour ${px(nq)}.`:"Indiquez le nombre d'affiches dans la fiche de chaque panneau : le total s'affichera ici."}</small>`:''}</span></p>${nq&&R()>1?`<button class="lien" data-t="aff">Indiquer les nombres qui manquent</button>`:''}`:''}
 ${d==T.length?`<p><b>Bravo, tous les panneaux sont collés.</b></p><button class="go" data-t="end">Terminer la tournée</button><button class="sec" data-v="classement">${ico('trophy')}Voir le classement</button>`:G.length<2?`<a class="go" href="${esc(en.url)}" target="_blank" rel="noopener">${ico('navigation')}${d?'Continuer le trajet':'Suivre tout le trajet'}</a>`:`<p class="ppi">${GPS()} prend ${LIM()} arrêts à la fois. Votre trajet est donc en <b>${G.length} parties</b>, à faire dans l'ordre.</p>${ICI()?'':`<button class="lien" data-t="here">Je veux tous les arrêts d'un coup</button>`}<ul class="parts">${G.map(l=>`<li class="${l.fini?'fini':l==en?'la':''}"><span class="tx"><strong>${l.fini?ico('check'):''}Partie ${l.no}</strong><small>${l.fini?'Terminée':`${nm(l)}<br>${esc(l.villes)}`}</small></span>${l.fini?'':l==en?`<a class="go" href="${esc(l.url)}" target="_blank" rel="noopener">${ico('navigation')}${ditP(l,!l.debut)}</a>`:`<a class="mini" href="${esc(l.url)}" target="_blank" rel="noopener" aria-label="Ouvrir la partie ${l.no} dans ${GPS()}">Ouvrir</a>`}</li>`).join('')}</ul>`}</div>
 <ol class="etapes">${tour.ids.map((id,i)=>{const x=T.find(y=>y.id==id);if(!x)return'';const k=isDone(x),t=`<strong>${esc(x.p)}</strong><small>${esc(x.c)}${k?', collé '+ago(x.h[0].at):x.nb?', '+s_(x.nb,'affiche'):''}</small>${!k&&troncon(i)?`<small class="tr">${troncon(i)}</small>`:''}`;const tp=G.length>1&&G.find(p=>p.a==i+1);return`${tp?`<li class="tpart">Partie ${tp.no}</li>`:''}<li class="${k?'fait':x==sv?'suiv':''}"><span class="no">${k?ico('check'):i+1}</span>${x==sv?`<div class="groupe"><p>Prochain arrêt</p>${t}<div class="duo"><a class="go" href="${esc(route(x))}" target="_blank" rel="noopener">${ico('navigation')}Y aller</a><button class="sec" data-${R()>1?'coller':'id'}="${esc(id)}">${R()>1?"J'ai collé":'Voir la fiche'}</button></div>${x.ph?`<button type="button" class="lien" data-lieu="${esc(id)}">${ico('image')}Voir la photo de l'endroit</button>`:''}${R()>1&&!d?`<p class="apres">Après avoir collé, revenez ici et touchez « J'ai collé ».</p>`:''}</div>`:`<button class="r" data-id="${esc(id)}"><span class="tx">${t}</span>${ico('chevron-right')}</button>`}</li>`}).join('')}</ol>${tour.back&&tour.start&&troncon(tour.ids.length)?`<p class="pied">Retour au départ : ${troncon(tour.ids.length)}.</p>`:''}
 <div class="actions"><button data-t="mod">${ico('pencil')}Modifier</button><button data-t="re">${ico('rotate-cw')}Recalculer d'ici</button>${d<T.length?`<button data-t="end">${ico('x')}Terminer</button>`:''}</div>
 ${ICI()?`<p class="pied">Le trajet s'ouvre dans HERE WeGo.</p><button class="lien" data-t="google">Revenir à Google Maps</button>`:T.length>3?`<button class="lien" data-t="big">${tour.big===false?'Revenir à 9 arrêts à la fois':'Il manque des arrêts dans Google Maps ?'}</button>`:''}`)}
$('v-tour').addEventListener('click',e=>{const i=e.target.closest('[data-id]')?.dataset.id;if(i)open(i)});
function actT(b){if(b=='villes')choisirVilles();if(b=='choisir'||b=='mod')startPick();if(b=='aff')emporter('');
 if(b=='re')calc(tour.ids.filter(i=>{const x=un(i);return x&&!isDone(x)}),tour.want);
 if(b=='here')hereUI();if(b=='google'){pose('affgps',null);draw();say('Le trajet s\'ouvrira dans Google Maps.')}
 if(b=='big'){tour.big=tour.big===false;keepT();draw();say(`Le trajet est coupé tous les ${LIM()} arrêts au maximum.`)}
 if(b=='end'){const o=tour;tour=null;keepT();fit=null;draw();say('Tournée terminée.',()=>{tour=o;keepT();draw();tait()})}}
// Passer à HERE WeGo : l'installer une fois, puis tous les arrêts partent dans un seul trajet.
function hereUI(){const l=TEL=='ios'?'https://apps.apple.com/fr/app/id955837609':'https://play.google.com/store/apps/details?id=com.here.app.maps';
 $('hrc').innerHTML=fr(`<p>Google Maps s'arrête à 9. L'appli <b>HERE WeGo</b> est gratuite et prend ${ARR()>50?'50 arrêts à la fois':'toute votre tournée'}. Elle guide aussi avec la voix.</p>${liste(['Touchez <b>« Installer HERE WeGo »</b>.','Ouvrez-la une fois et autorisez la position.',"Revenez ici et touchez <b>« C'est installé »</b>."])}<a class="sec" href="${l}" target="_blank" rel="noopener">Installer HERE WeGo</a>`);$('hr').showModal();$('hr').scrollTop=0}
$('hrb').onclick=()=>{pose('affgps','here');$('hr').close();draw();say('Le trajet s\'ouvrira dans HERE WeGo.')};
// Avant de partir : le total d'affiches à emporter, et les panneaux dont le nombre manque.
let emL=[];
const emT=()=>etapes().filter(x=>!isDone(x));
function emporter(t){const T=emT();if(!T.length)return t&&say(t);emL=T.filter(x=>!x.nb).map(x=>x.id);const g=R()>1;$('ems').textContent=fr(t);
 $('emc').innerHTML=fr(`<p class="tot"><b id="emn"></b><span id="emq"></span></p><p class="er" id="emm"></p>${emL.length?`<ul class="man">${emL.map(i=>{const x=un(i);return`<li data-em="${esc(i)}"><span><strong>${esc(x.p)}</strong><small>${esc(x.c)}</small></span>${g?`<button type="button" class="rond" data-d="-1" aria-label="Une affiche de moins">−</button><output></output><button type="button" class="rond" data-d="1" aria-label="Une affiche de plus">+</button>`:''}</li>`}).join('')}</ul>`:''}`);
 emMaj();$('em').showModal();$('em').scrollTop=0}
function emMaj(){const T=emT(),n=somme(T),q=T.filter(x=>!x.nb).length,k=T.length-q;
 $('emn').textContent=n?s_(n,'affiche'):'';$('emq').textContent=n?`pour ${px(k)}`:'';$('emn').parentNode.hidden=!n;
 $('emz').hidden=emL.length<3||!n;$('emz').textContent=`${s_(n,'affiche')} à emporter`;$('emm').hidden=!q;$('emm').textContent=fr(`Le nombre d'affiches manque pour ${n?q>1?`${q} autres panneaux`:'1 autre panneau':q>1?`les ${q} panneaux`:'ce panneau'}. ${R()>1?'Indiquez-le ici avec le bouton\u00a0+.':n?'Prévoyez-en quelques-unes en plus.':"Un responsable peut l'indiquer dans l'appli."}`);
 $('emc').querySelectorAll('[data-em]').forEach(l=>{const x=un(l.dataset.em),o=l.querySelector('output');if(!o||!x)return;o.textContent=x.nb||'?';l.querySelector('[data-d="-1"]').disabled=!x.nb;l.querySelector('[data-d="1"]').disabled=x.nb>98})}
$('emc').onclick=e=>{const b=e.target.closest('[data-d]'),x=b&&un(b.closest('[data-em]').dataset.em);if(x)nombre(x,+b.dataset.d,emMaj)};
// Des villes entières : on prend ce qui est à coller ou à refaire, ou tout si la ville est en ordre.
let vs=new Set();
const parVilles=()=>{const G={};for(const x of all())if(x.k!='x'&&x.pos&&genre(x))(G[x.c]??=[]).push(x);return Object.keys(G).sort((a,b)=>a.localeCompare(b,'fr')).map(c=>{const X=G[c],T=X.filter(x=>state(x)!='ok'),a=X.filter(x=>state(x)=='never').length;return{c,X:T.length?T:X,t:[a?a+' à coller':'',T.length-a?T.length-a+' à refaire':''].filter(Boolean).join(', ')||'Tout est en place'}})};
const rangV=(v,t,s)=>`<button type="button" class="r" data-vi="${esc(v)}" aria-pressed="false"><span class="co">${ico('check')}</span><span class="tx"><strong>${esc(t)}</strong><small>${esc(s)}</small></span></button>`;
function choisirVilles(){if(!ready)return say('Chargement en cours. Réessayez dans un instant.');const A=parVilles();if(!A.length)return say('Aucun panneau placé sur la carte.');vs=new Set(A.some(v=>v.c==f.com)?[f.com]:[]);
 villesListe();$('vlb').checked=$('pback').checked;$('vl').showModal();$('vl').scrollTop=0}
function villesListe(){const A=parVilles();vs=new Set([...vs].filter(c=>A.some(v=>v.c==c)));genresUI();
 $('vll').innerHTML=fr((A.length>1?rangV('','Toutes les villes',px(A.reduce((n,v)=>n+v.X.length,0))):'')+A.map(v=>rangV(v.c,v.c,v.t)).join(''));villesUI()}
const prisV=()=>parVilles().filter(v=>vs.has(v.c));
function villesUI(){const A=parVilles(),X=prisV().flatMap(v=>v.X),n=X.length;$('vll').querySelectorAll('[data-vi]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.vi?vs.has(b.dataset.vi):A.every(v=>vs.has(v.c))));
 $('vlg').disabled=!n;$('vlg').textContent=n?'Calculer le trajet':'Cochez une ville';$('vln').textContent=n?`${s_(vs.size,'ville')}, ${px(n)}${X.every(x=>x.nb)?', '+s_(somme(X),'affiche'):''}`:''}
$('vll').onclick=e=>{const b=e.target.closest('[data-vi]');if(!b)return;const v=b.dataset.vi,A=parVilles();if(v)vs.has(v)?vs.delete(v):vs.add(v);else vs=new Set(A.every(x=>vs.has(x.c))?[]:A.map(x=>x.c));villesUI()};
$('vlg').onclick=()=>{const ids=prisV().flatMap(v=>v.X.map(x=>x.id));$('pback').checked=$('vlb').checked;pose('affback',$('vlb').checked?1:0);$('vl').close();f.com='';startPick(ids);calc(ids,$('vlb').checked,true)};
$('vlp').onclick=()=>{$('vl').close();startPick()};
function choose(id){const x=un(id);if(!x?.pos)return say("Ce panneau n'a pas de position. Placez-le d'abord sur la carte.");pick.has(id)?pick.delete(id):pick.add(id);draw()}
function startPick(ids){pick=new Set(ids||(tour?tour.ids.filter(i=>un(i)?.pos&&un(i).k!='x'):[]));document.body.classList.add('pick');if(['x','np'].includes(f.et))f.et='';if(vue!='liste')aller('carte');else draw()}
const stopPick=()=>{pick=null;document.body.classList.remove('pick')};
const V2=()=>view().filter(x=>x.pos&&x.k!='x');
function choixUI(){$('choix').hidden=!pick;if(!pick)return;const k=pick.size,V=V2();const pk=k?all().filter(x=>pick.has(x.id)):[];$('pn2').textContent=k?pk.every(x=>x.nb)?`${px(k)}, ${s_(somme(pk),'affiche')}`:`${px(k)} choisi${k>1?'s':''}`:vm.length?'Touchez une ville, puis ses panneaux':'Touchez les panneaux à coller';$('pcalc').disabled=busy||!k;$('pall').textContent=V.length&&V.every(x=>pick.has(x.id))?'Tout retirer':'Tout choisir';$('pvue').textContent=vue=='carte'?'Liste':'Carte'}
$('pno').onclick=()=>{stopPick();draw()};$('pvue').onclick=()=>aller(vue=='carte'?'liste':'carte');
$('pall').onclick=()=>{const V=V2(),full=V.length&&V.every(x=>pick.has(x.id));V.forEach(x=>full?pick.delete(x.id):pick.add(x.id));draw()};
$('pcalc').onclick=()=>calc([...pick],$('pback').checked,true);
const here=()=>new Promise(r=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>r([p.coords.latitude,p.coords.longitude]),()=>r(null),{enableHighAccuracy:true,timeout:9000,maximumAge:60000}):r(null));
const km=(a,b)=>{const R=Math.PI/180,x=(b[1]-a[1])*R*Math.cos((a[0]+b[0])/2*R),y=(b[0]-a[0])*R;return Math.hypot(x,y)*6371};
const osrm=async(what,P,q)=>{const x=await fetch(`https://routing.openstreetmap.de/routed-car/${what}/v1/driving/${P.map(p=>p[1].toFixed(5)+','+p[0].toFixed(5)).join(';')}?${q}`,{signal:AbortSignal.timeout(12000)});const j=await x.json();if(j.code!='Ok')throw 0;return j};
// D = temps entre points ; s = 1 si le point 0 est le départ ; back = retour au point 0. Renvoie l'ordre des points à visiter.
function best(D,s,back){const n=D.length-s,N=[...Array(n).keys()].map(i=>i+s),cost=o=>{let c=s?D[0][o[0]]:0;for(let i=1;i<o.length;i++)c+=D[o[i-1]][o[i]];return c+(back&&s?D[o[o.length-1]][0]:0)};
 if(n<2)return N;
 if(n<=12){ // exact
  const F=1<<n,C=new Float64Array(F*n).fill(Infinity),B=new Int8Array(F*n).fill(-1);
  for(let i=0;i<n;i++)C[(1<<i)*n+i]=s?D[0][i+s]:0;
  for(let m=1;m<F;m++)for(let i=0;i<n;i++){const c=C[m*n+i];if(c==Infinity)continue;for(let j=0;j<n;j++)if(!(m>>j&1)){const k=(m|1<<j)*n+j,v=c+D[i+s][j+s];if(v<C[k]){C[k]=v;B[k]=i}}}
  let e=0,b=Infinity;for(let i=0;i<n;i++){const v=C[(F-1)*n+i]+(back&&s?D[i+s][0]:0);if(v<b){b=v;e=i}}
  const o=[];for(let m=F-1,i=e;i>=0;){o.unshift(i+s);const q=B[m*n+i];m&=~(1<<i);i=q}return o}
 let bo=null,bc=Infinity; // au-delà : plusieurs départs + améliorations locales
 const seeds=N.slice().sort((a,b)=>s?D[0][a]-D[0][b]:0).slice(0,12);
 for(const f of seeds){const left=new Set(N);let o=[f];left.delete(f);while(left.size){const l=o[o.length-1];let k=null;for(const j of left)if(k===null||D[l][j]<D[l][k])k=j;o.push(k);left.delete(k)}
  let c=cost(o),go=true;while(go){go=false;
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const t=[...o.slice(0,i),...o.slice(i,j+1).reverse(),...o.slice(j+1)],v=cost(t);if(v<c-1e-6){o=t;c=v;go=true}}
   for(let L=1;L<=3;L++)for(let i=0;i+L<=n;i++){const seg=o.slice(i,i+L),rest=[...o.slice(0,i),...o.slice(i+L)];for(let j=0;j<=rest.length;j++){const t=[...rest.slice(0,j),...seg,...rest.slice(j)],v=cost(t);if(v<c-1e-6){o=t;c=v;go=true;break}}}}
  if(c<bc){bc=c;bo=o}}
 return bo}
// Google Maps accepte 9 arrêts par trajet, arrivée comprise, et 4 dans un navigateur de téléphone. Au-delà, le trajet est coupé
// en parties de même taille. Elles ne bougent pas quand un panneau est collé : seul le lien ne garde que ce qui reste à faire.
const LIM=()=>ICI()?50:tour.big===false?4:9,ARR=()=>etapes().length+(tour.back&&tour.start?1:0);
function parties(M){const T=tour.ids.map((id,i)=>({n:i+1,x:M[id]})).filter(t=>t.x&&t.x.k!='x'&&t.x.pos);if(!T.length)return[];if(tour.back&&tour.start)T.push({n:0});
 const k=Math.ceil(T.length/LIM());
 return Array.from({length:k},(_,i)=>{const X=T.slice(Math.round(i*T.length/k),Math.round((i+1)*T.length/k)),P=X.filter(t=>t.n),Q=X.filter(t=>!t.n||!isDone(t.x)),r=Q.map(t=>pt(t.n?t.x.pos:tour.start)),e=r.pop(),V=[...new Set(P.map(t=>t.x.c))];
  return{no:i+1,sur:k,fini:P.every(t=>isDone(t.x)),debut:!P.some(t=>isDone(t.x)),a:P[0].n,b:P[P.length-1].n,home:P.length<X.length,villes:V.length>3?V.slice(0,2).join(', ')+` et ${V.length-2} autres villes`:V.join(', '),
   url:ICI()?lienHere(Q):'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(e)+(r.length?'&waypoints='+encodeURIComponent(r.join('|')):'')}})}
const finPartie=id=>{const n=tour?tour.ids.indexOf(id)+1:0,L=n?parties(byId()):[],p=L.find(q=>q.a<=n&&n<=q.b),s=L.find(q=>!q.fini);return p?.fini&&s?` Partie ${p.no} terminée, passez à la partie ${s.no}.`:''};
const enCours=()=>parties(byId()).find(p=>!p.fini),ditP=(p,d)=>(d?'Continuer':'Démarrer')+(p?.sur>1?' la partie '+p.no:'');
async function calc(ids,back,bilan){if(busy)return;const M=byId(),X=ids.map(i=>M[i]).filter(x=>x?.pos&&x.k!='x');if(!X.length)return say('Choisissez au moins un panneau.');if(X.length>80)return say('80 panneaux au maximum par tournée.');
 busy=true;$('pcalc').disabled=true;$('pcalc').textContent='Calcul…';
 try{const st=await here(),P=X.map(x=>[x.pos[0],x.pos[1]]),rs=st&&[+st[0].toFixed(3),+st[1].toFixed(3)],A=st?[rs,...P]:P,s=st?1:0;let D,road=true;
  if(A.length>1){try{D=(await osrm('table',A,'annotations=duration')).durations;if(D.some(l=>l.some(v=>v==null)))throw 0}catch{road=false;D=A.map(a=>A.map(b=>km(a,b)))}}else D=[[0]];
  const o=best(D,s,back),Q=o.map(i=>A[i]),full=[...(st?[rs]:[]),...Q,...(st&&back?[rs]:[])];
  tour={ids:o.map(i=>X[i-s].id),at:Date.now(),back:!!(back&&st),want:!!back,start:st,road:false,geo:full.length>1?full:null,big:tour?.big!==false};
  if(road&&full.length>1)try{await new Promise(r=>setTimeout(r,1100));const z=(await osrm('route',full,'overview=simplified&geometries=geojson&steps=false')).routes[0];tour.geo=z.geometry.coordinates.map(c=>[+c[1].toFixed(5),+c[0].toFixed(5)]);tour.km=z.distance/1000;tour.min=z.duration/60;tour.et=z.legs?.length==full.length-1?z.legs.map(l=>[+(l.distance/1000).toFixed(2),+(l.duration/60).toFixed(1)]):null;tour.road=true}catch{}
  stopPick();keepT();f.com=f.et='';fit='|';aller(large.matches?'tour':'carte');cadre(tour.geo||P);
  const t=(!st?'Position non disponible : le trajet part du premier panneau.':tour.road||full.length<2?`Trajet prêt${tour.road?` : ${dist(tour.km)}, ${duree(tour.min)} de route`:''}.`:"Service de trajet indisponible : ordre calculé à vol d'oiseau.");if(bilan&&!document.querySelector('dialog[open]'))emporter(t);else say(t)}
 finally{busy=false;$('pcalc').disabled=false;$('pcalc').textContent='Calculer le trajet'}}

// ---- Plus
const TAILLES=[['','Normal'],['g','Grand'],['tg','Très grand']];let taille=lit('afftaille','');
const grossir=()=>{if(taille)document.documentElement.dataset.t=taille;else delete document.documentElement.dataset.t};grossir();
function plusUI(){const[lu0,tr]=nbR(),t=MA.filter(m=>!finie(m)).length,l=(v,i,x,d,c)=>`<button class="r" data-v="${v}"><span class="ic">${ico(i)}</span><span class="tx"><strong>${x}</strong><small>${d}</small></span>${c||''}${ico('chevron-right')}</button>`;
 peindre($('v-plus'),`<header class="tete"><h1>Plus</h1></header>${ESSAI?`<p class="info"><b>Vous êtes dans la version d'essai.</b> Touchez à tout, rien ne change dans la vraie appli. Les comptes et les alertes se règlent seulement dans <a href="${VRAIE}">la vraie appli</a>.</p>`:''}<button class="r profil" data-compte><span class="moi">${esc(initiales())}</span><span class="tx"><strong>${esc(moi?.nom||'Mon compte')}</strong><small>Mon compte et mon mot de passe</small></span>${ico('chevron-right')}</button>
 <div class="groupe">${l('classement','trophy','Classement des colleurs','Qui a collé le plus ce mois-ci')}${parleOff()?l('officiels','flag','Panneaux officiels',campagne()=='avant'?`Pour la présidentielle, à partir du ${jour(CAMP.d+'T12:00')}`:'Les règles et votre affiche'):''}${ESSAI?'':l('alertes','bell','Mes alertes','Être prévenu quand une affiche est arrachée ou recouverte')}${l('remarques','message-square-text','Proposer une amélioration','Poser une question, donner une idée',lu0?`<b class="nv">${s_(lu0,'réponse')}</b>`:tr?`<b class="nv">${tr} à traiter</b>`:'')}${l('affiches','image','Affiches',R()>2?'Ajouter vos affiches en photo':'Voir les affiches et les partis')}${R()>2?l('mairies','landmark','Mairies',t?`${s_(t,'mairie')} à suivre`:'Toutes ont répondu'):''}${R()>3&&!ESSAI?l('comptes','users-round','Comptes',"Inviter des personnes, choisir leurs droits",dem?`<b class="nv">${s_(dem,'demande')}</b>`:''):''}</div>
 <h2 class="gt">Réglages</h2><div class="groupe"><div class="r taille"><span class="ic">${ico('a-large-small')}</span><span class="tx"><strong>Taille du texte</strong></span><div class="ta" role="group" aria-label="Taille du texte">${TAILLES.map(([k,n])=>`<button data-ta="${k}" aria-pressed="${k==taille}">${n}</button>`).join('')}</div></div>
 <label class="r regl"><span class="ic">${ico('timer-reset')}</span><span class="tx"><strong>Affiche à refaire après</strong></span><select id="days">${[7,14,21,30].map(j=>`<option value="${j}" ${j==jours?'selected':''}>${j} jours</option>`).join('')}</select></label></div>
 <div class="groupe"><button class="r" data-vd><span class="ic">${ico('shield-check')}</span><span class="tx"><strong>Vos données</strong><small>Ce que l'appli garde sur vous, et comment l'effacer</small></span>${ico('chevron-right')}</button>${l('sources','info',"D'où vient la liste",'Sources et règles à respecter')}</div><p class="pied">Les 47 communes de la 3e circonscription de l'Essonne, et Ollainville.</p>`)}
$('v-plus').addEventListener('click',e=>{const k=e.target.closest('[data-ta]')?.dataset.ta;if(k===undefined)return;taille=k;pose('afftaille',k||null);grossir();draw()});
$('v-plus').addEventListener('change',e=>{if(e.target.id=='days'){jours=+e.target.value;keep();draw()}});
// ---- Panneaux officiels de la présidentielle
function officielsUI(){const Z=$('v-officiels'),c=campagne();if(!c)return;const T=tous_().filter(x=>x.o&&x.k!='x'),g=R()>2,np=T.filter(x=>!x.pos).length,V=new Set(T.map(x=>x.c)).size,d=t=>jour(t+'T12:00');
 if(!Z._ok){Z._ok=1;Z.innerHTML=`<header class="tete"><button class="retour" data-retour>${ico('chevron-left')}Retour</button><h1>Panneaux officiels</h1></header><div id="ofh"></div><form id="off" hidden><h2 class="gt">Votre candidat</h2><div class="groupe bloc"><label class="ch">Affiche proposée<select id="ofa"></select></label><label class="ch">Numéro de son emplacement<input id="ofn" inputmode="numeric" maxlength="3" autocomplete="off"></label><p class="doux">Laissez vide tant que vous ne le connaissez pas. Il s'affichera sur chaque fiche.</p><label class="ch">Affiches à prévoir par panneau<input id="ofb" inputmode="numeric" maxlength="2" autocomplete="off"></label><button class="go" id="ofs">Enregistrer</button></div></form>`}
 peindre($('ofh'),`${c=='avant'?`<p class="info">Ils arriveront tout seuls sur la carte le <b>${d(CAMP.d)}</b>, jour où la campagne officielle commence.</p>`:`<p class="info">Ils sont sur la carte, avec une bande violette, jusqu'au <b>${d(CAMP.f)}</b>.</p>`}
 <div class="groupe bloc ofl">${panneau('never',{o:1})}<p>Ce sont les panneaux que chaque commune installe pour l'élection. Il y en a <b>${T.length}</b> dans ${s_(V,'commune')}${CAMP.maj?`, d'après la liste de la préfecture du ${esc(CAMP.maj)}`:''}.</p></div>
 ${g&&c=='avant'?`<div class="groupe bloc"><label class="bascule"><span><b>Les voir dès maintenant</b></span><input type="checkbox" role="switch" id="ofv" ${lit('affoff',0)?'checked':''}></label><p class="doux">Sur ce téléphone seulement, pour vérifier leur place. Les autres ne les voient pas encore.</p></div>`:''}
 ${g&&np?`<div class="groupe bloc"><p><b>${px(np)} ${np>1?'ne sont pas encore placés':"n'est pas encore placé"} sur la carte.</b></p><p class="doux">L'adresse de la préfecture ne suffit pas pour les trouver. Ouvrez leur fiche, puis « Modifier le panneau » pour les placer.</p>${officiels()?'<button type="button" class="sec" data-ofp>Voir ces panneaux</button>':''}</div>`:''}
 <h2 class="gt">Les règles</h2><div class="groupe bloc"><ul class="regles"><li>Chaque candidat a son emplacement. Collez <b>seulement sur celui du vôtre</b>${regl.num?`, le <b>n° ${esc(regl.num)}</b>`:''}.</li><li>Les panneaux d'affichage libre restent autorisés pendant toute la campagne.</li><li>Partout ailleurs, une affiche pour l'élection est interdite. L'amende peut aller jusqu'à 9 000 €.</li></ul></div>`);
 $('off').hidden=!g;if(!g||$('off').contains(document.activeElement))return;const N=[...new Set([affOff(),...names(),...choix()])].filter(Boolean);peindre($('ofa'),'<option value="">Aucune : chacun choisit</option>'+N.map(n=>`<option>${esc(n)}</option>`).join(''));$('ofa').value=affOff();$('ofn').value=regl.num||'';$('ofb').value=parOff()}
$('v-officiels').onchange=e=>{if(e.target.id!='ofv')return;pose('affoff',e.target.checked?1:null);fit=null;draw();say(e.target.checked?'Les panneaux officiels sont sur votre carte.':'Les panneaux officiels sont cachés.')};
$('v-officiels').addEventListener('click',e=>{if(e.target.closest('[data-ofp]')){f.com='';f.ty='o';f.et='np';aller('liste')}});
$('v-officiels').addEventListener('submit',e=>{e.preventDefault();const num=$('ofn').value.trim(),nb=$('ofb').value.trim();if(num&&!/^[1-9]\d{0,2}$/.test(num)){$('ofn').focus();return say("Le numéro s'écrit avec des chiffres, par exemple 4.")}if(!/^[1-9]\d?$/.test(nb)){$('ofb').focus();return say("Indiquez combien d'affiches il faut par panneau, par exemple 1.")}
 occupe('ofs','Enregistrement…',async()=>{const z=await put('campagne/reglages',{aff:$('ofa').value,num:num?+num:null,nb:+nb});if(!z)return;regl=z.doc||{};document.activeElement?.blur();draw();say('Enregistré. Tout le monde verra ces informations.')})});
// ---- Classement : un panneau collé = un point, une fois par jour et par personne.
// Une affiche retirée dans la journée était une erreur : elle ne compte pas. Retirée plus tard, le travail a été fait.
let per='mois';
const debut=(k=0)=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth()+k,1).getTime()};
function points(p){const a=p=='tout'?0:debut(p=='avant'?-1:0),b=p=='avant'?debut():Infinity,M={},vus=new Set();
 for(const x of tous_())for(const e of x.hist){if(!e.by||!e.n||!CLA.has(e.by)||e.at<a||e.at>=b||e.r&&e.r-e.at<864e5)continue;
  const j=[x.id,e.by,new Date(e.at).toDateString()].join();if(vus.has(j))continue;vus.add(j);const m=M[e.by]??={id:e.by,k:0,d:0};m.k++;if(e.at>m.d){m.d=e.at;m.n=String(e.n)}}
 for(const q of PTS){const t=new Date(+q.m.slice(0,4),+q.m.slice(5)-1,1).getTime();if(t<a||t>=b)continue;const m=M[q.id]??={id:q.id,k:0,d:0};m.k+=q.k;if(q.d>m.d){m.d=q.d;m.n=String(q.n)}}
 const T=Object.values(M).sort((a,b)=>b.k-a.k||a.n.localeCompare(b.n,'fr'));T.forEach((m,i)=>m.r=i&&T[i-1].k==m.k?T[i-1].r:i+1);return T}
const place_=T=>{const m=T.find(t=>t.id==moi?.id);return m&&{...m,ex:T.filter(t=>t.r==m.r&&t!=m),av:T.filter(t=>t.k>m.k).pop(),ap:T.find(t=>t.k<m.k)}};
// Après un collage : où en est-on ce mois-ci ?
function encore(at){if(at&&at<debut())return'';const T=points('mois'),m=place_(T);if(!m)return'';return` ${px(m.k)} ce mois-ci${T.length<2?'':m.r==1?m.ex.length?', à égalité en tête':', vous êtes en tête !':`, vous êtes ${m.r}e`}${T.length>1&&m.r==1&&!m.ex.length?'':'.'}`}
function motMoi(T){const m=place_(T),c=per=='avant'?' le mois dernier':per=='mois'?' ce mois-ci':'';
 if(!m)return R()<2||!CLA.has(moi?.id)?'':per=='avant'?`<b>Vous n'avez rien collé le mois dernier.</b>`:`<b>Vous n'avez pas encore collé${c}.</b><span>Touchez un panneau sur la carte, puis « J'ai collé ici ».</span>`;
 const fini=per=='avant',e=m.ex.map(t=>esc(t.n)).join(' et '),pl=m.r==1?m.ex.length?`à égalité en tête avec ${e}`:'en tête':`${m.r}e${m.ex.length?`, à égalité avec ${e}`:''}`;
 const s=fini?'':m.av?`Encore ${px(m.av.k-m.k)} pour rattraper ${esc(m.av.n)}.`:m.ap&&!m.ex.length?`${esc(m.ap.n)} vous suit avec ${px(m.ap.k)}.`:'';
 return`<b>${fini?'Vous avez fini':'Vous êtes'} ${pl}${T.length<2&&!fini?', pour l’instant':''}.</b><span>${px(m.k)} collé${m.k>1?'s':''}${c}. ${s}</span>`}
function classementUI(){const T=points(per),mx=T[0]?.k||1,mm=motMoi(T),d=new Date(debut(per=='avant'?-1:0)),t=per=='tout'?'Depuis le début':d.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
 peindre($('cl'),`<div class="seg trois">${[['mois','Ce mois-ci'],['avant','Mois dernier'],['tout','Au total']].map(([k,n])=>`<button data-per="${k}" aria-pressed="${k==per}">${n}</button>`).join('')}</div>
 ${mm?`<p class="moncl">${ico('trophy')}<span>${mm}</span></p>`:''}
 <h2 class="gt">${t[0].toUpperCase()+t.slice(1)}</h2>${T.length?`<ol class="groupe cla">${T.map(m=>`<li class="${m.id==moi?.id?'cmoi':''}"><span class="rg r${m.r}" aria-label="${m.r==1?'Premier':m.r+'e'}">${m.r}</span><span class="tx"><strong>${esc(m.n)}${m.id==moi?.id?' (vous)':''}</strong><i style="width:${Math.max(4,Math.round(100*m.k/mx))}%"></i></span><span class="nbc"><b>${m.k}</b>panneau${m.k>1?'x':''}</span></li>`).join('')}</ol>`:`<p class="vide">${per=='avant'?'Personne n’a collé le mois dernier.':'Personne n’est encore classé. La première place est à prendre !'}</p>`}
 ${R()<2?'':`<div class="groupe bloc"><label class="bascule"><span><b>Apparaître dans le classement</b></span><input type="checkbox" role="switch" id="clo" ${CLA.has(moi?.id)?'checked':''}></label><p class="doux">${CLA.has(moi?.id)?'Les autres membres voient votre nom et votre nombre de panneaux. Si vous arrêtez, vos points passés sont effacés.':"Vous n'y êtes pas. C'est facultatif : allumez ce bouton pour participer."}</p></div>`}
 <div class="groupe bloc"><strong>Comment ça compte ?</strong><p class="doux">Un panneau collé et enregistré dans l'appli vaut un point. Le même panneau compte une seule fois par jour. Un collage annulé ne compte pas.</p><p class="doux">Le classement repart de zéro au début de chaque mois.</p><p class="doux">Après deux semaines, votre nom n'est plus écrit sur les collages. Vos points restent.</p></div>`)}
$('cl').onchange=async e=>{if(e.target.id!='clo')return;const oui=e.target.checked;e.target.disabled=true;
 const va=async o=>{try{await api('app_classement',{oui:o});await load();say(o?'Vous êtes dans le classement.':"Vous n'êtes plus dans le classement.")}catch(x){rate(x)}$('cl')._h='';classementUI()};
 if(oui)return va(true);$('cl')._h='';classementUI();confirme('Sortir du classement ?','','Votre nom disparaît du classement et vos points passés sont effacés. Vos collages restent.','Sortir',()=>va(false))};
$('cl').onclick=e=>{const k=e.target.closest('[data-per]')?.dataset.per;if(k){per=k;classementUI()}};
// ---- Alertes : un message sur le téléphone quand une affiche est signalée arrachée ou recouverte dans mes villes
const PUSH='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
let al=null,ali=false; // réglages gardés par le serveur ; alertes actives sur ce téléphone
const abo=async()=>{const g=await navigator.serviceWorker.getRegistration();return g?g.pushManager.getSubscription():null};
const cleB=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const cle64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function alertes(){if(!S)return;try{al=await api('app_alertes');ali=!!(PUSH&&Notification.permission=='granted'&&lit('affpush',0)&&await abo())}catch(e){if(!e.out&&!al)peindre($('alc'),'<p class="vide">Connexion impossible pour le moment.</p>');return}if(vue=='alertes')alertesUI()}
function alertesUI(){if(!al)return peindre($('alc'),'<p class="intro">Chargement…</p>');const V=COM.filter(c=>al.villes.includes(slug(c))),reste=COM.filter(c=>!al.villes.includes(slug(c))),bloque=PUSH&&Notification.permission=='denied';
 const tl=ali?`<p class="etl ok">${ico('check')}<span><b>Les alertes sont activées sur ce téléphone.</b></span></p><button class="sec" data-al="essai">Recevoir un message d'essai</button><button class="lien" data-al="non">Désactiver sur ce téléphone</button>`
  :!PUSH&&TEL=='ios'&&!APPLI?`<p>Sur iPhone, les alertes marchent seulement quand l'appli est sur l'écran d'accueil.</p><button class="go" data-al="ins">Voir comment faire</button>`
  :!PUSH?`<p>Ce téléphone ne peut pas recevoir d'alertes. Mettez-le à jour, puis réessayez${TEL=='android'?' avec Chrome':''}.</p>`
  :bloque?`<p>Les notifications sont bloquées pour cette appli. ${TEL=='ios'?'Ouvrez <b>Réglages</b>, puis <b>Notifications</b>, puis <b>Affichage</b>, et allumez <b>« Autoriser les notifications »</b>.':'Autorisez-les dans les réglages du téléphone, à la ligne de cette appli ou de Chrome.'} Puis revenez ici.</p>`
  :`<p>Le téléphone va vous demander la permission. Touchez <b>« Autoriser »</b>.</p><button class="go" id="alo" data-al="oui">${ico('bell')}Activer les alertes</button>`;
 peindre($('alc'),`<h2 class="gt">1. Mes villes</h2><div class="groupe">${V.map(c=>`<div class="r"><span class="tx"><strong>${esc(c)}</strong></span><button class="mini bad" data-av="${esc(slug(c))}" aria-label="Retirer ${esc(c)}">Retirer</button></div>`).join('')}<label class="r ajv"><span class="ic">${ico('plus')}</span><select id="alv" aria-label="Ajouter une ville"><option value="">${V.length?'Ajouter une autre ville':'Choisir une ville'}</option>${reste.map(c=>`<option value="${esc(slug(c))}">${esc(c)}</option>`).join('')}</select></label></div>
 <h2 class="gt">2. Ce téléphone</h2><div class="groupe bloc altel">${tl}</div>
 ${ali&&!V.length?'<p class="er">Choisissez au moins une ville, sinon vous ne recevrez rien.</p>':''}
 <p class="pied">Vous n'êtes pas prévenu de ce que vous signalez vous-même.${R()>3?" Comme administrateur, vous êtes aussi prévenu quand une personne attend votre accord.":''}</p>`)}
async function villesA(L){const av=al.villes;al={...al,villes:L};alertesUI();try{await api('app_alertes_villes',{villes:L})}catch(e){al={...al,villes:av};alertesUI();rate(e)}}
$('alc').onchange=e=>{if(e.target.id=='alv'&&e.target.value)villesA([...al.villes,e.target.value])};
$('alc').onclick=e=>{const d=e.target.closest('[data-av],[data-al]')?.dataset;if(!d)return;if(d.av)return villesA(al.villes.filter(v=>v!=d.av));
 if(d.al=='ins'){ouv='ins';quel='ios';return aller('aide')}if(d.al=='oui')return activer();if(d.al=='non')return couper(true);
 if(d.al=='essai')abo().then(a=>a&&api('app_alertes_essai',{adresse:a.endpoint})).then(()=>say('Le message arrive dans quelques secondes.'),e=>rate(e))};
// La demande de permission doit partir tout de suite après le toucher, sinon l'iPhone la refuse.
async function activer(){const q=Notification.requestPermission();
 await occupe('alo','Un instant…',async()=>{if(await q!='granted')return;try{await inscrire();ali=true;say('Alertes activées.')}catch(e){if(e.s||e.out)rate(e);else say("Les alertes n'ont pas pu être activées. Réessayez.")}});alertesUI()}
async function inscrire(){if(!al?.cle)al=await api('app_alertes');if(!al.cle)throw 0;await navigator.serviceWorker.register('sw.js');const g=await navigator.serviceWorker.ready,k=cleB(al.cle);
 let a=await g.pushManager.getSubscription();if(a?.options?.applicationServerKey&&cle64(a.options.applicationServerKey)!=cle64(k)){await a.unsubscribe();a=null}
 a??=await g.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});await api('app_alertes_appareil',{adresse:a.endpoint,p256dh:cle64(a.getKey('p256dh')),auth:cle64(a.getKey('auth'))});pose('affpush',1)}
async function couper(dit){const a=PUSH?await abo().catch(()=>null):null;pose('affpush',null);ali=false;if(a){await api('app_alertes_couper',{adresse:a.endpoint}).catch(()=>{});await a.unsubscribe().catch(()=>{})}if(dit){alertesUI();say('Alertes désactivées sur ce téléphone.')}}
// À chaque ouverture : le téléphone a pu changer d'adresse d'envoi, on la redonne au serveur.
let reins=false;
const reinscrire=()=>{if(reins||!PUSH||!lit('affpush',0)||Notification.permission!='granted')return;reins=true;inscrire().catch(()=>{})};
// Toucher une alerte ouvre la fiche du panneau, avec des informations fraîches.
let vise_=location.hash.match(/^#panneau=([a-z0-9-]{1,80})$/)?.[1]||'';if(vise_)history.replaceState(null,'',location.pathname+location.search);
const montrer=()=>{const i=vise_;if(!i||!ready)return;vise_='';if(!un(i))return;document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(pick)stopPick();if(placing)unplace();f.com=f.et='';aller('carte');open(i)};
if(location.hash=='#page=comptes'){history.replaceState(null,'',location.pathname+location.search);vue='comptes'}
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.page=='comptes'&&S&&R()>3){document.querySelectorAll('dialog[open]').forEach(d=>d.close());return aller('comptes',true)}const i=e.data?.panneau;if(typeof i=='string'&&/^[a-z0-9-]{1,80}$/.test(i)){vise_=i;if(S)load()}});
// ---- Affiches et photos
function affichesUI(){$('afin').textContent=R()>2?"Ajoutez la photo d'une affiche : elle apparaît sur la carte, sur chaque panneau où elle est collée.":'Les affiches que vous pouvez choisir quand vous collez. Un responsable peut en ajouter.';const P=Object.entries(posters).filter(([,p])=>!p.pt).sort((a,b)=>String(a[1].name).localeCompare(String(b[1].name),'fr')),A=all().filter(x=>x.k!='x'),nb=m=>{const k=A.filter(x=>vus(x).includes(m)).length;return k?`<small>${px(k)}</small>`:''};
 peindre($('pl'),`<div class="tus">${P.map(([i,p])=>`<button class="tu" data-af="${esc(i)}">${affiche(p.name)}<b>${esc(p.name)}</b>${nb(p.name)}</button>`).join('')}${R()>2?`<button class="tu" data-af=""><span class="vi">${ico('camera')}</span><b>Ajouter une affiche</b></button>`:''}</div>${P.length||R()>2?'':'<p class="vide">Aucune affiche en photo pour l’instant.</p>'}
 <h2 class="gt">Les partis<span>${choix().length}</span></h2>${R()>2?'<p class="doux ex">Touchez une affiche pour mettre votre photo à la place, ou pour la supprimer.</p>':''}<div class="tus">${choix().map(p=>`<button class="tu" data-pt="${esc(p)}">${affiche(p)}<b>${esc(p)}</b>${nb(p)}</button>`).join('')}</div>${R()>2&&PA.some(p=>off(p.nom))?`<h2 class="gt">Supprimées<span>${PA.length-choix().length}</span></h2><div class="groupe">${PA.filter(p=>off(p.nom)).map(p=>`<div class="r"><span class="tx"><strong>${esc(p.nom)}</strong></span><button class="mini" data-re="${esc(p.nom)}">Remettre</button></div>`).join('')}</div>`:''}`)}
const sansOff=o=>{const d={...o};delete d.off;return d.im?d:null};
$('pl').onclick=async e=>{const re=e.target.closest('[data-re]')?.dataset.re;if(re){const i='parti-'+slug(re),z=await put('posters/'+i,sansOff(posters[i]));if(z){poser(posters,i,z.doc);draw();say('Affiche remise dans la liste.')}return}
 const d=e.target.closest('[data-af],[data-pt]')?.dataset;if(d)editeAff(d.pt?{pt:d.pt}:d.af?{id:d.af}:null)};
let ea=null;
$('afs').innerHTML='<option value="">Aucun</option>'+PA.map(p=>`<option>${esc(p.nom)}</option>`).join('');
// o : {id} une affiche, {pt} un parti, rien = nouvelle ; pour : panneau où revenir ensuite
function editeAff(o,pour){const id=o?.pt?'parti-'+slug(o.pt):o?.id,p=posters[id];ea={id,pt:o?.pt,nom:o?.pt||p?.name||'',pour,neuf:!o,ph:null};
 $('afdt').textContent=ea.neuf?'Nouvelle affiche':ea.nom;$('afdp').textContent=ea.pt?'':p?.parti||'';$('afx').value='';$('afs').value=p?.parti||'';$('afi').value='';
 const G=R()>2;$('afl').hidden=$('afo').hidden=!G;$('afn').hidden=!G||!!ea.pt;$('afxl').hidden=!ea.neuf;$('afr').hidden=!G||!p?.im;$('afz').hidden=!G||ea.neuf;apercu();$('afd').showModal()}
function apercu(){const p=posters[ea.id];$('afv').innerHTML=affiche(ea.nom||$('afx').value.trim()||'?',ea.ph||imgs[p?.im]||'',$('afs').value);$('aflt').textContent=ea.ph||p?.im?'Changer la photo':'Prendre ou choisir une photo';$('afo').disabled=!!ea.pt&&!ea.ph}
$('afs').onchange=$('afx').oninput=()=>apercu();
// La photo est réduite sur le téléphone avant l'envoi, ce qui retire aussi le lieu et la date de prise de vue.
async function reduire(fic,grand){let b;try{b=await createImageBitmap(fic,{imageOrientation:'from-image'})}catch{b=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=URL.createObjectURL(fic)})}
 const w=b.width,h=b.height;if(!w||!h)throw 0;for(const[m,q]of[...grand?[[1000,.7],[900,.6],[800,.55]]:[],[640,.8],[560,.72],[480,.65],[400,.55],[320,.5]]){const k=Math.min(1,m/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(b,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',q);if(u.length<14e4&&u.startsWith('data:image/jpeg'))return u}throw 0}
$('afi').onchange=async()=>{const fic=$('afi').files[0];if(!fic)return;const a=ea;$('aflt').textContent='Un instant…';try{const u=await reduire(fic);if(ea==a)ea.ph=u}catch{say("Cette photo ne s'ouvre pas. Essayez avec une capture d'écran.")}if(ea==a)apercu()};
$('afm').onsubmit=async e=>{e.preventDefault();const a=ea,nom=a.nom||$('afx').value.trim(),parti=$('afs').value,old=posters[a.id];
 if(!nom){$('afx').focus();return say("Donnez un nom à l'affiche.")}if(a.neuf&&(names().includes(nom)||PN[nom]))return say(PN[nom]?'Ce nom est celui d’un parti. Ajoutez une précision, comme une date.':'Ce nom est déjà pris.');
 await occupe('afo','Enregistrement…',async()=>{const id=a.id||nid();let z={doc:old};
  if(!old||!a.pt&&(old.parti||'')!=parti){z=await put('posters/'+id,a.pt?{name:nom,pt:1}:{...(old||{name:nom}),parti});if(!z)return;posters[id]=z.doc;a.id=id;a.neuf=false;a.nom=nom}
  if(a.ph){z=await ecrire('app_image_poser',{affiche:id,image:a.ph});if(!z)return;posters[id]=z.doc;garde(z.doc.im,a.ph)}
  $('afd').close();draw();if(a.pour)coller(a.pour,nom);say(old?'Affiche mise à jour.':a.pt?'Photo ajoutée.':'Affiche ajoutée.')})};
const refaire=async(i,o)=>{const z=await put('posters/'+i,o);if(z){poser(posters,i,z.doc);draw();tait()}};
$('afr').onclick=async()=>{const i=ea.id,o={...posters[i]},d={...o};delete d.im;if(await put('posters/'+i,o.pt?null:d)){poser(posters,i,o.pt?null:d);$('afd').close();draw();say('Photo retirée.',()=>refaire(i,o))}};
$('afz').onclick=()=>{const{id:i,pt,nom}=ea,o=posters[i]?{...posters[i]}:null;$('afd').close();confirme('Supprimer cette affiche ?',nom,'Plus personne ne pourra la choisir. Les collages déjà notés restent.'+(pt?' Vous pourrez la remettre depuis cette page.':''),'Supprimer',async()=>{const z=await put('posters/'+i,pt?{...o,name:pt,pt:1,off:true}:null);if(z){poser(posters,i,z.doc);draw();say('Affiche supprimée.',()=>refaire(i,o))}})};
// Photos : téléchargées une seule fois, puis gardées sur le téléphone.
const enUrl=d=>{const b=atob(d.slice(d.indexOf(',')+1)),t=new Uint8Array(b.length);for(let i=0;i<b.length;i++)t[i]=b.charCodeAt(i);return URL.createObjectURL(new Blob([t],{type:d.slice(5,d.indexOf(';'))}))};
const garde=(i,d)=>{try{imgs[i]=enUrl(d)}catch{return}pose('affim-'+i,d)};
const oublie=g=>{try{Object.keys(localStorage).filter(k=>k.startsWith('affim-')&&!g.includes(k.slice(6))).forEach(k=>localStorage.removeItem(k))}catch{}};
let enc=false;
async function photos(){if(enc)return;enc=true;try{const W=[...new Set(Object.values(posters).map(p=>p.im).filter(Boolean))],av=Object.keys(imgs).length;for(const i of W)if(!imgs[i]){const d=lit('affim-'+i,null);if(d)garde(i,d)}
  if(Object.keys(imgs).length!=av)draw();const M=W.filter(i=>!imgs[i]);for(let k=0;k<M.length;k+=8){const z=await api('app_images',{ids:M.slice(k,k+8)});for(const i in z)garde(i,z[i]);draw()}oublie(W)}catch{}finally{enc=false}}
let fid=null; // conversation ouverte
function remark(){$('rx').placeholder="Dites ce qui ne va pas, ou ce que vous aimeriez dans l'appli.";$('rq').showModal();$('rx').focus()}
$('rnew').onclick=()=>remark();
const VER=document.currentScript?.src.match(/v=(\d+)/)?.[1]||'';
const contexte=()=>({vue:dv,tel:TEL=='ios'?'iPhone':TEL=='android'?'Android':'Ordinateur',appli:APPLI?'installée':'navigateur',ecran:innerWidth+'x'+innerHeight,version:VER});
const gesteR=async(i,g)=>{const z=await ecrire('app_remarque_geste',{remarque:i,geste:g});if(z){poser(rem,i,g=='effacer'?null:z.doc);draw();if($('fl').open)filUI()}return z};
$('rf').onsubmit=async e=>{e.preventDefault();const t=$('rx').value.trim();if(!t){$('rx').focus();return say('Écrivez votre message.')}
 await occupe('rqs','Envoi…',async()=>{const z=await ecrire('app_remarque',{remarque:null,texte:t,infos:{c:contexte()}});if(!z)return;
  poser(rem,z.doc.i,z.doc.doc);$('rx').value='';$('rq').close();draw();say('C’est envoyé. La réponse arrivera dans Plus, « Proposer une amélioration ».')})};
const etatR=m=>m.ok?['ok','Réglée']:mienne(m)?repR(m)?['sent',nonLu(m)?'Nouvelle réponse':'Réponse reçue']:m.cours?['','En cours']:['','Envoyée']:attend(m)?['sent','À traiter']:['',m.cours?'En cours':'Répondu'];
const signe=d=>d.ia?'Claude, assistant IA':d.by&&d.by==moi?.id?'Vous':d.n||'Compte supprimé';
function remarquesUI(){const L=Object.entries(rem).filter(([,m])=>R()>2||mienne(m)),av=([,m])=>nonLu(m)||attend(m)?0:1,der=([,m])=>suiteR(m).pop().at,T=L.sort((a,b)=>av(a)-av(b)||der(b)-der(a));
 const ligne=([i,m])=>{const[c,t]=etatR(m),d=repR(m);return`<button class="r rem" data-fi="${esc(i)}"><span class="tx"><span class="rh"><span class="et ${c}">${t}</span><small>${ago(der([i,m]))}</small></span><strong>${esc(m.t)}</strong><small>${[mienne(m)?'':esc(m.n||'Compte supprimé'),esc(m.l||'')].filter(Boolean).join(', ')}</small>${d?`<span class="ap"><span><b>${esc(signe(d))} :</b> ${esc(d.t)}</span></span>`:''}</span>${ico('chevron-right')}</button>`};
 const O=T.filter(([,m])=>!m.ok),F=T.filter(([,m])=>m.ok),ou=$('rl').querySelector('details')?.open;
 if(peindre($('rl'),(O.length?`<div class="groupe">${O.map(ligne).join('')}</div>`:`<p class="vide">${F.length?'Tout est réglé.':'Aucun message pour l’instant.'}</p>`)+(F.length?`<details class="groupe fo regle"><summary><span>Réglées (${F.length})</span>${ico('chevron-down','ch2')}</summary>${F.map(ligne).join('')}</details>`:''))&&ou&&F.length)$('rl').querySelector('details').open=true}
$('rl').onclick=e=>{const i=e.target.closest('[data-fi]')?.dataset.fi;if(i)fil(i)};
// ---- Une conversation
function fil(i){if(!rem[i])return;undo=null;tait();fid=i;$('flx').value='';$('flc')._h='';filUI();$('fl').showModal();fin();if(nonLu(rem[i]))gesteR(i,'lu')}
const fin=()=>{$('flc').scrollTop=$('flc').scrollHeight};
function filUI(){const m=rem[fid];if(!m)return $('fl').close();const[c,t]=etatR(m);
 $('flt').textContent=m.l||'Proposition';$('fle').className='et '+c;$('fle').textContent=t=='Nouvelle réponse'?'Réponse reçue':t;
 const bas=$('flc').scrollTop+$('flc').clientHeight>$('flc').scrollHeight-40;
 if(peindre($('flc'),suiteR(m).map(d=>`<div class="bu ${d.by&&d.by==moi?.id?'moi1':''}"><small>${esc(signe(d))}, ${esc(when(d.at))}</small><p>${esc(d.t)}</p></div>`).join(''))&&bas)fin();
 $('flo').textContent=m.ok?'Rouvrir':"C'est réglé";$('flx').placeholder=m.ok&&mienne(m)?'Toujours un souci ? Écrivez ici.':'Votre réponse…'}
$('flf').onsubmit=async e=>{e.preventDefault();const t=$('flx').value.trim();if(!t)return $('flx').focus();
 await occupe('fls','Envoi…',async()=>{const z=await ecrire('app_remarque',{remarque:fid,texte:t});if(!z)return;poser(rem,fid,z.doc.doc);$('flx').value='';draw();filUI();fin()})};
$('flo').onclick=async()=>{const k=rem[fid]?.ok,z=await gesteR(fid,k?'rouvrir':'ok');if(z&&!k){$('fl').close();say('C’est réglé.')}};
$('flr').onclick=()=>{const i=fid;$('fl').close();confirme('Effacer cette conversation ?','Toute la conversation disparaît, pour tout le monde.','','Effacer',async()=>{if(await gesteR(i,'effacer'))say('Conversation effacée.')})};
// Une réponse vient d'arriver : on le dit une fois par ouverture, le point rouge reste tant qu'elle n'est pas lue.
const annoncees=new Set();
function annonce(){if(dem>demVu&&vue!='comptes'&&!document.querySelector('dialog[open]')&&!pick&&!placing&&lit('affguide',0)){demVu=dem;return say(dem>1?`${dem} personnes attendent votre accord.`:'Une personne attend votre accord.',()=>{tait();undo=null;aller('comptes',true)},'Voir')}demVu=dem;
 const L=Object.entries(rem).filter(([i,m])=>nonLu(m)&&!annoncees.has(i+repR(m).at));if(!L.length||document.querySelector('dialog[open]')||pick||placing||vue=='remarques'||!lit('affguide',0))return;
 L.forEach(([i,m])=>annoncees.add(i+repR(m).at));const[i]=L.sort((a,b)=>repR(b[1]).at-repR(a[1]).at)[0];say('Vous avez une réponse.',()=>{tait();undo=null;aller('remarques',true);fil(i)},'Lire')}
// mairies
const MO="Panneaux d'affichage libre sur votre commune",body=()=>`Madame, Monsieur,

Je cherche les adresses des panneaux d'affichage libre de votre commune, pour coller uniquement là où c'est autorisé. Je n'ai pas trouvé cette liste en ligne.

Pourriez-vous m'envoyer l'adresse de chaque panneau, ou l'arrêté du maire qui fixe ces emplacements (article L. 581-13 du code de l'environnement) ?

Je vous remercie de votre aide.

${$('sg').value.trim()||'(votre nom)'}`;
const sig=()=>{$('mx').textContent=body();try{localStorage.setItem('affsig',$('sg').value)}catch{}if(vue=='mairies'&&ready)mairiesUI()};
try{$('sg').value=localStorage.getItem('affsig')||''}catch{}
$('mo').textContent=MO;sig();$('sg').oninput=sig;
$('mc').onclick=()=>$('sg').value.trim()?clip(MO+'\n\n'+body(),'Message copié.'):($('sg').focus(),say('Indiquez votre nom pour la signature.'));
// Trois groupes : ce qui reste à faire d'abord, puis les demandes en attente, puis les réponses.
const mailto=m=>`mailto:${m.m}?subject=${encodeURIComponent(MO)}&body=${encodeURIComponent(body())}`;
function mairieUI(m){const s=mst(m),d=mair[slug(m.c)],[cl,et]=s=='done'?['ok',d?'Réponse reçue':'Déjà en ligne']:s=='non'?['','Aucun panneau']:s=='sent'?['sent','Demandé']:['','À contacter'];
 return`<div class="mairie"><div class="rang"><strong>${esc(m.c)}</strong><span class="et ${cl}">${et}</span></div>${d?.note?`<p class="nm">${esc(d.note)}</p>`:''}<span class="em">${esc(m.m)}</span><a class="em" href="tel:${esc(m.t.replace(/ /g,''))}">${esc(m.t)}</a><div class="rang">${finie(m)?'':`<a class="mini" href="${esc(mailto(m))}">${ico('mail')}${s=='sent'?'Relancer':'Écrire'}</a>`}<button class="mini" data-ms="${esc(m.c)}">${finie(m)?'Rouvrir':s=='sent'?"J'ai la réponse":"C'est envoyé"}</button><button class="mini nu" data-cp="${esc(m.m)}">Copier l'adresse</button></div></div>`}
function mairiesUI(){const G=[['À contacter',m=>!finie(m)&&mst(m)!='sent'],['En attente de réponse',m=>mst(m)=='sent'],['Terminé',finie]];
 peindre($('ml'),G.map(([t,ok])=>{const l=MA.filter(ok);return l.length?`<h2 class="gt">${t} (${l.length})</h2><div class="groupe">${l.map(mairieUI).join('')}</div>`:''}).join(''))}
$('ml').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.cp)return clip(b.dataset.cp,'Adresse copiée.');
 const m=MA.find(x=>x.c==b.dataset.ms),i=slug(m.c),s=mst(m),old=mair[i]?{...mair[i]}:null,d={s:finie(m)?'todo':s=='sent'?'done':'sent',at:Date.now()};
 if(await put('mairies/'+i,d)){mair[i]=d;draw();say(m.c+' : suivi mis à jour.',async()=>{if(await put('mairies/'+i,old)){poser(mair,i,old);draw();tait()}})}};

// ---- Comptes (administrateur)
for(const i of['ivr','gmr'])$(i).innerHTML=Object.keys(ROL).map(k=>`<option value="${k}">${ROL[k][0]}</option>`).join('');
const dit=()=>{$('ivd').textContent=ROL[$('ivr').value][1];$('gmd').textContent=ROL[$('gmr').value]?.[1]||''};$('ivr').value='colleur';dit();$('ivr').onchange=$('gmr').onchange=dit;
// Ceux qui se sont inscrits avec le lien du groupe attendent ici : ils ne voient rien tant que leurs droits ne sont pas choisis.
function comptesUI(){if(!CPT)return;const I=CPT.invitations,D=CPT.membres.filter(m=>m.role=='attente'),M=CPT.membres.filter(m=>m.role!='attente'),g=CPT.groupe;
 peindre($('dem'),D.length?`<h2 class="gt">En attente de votre accord<span>${D.length}</span></h2><div class="groupe">${D.map(m=>`<button class="r" data-dm="${esc(m.id)}"><span class="tx"><strong>${esc(m.nom)}</strong><small>Inscription ${esc(ago(Date.parse(m.cree)))}. Touchez pour choisir ses droits.</small></span>${ico('chevron-right')}</button>`).join('')}</div>`:'');
 peindre($('gri'),g?`<p class="doux">Le lien marche jusqu'au ${esc(jour(g.expire))}.</p><button type="button" class="lien" data-ga="${esc(g.id)}">Annuler ce lien</button>`:'');
 peindre($('al'),(I.length?`<h2 class="gt">Liens en attente<span>${I.length}</span></h2><div class="groupe">${I.map(i=>`<div class="r"><span class="tx"><strong>${esc(i.nom)}</strong><small>${i.type=='mdp'?'Nouveau mot de passe':esc(droit(i.role))}, jusqu'au ${esc(jour(i.expire))}</small></span><button class="mini bad" data-an="${esc(i.id)}">Annuler</button></div>`).join('')}</div>`:'')
 +`<h2 class="gt">Membres<span>${M.length}</span></h2><div class="groupe">${M.map(m=>{const v=m.id==moi?.id,c=`<span class="tx"><strong>${esc(m.nom)}</strong><small>${esc(droit(m.role))}, ${m.actif?m.vu?'vu '+ago(Date.parse(m.vu)):'jamais connecté':'accès bloqué'}${m.accord===null?'. N’a pas encore donné son accord':''}</small></span>`;return v?`<div class="r">${c}<span class="va">Vous</span></div>`:`<button class="r${m.actif?'':' off'}" data-gm="${esc(m.id)}" aria-label="Gérer le compte de ${esc(m.nom)}">${c}${ico('chevron-right')}</button>`}).join('')}</div>`)}
async function comptes(){if(!S||R()<4)return;try{CPT=await api('app_comptes');if(vue=='comptes')comptesUI()}catch(e){if(!e.out&&!CPT)peindre($('al'),'<p class="vide">Connexion impossible pour le moment.</p>')}}
// Action d'administration : renvoie {z} ou false, et recharge la liste.
async function adm(fn,a){try{const z=await api(fn,a);comptes();return{z}}catch(e){if(!e.out)say(e.c?.startsWith('PT')?e.message:"Rien n'a été changé. Vérifiez la connexion et réessayez.");if(e.c=='PT403')load();return false}}
function lien(j,nom,mdp){$('lkt').textContent='Lien pour '+nom;$('lkl').innerHTML=fr(liste([navigator.share?'Touchez <b>« Envoyer »</b>, puis choisissez Messages, WhatsApp ou Mail.':'Touchez <b>« Copier »</b>, puis collez le lien dans un message.',`Envoyez-le à <b>${esc(nom)}</b>, et à personne d'autre.`,mdp?'La personne ouvre le lien et choisit son nouveau mot de passe.':'La personne ouvre le lien et choisit son mot de passe. L’appli lui explique la suite.']));$('lkn').textContent=`Envoyez-le maintenant : il ne sera plus affiché. Il marche une seule fois, pendant ${mdp?2:7} jours. Il faut l'ouvrir avec Safari sur iPhone, ou Chrome sur Android.`;$('ivu').hidden=!!navigator.share;
 $('ivu').value=location.origin+location.pathname+'#invitation='+j;$('ivs').hidden=!navigator.share;$('lk').showModal()}
$('ivf').onsubmit=async e=>{e.preventDefault();const nom=$('ivn').value.trim(),role=$('ivr').value;if(!nom){$('ivn').focus();return say('Indiquez son nom.')}
 const go=async()=>{const z=await adm('app_inviter',{nom,role});if(z){$('ivn').value='';$('ivr').value='colleur';dit();lien(z.z,nom)}};
 role=='admin'?confirme('Inviter un administrateur ?',nom,'Cette personne pourra créer et supprimer des comptes, sauf le sien.','Créer le lien',go):go()};
$('ivs').onclick=()=>navigator.share({text:"Voici ton lien pour l'appli de la tournée d'affichage. Ouvre-le avec Safari sur iPhone, ou Chrome sur Android :",url:$('ivu').value}).catch(()=>{});
$('ivc').onclick=()=>clip($('ivu').value,'Lien copié.');$('ivu').onfocus=()=>$('ivu').select();
// Lien du groupe : le même pour tous, sans aucun droit.
$('grb').onclick=()=>occupe('grb','Un instant…',async()=>{const z=await adm('app_groupe',{});if(!z)return;await comptes();const u=location.origin+location.pathname+'#invitation='+z.z,t=`Bonjour à tous. Voici le lien pour rejoindre notre appli d'affichage :\n${u}\n\nOuvrez-le avec Safari sur iPhone, ou Chrome sur Android. Écrivez votre nom et choisissez un mot de passe. Je vous donnerai ensuite l'accès.`;
 $('wal').innerHTML=fr(liste(['Touchez <b>« Ouvrir WhatsApp »</b>.','Choisissez votre groupe, puis envoyez le message.','Quand une personne s’inscrit, son nom apparaît dans cette page. Touchez-le pour <b>choisir ses droits</b>.']));
 $('wab').href='https://wa.me/?text='+encodeURIComponent(t);$('wac').onclick=()=>clip(t,'Message copié. Collez-le dans votre groupe.');$('wan').textContent=fr(`Le même lien sert à tout le groupe${CPT?.groupe?`, jusqu'au ${jour(CPT.groupe.expire)}`:''}. Il ne donne accès à rien sans votre accord.`);$('wa').showModal()});
$('gri').onclick=e=>{const i=e.target.closest('[data-ga]')?.dataset.ga;if(i)confirme('Annuler le lien du groupe ?','',"Plus personne ne pourra s'inscrire avec ce lien. Les personnes déjà inscrites gardent leur compte.",'Annuler le lien',async()=>{if(await adm('app_annuler',{invitation:i}))say('Lien annulé.')})};
let did_=null;const DM=()=>CPT?.membres.find(m=>m.id==did_);
$('dem').onclick=e=>{const i=e.target.closest('[data-dm]')?.dataset.dm;if(!i)return;did_=i;const m=DM();if(!m)return;$('dmt').textContent=m.nom;$('dmp').textContent=`Identifiant : ${m.identifiant}`;
 $('dml').innerHTML=`<div class="groupe">${['colleur','lecteur','responsable','admin'].map(k=>`<button type="button" class="r" data-dr="${k}"><span class="tx"><strong>${ROL[k][0]}</strong><small>${ROL[k][1]}</small></span>${ico('chevron-right')}</button>`).join('')}</div>`;$('dm').showModal();$('dm').scrollTop=0};
$('dml').onclick=e=>{const role=e.target.closest('[data-dr]')?.dataset.dr,m=DM();if(!role||!m)return;$('dm').close();const go=async()=>{if(await adm('app_membre',{membre:m.id,role,actif:true})){say(`${m.nom} peut entrer. Son rôle : ${droit(role).toLowerCase()}.`);load()}};
 role=='admin'?confirme('Donner tous les droits ?',m.nom,'Cette personne pourra créer et supprimer des comptes, sauf le sien.','Donner les droits',go):go()};
$('dmn').onclick=()=>{const m=DM();$('dm').close();if(m)confirme('Refuser cette personne ?',m.nom,"Son compte est supprimé. Elle ne verra rien de l'appli.",'Refuser',async()=>{if(await adm('app_supprimer_membre',{membre:m.id})){say(`${m.nom} n'a pas accès.`);load()}})};
let gid=null;const G2=()=>CPT?.membres.find(m=>m.id==gid);
$('al').onclick=e=>{const d=e.target.closest('[data-an],[data-gm]')?.dataset;if(!d)return;if(d.an){const i=CPT.invitations.find(x=>x.id==d.an);if(i)confirme('Annuler ce lien ?',i.nom,'Le lien déjà envoyé ne marchera plus.','Annuler le lien',async()=>{if(await adm('app_annuler',{invitation:i.id}))say('Lien annulé.')})}
 if(d.gm){gid=d.gm;const m=G2();$('gmt').textContent=m.nom;$('gmp').textContent=`Identifiant : ${m.identifiant}. Compte créé le ${jour(m.cree)}.${m.accord?` Accord donné le ${jour(m.accord)}.`:''}`;$('gmr').value=m.role;dit();$('gma').textContent=m.actif?"Bloquer l'accès":"Rendre l'accès";$('gmm').hidden=!m.actif;$('gm').showModal()}};
$('gmf').onsubmit=async e=>{e.preventDefault();const m=G2(),role=$('gmr').value;const go=async()=>{if(await adm('app_membre',{membre:m.id,role,actif:m.actif}))say(`${m.nom} : ${droit(role)}.`)};$('gm').close();
 role=='admin'&&m.role!='admin'?confirme('Donner tous les droits ?',m.nom,'Cette personne pourra créer et supprimer des comptes, sauf le sien.','Donner les droits',go):go()};
$('gma').onclick=async()=>{const m=G2();$('gm').close();const go=async()=>{if(await adm('app_membre',{membre:m.id,role:m.role,actif:!m.actif}))say(m.actif?`${m.nom} est déconnecté et n'a plus accès.`:`${m.nom} peut se reconnecter.`)};
 m.actif?confirme('Bloquer cet accès ?',m.nom,"La personne est déconnectée tout de suite. Vous pourrez lui rendre l'accès quand vous voudrez.",'Bloquer',go):go()};
$('gmm').onclick=async()=>{const m=G2();$('gm').close();const z=await adm('app_reinit',{membre:m.id});if(z)lien(z.z,m.nom,true)};
$('gms').onclick=()=>{const m=G2();$('gm').close();confirme('Supprimer ce compte ?',m.nom,'Ses collages restent, sans son nom. On ne peut pas revenir en arrière.','Supprimer',async()=>{if(await adm('app_supprimer_membre',{membre:m.id})){say('Compte supprimé.');load()}})};

// ---- Aide, installation sur l'écran d'accueil, visite guidée
const UA=navigator.userAgent,TEL=/iPhone|iPad|iPod/.test(UA)||/Macintosh/.test(UA)&&navigator.maxTouchPoints>1?'ios':/Android/.test(UA)?'android':'';
const APPLI=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
// Page ouverte à l'intérieur d'une autre appli (Messenger, Instagram…) : l'ajout à l'écran d'accueil n'y existe pas.
const DEDANS=!APPLI&&(/FBAN|FBAV|Instagram|Messenger|Snapchat|; wv\)/.test(UA)||TEL=='ios'&&!/Safari\//.test(UA));
let invite=null,quel=TEL||'ios';
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;if(vue=='aide')aideUI();if(!$('in').hidden)$('inc').innerHTML=fr(installer(TEL))});
const bt=(n,t)=>`<span class="bt">${ico(n)}${t||''}</span>`,liste=L=>`<ol class="pas">${L.filter(Boolean).map(t=>`<li>${t}</li>`).join('')}</ol>`;
function installer(q){const id=moi?.identifiant||$('nu').value.trim().toLowerCase(),im=`<img src="icones/${ESSAI?'essai-180.png?v=2':'icone-180.png'}" alt="" class="ipt">`,nomI=ESSAI?'ESSAI':'Affichage';
 if(DEDANS)return`<p class="info">Cette page est ouverte dans une autre appli. Copiez l'adresse, puis collez-la dans ${q=='android'?'Chrome':'Safari'}.</p><button type="button" class="go" data-in="copie">${ico('copy')}Copier l'adresse</button>`;
 const pb=`<details class="souci"><summary>Je ne trouve pas${ico('chevron-down','ch2')}</summary>`;
 return q=='android'?`${invite?`<button type="button" class="go" data-in="oui">${ico('smartphone')}Installer l'appli</button>`:liste([`Dans Chrome, touchez ${bt('ellipsis-vertical')} en haut à droite.`,"Touchez <b>« Installer »</b> ou <b>« Ajouter à l'écran d'accueil »</b>.",'Confirmez.',`Touchez la nouvelle icône ${im} <b>${nomI}</b> sur votre écran d'accueil.`])}
  ${pb}<p>Sur certains téléphones, il faut d'abord toucher « Installer et créer un raccourci ».</p><p>Avec un autre navigateur que Chrome, copiez l'adresse et collez-la dans Chrome.</p><button type="button" class="mini" data-in="copie">Copier l'adresse</button></details>`:
 `${liste([`En bas de l'écran, touchez ${bt('ellipsis')} puis ${bt('share','Partager')}. Si vous voyez déjà ${bt('share')}, touchez-le directement.`,`Faites défiler la liste, puis touchez ${bt('square-plus',"Sur l'écran d'accueil")}`,'Laissez <b>« Ouvrir comme app web »</b> allumé, puis touchez <b>« Ajouter »</b>.',`Fermez Safari. Touchez la nouvelle icône ${im} <b>${nomI}</b> sur votre écran d'accueil.`,`Reconnectez-vous une seule fois, avec ${id?`l'identifiant <b>${esc(id)}</b>`:'votre identifiant'} et votre mot de passe.`])}
  ${pb}<p>« Sur l'écran d'accueil » n'est pas dans la liste ? Descendez tout en bas, touchez « Modifier les actions », puis ajoutez-le.</p><p>Dans Chrome, le bouton ${bt('share')} est à droite de l'adresse, en haut.</p><p>Toujours rien ? Copiez l'adresse et collez-la dans Safari.</p><button type="button" class="mini" data-in="copie">Copier l'adresse</button></details>`}
document.addEventListener('click',async e=>{const d=e.target.closest('[data-in]')?.dataset.in;if(!d)return;if(d=='copie')return clip(location.origin+location.pathname,'Adresse copiée.');
 if(d=='oui'&&invite){const i=invite;invite=null;i.prompt();const c=await i.userChoice.catch(()=>null);if(!$('in').hidden){if(c?.outcome=='accepted')suite();else $('inc').innerHTML=fr(installer(TEL))}else aideUI()}});
const suite=()=>{if(moi?.accord===false)return ecran('od');if(moi?.role=='attente')return ecran('at');ecran(null);fit=null;draw();guideSi()};
$('inb').onclick=suite;
const leg=(g,t)=>`<li>${g}<span>${t}</span></li>`,mpx=(s,n)=>`<span class="mp ${s}">${affiche(n)}<u>${ico(s=='ok'?'check':'rotate-cw')}</u></span>`;
const legende=()=>`<ul class="leg">${leg(panneau('never'),'<b>À coller</b> : rien de collé.')}${leg(panneau('ok'),'<b>En place</b> : votre affiche est collée.')}${leg(panneau('old'),'<b>À refaire</b> : l’affiche est trop ancienne, arrachée ou recouverte.')}</ul>`;
let ouv='';
function aideUI(){const g=R(),S_=[
 g>1&&['Enregistrer un collage','check',liste(['Sur la carte, touchez le panneau où vous êtes.',"Touchez <b>« J'ai collé ici »</b>.","Touchez chaque affiche que vous avez collée. En haut, les places se remplissent.",'Quand tout est rempli, touchez <b>« Valider »</b>.'])+'<p>La date et votre nom sont notés tout seuls.</p><p><b>Deux fois la même affiche ?</b> Touchez-la deux fois. <b>Une erreur ?</b> Touchez l’affiche en haut pour l’enlever. <b>Pas assez d’affiches ?</b> Touchez « Je n’en ai collé que… ».</p><p>Une affiche proposée ne vous sert plus ? Touchez <b>« Enlever une affiche de la liste »</b>, sous les affiches.</p>'],
 ['Lire la carte','map','<p>De loin, chaque <b>rond bleu</b> est une ville. Le chiffre dit combien de panneaux il y a. <b>Touchez le rond</b> pour les voir.</p>'+legende()+`<ul class="leg">${leg(panneau('never',{n:1}),'<b>Numéro bleu</b> : étape de votre tournée.')}</ul><p>Quand une affiche est collée, on la voit sur le panneau. Écartez deux doigts sur la carte pour la voir en plus grand.</p><p>Les quatre boutons du haut trient les panneaux. <b>« Ma position »</b> montre où vous êtes. <b>« Vue du ciel »</b> affiche la photo du quartier.</p>`],
 ['Préparer une tournée','route',liste(["Ouvrez l'onglet <b>Tournée</b>, puis <b>« Choisir les villes »</b>.",'Cochez une ou plusieurs villes.','Touchez <b>« Calculer le trajet »</b>. L’appli vous dit combien d’affiches emporter.',`Touchez <b>« Démarrer »</b> : ${GPS()} vous guide.`,g>1&&"À chaque arrêt, revenez ici et touchez <b>« J'ai collé »</b>."])+'<p>Si le téléphone demande votre position, touchez « Autoriser ». Sinon le trajet part du premier panneau.</p><p>'+GPS()+' s’ouvre à la place de l’appli ? C’est normal. Pour revenir, touchez de nouveau l’icône de l’appli.</p><p>Vous voulez seulement quelques panneaux ? Touchez <b>« Choisir panneau par panneau »</b>.</p>'],
 ['Plus de 9 panneaux à faire','navigation',(ICI()?'<p>Vous utilisez <b>HERE WeGo</b> : tous les arrêts partent d’un coup, jusqu’à 50.</p>'+liste(['Préparez votre tournée comme d’habitude.','Touchez <b>« Suivre tout le trajet »</b> dans l’onglet Tournée.','HERE WeGo s’ouvre avec tous les arrêts, dans le bon ordre. Lancez le guidage.',g>1&&"À chaque arrêt, revenez ici et touchez <b>« J'ai collé »</b>."])
  +'<p>Vous avez changé la tournée ? Touchez de nouveau le bouton pour renvoyer le trajet.</p><p>Vous préférez Google Maps ? Touchez <b>« Revenir à Google Maps »</b>, tout en bas de l’onglet Tournée.</p>'
  :'<p>Google Maps ne prend que 9 arrêts à la fois. Vous avez deux solutions.</p><p><b>1. Garder Google Maps.</b> L’appli coupe le trajet en parties. Faites la partie 1, puis revenez toucher <b>« Démarrer la partie 2 »</b>.</p><p><b>2. Tout faire d’un coup.</b> Il faut une autre appli gratuite, HERE WeGo. À faire une seule fois :</p>'
  +liste(['Préparez une tournée de plus de 9 panneaux.','Dans l’onglet Tournée, touchez <b>« Je veux tous les arrêts d’un coup »</b>.','Touchez <b>« Installer HERE WeGo »</b>, puis ouvrez-la et autorisez la position.',"Revenez dans cette appli et touchez <b>« C'est installé »</b>."])+'<p>Ensuite, <b>« Suivre tout le trajet »</b> ouvre tous les arrêts dans HERE WeGo.</p>')],
 g>1&&["Nombre d'affiches par panneau",'image',"<p>Touchez un panneau, puis <b>+</b> ou <b>−</b> à côté de « Nombre d'affiches sur ce panneau ».</p><p>Quand vous préparez une tournée, l'appli fait le total à emporter et vous prévient si un nombre manque.</p>"],
 g>2&&['Mettre vos affiches en photo','camera',liste(['Ouvrez <b>Plus</b>, puis <b>« Affiches »</b>.','Touchez <b>« Ajouter une affiche »</b>, prenez la photo et donnez-lui un nom.','Choisissez son parti, puis <b>« Enregistrer »</b>.'])+'<p><b>Enlever une affiche pour tout le monde</b> : dans la même page, touchez-la, puis <b>« Supprimer cette affiche »</b>. Pour un parti, vous pourrez la remettre tout en bas de la page.</p>'],
 ["Photo de l'endroit",'camera','<p>Elle aide à trouver un panneau la première fois.</p>'+(g>1?liste(['Devant le panneau, touchez-le sur la carte.',"Touchez <b>« Ajouter une photo de l'endroit »</b>, puis prenez la photo.",'Montrez le panneau et ce qu’il y a autour : une rue, un mur, un arrêt de bus.']):'')+"<p>Pour l’agrandir, touchez-la. En tournée, touchez <b>« Voir la photo de l'endroit »</b> sous le prochain arrêt.</p><p>Évitez les visages et les plaques de voiture.</p>"],
 g>1&&['Retirer une affiche','trash-2',liste(['Touchez le panneau.','Sous l’affiche, touchez <b>« Retirer cette affiche »</b>.','Touchez <b>« Retirer »</b> pour confirmer.'])+'<p>Le panneau redevient vide.</p>'],
 g>1&&['Affiche arrachée ou recouverte','flag',liste(['Touchez le panneau.','Touchez <b>« Arrachée ou recouverte »</b>.',"Dites s'il n'y a plus rien, ou touchez le parti qui a collé par-dessus."])],
 g>1&&['Je me suis trompé','undo-2',"<p>Juste après, touchez <b>« Annuler »</b> dans le message en haut de l'écran.</p><p>Plus tard, touchez le panneau, puis <b>« Retirer cette affiche »</b>.</p>"],
 g>2&&["Mettre la photo d'une affiche",'camera',liste(['Ouvrez <b>Plus</b>, puis <b>Affiches</b>.','Touchez <b>« Ajouter une affiche »</b>.','Prenez-la en photo, donnez-lui un nom, puis touchez <b>« Enregistrer »</b>.'])],
 g>2&&['Ajouter ou corriger un panneau','plus',liste(['Devant le panneau, ouvrez la <b>Carte</b> et touchez <b>« Ajouter un panneau ici »</b>.','Si le repère n’est pas au bon endroit, déplacez la carte. Puis <b>« Valider ici »</b>.','Indiquez le nombre d’affiches, puis touchez <b>« Ajouter ce panneau »</b>.'])+'<p><b>Sans être sur place</b> : onglet Liste, bouton <b>« Ajouter »</b> en haut à droite.</p><p><b>Corriger l’adresse, déplacer ou supprimer</b> : touchez le panneau, puis <b>« Modifier le panneau »</b>.</p>'],
 ['Être prévenu sur son téléphone','bell',liste(['Ouvrez <b>Plus</b>, puis <b>« Mes alertes »</b>.','Choisissez vos villes.','Touchez <b>« Activer les alertes »</b>, puis <b>« Autoriser »</b>.'])+"<p>Vous recevez un message avec l'adresse quand une affiche y est arrachée ou recouverte. Touchez le message pour ouvrir le panneau.</p><p>Pas de message si l'affiche collée par-dessus est du Rassemblement national ou d'Identité-Libertés.</p>"],
 ['Le classement des colleurs','trophy',"<p>Ouvrez <b>Plus</b>, puis <b>« Classement des colleurs »</b>. On y voit qui a collé le plus de panneaux ce mois-ci.</p><p>Chaque panneau que vous enregistrez avec « J'ai collé ici » vaut un point.</p><p>Participer est facultatif. Pour entrer ou sortir, utilisez le bouton <b>« Apparaître dans le classement »</b>, sur la même page.</p>"],
 ['Le texte est trop petit','a-large-small','<p>Ouvrez <b>Plus</b>. À <b>« Taille du texte »</b>, touchez <b>« Grand »</b> ou <b>« Très grand »</b>.</p>'],
 ['Proposer une amélioration','message-square-text','<p>Ouvrez <b>Plus</b>, puis <b>« Proposer une amélioration »</b>.</p><p>La réponse arrive au même endroit. Un rond rouge vous prévient. Vous pouvez répondre à votre tour.</p><p>Un souci sur un panneau ? Écrivez-le au même endroit, avec son adresse.</p>'],
 g>3&&["Inviter un groupe WhatsApp",'users-round',liste(['Ouvrez <b>Plus</b>, puis <b>Comptes</b>.','Touchez <b>« Envoyer le lien au groupe »</b>, puis <b>« Ouvrir WhatsApp »</b>.','Choisissez votre groupe et envoyez. Chacun crée son compte avec le même lien.','Les noms arrivent dans <b>Comptes</b>. Touchez un nom et <b>choisissez ses droits</b>.'])+"<p>Tant que vous n'avez pas choisi, la personne ne voit rien. Si vous ne la connaissez pas, touchez <b>« Refuser cette personne »</b>.</p><p>Pour une seule personne, vous pouvez aussi utiliser <b>« Inviter une seule personne »</b>, juste en dessous.</p>"],
 g>3&&["Changer les droits de quelqu'un",'users-round',liste(['Ouvrez <b>Plus</b>, puis <b>Comptes</b>.','Touchez le nom de la personne.','Choisissez son rôle, puis <b>« Enregistrer »</b>.'])+`<p><b>Colleur</b> : ${ROL.colleur[1]}</p><p><b>Lecture seule</b> : ${ROL.lecteur[1]}</p><p><b>Responsable</b> : ${ROL.responsable[1]}</p><p><b>Administrateur</b> : ${ROL.admin[1]}</p><p>Seul un administrateur peut changer les droits. Personne ne peut changer les siens.</p>`],
 ...(parleOff()?[['Les panneaux officiels','flag',`<p>Ce sont les panneaux que chaque commune installe pour la présidentielle. ${campagne()=='avant'?`Ils arriveront tout seuls sur la carte le ${jour(CAMP.d+'T12:00')}.`:'Ils ont une bande violette sur la carte.'}</p>`+liste([g>1&&"Touchez le panneau, collez votre affiche, puis touchez <b>« J'ai collé ici »</b>.",'Collez seulement sur l’emplacement de votre candidat.','Pour ne voir que les libres ou que les officiels, touchez <b>« Libres »</b> ou <b>« Officiels »</b> en haut de la carte.'])]]:[]),
 ['Vos données et votre compte','shield-check',"<p>Votre nom reste écrit deux semaines sur vos collages, puis l'appli l'efface. Le classement, facultatif, garde seulement votre total.</p>"+liste(['Ouvrez <b>Plus</b>, puis <b>« Vos données »</b>.','Pour savoir ce que l’appli garde, touchez <b>« Voir mes données »</b>.','Pour tout arrêter, touchez <b>« Supprimer mon compte »</b>.'])+"<p>Un compte qui n'est pas ouvert pendant 6 mois est supprimé tout seul.</p>"+(g>3?"<p>Chaque personne donne son accord en créant son compte. Dans <b>Comptes</b>, touchez son nom pour voir la date.</p>":'')],
 ['Mot de passe oublié','key-round',g>3?'<p>Ouvrez Plus, puis Comptes. Touchez la personne, puis <b>« Nouveau mot de passe »</b> et envoyez-lui le lien.</p><p>Pour vous-même, demandez à un autre administrateur.</p>':"<p>Demandez à votre administrateur un lien de nouveau mot de passe. Il suffit de l'ouvrir et d'en choisir un autre.</p>"],
 ['Ça ne marche pas','info',"<p>Vérifiez que le téléphone a du réseau, puis fermez l'appli et rouvrez-la. Rien de ce qui a été enregistré n'est perdu.</p>"]].filter(Boolean);
 peindre($('ai'),`<button class="r profil" data-gu><span class="ic">${ico('play')}</span><span class="tx"><strong>Revoir la visite guidée</strong><small>Une minute pour tout comprendre</small></span>${ico('chevron-right')}</button>
 ${APPLI?'':`<details class="groupe fo" data-o="ins" ${ouv=='ins'?'open':''}><summary><span class="ic">${ico('smartphone')}</span><span>Mettre l'appli sur l'écran d'accueil</span>${ico('chevron-down','ch2')}</summary><div>${DEDANS?'':`<div class="seg"><button data-q="ios" aria-pressed="${quel=='ios'}">iPhone</button><button data-q="android" aria-pressed="${quel=='android'}">Android</button></div>`}${installer(quel)}</div></details>`}
 <h2 class="gt">Comment faire</h2><div class="groupe fos">${S_.map(([t,i,h])=>`<details class="fo" data-o="${esc(t)}" ${ouv==t?'open':''}><summary><span class="ic">${ico(i)}</span><span>${t}</span>${ico('chevron-down','ch2')}</summary><div>${h}</div></details>`).join('')}</div>
 <div class="groupe bloc"><strong>Vous n'avez pas trouvé ?</strong><p class="doux">Posez votre question. La réponse arrivera dans l'appli.</p><button class="go" data-qr>${ico('message-square-text')}Poser une question</button></div>`)}
$('ai').onclick=e=>{const b=e.target.closest('[data-gu],[data-q],[data-qr]');if(!b)return;if('qr'in b.dataset)return remark();if(b.dataset.q){quel=b.dataset.q;ouv='ins';aideUI()}else guide()};
// Une seule réponse ouverte à la fois, et on garde sa place si la page se redessine.
$('ai').addEventListener('toggle',e=>{const d=e.target;if(!d.dataset.o)return;if(d.open){ouv=d.dataset.o;$('ai').querySelectorAll('[data-o][open]').forEach(x=>{if(x!=d)x.open=false})}else if(ouv==d.dataset.o)ouv=''},true);
// Visite guidée : à la première ouverture, puis depuis l'aide.
let GE=[],gi=0;
const guideSi=()=>{if(!lit('affguide',0)&&ready&&!inv&&!document.body.classList.contains('out')&&!document.querySelector('dialog[open]')&&!pick&&!placing)setTimeout(guide,500)};
function guide(){if(document.querySelector('dialog[open]')||document.body.classList.contains('out'))return;tait();if(vue!='carte')aller('carte');const g=R(),nav=v=>()=>document.querySelector(`#nav [data-v=${v}]`);
 const pres=()=>{const m=$('map').getBoundingClientRect(),cx=m.left+m.width/2,cy=m.top+m.height*.52,D=[...document.querySelectorAll('#map .tp > *, #map .vrond')].map(e=>{const b=e.getBoundingClientRect();return[Math.hypot(b.left+b.width/2-cx,b.top+b.height/2-cy),e,b]}).filter(([,,b])=>b.top>m.top+150&&b.bottom<m.bottom-110&&b.left>m.left+8&&b.right<m.right-8).sort((a,b)=>a[0]-b[0]);return D[0]?.[1]};
 GE=[{t:`Bienvenue${moi?.nom?', '+moi.nom:''}`,h:"<p>On vous montre l'essentiel. Ça prend une minute.</p>",s:'Commencer',p:'Passer'},
  {t:document.querySelector('#map .vrond')?'Chaque rond est une ville. Touchez-le':'Chaque petit panneau est un endroit où coller',h:`${document.querySelector('#map .vrond')?'<p>Vous verrez alors ses panneaux :</p>':''}<ul class="leg">${leg(panneau('never'),'<b>À coller</b>')}${leg(panneau('ok'),'<b>En place</b>')}${leg(panneau('old'),'<b>À refaire</b>')}</ul>`,c:pres,carte:1},
  g>1?{t:"Vous venez de coller ? Dites-le ici",h:`<p>Touchez le panneau, puis « J'ai collé ici », puis vos affiches.</p><div class="mime" aria-hidden="true"><div>${[...names(),'A','B','C'].slice(0,3).map((n,i)=>`<span class="${i?'':'ch1'}">${affiche(n)}</span>`).join('')}</div><span class="go">J'ai collé ici</span></div>`}:null,
  {t:'Plusieurs panneaux à faire ?',h:"<p>Cochez vos villes dans l'onglet <b>Tournée</b>. L'appli trouve le chemin le plus court et l'ouvre dans "+GPS()+".</p>",c:nav('tour')},
  g>2&&!large.matches?{t:'Un panneau manque ?',h:"<p>Mettez-vous devant et touchez ce bouton. Le téléphone trouve l'adresse tout seul.</p>",c:()=>$('ici').offsetParent&&$('ici')}:null,
  {t:"Besoin d'aide ?",h:"<p>Tout est expliqué dans l'onglet <b>Aide</b>, étape par étape. Vous pourrez aussi y revoir cette visite.</p>",c:nav('aide')},
  TEL&&!APPLI?{t:"Gardez l'appli sous la main",h:"<p>Mettez-la sur l'écran d'accueil de votre téléphone. Elle s'ouvrira comme vos autres applis.</p>",s:'Voir comment',p:'Plus tard',f:()=>{ouv='ins';quel=TEL;aller('aide')}}:null].filter(Boolean);
 gi=0;$('gd').showModal();montre()}
function montre(){const e=GE[gi],d=gi==GE.length-1;$('gdn').textContent=gi?`${gi} sur ${GE.length-1}`:'';$('gdt').textContent=fr(e.t);$('gdc').innerHTML=fr(e.h);$('gds').textContent=e.s||(d?"C'est parti":'Suivant');$('gdp').textContent=e.p||'Retour';cale();$('gdt').focus({preventScroll:true})}
function cale(){if(!$('gd').open)return;const T=$('trou').style,B=$('bulle').style,H=innerHeight,h=$('bulle').offsetHeight;let c=GE[gi].c?.();
 // la bulle cacherait le panneau montré : on remonte un peu la carte
 if(c&&GE[gi].carte){const b=c.getBoundingClientRect(),d=b.bottom+12+h+28-H;if(d>0&&b.top-d>$('haut').getBoundingClientRect().bottom-6)map.panBy([0,d],{animate:false})}
 if(c){const b=c.getBoundingClientRect(),m=c.closest('#nav')?2:12;if(H-b.bottom-m<h+20&&b.top-m<h+20)c=null}
 $('trou').classList.toggle('nu',!c);if(!c){T.left=T.top=T.width=T.height='';B.top=Math.max(16,(H-h)/2)+'px';return}
 const r=c.getBoundingClientRect(),m=c.closest('#nav')?2:12;T.left=r.left-m+'px';T.top=r.top-m+'px';T.width=r.width+2*m+'px';T.height=r.height+2*m+'px';
 const bas=H-r.bottom-m,hau=r.top-m;B.top=(bas>=h+20?r.bottom+m+14:hau>=h+20?r.top-m-14-h:Math.max(12,bas>hau?H-h-12:12))+'px'}
$('gds').onclick=()=>{const e=GE[gi];if(gi<GE.length-1){gi++;montre()}else{$('gd').close();e.f?.()}};
$('gdp').onclick=()=>{if(GE[gi].p)$('gd').close();else{gi--;montre()}};
$('gd').addEventListener('close',()=>pose('affguide',1));addEventListener('resize',cale);

// ---- Connexion et invitation
const dire=(i,t)=>{$(i).hidden=!t;$(i).textContent=t||''};
function ecran(w,t){const o=!!w;document.body.classList.toggle('out',o);$('auth').hidden=!o;$('lf').hidden=w!='lf';$('nf').hidden=w!='nf';$('in').hidden=w!='in';$('at').hidden=w!='at';$('od').hidden=w!='od';if(w=='lf'){dire('lm',t);dire('li',APPLI&&!lit('affdeja',0)?"Première ouverture de l'appli : connectez-vous une seule fois, avec l'identifiant et le mot de passe que vous avez choisis.":'')}}
function vider(){al=null;ali=false;reins=false;document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(placing)unplace();ready=false;dem=demVu=0;PTS=[];CLA=new Set();moi=CPT=null;docs={};posters={};mair={};rem={};stopPick();f.com=f.et=f.q=$('q').value='';fit=null;n++}
function partir(t){garder(null);pose('affbase',null);poserBase(null);pose('affmoi',null);imgs={};oublie([]);window.caches?.delete('lieux').catch(()=>{});pose('affder',null);pose('affrec',null);pose('affcache',null);vider();vue='carte';keep();for(const i in mk){mk[i].remove();delete mk[i]}vm.forEach(m=>m.remove());vm=[];['list','v-tour','bas','fi','vll','alc','cl','rl','flc','pl','ml','com','dem','gri','mdc','odb'].forEach(i=>{$(i).innerHTML='';$(i)._h=null});ecran('lf',t)}
function entrer(v){garder(v);if(APPLI)pose('affdeja',1);pose('affmoi',null);try{localStorage.removeItem('affcode')}catch{}vider();history.replaceState(null,'',location.pathname+location.search);vue='carte';ecran(null);info('Chargement des collages…');draw();load()}
// Après une inscription sur téléphone : l'installation d'abord, la visite ensuite.
function accueillir(v){const n=['compte','groupe'].includes(iv?.type)&&TEL&&!APPLI;entrer(v);if(n){$('inc').innerHTML=fr(installer(TEL));ecran('in');$('auth').scrollTop=0}}
// Compte créé avec le lien du groupe : on attend l'accord d'un administrateur. L'appli revérifie toute seule.
function attendre(){ready=false;info();$('atp').textContent=fr(`Bonjour ${moi.nom}, votre compte est créé.`);if($('in').hidden)ecran('at')}
// ---- Vos données : l'accord, le texte d'information, voir et effacer. La base refuse tout tant que l'accord n'est pas donné.
// TEXTE est le numéro du texte ci-dessous, gardé avec l'accord. S'il change vraiment : l'augmenter ici et dans prive.texte_accord().
const TEXTE=1,TEXTE_DU='29 décembre 2026';
const qui=()=>resp?`<b>${esc(resp.nom)}</b>`:"La personne qui vous a invité",mel=()=>resp?`<a href="mailto:${esc(resp.mail)}">${esc(resp.mail)}</a>`:'cette personne';
const garderResp=r=>{if(r&&JSON.stringify(r)!=JSON.stringify(resp)){resp=r;pose('affresp',r)}};
const enBref=()=>fr(`L'appli garde votre nom, vos collages et vos messages, pour organiser l'affichage. Les autres membres voient qui a collé. ${qui()} en est responsable. Vous pourrez changer d'avis quand vous voulez.`);
function accorder(){ready=false;info();if($('od').hidden)document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('odb').textContent=fr(`Bonjour ${moi.nom}. Avant de continuer, l'appli a besoin de votre accord.`);$('odt').innerHTML=enBref();if($('in').hidden)ecran('od')}
$('ody').onclick=()=>occupe('ody','Un instant…',async()=>{try{await api('app_accord',{texte:TEXTE,classement:$('odc').checked});await load()}catch(e){if(!e.out)say(e.c?.startsWith('PT')?e.message:'Connexion impossible pour le moment. Réessayez.')}});
$('odn').onclick=()=>partirPour("Sans votre accord, l'appli ne peut pas garder votre compte. Il est supprimé tout de suite, avec votre nom.");
function vosDonnees(){const co=!!(S&&moi);
 $('vdc').innerHTML=fr(`<p class="info">L'appli garde le strict nécessaire pour organiser l'affichage. Rien n'est vendu. Il n'y a pas de publicité.</p>
 ${co?`<div class="vda"><button type="button" class="sec" data-md>${ico('search')}Voir mes données</button><button type="button" class="sec bad" data-px>${ico('trash-2')}Supprimer mon compte</button></div>`:''}
 <h3>Qui est responsable ?</h3><p>${qui()}. Pour une question ou une demande, écrivez à ${mel()}. Vous aurez une réponse en un mois au plus.</p>
 <h3>À quoi ça sert ?</h3><p>À savoir quels panneaux sont collés, préparer les tournées et, si vous le voulez, vous classer et vous alerter. À rien d'autre.</p>
 <h3>Qu'est-ce que l'appli garde ?</h3><ul><li>Votre nom, votre identifiant, votre rôle, la date de votre accord et de votre dernière visite. Votre mot de passe est brouillé : personne ne peut le lire.</li><li>Vos collages : le panneau, l'affiche, le jour et l'heure.</li><li>Les photos des endroits, sans le nom de la personne qui les a prises, ni l'heure, ni la position.</li><li>Si vous participez au classement : votre total de chaque mois.</li><li>Vos messages dans « Proposer une amélioration », avec votre type de téléphone.</li><li>Si vous activez les alertes : vos villes, vos signalements et l'adresse technique de votre téléphone.</li><li>Pour la sécurité : l'adresse internet (IP) et le type de téléphone de vos connexions.</li></ul>
 <h3>Pourquoi votre accord ?</h3><p>Avoir un compte ici peut montrer vos opinions politiques. La loi interdit de garder ce genre d'information sans votre accord (article 9 du RGPD). Vous pouvez refuser. Vous pouvez aussi changer d'avis plus tard, en supprimant votre compte.</p><p>Le classement et les alertes sont facultatifs. Vous pouvez les arrêter à tout moment, dans leur page, sans perdre votre compte.</p>
 <h3>Qui les voit ?</h3><p>Les membres acceptés voient qui a collé, et le classement de ceux qui y participent. Les responsables lisent les messages. Les administrateurs voient la liste des comptes.</p><p>Claude, l'assistant IA de la société américaine Anthropic, aide à entretenir l'appli et lit les messages « Proposer une amélioration ». N'y mettez rien de personnel.</p>
 <h3>Où sont-elles ?</h3><p>Sur un serveur à Paris, chez Supabase. Les pages de l'appli viennent de Render. Ces deux sociétés américaines sont tenues par contrat de respecter les règles européennes.</p><p>D'autres services reçoivent le minimum : l'IGN pour la carte et les adresses, FOSSGIS pour le trajet (votre position y est arrondie à 100 m), Google Maps ou HERE WeGo si vous ouvrez un trajet, Apple, Google ou un autre selon votre téléphone pour livrer les alertes.</p>
 <h3>Pendant combien de temps ?</h3><ul><li><b>Votre nom sur un collage</b> : 2 semaines. Le collage reste, sans votre nom.</li><li><b>Votre compte et vos points</b> : jusqu'à ce que vous le supprimiez, ou 6 mois sans ouvrir l'appli.</li><li><b>Vos messages</b> : 6 mois après le dernier de la conversation.</li><li><b>Vos signalements</b> : 2 semaines.</li></ul>
 <h3>Quels sont vos droits ?</h3><p>Vous pouvez voir vos données, les récupérer, les faire corriger, les faire effacer ou en limiter l'usage. Écrivez à ${mel()}${co?', ou utilisez les deux boutons en haut de cette page':''}.</p><p>Si la réponse ne vous convient pas, vous pouvez vous plaindre à la CNIL : <a href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noopener">www.cnil.fr</a>.</p>
 <h3>Et sur votre téléphone ?</h3><p>L'appli y garde votre connexion, vos réglages et votre tournée. Elle ne vous suit pas et ne mesure rien.</p>
 <p class="doux">Texte du ${TEXTE_DU}.</p>`);if(!$('vd').open)$('vd').showModal();$('vd').scrollTop=0}
document.addEventListener('click',e=>{if(!e.target.closest('[data-vd]'))return;e.preventDefault();$('ac').close();vosDonnees()});
$('vdc').onclick=e=>{const b=e.target.closest('[data-md],[data-px]');if(!b)return;if('px'in b.dataset){$('vd').close();return partirPour("Votre accès, votre nom et vos points sont effacés tout de suite.")}mesDonnees(b)};
// Tout ce que la base garde sur la personne, en clair, à copier si elle veut.
async function mesDonnees(b){b.disabled=true;let z;try{z=await api('app_mes_donnees')}catch(e){b.disabled=false;return rate(e)}b.disabled=false;
 const c=z.compte,d=t=>new Date(typeof t=='string'?Date.parse(t):+t).toLocaleString('fr-FR',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}),B=(t,L,v)=>`<h3>${t}</h3>${L.length?`<ul>${L.map(x=>`<li>${x}</li>`).join('')}</ul>`:`<p>${v}</p>`}`,mo=m=>new Date(+m.slice(0,4),+m.slice(5)-1,1).toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
 $('mdc').innerHTML=fr(B('Votre compte',[`Nom : ${esc(c.nom)}`,`Identifiant : ${esc(c.identifiant)}`,`Rôle : ${c.role=='attente'?'en attente':esc(droit(c.role).toLowerCase())}`,`Créé le ${d(c.cree)}`,c.vu?`Dernière visite : ${d(c.vu)}`:'',c.accord?`Accord donné le ${d(c.accord)}`:'Accord pas encore donné',c.role=='attente'?'':`Classement : ${c.classe?'vous y participez':'vous n’y êtes pas'}`].filter(Boolean))
 +B('Collages où votre nom est écrit',z.collages.map(x=>`${d(x.at)} : ${esc(x.p)}, ${esc([x.lieu,x.ville].filter(Boolean).join(', '))}`),'Aucun en ce moment.')
 +B('Vos points des semaines passées',z.points.map(p=>`${mo(p.m)} : ${px(p.k)}`),'Aucun en ce moment.')
 +B('Vos messages',z.messages.map(x=>`${d(x.at)} : ${esc(x.t)}${x.c?` (${esc([x.c.tel,x.c.appli,x.c.ecran].filter(Boolean).join(', '))})`:''}`),'Aucun.')
 +B('Vos alertes',[...(z.villes.length?['Villes suivies : '+esc(z.villes.map(v=>COM.find(k=>slug(k)==v)||v).join(', '))]:[]),...(z.appareils?[`Alertes activées sur ${z.appareils>1?z.appareils+' appareils':'1 appareil'}`]:[]),...z.signalements.map(a=>`${d(a.cree)} : ${a.type=='arrachee'?'affiche arrachée':'affiche recouverte'}, ${esc([a.lieu,a.ville].filter(Boolean).join(', '))}`)],'Aucune.')
 +B('Vos connexions ouvertes',z.connexions.map(x=>`${d(x.cree)}, adresse internet ${esc(x.ip||'inconnue')}, ${esc(x.tel||'appareil inconnu')}`),'Aucune.'));
 $('vd').close();$('md').showModal();$('md').scrollTop=0}
$('mdb').onclick=()=>clip("Ce que l'appli garde sur moi\n\n"+[...$('mdc').children].map(e=>e.tagName=='UL'?[...e.children].map(l=>'- '+l.textContent).join('\n')+'\n':e.textContent+(e.tagName=='P'?'\n':'')).join('\n'),'Copié. Vous pouvez le coller dans un message.');
// Retirer son accord, c'est partir : le compte est supprimé sur le serveur, puis tout est effacé du téléphone.
const partirPour=t=>confirme('Supprimer votre compte ?',moi?.nom||'',t+" Vos collages et vos messages restent, sans votre nom. On ne peut pas revenir en arrière.",'Supprimer',async()=>{
 try{await api('app_partir')}catch(e){if(!e.out)say(e.c?.startsWith('PT')?e.message:"Rien n'a été supprimé. Vérifiez la connexion et réessayez.");return}
 pose('affpush',null);const a=PUSH?await abo().catch(()=>null):null;if(a)a.unsubscribe().catch(()=>{});tour=null;keepT();partir('');dire('li','Votre compte est supprimé.')});
$('odx').onclick=()=>sortir();
$('atb').onclick=()=>occupe('atb','Vérification…',async()=>{await load();if(moi?.role=='attente')say("Pas encore. Prévenez la personne qui gère l'appli si c'est long.")});
const info=t=>{$('msg').hidden=!t;$('msg').textContent=t||''};
const souci=(e,t)=>e.s==429?"Trop d'essais. Attendez quelques minutes.":e.s==400?t:'Connexion impossible pour le moment. Vérifiez le réseau et réessayez.';
const faible=(p,i)=>[...p].length<10?'Le mot de passe doit faire au moins 10 caractères.':i&&p.toLowerCase().includes(i)?"Le mot de passe ne doit pas contenir l'identifiant.":'';
document.addEventListener('click',e=>{const i=e.target.dataset?.eye;if(!i)return;const v=$(i).type=='password';$(i).type=v?'text':'password';e.target.textContent=v?'Cacher':'Voir'});
const cache=()=>document.querySelectorAll('[data-eye]').forEach(b=>{$(b.dataset.eye).type='password';b.textContent='Voir'});
$('lf').onsubmit=e=>{e.preventDefault();const i=$('lu').value.trim().toLowerCase(),p=$('lp').value;if(!i||!p){$(i?'lp':'lu').focus();return dire('lm','Indiquez votre identifiant et votre mot de passe.')}
 dire('lm');occupe('lb','Connexion…',async()=>{try{const v=await connecter(i,p);$('lp').value='';cache();entrer(v)}catch(e){dire('lm',souci(e,'Identifiant ou mot de passe incorrect.'))}})};
let inv=location.hash.match(/^#invitation=([0-9a-f]{48})$/)?.[1],iv=null;const fn=b=>http('POST','/functions/v1/comptes',b);
$('nl').onclick=()=>{history.replaceState(null,'',location.pathname+location.search);inv=null;if(S){ecran(null);fit=null;draw();load()}else ecran('lf')};
const enId=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'').slice(0,30);let nuM=false;
$('nn').oninput=()=>{if(!nuM)$('nu').value=enId($('nn').value)};$('nu').oninput=()=>{nuM=!!$('nu').value};
$('nc1').onchange=()=>{if($('nc1').checked)dire('nce')};
async function invitation(){ecran('nf');$('nl').hidden=true;dire('nm');
 try{iv=await fn({action:'verifier',jeton:inv});garderResp(iv.resp);$('nrt').innerHTML=enBref();$('nc1').checked=$('nc2').checked=false;dire('nce');const m=iv.type=='mdp',gr=iv.type=='groupe';if(gr&&S)return $('nl').onclick(); // déjà inscrit : le lien du groupe ouvre simplement l'appli
  $('nnl').hidden=!gr;$('nt').textContent=m?'Nouveau mot de passe':'Créer mon compte';$('nb').textContent=m?'Enregistrer le mot de passe':'Créer mon compte';$('nr').hidden=m;
  $('ni').textContent=m?`Bonjour ${iv.nom}. Choisissez votre nouveau mot de passe.`:gr?"Écrivez votre nom, choisissez un mot de passe et cochez la case en bas. La personne qui gère l'appli vous donnera ensuite l'accès.":`Bonjour ${iv.nom}. Choisissez un mot de passe, puis cochez la case en bas pour donner votre accord.`;
  if(S&&!m)$('ni').textContent+=` Attention, ce téléphone est déjà connecté${moi?.nom?' au compte de '+moi.nom:''}.`;$('nh').hidden=$('ph').hidden=m;$('nh').textContent=gr?'Il se remplit tout seul avec votre nom. Il servira à vous connecter.':'Il est déjà rempli, vous pouvez le garder. Il servira à vous connecter.';
  $('nu').value=iv.identifiant||(gr?'':enId(iv.nom));$('nu').readOnly=m;$('nz').hidden=false}
 catch(e){if(e.s==410&&S){$('nl').onclick();return say("Ce lien ne sert plus, mais vous êtes déjà connecté.")}$('nz').hidden=true;$('ni').textContent='';dire('nm',e.s==410?"Ce lien n'est plus valable : il a déjà servi, il a expiré ou il a été annulé. Demandez-en un nouveau.":'Connexion impossible pour le moment. Vérifiez le réseau, puis rechargez la page.')}
 $('nl').textContent=S?"Revenir à l'appli":"J'ai déjà un compte";$('nl').hidden=false}
$('nf').onsubmit=e=>{e.preventDefault();if(!iv)return;const nom=$('nn').value.trim();if(iv.type=='groupe'&&nom.length<2){$('nn').focus();return dire('nm','Indiquez votre prénom et votre nom.')}
 const i=$('nu').value.trim().toLowerCase(),p=$('np').value;
 if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(i)){$('nu').focus();return dire('nm','Identifiant : 3 à 30 lettres sans accent, chiffres, points ou tirets.')}
 const f=faible(p,i);if(f){$('np').focus();return dire('nm',f)}
 dire('nm');if(iv.type!='mdp'&&!$('nc1').checked){dire('nce','Cochez la case pour donner votre accord. Sans lui, on ne peut pas créer votre compte.');return $('nc1').focus()}dire('nce');
 occupe('nb','Un instant…',async()=>{try{await fn({action:'accepter',jeton:inv,identifiant:i,mdp:p,accord:TEXTE,classement:$('nc2').checked,...(iv.type=='groupe'?{nom}:{})})}
  catch(e){if(e.s==409&&/déjà pris/.test(e.message)){const x=i.slice(0,27).replace(/\d*$/,k=>k?+k+1:2);nuM=true;$('nu').value=x;return dire('nm',`L'identifiant « ${i} » est déjà pris. On vous propose « ${x} » : touchez de nouveau le bouton.`)}
   if(e.s&&e.s<500&&e.s!=410)return dire('nm',e.message);
   try{const v=await connecter(i,p);$('np').value='';cache();inv=null;return accueillir(v)}catch{} // la réponse s'est perdue mais le compte est peut-être créé
   return dire('nm',e.s?e.message:'Connexion impossible pour le moment. Réessayez.')}
  inv=null;$('np').value='';cache();try{accueillir(await connecter(i,p))}catch{history.replaceState(null,'',location.pathname);$('lu').value=i;ecran('lf',"C'est enregistré. Connectez-vous avec votre identifiant et votre mot de passe.")}})};
function compte(){$('act').textContent=moi?.nom||'Mon compte';$('acp').textContent=moi?fr(`Identifiant : ${moi.identifiant}. Rôle : ${droit(moi.role).toLowerCase()}.`):'';$('acd').open=false;$('acu').value=moi?.identifiant||'';$('ao').value=$('an').value='';cache();$('ac').showModal()}
$('acf').onsubmit=e=>{e.preventDefault();if(!moi)return say('Chargement en cours.');const i=moi.identifiant,a=$('ao').value,p=$('an').value,f=faible(p,i);if(!a){$('ao').focus();return say('Indiquez votre mot de passe actuel.')}if(f){$('an').focus();return say(f)}
 occupe('acb','Un instant…',async()=>{let v;try{v=await connecter(i,a)}catch(e){return say(souci(e,'Le mot de passe actuel est incorrect.'))}
  try{await http('PUT','/auth/v1/user',{password:p,current_password:a},v.a);garder(v);$('ac').close();say('Mot de passe changé. Vos autres appareils sont déconnectés.')}
  catch(e){http('POST','/auth/v1/logout?scope=local',undefined,v.a).catch(()=>{});say(e.c=='same_password'?"Choisissez un mot de passe différent de l'ancien.":e.c=='weak_password'?'Ce mot de passe est trop facile à deviner.':'Mot de passe non changé. Réessayez.')}})};
$('acx').onclick=()=>{$('ac').close();confirme('Se déconnecter ?','','Pour revenir, il faudra votre identifiant et votre mot de passe.','Déconnecter',sortir)};
const sortir=async()=>{if(lit('affpush',0))await couper();const t=S?.a;tour=null;keepT();partir('');if(t)http('POST','/auth/v1/logout?scope=local',undefined,t).catch(()=>{})};$('atx').onclick=sortir;
addEventListener('storage',e=>{if(e.key!='affsess')return;const v=lireS();if(v&&S)S=v;else if(!v&&S){S=null;partir('')}else if(v&&!S&&!inv)entrer(v)});

// ---- Chargement, toutes les 30 secondes
const calme=()=>!document.hidden&&!sw&&!g&&!placing&&!document.querySelector('dialog[open]:not(#fl)');
async function load(){
 if(!S)return;const k=++n;
 try{const z=await api('app_lire');if(k!=n||ready&&(sw||g))return;moi=z.moi;pose('affmoi',moi);garderResp(z.resp);if(moi.accord===false)return accorder();if(moi.role=='attente')return attendre();if(!$('at').hidden||!$('od').hidden){ecran(null);fit=null}dem=z.demandes||0;PTS=z.points||[];CLA=new Set(z.classes||[]);
  const o={panels:{},posters:{},mairies:{},remarques:{},campagne:{}};for(const p in z.docs){const[c,i]=p.split('/');if(o[c])o[c][i]=z.docs[p]}
  docs=o.panels;posters=o.posters;mair=o.mairies;rem=o.remarques;regl=o.campagne.reglages||{};if(z.base&&poserBase(z.base)){pose('affbase',z.base);fit=null}const un1=!ready;ready=true;info();draw();if($('fl').open)filUI();photos();reinscrire();if(vise_)montrer();else{if(un1)guideSi();annonce()}}
 catch(e){if(!e.out&&k==n)info('Pas de connexion. Nouvel essai automatique.')}}
if(inv){ecran('nf');invitation()}
else if(S&&moi?.accord===false){accorder();load()}
else if(S&&moi?.role=='attente'){attendre();load()}
else if(S){ecran(null);if(history.state?.v&&history.state.v!=vue)history.replaceState(null,'');draw();load();if(vue=='comptes')comptes();if(vue=='alertes')alertes()}
else ecran('lf',/^#acces=/.test(location.hash)?"L'ancien lien ne marche plus : il faut maintenant un compte. Demandez une invitation à votre administrateur.":'');
setInterval(()=>{if(calme()){load();if(vue=='comptes')comptes()}},3e4);setInterval(()=>{if(calme())draw()},6e4);
document.addEventListener('visibilitychange',()=>{if(calme())load()});
large.addEventListener('change',()=>{fit=null;draw()});
addEventListener('hashchange',()=>location.reload());
}
