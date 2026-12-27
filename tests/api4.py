from api import *
import time
ok=ko=0
def T(n,c,x=''):
    global ok,ko
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
def cpt(n,r,i):
    j=sql(f"select prive.nouveau_lien('compte','{n}','{r}',null,null)").stdout.strip();fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':'essai-local-solide-42'});s,x=login(i,'essai-local-solide-42');return x['access_token'],x['user']['id']
a,ai=cpt('Ad','admin','adm');c,ci=cpt('Col','colleur','coll');l,_=cpt('Lec','lecteur','lect')
V=lambda t,p,r=False:rpc('app_vider',{'panneau':p,'remettre':r},t);C=lambda t,p,af,q=None:rpc('app_coller',{'panneau':p,'affiche':af,'quand':q},t);O=lambda t,p,af:rpc('app_couvrir',{'panneau':p,'affiche':af},t)
en=lambda d:[h['p'] for h in (d or {}).get('h',[]) if 'r' not in h]
T('droits',V(None,'x1')[0] in(401,403,404) and V(l,'x1')[0]==403);T('id',V(a,'../x')[0]==400 and V(a,None)[0]==400);T('déjà vide',V(a,'x1')[0]==409)
now=int(time.time()*1000)
C(a,'p1','A',now-9e6 and int(now-9e6));C(a,'p1','B');s,d=V(c,'p1');T('colleur retire l’affiche d’un autre',s==200 and en(d)==[] and len(d['h'])==2 and d['gone'] is False,d);T('deux fois',V(c,'p1')[0]==409)
s,d=V(c,'p1',True);T('annuler',en(d)==['B','A'] and 'vx' not in d,d);T('annuler deux fois',V(c,'p1',True)[0]==409)
rpc('app_abimee',{'panneau':'p1','oui':True},a);O(a,'p1','Z');before=rpc('app_lire',{},a)[1]['docs']['panels/p1'];V(a,'p1');s,d=V(a,'p1',True);T('annuler rend tout',{k:v for k,v in before.items() if k!='hx'}=={k:v for k,v in d.items() if k!='hx'},(before,d))
V(a,'p1');s,d=C(c,'p1','Vraie',int(now-3e6));T('collage daté d’avant le retrait',en(d)==['Vraie'],d);T('annuler trop tard',V(a,'p1',True)[0]==409)
q=[h for h in d['h'] if h['p']=='Vraie'][0]['at'];s,d=rpc('app_retirer',{'panneau':'p1','quand':q},c);T('annuler le collage : de nouveau vide',en(d)==[],d)
O(a,'p2','Autre');s,d=V(c,'p2');T('affiche vue seule',s==200 and 'cv' not in d and 'h' not in d,d);s,d=V(c,'p2',True);T('affiche vue remise',d=={'cv':d['cv']} and d['cv']['p']=='Autre',d)
rpc('app_ecrire',{'chemin':'panels/p2','data':{'nb':3,'note':'n'}},a);s,d=V(a,'p2');T('garde le reste',d['nb']==3 and d['note']=='n',d)
rpc('app_ecrire',{'chemin':'panels/p3','data':{'k':'x'}},a);T('panneau supprimé',V(a,'p3')[0]==409)
C(c,'p4','A');V(a,'p4');rpc('app_supprimer_membre',{'membre':ci},a);T('nom retiré',ci not in sql("select data from prive.docs where chemin='panels/p4'").stdout and '"r"' in sql("select data from prive.docs where chemin='panels/p4'").stdout)
for ro,w in(('anon','f'),('authenticated','t'),('service_role','f')):T('exec '+ro,sql(f"select has_function_privilege('{ro}','public.app_vider(text,boolean)','execute')").stdout.strip()==w)
print(ok,'ok',ko,'échecs')
