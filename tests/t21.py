# Vos données : la case à l'inscription, l'accord demandé aux comptes d'avant, la page, voir et supprimer, le classement sans les noms
from graine import *
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(bool(ok))
    if not ok:print('ECHEC',n,'|',str(d)[:500])
W=lambda g,t=500:g.wait_for_timeout(t);N=lambda s:s.replace('\u00a0',' ');tx=lambda g,s:N(g.inner_text(s));vis=lambda g,s:g.locator(s+' >> visible=true').count()>0
def nav(g,v):g.click(f'#nav [data-v={v}]');W(g)
un=lambda q:sql(q).stdout.strip();sansdeb=lambda g:g.evaluate("[document.documentElement.scrollWidth<=innerWidth,...[...document.querySelectorAll('dialog[open]')].map(d=>d.scrollWidth<=d.clientWidth)].every(Boolean)")
with sync_playwright() as p:
    b=p.chromium.launch()
    # inscription avec un lien personnel
    j=sql("select prive.nouveau_lien('compte','Gérard','colleur',null,null)").stdout.strip()
    a=tel(b,'a',user_agent=IPH);a.goto(U+'#invitation='+j);a.wait_for_selector('#nz',state='visible');W(a);t=tx(a,'#nr');T('classement facultatif',not a.is_checked('#nc2') and 'Facultatif' in t);T('texte court','Mme Exemple en est responsable' in t and 'opinions politiques' in t and not a.is_checked('#nc1'),t);a.screenshot(path='s-v-1.png',full_page=True);T('pas de débord',sansdeb(a))
    a.fill('#np',MP);a.click('#nb');W(a,600);T('case obligatoire','Cochez la case' in tx(a,'#nce') and un("select count(*) from prive.membres where identifiant='gerard'")=='0' and vis(a,'#nf'));a.screenshot(path='s-v-2.png')
    a.click('#nr [data-vd]');W(a);t=tx(a,'#vdc');T('détail avant inscription',vis(a,'#vd') and 'contact@exemple.fr' in t and 'CNIL' in t and '2 semaines' in t and '6 mois' in t and not vis(a,'#vd [data-px]') and not vis(a,'#vd [data-md]') and a.input_value('#np')==MP,t);a.click('#vd [data-fermer]');W(a)
    a.click('#ncl span');T('le texte coche aussi',a.is_checked('#nc1') and not vis(a,'#nce'));a.click('#nb');a.wait_for_selector('#in',state='visible');T('accord gardé, pas classé',un("select accord_texte||' '||classe from prive.membres where identifiant='gerard' and accord is not null")=='1 false');a.click('#inb');W(a,900);T('entre sans autre question',vis(a,'#nav') and not vis(a,'#od'))
    # mot de passe oublié : pas de case
    m=sql("select prive.nouveau_lien('mdp','Gérard',null,(select id from prive.membres where identifiant='gerard'),null)").stdout.strip();x=tel(b,'x',user_agent=IPH);x.goto(U+'#invitation='+m);x.wait_for_selector('#nz',state='visible');W(x);T('mot de passe : pas de case',not vis(x,'#nr') and vis(x,'#nb'));x.close()
    # comptes d'avant : la question avant tout le reste
    sql("update prive.membres set accord=null,accord_texte=null where identifiant in('pierre','karim','monique','lucie')")
    k=tel(b,'k',user_agent=IPH,guide=True);k.goto(U);k.fill('#lu','karim');k.fill('#lp',MP);k.click('#lb');k.wait_for_selector('#od',state='visible');W(k);t=tx(k,'#od');T('question posée','Bonjour Karim' in t and 'Mme Exemple' in t and 'Oui' in t and 'Non' in t and not vis(k,'#app') and k.locator('#gd[open]').count()==0,t);k.screenshot(path='s-v-3.png',full_page=True)
    T('même taille oui et non',k.evaluate("[ody.offsetHeight==odn.offsetHeight,ody.offsetWidth==odn.offsetWidth].every(Boolean)"));k.reload();W(k,1200);T('toujours là',vis(k,'#od') and not vis(k,'#app'))
    k.click('#od [data-vd]');W(k);T('détail depuis la question',vis(k,'#vd [data-md]') and vis(k,'#vd [data-px]'));k.click('#vd [data-md]');W(k,900);T('voir avant d’accepter','Accord pas encore donné' in tx(k,'#mdc') and 'Karim' in tx(k,'#mdc'),tx(k,'#mdc'));k.click('#md [data-fermer]');W(k)
    T('classement demandé à part',not k.is_checked('#odc'));k.click('#od .case span >> nth=0');k.click('#ody');k.wait_for_selector('#gd[open]');T('classé',un("select classe from prive.membres where identifiant='karim'")=='t');T('accepté : l’appli puis la visite',vis(k,'#nav') and not vis(k,'#od') and un("select accord is not null from prive.membres where identifiant='karim'")=='t');k.click('#gdp');W(k)
    # refuser
    m=tel(b,'m',user_agent=AND);m.goto(U);m.fill('#lu','monique');m.fill('#lp',MP);m.click('#lb');m.wait_for_selector('#od',state='visible');W(m);m.click('#odn');W(m);T('confirmer le refus',vis(m,'#cf') and 'sans votre nom' in tx(m,'#cfs') and 'Monique' in tx(m,'#cfp'),tx(m,'#cf'));m.screenshot(path='s-v-4.png');m.click('#cfn');W(m);T('changer d’avis',vis(m,'#od') and un("select count(*) from prive.membres where identifiant='monique'")=='1')
    m.click('#odn');W(m);m.click('#cfy');W(m,1200);T('parti',vis(m,'#lf') and 'Votre compte est supprimé' in tx(m,'#li') and not vis(m,'#lm') and un("select count(*) from prive.membres where identifiant='monique'")=='0' and 'Monique' not in un("select string_agg(data::text,'') from prive.docs"),tx(m,'#auth'));T('téléphone vidé',m.evaluate("['affsess','affmoi','affbase','affpush'].every(k=>!localStorage.getItem(k))"))
    # en attente d'accord d'un administrateur : même question d'abord
    # administrateur : voit qui n'a pas encore répondu
    z=tel(b,'z',user_agent=IPH);z.goto(U);z.fill('#lu','pierre');z.fill('#lp',MP);z.click('#lb');z.wait_for_selector('#od',state='visible');z.click('#odn');W(z);z.click('#cfy');W(z,900);T('seul administrateur : expliqué','seul administrateur' in tx(z,'#tt') and vis(z,'#od'),tx(z,'#tt'));z.click('#ody');z.wait_for_selector('#nav',state='visible');W(z,900)
    nav(z,'plus');z.screenshot(path='s-v-5.png');z.click('#v-plus [data-v=comptes]');W(z,900);t=tx(z,'#al');T('Comptes : qui manque',t.count("N’a pas encore donné son accord")==1 and 'Lucie' in t,t);z.click('#al [data-gm]:has-text("Karim")');W(z);T('date de l’accord','Accord donné le' in tx(z,'#gmp'),tx(z,'#gmp'));z.click('#gm [data-fermer]');W(z)
    # la page, depuis Plus et depuis Mon compte ; voir, copier
    nav(k,'carte');nav(k,'plus');k.click('#v-plus [data-vd]');W(k);k.screenshot(path='s-v-6.png');t=tx(k,'#vdc');T('page complète',all(w in t for w in('Mme Exemple','article 9 du RGPD','Supabase','Render','Anthropic','IGN','FOSSGIS','CNIL','un mois','28 décembre 2026')),t);T('liens',k.get_attribute('#vdc a[href^=mailto]','href')=='mailto:contact@exemple.fr' and sansdeb(k))
    k.click('#vd [data-md]');W(k,900);t=tx(k,'#mdc');T('mes données','Rassemblement national' in t and 'Lardy' in t and 'Nom : Karim' in t and 'adresse internet' in t and 'René' not in t,t);k.screenshot(path='s-v-7.png');k.click('#mdb');W(k);c=k.evaluate('navigator.clipboard.readText()');T('copie',c.startswith("Ce que l'appli garde sur moi") and '- Nom : Karim' in N(c) and 'Rassemblement' in c,c);k.keyboard.press('Escape');W(k)
    k.click('#v-plus .profil');W(k);k.screenshot(path='s-v-8.png');k.click('#ac [data-vd]');W(k);T('depuis Mon compte',vis(k,'#vd') and not vis(k,'#ac'));k.keyboard.press('Escape');W(k)
    # entrer et sortir du classement
    entre(z,'pierre') if not vis(z,'#nav') else None;nav(z,'plus');z.click('#v-plus [data-v=classement]');W(z);T('pas classé',"Vous n'y êtes pas" in tx(z,'#cl') and 'M. Consigny' not in (tx(z,'#cl .cla') if vis(z,'#cl .cla') else ''),tx(z,'#cl'));z.locator('#clo').scroll_into_view_if_needed();z.screenshot(path='s-v-12.png');z.click('#clo');W(z,1200);T('entré',z.is_checked('#clo') and 'M. Consigny (vous)' in tx(z,'#cl .cla') and 'Vous êtes dans' in tx(z,'#tt'),tx(z,'#cl'))
    z.click('#clo');W(z);T('confirmer la sortie',vis(z,'#cf') and z.is_checked('#clo'));z.click('#cfn');W(z);T('annulé',un("select classe from prive.membres where identifiant='pierre'")=='t');z.click('#clo');W(z);z.click('#cfy');W(z,1200);T('sorti',not z.is_checked('#clo') and un("select classe from prive.membres where identifiant='pierre'")=='f' and "n'êtes plus" in tx(z,'#tt'),tx(z,'#cl'))
    # classement identique avant et après l'effacement des noms
    J=864e5;now=time.time()*1000;sql("insert into prive.docs(chemin,data) values('panels/m-lardy-9','%s') on conflict(chemin) do update set data=excluded.data"%json.dumps({'h':[{'p':'Rassemblement national','at':int(now-d*J),'by':ids['Karim'],'n':'Karim'} for d in(1,17,18,50)]}))
    def cla(g):
        g.reload();W(g,1500);nav(g,'plus');g.click('#v-plus [data-v=classement]');W(g);r=[]
        for q in('mois','avant','tout'):g.click(f'[data-per={q}]');W(g,250);r.append(tx(g,'#cl .cla') if vis(g,'#cl .cla') else '')
        return r
    av=cla(k);x=sql("select prive.menage()");T('ménage',x.returncode==0,x.stderr);ap=cla(k);T('classement inchangé',av==ap and 'Karim' in ap[2],(av,ap));T('noms partis',un("select count(*) from prive.docs d, jsonb_array_elements(d.data->'h') x where chemin='panels/m-lardy-9' and x?'n'")=='1')
    nav(k,'liste');k.fill('#q','bourg');W(k);
    k.fill('#q','');nav(k,'aide');T('aide','Vos données et votre compte' in tx(k,'#ai'));k.click('[data-o="Vos données et votre compte"] summary');W(k);T('aide lisible','deux semaines' in tx(k,'[data-o="Vos données et votre compte"]'));k.screenshot(path='s-v-9.png')
    # supprimer depuis la page
    nav(k,'plus');k.click('#v-plus [data-vd]');W(k);k.click('#vd [data-px]');W(k);k.click('#cfy');W(k,1200);T('supprimé',vis(k,'#lf') and 'supprimé' in tx(k,'#li') and un("select count(*) from prive.membres where identifiant='karim'")=='0')
    # petit écran, texte très grand
    s=tel(b,'s',320,568,user_agent=AND);s.goto(U);s.evaluate("localStorage.afftaille='\"tg\"'");s.reload();s.fill('#lu','lucie');s.fill('#lp',MP);s.click('#lb');s.wait_for_selector('#od',state='visible');W(s);T('petit écran',sansdeb(s));s.screenshot(path='s-v-10.png',full_page=True);s.click('#ody');s.wait_for_selector('#nav',state='visible');W(s,900);nav(s,'plus');s.click('#v-plus [data-vd]');W(s);T('petit écran : page',sansdeb(s));s.screenshot(path='s-v-11.png')
    b.close()
T('aucune erreur',not er,er[:3]);print('t21',sum(R),'ok',len(R)-sum(R),'échecs')
