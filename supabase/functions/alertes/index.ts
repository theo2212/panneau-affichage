// Envoie les alertes en attente aux téléphones (Web Push : RFC 8291 pour le chiffrement, RFC 8292 pour la signature).
// Publique (verify_jwt = false), sans risque : elle ne lit rien de la demande. Elle vide la file prive.alertes, rien d'autre.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SITE = Deno.env.get('SITE') ?? 'https://panneau-affichage.onrender.com';
const ATTENTE = Number(Deno.env.get('ATTENTE') ?? 13000);
const CLE = (() => {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    const v = k.default ?? Object.values(k)[0];
    if (typeof v === 'string' && v) return v;
  } catch { /* ancienne variable ci-dessous */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
})();
async function rpc(f: string, a: unknown = {}) {
  const h: Record<string, string> = { apikey: CLE, 'Content-Type': 'application/json' };
  if (!CLE.startsWith('sb_')) h.Authorization = 'Bearer ' + CLE;
  const r = await fetch(`${URL_}/rest/v1/rpc/${f}`, { method: 'POST', headers: h, body: JSON.stringify(a) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${f} ${r.status}`);
  return t ? JSON.parse(t) : null;
}

const oct = (t: string) => new TextEncoder().encode(t);
const b64 = (o: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(o as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const colle = (...L: Uint8Array[]) => {
  const r = new Uint8Array(L.reduce((n, l) => n + l.length, 0));
  let i = 0;
  for (const l of L) { r.set(l, i); i += l.length; }
  return r;
};
async function hmac(cle: Uint8Array, d: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', cle, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, d));
}

// Le message est illisible pour Apple ou Google : seul le téléphone a la clé.
async function chiffrer(texte: string, p256dh: string, auth: string) {
  const eux = de64(p256dh), sel = crypto.getRandomValues(new Uint8Array(16)), un = new Uint8Array([1]);
  const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const nous = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey));
  const pub = await crypto.subtle.importKey('raw', eux, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const commun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, k.privateKey, 256));
  const ikm = await hmac(await hmac(de64(auth), commun), colle(oct('WebPush: info\0'), eux, nous, un));
  const prk = await hmac(sel, ikm);
  const cle = (await hmac(prk, colle(oct('Content-Encoding: aes128gcm\0'), un))).slice(0, 16);
  const iv = (await hmac(prk, colle(oct('Content-Encoding: nonce\0'), un))).slice(0, 12);
  const aes = await crypto.subtle.importKey('raw', cle, 'AES-GCM', false, ['encrypt']);
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, colle(oct(texte), new Uint8Array([2]))));
  return colle(sel, new Uint8Array([0, 0, 16, 0, 65]), nous, corps);
}

// Clé qui signe les envois : créée une seule fois, gardée dans la base.
async function cleEnvoi() {
  let c = await rpc('srv_cle');
  if (!c?.publique) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    c = await rpc('srv_cle', { publique: b64(await crypto.subtle.exportKey('raw', k.publicKey)), privee: await crypto.subtle.exportKey('jwk', k.privateKey) });
  }
  const { kty, crv, x, y, d } = c.privee;
  return { publique: c.publique as string, privee: await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
}
async function signature(k: { publique: string; privee: CryptoKey }, adresse: string) {
  const t = b64(oct(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' +
    b64(oct(JSON.stringify({ aud: new URL(adresse).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
  const s = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.privee, oct(t));
  return `vapid t=${t}.${b64(s)}, k=${k.publique}`;
}

function message(a: any) {
  if (a.type === 'essai') return { titre: 'Les alertes marchent', corps: 'Vous recevrez un message comme celui-ci quand une affiche sera arrachée ou recouverte dans vos villes.' };
  if (a.type === 'demande') return { titre: 'Une personne attend votre accord', corps: `${a.par} a créé son compte. Touchez pour choisir ce qu'elle pourra faire.`, page: 'comptes' };
  const nb = a.nb ? ` Prévoir ${a.nb} affiche${a.nb > 1 ? 's' : ''}.` : '', par = a.par ? ` Signalé par ${a.par}.` : '';
  return a.type === 'arrachee'
    ? { titre: `${a.ville} : affiche arrachée`, corps: `${a.lieu}. L'affiche ${a.affiche} n'est plus là.${nb}${par}`, panneau: a.panneau }
    : { titre: `${a.ville} : ${a.affiche ? 'affiche recouverte' : 'panneau pris'}`, corps: `${a.lieu}. ${a.autre} a collé ${a.affiche ? `sur votre affiche ${a.affiche}` : 'sur ce panneau'}.${nb}${par}`, panneau: a.panneau };
}

async function envoyer() {
  const k = await cleEnvoi();
  for (let tour = 0; tour < 4; tour++) {
    const z = await rpc('srv_alertes');
    await Promise.all(z.alertes.flatMap((a: any) => {
      const m = JSON.stringify(message(a));
      return a.appareils.map(async (t: any) => {
        try {
          const r = await fetch(t.a, {
            method: 'POST', body: await chiffrer(m, t.p, t.s), signal: AbortSignal.timeout(15000),
            headers: { Authorization: await signature(k, t.a), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
          });
          await r.body?.cancel();
          if (r.status === 404 || r.status === 410) await rpc('srv_appareil_mort', { adresse: t.a }); // appli supprimée du téléphone
          else if (!r.ok) console.error('envoi refusé', new URL(t.a).host, r.status);
          else console.log('envoyé', a.type, new URL(t.a).host, r.status);
        } catch (e: any) { console.error('envoi impossible', String(e?.message ?? e)); }
      });
    }));
    if (!z.encore) return;
    await new Promise((r) => setTimeout(r, ATTENTE));
  }
}

Deno.serve((req: Request) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const p = envoyer().catch((e) => console.error(String(e?.message ?? e)));
  const er = (globalThis as any).EdgeRuntime;
  if (er?.waitUntil) { er.waitUntil(p); return new Response(null, { status: 202 }); }
  return p.then(() => new Response(null, { status: 204 }));
});
