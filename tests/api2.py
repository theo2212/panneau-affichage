import os,sys;ICI=os.path.dirname(os.path.abspath(__file__))
from api import *
import api
MP='test-local-qq-77';tk={}
for n,r in(('a','admin'),('r','responsable'),('c','colleur'),('l','lecteur')):
    j=sql(f"select prive.nouveau_lien('compte','{n}2','{r}',null,null)").stdout.strip();fn({'action':'accepter','jeton':j,'identifiant':n+'22','mdp':MP});tk[n]=login(n+'22',MP)[1]['access_token']
c,r,l=tk['c'],tk['r'],tk['l'];IM='data:image/jpeg;base64,'+'A'*400;P='m-breuillet-1'
rpc('app_ecrire',{'chemin':'posters/p1','data':{'name':'Mienne','parti':'x'}},r)
T('colleur photo',rpc('app_image_poser',{'affiche':'p1','image':IM},c)[0]==403);s,d=rpc('app_image_poser',{'affiche':'p1','image':IM},r);T('photo',s==200 and d['name']=='Mienne' and len(d['im'])==16,(s,d));i=d['im']
T('affiche absente',rpc('app_image_poser',{'affiche':'zz','image':IM},r)[0]==409)
for x in('data:image/svg+xml;base64,AAAA','javascript:alert(1)','data:image/jpeg;base64,AA"><script>','data:image/jpeg;base64,'+'A'*150000,None):T('refus image',rpc('app_image_poser',{'affiche':'p1','image':x},r)[0]==400,str(x)[:40])
T('lire image',rpc('app_images',{'ids':[i,'zz']},l)[1]=={i:IM});T('anon image',rpc('app_images',{'ids':[i]})[0] in(401,403));T('trop',rpc('app_images',{'ids':['x']*21},l)[0]==400);T('docs légers','base64' not in json.dumps(rpc('app_lire',{},l)[1]))
T('table fermée',req('GET','/rest/v1/images',None,r)[0]>=400)
sql("update prive.images set cree=now()-interval '2 days'");d=rpc('app_image_poser',{'affiche':'p1','image':IM},r)[1];T('ancienne gardée tant que citée',i in rpc('app_images',{'ids':[i]},l)[1]);rpc('app_image_poser',{'affiche':'p1','image':IM},r);T('puis nettoyée',rpc('app_images',{'ids':[i]},l)[1]=={},'')
T('lecteur couvrir',rpc('app_couvrir',{'panneau':P,'affiche':'X'},l)[0]==403);s,d=rpc('app_couvrir',{'panneau':P,'affiche':'Parti B'},c);T('couvrir vide',s==200 and d['cv']['p']=='Parti B' and 'h' not in d,(s,d))
s,d=rpc('app_coller',{'panneau':P,'affiche':'Mienne'},c);T('coller efface',('cv' not in d) and d['h'][0]['c']['p']=='Parti B',d);q=d['h'][0]['at']
s,d=rpc('app_retirer',{'panneau':P,'quand':q},c);T('annuler remet',d['cv']['p']=='Parti B' and d['h']==[],d);s,d=rpc('app_retirer',{'panneau':P,'quand':q,'remettre':True},c);T('re-remettre','cv' not in d and len(d['h'])==1 and 'hx' not in d,d)
s,d=rpc('app_couvrir',{'panneau':P,'affiche':'Parti C'},c);T('couvert',d['cv']['p']=='Parti C' and len(d['h'])==1);s,d=rpc('app_retirer',{'panneau':P,'quand':q},c);T('retirer couvert',d['cv']['p']=='Parti B',d);s,d=rpc('app_retirer',{'panneau':P,'quand':q,'remettre':True},c);T('remettre couvert',d['cv']['p']=='Parti C',d)
s,d=rpc('app_abimee',{'panneau':P,'oui':True},c);T('arrachée ôte',d['gone'] and 'cv' not in d);rpc('app_couvrir',{'panneau':P,'affiche':'Parti C'},c);s,d=rpc('app_abimee',{'panneau':P,'oui':False},c);T('bien là',not d['gone'] and 'cv' not in d,d)
s,d=rpc('app_couvrir',{'panneau':'m-breuillet-2','affiche':'Z'},c);s,d=rpc('app_couvrir',{'panneau':'m-breuillet-2','affiche':None},c);T('effacer',s==200 and d is None,(s,d))
T('long',rpc('app_couvrir',{'panneau':P,'affiche':'x'*81},c)[0]==400);rpc('app_ecrire',{'chemin':'panels/'+P,'data':{'k':'x'}},r);T('supprimé',rpc('app_couvrir',{'panneau':P,'affiche':'Z'},c)[0]==409)
print(api.ok,'ok',api.ko,'échecs')
