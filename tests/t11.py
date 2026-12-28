from commun import *
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('Karim','colleur','karim')):compte(n,r,i)
N=lambda t:t.replace('\u00a0',' ')
W=lambda g,t=450:g.wait_for_timeout(t);vis=lambda g,s:g.locator(s+' >> visible=true').count()>0;tx=lambda g,s:N(g.inner_text(s))
toast=lambda g:N(g.inner_text('#tt')) if vis(g,'#toast') else ''
maj=lambda g:(g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"),W(g,700))
nb=lambda i:sql(f"select coalesce(data->>'nb','-') from prive.docs where chemin='panels/{i}'").stdout.strip()
with sync_playwright() as p:
    b=p.chromium.launch();a,k=tel(b,'pierre',user_agent=IPH),tel(b,'karim',320,568,user_agent=IPH);entre(a,'pierre');entre(k,'karim')
    def fiche(g,i):g.click('#nav [data-v=liste]');W(g,250);g.click(f'#list [data-id="{i}"]');W(g)
    fiche(a,'m-lardy-1');T('inconnu',tx(a,'#nbv')=='?' and a.locator('[data-a=moins]').is_disabled());a.click('[data-a=plus]');a.click('[data-a=plus]');a.click('[data-a=plus]');T('suit le doigt',tx(a,'#nbv')=='3');T('un seul envoi',nb('m-lardy-1')=='');W(a,1400);T('enregistré',nb('m-lardy-1')=='3' and tx(a,'#nbv')=='3',nb('m-lardy-1'));a.screenshot(path='s-n-fiche.png')
    a.click('[data-a=plus]');a.click('#dlg [data-fermer]');W(a,700);T('enregistré en fermant',nb('m-lardy-1')=='4');T('liste','Prévoir 4 affiches' in tx(a,'#list [data-id=m-lardy-1]'))
    fiche(a,'m-lardy-1');[a.click('[data-a=moins]') for _ in range(4)];W(a,1400);T('retiré',nb('m-lardy-1') in('','-') and tx(a,'#nbv')=='?',nb('m-lardy-1'));a.click('[data-a=plus]');a.click('[data-a=plus]');a.click('#dlg [data-fermer]');W(a,700)
    # hors réseau : on revient au nombre enregistré
    fiche(a,'m-lardy-1');ET['down']=True;a.click('[data-a=plus]');W(a,1500);T('hors réseau',toast(a).startswith('Non enregistré') and tx(a,'#nbv')=='2',(toast(a),tx(a,'#nbv')));ET['down']=False
    # le collage ne perd pas le nombre
    a.click('#gaf input >> nth=0',force=True);W(a,200);a.click('#paste');W(a,900);T('gardé après collage',nb('m-lardy-1')=='2');T('plus à prévoir une fois collé','Prévoir' not in tx(a,'#list [data-id=m-lardy-1]'))
    # formulaire
    fiche(a,'m-lardy-2');a.click('[data-a=mod]');W(a);a.fill('#fnb','5');a.screenshot(path='s-n-form.png');a.click('#sv');W(a,900);T('formulaire',nb('m-lardy-2')=='5',nb('m-lardy-2'))
    fiche(a,'m-lardy-2');a.click('[data-a=mod]');W(a,200)
    for v in('250','-3','1.5'):a.fill('#fnb',v);a.click('#sv');W(a,500);T('refusé '+v,vis(a,'#ed') and nb('m-lardy-2')=='5',nb('m-lardy-2'))
    a.click('#ed [data-fermer]');W(a)
    # tournée
    fiche(a,'m-lardy-3');a.click('[data-a=plus]');a.click('#dlg [data-fermer]');W(a,700)
    a.click('#nav [data-v=liste]');W(a,200);a.click('#nav [data-v=tour]');W(a);a.click('#v-tour [data-t=choisir]');W(a);a.click('#pvue');W(a);a.click('[data-pk=m-lardy-2]');a.click('[data-pk=m-lardy-3]');W(a,200);T('choix',tx(a,'#pn2')=='2 panneaux, 6 affiches',tx(a,'#pn2'));a.click('[data-pk=m-lardy-4]');W(a,200);T('choix partiel',tx(a,'#pn2')=='3 panneaux choisis',tx(a,'#pn2'));a.click('#pcalc');W(a,2500);[g_.click('#em .go') for g_ in [a] if vis(g_,'#em .go')];W(a);a.click('#nav [data-v=tour]');W(a);t=tx(a,'#v-tour');T('total','6 affiches à emporter' in t and 'Le nombre manque pour 1 panneau.' in t and ', 5 affiches' in t and ', 1 affiche' in t,t);a.screenshot(path='s-n-tour.png')
    a.click('#nav [data-v=carte]');W(a);a.screenshot(path='s-n-carte.png')
    # colleur : voit, ne change pas
    maj(k);fiche(k,'m-lardy-2');T('colleur voit',tx(k,'.nb')=='Affiches à prévoir\n5' or '5' in tx(k,'.nb'),tx(k,'.nb'));T('colleur : boutons',vis(k,'[data-a=plus]') and not vis(k,'[data-a=mod]'));k.click('[data-a=plus]');k.click('[data-a=plus]');W(k,1500);T('colleur : change',nb('m-lardy-2')=='7' and tx(k,'#nbv')=='7',nb('m-lardy-2'));k.click('[data-a=moins]');k.click('[data-a=moins]');W(k,1500);T('colleur : revient',nb('m-lardy-2')=='5');k.click('#dlg [data-fermer]');W(k);fiche(k,'m-lardy-5');T('à indiquer',tx(k,'#nbv')=='?');k.click('#dlg [data-fermer]');W(k)
    s,z=login('karim',MP);T('serveur refuse le reste',rpc('app_ecrire',{'chemin':'panels/m-lardy-5','data':{'nb':9,'note':'x'}},z['access_token'])[0]==403)
    # valeurs tordues
    sql("""update prive.docs set data=data||'{"nb":"<b>9"}' where chemin='panels/m-lardy-2'""");maj(k);T('valeur tordue ignorée','Prévoir' not in tx(k,'#list [data-id=m-lardy-2]'))
    # tournée sans aucun nombre
    c=tel(b,'vide',320,568,user_agent=IPH);sql("update prive.docs set data=data-'nb' where chemin like 'panels/%'");entre(c,'pierre');c.click('#nav [data-v=tour]');W(c);c.click('#v-tour [data-t=villes]');W(c);c.click('#vll [data-vi=""]');c.click('#vlg');W(c,3500);[g_.click('#em .go') for g_ in [c] if vis(g_,'#em .go')];W(c);c.click('#nav [data-v=tour]');W(c);T('invite à compléter','Indiquez le nombre' in tx(c,'#v-tour'));c.screenshot(path='s-n-320.png');fiche(c,'m-lardy-5');c.screenshot(path='s-n-320f.png');T('largeur',c.evaluate('dlg.scrollWidth-dlg.clientWidth')<=0)
    d=tel(b,'sombre',user_agent=IPH,color_scheme='dark');entre(d,'pierre');fiche(d,'m-lardy-5');d.screenshot(path='s-n-sombre.png')
    print('erreurs',er);print(ok,'ok',ko,'échecs')
