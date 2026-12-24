-- Alertes sur le téléphone : une affiche est signalée arrachée ou recouverte dans une ville que l'on suit.
-- À lancer après adresses.sql. Demande l'extension pg_net. La fonction Edge « alertes » fait l'envoi.
--   app_abimee / app_couvrir -> prive.alerter -> table prive.alertes -> fonction « alertes » -> téléphones

create table prive.suivis (
  membre uuid primary key references prive.membres(id) on delete cascade,
  villes text[] not null default '{}'
);
create table prive.appareils (
  adresse text primary key check (length(adresse) < 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  membre uuid not null references prive.membres(id) on delete cascade,
  cree timestamptz not null default now()
);
create index on prive.appareils (membre);
create table prive.alertes (
  id bigint generated always as identity primary key,
  type text not null check (type in ('arrachee', 'recouverte', 'essai')),
  panneau text,
  ville text,
  lieu text,
  affiche text,
  autre text,
  nb int,
  par uuid references prive.membres(id) on delete set null,
  par_nom text,
  appareil text,
  cree timestamptz not null default now(),
  partie timestamptz
);
create index on prive.alertes (cree);
create index on prive.alertes (par);
-- Clés qui signent les envois, créées par la fonction « alertes » à son premier appel. Et l'adresse de cette fonction.
create table prive.envoi (
  id boolean primary key default true check (id),
  url text not null,
  publique text,
  privee jsonb
);
alter table prive.suivis enable row level security;
alter table prive.appareils enable row level security;
alter table prive.alertes enable row level security;
alter table prive.envoi enable row level security;
insert into prive.envoi (url) values ('https://rfajeswrceyvcwgwyegd.supabase.co/functions/v1/alertes');

-- « Égly » -> « egly », comme dans la page.
create function prive.sans_accent(t text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(normalize(t, NFD), '[^a-zA-Z]+', '', 'g'))
$$;

-- Ville et adresse d'un panneau : dans sa fiche s'il a été ajouté depuis l'appli, sinon dans la liste de départ.
create function prive.ou_est(panneau text, v jsonb, out ville text, out lieu text)
language plpgsql stable security definer set search_path = '' as $$
declare k text := split_part(panneau, '-', 1); s text := split_part(panneau, '-', 2); r int; l text;
begin
  if v ? 'c' and v ? 'p' then ville := v ->> 'c'; lieu := v ->> 'p'; return; end if;
  if panneau !~ '^[ms]-[a-z]+-[0-9]{1,3}$' then return; end if;
  r := split_part(panneau, '-', 3)::int;
  select x into l from prive.base b, unnest(string_to_array(b.data ->> k, E'\n')) x
    where prive.sans_accent(split_part(x, '|', 1)) = s limit 1;
  ville := nullif(split_part(l, '|', 1), ''); lieu := nullif(split_part(l, '|', r + 1), '');
end $$;

-- Partis amis : leur affiche sur un panneau n'est pas un souci.
create function prive.amis() returns text[]
language sql immutable set search_path = '' as $$ select array['Rassemblement national', 'Identité-Libertés'] $$;

-- Une alerte par changement : affiche arrachée, ou panneau pris par un parti qui n'est pas ami.
create function prive.alerter(genre text, panneau text, v jsonb, autre text, m prive.membres) returns void
language plpgsql security definer set search_path = '' as $$
declare o record; h jsonb;
begin
  select x into h from jsonb_array_elements(coalesce(v -> 'h', '[]')) with ordinality a(x, n) where not x ? 'r' order by n limit 1;
  if genre = 'arrachee' and h is null or autre = any (prive.amis()) then return; end if;
  o := prive.ou_est(panneau, v);
  if o.ville is null then return; end if;
  if not exists (select 1 from prive.suivis s join prive.appareils a on a.membre = s.membre
                 where prive.sans_accent(o.ville) = any (s.villes) and s.membre <> m.id) then return; end if;
  delete from prive.alertes a where a.cree < now() - interval '30 days';
  insert into prive.alertes (type, panneau, ville, lieu, affiche, autre, nb, par, par_nom)
  values (genre, panneau, o.ville, o.lieu, h ->> 'p', autre,
    case when v ->> 'nb' ~ '^[0-9]{1,2}$' then (v ->> 'nb')::int end, m.id, m.nom);
  perform prive.prevenir();
end $$;

-- Réveille la fonction d'envoi. Un souci ici ne doit jamais empêcher d'enregistrer le signalement.
create function prive.prevenir() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := e.url, body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb)
  from prive.envoi e;
