# Classement, taille du texte, retours, libellés
from graine import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:400])
ids=graine()
N=lambda t:t.replace('\u00a0',' ');W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s));toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
J=864e5;now=time.time()*1000
import datetime as D
d0=D.datetime.now();mp=(d0.replace(day=1)-D.timedelta(days=3)).timestamp()*1000
def h(p,L):sql("insert into prive.docs(chemin,data) values('panels/%s','%s') on conflict(chemin) do update set data=prive.docs.data||excluded.data"%(p,json.dumps({'h':[{'p':'Horizons','at':int(a),'by':ids.get(n,'00000000-0000-0000-0000-000000000000'),**({'n':n} if n else {}),**({'r':int(r)} if r else {})} for a,n,r in L]},ensure_ascii=False).replace("'","''")))
# Lucie : deux fois le même jour au même endroit = 1 ; annulé vite = 0 ; retiré après 3 jours = 1 ; mois dernier = 1 ; anonyme ignoré
h('m-lardy-9',[(now-2000,'Lucie',0),(now-9000,'Lucie',0)]);h('m-breuillet-3',[(now-5*J,'Lucie',now-2*J)]);h('m-breuillet-4',[(now-J,'Lucie',now-J+6e4),(now-J,None,0)]);h('s-bretignysurorge-1',[(mp,'Lucie',0),(mp,'Monique',0)])
def cl(g):return[(N(a),int(b),int(c)) for a,b,c in g.evaluate("[...document.querySelectorAll('#cl li')].map(l=>[l.querySelector('strong').textContent,l.querySelector('b').textContent,l.querySelector('.rg').textContent])")]
with sync_playwright() as p:
    b=p.chromium.launch();a=tel(b,'k',390,844,user_agent=IPH);entre(a,'karim');W(a,900);a.click('#nav [data-v=plus]');W(a);T('texte de Plus','Classement des colleurs' in tx(a,'#v-plus') and 'Comptes' not in tx(a,'#v-plus'))
    a.click('[data-v=classement] >> visible=true');W(a);C=cl(a);print(C);jj=5<d0.day
    T('ordre',C[0]==('Karim (vous)',5,1) and C[1][:1]==('Monique',),C);T('Lucie compte juste',[c for c in C if c[0]=='Lucie'][0][1]==(2 if jj else 1),C);T('égalités',all(x[2]<=y[2] and (x[1]!=y[1] or x[2]==y[2]) for x,y in zip(C,C[1:])))
    T('moi en tête','Vous êtes en tête' in tx(a,'.moncl') and 'Monique vous suit avec' in tx(a,'.moncl'),tx(a,'.moncl'));T('un seul anonyme ignoré',not any('Compte supprimé' in c[0] for c in C))
    a.click('[data-per=avant]');W(a);C=cl(a);T('mois dernier',{c[0]:c[1] for c in C}.get('Lucie')==1 and {c[0]:c[1] for c in C}.get('Monique',0)>=1,C);T('rien le mois dernier',"rien collé le mois dernier" in tx(a,'.moncl') or any('vous' in c[0] for c in C),tx(a,'#cl')[:200]);a.click('[data-per=tout]');W(a);T('au total',cl(a)[0][1]>=5 and 'Depuis le début' in tx(a,'#cl'))
    # retour : même après un détour par un onglet
    a.click('#nav [data-v=tour]');W(a);a.click('#nav [data-v=plus]');W(a);a.click('[data-v=classement] >> visible=true');W(a);a.click('#v-classement [data-retour]');W(a);T('retour à Plus',a.get_attribute('#app','data-vue')=='plus',a.get_attribute('#app','data-vue'));a.go_back();W(a);T('retour du téléphone',a.get_attribute('#app','data-vue') in('plus','classement'))
    # collage : le message dit où on en est, puis disparaît quand on change d'écran
    a.click('#nav [data-v=liste]');W(a);a.click('#list [data-id=s-saintgermainlesarpajon-1]');W(a);T('affiche courante proposée',a.locator('[name=aff]').count()>=1 and not a.is_disabled('#paste'));a.click('#paste');W(a,900);T('message',toast(a)=='Collage enregistré. 6 panneaux ce mois-ci, vous êtes en tête !',toast(a));a.click('#nav [data-v=plus]');W(a);T('message parti',not vis(a,'#toast'))
    a.click('[data-v=classement] >> visible=true');W(a);T('compté',cl(a)[0]==('Karim (vous)',6,1));
    # un colleur signale son affiche recouverte par un autre parti
    a.click('#nav [data-v=liste]');W(a);a.click('#list [data-id=s-saintgermainlesarpajon-1]');W(a);T('bouton clair','Arrachée ou recouverte' in tx(a,'.acs'));a.click('[data-a=sig]');W(a);T('titre','Recouverte par un autre parti' in tx(a,'#sg0'));a.click('#sgc [data-c="La France insoumise"]');W(a,900);T('recouverte',toast(a)=='Recouverte par La France insoumise.' and 'À refaire' in tx(a,'#list [data-id=s-saintgermainlesarpajon-1]'),toast(a));T('toujours compté',True);a.click('#nav [data-v=plus]');W(a);a.click('[data-v=classement] >> visible=true');W(a);T('recouverte compte encore',cl(a)[0][1]==6)
    # taille du texte gardée
    a.click('#nav [data-v=plus]');W(a);h0=a.evaluate("document.querySelector('#v-plus h1').getBoundingClientRect().height");a.click('[data-ta=tg]');W(a);h1=a.evaluate("document.querySelector('#v-plus h1').getBoundingClientRect().height");T('texte grossi',h1>h0*1.15,(h0,h1));a.reload();W(a,1200);T('gardé',a.evaluate("document.documentElement.dataset.t")=='tg' and vis(a,'[data-ta=tg][aria-pressed=true]'));a.click('#nav [data-v=liste]');W(a);a.click('#list [data-id=m-lardy-1]');W(a,700);r=a.evaluate("(()=>{const r=document.querySelector('#dlg').getBoundingClientRect(),b=document.querySelector('#paste').getBoundingClientRect();return[r.top,r.bottom,b.bottom,innerHeight]})()");a.screenshot(path='s-z.png');print(a.evaluate("[...document.querySelectorAll('#cof,#dlg .bas,#paste,#dlg')].map(e=>{const r=e.getBoundingClientRect();return [e.id||e.className,r.top,r.bottom,getComputedStyle(e).position]})"));T('feuille à l’écran',r[0]>=0 and r[1]<=r[3]+1 and r[2]<=r[3]+1,r);a.keyboard.press('Escape');W(a);a.click('#nav [data-v=plus]');W(a);a.click('[data-ta=""]');W(a);T('normal',a.evaluate("document.documentElement.dataset.t")is None)
    # lecteur : pas d'encouragement à coller ; liste filtrée visible
    l=tel(b,'l',390,844,user_agent=IPH);entre(l,'lucie');W(l,900);l.click('#nav [data-v=plus]');W(l);l.click('[data-v=classement] >> visible=true');W(l);T('lecteur',len(cl(l))>=4)
    l.click('#nav [data-v=carte]');W(l);l.select_option('#com','Lardy');W(l);l.click('#nav [data-v=liste]');W(l);T('ville seule','Lardy seulement' in tx(l,'#tv2').replace('\n',' '));l.click('#tv2');W(l);T('toutes','Boissy' in tx(l,'#list') and not vis(l,'#tv2'))
    # mairies : mail prêt
    r=tel(b,'r',390,844,user_agent=IPH);entre(r,'rene');r.click('#nav [data-v=plus]');W(r);r.click('[data-v=mairies] >> visible=true');W(r);u=r.get_attribute('.mairie:has-text("Dourdan") a.mini','href');T('mail',u.startswith('mailto:secretariat-dg@dourdan.fr?subject=Panneaux%20') and 'L.%20581-13' in u,u[:200]);r.click('.lettre summary');W(r);r.fill('#sg','René Lefort');W(r);T('signature',urllib.parse.quote('René Lefort') in r.get_attribute('.mairie:has-text("Dourdan") a.mini','href'))
    T('js',not er,er)
print(ok,'ok',ko,'échecs')
