# lien de groupe : ton père l'envoie, les gens s'inscrivent, attendent, et il choisit leurs droits
from graine import *
from urllib.parse import unquote
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(bool(ok))
    if not ok:print('ECHEC',n,'|',str(d)[:400])
W=lambda g,t=500:g.wait_for_timeout(t);N=lambda s:s.replace('\u00a0',' ');tx=lambda g,s:N(g.inner_text(s));vis=lambda g,s:g.locator(s+' >> visible=true').count()>0
def nav(g,v):g.click(f'#nav [data-v={v}]');W(g)
def comptes(g):nav(g,'plus');g.click('#v-plus [data-v=comptes]');W(g,900)
with sync_playwright() as p:
    b=p.chromium.launch();a=tel(b,'a',390,844,user_agent=IPH);entre(a,'pierre');W(a,900);comptes(a);a.screenshot(path='s-r-1.png')
    T('page',vis(a,'#grb') and not vis(a,'#ivf') and 'tant que vous n’avez pas choisi ses droits' in tx(a,'#grp') and not vis(a,'#gri [data-ga]'),tx(a,'#v-comptes'))
    a.click('#grb');W(a,900);h=unquote(a.get_attribute('#wab','href'));T('whatsapp',h.startswith('https://wa.me/?text=Bonjour') and '#invitation=' in h and vis(a,'#wa'),h);a.screenshot(path='s-r-2.png')
    a.click('#wac');W(a,300);m=a.evaluate('navigator.clipboard.readText()');T('copier',m==h.split('?text=')[1] and 'Message copié' in tx(a,'#tt'),m);u=m.split('\n')[1];a.click('#wa [data-fermer]');W(a);T('durée affichée',"Le lien marche jusqu'au" in tx(a,'#gri'))
    a.click('#grb');W(a,900);T('même lien',unquote(a.get_attribute('#wab','href'))==h);a.click('#wa [data-fermer]');W(a)
    # deux personnes du groupe, le même lien
    c=tel(b,'c',390,844,user_agent=IPH,guide=True);c.goto(u);c.wait_for_selector('#nz',state='visible');W(c);c.screenshot(path='s-r-3.png');T('nom demandé',vis(c,'#nn') and 'vous donnera ensuite' in tx(c,'#ni') and vis(c,'#nl') and tx(c,'#nl')=="J'ai déjà un compte",tx(c,'#nf'))
    c.fill('#np',MP);c.click('#nb');W(c,200);T('nom obligatoire','prénom' in tx(c,'#nm'));c.fill('#nn','Gérard Petit');T('identifiant proposé',c.input_value('#nu')=='gerard.petit',c.input_value('#nu'));c.check('#nc1');c.click('#nb');c.wait_for_selector('#in',state='visible');W(c,900);T('écran d’accueil d’abord',vis(c,'#in') and not vis(c,'#at'))
    c.click('#inb');W(c,300);c.screenshot(path='s-r-4.png');T('en attente',vis(c,'#at') and 'Gérard Petit' in tx(c,'#at') and not vis(c,'#app'),tx(c,'#at'));c.click('#atb');W(c,900);T('pas encore','Pas encore' in tx(c,'#tt') and vis(c,'#at') and vis(c,'#toast'),tx(c,'#tt'))
    T('rien dans le téléphone','Lardy' not in c.evaluate('JSON.stringify(localStorage)'));c.reload();W(c,1200);T('attend toujours',vis(c,'#at') and not vis(c,'#app'))
    d=tel(b,'d',390,844,user_agent=AND);d.goto(u);d.wait_for_selector('#nz',state='visible');d.fill('#nn','Gérard Petit');d.fill('#np',MP);d.check('#nc1');d.click('#nb');W(d,1200);T('identifiant pris',d.input_value('#nu')=='gerard.petit2' and 'gerard.petit2' in tx(d,'#nm'),tx(d,'#nm'));d.click('#nb');d.wait_for_selector('#in',state='visible');d.click('#inb');W(d,900);T('deuxième en attente',vis(d,'#at'))
    # il est prévenu dans l'appli
    nav(a,'carte');a.reload();W(a,2500);T('annoncé','2 personnes attendent votre accord' in tx(a,'#tt') and tx(a,'#nbr')=='2',tx(a,'#tt'));a.screenshot(path='s-r-5.png');a.click('#tu');W(a,900);T('ouvre les comptes',vis(a,'#dem [data-dm]') and a.locator('#dem [data-dm]').count()==2 and 'En attente de votre accord' in tx(a,'#dem') and 'Gérard' not in tx(a,'#al'),tx(a,'#v-comptes'));a.screenshot(path='s-r-6.png')
    a.locator('#dem [data-dm]').first.click();W(a);a.screenshot(path='s-r-7.png');T('choix',a.locator('#dml [data-dr]').count()==4 and tx(a,'#dmt')=='Gérard Petit');qui=tx(a,'#dmp').split(': ')[1].strip();e,o=(c,d) if qui=='gerard.petit' else (d,c)
    a.click('[data-dr=colleur]');W(a,1200);T('accepté','peut entrer. Son rôle : colleur' in tx(a,'#tt') and a.locator('#dem [data-dm]').count()==1 and tx(a,'#nbr')=='1' and 'Gérard Petit' in tx(a,'#al'),tx(a,'#tt'))
    e.click('#atb');e.wait_for_selector('#app',state='visible');W(e,1500);T('il entre',not vis(e,'#at') and not vis(e,'#auth') and e.locator('#nav').is_visible());e.keyboard.press('Escape');W(e);e.evaluate("document.querySelectorAll('dialog[open]').forEach(x=>x.close())");nav(e,'plus');T('colleur sans comptes',not vis(e,'[data-v=comptes]') and 'Gérard' in tx(e,'#v-plus'));T('visite',e.evaluate('localStorage.affguide')=='1')
    # le lien, touché de nouveau, ouvre simplement l'appli
    e.goto('about:blank');e.goto(u);W(e,2000);T('lien retouché',e.locator('#nav').is_visible() and not vis(e,'#nf') and '#' not in e.url,e.url)
    # administrateur : confirmation ; refus
    a.click('#dem [data-dm]');W(a);a.click('[data-dr=admin]');W(a);T('confirmer admin',vis(a,'#cf') and 'tous les droits' in tx(a,'#cft'));a.click('#cfn');W(a);a.click('#dem [data-dm]');W(a);a.click('#dmn');W(a);T('confirmer refus','Refuser' in tx(a,'#cft'));a.click('#cfy');W(a,1200);T('refusé',"n'a pas accès" in tx(a,'#tt') and a.locator('#dem [data-dm]').count()==0 and a.locator('#nbr').is_hidden(),tx(a,'#tt'));o.click('#atb');W(o,1500);T('dehors',vis(o,'#lf') and not vis(o,'#at'),o.inner_text('#auth')[:200])
    # annuler le lien
    a.click('#gri [data-ga]');W(a);a.click('#cfy');W(a,900);T('annulé','Lien annulé' in tx(a,'#tt') and not vis(a,'#gri [data-ga]'));f=tel(b,'f',390,844,user_agent=IPH);f.goto(u);W(f,1500);T('lien mort',"n'est plus valable" in tx(f,'#nm') and not vis(f,'#nz'))
    e.goto('about:blank');e.goto(u);W(e,2000);T('lien mort mais connecté',e.locator('#nav').is_visible() and 'déjà connecté' in tx(e,'#tt'),tx(e,'#tt'))
    # une seule personne : comme avant
    a.click('#ivd1 summary');W(a);a.fill('#ivn','Solo');a.click('#ivf .go');W(a,900);T('lien personnel',vis(a,'#lk') and '#invitation=' in a.input_value('#ivu'));a.click('#lk [data-fermer]');W(a)
    # notification touchée
    a.goto('about:blank');a.goto(U+'#page=comptes');W(a,2000);T('ouvert depuis la notification',vis(a,'#v-comptes') and '#' not in a.url,a.url);nav(a,'aide');T('aide','Inviter un groupe WhatsApp' in tx(a,'#ai') and "Changer les droits de quelqu'un" in tx(a,'#ai'))
    g=tel(b,'g',390,844,user_agent=IPH);g.goto(U);W(g);sql("select 1");T('largeur',all(x.evaluate('document.documentElement.scrollWidth')==390 for x in(a,c,d)))
    print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
