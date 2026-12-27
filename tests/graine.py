# Données proches du réel : panneaux d'aujourd'hui, collages de plusieurs personnes.
from commun import *
import random
def graine(comptes=True):
    sql("delete from auth.users where true; delete from prive.docs where true; delete from prive.invitations where true")
    if comptes:
        for n,r,i in(('M. Consigny','admin','pierre'),('Karim','colleur','karim'),('René Lefort','responsable','rene'),('Monique','colleur','monique'),('Jean-Pierre','colleur','jeanpierre'),('Lucie','lecteur','lucie')):compte(n,r,i)
    for f in('base11.sql','donnees11.sql'):sql(open(ICI+'/'+f).read())
    for m in json.loads(sql("select jsonb_agg(distinct chemin) from prive.docs where chemin like 'mairies/%'").stdout or '[]'):pass
    ids={n:i for n,i in json.loads(sql("select jsonb_object_agg(nom,id) from prive.membres").stdout).items()}
    J=864e5;now=time.time()*1000;L=time.localtime();E=L.tm_mday-1+(L.tm_hour*60+L.tm_min)/1440 # jours écoulés dans le mois
    C=[('m-lardy-1','Monique',1),('m-lardy-2','Monique',1),('m-lardy-3','Monique',1.01),('m-lardy-4','Karim',2),('m-lardy-5','Karim',2),('m-lardy-6','Jean-Pierre',20),('m-breuillet-3','M. Consigny',3),('m-breuillet-4','M. Consigny',3),('m-egly-1','Karim',.2),('m-egly-2','Karim',.2),('m-egly-3','Karim',.2),('m-lardy-7','Monique',22),('m-lardy-8','Monique',24)]
    for k,n,j in C:
        j=min(j,E*.9) if j<21 else E+j-20 # ce mois-ci, ou le mois dernier, quelle que soit la date du jour
        sql("insert into prive.docs(chemin,data) values('panels/%s','%s') on conflict(chemin) do update set data=prive.docs.data||excluded.data"%(k,json.dumps({'h':[{'p':'Rassemblement national','at':int(now-j*J),'by':ids[n],'n':n}],'nb':2 if k[-1] in'123' else 1},ensure_ascii=False).replace("'","''")))
    for i,(c,p,la,lo,nb) in enumerate([('Breuillet','1 route de Genêts',48.60953,2.236804,6),('La Norville','33 route de la Ferté Haute',48.61137,2.299982,2),('Boissy-sous-Saint-Yon','1 rue Colombes',48.590069,2.251372,1)]):
        sql("insert into prive.docs(chemin,data) values('panels/p-g%d','%s')"%(i,json.dumps({'c':c,'p':p,'k':'v','la':la,'lo':lo,'nb':nb,'ap':False},ensure_ascii=False)))
    sql("update prive.docs set data=data||'{\"k\":\"x\",\"kp\":\"m\"}' where chemin in('panels/m-breuillet-1')")
    return ids
