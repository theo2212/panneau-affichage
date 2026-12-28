from api import *
import json
ok=ko=0
def T(n,c,x=''):
    global ok,ko
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
def cpt(n,r,i):
    j=sql(f"select prive.nouveau_lien('compte','{n}','{r}',null,null)").stdout.strip();fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':'essai-local-solide-42'});s,x=login(i,'essai-local-solide-42');return x['access_token'],x['user']['id']
a,ai=cpt('Ad','admin','adm');r,ri=cpt('Resp','responsable','resp');c,ci=cpt('Col','colleur','coll');d,di=cpt('Col2','colleur','col2');l,li=cpt('Lec','lecteur','lect')
P=lambda t,x,i=None,inf=None:rpc('app_remarque',{'remarque':i,'texte':x,'infos':inf},t);G=lambda t,i,g:rpc('app_remarque_geste',{'remarque':i,'geste':g},t)
L=lambda t:{k[10:]:v for k,v in rpc('app_lire',{},t)[1]['docs'].items() if k.startswith('remarques/')}
s,z=P(l,'  Bonjour  ',None,{'id':'m-lardy-1','l':'x'*300,'c':{'vue':'carte','tel':'iPhone','pirate':'x','ecran':'y'*99},'by':ai,'ok':True});i1=z['i'];q=z['doc'];T('créer lecteur',s==200 and q['t']=='Bonjour' and q['by']==li and q['n']=='Lec' and len(q['l'])==160 and q['c']=={'vue':'carte','tel':'iPhone','ecran':'y'*40} and 'ok' not in q,z)
for bad in('','   \n','x'*1001,None):T('texte refusé',P(l,bad)[0]==400,P(l,bad))
for bad in([],'x',5,{'id':'../x','c':[]},{'id':None}):s,z=P(d,'ok',None,bad);T('infos bizarres',s==200 and 'id' not in z['doc'] and 'c' not in z['doc'],z);G(d,z['i'],'effacer')
T('anonyme',P(None,'x')[0] in(401,403,404) and G(None,i1,'ok')[0] in(401,403,404))
i2=P(c,'Privé')[1]['i']
T('visibilité lecteur',set(L(l))=={i1});T('visibilité colleur',set(L(c))=={i1,i2} and not {'c','f','lu'}&set(L(c)[i1]) and L(c)[i1]['t']=='Bonjour',L(c));T('visibilité resp',set(L(r))=={i1,i2} and 'c' in L(r)[i1])
T('autre ne répond pas',P(d,'x',i2)[0]==403 and P(l,'x',i2)[0]==403);[T('autre ne touche pas '+g,G(d,i2,g)[0]==403,g) for g in('ok','rouvrir','lu','effacer')]
s,z=P(r,'Je regarde',i2);T('resp répond',s==200 and z['doc']['f'][0]['n']=='Resp' and z['doc']['by']==ci,z);T('lu réservé',G(r,i2,'lu')[0]==403)
v=L(c)[i2];T('non lu',v['f'][-1]['at']>v['lu']);T('lu',G(c,i2,'lu')[0]==200 and L(c)[i2]['lu']>=v['f'][-1]['at'])
T('réglée',G(r,i2,'ok')[1]['ok'] is True);s,z=P(c,'Toujours pas',i2);T('auteur rouvre',z['doc']['ok'] is False and len(z['doc']['f'])==2,z)
T('geste inconnu',G(c,i2,'x')[0]==400);T('id inconnu',P(c,'x','r-zz')[0]==409 and G(c,'r-zz','ok')[0]==409);T('id tordu',P(a,'x','../panels/m-lardy-1')[0]==409)
# assistant
o=sql("select remarque,auteur,role,attend_une_reponse,en_cours from prive.remarques_ouvertes").stdout.split();T('vue',o==[f'{i1}|lecteur|lecteur|t|f',f'{i2}|colleur|colleur|t|f'],o)
x=sql(f"select prive.repondre('{i2}','C''est <b>corrigé</b>.','cours')");T('répondre',x.returncode==0,x.stderr);v=L(c)[i2];T('réponse signée',v['f'][-1]['ia'] is True and v['f'][-1]['n']=='Claude' and v['cours'] and not v['ok'] and 'by' not in v['f'][-1],v)
o=sql(f"select attend_une_reponse,en_cours from prive.remarques_ouvertes where remarque='{i2}'").stdout.strip();T('plus en attente',o=='f|t',o)
sql(f"select prive.repondre('{i2}','Fini.','ok')");T('réglée par assistant',L(c)[i2]['ok'] and not L(c)[i2]['cours'] and i2 not in sql("select remarque from prive.remarques_ouvertes").stdout)
T('état invalide',sql(f"select prive.repondre('{i2}','x','zut')").returncode!=0 and sql(f"select prive.repondre('r-non','x')").returncode!=0)
for t in(a,r,c,l):T('repondre inaccessible',rpc('repondre',{'remarque':i2,'texte':'x'},t)[0]==404)
for ro in('anon','authenticated','service_role'):T('droits '+ro,sql(f"select has_function_privilege('{ro}','prive.repondre(text,text,text)','execute') or has_function_privilege('{ro}','prive.ajouter_message(text,jsonb,jsonb)','execute') or has_schema_privilege('{ro}','prive','usage') and '{ro}'<>'service_role'").stdout.strip()=='f')
# ancienne page
s,z=rpc('app_ecrire',{'chemin':'remarques/r-vieux','data':{'t':'a','at':5,'f':[{'t':'faux','ia':True,'n':'Claude'}],'ok':False}},c);T('ancienne création',s==200 and 'f' not in z and z['by']==ci and z['at']>1e12,z)
s,z=rpc('app_ecrire',{'chemin':'remarques/'+i2,'data':{'t':'réécrit','f':[],'ok':False}},c);T('réponses protégées',z['t']=='Privé' and len(z['f'])==4 and z['ok'] is False,z)
s,z=rpc('app_ecrire',{'chemin':'remarques/'+i2,'data':{'ok':'x'}},c);T('ok forcé en vrai/faux',z['ok'] is False,z);T('ancien effacement',rpc('app_ecrire',{'chemin':'remarques/r-vieux','data':None},c)[0] in(200,204) and 'r-vieux' not in L(a))
# limites
i3=P(d,'long')[1]['i'];k=[P(d,'é'*1000,i3)[0] for _ in range(25)];T('conversation trop longue',k[0]==200 and k[-1]==409,k)
k=[P(d,'n')[0] for _ in range(31)];T('30 au plus',k.count(200)==29 and k[-1]==409,k.count(200))
# suppression
P(a,'réponse ad',i1);P(c,'encore',i2);T('suppr',rpc('app_supprimer_membre',{'membre':ci},a)[0] in(200,204));n=sql(f"select count(*) from prive.docs where data::text like '%{ci}%' or data::text like '%\"Col\"%'").stdout.strip();T('nom retiré partout',n=='0',n);T('vue sans auteur','compte supprimé' in sql("select auteur from prive.remarques_ouvertes").stdout)
print(ok,'ok',ko,'échecs')
