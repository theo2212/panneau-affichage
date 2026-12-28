# RGPD, côté serveur : accord obligatoire, voir ses données, partir, ménage de nuit (noms, points, messages, comptes, liens).
from api import *
import api,datetime
MP='essai-local-solide-42';J={};I={}
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true; truncate prive.alertes")
for n,r,i in(('Pierre','admin','pierre'),('Ana','admin','ana'),('Karim','colleur','karim'),('Monique','colleur','monique'),('Lucie','lecteur','lucie'),('Attente','attente','attend')):
    j=sql(f"select prive.nouveau_lien('compte','{n}','{r}',null,null)").stdout.strip();s,_=fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':MP});assert s==200,_
    J[i]=login(i,MP)[1]['access_token'];I[i]=sql(f"select id from prive.membres where identifiant='{i}'").stdout.strip()
R=lambda q,f,a={}:rpc(f,a,J[q]);un=lambda q:sql(q).stdout.strip()
# ---- accord à l'inscription
T('daté',un("select count(*) from prive.membres where accord>now()-interval '1 minute' and accord_texte=1")=='6')
j=sql("select prive.nouveau_lien('compte','Sans','colleur',null,null)").stdout.strip()
for v in(None,True,'1',0,2,1.5):
    s,d=fn({'action':'accepter','jeton':j,'identifiant':'sans','mdp':MP,'accord':v});T(f'refus {v!r}',s==400 and ('accord' in d['message']),(s,d))
T('aucune trace',un("select count(*) from auth.users where email like 'sans@%'")=='0' and un("select count(*) from prive.membres where identifiant='sans'")=='0')
T('lien intact',fn({'action':'accepter','jeton':j,'identifiant':'sans','mdp':MP})[0]==200)
s,d=fn({'action':'verifier','jeton':'0'*48});T('responsable caché sans lien',s==410 and 'Exemple' not in str(d));T('anonyme',all(rpc(f,a)[0] in(401,403) for f,a in(('app_accord',{'texte':1}),('app_mes_donnees',{}),('app_partir',{}))))
s,g=R('pierre','app_groupe');T('lien de groupe : responsable',fn({'action':'verifier','jeton':g})[1]['resp']=={'nom':'Mme Exemple','mail':'contact@exemple.fr'})
s,m=R('pierre','app_reinit',{'membre':I['lucie']});T('mot de passe : sans case',fn({'action':'accepter','jeton':m,'mdp':'un-autre-secret-88','accord':None})[0]==200);J['lucie']=login('lucie','un-autre-secret-88')[1]['access_token'];T('accord gardé',un("select accord is not null from prive.membres where identifiant='lucie'")=='t')
# ---- comptes d'avant : tout est refusé tant que l'accord manque
sql("update prive.membres set accord=null,accord_texte=null where identifiant in('karim','attend','ana')")
s,z=R('karim','app_lire');T('demandé',s==200 and z['moi']['accord'] is False and z['resp']['nom']=='Mme Exemple',z);T('déjà donné',R('pierre','app_lire')[1]['moi']['accord'] is True)
for f,a in(('app_coller',{'panneau':'m-lardy-1','affiche':'X'}),('app_abimee',{'panneau':'m-lardy-1','oui':True}),('app_couvrir',{'panneau':'m-lardy-1','affiche':'X'}),('app_vider',{'panneau':'m-lardy-1'}),('app_remarque',{'remarque':None,'texte':'x'}),('app_alertes',{}),('app_alertes_villes',{'villes':['egly']}),('app_images',{'ids':[]}),('app_classement',{'oui':True}),('app_ecrire',{'chemin':'remarques/r-1','data':{'t':'x'}})):
    s,d=R('karim',f,a);T('sans accord '+f,s==403 and 'rouvrez-la' in d['message'],(s,d))
