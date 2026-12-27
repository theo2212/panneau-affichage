// Passerelle locale imitant celle de Supabase, et la vraie fonction « comptes ».
import http from 'node:http';import crypto from 'node:crypto';
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),sec='secret-local-de-test-0123456789abcdef';
const h=b({alg:'HS256',typ:'JWT'})+'.'+b({role:'service_role',iss:'supabase',exp:4102444800});
const SR=h+'.'+crypto.createHmac('sha256',sec).update(h).digest('base64url');
const env={SUPABASE_URL:'http://127.0.0.1:5400',SITE:'http://127.0.0.1:8123',...(process.env.VIEILLE?{SUPABASE_SERVICE_ROLE_KEY:SR}:{SUPABASE_SECRET_KEYS:JSON.stringify({default:'sb_secret_local'})})};
let fn;globalThis.Deno={env:{get:k=>env[k]},serve:f=>fn=f};
// faux services de notification : le message est gardé pour être relu par les tests
env.ATTENTE='4000';import fs from 'node:fs';const vrai=globalThis.fetch;globalThis.fetch=async(u,o)=>{const h=new URL(String(u)).host;if(/push\.apple\.com|googleapis\.com|mozilla\.com/.test(h)){fs.appendFileSync('/tmp/push.jsonl',JSON.stringify({u:String(u),h:o.headers,b:Buffer.from(o.body).toString('base64')})+'\n');return new Response(null,{status:String(u).includes('mort')?410:201})}return vrai(u,o)};
await import(process.env.RACINE+'/supabase/functions/alertes/index.ts').catch(()=>{});const fa=fn;
await import(process.env.RACINE+'/supabase/functions/comptes/index.ts');
http.createServer(async(q,r)=>{const B=[];for await(const c of q)B.push(c);const body=B.length?Buffer.concat(B):undefined;
 const H={};for(const k of ['content-type','authorization','apikey'])if(q.headers[k])H[k]=q.headers[k];
 let x;
 if(q.url.startsWith('/functions/v1/alertes'))x=await fa(new Request('http://127.0.0.1'+q.url,{method:q.method,body}));
 else if(q.url.startsWith('/functions/v1/comptes'))x=await fn(new Request('http://127.0.0.1'+q.url,{method:q.method,headers:H,body}));
 else{if(!H.apikey){r.writeHead(401);return r.end('{"message":"No API key"}')}
  if(H.apikey=='sb_secret_local'&&!H.authorization)H.authorization='Bearer '+SR;delete H.apikey;
  const u=q.url.startsWith('/auth/v1/')?'http://127.0.0.1:9999'+q.url.slice(8):'http://127.0.0.1:3300'+q.url.slice(8);
  if(process.env.TRACE)console.log(q.method,q.url);
  x=await fetch(u,{method:q.method,headers:H,body})}
 const t=Buffer.from(await x.arrayBuffer());const o={};x.headers.forEach((v,k)=>{if(!['content-encoding','content-length','transfer-encoding','connection'].includes(k))o[k]=v});r.writeHead(x.status,o);r.end(t)}).listen(5400,'127.0.0.1');
