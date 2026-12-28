# Lien de groupe : plusieurs inscriptions, aucun droit avant l'accord d'un administrateur, administrateurs prévenus.
import os,json,threading,re
from api import *
import api
ok=ko=0
def T(n,c,x=''):
    global ok,ko
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true; truncate prive.alertes, net.appels")
MP='essai-local-solide-42';J={}
def compte(nom,role,i):
    j=sql(f"select prive.nouveau_lien('compte','{nom}','{role}',null,null)").stdout.strip();s,_=fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':MP});assert s==200;J[i]=login(i,MP)[1]['access_token']
for n,r,i in(('Pierre','admin','pierre'),('René','responsable','rene'),('Karim','colleur','karim'),('Lucie','lecteur','lucie')):compte(n,r,i)
R=lambda i,f,a={}:rpc(f,a,J[i]);X='00000000-0000-0000-0000-000000000000'
membre=lambda i:next((m for m in R('pierre','app_comptes')[1]['membres'] if m['identifiant']==i),None)
for i in('rene','karim','lucie'):T('lien réservé aux administrateurs '+i,R(i,'app_groupe')[0]==403)
T('lien fermé aux inconnus',rpc('app_groupe')[0] in(401,403,404))
s,j=R('pierre','app_groupe');T('lien',s==200 and re.fullmatch('[0-9a-f]{48}',j),(s,j));T('toujours le même',R('pierre','app_groupe')[1]==j)
s,c=R('pierre','app_comptes');T('lien hors de la liste',c['invitations']==[] and c['groupe'] and j not in json.dumps(c),c)
s,d=fn({'action':'verifier','jeton':j});T('vérifier',s==200 and d['type']=='groupe' and d['role'] is None,(s,d))
# inscriptions
for n in('','  ','A'):T('nom demandé '+repr(n),fn({'action':'accepter','jeton':j,'identifiant':'sansnom','mdp':MP,'nom':n})[0]==400)
T('nom absent',fn({'action':'accepter','jeton':j,'identifiant':'sansnom','mdp':MP})[0]==400);T('nom trop long',fn({'action':'accepter','jeton':j,'identifiant':'sansnom','mdp':MP,'nom':'x'*61})[0]==400)
T('mot de passe faible',fn({'action':'accepter','jeton':j,'identifiant':'court','mdp':'court','nom':'Court'})[0]==400)
# personne ne choisit son rôle : tout ce qui est envoyé en plus est ignoré
s,d=fn({'action':'accepter','jeton':j,'identifiant':'gerard','mdp':MP,'nom':'  Gérard   <b>Petit</b> ','role':'admin','type':'compte','actif':True});T('inscription',s==200 and d=={'identifiant':'gerard'},(s,d))
m=membre('gerard');T('sans droit',m and m['role']=='attente' and m['nom']=='Gérard <b>Petit</b>',m)
T('identifiant pris',fn({'action':'accepter','jeton':j,'identifiant':'gerard','mdp':MP,'nom':'Autre'})[0]==409)
Z=[];th=[threading.Thread(target=lambda k:Z.append(fn({'action':'accepter','jeton':j,'identifiant':f'ami{k}','mdp':MP,'nom':f'Ami {k}'})[0]),args=(k,)) for k in range(8)];[t.start() for t in th];[t.join() for t in th];T('huit personnes en même temps',Z==[200]*8,Z)
Z=[];th=[threading.Thread(target=lambda k:Z.append(fn({'action':'accepter','jeton':j,'identifiant':'jumeau','mdp':MP,'nom':f'Jumeau {k}'})[0]),args=(k,)) for k in range(4)];[t.start() for t in th];[t.join() for t in th];T('un seul par identifiant',sorted(Z)==[200,409,409,409],Z)
T('rien ne traîne',sql("select count(*) from prive.invitations where role='attente' and utilisee is null").stdout.strip()=='0');T('autant de comptes que de membres',sql("select (select count(*) from auth.users)=(select count(*) from prive.membres)").stdout.strip()=='t')
# en attente : se connecter, voir son nom, rien d'autre
sql("insert into prive.docs(chemin,data) values('panels/m-lardy-1','{\"note\":\"secret\"}'),('remarques/r-1','{\"t\":\"secret\",\"id\":\"m-lardy-1\"}')")
s,t=login('gerard',MP);T('connexion',s==200);J['gerard']=t['access_token'];s,z=R('gerard','app_lire');T('ne lit que son nom',s==200 and set(z)=={'moi','docs','resp'} and z['docs']=={} and z['moi']['role']=='attente',z)
F=[l.split('|') for l in sql("select p.proname, coalesce(array_to_string(p.proargnames,','),''), coalesce(array_to_string(p.proargtypes::regtype[],','),'') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'app_%' and p.proname not in ('app_lire','app_accord','app_mes_donnees','app_partir') order by 1").stdout.strip().split('\n')]
V={'text':'x','uuid':X,'boolean':True,'bigint':1,'jsonb':{},'text[]':[],'integer':1};T('fonctions trouvées',len(F)>=22,len(F))
for f,a,ty in F:
    arg=dict(zip([x for x in a.split(',') if x],[V.get(x) for x in ty.split(',') if x]))
    s,z=R('gerard',f,arg);T('attente refusée : '+f,s==403,(s,z,arg))
