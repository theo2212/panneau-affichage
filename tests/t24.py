# Version d'essai : reconnue à son adresse, bandeau visible, mêmes identifiants, données à part.
from graine import *
import commun,subprocess
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(bool(ok))
    if not ok:print('ECHEC',n,'|',str(d)[:500])
W=lambda g,t=500:g.wait_for_timeout(t);tx=lambda g,s:g.inner_text(s).replace('\u00a0',' ');vis=lambda g,s:g.locator(s+' >> visible=true').count()>0
print(subprocess.run(['psql','-q','-h','127.0.0.1','-p','5544','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-f',ICI+'/../supabase/essai.sql'],capture_output=True,text=True,env={**os.environ,'PGOPTIONS':'-c client_min_messages=warning'}).stderr);sql("notify pgrst,'reload schema'");time.sleep(2)
E='http://panneau-affichage-essai.localhost:8123/'
def entreE(g,i):g.goto(E);g.fill('#lu',i);g.fill('#lp',MP);g.click('#lb');W(g,2500)
with sync_playwright() as p:
    b=p.chromium.launch();a=tel(b,'a',390,844,user_agent=IPH);a.goto(E);W(a);T('bandeau à la connexion','essai' in a.evaluate('document.body.className') and 'ESSAI' in a.title() and a.evaluate("getComputedStyle(document.body,'::before').content")=='"VERSION D\'ESSAI"');T('icône et nom',a.get_attribute('link[rel=apple-touch-icon]','href')=='icones/essai-180.png?v=2' and a.get_attribute('meta[name=apple-mobile-web-app-title]','content')=='ESSAI' and a.get_attribute('link[rel=manifest]','href')=='essai.webmanifest?v=2');a.screenshot(path='s-v-e1.png')
    entreE(a,'pierre');T('même identifiant',vis(a,'#nav'),a.inner_text('body')[:200]);a.screenshot(path='s-v-e2.png');T('rien n’est caché par le bandeau',a.evaluate("document.querySelector('#haut .rang').getBoundingClientRect().top")>=28)
    a.click('#nav [data-v=plus]');W(a);T('page Plus','version d\'essai' in tx(a,'#v-plus') and not vis(a,'#v-plus [data-v=comptes]') and not vis(a,'#v-plus [data-v=alertes]') and vis(a,'#v-plus [data-v=affiches]'),tx(a,'#v-plus'));a.screenshot(path='s-v-e3.png')
    a.click('#nav [data-v=liste]');W(a);a.click('#list [data-id=m-lardy-1]');W(a);pose(a,'Reconquête');a.click('#paste');W(a,1500);T('collé dans l’essai','Reconquête' in tx(a,'#list [data-id=m-lardy-1]'),tx(a,'#list [data-id=m-lardy-1]'));T('pas dans la vraie',sql("select count(*) from prive.docs where data::text like '%Reconqu%'").stdout.strip()=='0' and sql("select count(*) from prive_essai.docs where data::text like '%Reconqu%'").stdout.strip()=='1')
    k=tel(b,'k',390,844);entreE(k,'karim');T('colleur : pas invité à l’essai',not vis(k,'#nav'),k.inner_text('body')[:200])
    v=tel(b,'v',390,844);entre(v,'pierre');T('la vraie : sans bandeau',v.evaluate('document.body.className').find('essai')<0 and 'ESSAI' not in v.title() and v.get_attribute('link[rel=manifest]','href').startswith('app.webmanifest'));v.click('#nav [data-v=plus]');W(v);T('la vraie : comptes',vis(v,'#v-plus [data-v=comptes]') and vis(v,'#v-plus [data-v=alertes]') and 'essai' not in tx(v,'#v-plus'))
    print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
