# Photo de l'endroit : l'ajouter, la voir, la changer, la supprimer, annuler.
from graine import *
from commun import *
import commun
ids=graine();R=[]
def T(n,ok,d=''):
    R.append(bool(ok))
    if not ok:print('ECHEC',n,'|',str(d)[:500])
W=lambda g,t=500:g.wait_for_timeout(t);tx=lambda g,s:g.inner_text(s).replace('\u00a0',' ');vis=lambda g,s:g.locator(s+' >> visible=true').count()>0
nav=lambda g,v:(g.click(f'#nav [data-v={v}]'),W(g))
ph=lambda i:sql(f"select coalesce(data->>'ph','') from prive.docs where chemin='panels/{i}'").stdout.strip()
sql("delete from prive.images where true")
from PIL import ImageDraw
def paysage(n,ciel,taille=(4032,3024)):
    i=Image.new('RGB',taille,ciel);d=ImageDraw.Draw(i);w,h=taille;d.rectangle((0,h*.62,w,h),fill='#8d8f86');d.rectangle((w*.3,h*.25,w*.72,h*.7),fill='#6b4a2f');d.rectangle((w*.33,h*.29,w*.69,h*.6),fill='#e8e4d8');d.ellipse((w*.02,h*.1,w*.26,h*.55),fill='#4d7a45')
    e=Image.Exif();e[0x0132]='2026:12:28 15:00:00';i.save(n,quality=90,exif=e)
