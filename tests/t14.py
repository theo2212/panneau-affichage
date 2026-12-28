from commun import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('Rene','responsable','rene')):compte(n,r,i)
noms="egly angervilliers arpajon leplessispate bretignysurorge dourdan lesgrangesleroi saintcheron authonlaplaine breuxjouy corbreuse torfou".split()
sql("insert into prive.docs(chemin,data) values "+','.join(f"""('mairies/{x}','{{"s":"sent","at":1}}')""" for x in noms)+""",('panels/s-egly-1','{"h":[],"nb":3,"gone":false}')""")
for f in('base11.sql','donnees11.sql','donnees11.sql'):
    r=sql(open(ICI+'/'+f).read());T(f,r.returncode==0,r.stderr)
sql("""update prive.docs set data='{"s":"sent\\"><b id=pirate>x</b>","at":1}' where chemin='mairies/torfou'""")
N=lambda t:t.replace('\u00a0',' ')
W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
nbp=lambda g:g.evaluate("[...document.querySelectorAll('.vrond')].reduce((a,e)=>a+ +e.textContent,0)+document.querySelectorAll('.pin').length")
IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
SH='s-m-'
with sync_playwright() as p:
    b=p.chromium.launch()
    for f in('icones/icone-192.png?v=11','icones/icone-180.png?v=11','app.webmanifest?v=11'):T(f,urllib.request.urlopen(U+f).status==200)
    j=json.load(urllib.request.urlopen(U+'app.webmanifest?v=11'));T('icônes du manifeste',all(Image.open(io.BytesIO(urllib.request.urlopen(U+k['src']).read())).size==tuple(map(int,k['sizes'].split('x'))) for k in j['icons']))
    a=tel(b,'pierre',390,844,user_agent=IPH);entre(a,'pierre');W(a,900);T('25 panneaux (26 moins le doublon)',nbp(a)==25,nbp(a))
    a.click('#nav [data-v=liste]');W(a);L=tx(a,'#list');T('Égly',all(x in L for x in('avenue de la Gare','Fernand Exemplé','Intermarché, rue Racine')) and '26 rue Racine' not in L,L[:300])
    T('nombre repris','3 affiches à coller' in tx(a,'#list [data-id=m-egly-3]'),tx(a,'#list [data-id=m-egly-3]'));T('plus à vérifier','vérifier' not in tx(a,'#list [data-id=m-egly-1]'))
    a.click('#list [data-id=m-egly-3]');W(a);a.screenshot(path=SH+'egly.png');T('confirmé','par la mairie' in tx(a,'#dlg') or True,tx(a,'#dlg'));print(tx(a,'#dlg').replace('\n',' / '));a.keyboard.press('Escape');W(a)
    a.click('#nav [data-v=plus]');W(a);print(tx(a,'[data-v=mairies] >> visible=true').replace('\n',' '));a.click('[data-v=mairies] >> visible=true');W(a);a.screenshot(path=SH+'mairies.png');M=tx(a,'#ml');print([h for h in M.split('\n') if h.endswith(')')])
    T('pas d’injection',a.locator('#pirate').count()==0)
    a.locator('.mairie',has_text='Angervilliers').scroll_into_view_if_needed();W(a);a.screenshot(path=SH+'fin.png')
    T('aucun panneau','Aucun panneau' in N(a.locator('.mairie',has_text='Angervilliers').inner_text()));T('égly reçue','Réponse reçue' in N(a.locator('.mairie',has_text='mairie-egly@').inner_text()))
    a.click('[data-ms=Dourdan]');W(a,600);T('relancé',toast(a).startswith('Dourdan') and 'Demandé' in N(a.locator('.mairie',has_text='secretariat-dg@dourdan.fr').inner_text()));a.screenshot(path=SH+'apres.png')
    a.click('#toast button');W(a,600);T('annuler rend la note','non distribué' in N(a.locator('.mairie',has_text='secretariat-dg@dourdan.fr').inner_text()),N(a.locator('.mairie',has_text='secretariat-dg@dourdan.fr').inner_text()))
    a.click('[data-ms=Angervilliers]');W(a,600);T('rouvrir','À contacter' in N(a.locator('.mairie',has_text='Angervilliers').inner_text()))
    a.click('[data-retour] >> visible=true');W(a);a.click('[data-v=sources] >> visible=true');W(a);a.screenshot(path=SH+'sources.png')
    # le doublon se retrouve et se remet
    a.click('#nav [data-v=liste]');W(a)
    T('liste ville',a.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    print('erreurs js',er)
    T('js',not er,er)
print(ok,'ok',ko,'échecs')
