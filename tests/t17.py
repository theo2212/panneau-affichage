# Alertes dans l'appli : villes, activation, message reçu, toucher le message
from graine import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:400])
ids=graine();sql("truncate prive.alertes")
N=lambda t:t.replace('\u00a0',' ');W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s));toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
FAUX="""(()=>{const K='fauxabo',f=()=>{const v=JSON.parse(localStorage[K]||'null');return v&&{endpoint:v,options:{},getKey:n=>new Uint8Array(n=='auth'?16:65).fill(4).buffer,unsubscribe:async()=>{delete localStorage[K];return true}}};
PushManager.prototype.getSubscription=async()=>f();PushManager.prototype.subscribe=async o=>{window.OPT=o;localStorage[K]=JSON.stringify('https://web.push.apple.com/tel-'+Math.random().toString(36).slice(2));return f()}})()"""
REFUS="Object.defineProperty(Notification,'permission',{get:()=>window.PERM||'default'});Notification.requestPermission=async()=>window.PERM=window.REP||'granted';"
SH='s-n-'
va=lambda g:(g.click('#nav [data-v=plus]'),W(g),g.click('[data-v=alertes] >> visible=true'),W(g,700))
with sync_playwright() as p:
    b=p.chromium.launch()
    a=tel(b,'a',390,844,user_agent=IPH,appli=True);a.context.grant_permissions(['notifications','geolocation','clipboard-read','clipboard-write']);a.add_init_script(FAUX+';'+REFUS);entre(a,'pierre');W(a,900)
    import urllib.request as u;u.urlopen(u.Request('http://127.0.0.1:5400/functions/v1/alertes',method='POST',data=b'{}'))
    va(a);a.screenshot(path=SH+'1.png');T('page','Choisir une ville' in tx(a,'#alv') and vis(a,'[data-al=oui]') and a.locator('#alv option').count()==49,tx(a,'#alc')[:300])
    a.select_option('#alv','ollainville');W(a);a.select_option('#alv','egly');W(a,600);T('villes gardées',sql("select villes::text from prive.suivis").stdout.strip()=='{ollainville,egly}' and 'Ollainville' in tx(a,'#alc') and a.locator('#alv option').count()==47,sql("select villes::text from prive.suivis").stdout)
    a.evaluate("window.REP='denied'");a.click('[data-al=oui]');W(a,700);T('refus expliqué','sont bloquées' in tx(a,'.altel') and 'Réglages' in tx(a,'.altel'),tx(a,'.altel'));a.screenshot(path=SH+'2.png')
    a.evaluate("window.PERM='default';window.REP='granted'");a.click('#nav [data-v=plus]');W(a);a.click('[data-v=alertes] >> visible=true');W(a,700);a.click('[data-al=oui]');W(a,1800);T('activées','activées sur ce téléphone' in tx(a,'.altel') and toast(a)=='Alertes activées.',(tx(a,'.altel'),toast(a)));a.screenshot(path=SH+'3.png')
    T('au serveur',int(sql("select count(*) from prive.appareils where membre='%s'"%ids['M. Consigny']).stdout)==1 and a.evaluate("OPT.userVisibleOnly&&OPT.applicationServerKey.length==65"))
    a.click('[data-al=essai]');W(a,700);T('essai demandé',toast(a).startswith('Le message arrive') and int(sql("select count(*) from prive.alertes where type='essai'").stdout)==1,toast(a));a.click('[data-al=essai]');W(a,700);T('essai trop vite','Attendez' in toast(a),toast(a))
    # réouverture : toujours activées, téléphone redonné au serveur
    sql("delete from prive.appareils");a.add_init_script("window.PERM='granted'");a.reload();W(a,2500);T('redonné',int(sql("select count(*) from prive.appareils").stdout)==1);T('reste activé','activées sur ce téléphone' in tx(a,'.altel'),tx(a,'#alc')[:200])
    # le message arrive, puis on le touche
    sw=a.context.service_workers[0] if a.context.service_workers else a.context.wait_for_event('serviceworker')
    M={'titre':'Égly : affiche arrachée','corps':"Intermarché, rue Racine. L'affiche Horizons n'est plus là.",'panneau':'m-egly-3'}
    # Chromium sans écran n'affiche pas les notifications : on note ce que le service lui demande d'afficher
    print('permission du service :',sw.evaluate("Notification.permission"));sw.evaluate("()=>{self.VU=[];Object.defineProperty(self.registration,'showNotification',{value:async(t,o)=>{self.VU.push([t,o.body,o.tag,o.icon,o.data.panneau])}})}")
    r=sw.evaluate("async m=>{self.dispatchEvent(new PushEvent('push',{data:JSON.stringify(m)}));self.dispatchEvent(new PushEvent('push'));await new Promise(r=>setTimeout(r,400));return self.VU}",M);T('notification demandée',len(r)==2 and r[0]==[M['titre'],M['corps'],'m-egly-3','icones/icone-192.png?v=11','m-egly-3'],r);T('message vide toléré',r[1][0]=="Tournée d'affichage",r)
    a.click('#nav [data-v=liste]');W(a);sw.evaluate("async p=>{const e=new ExtendableEvent('notificationclick');e.notification={close(){},data:{panneau:p}};self.dispatchEvent(e);await new Promise(r=>setTimeout(r,500))}",'m-egly-3');W(a,2500);T('fiche ouverte',vis(a,'#dlg') and 'Intermarché' in tx(a,'#fit'),a.get_attribute('#app','data-vue'));a.keyboard.press('Escape');W(a)
    a.goto('about:blank');a.goto(U+'#panneau=m-lardy-2');W(a,2200);T('ouverture par l’adresse',vis(a,'#dlg') and 'Lardy' in tx(a,'#fi') and '#' not in a.url,a.url);a.keyboard.press('Escape');W(a);a.goto('about:blank');a.goto(U+'#panneau=inconnu-9');W(a,1800);T('panneau inconnu',not vis(a,'#dlg') and vis(a,'#app'))
    # retirer une ville, désactiver, déconnexion
    va(a);a.click('[data-av=egly]');W(a,600);a.click('[data-av=ollainville]');W(a,600);T('sans ville : prévenu',"au moins une ville" in tx(a,'#alc'),tx(a,'#alc')[:300]);a.click('[data-al=non]');W(a,900);T('désactivées',vis(a,'[data-al=oui]') and int(sql("select count(*) from prive.appareils").stdout)==0 and 'désactivées' in toast(a),toast(a));a.click('[data-al=oui]');W(a,1200)
    a.click('#nav [data-v=plus]');W(a);a.click('[data-compte] >> visible=true');W(a);a.click('#acx');W(a,300);a.click('#cfy');W(a,1500);T('déconnexion coupe les alertes',vis(a,'#lf') and int(sql("select count(*) from prive.appareils").stdout)==0)
    # iPhone dans Safari, sans l'appli installée ; colleur ; vieux téléphone
    s=tel(b,'safari',390,844,user_agent=IPH);s.add_init_script("delete window.PushManager;delete window.Notification");entre(s,'karim');va(s);T('Safari : installer d’abord',"écran d'accueil" in tx(s,'.altel') and vis(s,'[data-al=ins]'),tx(s,'.altel'));s.screenshot(path=SH+'4.png');s.click('[data-al=ins]');W(s);T('mène aux étapes',s.get_attribute('#app','data-vue')=='aide' and vis(s,'#ai .pas'))
    d=tel(b,'vieux',360,740,user_agent=AND);d.add_init_script("delete window.PushManager");entre(d,'monique');va(d);T('pas compatible','Mettez-le à jour' in tx(d,'.altel'),tx(d,'.altel'));T('largeur',d.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    # colleur : signale l'affiche RN recouverte par LFI, l'administrateur est bien inscrit pour recevoir
    sql("insert into prive.suivis values('%s','{egly}') on conflict(membre) do update set villes=excluded.villes"%ids['M. Consigny']);sql("insert into prive.appareils values('https://web.push.apple.com/z','%s','%s','%s')"%('A'*87,'B'*22,ids['M. Consigny']))
    s.click('#nav [data-v=liste]');W(s);s.click('#list [data-id=m-egly-3]');W(s);s.click('[data-a=sig]');W(s);s.screenshot(path=SH+'5.png');s.click('#sgc [data-c="La France insoumise"]');W(s,900);r=sql("select type,ville,lieu,autre,par_nom from prive.alertes where type<>'essai'").stdout.strip();T('alerte du colleur',r=='recouverte|Égly|Intermarché, rue Racine|La France insoumise|Karim',r)
    T('aide',"Être prévenu sur son téléphone" in [N(x) for x in (s.click('#nav [data-v=aide]'),W(s),s.locator('.fos summary').all_inner_texts())[2]])
    T('js',not er,er)
print(ok,'ok',ko,'échecs')
