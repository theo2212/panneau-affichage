# Alertes : qui est prévenu, de quoi, et le message est bien déchiffrable par le téléphone seul.
import os,json,base64,time,re,threading,subprocess
from api import *
import http_ece,jwt
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization as Z
ko=ok=0
def T(n,c,x=''):
    global ko,ok
    if c:ok+=1
    else:ko+=1;print('ECHEC',n,'|',str(x)[:300])
P='/tmp/push.jsonl'
if os.path.exists(P):os.remove(P)
b=lambda x:base64.urlsafe_b64encode(x).decode().rstrip('=');d=lambda x:base64.urlsafe_b64decode(x+'='*(-len(x)%4))
sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true; truncate prive.alertes, net.appels")
MP='essai-local-solide-42';J={}
def compte(nom,role,i):
    j=sql(f"select prive.nouveau_lien('compte','{nom}','{role}',null,null)").stdout.strip();s,_=fn({'action':'accepter','jeton':j,'identifiant':i,'mdp':MP});assert s==200;J[i]=login(i,MP)[1]['access_token']
for n,r,i in(('Pierre','admin','pierre'),('Karim','colleur','karim'),('Lucie','lecteur','lucie')):compte(n,r,i)
R=lambda i,f,a={}:rpc(f,a,J[i])
s,z=R('pierre','app_alertes');T('réglages vides',s==200 and z['villes']==[] and z['appareils']==[] and z['cle'] is None,z)
import urllib.request
def pousse(att=0):
    if os.path.exists(P):os.remove(P)
    urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:5400/functions/v1/alertes',method='POST',data=b'{}')).read()
    return[json.loads(l) for l in open(P)] if os.path.exists(P) else[]
T('rien à envoyer',pousse()==[]);k0=R('pierre','app_alertes')[1]['cle'];T('clé créée',k0 and len(d(k0))==65,k0);pousse();T('clé gardée',R('pierre','app_alertes')[1]['cle']==k0);T('clé privée cachée','privee' not in json.dumps(R('pierre','app_alertes')[1]))
class Tel:
    def __init__(s,u):
        s.k=ec.generate_private_key(ec.SECP256R1());s.a=os.urandom(16);s.u=u;s.pub=s.k.public_key().public_bytes(Z.Encoding.X962,Z.PublicFormat.UncompressedPoint)
    def corps(s):return{'adresse':s.u,'p256dh':b(s.pub),'auth':b(s.a)}
    def lit(s,m):
        assert m['u']==s.u;c=json.loads(http_ece.decrypt(base64.b64decode(m['b']),private_key=s.k,auth_secret=s.a,version='aes128gcm'))
        t,k=re.match(r'vapid t=(.+), k=(.+)$',m['h']['Authorization']).groups();q=ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(),d(k));j=jwt.decode(t,q,algorithms=['ES256'],audience=re.match(r'https://[^/]+',s.u)[0])
        assert k==k0 and j['sub'].startswith('http') and time.time()<j['exp']<time.time()+86400 and m['h']['Content-Encoding']=='aes128gcm' and m['h']['TTL'];return c
A=Tel('https://web.push.apple.com/QAbc-1');B=Tel('https://fcm.googleapis.com/fcm/send/xyz:1');C=Tel('https://updates.push.services.mozilla.com/wpush/v2/mort')
T('téléphone de Pierre',R('pierre','app_alertes_appareil',A.corps())[0] in(200,204));T('deux fois',R('pierre','app_alertes_appareil',A.corps())[0] in(200,204) and len(R('pierre','app_alertes')[1]['appareils'])==1)
for u in('http://web.push.apple.com/a','https://evil.com/push.apple.com/','https://push.apple.com.evil.com/a','https://web.push.apple.com:8080/a','https://a@evil.com/web.push.apple.com/','https://127.0.0.1/','https://xpush.apple.com/a',None):
    s,z=R('pierre','app_alertes_appareil',{**A.corps(),'adresse':u});T('adresse refusée '+str(u),s==400,(s,z))
