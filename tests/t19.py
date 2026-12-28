# adresse corrigée sur un panneau existant, temps et distance entre les arrêts
from graine import *
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(ok)
    if not ok:print('ECHEC',n,'|',d)
W=lambda g,t=500:g.wait_for_timeout(t);N=lambda s:s.replace('\u00a0',' ');tx=lambda g,s:N(g.inner_text(s))
doc=lambda i:json.loads(sql(f"select data from prive.docs where chemin='panels/{i}'").stdout.strip() or 'null')
with sync_playwright() as p:
    b=p.chromium.launch();g=tel(b,'v',390,844,user_agent=IPH);entre(g,'pierre');W(g,1200)
    def nav(v):g.click(f'#nav [data-v={v}]');W(g)
    nav('liste');n0=g.locator('#list [data-id]').count();g.click('#list [data-id=m-egly-2]');W(g);g.click('[data-a=mod]');W(g)
    v=g.input_value('#na');T('adresse affichée',len(v)>5 and g.input_value('#nc')=='Égly',v);g.screenshot(path='s-q-1.png')
    g.fill('#na','');g.click('#sv');W(g,300);T('vide refusé','adresse' in tx(g,'#tt') and g.is_visible('#ed'))
    g.fill('#na','Angle rue Neuve et rue du Test');g.click('#sv');W(g,1000);d=doc('m-egly-2');T('corrigée','Adresse corrigée' in tx(g,'#tt') and d['p']=='Angle rue Neuve et rue du Test' and d['c']=='Égly' and 'la' not in d,(tx(g,'#tt'),d))
    nav('liste');L=tx(g,'#list');T('pas de doublon',g.locator('#list [data-id]').count()==n0 and g.locator('#list [data-id=m-egly-2]').count()==1 and 'rue du Test' in L and v not in L)
    g.reload();W(g,2000);nav('liste');g.click('#list [data-id=m-egly-2]');W(g);T('gardée','rue du Test' in tx(g,'#dlg'))
    g.click('[data-a=mod]');W(g);[g.click('#fnr [data-p^="Rass"] [data-d="1"]') for _ in range(4)];g.click('#sv');W(g,900);d=doc('m-egly-2');T('nombre seul',d['nb']==4 and d['p'].endswith('Test') and 'Fiche enregistrée' in tx(g,'#tt'),d)
    nav('liste');g.click('#list [data-id=m-egly-2]');W(g);g.click('[data-a=mod]');W(g);g.select_option('#nc','Arpajon');g.click('#sv');W(g,900);T('ville',doc('m-egly-2')['c']=='Arpajon');g.click('#tu');W(g,900);T('annuler',doc('m-egly-2')['c']=='Égly',doc('m-egly-2'))
    # tournée
    nav('tour');g.click('#v-tour [data-t=villes]');W(g);g.click('#vll [data-vi="Lardy"]');g.click('#vll [data-vi="Égly"]');W(g,200);g.click('#vlg');W(g,5000);T('bilan',"km" in tx(g,'#ems') and 'min de route' in tx(g,'#ems'),tx(g,'#ems'))
    if g.locator('#em').is_visible():g.click('#em .go');W(g)
    nav('carte');T('carte : total','Trajet : 7,3 km, 16 min de route' in tx(g,'#bas'),tx(g,'#bas'));g.screenshot(path='s-q-2.png')
    nav('tour');n=g.locator('.etapes li:not(.tpart)').count();T('chaque arrêt',g.locator('.etapes .tr').count()==n and 'de route' in tx(g,'.etapes .suiv .tr') and 'Retour au départ' in tx(g,'#v-tour'),g.locator('.etapes .tr').count());g.screenshot(path='s-q-3.png')
    g.click('#v-tour .suiv [data-id]');W(g,600);g.click('#paste');W(g,900);nav('carte');t=tx(g,'#bas .bilan');k=round(7.3*n/(n+1),1);T('reste',t.startswith(f'Il reste {str(k).replace(".",",")} km') or t.startswith(f'Il reste {str(round(k+.1,1)).replace(".",",")}'),(t,k))
    T('largeur',g.evaluate('document.documentElement.scrollWidth')==390)
    # enlever une affiche des propositions, sur ce téléphone seulement
    nav('liste');g.click('#list [data-id=m-breuillet-2]');W(g);L=lambda:[N(x) for x in g.locator('#gaf .tus >> nth=0').locator('.tu:not([data-a]) b').all_inner_texts()]
    l0=L();T('propositions',l0==['Rassemblement national'],l0);g.click('[data-a=oter]');W(g,200);g.screenshot(path='s-q-4.png');T('mode',g.locator('[data-ote]').count()==1 and g.locator('#paste:visible').count()==0)
    g.click('[data-ote="Rassemblement national"]');W(g,300);g.screenshot(path='s-q-5.png');T('enlevée','enlevé de la liste' in tx(g,'#tt') and L()==[] and g.locator('#gaf input[value="Rassemblement national"]').count()==1 and g.locator('#paste').is_disabled() and g.is_visible('#paste') and g.locator('[data-a=oter]').count()==0,(tx(g,'#tt'),L()))
    g.click('#tu');W(g,300);T('annulée',L()==l0 and g.locator('#gaf input:checked').get_attribute('value')=='Rassemblement national' and tx(g,'#paste')=="J'ai collé ici",L())
    g.click('[data-a=oter]');W(g,200);g.click('[data-a=otfin]');W(g,200);T('terminé',L()==l0);g.click('[data-a=oter]');W(g,200);g.click('[data-ote="Rassemblement national"]');W(g,300);g.reload();W(g,2000)
    nav('liste');g.click('#list [data-id=m-breuillet-2]');W(g);T('toujours enlevée',L()==[] and g.locator('#gaf input:checked').count()==0,L());g.click('#gaf .tu:has(input[value="Rassemblement national"])');W(g,200);g.click('#paste');W(g,900)
    nav('liste');g.click('#list [data-id=m-breuillet-5]');W(g);T('revient si on la recolle',L()==l0,L());g.keyboard.press('Escape');W(g)
    c=tel(b,'k',390,844,user_agent=AND);entre(c,'karim');W(c,1000);c.click('#nav [data-v=liste]');W(c);c.click('#list [data-id=m-egly-2]');W(c);T('colleur : pas de modification',c.locator('[data-a=mod]').count()==0)
    print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
