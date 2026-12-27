from commun import *
import urllib.request
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('Lucette','lecteur','lucette')):compte(n,r,i)
N=lambda t:t.replace('\u00a0',' ')
W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
# adresses : rien sans compte
for f in('','index.html','app.js','donnees.js','style.css','app.webmanifest'):
    s=urllib.request.urlopen(U+f).read().decode();T('pas d’adresse dans '+f,not any(a in s for a in('Tilleuls','Racine','Acacias','Cerisiers','48.6','48.5549')),f)
s,z=rpc('app_lire',{},None);T('anonyme refusé',s in(401,403,404) and 'Tilleuls' not in str(z),(s,z))
for ro in('anon','authenticated'):T('table fermée '+ro,sql(f"select has_table_privilege('{ro}','prive.base','select')").stdout.strip()=='f')
s,z=rpc('app_ecrire',{'chemin':'base/panneaux','data':{'m':'x'}},login('pierre',MP)[1]['access_token']);T('base non modifiable',s==400,(s,z))
nbp=lambda g:g.evaluate("[...document.querySelectorAll('.vrond')].reduce((a,e)=>a+ +e.textContent,0)+document.querySelectorAll('.pin').length")
with sync_playwright() as p:
    b=p.chromium.launch();a=tel(b,'pierre',430,840,user_agent=IPH);a.goto(U);W(a,600);T('rien avant connexion','Tilleuls' not in a.content() and a.evaluate("localStorage.affbase===undefined"));entre(a,'pierre');T('23 après connexion',nbp(a)==23,nbp(a));T('carte cadrée',a.locator('.vrond >> visible=true').count()==5 and a.evaluate("[...document.querySelectorAll('.vrond')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>150&&r.bottom<innerHeight-60})"))
    T('copie sur le téléphone',a.evaluate("!!localStorage.affbase"));ET['down']=True;a.reload();W(a,900);T('sans réseau',nbp(a)==23 and vis(a,'#app'),nbp(a));ET['down']=False;a.reload();W(a,1200)
    # plusieurs villes
    a.click('#bas [data-t=villes]');W(a);T('liste',a.locator('#vll [data-vi]').count()==6 and '9 à coller' in tx(a,'#vll [data-vi=Lardy]') and a.is_disabled('#vlg') and tx(a,'#vlg')=='Cochez une ville',tx(a,'#vl'))
    a.click('#vll [data-vi=Lardy]');a.click('#vll [data-vi=Breuillet]');W(a,150);T('deux villes',tx(a,'#vln')=='2 villes, 14 panneaux',tx(a,'#vln'));a.click('#vll [data-vi=""]');W(a,100);T('toutes','5 villes, 23 panneaux' in tx(a,'#vln') and a.locator('#vll [aria-pressed=true]').count()==6);a.click('#vll [data-vi=Lardy]');W(a,100);T('toutes sauf une',a.locator('#vll [data-vi=""][aria-pressed=false]').count()==1 and '14 panneaux' in tx(a,'#vln'));a.click('#vll [data-vi=""]');a.click('#vll [data-vi=""]');W(a,100);T('aucune',a.is_disabled('#vlg') and tx(a,'#vln')=='')
    a.click('#vll [data-vi="Égly"]');a.click('#vll [data-vi=Lardy]');a.click('#vlg');W(a,3500);BIL=tx(a,'#ems');[g_.click('#em .go') for g_ in [a] if vis(g_,'#em .go')];W(a);T('trajet direct',BIL.startswith('Trajet prêt') and vis(a,'.arret') and '10' in tx(a,'#bas'),(toast(a),tx(a,'#bas')));T('bons panneaux',a.evaluate("JSON.parse(localStorage.afftour||localStorage.tour||'{}').ids?.length")in(10,None))
    a.click('#nav [data-v=tour]');W(a);T('10 étapes',a.locator('.etapes li:not(.tpart)').count()==10,a.locator('.etapes li').count());a.locator('[data-t=end] >> visible=true').first.click();W(a)
    # ce qui est en place n'est pas repris
    a.click('#nav [data-v=liste]');W(a);a.click('#list [data-id=s-egly-1]');W(a);a.click('#gaf .tu >> nth=1');a.click('#paste');W(a,900);a.click('#list [data-id=m-lardy-1]');W(a);a.click('#paste');W(a,900);a.click('#nav [data-v=tour]');W(a);a.click('#v-tour [data-t=villes]');W(a);T('compte juste','8 à coller' in tx(a,'#vll [data-vi=Lardy]') and 'Tout est en place' in tx(a,'#vll [data-vi="Égly"]'),tx(a,'#vll'));a.click('#vll [data-vi="Égly"]');T('ville en ordre reprise quand même',tx(a,'#vln')=='1 ville, 1 panneau',tx(a,'#vln'));a.keyboard.press('Escape');W(a)
    # panneau par panneau
    a.click('#v-tour [data-t=choisir]');W(a);T('un par un',vis(a,'#choix') and 'Touchez une ville' in tx(a,'#pn2'),tx(a,'#pn2'));a.click('#pno');W(a)
    # sortie : la copie s'efface
    a.click('#nav [data-v=plus]');W(a);a.click('#v-plus [data-compte]');W(a);a.click('#acx');W(a,300);a.click('#cfy');W(a,600);T('sortie : plus d’adresse',a.evaluate("localStorage.affbase===undefined") and vis(a,'#lf') and 'Tilleuls' not in a.evaluate("document.querySelector('#map').innerHTML+document.querySelector('#list').innerHTML+JSON.stringify(localStorage)"))
    l=tel(b,'lucette',320,568,user_agent=IPH);entre(l,'lucette');T('lecteur aussi',nbp(l)==23);l.click('#bas [data-t=villes]');W(l);T('320 : largeur',l.evaluate('vl.scrollWidth-vl.clientWidth')<=0);l.screenshot(path='s-v-320.png')
    print('erreurs',er);print(ok,'ok',ko,'échecs')
