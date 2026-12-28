# grandes tournées : parties pour Google Maps, tout d'un coup dans HERE WeGo
from graine import *
from urllib.parse import unquote
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(ok)
    if not ok:print('ECHEC',n,'|',d)
W=lambda g,t=500:g.wait_for_timeout(t);N=lambda s:s.replace('\u00a0',' ');href=lambda g,s:unquote(g.get_attribute(s,'href'))
arrets=lambda h:h.count('|')+1+('waypoints=' in h)
with sync_playwright() as p:
    b=p.chromium.launch();g=tel(b,'v',390,844,user_agent=IPH);entre(g,'pierre');W(g,1200)
    def nav(v):g.click(f'#nav [data-v={v}]');W(g)
    nav('tour');g.click('#v-tour [data-t=villes]');W(g);g.click('#vll [data-vi=""]');W(g,200);g.click('#vlg');W(g,5000)
    if g.locator('#em').is_visible():g.click('#em .go');W(g)
    nav('tour');L=[unquote(a.get_attribute('href')) for a in g.locator('.parts a').all()];A=[arrets(h) for h in L];T('9 arrêts au plus',len(A)==3 and max(A)<=9 and sum(A)==22,A)
    T('titres de partie',g.locator('.etapes .tpart').count()==3);T('expliqué','Google Maps prend 9 arrêts' in N(g.inner_text('.ppi')))
    k=0
    while g.locator('.parts li.la strong').inner_text().strip()=='Partie 1' and k<9:
        g.click('#v-tour .suiv [data-coller]');W(g,600);g.click('#paste');W(g,900);k+=1
        if k==1:T('continuer','Continuer la partie 1' in N(g.inner_text('.parts li.la a')) and arrets(href(g,'.parts li.la a'))==A[0]-1)
    T('partie finie',k==A[0] and 'Partie 1 terminée, passez à la partie 2' in N(g.inner_text('#tt')) and 'Démarrer la partie 2' in N(g.inner_text('.parts li.la a')) and 'Terminée' in g.inner_text('.parts li.fini') and href(g,'.parts li.la a')==L[1],(k,g.inner_text('#tt')))
    nav('carte');T('carte',N(g.inner_text('#bas a.go')).strip().replace('\n',' ')=='Démarrer la partie 2' and href(g,'#bas a.go')==L[1],g.inner_text('#bas'))
    nav('tour');g.click('[data-t=here]');W(g);T('installer',g.is_visible('#hr') and 'id955837609' in g.get_attribute('#hr a','href'));g.click('#hr [data-fermer]');W(g);T('fermer ne change rien',g.locator('.parts').count()==1)
    g.click('[data-t=here]');W(g);g.click('#hrb');W(g);h=href(g,'.resume a.go');s=h.split('/r/')[1].split('?')[0].split('/')
    T('tout dans HERE',s[0]=='mylocation' and len(s)==1+22-k and all(len(x.split(','))==3 for x in s[1:]) and s[-1].endswith('Retour') and h.endswith('?m=d') and g.locator('.parts').count()==0,s)
    T('un arrêt',href(g,'.etapes .suiv a.go').count('/')==5 and 'here.com' in href(g,'.etapes .suiv a.go'));g.reload();W(g,2000);T('choix gardé',g.locator('[data-t=google]').count()==1 and 'here.com' in g.get_attribute('.resume a.go','href'))
    g.click('[data-t=google]');W(g);T('retour à Google',g.locator('.parts li').count()==3 and 'google.com' in g.get_attribute('.parts li.la a','href'));g.click('[data-t=big]');W(g);T('4 au plus',max(arrets(unquote(a.get_attribute('href'))) for a in g.locator('.parts a').all())<=4,N(g.inner_text('#tt')))
    def aide():
        nav('aide');d=g.locator('.fos details').filter(has_text='Plus de 9 panneaux à faire');d.get_attribute('open') is None and d.locator('summary').click();W(g);d.scroll_into_view_if_needed();return N(d.inner_text())
    t=aide();T('aide Google','deux solutions' in t and 'C\'est installé' in t,t);g.screenshot(path='s-p-1.png');nav('tour');g.click('[data-t=here]');W(g);g.click('#hrb');W(g)
    t=aide();T('aide HERE','Vous utilisez HERE WeGo' in t and 'Revenir à Google Maps' in t,t);g.screenshot(path='s-p-2.png');T('étapes de la tournée',g.locator('.fos details').filter(has_text='HERE WeGo vous guide').count()==1)
    T('largeur',g.evaluate('document.documentElement.scrollWidth')==390);print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
