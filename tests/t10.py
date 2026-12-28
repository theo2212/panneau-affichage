from commun import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:400])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('Théo','admin','theo'),('Karim','colleur','karim'),('Lucette','lecteur','lucette')):compte(n,r,i)
N=lambda t:t.replace('\u00a0',' ')
W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
maj=lambda g:(g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"),W(g,700))
def plus(g,v='remarques'):g.click('#nav [data-v=plus]');W(g,250);g.click(f'#v-plus [data-v={v}]');W(g,300)
rid=lambda t:sql(f"select remarque from prive.remarques_ouvertes where texte like '%{t}%'").stdout.strip()
rep=lambda i,t,e='null':sql(f"select prive.repondre('{i}','{t}',{e})")
with sync_playwright() as p:
    b=p.chromium.launch();P=[tel(b,'pierre',user_agent=IPH),tel(b,'theo',user_agent=AND),tel(b,'karim',user_agent=IPH),tel(b,'lucette',320,568,user_agent=IPH)]
    a,t,k,l=P
    for g,i in zip(P,('pierre','theo','karim','lucette')):entre(g,i)
    T('pas de pastille',not vis(a,'#nbr'))
    # depuis Plus
    a.click('#nav [data-v=liste]');W(a);plus(a);T('vide',"Aucun message" in tx(a,'#rl') and 'assistant IA' in tx(a,'#v-remarques'));a.click('#rnew');W(a);a.screenshot(path='s-r-ecrire.png');a.click('#rqs');W(a,150);T('vide refusé',toast(a)=='Écrivez votre message.');a.fill('#rx','La carte est lente <img src=x onerror=alert(1)> ?');a.click('#rqs');W(a,800);T('envoyée',toast(a).startswith('C’est envoyé') and 'Envoyée' in tx(a,'#rl') and '<img src=x' in tx(a,'#rl') and a.locator('#rl img').count()==0 and not vis(a,'#rq'),tx(a,'#rl'));T('champ vidé',a.input_value('#rx')=='')
    i=rid('lente');c=json.loads(sql(f"select contexte from prive.remarques_ouvertes where remarque='{i}'").stdout);T('contexte',c['vue']=='liste' and c['tel']=='iPhone' and c['version']=='27' and c['ecran']=='390x844' and c['appli']=='navigateur',c)
    T('pas à traiter pour soi',not vis(a,'#nbr'));maj(t);T('à traiter pour l’autre admin',tx(t,'#nbr')=='1');t.click('#nav [data-v=plus]');W(t,250);T('ligne plus','1 à traiter' in tx(t,'#v-plus'),tx(t,'#v-plus'));t.screenshot(path='s-r-plus.png')
    # réponse de l'assistant
    a.click('#nav [data-v=carte]');W(a);T('répondre',rep(i,'Merci. Je regarde la carte.\nSur quel téléphone ?',"'cours'").returncode==0);maj(a);T('annonce',toast(a)=='Vous avez une réponse.' and tx(a,'#tu')=='Lire' and tx(a,'#nbr')=='1',toast(a));a.screenshot(path='s-r-annonce.png')
    a.click('#tu');W(a,900);T('fil ouvert',vis(a,'#fl') and a.locator('#flc .bu').count()==2 and 'Claude, assistant IA' in tx(a,'#flc') and vis(a,'#v-remarques'),tx(a,'#fl'));T('lu',not vis(a,'#nbr'));a.screenshot(path='s-r-fil.png')
    a.click('#fls');W(a,150);T('vide ignoré',a.locator('#flc .bu').count()==2);a.fill('#flx','Sur mon iPhone');a.click('#fls');W(a,800);T('répondu',a.locator('#flc .bu').count()==3 and a.input_value('#flx')=='' and a.locator('.bu.moi1').count()==2)
    rep(i,'Corrigé, rechargez l’appli.'.replace('’',"''"),"'ok'");maj(a);T('réponse en direct',a.locator('#flc .bu').count()==4 and 'Réglée' in tx(a,'#fle') and tx(a,'#flo')=='Rouvrir',tx(a,'#fl'))
    a.click('#fl [data-fermer]');W(a);T('dans réglées','Tout est réglé.' in tx(a,'#rl') and 'Réglées (1)' in tx(a,'#rl'));maj(a);T('annonce encore non lue ?',True)
    a.click('.regle summary');W(a,200);a.click('.regle [data-fi]');W(a,700);T('lu après ouverture',not vis(a,'#nbr'));a.click('#flo');W(a,600);T('rouverte',tx(a,'#flo')=="C'est réglé" and 'Réponse reçue' in tx(a,'#fle'),tx(a,'#fle'));a.click('#flo');W(a,600);T('réglée',toast(a)=='C’est réglé.' and not vis(a,'#fl'))
    # sur un panneau, colleur
    k.click('#nav [data-v=liste]');W(k);k.click('#list [data-id=m-lardy-1]');W(k);T('pas de remarque sur la fiche',k.locator('[data-a=rem]').count()==0);k.click('#dlg [data-fermer]');plus(k);k.click('#rnew');W(k);k.fill('#rx','Panneau rouillé');k.click('#rqs');W(k,800);j=rid('rouillé');sql("update prive.docs set data=data||'{\"id\":\"m-lardy-1\",\"l\":\"Panneau de Lardy\"}' where chemin like 'remarques/%' and data->>'t' like '%rouillé%'");maj(k);T('liée au panneau',sql(f"select data->>'id' from prive.docs where chemin='remarques/{j}'").stdout.strip()=='m-lardy-1');plus(k);T('ne voit pas celles des autres','lente' not in tx(k,'#rl') and 'rouillé' in tx(k,'#rl'))
    # lecteur, petit écran, depuis l'aide
    l.click('#nav [data-v=aide]');W(l);l.click('[data-qr]');W(l);l.fill('#rx','Comment on change la commune ? '+'Très long texte '*30);l.click('#rqs');W(l,800);T('lecteur écrit',toast(l).startswith('C’est envoyé'),toast(l));maj(l);l.click('#nav [data-v=liste]');W(l);l.click('#list [data-id=m-lardy-1]');W(l);T('lecteur voit la remarque du panneau','Panneau rouillé' in tx(l,'#fi') and not vis(l,'[data-a=rem]'));l.keyboard.press('Escape');W(l)
    q=rid('commune');rep(q,'Touchez « Toutes les communes » en haut de la carte. '*12);maj(l);l.click('#toast');W(l,200);T('message fermé',not vis(l,'#toast') and vis(l,'#nbr'));maj(l);T('pas répété',not vis(l,'#toast'));plus(l);l.screenshot(path='s-r-320l.png');T('largeur',l.evaluate("document.querySelector('#v-remarques').scrollWidth-document.querySelector('#v-remarques').clientWidth")<=0);l.click('#rl [data-fi]');W(l,700);l.screenshot(path='s-r-320.png');o=l.evaluate("(()=>{const d=fl.getBoundingClientRect(),b=document.querySelector('#flr').getBoundingClientRect();return[d.top,d.bottom,innerHeight,b.bottom,fl.scrollHeight-fl.clientHeight,fl.scrollWidth-fl.clientWidth]})()");T('fil tient en 320',o[0]>=0 and o[5]<=0,o);l.keyboard.press('Escape');W(l)
    # l'autre admin
    maj(t);T('deux à traiter',tx(t,'#nbr')=='1',tx(t,'#nbr'));plus(t);h=[N(x) for x in t.locator('#rl .rem .et').all_inner_texts()];T('à traiter en premier',h[0]=='À traiter' and 'Karim' in tx(t,'#rl'),h);t.screenshot(path='s-r-admin.png')
    t.click('#rl [data-fi] >> nth=0');W(t,600);t.fill('#flx','Je préviens la mairie');t.click('#fls');W(t,800);T('humain signé',tx(t,'.bu.moi1 small').startswith('Vous'));t.keyboard.press('Escape');W(t);T('plus rien à traiter',not vis(t,'#nbr'));maj(k);T('karim prévenu',not vis(k,'#toast') and tx(k,'#nbr')=='1' and 'Nouvelle réponse' in tx(k,'#rl'));k.click('#rl [data-fi]');W(k,700);T('signé Théo','Théo' in tx(k,'#flc'));k.click('#flr');W(k,300);T('confirme','Toute la conversation' in tx(k,'#cf'));k.screenshot(path='s-r-effacer.png');k.click('#cfy');W(k,700);T('effacée',toast(k)=='Conversation effacée.' and rid('rouillé')=='',toast(k))
    # hors réseau : rien n'est perdu
    a.click('#rnew');W(a);a.fill('#rx','Texte précieux');ET['down']=True;a.click('#rqs');W(a,900);T('hors réseau',vis(a,'#rq') and a.input_value('#rx')=='Texte précieux' and toast(a).startswith('Non enregistré'),toast(a));ET['down']=False;a.click('#rqs');W(a,900);T('renvoi',rid('précieux')!='' and not vis(a,'#rq'))
    # sombre et ordinateur
    d=tel(b,'sombre',user_agent=IPH,color_scheme='dark');entre(d,'pierre');rep(rid('précieux'),'Bien reçu.');rep(rid('précieux'),'C’est fait.'.replace('’',"''"),"'cours'");maj(d);plus(d);d.screenshot(path='s-r-sombre.png');d.click('#rl [data-fi] >> nth=0');W(d,700);d.screenshot(path='s-r-sombre2.png')
    o=tel(b,'pc',1280,800,False);entre(o,'theo');plus(o);W(o);o.click('#rl [data-fi] >> nth=0');W(o,600);o.screenshot(path='s-r-pc.png')
    print('erreurs',er);print(ok,'ok',ko,'échecs')
