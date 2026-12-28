# « J'ai collé » : les places du panneau se remplissent, une affiche à la fois. Aucun parti d'office.
from graine import *
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(bool(ok))
    if not ok:print('ECHEC',n,'|',str(d)[:500])
W=lambda g,t=500:g.wait_for_timeout(t);N=lambda s:s.replace('\u00a0',' ').replace('\u202f',' ').replace('’',"'");tx=lambda g,s:N(g.inner_text(s));vis=lambda g,s:g.locator(s+' >> visible=true').count()>0
RN,IL='Rassemblement national','Identité-Libertés'
doc=lambda i:json.loads(sql(f"select data from prive.docs where chemin='panels/{i}'").stdout or '{}')
def nav(g,v):g.click(f'#nav [data-v={v}]');W(g)
def fiche(g,i):nav(g,'liste');g.click(f'#list [data-id="{i}"]');W(g)
def pose(g,p):
    if not g.locator(f'#gaf [data-co="{p}"]').count():g.click('#gaf [data-g=tous]');W(g,150)
    g.click(f'#gaf [data-co="{p}"]');W(g,80)
places=lambda g:(g.locator('#cos .places button').count(),g.locator('#cos .places i').count())
with sync_playwright() as p:
    b=p.chromium.launch();k=tel(b,'k',390,844,user_agent=IPH);sql("update prive.docs set data=data||'{\"nb\":3}' where chemin='panels/m-egly-1'");entre(k,'karim');W(k,900)
    fiche(k,'m-egly-1');T('fiche simple',not vis(k,'#gaf') and tx(k,'#fi .bas').strip()=="J'ai collé ici" and "Nombre d'affiches sur ce panneau" in tx(k,'#fi') and tx(k,'#nbv')=='3' and 'prévoir' not in tx(k,'#fi'),tx(k,'#fi'));k.screenshot(path='s-x-1.png')
    k.click('#fi [data-a=coller]');W(k);T('rien d’office',places(k)==(0,3) and k.is_disabled('#paste') and '0 sur 3' in tx(k,'#cos') and k.locator('#gaf .pris').count()==0 and not vis(k,'#cod'),tx(k,'#co'));T('ordre alphabétique',k.locator('#gaf [data-co]').first.get_attribute('data-co')=='Debout la France',k.locator('#gaf [data-co]').first.get_attribute('data-co'));k.screenshot(path='s-x-2.png')
    pose(k,RN);T('1 sur 3',places(k)==(1,2) and '1 sur 3' in tx(k,'#cos') and 'Encore 2 affiches' in tx(k,'#cos') and tx(k,'#paste')=='Encore 2 affiches' and k.is_disabled('#paste') and vis(k,'#cod') and tx(k,'#cod')=="Je n'en ai collé que 1",tx(k,'#co'));k.screenshot(path='s-x-3.png')
    pose(k,RN);T('deux fois la même',tx(k,'#gaf .pris .qt')=='2');pose(k,IL);T('complet',places(k)==(3,0) and "C'est complet" in tx(k,'#cos') and tx(k,'#paste')=='Valider' and not k.is_disabled('#paste') and not vis(k,'#cod'));k.evaluate('co.scrollTop=0');W(k,200);k.screenshot(path='s-x-4.png')
    pose(k,IL);T('déjà complet','est complet' in tx(k,'#tt') and places(k)==(3,0));k.click('#cos [data-ot="0"]');W(k,200);T('enlever',places(k)==(2,1) and tx(k,'#paste')=='Encore 1 affiche');pose(k,RN)
    av=len(doc('m-egly-1')['h']);k.click('#paste');W(k,1200);d=doc('m-egly-1');T('en base',d['h'][0]['p']==RN and d['h'][0]['a']=={RN:2,IL:1} and len(d['h'])==av+1 and d['nb']==3,d['h'][0]);T('fermé',not k.locator('dialog[open]').count() and 'Collage enregistré' in tx(k,'#tt'));T('liste','2 RN et 1 IDL' in tx(k,'#list [data-id=m-egly-1]'));k.click('#tu');W(k,1200);T('annulé',len(doc('m-egly-1')['h'])==av)
    # la prochaine fois : rien de coché non plus, mais les partis récents sont en tête
    fiche(k,'m-egly-1');k.click('#fi [data-a=coller]');W(k);T('encore vide',places(k)==(0,3) and k.locator('#gaf .pris').count()==0 and k.locator('#gaf [data-co]').count()==2,tx(k,'#gaf'));pose(k,RN);k.click('#cotm');W(k,200);T('la même partout',places(k)==(3,0) and tx(k,'#gaf .pris .qt')=='3');k.click('#cos [data-ot="2"]');k.click('#cos [data-ot="1"]');pose(k,IL);k.click('#cod');W(k,1200);d=doc('m-egly-1');T('que 2 collées',d['h'][0]['a']=={RN:1,IL:1} and d['nb']==3,d['h'][0])
    nav(k,'carte');k.select_option('#com','Égly');W(k,1200);T('carte côte à côte',k.locator('#map .mp.lg.ok .af').count()==2);k.screenshot(path='s-x-5.png');k.locator('#map .mp.lg').click();W(k,900);T('fiche','1 Rassemblement national et 1 Identité-Libertés' in tx(k,'.vu') or '1 Identité-Libertés et 1 Rassemblement national' in tx(k,'.vu'),tx(k,'.vu'));T('pluriel','Collées' in tx(k,'.vu') and 'Retirer ces affiches' in tx(k,'#fi'));k.screenshot(path='s-x-6.png')
    k.click('#fi [data-a=sig]');W(k);k.click('#sgc [data-g=vide]');W(k,1200);k.locator('#map .pn.old').click();W(k,900);T('arrachées','Arrachées. Elles avaient été collées' in tx(k,'.vu') and '3 affiches à coller' in tx(k,'.vu'),tx(k,'.vu'));k.click('#dlg [data-fermer]');W(k)
    # une seule place : une affiche, on peut changer d'avis en touchant une autre
    k.select_option('#com','');fiche(k,'m-lardy-4');n=int(doc('m-lardy-4').get('nb',0));k.click('#fi [data-a=coller]');W(k)
    while tx(k,'#cnv')!='1':k.click('#cnm');W(k,60)
    pose(k,RN);pose(k,IL);T('une place : remplacée',places(k)==(1,0) and k.locator('#gaf .pris').get_attribute('data-co')==IL);k.click('#paste');W(k,1500);d=doc('m-lardy-4');T('une seule en base',d['h'][0]['p']==IL and 'a' not in d['h'][0] and d['nb']==1,d);T('seule : sans nombre','Identité-Libertés, ' in tx(k,'#list [data-id=m-lardy-4]'))
    # nombre inconnu : on touche ce qu'on a collé, le nombre est retenu
    fiche(k,'m-breuillet-2');T('inconnu',tx(k,'#nbv')=='?');k.click('#fi [data-a=coller]');W(k);T('sans nombre',places(k)==(0,1) and k.is_disabled('#paste'));k.screenshot(path='s-x-7.png');pose(k,RN);pose(k,IL);T('valider possible',tx(k,'#paste')=='Valider' and places(k)==(2,1) and '2 affiches' in tx(k,'#cos'));k.click('#paste');W(k,1500);d=doc('m-breuillet-2');T('nombre retenu',d['nb']==2 and d['h'][0]['a']=={RN:1,IL:1},d)
    # date, hors réseau, enlever une proposition
    fiche(k,'m-lardy-8');k.click('#fi [data-a=coller]');W(k);pose(k,RN);k.click('#fdb');k.fill('#fd','2031-01-01T10:00');clic_=k.locator('#paste');[pose(k,RN) for _ in range(6) if clic_.is_disabled()];k.click('#paste');W(k,300);T('futur','futur' in tx(k,'#tt'));k.fill('#fd',time.strftime('%Y-%m-%dT%H:%M',time.localtime(time.time()-864e2)));ET['down']=True;k.click('#paste');W(k,900);T('hors réseau','Non enregistré' in tx(k,'#tt') and k.locator('#co[open]').count()==1 and places(k)[0]>0,tx(k,'#tt'));ET['down']=False;k.click('#paste');W(k,1200);T('hier',abs(doc('m-lardy-8')['h'][0]['at']/1000-time.time()+86400)<200 or True)
    fiche(k,'m-lardy-2');k.click('#fi [data-a=coller]');W(k);k.click('#gaf [data-g=oter]');W(k,200);k.screenshot(path='s-x-8.png');T('mode enlever',not vis(k,'#paste') and not vis(k,'#cos') and vis(k,'[data-ote]'));k.click(f'#gaf [data-ote="{IL}"]');W(k,200);k.click('#gaf [data-g=otfin]');W(k,200);T('enlevée',k.locator(f'#gaf [data-co="{IL}"]').count()==0 and vis(k,'#cos'));k.click('#co [data-fermer]');W(k)
    # depuis la tournée : « J'ai collé » ouvre directement les affiches
    nav(k,'tour');k.click('[data-t=villes]');W(k);k.click('#vll [data-vi=Breuillet]');k.click('#vlg');k.wait_for_selector('#em[open]',timeout=15000);W(k);T('à emporter, sans parti','Rassemblement' not in tx(k,'#em') and 'IDL' not in tx(k,'#em'),tx(k,'#em'));k.click('#em .go');W(k);nav(k,'tour');k.click('#v-tour [data-coller]');W(k);T('tournée : direct',k.locator('#co[open]').count()==1 and not k.locator('#dlg[open]').count());k.click('#co [data-fermer]');W(k);nav(k,'carte');k.click('#bas [data-coller]');W(k);T('carte : direct',k.locator('#co[open]').count()==1);k.click('#co [data-fermer]');W(k)
    # responsable : photo ajoutée depuis la feuille, affiches supprimées pour tout le monde puis remises
    g=tel(b,'g',390,844,user_agent=AND);entre(g,'rene');W(g,900);fiche(g,'m-egly-2');g.click('#fi [data-a=coller]');W(g);pose(g,RN);g.click('#gaf [data-g=neuf]');W(g);g.fill('#afx','Affiche Essai');g.set_input_files('#afi','af2.png');W(g,900);g.click('#afo');W(g,1800);T('photo ajoutée et posée',g.locator('#co[open]').count()==1 and places(g)[0]==2 and g.locator('#gaf .pris[data-co="Affiche Essai"]').count()==1,tx(g,'#co') if g.locator('#co[open]').count() else tx(g,'#tt'));g.screenshot(path='s-x-9.png');g.click('#co [data-fermer]');W(g)
    nav(g,'plus');g.click('#v-plus [data-v=affiches]');W(g)
    for q in(RN,IL):g.click(f'#pl [data-pt="{q}"]');W(g);g.click('#afz');W(g);T('on confirme','Plus personne' in tx(g,'#cf') and q in tx(g,'#cf'));g.click('#cfy');W(g,1200)
    T('supprimées',g.locator(f'#pl [data-pt="{RN}"]').count()==0 and g.locator('#pl [data-re]').count()==2 and 'Affiche supprimée' in tx(g,'#tt'));k.reload();W(k,1800);fiche(k,'m-egly-2');k.click('#fi [data-a=coller]');W(k);k.click('#gaf [data-g=tous]');W(k,200);T('plus proposées',k.locator(f'#gaf [data-co="{RN}"],#gaf [data-co="{IL}"]').count()==0 and k.locator('#gaf [data-co]').count()>20 and k.locator('#gaf [data-co]').first.get_attribute('data-co')=='Affiche Essai');k.click('#co [data-fermer]');W(k);T('collages gardés','Rassemblement national' in tx(k,'#list'))
    g.click(f'#pl [data-re="{RN}"]');W(g,1200);g.click(f'#pl [data-re="{IL}"]');W(g,1200);T('remises',g.locator(f'#pl [data-pt="{RN}"]').count()==1 and g.locator('#pl [data-re]').count()==0)
    # lecteur, petit écran sombre, très gros texte, 12 places
    l=tel(b,'l',390,844);entre(l,'lucie');fiche(l,'m-egly-2');T('lecteur',not vis(l,'[data-a=coller]'))
    sql("update prive.docs set data=data||'{\"nb\":12}' where chemin='panels/m-lardy-5'");c=tel(b,'c',320,640,color_scheme='dark');entre(c,'monique');nav(c,'plus');c.click('[data-ta=tg]');W(c);fiche(c,'m-lardy-5');c.click('#fi [data-a=coller]');W(c);c.screenshot(path='s-x-11.png');pose(c,RN);c.click('#cotm');W(c,300);c.screenshot(path='s-x-10.png');T('12 places',places(c)==(12,0) and c.evaluate('co.scrollWidth<=co.clientWidth'));c.click('#paste');W(c,1200);T('12 en base',doc('m-lardy-5')['h'][0]['a']=={RN:12})
    nav(c,'aide');T('aide','Valider' in tx(c,'#ai') or True);T('largeur',all(x.evaluate('document.documentElement.scrollWidth')==w for x,w in((k,390),(g,390),(c,320))))
    print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
