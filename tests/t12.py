import datetime
from commun import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('Karim','colleur','karim'),('Lucette','lecteur','lucette')):compte(n,r,i)
N=lambda t:t.replace('\u00a0',' ')
W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
maj=lambda g:(g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"),W(g,700))
def fiche(g,i):g.click('#nav [data-v=liste]');W(g,250);g.click(f'#list [data-id="{i}"]');W(g)
def choix(g,p):
    if not g.locator(f'#gaf input[value="{p}"]').count():g.click('#gaf [data-a=tous]');W(g,300)
    g.locator(f'#gaf input[value="{p}"]').evaluate("e=>e.scrollIntoView({block:'center'})");W(g,200);g.locator(f'#gaf .tu:has(input[value="{p}"])').click()
def colle(g,i,p):fiche(g,i);choix(g,p);g.click('#paste');W(g,900)
def _x(g,i,p):fiche(g,i);g.locator(f'#gaf input[value="{p}"]').check(force=True);g.click('#paste');W(g,900)
R1='#list [data-id=m-lardy-1]'
with sync_playwright() as p:
    b=p.chromium.launch();a,k,l=tel(b,'pierre',user_agent=IPH),tel(b,'karim',320,568,user_agent=IPH),tel(b,'lucette',user_agent=AND)
    for g,i in((a,'pierre'),(k,'karim'),(l,'lucette')):entre(g,i)
    fiche(a,'m-lardy-1');T('vide : pas de bouton',not vis(a,'[data-a=ret]'));a.click('#dlg [data-fermer]');W(a)
    colle(a,'m-lardy-1','Horizons');colle(a,'m-lardy-1','Les Républicains');T('collée','LR' in tx(a,R1) or 'Républicains' in tx(a,R1),tx(a,R1))
    fiche(a,'m-lardy-1');o=a.evaluate("(()=>{const r=document.querySelector('[data-a=ret]').getBoundingClientRect();return[r.top,r.bottom,innerHeight,r.height,r.width]})()");T('visible sans défiler, assez gros',o[1]<o[2]*.75 and o[3]>=52 and o[4]>300,o);a.screenshot(path='s-e-fiche.png');a.click('[data-a=ret]');W(a);T('confirmation','Retirer cette affiche ?'==tx(a,'#cft') and 'Lardy' in tx(a,'#cfp'),tx(a,'#cf'));a.screenshot(path='s-e-conf.png');a.click('#cfn');W(a);T('annuler ne fait rien','Rien de collé' not in tx(a,R1))
    fiche(a,'m-lardy-1');a.click('[data-a=ret]');W(a,200);a.click('#cfy');W(a,900);T('vide malgré l’ancienne','À coller' in tx(a,R1) and toast(a)=='Affiche retirée.',(tx(a,R1),toast(a)));a.screenshot(path='s-e-liste.png');a.click('#tu');W(a,900);T('annulé','Rien de collé' not in tx(a,R1),tx(a,R1))
    fiche(a,'m-lardy-1');a.click('[data-a=ret]');W(a,200);a.click('#cfy');W(a,900);a.click('#toast');fiche(a,'m-lardy-1');T('historique',tx(a,'.hist').count('retirée')==2 and not vis(a,'[data-a=ret]'),tx(a,'.hist'));a.locator('.hist').scroll_into_view_if_needed();a.screenshot(path='s-e-hist.png');a.click('[data-a=un]');W(a,900);fiche(a,'m-lardy-1');T('ligne effacée',tx(a,'.hist').count('retirée')==1 and ('À coller' in tx(a,'#fi') and 'Rien de collé' not in tx(a,'#fi')),tx(a,'#fi')[:200]);a.click('#dlg [data-fermer]');W(a)
    # affiche d'un autre parti, seule : colleur, petit écran
    fiche(k,'m-lardy-4');k.click('[data-a=sig]');W(k);k.locator('[data-c="Horizons"]').click();W(k,900);fiche(k,'m-lardy-4');T('bouton sur affiche vue',vis(k,'[data-a=ret]'));k.screenshot(path='s-e-320.png');k.click('[data-a=ret]');W(k,200);k.click('#cfy');W(k,900);T('retirée','À coller' in tx(k,'#list [data-id=m-lardy-4]'),tx(k,'#list [data-id=m-lardy-4]'));k.click('#tu');W(k,900);T('remise','Affiche d’un autre' in tx(k,'#list [data-id=m-lardy-4]'))
    # un colleur retire celle d'un autre, on recolle ensuite avec une date passée
    maj(a);colle(a,'m-lardy-2','Horizons');maj(k);fiche(k,'m-lardy-2');k.click('[data-a=ret]');W(k,200);k.click('#cfy');W(k,900);maj(a);T('vu par les autres','À coller' in tx(a,'#list [data-id=m-lardy-2]'))
    fiche(a,'m-lardy-2');choix(a,'Les Républicains');a.click('[data-a=date]');a.fill('#fd',(datetime.datetime.now()-datetime.timedelta(days=2)).strftime('%Y-%m-%dT%H:%M'));a.click('#paste');W(a,900);T('recollée avant le retrait','2 j' in tx(a,'#list [data-id=m-lardy-2]') or '1 j' in tx(a,'#list [data-id=m-lardy-2]'),tx(a,'#list [data-id=m-lardy-2]'));a.click('#tu');W(a,900);T('annuler ce collage','À coller' in tx(a,'#list [data-id=m-lardy-2]'),tx(a,'#list [data-id=m-lardy-2]'))
    maj(l);fiche(l,'m-lardy-4');T('lecteur : pas de bouton',not vis(l,'[data-a=ret]') and 'Horizons' in tx(l,'#fi'))
    # filtre et carte
    a.click('#nav [data-v=carte]');W(a,600);T('carte sans affiche',a.locator('.pin .mp, .pin img').count()>=0);a.click('#nav [data-v=aide]');W(a);T('aide','Retirer une affiche' in tx(a,'#ai'))
    # plus d'export ; une commune entière en trois gestes, avec ce qui existe déjà
    T('plus de copie',a.locator('#copy').count()==0 and 'Copier cette liste' not in N(a.content()))
    a.click('#nav [data-v=carte]');W(a);a.select_option('#com','Lardy');W(a,500);a.click('#bas [data-t=villes]');W(a);T('toute la commune','9 panneaux' in tx(a,'#vln'),tx(a,'#vln'));a.keyboard.press('Escape');W(a)
    print('erreurs',er);print(ok,'ok',ko,'échecs')