for f,a in(('app_comptes',{}),('app_groupe',{}),('app_inviter',{'nom':'x','role':'admin'}),('app_supprimer_membre',{'membre':I['karim']})):T('admin sans accord '+f,R('ana',f,a)[0]==403)
c={x['identifiant']:x for x in R('pierre','app_comptes')[1]['membres']};T('visible dans Comptes',c['karim']['accord'] is None and c['pierre']['accord'])
for v in(None,0,2):T(f'mauvais texte {v}',R('karim','app_accord',{'texte':v})[0]==400)
T('sans rien dire : pas classé',R('karim','app_accord',{'texte':1})[0]==204 and un("select classe from prive.membres where identifiant='karim'")=='f' and I['karim'] not in R('karim','app_lire')[1]['classes']);T('accepte',R('karim','app_accord',{'texte':1,'classement':True})[0]==204 and I['karim'] in R('karim','app_lire')[1]['classes'] and R('karim','app_lire')[1]['moi']['accord'] is True and R('karim','app_coller',{'panneau':'m-lardy-1','affiche':'Affiche A'})[0]==200)
s,z=R('attend','app_lire');T('en attente : rien',z['moi']['accord'] is False and z['docs']=={} and 'points' not in z and 'base' not in z,z);T('en attente accepte',R('attend','app_accord',{'texte':1})[0]==204 and R('attend','app_coller',{'panneau':'m-lardy-1','affiche':'A'})[0]==403)
R('ana','app_accord',{'texte':1})
# ---- voir ses données : les siennes, et rien d'autre
R('karim','app_remarque',{'remarque':None,'texte':'Mon message','infos':{'c':{'tel':'iPhone'}}});R('monique','app_coller',{'panneau':'m-lardy-2','affiche':'Affiche B'});R('monique','app_remarque',{'remarque':None,'texte':'Secret de Monique'})
R('karim','app_alertes_villes',{'villes':['egly','lardy']});sql(f"insert into prive.alertes(type,panneau,ville,lieu,par,par_nom) values('arrachee','m-lardy-1','Lardy','ici','{I['karim']}','Karim')")
s,z=R('karim','app_mes_donnees');T('mes données',s==200 and z['compte']['nom']=='Karim' and [x['p'] for x in z['collages']]==['Affiche A'] and z['collages'][0]['ville']=='Lardy' and z['collages'][0]['lieu'] and [x['t'] for x in z['messages']]==['Mon message'] and z['messages'][0]['c']=={'tel':'iPhone'} and z['villes']==['egly','lardy'] and len(z['signalements'])==1 and len(z['connexions'])>=1,z)
T('pas celles des autres','Monique' not in json.dumps(z) and 'Affiche B' not in json.dumps(z) and 'refresh' not in json.dumps(z) and '@panneau' not in json.dumps(z))
T('en attente aussi',R('attend','app_mes_donnees')[0]==200)
# réponse dans la conversation d'un autre : comptée aussi
i=un(f"select split_part(chemin,'/',2) from prive.docs where chemin like 'remarques/%' and data->>'by'='{I['karim']}'");R('pierre','app_remarque',{'remarque':i,'texte':'Bien reçu'});T('réponse',[x['t'] for x in R('pierre','app_mes_donnees')[1]['messages']]==['Bien reçu'])
v=json.loads(un("select jsonb_agg(to_jsonb(r)) from prive.remarques_ouvertes r"));T('l’assistant ne voit pas les noms',len(v)==2 and not any(n in json.dumps(v,ensure_ascii=False) for n in('"Karim"','"Monique"','"Pierre"',I['karim'],I['pierre'])) and {x['auteur'] for x in v}=={'colleur'} and [x for x in v if x['suite']][0]['suite'][0]['de']=='un responsable',v)
# ---- ménage
H=3600000;now=int(time.time()*1000);A=lambda j,h=12:int(datetime.datetime.combine(datetime.date.today()-datetime.timedelta(days=j),datetime.time(h)).timestamp()*1000)
def poser(p,L,**k):sql("insert into prive.docs(chemin,data) values('panels/%s','%s') on conflict(chemin) do update set data=excluded.data"%(p,json.dumps({'h':L,**k})))
E=lambda q,at,**k:{'p':'X','at':at,'by':I[q],'n':q.title(),**k}
poser('m-lardy-1',[E('karim',A(3)),E('karim',A(13)),E('karim',A(14)),E('karim',A(15,18)),E('karim',A(15,9)),E('monique',A(15)),E('karim',A(40))])
poser('m-lardy-2',[E('karim',A(15)),E('monique',A(20),r=A(20)+2*H),E('monique',A(21),r=A(18)),{'p':'X','at':A(30)}],gone=False,hx={'e':E('karim',A(16)),'gone':False})
poser('m-lardy-3',[E('monique',A(2))],hx={'e':E('karim',A(1)),'gone':False},note='n')
avant=un("select md5(string_agg(chemin||coalesce(data->>'gone','')||coalesce(data->>'note',''),'' order by chemin)) from prive.docs where chemin like 'panels/%'")
def attendu(q,js):
    M={}
    for j in js:m=(datetime.date.today()-datetime.timedelta(days=j)).strftime('%Y-%m');M[m]=M.get(m,0)+1
    return M