T('clé invalide',R('pierre','app_alertes_appareil',{**A.corps(),'p256dh':"x'"})[0]==400)
T('villes',R('pierre','app_alertes_villes',{'villes':['egly','ollainville']})[0] in(200,204) and R('pierre','app_alertes')[1]['villes']==['egly','ollainville']);T('ville invalide',R('pierre','app_alertes_villes',{'villes':["egly'; --"]})[0]==400);T('villes nulles',R('pierre','app_alertes_villes',{'villes':None})[0]==400)
def colle(i,p,a='Horizons'):s,z=R(i,'app_coller',{'panneau':p,'affiche':a});assert s==200,z
nb=lambda:int(sql("select count(*) from prive.alertes").stdout);ap=lambda:int(sql("select count(*) from net.appels").stdout)
s,z=R('karim','app_abimee',{'panneau':'s-egly-1','oui':True});T('vide : refus',s==409)
colle('karim','s-egly-1');sql("update prive.docs set data=data||'{\"nb\":3}' where chemin='panels/s-egly-1'");T('coller ne prévient pas',nb()==0)
s,z=R('karim','app_couvrir',{'panneau':'s-egly-1','affiche':'La France insoumise'});T('colleur signale un recouvrement',s==200 and z['cv']['p']=='La France insoumise',(s,z));T('alerte créée et fonction appelée',nb()==1 and ap()==1,(nb(),ap()))
R('karim','app_couvrir',{'panneau':'s-egly-1','affiche':'La France insoumise'});T('pas deux fois',nb()==1)
t=time.time();L=pousse();T('envoi après le délai',len(L)==1 and time.time()-t>9,(len(L),time.time()-t));m=A.lit(L[0]);print(m);T('message',m=={'titre':'Égly : affiche recouverte','corps':'26 rue Racine. La France insoumise a collé sur votre affiche Horizons. Prévoir 3 affiches. Signalé par Karim.','panneau':'s-egly-1'},m);T('envoyée une fois',pousse()==[])
colle('karim','s-egly-1');R('karim','app_abimee',{'panneau':'s-egly-1','oui':True});R('karim','app_abimee',{'panneau':'s-egly-1','oui':False});T('annulé tout de suite : rien',pousse()==[] and nb()==2)
R('karim','app_abimee',{'panneau':'s-egly-1','oui':True});L=pousse();T('arrachée',len(L)==1 and A.lit(L[0])['titre']=='Égly : affiche arrachée' and "n'est plus là" in A.lit(L[0])['corps'],[A.lit(x) for x in L])
colle('karim','s-egly-1');n=nb();R('pierre','app_abimee',{'panneau':'s-egly-1','oui':True});T('pas prévenu de son propre signalement',nb()==n)
colle('karim','m-lardy-1');R('karim','app_abimee',{'panneau':'m-lardy-1','oui':True});T('autre ville : rien',nb()==n)
s,z=R('pierre','app_ecrire',{'chemin':'panels/p-oll','data':{'c':'Ollainville','p':"Place de l'Église",'k':'v','h':[]}});colle('karim','p-oll');R('karim','app_abimee',{'panneau':'p-oll','oui':True});L=pousse();T('panneau ajouté dans l’appli',len(L)==1 and A.lit(L[0])['corps'].startswith("Place de l'Église."),L[:1])
# partis amis, panneau sans affiche à nous
colle('karim','s-egly-1','Rassemblement national');n=nb();R('karim','app_couvrir',{'panneau':'s-egly-1','affiche':'Identité-Libertés'});R('karim','app_couvrir',{'panneau':'s-egly-1','affiche':'Rassemblement national'});T('parti ami : rien',nb()==n)
sql("insert into prive.docs(chemin,data) values('panels/p-vide','{\"c\":\"Égly\",\"p\":\"Gare\",\"k\":\"v\"}')");R('karim','app_couvrir',{'panneau':'p-vide','affiche':'Renaissance'});L=pousse();T('panneau pris',len(L)==1 and A.lit(L[0])['titre']=='Égly : panneau pris' and A.lit(L[0])['corps']=='Gare. Renaissance a collé sur ce panneau. Signalé par Karim.',[A.lit(x) for x in L])
# plusieurs personnes, téléphone supprimé, compte bloqué
R('lucie','app_alertes_appareil',B.corps());R('lucie','app_alertes_villes',{'villes':['egly']});R('pierre','app_alertes_appareil',C.corps());colle('karim','s-egly-1');R('karim','app_abimee',{'panneau':'s-egly-1','oui':True});L=pousse();T('trois téléphones',sorted(x['u'] for x in L)==sorted([A.u,B.u,C.u]),[x['u'] for x in L]);T('Lucie lit',B.lit([x for x in L if x['u']==B.u][0])['panneau']=='s-egly-1');T('téléphone mort retiré',len(R('pierre','app_alertes')[1]['appareils'])==1)
sql("update prive.membres set actif=false where identifiant='lucie'");colle('karim','s-egly-1');R('karim','app_abimee',{'panneau':'s-egly-1','oui':True});L=pousse();T('compte bloqué : rien',[x['u'] for x in L]==[A.u]);sql("update prive.membres set actif=true where identifiant='lucie'")
# un autre se connecte sur le même téléphone
R('karim','app_alertes_appareil',A.corps());T('téléphone repris',R('pierre','app_alertes')[1]['appareils']==[] and len(R('karim','app_alertes')[1]['appareils'])==1);R('pierre','app_alertes_couper',{'adresse':A.u});T('on ne coupe pas celui d’un autre',len(R('karim','app_alertes')[1]['appareils'])==1)
s,z=R('karim','app_alertes_essai',{'adresse':A.u});T('essai',s in(200,204),z);L=pousse();T('essai reçu',len(L)==1 and A.lit(L[0])['titre']=='Les alertes marchent' and 'panneau' not in A.lit(L[0]));T('essai trop vite',R('karim','app_alertes_essai',{'adresse':A.u})[0]==429,R('karim','app_alertes_essai',{'adresse':A.u}));T('essai ailleurs',R('pierre','app_alertes_essai',{'adresse':A.u})[0]==409)
R('karim','app_alertes_couper',{'adresse':A.u});T('coupé',R('karim','app_alertes')[1]['appareils']==[])
for i in range(7):R('karim','app_alertes_appareil',{**A.corps(),'adresse':A.u+str(i)})
T('5 téléphones au plus',len(R('karim','app_alertes')[1]['appareils'])==5)
# accès
for f,a in(('app_alertes',{}),('app_alertes_villes',{'villes':[]}),('app_alertes_appareil',A.corps()),('app_alertes_couper',{'adresse':A.u}),('app_alertes_essai',{'adresse':A.u}),('srv_alertes',{}),('srv_cle',{}),('srv_appareil_mort',{'adresse':A.u})):
    s,z=rpc(f,a,None);T('anonyme '+f,s in(401,403,404),(s,z))
    if f.startswith('srv'):s,z=R('pierre',f,a);T('admin '+f,s in(401,403,404),(s,z))
# un souci d'envoi n'empêche jamais d'enregistrer
R('pierre','app_alertes_appareil',A.corps());sql("alter function net.http_post rename to casse");colle('karim','s-egly-1');s,z=R('karim','app_abimee',{'panneau':'s-egly-1','oui':True});T('panne d’envoi sans effet',s==200 and z['gone'] is True,(s,z));sql("alter function net.casse rename to http_post")
T('suppression du compte',True);j=R('pierre','app_comptes')[1];kid=[m['id'] for m in j['membres'] if m['identifiant']=='karim'][0];s,z=R('pierre','app_supprimer_membre',{'membre':kid});T('compte supprimé avec ses téléphones',s in(200,204) and int(sql(f"select count(*) from prive.appareils where membre='{kid}'").stdout)==0 and int(sql(f"select count(*) from prive.alertes where par='{kid}'").stdout)==0,(s,z))
print(ok,'ok',ko,'échecs')
