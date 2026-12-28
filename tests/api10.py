# Photo de l'endroit : qui peut la mettre, la remplacer, la supprimer, et ce que la base en garde.
from graine import *
import api,base64
T=api.T;ids=graine();un=lambda q:sql(q).stdout.strip()
P,K,M,L=[login(i,MP)[1]['access_token'] for i in('pierre','karim','monique','lucie')]
I=lambda n:'data:image/jpeg;base64,'+base64.b64encode(bytes([n])*300).decode();F='app_photo_lieu'
sql("delete from prive.images where true; delete from prive.docs where chemin in('panels/m-egly-1','panels/m-lardy-1')")
s,d=rpc(F,{'panneau':'m-egly-1','image':I(1)},K);T('colleur ajoute',s==200 and len(d['ph'])==16,(s,d));a=d['ph']
T('rien sur la personne',un("select data from prive.docs where chemin='panels/m-egly-1'")=='{"ph": "%s"}'%a,un("select data from prive.docs where chemin='panels/m-egly-1'"))
T('un lecteur la voit',rpc('app_images',{'ids':[a]},L)[1]=={a:I(1)});T('pas sans compte',rpc('app_images',{'ids':[a]})[0] in(401,403) and rpc(F,{'panneau':'m-egly-1','image':I(1)})[0] in(401,403));T('un lecteur n’ajoute pas',rpc(F,{'panneau':'m-egly-1','image':I(1)},L)[0] in(401,403))
s,d=rpc('app_coller',{'panneau':'m-egly-1','affiche':'Essai'},K);T('coller garde la photo',d['ph']==a and d['h'][0]['p']=='Essai');s,d=rpc('app_ecrire',{'chemin':'panels/m-egly-1','data':{'nb':3}},M);T('le nombre aussi',d['ph']==a and d['nb']==3)
s,d=rpc(F,{'panneau':'m-egly-1','image':I(2)},M);b=d['ph'];T('changée par un autre',s==200 and b!=a and d['nb']==3 and len(d['h'])==1,(s,d));s,d=rpc(F,{'panneau':'m-egly-1','remettre':a},M);T('annuler',s==200 and d['ph']==a)
s,d=rpc(F,{'panneau':'m-egly-1'},K);T('supprimée',s==200 and 'ph' not in d and d['nb']==3,(s,d));T('supprimer sans rien',rpc(F,{'panneau':'m-lardy-1'},K)[0] in(200,204) and un("select count(*) from prive.docs where chemin='panels/m-lardy-1'")=='0')
for n,x in(('inconnu',{'panneau':'m-egly-99','image':I(1)}),('nom faux',{'panneau':'../x','image':I(1)}),('vide',{'panneau':None,'image':I(1)}),('pas une image',{'panneau':'m-egly-1','image':'data:text/html;base64,AAAA'}),('lien',{'panneau':'m-egly-1','image':'https://exemple.fr/a.jpg'}),('trop lourde',{'panneau':'m-egly-1','image':'data:image/jpeg;base64,'+'A'*150000}),('photo inconnue',{'panneau':'m-egly-1','remettre':'x'})):s,d=rpc(F,x,K);T(n,s in(400,409) and 'message' in d,(s,d))
sql("update prive.docs set data=data||'{\"k\":\"x\"}' where chemin='panels/m-egly-1'");T('panneau supprimé',rpc(F,{'panneau':'m-egly-1','image':I(1)},K)[0]==409)
s,d=rpc(F,{'panneau':'m-egly-2','image':I(3)},K);c=d['ph'];s,d=rpc(F,{'panneau':'o-lardy-1','image':I(4)},K);T('panneau officiel',s==200 or s==409,(s,d))
# ce qui ne sert plus part au bout d'un jour, le reste non
s,d=rpc('app_ecrire',{'chemin':'posters/af','data':{'name':'Réunion'}},P);s,d=rpc('app_image_poser',{'affiche':'af','image':I(5)},P);e=d['im'];T('affiche',s==200,(s,d))
sql("update prive.images set cree=now()-interval '2 days'");un("select prive.trier_images()");r=un("select string_agg(id,',') from prive.images");T('ménage',a not in r and b not in r and c in r and e in r,r)
T('fonction fermée',un("select has_function_privilege('authenticated','prive.trier_images()','execute')")=='f')
sql("insert into prive.images (data) select '%s' from generate_series(1,600)"%I(9));s,d=rpc(F,{'panneau':'m-lardy-1','image':I(1)},K);T('plein',s==409 and 'Trop de photos' in d['message'],(s,d));sql("delete from prive.images where true")
print('ok',api.ok,'echecs',api.ko)