paysage('lieu1.jpg','#9fc4e6');paysage('lieu2.jpg','#e6b59f',(3024,4032))
with sync_playwright() as p:
    b=p.chromium.launch();k=tel(b,'k',390,844,user_agent=IPH);entre(k,'karim');W(k,900);nav(k,'liste');k.click('#list [data-id=m-egly-1]');W(k)
    T('bouton',"Ajouter une photo de l'endroit" in tx(k,'#fi') and not vis(k,'#fi .lieu'));k.screenshot(path='s-p-1.png')
    k.set_input_files('#fi [data-photo]','faux.jpg');W(k,900);T('pas une image',"ne s'ouvre pas" in tx(k,'#tt') and ph('m-egly-1')=='',tx(k,'#tt'))
    k.set_input_files('#fi [data-photo]','lieu1.jpg');W(k,2500);a=ph('m-egly-1');T('ajoutée','Photo ajoutée' in tx(k,'#tt') and len(a)==16 and vis(k,'#fi .lieu img') and 'Ajouter une photo' not in tx(k,'#fi'),tx(k,'#tt'));k.screenshot(path='s-p-2.png')
    z=sql(f"select data from prive.images where id='{a}'").stdout.strip();import base64;i=Image.open(io.BytesIO(base64.b64decode(z.split(',')[1])));T('réduite, sans date',max(i.size)==1000 and len(z)<150000 and not dict(i.getexif()),(i.size,len(z)))
    k.click('#fi .lieu');W(k,600);T('agrandie',vis(k,'#lic img') and vis(k,'#lis') and 'Changer la photo' in tx(k,'#lieu'));k.screenshot(path='s-p-3.png')
    k.set_input_files('#lieu [data-photo]','lieu2.jpg');W(k,2500);c=ph('m-egly-1');T('changée','Photo changée' in tx(k,'#tt') and c!=a and vis(k,'#lic img'),tx(k,'#tt'));k.screenshot(path='s-p-4.png')
    k.click('#tu');W(k,1500);T('annuler',ph('m-egly-1')==a,(ph('m-egly-1'),a,c))
    k.click('#lis');W(k);T('question','Supprimer cette photo' in tx(k,'#cf'));k.screenshot(path='s-p-5.png');k.click('#cfy');W(k,1500);T('supprimée',ph('m-egly-1')=='' and 'Photo supprimée' in tx(k,'#tt') and vis(k,'#fi [data-photo]') and not vis(k,'#lieu'),tx(k,'#tt'));k.click('#tu');W(k,1500);T('annuler la suppression',ph('m-egly-1')==a and vis(k,'#fi .lieu img'));k.click('#dlg [data-fermer]');W(k)
    # un autre téléphone : une seule fois, puis sans réseau
    commun.LOG.clear();r=tel(b,'r',390,844,user_agent=AND);entre(r,'rene');W(r,1500);n=lambda:sum(1 for x in commun.LOG if 'app_images' in x[0] and x[2]==r)
    n0=n();nav(r,'liste');T('pas téléchargée avant',n()==n0);r.click('#list [data-id=m-egly-1]');W(r,1500);T('téléchargée à l’ouverture',n()==n0+1 and vis(r,'#fi .lieu img'),n());r.screenshot(path='s-p-6.png');r.reload();r.wait_for_selector('#app',state='visible');W(r,1500);nav(r,'liste');n1=n();r.click('#list [data-id=m-egly-1]');W(r,1200);T('gardée sur le téléphone',n()==n1 and vis(r,'#fi .lieu img'),(n1,n()));r.click('#dlg [data-fermer]');W(r)
    # un lecteur regarde seulement
    l=tel(b,'l',390,844);entre(l,'lucie');W(l,900);nav(l,'liste');l.click('#list [data-id=m-egly-1]');W(l,1200);T('lecteur',vis(l,'#fi .lieu img') and l.locator('#fi [data-photo]').count()==0);l.click('#fi .lieu');W(l);T('lecteur : pas de bouton',vis(l,'#lic img') and not vis(l,'#lia'));l.click('#lieu [data-fermer]');W(l);l.click('#dlg [data-fermer]');W(l);l.click('#list [data-id=m-lardy-1]');W(l);T('lecteur : sans photo','photo' not in tx(l,'#fi').lower())
    # tournée
    sql(f"insert into prive.docs (chemin,data) select 'panels/m-egly-'||n, '{{\"ph\":\"{a}\"}}' from generate_series(1,6) n on conflict on constraint docs_pkey do update set data=prive.docs.data||excluded.data");k.reload();k.wait_for_selector('#app',state='visible');W(k,1500);nav(k,'tour');k.click('[data-t=villes]');W(k);k.click('#vll [data-vi="Égly"]');W(k,200);k.click('#vlg');W(k,3500);k.evaluate("document.querySelectorAll('dialog[open]').forEach(x=>x.close())");nav(k,'tour')
    T('tournée',k.locator('#v-tour [data-lieu]').count()==1,tx(k,'#v-tour'));k.screenshot(path='s-p-7.png',full_page=True)
    k.locator('#v-tour [data-lieu]').first.click();W(k,800);T('photo en tournée',vis(k,'#lic img'));k.screenshot(path='s-p-8.png');k.click('#lieu [data-fermer]');W(k)
    nav(k,'aide') if k.locator('#nav [data-v=aide]').count() else (nav(k,'plus'),k.click('[data-v=aide]'),W(k));T('aide',"Photo de l’endroit" in tx(k,'#ai') or "Photo de l'endroit" in tx(k,'#ai'))
    # petit écran, sombre, très gros texte
    c=tel(b,'c',320,640,color_scheme='dark');entre(c,'karim');W(c,1200);nav(c,'plus');c.click('[data-ta=tg]');W(c);nav(c,'liste');c.click('#list [data-id=m-lardy-1]');W(c);c.evaluate("document.querySelector('#fi .fichier').scrollIntoView({block:'center'})");W(c,200);c.screenshot(path='s-p-9.png');T('petit',c.evaluate("document.querySelector('#dlg').scrollWidth<=document.querySelector('#dlg').clientWidth"));c.click('#dlg [data-fermer]');W(c);c.click('#list [data-id=m-egly-1]');W(c,900);c.click('#fi .lieu');W(c,800);c.screenshot(path='s-p-10.png');T('petit : photo',c.evaluate("document.querySelector('#lieu').scrollWidth<=document.querySelector('#lieu').clientWidth"))
    print('erreurs',er)
print(sum(R),'ok',len(R)-sum(R),'échecs')