for tb in('membres','docs','base','invitations'):T('table fermée '+tb,req('GET','/rest/v1/'+tb,None,J['gerard'])[0]>=400)
for i in('rene','karim','lucie'):T('droits réservés aux administrateurs '+i,R(i,'app_membre',{'membre':m['id'],'role':'colleur','actif':True})[0]==403)
T('compte des demandes',R('pierre','app_lire')[1]['demandes']==10 and R('karim','app_lire')[1].get('demandes') is None,R('pierre','app_lire')[1]['demandes'])
T('on ne remet pas en attente',R('pierre','app_membre',{'membre':X,'role':'attente','actif':True})[0]==400);T('pas de lien personnel en attente',R('pierre','app_inviter',{'nom':'z','role':'attente'})[0]==400)
T('accepter',R('pierre','app_membre',{'membre':m['id'],'role':'colleur','actif':True})[0]==204);s,z=R('gerard','app_lire');T('il entre',z['moi']['role']=='colleur' and 'panels/m-lardy-1' in z['docs'] and 'base' in z,z)
T('il ne change pas ses droits',R('gerard','app_membre',{'membre':m['id'],'role':'admin','actif':True})[0]==403);T('ni avec le lien',fn({'action':'accepter','jeton':j,'identifiant':'gerard','mdp':'nouveau-secret-99','nom':'Gérard'})[0]==409 and login('gerard',MP)[0]==200)
a=membre('ami0');T('refuser',R('pierre','app_supprimer_membre',{'membre':a['id']})[0]==204 and membre('ami0') is None and login('ami0',MP)[0]==400)
# limite, annulation, fin
subprocess.run(['psql','-h','127.0.0.1','-p','5544','-U','supabase_admin','-d','postgres','-qc',"set session_replication_role=replica; insert into prive.membres(id,nom,identifiant,role) select gen_random_uuid(),'Plein','plein'||g,'attente' from generate_series(1,40) g"],check=True)
T('quarante au plus',membre('plein1') and fn({'action':'accepter','jeton':j,'identifiant':'trop','mdp':MP,'nom':'De trop'})[0]==409);sql("delete from prive.membres where identifiant like 'plein%'")
g=R('pierre','app_comptes')[1]['groupe'];T('annuler',R('pierre','app_annuler',{'invitation':g['id']})[0]==204 and fn({'action':'verifier','jeton':j})[0]==410 and fn({'action':'accepter','jeton':j,'identifiant':'tard','mdp':MP,'nom':'Tard'})[0]==410)
T('les inscrits restent',membre('ami1')['role']=='attente');s,k=R('pierre','app_groupe');T('nouveau lien',s==200 and k!=j);sql("update prive.invitations set expire=now()-interval '1 s' where type='groupe'");T('expiré',fn({'action':'verifier','jeton':k})[0]==410);s,k=R('pierre','app_groupe');T('remplacé',fn({'action':'verifier','jeton':k})[0]==200 and sql("select count(*) from prive.invitations where type='groupe'").stdout.strip()=='1')
# les administrateurs qui ont activé les alertes sont prévenus, eux seuls
n=lambda:int(sql("select count(*) from prive.alertes where type='demande'").stdout);T('personne à prévenir',n()==0)
CL={'p256dh':'A'*87,'auth':'B'*22}
for i in('pierre','karim'):T('téléphone '+i,R(i,'app_alertes_appareil',{'adresse':'https://web.push.apple.com/'+i,**CL})[0] in(200,204))
sql("truncate net.appels");fn({'action':'accepter','jeton':k,'identifiant':'nadia','mdp':MP,'nom':'Nadia'});T('demande notée',n()==1 and sql('select count(*) from net.appels').stdout.strip()=='1')
z=json.loads(sql('select public.srv_alertes()').stdout);T('administrateur seul',[(a['type'],a['par'],[t['a'] for t in a['appareils']]) for a in z['alertes']]==[('demande','Nadia',['https://web.push.apple.com/pierre'])],z)
fn({'action':'accepter','jeton':k,'identifiant':'paul','mdp':MP,'nom':'Paul'});R('pierre','app_membre',{'membre':membre('paul')['id'],'role':'lecteur','actif':True});T('déjà répondu : rien',json.loads(sql('select public.srv_alertes()').stdout)['alertes']==[])
# le lien personnel marche comme avant
s,p=R('pierre','app_inviter',{'nom':'Seul','role':'colleur'});T('lien personnel',fn({'action':'accepter','jeton':p,'identifiant':'seul','mdp':MP,'nom':'Autre nom','role':'admin'})[0]==200 and membre('seul')['role']=='colleur' and membre('seul')['nom']=='Seul');T('une seule fois',fn({'action':'accepter','jeton':p,'identifiant':'seul2','mdp':MP})[0]==410)
s,p=R('pierre','app_reinit',{'membre':membre('seul')['id']});T('mot de passe',fn({'action':'accepter','jeton':p,'mdp':'nouveau-secret-99'})[0]==200 and login('seul','nouveau-secret-99')[0]==200)
print(ok,'ok',ko,'échecs')
