from commun import *
ko=ok=0;AL=['Être prévenu sur son téléphone'] if 'app_alertes' in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/app.js')).read() else []
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:400])
def inv(n,r):return U+'#invitation='+sql(f"select prive.nouveau_lien('compte','{n}','{r}',null,null)").stdout.strip()
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
N=lambda t:t.replace('\u00a0',' ')
with sync_playwright() as p:
    b=p.chromium.launch();W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
    def inscrit(g,n,r):g.goto(inv(n,r));W(g,700);g.fill('#np',MP);g.check('#nc1');g.click('#nb');W(g,1500)
    def visite(g):
        L=[]
        while g.locator('#gd[open]').count():
            W(g,350);o=g.evaluate("(()=>{const b=bulle.getBoundingClientRect(),t=trou.getBoundingClientRect(),nu=trou.classList.contains('nu');return{b:[b.left,b.top,b.right,b.bottom],t:[t.left,t.top,t.right,t.bottom],nu,W:innerWidth,H:innerHeight,def:bulle.scrollHeight-bulle.clientHeight}})()")
            ti=tx(g,'#gdt');B,C=o['b'],o['t'];T('bulle à l’écran : '+ti,B[0]>=0 and B[1]>=0 and B[2]<=o['W'] and B[3]<=o['H'] and (o['def']<=1 or o['H']<500),o)
            if not o['nu']:T('cadre visible et non couvert : '+ti,C[2]>C[0]+30 and C[1]>=-3 and C[3]<=o['H']+3 and (B[1]>=C[3] or B[3]<=C[1]),o)
            L.append((ti,not o['nu']));g.click('#gds')
            if len(L)>9:break
        return L
    # iPhone : inscription, installation, visite
    a=tel(b,'iphone',guide=True,user_agent=IPH);inscrit(a,'Gérard','colleur');T('écran installation',vis(a,'#in') and not vis(a,'#app') and a.locator('#in .pas>li').count()==5,tx(a,'#auth'));t=tx(a,'#in');T('étapes iPhone',"Partager" in t and "Sur l'écran d'accueil" in t and 'Ouvrir comme app web' in t and "l'identifiant gerard" in t,t);T('pas de visite par-dessus',a.locator('#gd[open]').count()==0);T('adresse propre','#' not in a.url)
    a.click('#in .souci summary');W(a,150);T('je ne trouve pas','Modifier les actions' in tx(a,'#in'));a.click('#in [data-in=copie]');W(a,150);T('adresse copiée',a.evaluate('navigator.clipboard.readText()')==U)
    a.click('#inb');a.wait_for_selector('#gd[open]');T('bienvenue',tx(a,'#gdt')=='Bienvenue, Gérard' and tx(a,'#gdp')=='Passer');a.click('#gds');W(a);a.click('#gdp');W(a,200);T('retour',tx(a,'#gdt')=='Bienvenue, Gérard');L=visite(a);T('6 étapes',len(L)==6 and [x[1] for x in L]==[False,True,False,True,True,False],L);W(a,400);T('mène à l’installation',vis(a,'#v-aide') and a.locator('[data-o=ins][open]').count()==1 and a.locator('[data-o=ins] .pas>li').count()==5)
    a.reload();a.wait_for_selector('#msg',state='hidden');W(a,900);T('une seule fois',a.locator('#gd[open]').count()==0)
    # aide : contenu selon le rôle
    a.click('#nav [data-v=aide]');W(a);h=[N(x) for x in a.locator('.fos summary').all_inner_texts()];T('aide du colleur',h==['Enregistrer un collage','Lire la carte','Préparer une tournée','Plus de 9 panneaux à faire',"Nombre d'affiches par panneau","Photo de l'endroit",'Retirer une affiche','Affiche arrachée ou recouverte','Je me suis trompé',*AL,'Le classement des colleurs','Le texte est trop petit','Proposer une amélioration','Vos données et votre compte','Mot de passe oublié','Ça ne marche pas'],h)
    for i in range(len(h)):
        a.locator('.fos summary').nth(i).click();W(a,120)
        T('une seule ouverte '+h[i],a.locator('#ai details[data-o][open]').count()==1,a.locator('#ai details[data-o][open]').count())
    a.evaluate("document.dispatchEvent(new Event('visibilitychange'))");W(a,600);T('reste ouverte après mise à jour',a.locator('.fos details[open]').count()==1)
    if not a.locator('[data-o=ins][open]').count():a.click('[data-o=ins] summary')
    W(a,150);a.click('[data-q=android]');W(a,150);T('onglet Android','Dans Chrome' in tx(a,'[data-o=ins]') and a.locator('[data-o=ins][open]').count()==1);a.click('[data-gu]');a.wait_for_selector('#gd[open]');W(a,300);a.keyboard.press('Escape');W(a,300);T('échappe',a.locator('#gd[open]').count()==0 and vis(a,'#v-carte'))
    # appli installée sur l'iPhone : mémoire vide, on se reconnecte, puis visite sans l'étape installation
    i=tel(b,'appli',guide=True,appli=True,user_agent=IPH);i.goto(U);W(i);T('première ouverture','Première ouverture' in tx(i,'#li') and vis(i,'#lf') and not vis(i,'#lm'));i.fill('#lu','gerard');i.fill('#lp',MP);i.click('#lb');i.wait_for_selector('#gd[open]');L=visite(i);T('5 étapes',len(L)==5 and L[-1][0]=="Besoin d'aide ?",L);W(i);i.click('#nav [data-v=aide]');W(i);T('pas d’installation proposée',i.locator('[data-o=ins]').count()==0);i.click('#nav [data-v=plus]');W(i);i.click('[data-compte] >> visible=true');W(i);i.click('#acx');W(i,300);i.click('#cfy');W(i,500);T('plus « première ouverture »',vis(i,'#lf') and not vis(i,'#li'))
    # Android avec proposition du navigateur, puis sans
    d=tel(b,'android',guide=True,user_agent=AND);d.goto(U);d.evaluate("()=>{window.INST=0}");d.goto('about:blank');inscrit(d,'Lucette','lecteur');T('étapes Android','en haut à droite' in tx(d,'#in') and 'Reconnectez' not in tx(d,'#in'),tx(d,'#in'));d.evaluate("()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.INST=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)}");W(d,200);T('bouton installer',vis(d,'#in [data-in=oui]'));d.click('#in [data-in=oui]');W(d,1100);T('installée puis visite',d.evaluate('window.INST')==1 and d.locator('#gd[open]').count()==1);L=visite(d);T('lecteur : sans « coller »',len(L)==5 and not any('coller ?' in x[0] for x in L),L);h=[N(x) for x in d.locator('.fos summary').all_inner_texts()];T('aide du lecteur',h==['Lire la carte','Préparer une tournée','Plus de 9 panneaux à faire',"Photo de l'endroit",*AL,'Le classement des colleurs','Le texte est trop petit','Proposer une amélioration','Vos données et votre compte','Mot de passe oublié','Ça ne marche pas'],h)
    # ouvert dans Messenger
    m=tel(b,'fb',guide=True,user_agent=IPH.replace(' Safari/604.1','')+' [FBAN/MessengerForiOS]');inscrit(m,'Josette','responsable');T('dans une autre appli','ouverte dans une autre appli' in tx(m,'#in') and m.locator('#in .pas').count()==0,tx(m,'#in'))
    # ordinateur : pas d'écran d'installation, visite directe ; admin
    o=tel(b,'pc',1280,800,False,guide=True);inscrit(o,'Admin','admin');T('ordinateur',not vis(o,'#in') and o.locator('#gd[open]').count()==1);L=visite(o);T('visite ordinateur',len(L)==5,L);o.click('#nav [data-v=aide]');W(o);T('aide admin',o.locator('.fos details').count()==21+len(AL) and "Inviter un groupe WhatsApp" in tx(o,'#ai'),o.locator('.fos details').count())
    # nouveau mot de passe : pas d'écran d'installation
    g=sql("select prive.nouveau_lien('mdp','Gérard',null,(select id from prive.membres where identifiant='gerard'),null)").stdout.strip();a.goto('about:blank');a.goto(U+'#invitation='+g);W(a,700);a.fill('#np','autre-essai-local-9');a.click('#nb');W(a,1500);T('mot de passe : direct',vis(a,'#app') and not vis(a,'#in'))
    # petits écrans et passer
    for w,h in((320,568),(360,640),(844,390)):
        s=tel(b,f'p{w}',w,h,guide=True,user_agent=IPH);s.goto(U);s.fill('#lu','gerard');s.fill('#lp','autre-essai-local-9');s.click('#lb');s.wait_for_selector('#gd[open]');visite(s);W(s);T(f'{w} aide',s.evaluate("document.querySelector('#v-aide').scrollWidth-document.querySelector('#v-aide').clientWidth")<=0);s.context.close()
    s=tel(b,'passe',guide=True,user_agent=IPH);s.goto(U);s.fill('#lu','gerard');s.fill('#lp','autre-essai-local-9');s.click('#lb');s.wait_for_selector('#gd[open]');s.click('#gdp');W(s);s.reload();s.wait_for_selector('#msg',state='hidden');W(s,900);T('passer = plus jamais',s.locator('#gd[open]').count()==0)
    print('erreurs',er);print(ok,'ok',ko,'échecs')
