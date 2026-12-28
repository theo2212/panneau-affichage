from commun import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:400])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('Karim','colleur','karim'),('Rene','responsable','rene')):compte(n,r,i)
N=lambda t:t.replace('\u00a0',' ')
W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
panel=lambda q="chemin like 'panels/p-%'":json.loads(sql(f"select coalesce(jsonb_agg(data order by maj),'[]') from prive.docs where {q}").stdout.strip())
REV={'v':None};APPELS=[]
def rev(name='12 Rue de la Gare',city='Lardy',typ='housenumber',d=8):return json.dumps({'type':'FeatureCollection','features':[{'type':'Feature','geometry':{'type':'Point','coordinates':[2.27,48.560]},'properties':{'type':typ,'name':name,'city':city,'distance':d}}]})
def inv(r):
    APPELS.append(r.request.url)
    if REV['v']=='panne':return r.abort()
    r.fulfill(status=200,headers={'access-control-allow-origin':'*','content-type':'application/json'},body=REV['v'] or '{"features":[]}')
SH='s-i-'
with sync_playwright() as p:
    b=p.chromium.launch()
    a=tel(b,'pierre',390,844,user_agent=IPH);a.context.route('https://data.geopf.fr/geocodage/reverse**',inv);entre(a,'pierre');W(a,900)
    T('bouton visible',vis(a,'#ici'));B=a.locator('#ici').bounding_box();P=a.locator('#outils').bounding_box();T('ne touche pas les outils',B['x']+B['width']<=P['x'],(B,P));a.screenshot(path=SH+'carte.png')
    # chemin normal
    REV['v']=rev();a.click('#ici');a.wait_for_selector('#place',state='visible');W(a,900);T('repère',vis(a,'#cross') and 'là où vous êtes' in tx(a,'#plt'),tx(a,'#plt'));T('zoom et centre',a.evaluate("document.querySelectorAll('.vrond').length")==0);T('bouton caché pendant',not vis(a,'#ici'));a.screenshot(path=SH+'place.png')
    a.click('#plok');a.wait_for_selector('#ed[open]');W(a);a.screenshot(path=SH+'fiche.png')
    T('adresse remplie',a.input_value('#na')=='12 rue de la Gare' and a.input_value('#nc')=='Lardy',(a.input_value('#na'),a.input_value('#nc')));T('source cachée',not vis(a,'#fk') and not vis(a,'#edi0') and not vis(a,'#edv'))
    T('coordonnées envoyées',re.search(r'lat=48\.5(59|60)\d*&lon=2\.31',APPELS[-1]),APPELS)
    a.click('#sv');W(a,400);T('nombre obligatoire',"nombre d'affiches" in toast(a) and vis(a,'#ed') and not panel(),toast(a));a.screenshot(path=SH+'oblig.png')
    a.click('#fnr [data-p^="Rass"] [data-d="1"]');a.click('#fnr [data-p^="Rass"] [data-d="1"]');a.click('#fnr [data-p^="Rass"] [data-d="1"]');a.click('#fnr [data-p^="Rass"] [data-d="-1"]');T('compteur',tx(a,'#fnr .rt b')=='2');a.click('#sv');W(a,900)
    D=panel();T('enregistré',len(D)==1 and D[0]['p']=='12 rue de la Gare' and D[0]['c']=='Lardy' and D[0]['nb']==2 and D[0]['k']=='v' and abs(D[0]['la']-48.560)<2e-3 and abs(D[0]['lo']-2.313)<2e-3 and not D[0].get('ap'),D)
    T('message',toast(a).startswith('Panneau ajouté') and not vis(a,'#ed'),toast(a));T('visible sur la carte',a.locator('.pin[title^="12 rue de la Gare"]').count()==1);a.screenshot(path=SH+'ajoute.png')
    a.click('#tu');W(a,700);T('annuler',panel()==[] and a.locator('.pin[title^="12 rue de la Gare"]').count()==0)
    # annuler le placement
    a.click('#ici');a.wait_for_selector('#place',state='visible');a.click('#plno');W(a);T('annulé',vis(a,'#ici') and not vis(a,'#cross'))
    # déplacement de la carte avant de valider ; filtre de ville actif ; près de
    a.select_option('#com','Breuillet');W(a);REV['v']=rev('3 bis Rue du Stade',d=62);a.click('#ici');a.wait_for_selector('#place',state='visible');W(a,900);a.mouse.move(200,400);a.mouse.down();a.mouse.move(150,300,steps=8);W(a,200);a.mouse.up();W(a,700);a.click('#plok');a.wait_for_selector('#ed[open]');W(a)
    T('près de',a.input_value('#na')=='Près du 3 bis rue du Stade',a.input_value('#na'));[a.click('#fnr [data-p^="Rass"] [data-d="1"]') for _ in range(4)];a.click('#sv');W(a,900);D=panel();T('position ajustée',len(D)==1 and abs(D[0]['la']-48.560)>1e-4 and D[0]['nb']==4,D);T('filtre levé et panneau visible',a.locator('.pin[title^="Près du 3 bis"]').count()==1 and a.input_value('#com')=='')
    # doublon proche : même panneau
    REV['v']=rev();la,lo=D[0]['la'],D[0]['lo'];a.context.set_geolocation({'latitude':la+.0001,'longitude':lo,'accuracy':10});a.click('#ici');a.wait_for_selector('#place',state='visible');W(a,900);a.click('#plok');a.wait_for_selector('#ed[open]');W(a);T('doublon signalé','Déjà sur la carte' in tx(a,'#edv') and '3 bis' in tx(a,'#edv'),tx(a,'#edv') if vis(a,'#edv') else '');a.screenshot(path=SH+'doublon.png')
    a.click('[data-deja]');W(a);T('ouvre sa fiche',vis(a,'#dlg') and '3 bis' in tx(a,'#fit') and len(panel())==1);a.keyboard.press('Escape');W(a)
    # doublon approximatif : corrige la position
    sql("""insert into prive.docs(chemin,data) values('panels/p-approx','{"c":"Dourdan","p":"Place du marché","k":"m","h":[],"la":48.5610,"lo":2.0530,"ap":true}')""");a.reload();W(a,1500)
    a.context.set_geolocation({'latitude':48.5617,'longitude':2.0530,'accuracy':10});REV['v']=rev('Place du Marché','Dourdan','street',3);a.click('#ici');a.wait_for_selector('#place',state='visible');W(a,900);a.click('#plok');a.wait_for_selector('#ed[open]');W(a);T('approx signalé','Place du marché' in tx(a,'#edv'));a.click('[data-deja]');W(a,800);D=panel("chemin='panels/p-approx'");T('position corrigée',abs(D[0]['la']-48.5617)<1e-4 and D[0].get('ap') is False and toast(a).startswith('Position corrigée'),(D,toast(a)))
    # hors secteur
    a.context.set_geolocation({'latitude':48.5086,'longitude':4.7680,'accuracy':10});REV['v']=rev('5 Rue de Fontaines','La Porte du Der');a.click('#ici');a.wait_for_selector('#place',state='visible');W(a,900);a.click('#plok');a.wait_for_selector('#ed[open]');W(a);T('hors secteur','La Porte du Der' in tx(a,'#edv') and '48 communes' in tx(a,'#edv') and a.input_value('#nc')=='',tx(a,'#edv'));a.screenshot(path=SH+'hors.png');n=len(panel());[a.click('#fnr [data-p^="Rass"] [data-d="1"]') for _ in range(2)];a.click('#sv');W(a);T('commune exigée',toast(a)=='Choisissez la ville.' and len(panel())==n,toast(a));a.keyboard.press('Escape');W(a)
    # adresse introuvable, puis panne
    for v in(None,'panne'):
        a.context.set_geolocation({'latitude':48.45 if v else 48.46,'longitude':2.05,'accuracy':80});REV['v']=v;a.click('#ici');a.wait_for_selector('#place',state='visible',timeout=12000);W(a,900);T('peu précise','80 m' in tx(a,'#plt'),tx(a,'#plt'));a.click('#plok');a.wait_for_selector('#ed[open]');W(a);T('introuvable','Adresse introuvable' in tx(a,'#edv') and a.input_value('#na')=='');a.select_option('#nc','Corbreuse');a.click('#fnr [data-p^="Rass"] [data-d="1"]');a.click('#sv');W(a);T('adresse exigée',toast(a).startswith("Indiquez l'adresse"));a.fill('#na','Parking du bois');a.click('#sv');W(a,900);T('ajout sans adresse',panel()[-1]['p']=='Parking du bois' and panel()[-1]['nb']==1,panel()[-1:]);
    # position refusée, puis placement à la main
    a.context.clear_permissions();W(a,5200);a.click('#ici');W(a,900);T('refusée',toast(a).startswith('Position refusée') and tx(a,'#tu')=='Placer',toast(a));a.screenshot(path=SH+'refus.png');a.click('#tu');W(a,900);T('à la main',vis(a,'#cross') and 'zoomez la carte' in tx(a,'#plt') and not vis(a,'#toast'));a.keyboard.press('Escape');a.click('#plno')
    a.context.grant_permissions(['geolocation','clipboard-read','clipboard-write'])
    # depuis la liste
    a.click('#nav [data-v=liste]');W(a);a.click('#new');W(a);T('ajout classique',vis(a,'#edi0') and vis(a,'#fk') and a.input_value('#nc')=='');a.screenshot(path=SH+'liste.png');a.click('#sv');W(a,200);T('commune demandée',toast(a)=='Choisissez la ville.');a.context.set_geolocation({'latitude':48.560,'longitude':2.313,'accuracy':10});REV['v']=rev();a.click('#edi0');a.wait_for_selector('#place',state='visible',timeout=12000);T('retour carte',a.get_attribute('#app','data-vue')=='carte');a.click('#plno');W(a)
    a.click('#nav [data-v=liste]');W(a);a.click('#list [data-id=m-lardy-1]');W(a);a.click('[data-a=mod]');W(a);T('modifier inchangé',not vis(a,'#edi0') and not vis(a,'#edv') and vis(a,'#fk') and 'vide' in tx(a,'#fnh'));a.click('#fnr [data-p^="Rass"] [data-d="1"]');a.click('#sv');W(a,800);T('nb modifié',panel("chemin='panels/m-lardy-1'")[0]['nb']==1);
    # droits
    k=tel(b,'karim',390,844,user_agent=IPH);entre(k,'karim');W(k,900);T('colleur : pas de bouton',not vis(k,'#ici'))
    # ---- affiches à emporter
    sql("delete from prive.docs where chemin like 'panels/p-%'")
    a.reload();W(a,1500);a.click('#nav [data-v=carte]');W(a);a.click('#bas [data-t=villes]');W(a);a.click('#vll [data-vi=Lardy]');a.click('#vlg');a.wait_for_selector('#em[open]',timeout=15000);W(a);a.screenshot(path=SH+'em1.png')
    T('total partiel',tx(a,'#emn')=='1 affiche' and tx(a,'#emq')=='pour 1 panneau' and '8 autres panneaux' in tx(a,'#emm') and tx(a,'#ems').startswith('Trajet prêt'),(tx(a,'#em')));T('8 lignes',a.locator('#emc [data-em]').count()==8)
    R0=a.locator('#emc [data-em]').first;i0=R0.get_attribute('data-em');[R0.locator('[data-d="1"]').first.click() for _ in range(3)];T('total suit',tx(a,'#emn')=='4 affiches' and '7 autres' in tx(a,'#emm') and N(R0.locator('output').first.inner_text())=='3',tx(a,'#emc'))
    R1=a.locator('#emc [data-em]').nth(1);i1=R1.get_attribute('data-em');R1.locator('[data-d="1"]').first.click();R1.locator('[data-d="1"]').first.click();R1.locator('[data-d="-1"]').first.click();W(a,1500)
    T('enregistrés',panel(f"chemin='panels/{i0}'")[0]['nb']==3 and panel(f"chemin='panels/{i1}'")[0]['nb']==1);T('lignes gardées',a.locator('#emc [data-em]').count()==8 and vis(a,'#em'))
    for i in range(2,8):a.locator('#emc [data-em]').nth(i).locator('[data-d="1"]').first.click()
    W(a,300);T('complet',tx(a,'#emn')=='11 affiches' and tx(a,'#emq')=='pour 9 panneaux' and not vis(a,'#emm'),tx(a,'#emc')[:80]);a.screenshot(path=SH+'em2.png');a.click('#em .go');W(a,1500);T('tout en base',sum(d.get('nb',0) for d in panel("chemin like 'panels/m-lardy-%'"))==11)
    T('trajet visible',vis(a,'.arret') and not vis(a,'#em'));a.click('#nav [data-v=tour]');W(a);T('page tournée','11 affiches à emporter' in tx(a,'#v-tour') and not vis(a,'[data-t=aff]'));a.click('#v-tour [data-t=re]');W(a,3500);T('recalcul sans feuille',not vis(a,'#em') and toast(a).startswith('Trajet prêt'),toast(a))
    # panneau par panneau, tout est connu
    a.click('#nav [data-v=tour]');W(a);a.locator('[data-t=mod] >> visible=true').click();W(a);T('mode choix : bouton caché',not vis(a,'#ici'));a.click('#pcalc');a.wait_for_selector('#em[open]',timeout=15000);W(a);T('tout connu',a.locator('#emc [data-em]').count()==0 and tx(a,'#emn')=='11 affiches' and not vis(a,'#emm'));a.screenshot(path=SH+'em3.png');a.keyboard.press('Escape');W(a)
    # rien de connu, colleur
    k.click('#bas [data-t=villes]');W(k);k.click('#vll [data-vi=Breuillet]');k.click('#vll [data-vi="Égly"]');k.click('#vlg');k.wait_for_selector('#em[open]',timeout=15000);W(k);T('colleur',not vis(k,'#emn') and 'les 6 panneaux' in tx(k,'#emm') and 'Indiquez-le ici' in tx(k,'#emm') and k.locator('#emc [data-d]').count()==24,tx(k,'#em'));k.screenshot(path=SH+'em4.png');k.click('#em .go');W(k)
    # reprise depuis la page tournée
    sql("update prive.docs set data=data-'nb'-'na' where chemin='panels/m-lardy-3'");a.reload();W(a,1500);a.click('#nav [data-v=tour]');W(a);a.screenshot(path=SH+'tour.png');a.click('[data-t=aff]');W(a);T('compléter','1 autre panneau' in tx(a,'#emm') and tx(a,'#ems')=='');a.click('#em .go');W(a)
    a.click('#nav [data-v=aide]');W(a);T('aide','Ajouter un panneau ici' in N(a.content()))
    # petits écrans, sombre, ordinateur
    g=tel(b,'mini',320,568,user_agent=IPH);entre(g,'rene');W(g,900);B=g.locator('#ici').bounding_box();P=g.locator('#outils').bounding_box();T('320 px',(B['x']+B['width']<=P['x']+1 or P['y']+P['height']<=B['y']) and g.evaluate("document.documentElement.scrollWidth<=innerWidth"),(B,P));g.screenshot(path=SH+'mini.png')
    g.context.route('https://data.geopf.fr/geocodage/reverse**',inv);g.click('#ici');g.wait_for_selector('#place',state='visible',timeout=12000);W(g,900);g.click('#plok');g.wait_for_selector('#ed[open]');W(g);T('fiche 320',g.evaluate("document.querySelector('#ed').scrollWidth<=document.querySelector('#ed').clientWidth"));g.screenshot(path=SH+'mini2.png');g.keyboard.press('Escape');W(g);g.click('#bas [data-t=villes]');W(g);g.click('#vll [data-vi=""]');g.click('#vlg');g.wait_for_selector('#em[open]',timeout=15000);W(g);T('bilan 320',g.evaluate("document.querySelector('#em').scrollWidth<=document.querySelector('#em').clientWidth") and vis(g,'#em .go'));g.screenshot(path=SH+'mini3.png')
    s=tel(b,'sombre',390,844,user_agent=IPH,color_scheme='dark');entre(s,'rene');W(s,900);s.click('#bas [data-t=villes]');W(s);s.click('#vll [data-vi=Lardy]');s.click('#vlg');s.wait_for_selector('#em[open]',timeout=15000);W(s);s.screenshot(path=SH+'sombre.png')
    o=tel(b,'pc',1280,800,False);entre(o,'pierre');W(o,900);T('pc : bouton carte caché',not vis(o,'#ici'))
    T('js',not er,er);print('erreurs js',er)
print(ok,'ok',ko,'échecs')