pts=lambda:{(a,b):int(c) for a,b,c in(l.split('|') for l in un("select m.identifiant,p.mois,p.k from prive.points p join prive.membres m on m.id=p.membre").splitlines())}
x=sql("select prive.menage()");T('ménage',x.returncode==0,x.stderr)
d=json.loads(un("select jsonb_object_agg(chemin,data) from prive.docs where chemin like 'panels/%'"));n=[('n' in e,'by' in e) for e in d['panels/m-lardy-1']['h']];T('noms : 14 jours gardés, puis effacés',n==[(True,True)]*3+[(False,False)]*4,n);T('collages gardés',[e['at'] for e in d['panels/m-lardy-1']['h']]==[A(3),A(13),A(14),A(15,18),A(15,9),A(15),A(40)] and len(d['panels/m-lardy-2']['h'])==4 and all('by' not in e for e in d['panels/m-lardy-2']['h']))
T('vieux retrait effacé','hx' not in d['panels/m-lardy-2'] and 'hx' in d['panels/m-lardy-3'] and d['panels/m-lardy-3']['note']=='n')
P=pts();T('points karim',{m:k for (q,m),k in P.items() if q=='karim'}==attendu('karim',[15,40,15]),P);T('points monique : retiré le jour même ne compte pas',{m:k for (q,m),k in P.items() if q=='monique'}==attendu('monique',[15,21]),P)
sql("select prive.menage()");T('deuxième passage : rien ne double',pts()==P)
poser('m-lardy-4',[E('karim',A(15))]);sql("select prive.menage()");T('ajout le lendemain',sum(k for (q,m),k in pts().items() if q=='karim')==4)
s,z=R('lucie','app_lire');T('classement transmis',{(p['n'],p['m'],p['k']) for p in z['points']}=={({'karim':'Karim','monique':'Monique'}[q],m,k) for (q,m),k in pts().items()} and all(p['d']<now for p in z['points']),z['points'])
# le classement est un choix à part
T('sortir du classement',R('monique','app_classement',{'oui':False})[0]==204 and not any(q=='monique' for q,m in pts()) and I['monique'] not in R('lucie','app_lire')[1]['classes'] and R('monique','app_lire')[0]==200);poser('m-lardy-5',[E('monique',A(15))]);sql("select prive.menage()")
T('non classée : nom effacé, aucun point',not any(q=='monique' for q,m in pts()) and 'Monique' not in un("select data::text from prive.docs where chemin='panels/m-lardy-5'"));T('revenir',R('monique','app_classement',{'oui':True})[0]==204 and I['monique'] in R('lucie','app_lire')[1]['classes']);T('en attente : refusé',R('attend','app_classement',{'oui':True})[0]==403)
j2=sql("select prive.nouveau_lien('compte','Timide','colleur',null,null)").stdout.strip()
T('case facultative non cochée',fn({'action':'accepter','jeton':j2,'identifiant':'timide','mdp':MP,'classement':None})[0]==200 and un("select classe from prive.membres where identifiant='timide'")=='f');sql("delete from auth.users where email like 'timide@%'")
# messages, alertes, liens
sql("update prive.docs set data=data||jsonb_build_object('at',%d,'f',jsonb_build_array(jsonb_build_object('t','r','at',%d))) where chemin like 'remarques/%%' and data->>'t'='Mon message'"%(A(400),A(100)));sql("update prive.docs set data=data||jsonb_build_object('at',%d) where chemin like 'remarques/%%' and data->>'t'='Secret de Monique'"%A(190))
sql("update prive.alertes set cree=now()-interval '15 days'");sql(f"insert into prive.alertes(type,par,par_nom) values('essai','{I['karim']}','Karim')");R('pierre','app_inviter',{'nom':'Vieux','role':'colleur'});R('pierre','app_inviter',{'nom':'Frais','role':'colleur'});sql("update prive.invitations set expire=now()-interval '1 minute' where nom='Vieux'; update prive.invitations set utilisee=now()-interval '2 days' where nom='Karim'")
sql("select prive.menage()");T('messages',un("select string_agg(data->>'t',',') from prive.docs where chemin like 'remarques/%'")=='Mon message');T('alertes',un("select string_agg(type,',') from prive.alertes")=='essai');k=un("select string_agg(nom,',') from prive.invitations").split(',');T('liens','Vieux' not in k and 'Karim' not in k and 'Frais' in k and 'Groupe' in k,k)
# comptes
sql("update prive.membres set vu=now()-interval '5 months' where identifiant='monique'; update prive.membres set vu=now()-interval '7 months' where identifiant in('lucie','pierre'); update prive.membres set vu=null,cree=now()-interval '7 months' where identifiant='sans'")
sql("update prive.membres set vu=now()-interval '8 months',actif=false where identifiant='karim'");sql("select prive.menage()")
L=set(un("select string_agg(identifiant,',') from prive.membres").split(','));T('six mois',L=={'monique','ana','attend'},L);T('connexion effacée aussi',un("select count(*) from auth.users")=='3' and login('lucie','un-autre-secret-88')[0]==400);T('plus aucun nom','Karim' not in un("select string_agg(data::text,'') from prive.docs") and un("select count(*) from prive.points p left join prive.membres m on m.id=p.membre where m.id is null")=='0' and un("select count(*) from prive.alertes")=='0')
sql("update prive.membres set vu=now()-interval '9 months'");sql("select prive.menage()");T('toujours un administrateur',un("select string_agg(identifiant,',') from prive.membres")=='ana')
# ---- partir
T('seul administrateur',R('ana','app_partir')[0]==409 and un("select count(*) from prive.membres")=='1')
for n,r,i in(('Zoé','admin','zoe'),('Paul','colleur','paul')):
    j=sql(f"select prive.nouveau_lien('compte','{n}','{r}',null,null)").stdout.strip();fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':MP});J[i]=login(i,MP)[1]['access_token'];I[i]=un(f"select id from prive.membres where identifiant='{i}'")
