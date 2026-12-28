# Panneaux officiels, côté serveur : réglages du candidat, adresse connue des alertes, base.
from api import *
import api
MP='essai-local-solide-42';J={}
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
for n,r,i in(('Pierre','admin','pierre'),('René','responsable','rene'),('Karim','colleur','karim'),('Lucie','lecteur','lucie')):
    j=sql(f"select prive.nouveau_lien('compte','{n}','{r}',null,null)").stdout.strip();s,_=fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':MP});assert s==200,_
    J[i]=login(i,MP)[1]['access_token']
R=lambda q,f,a={}:rpc(f,a,J[q]);un=lambda q:sql(q).stdout.strip();E=lambda q,d,c='campagne/reglages':R(q,'app_ecrire',{'chemin':c,'data':d})
ok={'aff':'Rassemblement national','num':4,'nb':2}
s,d=E('rene',ok);T('responsable règle',s==200 and d==ok,(s,d))
for q in('karim','lucie'):T('refusé '+q,E(q,ok)[0]==403)
T('anonyme',rpc('app_ecrire',{'chemin':'campagne/reglages','data':ok})[0] in(401,403))
s,d=E('pierre',{'aff':'Parti X','num':None,'nb':1,'pirate':'x'*50});T('numéro vide, champ en trop ignoré',s==200 and d=={'aff':'Parti X','nb':1},(s,d))
for m in({'aff':'','nb':1},{'aff':'X'*81,'nb':1},{'aff':'X'},{'aff':'X','nb':0},{'aff':'X','nb':100},{'aff':'X','nb':'2; drop'},{'aff':'X','nb':1,'num':0},{'aff':'X','nb':1,'num':1000},{'aff':'X','nb':1,'num':'a'},{'aff':'X','nb':1.5},{}):T(f'refus {m}'[:60],E('pierre',m)[0]==400,E('pierre',m))
T('inchangé',json.loads(un("select data from prive.docs where chemin='campagne/reglages'"))=={'aff':'Parti X','nb':1})
for c in('campagne/autre','campagne/','campagne/reglages/x','campagnes/reglages','x/campagne/reglages'):T('chemin '+c,E('pierre',ok,c)[0]==400)
T('effacer refusé',E('pierre',None)[0]==400,E('pierre',None))
s,z=R('lucie','app_lire');T('tout le monde lit',z['docs']['campagne/reglages']['aff']=='Parti X' and z['base']['o'].startswith('Lardy|') and z['base']['camp']['d']=='2027-03-29',str(z)[:300])
# l'adresse d'un panneau officiel
T('ou_est',un("select ville||' / '||lieu from prive.ou_est('o-lardy-2','{}')")=="Lardy / École d'Essai – rue des Isoloirs" and un("select coalesce(ville,'-') from prive.ou_est('o-lardy-9','{}')") in('Lardy',),un("select * from prive.ou_est('o-lardy-9','{}')"))
T('ou_est inconnu',un("select coalesce(ville,'-') from prive.ou_est('z-lardy-1','{}')")=='-' and un("select ville from prive.ou_est('m-lardy-1','{}')")=='Lardy')
s,d=R('karim','app_coller',{'panneau':'o-lardy-1','affiche':'Rassemblement national'});T('coller',s==200 and d['h'][0]['n']=='Karim',(s,d))
s,d=R('karim','app_mes_donnees');T('mes données',s==200 and 'rue Officielle' in json.dumps(d,ensure_ascii=False),(s,str(d)[:500]))
s,d=R('rene','app_ecrire',{'chemin':'panels/o-lardy-1','data':{'k':'x','kp':'o'}});T('supprimer',s==200 and d['k']=='x' and len(d['h'])==1)
# le nombre d'affiches : un colleur le règle, et rien d'autre
N=lambda q,i,d:E(q,d,'panels/'+i)
s,d=N('karim','m-lardy-2',{'nb':3});T('colleur : nombre',s==200 and d=={'nb':3},(s,d));s,d=N('karim','o-lardy-2',{'nb':2});T('colleur : officiel',s==200 and d['nb']==2,(s,d))
R('rene','app_ecrire',{'chemin':'panels/m-lardy-2','data':{'note':'gardée'}});R('karim','app_coller',{'panneau':'m-lardy-2','affiche':'Rassemblement national'});s,d=N('karim','m-lardy-2',{'nb':4});T('garde le reste',d['nb']==4 and d['note']=='gardée' and len(d['h'])==1,(s,d));s,d=N('karim','m-lardy-2',{'nb':None});T('colleur : efface le nombre',s==200 and 'nb' not in d and d['note']=='gardée',(s,d))
for m in({'nb':3,'note':'x'},{'nb':3,'k':'x'},{'nb':3,'la':1,'lo':2},{'note':'x'},{'k':'x'},{'c':'Lardy','p':'x'},{},{'nb':1,'h':[]},None):s,d=N('karim','m-lardy-2',m);T(f'colleur refusé {m}',s==403,(s,d))
for v in(0,-1,100,1.5,'3 ','abc','',True,[1],{'a':1}):s,d=N('karim','m-lardy-2',{'nb':v});T(f'nombre refusé {v!r}',s==400,(s,d))
for i in('m-inconnu-1','p-rien','z-lardy-1','m-lardy-99','o-lardy-1'):s,d=N('karim',i,{'nb':2});T('pas de panneau '+i,s==409,(s,d))
RN,IL='Rassemblement national','Identité-Libertés'
s,d=N('karim','m-lardy-2',{'nb':3,'na':{RN:2,IL:1}});T('colleur : détail',s==200 and d['na']=={RN:2,IL:1} and d['nb']==3 and d['note']=='gardée',(s,d));s,d=N('karim','m-lardy-2',{'na':None});T('détail effacé',s==200 and 'na' not in d and d['nb']==3,(s,d))
for m in({},[],'x',{RN:0},{RN:100},{RN:1.5},{RN:'2'},{'':1},{'x'*81:1},{RN:60,IL:60},{str(i):1 for i in range(11)},{RN:None}):
    for q in('karim','rene'):s,d=N(q,'m-lardy-2',{'na':m});T(f'détail refusé {str(m)[:30]} {q}',s==400,(s,d))
