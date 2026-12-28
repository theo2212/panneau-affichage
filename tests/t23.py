# Plusieurs affiches sur un panneau : 2 RN et 1 Identité-Libertés. Compter, coller d'un coup, voir sur la carte, emporter.
from graine import *
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(bool(ok))
    if not ok:print('ECHEC',n,'|',str(d)[:500])
W=lambda g,t=500:g.wait_for_timeout(t);N=lambda s:s.replace('\u00a0',' ').replace('\u202f',' ');tx=lambda g,s:N(g.inner_text(s));vis=lambda g,s:g.locator(s+' >> visible=true').count()>0
RN,IL='Rassemblement national','Identité-Libertés'
doc=lambda i:json.loads(sql(f"select data from prive.docs where chemin='panels/{i}'").stdout or '{}')
def nav(g,v):g.click(f'#nav [data-v={v}]');W(g)
def fiche(g,i):nav(g,'liste');g.click(f'#list [data-id="{i}"]');W(g)
P=lambda p,d,z='#rep':f'{z} [data-p="{p}"] [data-d="{d}"]'
with sync_playwright() as p:
    b=p.chromium.launch();k=tel(b,'k',390,844,user_agent=IPH);entre(k,'karim');W(k,900)
    # 4 affiches à répartir, sans rien perdre : le graine met nb=2
    fiche(k,'m-egly-1');T('à répartir','2 affiches à répartir' in tx(k,'#rep') and tx(k,'#rep .rt b')=='2',tx(k,'#rep'));k.locator('#rep').scroll_into_view_if_needed();k.screenshot(path='s-y-1.png')
    k.click(P(RN,1));k.click(P(RN,1));W(k,200);T('réparti, total gardé',tx(k,'#rep .rt b')=='2' and 'répartir' not in tx(k,'#rep'),tx(k,'#rep'));k.click(P(IL,1));W(k,1500);T('en base',doc('m-egly-1').get('na')=={RN:2,IL:1} and doc('m-egly-1')['nb']==3,doc('m-egly-1'));k.locator('#rep').scroll_into_view_if_needed();k.screenshot(path='s-y-2.png')
    k.evaluate("dlg.scrollTop=0");W(k,200);T('proposé ensemble','Les deux : 2 RN, 1 IDL' in tx(k,'#gaf') and k.locator('#gaf input:checked').get_attribute('value')=='*',tx(k,'#gaf'));k.locator('#gaf').scroll_into_view_if_needed();k.screenshot(path='s-y-3.png')
    hid=doc('m-egly-1')['h'];k.click('#paste');W(k,1200);h=doc('m-egly-1')['h'][0];T('collé ensemble',h['p']==RN and h['a']=={RN:2,IL:1} and len(doc('m-egly-1')['h'])==len(hid)+1,h);T('liste','2 RN et 1 IDL' in tx(k,'#list [data-id=m-egly-1]'),tx(k,'#list [data-id=m-egly-1]'));k.screenshot(path='s-y-4.png')
    nav(k,'carte');k.select_option('#com','Égly');W(k,1200);T('carte',k.locator('#map .mp.lg.ok').count()==1 and k.locator('#map .mp.lg .af').count()==2,k.locator('#map .mp').count());k.screenshot(path='s-y-5.png')
    k.locator('#map .mp.lg').click();W(k,900);T('fiche','2 Rassemblement national et 1 Identité-Libertés' in tx(k,'.vu') and 'Collées' in tx(k,'.vu') and 'Retirer ces affiches' in tx(k,'#fi'),tx(k,'#fi'));k.screenshot(path='s-y-6.png')
    # une seule des deux
    k.click('#gaf .tu:has-text("Identité") >> nth=-1');W(k,200);k.click('#paste');W(k,1200);h=doc('m-egly-1')['h'][0];T('une seule',h['p']==IL and 'a' not in h,h);T('carte simple',k.locator('#map .mp.lg').count()==0);k.click('#tu');W(k,1200);T('annulé',k.locator('#map .mp.lg').count()==1)
    # signaler puis retirer
    k.locator('#map .mp.lg').click();W(k,900);k.click('#fi [data-a=sig]');W(k);k.click('#sgc [data-g=vide]');W(k,1200);k.locator('#map .pn.old').click();W(k,900);T('arrachées','Arrachées. Elles avaient été collées' in tx(k,'.vu') and 'Prévoir 3 affiches : 2 RN, 1 IDL.' in tx(k,'.vu'),tx(k,'.vu'));k.click('#fi [data-a=ret]');W(k);T('retirer les deux','Retirer ces affiches ?' in tx(k,'#cf') and '2 Rassemblement national et 1' in tx(k,'#cf'),tx(k,'#cf'));k.click('#cfn');W(k)
    # moins, et une autre affiche
    k.select_option('#com','');fiche(k,'m-lardy-8');k.click(P(IL,1));k.click('[data-rp]');W(k,200);T('choix',vis(k,'#rep [data-aj]') and k.locator(f'#rep [data-aj="{RN}"]').count()==0);k.locator('#rep .tus').scroll_into_view_if_needed();k.screenshot(path='s-y-7.png');k.click('#rep [data-aj="Reconquête"]');W(k,1500);d=doc('m-lardy-8');T('troisième parti',d['na'].get('Reconquête')==1,d);T('trois lignes',k.locator('#rep .rl').count()==3);k.click(P('Reconquête',-1));W(k,1500);T('retiré',doc('m-lardy-8')['na']=={IL:1} and k.locator('#rep .rl').count()==2,doc('m-lardy-8'));T('un parti prévu : proposé',k.locator('#gaf input:checked').get_attribute('value')==IL);k.click('#dlg [data-fermer]');W(k)
    # tournée : total par affiche
    fiche(k,'m-breuillet-2');k.click(P(RN,1));k.click(P(RN,1));k.click(P(IL,1));k.click('#dlg [data-fermer]');W(k,900);T('liste détaillée','Prévoir 2 RN, 1 IDL' in tx(k,'#list [data-id=m-breuillet-2]'),tx(k,'#list [data-id=m-breuillet-2]'))
    nav(k,'tour');k.click('[data-t=villes]');W(k);k.click('#vll [data-vi=Breuillet]');k.click('#vlg');k.wait_for_selector('#em[open]',timeout=15000);W(k);t=tx(k,'#em');T('à emporter','2 Rassemblement national' in t and '1 Identité-Libertés' in t,t);k.screenshot(path='s-y-8.png')
    z=k.locator('#emc [data-em]').first;z.locator('[data-d="1"]').nth(1).click();W(k,1500);T('compte ici aussi','2 Identité-Libertés' in tx(k,'#emd'),tx(k,'#emd'));k.click('#em .go');W(k);nav(k,'tour');t=tx(k,'#v-tour');T('tournée','2 Rassemblement national' in t and '2 Identité-Libertés' in t and '2 RN, 1 IDL' in t,t);k.screenshot(path='s-y-9.png')
    # affiches supprimées pour tout le monde, puis remises
    g=tel(b,'g',390,844,user_agent=AND);entre(g,'rene');W(g,900);nav(g,'plus');g.click('#v-plus [data-v=affiches]');W(g);T('les nôtres en premier',g.locator('#pl [data-pt]').first.get_attribute('data-pt')==RN)
    for q in(RN,IL):g.click(f'#pl [data-pt="{q}"]');W(g);g.click('#afz');W(g);T('on confirme','Plus personne' in tx(g,'#cf') and q in tx(g,'#cf'));g.click('#cfy');W(g,1200)
    T('supprimées',g.locator(f'#pl [data-pt="{RN}"]').count()==0 and g.locator('#pl [data-re]').count()==2 and 'Affiche supprimée' in tx(g,'#tt'),tx(g,'#pl')[-200:]);k.reload();W(k,1800);fiche(k,'m-lardy-7');T('plus proposées au colleur',k.locator(f'#gaf input[value="{RN}"]').count()==0 and k.locator('#rep .rl').count()==(1 if doc('m-lardy-7').get('na') else 0),tx(k,'#fi'));k.click('[data-rp]');W(k,200);T('ni ailleurs',k.locator(f'#rep [data-aj="{IL}"]').count()==0 and k.locator('#rep [data-aj]').count()>5);k.click('#dlg [data-fermer]');W(k)
    fiche(k,'m-breuillet-2');T('déjà prévues : gardées',k.locator('#rep .rl').count()==2 and 'Les deux' in tx(k,'#gaf'));k.click('#dlg [data-fermer]');W(k);T('collages gardés','2 RN' in tx(k,'#list') or 'Rassemblement national' in tx(k,'#list'))
    nav(k,'plus');k.click('#v-plus [data-v=affiches]');W(k);T('colleur : ne supprime pas',k.locator('#pl [data-re]').count()==0)
    g.click(f'#pl [data-re="{RN}"]');W(g,1200);g.click(f'#pl [data-re="{IL}"]');W(g,1200);T('remises',g.locator('#pl [data-pt]').first.get_attribute('data-pt')==RN and g.locator('#pl [data-re]').count()==0 and sql("select count(*) from prive.docs where chemin like 'posters/parti-%'").stdout.strip()=='0');k.reload();W(k,1800)
    # formulaire du responsable
    a=tel(b,'a',390,844,user_agent=IPH);entre(a,'rene');W(a,900);fiche(a,'m-lardy-1');a.click('[data-a=mod]');W(a);T('formulaire',vis(a,'#fnr') and not vis(a,'#fnl'));a.click(P(RN,1,'#fnr'));a.click(P(IL,1,'#fnr'));a.click('#sv');W(a,1200);T('formulaire en base',doc('m-lardy-1')['na']=={RN:1,IL:1} and doc('m-lardy-1')['nb']==2,doc('m-lardy-1'))
    # lecteur, petit écran, sombre, hors réseau, valeurs tordues
    l=tel(b,'l',320,640,color_scheme='dark');entre(l,'lucie');W(l,900);fiche(l,'m-breuillet-2');T('lecteur voit',not vis(l,'#rep') and '2 RN, 1 IDL' in tx(l,'.nb'),tx(l,'#fi'));l.click('#dlg [data-fermer]');c=tel(b,'c',320,640,color_scheme='dark');entre(c,'monique');W(c,900);fiche(c,'m-breuillet-2');c.locator('#rep').scroll_into_view_if_needed();c.screenshot(path='s-y-10.png');T('petit',c.evaluate('dlg.scrollWidth<=dlg.clientWidth'))
    ET['down']=True;c.click(P(IL,1));W(c,1600);T('hors réseau : revient',tx(c,'#rep .rt b')=='3' and 'Non enregistré' in tx(c,'#tt'),tx(c,'#rep'));ET['down']=False
    sql("""update prive.docs set data=data||'{"nb":2,"na":{"<b>x":1,"Rassemblement national":"9","Identité-Libertés":-4}}' where chemin='panels/m-lardy-2'""");c.reload();W(c,1500);fiche(c,'m-lardy-2');T('valeurs tordues',c.locator('#rep .rl').count()==3 and '<b>x' in tx(c,'#rep') and tx(c,'#rep .rt b')=='2',tx(c,'#rep'))
    nav_=c.click('#dlg [data-fermer]');nav(c,'aide');T('aide',"Nombre d'affiches par panneau" in tx(c,'#ai').replace('’',"'"));T('largeur',all(x.evaluate('document.documentElement.scrollWidth')==w for x,w in((a,390),(k,390),(c,320))))
    print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
