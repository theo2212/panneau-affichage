import urllib.parse,sys,json,urllib.request,urllib.error,re,os,io,time;ICI=os.path.dirname(os.path.abspath(__file__))
from playwright.sync_api import sync_playwright
import http.server,threading,functools
from PIL import Image
from api import sql,rpc,fn,login
b=io.BytesIO();Image.new('RGB',(256,256),'#f7f7f4').save(b,'JPEG');GRIS=b.getvalue()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
Q.extensions_map={**Q.extensions_map,'.woff2':'font/woff2','.webmanifest':'application/manifest+json'}
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',8123),functools.partial(Q,directory=os.path.dirname(ICI)+'/public')).serve_forever,daemon=True).start()
# images d'essai et captures : dans /tmp/vues, jamais dans le dépôt
os.makedirs('/tmp/vues',exist_ok=True);os.chdir('/tmp/vues')
if not os.path.exists('af1.jpg'):
    i=Image.effect_noise((3024,4032),40).convert('RGB');i.save('af1.jpg',quality=60);Image.effect_noise((400,560),30).convert('RGB').save('af2.png');open('faux.jpg','w').write('pas une image')
U='http://127.0.0.1:8123/';LOG=[];ET={'down':False,'osrm':True}
def fw(r):
    q=r.request;C={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    if q.method=='OPTIONS':return r.fulfill(status=204,headers=C)
    if ET['down']:return r.abort()
    u='http://127.0.0.1:5400'+q.url.split('.co',1)[1];h={k:v for k,v in q.headers.items() if k in('content-type','authorization','apikey')}
    try:
        with urllib.request.urlopen(urllib.request.Request(u,method=q.method,headers=h,data=q.post_data_buffer)) as x:s,b,ct=x.status,x.read(),x.headers.get('content-type')
    except urllib.error.HTTPError as e:s,b,ct=e.code,e.read(),e.headers.get('content-type')
    LOG.append((q.url.split('/')[-1],s,q.frame.page));r.fulfill(status=s,body=b,headers={**C,'content-type':ct or 'application/json'})
def ign(r):
    u=r.request.url;m=re.search(r'TILEMATRIX=(\d+)&TILEROW=(\d+)&TILECOL=(\d+)',u);b=GRIS
    if 'geocodage' in u:return r.fulfill(status=200,headers={'access-control-allow-origin':'*'},body='{"features":[]}')
    if m:
        z,y,x=map(int,m.groups());p=f'/tmp/pile/tuiles/{z}-{x}-{y}.jpg'
        if os.path.exists(p):b=open(p,'rb').read()
        else: # agrandit une tuile voisine
            for zz in(13,11):
                if z>zz:
                    d=z-zz;p=f'/tmp/pile/tuiles/{zz}-{x>>d}-{y>>d}.jpg'
                    if os.path.exists(p):
                        k=256>>d;i=Image.open(p).crop(((x%(1<<d))*k,(y%(1<<d))*k,(x%(1<<d))*k+k,(y%(1<<d))*k+k)).resize((256,256));o=io.BytesIO();i.save(o,'JPEG');b=o.getvalue();break
    r.fulfill(status=200,body=b,headers={'content-type':'image/jpeg','access-control-allow-origin':'*'})
def osrm(r):
    if not ET['osrm']:return r.abort()
    P=[tuple(map(float,c.split(','))) for c in r.request.url.split('/driving/')[1].split('?')[0].split(';')];d=lambda a,b:((a[0]-b[0])**2*.44+(a[1]-b[1])**2)**.5*1e4
    j={'code':'Ok','durations':[[d(a,b) for b in P] for a in P]} if '/table/' in r.request.url else {'code':'Ok','routes':[{'distance':7300,'duration':960,'legs':[{'distance':7300/(len(P)-1),'duration':960/(len(P)-1)} for _ in P[1:]],'geometry':{'coordinates':[c for a,b in zip(P,P[1:]) for c in (a,((a[0]+b[0])/2+.001,(a[1]+b[1])/2),b)]}}]}
    r.fulfill(status=200,headers={'access-control-allow-origin':'*','content-type':'application/json'},body=json.dumps(j))
er=[]
# « J'ai collé » ouvre la feuille des affiches. Un essai qui valide sans rien choisir remplit le panneau avec la première affiche proposée.
from playwright.sync_api import Page
_clic=Page.click
def clic(g,s,**k):
    if s=='#paste':
        if not g.locator('#co[open]').count():_clic(g,'#fi [data-a=coller]');g.wait_for_timeout(300)
        n=0
        while g.is_disabled('#paste') and n<100:_clic(g,'#gaf [data-co] >> nth=0');n+=1
    return _clic(g,s,**k)
Page.click=clic
def pose(g,p):
    if not g.locator('#co[open]').count():_clic(g,'#fi [data-a=coller]');g.wait_for_timeout(300)
    if not g.locator(f'#gaf [data-co="{p}"]').count():_clic(g,'#gaf [data-g=tous]');g.wait_for_timeout(300)
    g.locator(f'#gaf [data-co="{p}"]').evaluate("e=>e.scrollIntoView({block:'center'})");g.wait_for_timeout(150);_clic(g,f'#gaf [data-co="{p}"]')
IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
AND='Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
def tel(b,nom='tel',w=390,h=844,mob=True,guide=False,appli=False,**k):
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if mob else 1,has_touch=mob,is_mobile=mob,permissions=['clipboard-read','clipboard-write','geolocation'],geolocation={'latitude':48.5600,'longitude':2.3130},locale='fr-FR',timezone_id='Europe/Paris',**k)
    c.route('https://rfajeswrceyvcwgwyegd.supabase.co/**',fw);c.route('https://data.geopf.fr/**',ign);c.route('https://routing.openstreetmap.de/**',osrm)
    if not guide:c.add_init_script("try{localStorage.affguide='1'}catch{}")
    if appli:c.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
    g=c.new_page();g.on('pageerror',lambda e:er.append(nom+': '+str(e)+(e.stack or '')[:300]));g.on('console',lambda m:er.append(nom+': '+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else 0)
    g.on('requestfailed',lambda q:er.append('req '+q.url[:90]) if 'supabase' not in q.url and 'osm' not in q.url and 'openstreetmap' not in q.url and 'geopf' not in q.url else 0)
    return g
MP='essai-local-solide-42'
def compte(nom,role,ident):
    j=sql(f"select prive.nouveau_lien('compte','{nom}','{role}',null,null)").stdout.strip();print(ident,fn({'action':'accepter','jeton':j,'identifiant':ident,'mdp':MP})[0])
def entre(g,ident,mdp=MP):
    g.goto(U);g.fill('#lu',ident);g.fill('#lp',mdp);g.click('#lb');g.wait_for_selector('#app',state='visible');g.wait_for_selector('#msg',state='hidden');g.wait_for_timeout(500)