T('détail + autre chose',N('karim','m-lardy-2',{'na':{RN:1},'note':'x'})[0]==403)
C=lambda **k:R('karim','app_coller',{'panneau':'m-lardy-3','affiche':RN,**k})
s,d=C(affiches={RN:2,IL:1});T('coller les deux',s==200 and d['h'][0]['p']==RN and d['h'][0]['a']=={RN:2,IL:1} and 'gone' in d,(s,d));s,d=C();T('coller une seule',s==200 and 'a' not in d['h'][0]);s,d=C(affiches=None);T('coller, détail vide',s==200 and 'a' not in d['h'][0],(s,d))
for m in({IL:1},{},{RN:0},[RN],'x',{RN:1,IL:'1'}):s,d=C(affiches=m);T(f'coller refusé {m}',s==400,(s,d))
T('anonyme coller',rpc('app_coller',{'panneau':'m-lardy-3','affiche':RN})[0] in(401,403,404));T('noms',un("select prive.noms('{\"p\":\"Rassemblement national\",\"a\":{\"Identité-Libertés\":1,\"Rassemblement national\":2}}')")==RN+' et '+IL and un("select prive.noms('{\"p\":\"X\"}')")=='X')
C(affiches={RN:2,IL:1});s,d=R('karim','app_mes_donnees');T('mes données : les deux',any(x['p']==RN+' et '+IL for x in d['collages']),str(d)[:300])
T('lecteur refusé',N('lucie','m-lardy-2',{'nb':2})[0]==403);T('rien créé',un("select count(*) from prive.docs where chemin in('panels/m-inconnu-1','panels/p-rien','panels/z-lardy-1','panels/m-lardy-99')")=='0')
T('autres chemins',R('rene','app_ecrire',{'chemin':'mairies/egly','data':{'s':'done','at':1}})[0]==200 and R('rene','app_ecrire',{'chemin':'panels/p-x1','data':{'c':'Égly','p':'x'}})[0]==200)
print('ok',api.ok,'echecs',api.ko)
