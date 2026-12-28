# Vérifie les droits côté serveur, en vrai (GoTrue + PostgREST + SQL + fonction).
import json,subprocess,urllib.request,urllib.error,time,threading
G='http://127.0.0.1:5400';PK='sb_publishable_local'
def req(m,p,b=None,t=None,key=PK):
    h={'Content-Type':'application/json'}
    if key:h['apikey']=key
    if t:h['Authorization']='Bearer '+t
    r=urllib.request.Request(G+p,method=m,headers=h,data=None if b is None else json.dumps(b).encode())
    try:
        with urllib.request.urlopen(r) as x:s,d=x.status,x.read()
    except urllib.error.HTTPError as e:s,d=e.code,e.read()
    try:d=json.loads(d) if d else None
    except Exception:d=d.decode()
    return s,d
def sql(q):return subprocess.run(['psql','-h','127.0.0.1','-p','5544','-U','postgres','-d','postgres','-Atc',q],capture_output=True,text=True)
rpc=lambda f,a={},t=None:req('POST','/rest/v1/rpc/'+f,a,t)
fn=lambda b:req('POST','/functions/v1/comptes',{'accord':1,'classement':True,**b}) # les deux cases cochées à l'inscription
def login(i,p):return req('POST','/auth/v1/token?grant_type=password',{'email':i+'@panneau-affichage.invalid','password':p})
ok=ko=0
def T(n,c,x=''):
    global ok,ko
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,x)
if __name__=='__main__':
    MP='test-local-%s-77'
    j=sql("select prive.nouveau_lien('compte','Papa','admin',null,null)").stdout.strip()
    T('jeton',len(j)==48,j)
    sql("insert into prive.acces values (encode(sha256(convert_to('vieuxcode','UTF8')),'hex'))")
    T('ancien lien ok',rpc('affichage_lire',{'code':'vieuxcode'})[0]==200)
    T('verif bidon',fn({'action':'verifier','jeton':'0'*48})[0]==410); T('verif mauvais format',fn({'action':'verifier','jeton':'x'})[0]==410)
    s,d=fn({'action':'verifier','jeton':j});T('verif',s==200 and d=={'nom':'Papa','role':'admin','type':'compte','identifiant':None,'resp':{'nom':'Mme Exemple','mail':'contact@exemple.fr'}},(s,d))
    # inscription libre fermée
    s,d=req('POST','/auth/v1/signup',{'email':'pirate@exemple.fr','password':'motlongdetest1'});T('signup ferme',s>=400,(s,d))
    s,d=req('POST','/auth/v1/signup',{'email':'papa@panneau-affichage.invalid','password':'motlongdetest1'});T('signup ferme 2',s>=400,(s,d));T('0 user',sql('select count(*) from auth.users').stdout.strip()=='0')
    for p,why in(('court','court'),('papapapa.12papa','id'),('aaaaaaaaaaaa','repet'),('1234567890','suite'),('é'*40,'long')):
        s,d=fn({'action':'accepter','jeton':j,'identifiant':'papa','mdp':p});T('mdp '+why,s==400,(s,d))
    for i in('A b','é','ab','-abc','x'*31):T('id '+i,fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':MP%'aa'})[0]==400)
    s,d=fn({'action':'accepter','jeton':j,'identifiant':' Papa ','mdp':MP%'pere'});T('mdp contient? non',s==200 and d=={'identifiant':'papa'},(s,d))
    T('jeton usage unique',fn({'action':'accepter','jeton':j,'identifiant':'autre','mdp':MP%'zz'})[0]==410);T('verif apres',fn({'action':'verifier','jeton':j})[0]==410)
    T('mauvais mdp',login('papa','nimporte-quoi')[0]==400);T('ancien lien encore ok',rpc('affichage_lire',{'code':'vieuxcode'})[0]==200)
    s,A=login('papa',MP%'pere');T('login',s==200,(s,A));A=A['access_token']
    s,d=rpc('app_lire',{},A);T('lire',s==200 and d['moi']['role']=='admin' and d['docs']=={},(s,d));uid=d['moi']['id']
    T('ancien lien mort',rpc('affichage_lire',{'code':'vieuxcode'})[0]==401);T('ancien lien ecriture morte',rpc('affichage_ecrire',{'code':'vieuxcode','chemin':'posters/a','data':{'name':'x'}})[0]==401)
    tok={'admin':A};ids={'admin':uid}
    for r in('responsable','colleur','lecteur'):
        s,j=rpc('app_inviter',{'nom':'M. '+r,'role':r},A);T('inviter',s==200 and len(j)==48,(s,j))
        T('pris',fn({'action':'accepter','jeton':j,'identifiant':'papa','mdp':MP%'qq'})[0]==409)
        s,d=fn({'action':'accepter','jeton':j,'identifiant':r+'1','mdp':MP%'qq'});T('accepter '+r,s==200,(s,d))
        tok[r]=login(r+'1',MP%'qq')[1]['access_token'];s,d=rpc('app_lire',{},tok[r]);T('lire '+r,s==200 and d['moi']['role']==r,(s,d));ids[r]=d['moi']['id']
    s,j2=rpc('app_inviter',{'nom':'Colleur B','role':'colleur'},A);fn({'action':'accepter','jeton':j2,'identifiant':'colleur2','mdp':MP%'qq'});tok['c2']=login('colleur2',MP%'qq')[1]['access_token'];ids['c2']=rpc('app_lire',{},tok['c2'])[1]['moi']['id']
    # matrice
    X=sql("select gen_random_uuid()").stdout.strip()
    calls=[('app_lire',{},1),('app_ecrire',{'chemin':'panels/m-lardy-1','data':{'note':'n'}},3),('app_ecrire',{'chemin':'posters/a1','data':{'name':'Affiche A'}},3),('app_ecrire',{'chemin':'mairies/lardy','data':{'s':'sent'}},3),
     ('app_ecrire',{'chemin':'remarques/r-%s','data':{'t':'x','at':1}},2),('app_coller',{'panneau':'m-lardy-2','affiche':'Affiche A','quand':None},2),('app_abimee',{'panneau':'m-lardy-2','oui':True},2),
     ('app_comptes',{},4),('app_inviter',{'nom':'z','role':'lecteur'},4),('app_reinit',{'membre':X},4),('app_annuler',{'invitation':X},4),('app_membre',{'membre':X,'role':'lecteur','actif':True},4),('app_supprimer_membre',{'membre':X},4)]
    for r,n in(('admin',4),('responsable',3),('colleur',2),('lecteur',1)):
        for f,a,m in calls:
            a={k:(v%r if isinstance(v,str) and '%s' in v else v) for k,v in a.items()}
            s,d=rpc(f,a,tok[r]);T(f'{r} {f}',(s!=403 and s!=401)==(n>=m),(s,d))
    for f,a,m in calls:s,d=rpc(f,a);T('anon '+f,s in(401,403),(s,d))
    for f in('srv_invitation','srv_prendre','srv_rendre','srv_finir'):
        a={'jeton':'0'*48};a|={'identifiant':'abc'} if f=='srv_prendre' else {'utilisateur':X} if f=='srv_finir' else {}
        for r in(None,A):s,d=rpc(f,a,r);T('srv '+f,s in(401,403),(s,d))
    for t in('membres','invitations','docs','acces'):T('table '+t,req('GET','/rest/v1/'+t,None,A)[0]>=400)
    T('table prive',subprocess.run(['curl','-s','-H','apikey: x','-H','Accept-Profile: prive','-H','Authorization: Bearer '+A,G+'/rest/v1/membres'],capture_output=True,text=True).stdout.find('PGRST')>0)
    c,re,c2,l=tok['colleur'],tok['responsable'],tok['c2'],tok['lecteur']
    # collages
    T('nom vide',rpc('app_coller',{'panneau':'m-lardy-3','affiche':'  '},c)[0]==400)
    now=int(time.time()*1000)
    s,d=rpc('app_coller',{'panneau':'m-lardy-3','affiche':'Affiche A','quand':now-5000},c);T('coller',s==200 and d['h'][0]['n']=='M. colleur' and d['gone'] is False,(s,d))
    T('futur',rpc('app_coller',{'panneau':'m-lardy-3','affiche':'Affiche A','quand':now+9e6//1},c)[0]==400)
    rpc('app_abimee',{'panneau':'m-lardy-3','oui':True},c);s,d=rpc('app_coller',{'panneau':'m-lardy-3','affiche':'Affiche A','quand':now},c2);T('g',d['h'][0].get('g') is True and len(d['h'])==2 and d['h'][0]['n']=='Colleur B',d)
    T('retirer autre',rpc('app_retirer',{'panneau':'m-lardy-3','quand':now},c)[0]==403)
    s,d=rpc('app_retirer',{'panneau':'m-lardy-3','quand':now},re);T('retirer resp',s==200 and len(d['h'])==1 and d['gone'] is True,(s,d))
    s,d=rpc('app_retirer',{'panneau':'m-lardy-3','quand':now,'remettre':True},re);T('remettre',s==200 and len(d['h'])==2 and d['h'][0]['n']=='Colleur B' and d['gone'] is False and 'hx' not in d,(s,d))
    s,d=rpc('app_retirer',{'panneau':'m-lardy-3','quand':now},c2);T('retirer sien',s==200,(s,d));T('retirer 2x',rpc('app_retirer',{'panneau':'m-lardy-3','quand':now},c2)[0]==409)
    s,d=rpc('app_ecrire',{'chemin':'panels/m-lardy-3','data':{'note':'ok','h':[],'hx':1}},re);T('h protege',len(d['h'])==1 and d['note']=='ok',(s,d))
    s,d=rpc('app_ecrire',{'chemin':'panels/m-lardy-3','data':{'k':'x','kp':'m'}},re);T('suppr garde h',len(d['h'])==1 and d['k']=='x',(s,d));T('coller supprime',rpc('app_coller',{'panneau':'m-lardy-3','affiche':'Affiche A'},c)[0]==409)
    s,d=rpc('app_ecrire',{'chemin':'panels/m-lardy-3','data':{'k':None,'kp':None}},re);T('null efface',s==200 and 'k' not in d,(s,d))
    s,d=rpc('app_ecrire',{'chemin':'panels/m-lardy-3','data':None},re);T('effacer base interdit',s==409,(s,d))
    s,d=rpc('app_ecrire',{'chemin':'panels/p-abc','data':{'c':'Lardy','p':'ici','k':'v'}},re);T('ajout',s==200,(s,d));T('effacer ajout',rpc('app_ecrire',{'chemin':'panels/p-abc','data':None},re)[0]==200)
    # 25 collages simultanés sur le même panneau : aucun perdu
    th=[threading.Thread(target=rpc,args=('app_coller',{'panneau':'m-lardy-9','affiche':'Affiche A','quand':now-i*1000},(c,c2,re)[i%3])) for i in range(25)];[t.start() for t in th];[t.join() for t in th]
    d=rpc('app_lire',{},l)[1]['docs']['panels/m-lardy-9'];T('concurrence',len(d['h'])==25 and [h['at'] for h in d['h']]==sorted([h['at'] for h in d['h']],reverse=True),len(d['h']))
    for i in range(8):rpc('app_coller',{'panneau':'m-lardy-9','affiche':'Affiche A','quand':now+i},c)
    T('max 30',len(rpc('app_lire',{},l)[1]['docs']['panels/m-lardy-9']['h'])==30)
    # remarques
    s,d=rpc('app_ecrire',{'chemin':'remarques/r-1','data':{'t':'a','at':1,'by':uid,'n':'Faux'}},c);T('remarque signée',d['by']==ids['colleur'] and d['n']=='M. colleur',(s,d))
    T('remarque autre',rpc('app_ecrire',{'chemin':'remarques/r-1','data':{'t':'b'}},c2)[0]==403);T('effacer remarque autre',rpc('app_ecrire',{'chemin':'remarques/r-1','data':None},c2)[0]==403)
    s,d=rpc('app_ecrire',{'chemin':'remarques/r-1','data':{'t':'a','ok':True}},re);T('resp garde auteur',d['by']==ids['colleur'],(s,d))
    # comptes
    T('soi-même',rpc('app_membre',{'membre':uid,'role':'lecteur','actif':True},A)[0]==409);T('soi suppr',rpc('app_supprimer_membre',{'membre':uid},A)[0]==409)
    T('desactiver',rpc('app_membre',{'membre':ids['c2'],'role':'colleur','actif':False},A)[0]==204);T('desactivé dehors',rpc('app_lire',{},c2)[0]==401)
    s,d=login('colleur2',MP%'qq');T('desactivé relogin sans droit',s!=200 or rpc('app_lire',{},d['access_token'])[0]==401,(s))
    rpc('app_membre',{'membre':ids['c2'],'role':'colleur','actif':True},A);t=login('colleur2',MP%'qq')[1]['access_token'];T('reactivé',rpc('app_lire',{},t)[0]==200)
    T('changer role',rpc('app_membre',{'membre':ids['lecteur'],'role':'responsable','actif':True},A)[0]==204);T('role effectif',rpc('app_ecrire',{'chemin':'mairies/a','data':{'s':'x'}},l)[0]==200)
    s,j=rpc('app_reinit',{'membre':ids['c2']},A);s,d=fn({'action':'verifier','jeton':j});T('verif mdp',d['type']=='mdp' and d['identifiant']=='colleur2',(s,d))
    s,d=fn({'action':'accepter','jeton':j,'mdp':'nouveau-test-88'});T('reinit',s==200 and d['identifiant']=='colleur2',(s,d));T('ancienne session fermée',rpc('app_lire',{},t)[0]==401);T('ancien mdp',login('colleur2',MP%'qq')[0]==400);T('nouveau mdp',login('colleur2','nouveau-test-88')[0]==200)
    s,j=rpc('app_inviter',{'nom':'Annulé','role':'colleur'},A);i=[x for x in rpc('app_comptes',{},A)[1]['invitations'] if x['nom']=='Annulé'][0]['id'];rpc('app_annuler',{'invitation':i},A);T('annulée',fn({'action':'verifier','jeton':j})[0]==410)
    s,j=rpc('app_inviter',{'nom':'Vieux','role':'colleur'},A);sql("update prive.invitations set expire=now()-interval '1 s' where nom='Vieux'");T('expirée',fn({'action':'accepter','jeton':j,'identifiant':'vieux','mdp':MP%'qq'})[0]==410)
    # double acceptation simultanée
    s,j=rpc('app_inviter',{'nom':'Double','role':'colleur'},A);R=[];th=[threading.Thread(target=lambda k:R.append(fn({'action':'accepter','jeton':j,'identifiant':'dbl%d'%k,'mdp':MP%'qq'})[0]),args=(k,)) for k in range(4)];[t.start() for t in th];[t.join() for t in th];T('un seul',R.count(200)==1 and sql("select count(*) from prive.membres where identifiant like 'dbl%'").stdout.strip()=='1',R)
    T('users=membres',sql('select (select count(*) from auth.users)=(select count(*) from prive.membres)').stdout.strip()=='t')
    rpc('app_ecrire',{'chemin':'remarques/r-1','data':{'t':'a'}},re)
    T('suppr',rpc('app_supprimer_membre',{'membre':ids['colleur']},A)[0]==204);T('nom effacé',sql("select count(*) from prive.docs where data::text like '%M. colleur%' or data::text like '%"+ids['colleur']+"%'").stdout.strip()=='0');T('collages gardés',len(rpc('app_lire',{},A)[1]['docs']['panels/m-lardy-9']['h'])==30);T('supprimé dehors',rpc('app_lire',{},c)[0]==401 and login('colleur1',MP%'qq')[0]==400)
    T('identifiant libéré',(lambda j:fn({'action':'accepter','jeton':j,'identifiant':'colleur1','mdp':MP%'qq'})[0])(rpc('app_inviter',{'nom':'Neuf','role':'colleur'},A)[1])==200)
    # une session d'un utilisateur sans fiche membre ne lit rien
    print(ok,'ok',ko,'échecs')