exception when others then raise warning 'alerte non partie : %', sqlerrm;
end $$;

create or replace function public.app_abimee(panneau text, oui boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb; z jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if jsonb_array_length(coalesce(v -> 'h', '[]')) = 0 then
    raise exception using errcode = 'PT409', message = 'Aucune affiche n''est collée sur ce panneau.';
  end if;
  z := prive.ranger(c, (v - 'cv') || jsonb_build_object('gone', coalesce(oui, false)));
  if coalesce(oui, false) and not coalesce((v ->> 'gone')::boolean, false) then
    perform prive.alerter('arrachee', panneau, v, null, m);
  end if;
  return z;
end $$;

create or replace function public.app_couvrir(panneau text, affiche text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb; n jsonb; z jsonb;
begin
  affiche := nullif(btrim(coalesce(affiche, '')), '');
  if panneau is null or panneau !~ '^[a-z0-9-]{1,80}$' or length(affiche) > 80 then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v ->> 'k' = 'x' then raise exception using errcode = 'PT409', message = 'Ce panneau a été supprimé.'; end if;
  n := coalesce(v, '{}') - 'cv';
  if affiche is not null then
    n := n || jsonb_build_object('cv', jsonb_build_object('p', affiche, 'at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint));
  end if;
  z := prive.ranger(c, n);
  if affiche is not null and v -> 'cv' ->> 'p' is distinct from affiche then
    perform prive.alerter('recouverte', panneau, v, affiche, m);
  end if;
  return z;
end $$;

-- ---- Réglages de chacun

create function public.app_alertes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  return jsonb_build_object(
    'cle', (select e.publique from prive.envoi e),
    'villes', coalesce((select to_jsonb(s.villes) from prive.suivis s where s.membre = m.id), '[]'),
    'appareils', (select coalesce(jsonb_agg(prive.empreinte(a.adresse)), '[]') from prive.appareils a where a.membre = m.id));
end $$;

create function public.app_alertes_villes(villes text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  if villes is null or cardinality(villes) > 100 or exists (select 1 from unnest(villes) x where x is null or x !~ '^[a-z]{2,60}$') then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  insert into prive.suivis (membre, villes) values (m.id, app_alertes_villes.villes)
  on conflict (membre) do update set villes = excluded.villes;
end $$;

-- Un téléphone n'appartient qu'à une personne : la dernière connectée dessus.
-- L'adresse doit être celle d'un service de notifications connu : la fonction lui envoie des messages.
create function public.app_alertes_appareil(adresse text, p256dh text, auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  if adresse is null or adresse !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/[!-~]+$'
    or length(adresse) >= 1000 or coalesce(p256dh, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(auth, '') !~ '^[A-Za-z0-9_-]{16,40}$' then
    raise exception using errcode = 'PT400', message = 'Ce téléphone ne peut pas recevoir d''alertes.';
  end if;
  insert into prive.appareils as a (adresse, p256dh, auth, membre)
  values (app_alertes_appareil.adresse, app_alertes_appareil.p256dh, app_alertes_appareil.auth, m.id)
  on conflict on constraint appareils_pkey do update set p256dh = excluded.p256dh, auth = excluded.auth, membre = excluded.membre;
  delete from prive.appareils a where a.membre = m.id and a.adresse not in
    (select b.adresse from prive.appareils b where b.membre = m.id order by b.cree desc, b.adresse limit 5);
end $$;

create function public.app_alertes_couper(adresse text) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  delete from prive.appareils a where a.adresse = app_alertes_couper.adresse and a.membre = m.id;
end $$;

create function public.app_alertes_essai(adresse text) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  if not exists (select 1 from prive.appareils a where a.adresse = app_alertes_essai.adresse and a.membre = m.id) then
    raise exception using errcode = 'PT409', message = 'Les alertes ne sont pas activées sur ce téléphone.';
  end if;
  if exists (select 1 from prive.alertes a where a.type = 'essai' and a.par = m.id and a.cree > now() - interval '15 seconds') then
    raise exception using errcode = 'PT429', message = 'Un essai vient de partir. Attendez quelques secondes.';
  end if;
  insert into prive.alertes (type, par, par_nom, appareil) values ('essai', m.id, m.nom, app_alertes_essai.adresse);
  perform prive.prevenir();
end $$;

-- ---- Réservé à la fonction « alertes » (service_role)

create function public.srv_cle(publique text default null, privee jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if srv_cle.publique is not null and srv_cle.privee is not null then
    update prive.envoi e set publique = srv_cle.publique, privee = srv_cle.privee where e.id and e.publique is null;
  end if;
  return (select jsonb_build_object('publique', e.publique, 'privee', e.privee) from prive.envoi e);
end $$;

-- Rend les alertes à envoyer et les marque parties. Un signalement attend 12 secondes, le temps de l'annuler :
-- s'il n'est plus vrai à ce moment-là, il ne part pas. « encore » : il en reste qui attendent.
create function public.srv_alertes() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare z jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('alertes'));
  with pretes as (
    update prive.alertes a set partie = now()
    where a.partie is null and a.cree > now() - interval '1 hour' and (a.type = 'essai' or a.cree <= now() - interval '12 seconds')
    returning a.*
  )
  select jsonb_agg(jsonb_build_object('type', p.type, 'panneau', p.panneau, 'ville', p.ville, 'lieu', p.lieu, 'affiche', p.affiche,
      'autre', p.autre, 'nb', p.nb, 'par', p.par_nom, 'appareils', q.l)) into z
  from pretes p cross join lateral (
    select jsonb_agg(jsonb_build_object('a', a.adresse, 'p', a.p256dh, 's', a.auth)) l
    from prive.appareils a join prive.membres m on m.id = a.membre and m.actif
    where case when p.type = 'essai' then a.adresse = p.appareil and a.membre = p.par
      else a.membre is distinct from p.par
        and exists (select 1 from prive.suivis s where s.membre = a.membre and prive.sans_accent(p.ville) = any (s.villes))
        and exists (select 1 from prive.docs d where d.chemin = 'panels/' || p.panneau and d.data ->> 'k' is distinct from 'x'
          and case p.type when 'arrachee' then coalesce((d.data ->> 'gone')::boolean, false) else d.data -> 'cv' ->> 'p' = p.autre end) end
  ) q where q.l is not null;
  return jsonb_build_object('alertes', coalesce(z, '[]'),
    'encore', exists (select 1 from prive.alertes a where a.partie is null and a.cree > now() - interval '1 hour'));
end $$;

create function public.srv_appareil_mort(adresse text) returns void
language sql security definer set search_path = '' as $$
  delete from prive.appareils a where a.adresse = srv_appareil_mort.adresse
$$;

revoke all on function prive.amis(), prive.sans_accent(text), prive.ou_est(text, jsonb), prive.alerter(text, text, jsonb, text, prive.membres), prive.prevenir() from public, anon, authenticated;
revoke all on function public.app_alertes(), public.app_alertes_villes(text[]), public.app_alertes_appareil(text, text, text), public.app_alertes_couper(text), public.app_alertes_essai(text) from public, anon, service_role;
grant execute on function public.app_alertes(), public.app_alertes_villes(text[]), public.app_alertes_appareil(text, text, text), public.app_alertes_couper(text), public.app_alertes_essai(text) to authenticated;
revoke all on function public.srv_cle(text, jsonb), public.srv_alertes(), public.srv_appareil_mort(text) from public, anon, authenticated;
grant execute on function public.srv_cle(text, jsonb), public.srv_alertes(), public.srv_appareil_mort(text) to service_role;
