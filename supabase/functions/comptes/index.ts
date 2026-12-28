// Accepte une invitation : crée le compte, ou change le mot de passe.
// Publique (verify_jwt = false) : le jeton du lien fait foi. Il est vérifié dans la base. Un lien personnel sert une fois.
// Pas de compte sans accord : « accord » est le numéro du texte affiché à côté de la case cochée.
// Un lien de groupe sert à plusieurs personnes, mais les comptes créés n'ont aucun droit tant qu'un administrateur n'a pas répondu.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SITE = Deno.env.get('SITE') ?? 'https://panneau-affichage.onrender.com';
const CLE = (() => {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    const v = k.default ?? Object.values(k)[0];
    if (typeof v === 'string' && v) return v;
  } catch { /* ancienne variable ci-dessous */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
})();
const ENTETES = {
  'Access-Control-Allow-Origin': SITE,
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  Vary: 'Origin',
};
const rep = (statut: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...ENTETES, 'Content-Type': 'application/json' } });

class Refus extends Error {
  statut: number;
  constructor(statut: number, message: string) { super(message); this.statut = statut; }
}
async function api(methode: string, chemin: string, corps?: unknown) {
  const h: Record<string, string> = { apikey: CLE, 'Content-Type': 'application/json' };
  if (!CLE.startsWith('sb_')) h.Authorization = 'Bearer ' + CLE; // anciennes clés au format JWT
  const r = await fetch(URL_ + chemin, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
  const t = await r.text();
  let j: any = null;
  try { j = t ? JSON.parse(t) : null; } catch { /* corps non JSON */ }
  if (r.ok) return j;
  if (String(j?.code ?? '').startsWith('PT')) throw new Refus(r.status, j.message);
  const e: any = new Error(`${methode} ${chemin.split('?')[0].replace(/[0-9a-f-]{36}/, ':id')} ${r.status} ${j?.error_code ?? j?.code ?? ''}`);
  e.code = j?.error_code;
  throw e;
}
const rpc = (f: string, a: unknown) => api('POST', '/rest/v1/rpc/' + f, a);

function mauvais(mdp: string, id: string): string | null {
  const m = mdp.toLowerCase();
  if ([...mdp].length < 10) return 'Le mot de passe doit faire au moins 10 caractères.';
  if (new TextEncoder().encode(mdp).length > 72) return 'Le mot de passe est trop long (72 caractères au maximum).';
  if (id && m.includes(id) || new Set(m).size < 4 || /^(?:0?123456789\d*|azertyuiop.*|qwertyuiop.*|motdepasse.*|password.*)$/.test(m)) return 'Ce mot de passe est trop facile à deviner.';
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: ENTETES });
  if (req.method !== 'POST') return rep(405, { message: 'Méthode refusée.' });
  try {
    const brut = await req.text();
    if (brut.length > 2000) throw new Refus(413, 'Demande trop longue.');
    let b: any;
    try { b = JSON.parse(brut); } catch { throw new Refus(400, 'Demande invalide.'); }
    const jeton = String(b?.jeton ?? '');
    if (!/^[0-9a-f]{48}$/.test(jeton)) throw new Refus(410, "Ce lien n'est plus valable.");

    if (b.action === 'verifier') {
      const i = await rpc('srv_invitation', { jeton });
      if (!i) throw new Refus(410, "Ce lien n'est plus valable.");
      return rep(200, i);
    }
    if (b.action !== 'accepter') throw new Refus(400, 'Demande invalide.');

    const mdp = String(b.mdp ?? '');
    const voulu = String(b.identifiant ?? '').trim().toLowerCase();
    let m = mauvais(mdp, voulu);
    if (m) throw new Refus(400, m);
    const p = await rpc('srv_prendre', { jeton, identifiant: voulu || null, nom: String(b.nom ?? '').slice(0, 200) });
    const suite = p.jeton ?? jeton; // lien de groupe : l'inscription a son propre jeton
    let neuf: string | null = null;
    try {
      if (p.type === 'compte' && !Number.isInteger(b.accord)) throw new Refus(400, 'Cochez la case pour donner votre accord. Si vous ne la voyez pas, rechargez la page.');
      m = mauvais(mdp, p.identifiant);
      if (m) throw new Refus(400, m);
      if (p.type === 'compte') {
        const u = await api('POST', '/auth/v1/admin/users', { email: p.identifiant + '@panneau-affichage.invalid', password: mdp, email_confirm: true });
        neuf = u.id;
      } else await api('PUT', '/auth/v1/admin/users/' + p.membre, { password: mdp });
      await rpc('srv_finir', { jeton: suite, utilisateur: neuf, accord: p.type === 'compte' ? b.accord : null, classement: b.classement === true });
    } catch (e: any) {
      if (neuf) await api('DELETE', '/auth/v1/admin/users/' + neuf).catch(() => {});
      await rpc('srv_rendre', { jeton: suite }).catch(() => {});
      if (e.code === 'weak_password') throw new Refus(400, 'Ce mot de passe est trop facile à deviner.');
      if (e.code === 'email_exists') throw new Refus(409, 'Cet identifiant est déjà pris.');
      throw e;
    }
    return rep(200, { identifiant: p.identifiant });
  } catch (e: any) {
    if (e instanceof Refus) return rep(e.statut, { message: e.message });
    console.error(String(e?.message ?? e)); // jamais le corps de la demande : il contient un mot de passe
    return rep(500, { message: 'Le serveur a un souci. Réessayez dans un instant.' });
  }
});