R('paul','app_coller',{'panneau':'m-lardy-5','affiche':'De Paul'});R('paul','app_remarque',{'remarque':None,'texte':'Idée de Paul'});sql(f"insert into prive.points values('{I['paul']}','2026-01',3,1)");sql("update prive.membres set accord=null where identifiant='paul'")
T('partir sans avoir accepté',R('paul','app_partir')[0]==204);w=un("select string_agg(data::text,'') from prive.docs");T('nom parti, travail gardé','De Paul' in w and 'Idée de Paul' in w and '"Paul"' not in w and I['paul'] not in w,w);T('plus de points',un("select count(*) from prive.points where mois='2026-01'")=='0');T('jeton mort',R('paul','app_lire')[0]==401 and login('paul',MP)[0]==400)
T('un administrateur peut partir',R('zoe','app_partir')[0]==204);T('dernier',R('ana','app_partir')[0]==409);T('supprimer le sien : expliqué','Vos données' in R('ana','app_supprimer_membre',{'membre':I['ana']})[1]['message'])
# ---- rien d'ouvert
for f in('menage','effacer_membre','texte_accord'):T('fermé '+f,rpc(f,{},J['ana'])[0]==404)
T('tables fermées',un("select count(*) from information_schema.role_table_grants where table_schema='prive' and grantee in('anon','authenticated','PUBLIC')")=='0');T('programmé',un("select schedule||' '||command from cron.job where jobname='menage'")=='40 1 * * * select prive.menage()')
print('ok',api.ok,'echecs',api.ko)
