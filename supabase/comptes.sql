-- Comptes et droits. À lancer après schema.sql.
-- Rôles : lecteur (1) < colleur (2) < responsable (3) < admin (4).
-- Personne ne peut s'inscrire seul : un compte naît d'un lien d'invitation créé par un administrateur.

create table prive.membres (
  id uuid primary key references auth.users(id) on delete cascade,
  nom text not null check (length(btrim(nom)) between 1 and 60),
  identifiant text not null unique check (identifiant ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  role text not null check (role in ('lecteur', 'colleur', 'responsable', 'admin')),
  actif boolean not null default true,
  cree timestamptz not null default now(),
  vu timestamptz
);
create table prive.invitations (
  id uuid primary key default gen_random_uuid(),
  empreinte text not null unique,
  type text not null default 'compte' check (type in ('compte', 'mdp')),
  nom text not null check (length(btrim(nom)) between 1 and 60),
  role text check (role in ('lecteur', 'colleur', 'responsable', 'admin')),
  membre uuid references prive.membres(id) on delete cascade,
  cree_par uuid references prive.membres(id) on delete set null,
  cree timestamptz not null default now(),
  expire timestamptz not null,
  identifiant text,
  prise timestamptz,
  utilisee timestamptz,
  check ((type = 'compte' and role is not null and membre is null) or (type = 'mdp' and membre is not null))
);
create index on prive.invitations (membre);
create index on prive.invitations (cree_par);
alter table prive.membres enable row level security;
alter table prive.invitations enable row level security;

create function prive.niveau(role text) returns int
language sql immutable set search_path = '' as $$
  select case role when 'admin' then 4 when 'responsable' then 3 when 'colleur' then 2 when 'lecteur' then 1 else 0 end
$$;

create function prive.empreinte(jeton text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(jeton, 'UTF8')), 'hex')
$$;

-- Le compte de la personne connectée. Refuse si le compte est désactivé, la session fermée ou le rôle trop bas.
create function prive.moi(mini int) returns prive.membres
language plpgsql stable security definer set search_path = '' as $$
declare m prive.membres;
begin
  select x.* into m from prive.membres x
  where x.id = (select auth.uid()) and x.actif
    and exists (select 1 from auth.sessions s where s.user_id = x.id and s.id::text = (select auth.jwt()) ->> 'session_id');
  if not found then
    raise exception using errcode = 'PT401', message = 'Compte inconnu, désactivé ou déconnecté.';
  end if;
  if prive.niveau(m.role) < mini then
    raise exception using errcode = 'PT403', message = 'Votre compte n''a pas ce droit.';
  end if;
  return m;
end $$;

-- Seules les invitations en cours d'acceptation peuvent créer un utilisateur : l'inscription libre est fermée.
create function prive.sur_invitation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from prive.invitations i
    where i.type = 'compte' and i.utilisee is null and i.prise > now() - interval '1 minute'
      and i.identifiant || '@panneau-affichage.invalid' = new.email
  ) then
    raise exception 'inscription fermee';
  end if;
  return new;
end $$;
create trigger sur_invitation before insert on auth.users for each row execute function prive.sur_invitation();

create function prive.nouveau_lien(type text, nom text, role text, membre uuid, par uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare j text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into prive.invitations (empreinte, type, nom, role, membre, cree_par, expire)
  values (prive.empreinte(j), nouveau_lien.type, btrim(nouveau_lien.nom), nouveau_lien.role, nouveau_lien.membre, par,
    now() + case nouveau_lien.type when 'mdp' then interval '2 days' else interval '7 days' end);
  return j;
end $$;

-- ---- Lecture et écriture pour les personnes connectées

create function public.app_lire() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  update prive.membres x set vu = now() where x.id = m.id and (x.vu is null or x.vu < now() - interval '5 minutes');
  -- Dès qu'un administrateur est connecté, l'ancien lien partagé cesse de marcher.
  if m.role = 'admin' and exists (select 1 from prive.acces) then
    delete from prive.acces a where a.empreinte is not null;
  end if;
  return jsonb_build_object(
    'moi', jsonb_build_object('id', m.id, 'nom', m.nom, 'identifiant', m.identifiant, 'role', m.role),
    'docs', (select coalesce(jsonb_object_agg(d.chemin, d.data), '{}'::jsonb) from prive.docs d));
end $$;

create function prive.ranger(chemin text, data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if data is null or data = '{}'::jsonb then
    delete from prive.docs d where d.chemin = ranger.chemin;
    return null;
  end if;
  if (select count(*) from prive.docs) >= 5000 then
    raise exception using errcode = 'PT409', message = 'La base est pleine.';
  end if;
  insert into prive.docs as d (chemin, data) values (ranger.chemin, ranger.data)
  on conflict on constraint docs_pkey do update set data = excluded.data, maj = now();
  return data;
end $$;

-- Panneaux : « data » est une modification partielle (null = effacer le champ). Les collages passent par app_coller.
-- Remarques : un colleur ne touche qu'aux siennes. Le reste demande le rôle responsable.
create function public.app_ecrire(chemin text, data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); v jsonb; n jsonb;
begin
  if chemin !~ '^(panels|posters|mairies|remarques)/[a-z0-9-]{1,80}$' or (data is not null and jsonb_typeof(data) not in ('object', 'null')) then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  if jsonb_typeof(data) = 'null' then data := null; end if;
  if chemin not like 'remarques/%' then m := prive.moi(3); end if;
  perform pg_advisory_xact_lock(hashtext(chemin));
  select d.data into v from prive.docs d where d.chemin = app_ecrire.chemin;

  if chemin like 'panels/%' then
    if data is null then
      if chemin not like 'panels/p-%' or jsonb_array_length(coalesce(v -> 'h', '[]')) > 0 then
        raise exception using errcode = 'PT409', message = 'Ce panneau ne peut pas être effacé.';
      end if;
      return prive.ranger(chemin, null);
    end if;
    n := jsonb_strip_nulls(coalesce(v, '{}') || (data - 'h' - 'hx'));
    return prive.ranger(chemin, n);
  elsif chemin like 'remarques/%' then
    if v is not null and m.role = 'colleur' and v ->> 'by' is distinct from m.id::text then
      raise exception using errcode = 'PT403', message = 'Cette remarque n''est pas la vôtre.';
    end if;
    if data is null then return prive.ranger(chemin, null); end if;
    n := (data - 'by' - 'n') || case when v is null then jsonb_build_object('by', m.id, 'n', m.nom)
      else jsonb_strip_nulls(jsonb_build_object('by', v -> 'by', 'n', v -> 'n')) end;
    return prive.ranger(chemin, n);
  end if;
  return prive.ranger(chemin, data);
end $$;

create function public.app_coller(panneau text, affiche text, quand bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb; h jsonb; e jsonb;
  maintenant bigint := floor(extract(epoch from clock_timestamp()) * 1000);
begin
  affiche := btrim(coalesce(affiche, '')); quand := coalesce(quand, maintenant);
  if panneau is null or panneau !~ '^[a-z0-9-]{1,80}$' or length(affiche) not between 1 and 80 then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  if quand > maintenant + 120000 or quand < 1577836800000 then
    raise exception using errcode = 'PT400', message = 'La date du collage n''est pas valable.';
  end if;
  if m.role = 'colleur' and not exists (select 1 from prive.docs d where d.chemin like 'posters/%' and d.data ->> 'name' = affiche) then
    raise exception using errcode = 'PT403', message = 'Cette affiche n''est pas dans la liste.';
  end if;
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v ->> 'k' = 'x' then raise exception using errcode = 'PT409', message = 'Ce panneau a été supprimé.'; end if;
  e := jsonb_build_object('p', affiche, 'at', quand, 'by', m.id, 'n', m.nom)
    || case when coalesce((v ->> 'gone')::boolean, false) then '{"g": true}'::jsonb else '{}'::jsonb end;
  select jsonb_agg(t.x order by (t.x ->> 'at')::numeric desc, t.o) into h
  from (select x, o from jsonb_array_elements(jsonb_build_array(e) || coalesce(v -> 'h', '[]')) with ordinality as a(x, o)
        order by (x ->> 'at')::numeric desc, o limit 30) t;
  return prive.ranger(c, (coalesce(v, '{}') - 'hx') || jsonb_build_object('h', h, 'gone', false));
end $$;

-- Retire un collage (le sien, ou n'importe lequel à partir de responsable). remettre = true annule le dernier retrait.
create function public.app_retirer(panneau text, quand bigint, remettre boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb; h jsonb; e jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if remettre then e := v -> 'hx' -> 'e';
    if (e ->> 'at')::bigint is distinct from quand then e := null; end if;
  else select x into e from jsonb_array_elements(coalesce(v -> 'h', '[]')) x where (x ->> 'at')::bigint = quand limit 1;
  end if;
  if e is null then raise exception using errcode = 'PT409', message = 'Ce collage n''existe plus.'; end if;
  if m.role = 'colleur' and e ->> 'by' is distinct from m.id::text then
    raise exception using errcode = 'PT403', message = 'Ce collage n''est pas le vôtre.';
  end if;
  if remettre then
    select jsonb_agg(x order by (x ->> 'at')::numeric desc) into h from jsonb_array_elements(coalesce(v -> 'h', '[]') || jsonb_build_array(e)) x;
    return prive.ranger(c, (v - 'hx') || jsonb_build_object('h', h, 'gone', coalesce(v -> 'hx' -> 'gone', 'false')));
  end if;
  select coalesce(jsonb_agg(x order by o), '[]') into h from jsonb_array_elements(v -> 'h') with ordinality a(x, o)
  where o <> (select min(o2) from jsonb_array_elements(v -> 'h') with ordinality b(x2, o2) where x2 = e);
  return prive.ranger(c, v || jsonb_build_object('h', h, 'gone', coalesce((e ->> 'g')::boolean, false),
    'hx', jsonb_build_object('e', e, 'gone', coalesce((v ->> 'gone')::boolean, false))));
end $$;

create function public.app_abimee(panneau text, oui boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if jsonb_array_length(coalesce(v -> 'h', '[]')) = 0 then
    raise exception using errcode = 'PT409', message = 'Aucune affiche n''est collée sur ce panneau.';
  end if;
  return prive.ranger(c, v || jsonb_build_object('gone', coalesce(oui, false)));
end $$;

-- ---- Gestion des comptes, réservée aux administrateurs.
-- Un administrateur ne peut ni changer ni supprimer son propre compte : il en reste donc toujours un.

create function public.app_comptes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.moi(4);
  return jsonb_build_object(
    'membres', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nom', x.nom, 'identifiant', x.identifiant, 'role', x.role, 'actif', x.actif, 'cree', x.cree, 'vu', x.vu)
      order by prive.niveau(x.role) desc, lower(x.nom)), '[]') from prive.membres x),
    'invitations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'type', i.type, 'nom', i.nom, 'role', i.role, 'expire', i.expire) order by i.cree desc), '[]')
      from prive.invitations i where i.utilisee is null and i.expire > now()));
end $$;

create function public.app_inviter(nom text, role text) returns text
language plpgsql security definer set search_path = '' as $$
declare m prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(4);
  if length(btrim(coalesce(nom, ''))) not between 1 and 60 or prive.niveau(role) = 0 or role is null then
    raise exception using errcode = 'PT400', message = 'Indiquez un nom et un rôle.';
  end if;
  delete from prive.invitations i where i.expire < now() or i.utilisee < now() - interval '30 days';
  if (select count(*) from prive.invitations i where i.utilisee is null) >= 50 then
    raise exception using errcode = 'PT409', message = 'Trop d''invitations en attente. Annulez-en une.';
  end if;
  return prive.nouveau_lien('compte', nom, role, null, m.id);
end $$;

create function public.app_reinit(membre uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare m prive.membres; x prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(4);
  select y.* into x from prive.membres y where y.id = membre;
  if not found then raise exception using errcode = 'PT409', message = 'Ce compte n''existe plus.'; end if;
  delete from prive.invitations i where i.membre = x.id and i.utilisee is null;
  return prive.nouveau_lien('mdp', x.nom, null, x.id, m.id);
end $$;

create function public.app_annuler(invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform prive.moi(4);
  delete from prive.invitations i where i.id = invitation and i.utilisee is null;
end $$;

create function public.app_membre(membre uuid, role text, actif boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(4);
  if membre = m.id then raise exception using errcode = 'PT409', message = 'Vous ne pouvez pas changer vos propres droits.'; end if;
  if role is null or prive.niveau(role) = 0 or actif is null then raise exception using errcode = 'PT400', message = 'Demande invalide.'; end if;
  update prive.membres x set role = app_membre.role, actif = app_membre.actif where x.id = membre;
  if not found then raise exception using errcode = 'PT409', message = 'Ce compte n''existe plus.'; end if;
  if not actif then
    delete from auth.sessions s where s.user_id = membre;
    delete from prive.invitations i where i.membre = app_membre.membre and i.utilisee is null;
  end if;
end $$;

-- Supprime le compte et retire le nom de la personne des collages et des remarques.
create function public.app_supprimer_membre(membre uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(4);
  if membre = m.id then raise exception using errcode = 'PT409', message = 'Vous ne pouvez pas supprimer votre propre compte.'; end if;
  if not exists (select 1 from prive.membres x where x.id = membre) then
    raise exception using errcode = 'PT409', message = 'Ce compte n''existe plus.';
  end if;
  update prive.docs d set data = d.data
      || jsonb_build_object('h', (select coalesce(jsonb_agg(case when x ->> 'by' = membre::text then x - 'by' - 'n' else x end order by o), '[]')
           from jsonb_array_elements(d.data -> 'h') with ordinality a(x, o)))
    where d.chemin like 'panels/%' and jsonb_typeof(d.data -> 'h') = 'array' and d.data::text like '%' || membre::text || '%';
  update prive.docs d set data = d.data - 'hx' where d.chemin like 'panels/%' and d.data -> 'hx' -> 'e' ->> 'by' = membre::text;
  update prive.docs d set data = d.data - 'by' - 'n' where d.chemin like 'remarques/%' and d.data ->> 'by' = membre::text;
  delete from prive.invitations i where i.identifiant = (select x.identifiant from prive.membres x where x.id = app_supprimer_membre.membre);
  delete from auth.users u where u.id = membre;
end $$;

-- ---- Appelées seulement par la fonction serveur « comptes », avec la clé de service.

create function public.srv_invitation(jeton text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('type', i.type, 'nom', i.nom, 'role', i.role, 'identifiant', x.identifiant)
  from prive.invitations i left join prive.membres x on x.id = i.membre
  where i.empreinte = prive.empreinte(jeton) and i.utilisee is null and i.expire > now()
$$;

create function public.srv_prendre(jeton text, identifiant text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i prive.invitations; x prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  select y.* into i from prive.invitations y where y.empreinte = prive.empreinte(jeton) and y.utilisee is null and y.expire > now() for update;
  if not found then raise exception using errcode = 'PT410', message = 'Ce lien n''est plus valable.'; end if;
  if i.prise > now() - interval '1 minute' then raise exception using errcode = 'PT409', message = 'Ce lien est en cours d''utilisation. Réessayez dans une minute.'; end if;
  if i.type = 'mdp' then
    select y.* into x from prive.membres y where y.id = i.membre;
    identifiant := x.identifiant;
  else
    if identifiant is null or identifiant !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then
      raise exception using errcode = 'PT400', message = 'Identifiant : 3 à 30 lettres sans accent, chiffres, points ou tirets.';
    end if;
    if exists (select 1 from prive.membres y where y.identifiant = srv_prendre.identifiant)
      or exists (select 1 from prive.invitations y where y.id <> i.id and y.identifiant = srv_prendre.identifiant and y.utilisee is null and y.prise > now() - interval '1 minute') then
      raise exception using errcode = 'PT409', message = 'Cet identifiant est déjà pris.';
    end if;
  end if;
  update prive.invitations y set prise = now(), identifiant = srv_prendre.identifiant where y.id = i.id;
  return jsonb_build_object('type', i.type, 'membre', i.membre, 'identifiant', identifiant);
end $$;

create function public.srv_rendre(jeton text) returns void
language sql security definer set search_path = '' as $$
  update prive.invitations i set prise = null, identifiant = null where i.empreinte = prive.empreinte(jeton) and i.utilisee is null
$$;

create function public.srv_finir(jeton text, utilisateur uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i prive.invitations;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  select y.* into i from prive.invitations y where y.empreinte = prive.empreinte(jeton) and y.utilisee is null and y.prise is not null for update;
  if not found then raise exception using errcode = 'PT410', message = 'Ce lien n''est plus valable.'; end if;
  if i.type = 'compte' then
    insert into prive.membres (id, nom, identifiant, role) values (utilisateur, i.nom, i.identifiant, i.role);
  else
    delete from auth.sessions s where s.user_id = i.membre;
  end if;
  update prive.invitations y set utilisee = now() where y.id = i.id;
end $$;

-- ---- Droits d'appel
revoke all on function prive.niveau(text), prive.empreinte(text), prive.moi(int), prive.sur_invitation(),
  prive.nouveau_lien(text, text, text, uuid, uuid), prive.ranger(text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.app_lire(), public.app_ecrire(text, jsonb), public.app_coller(text, text, bigint), public.app_retirer(text, bigint, boolean),
  public.app_abimee(text, boolean), public.app_comptes(), public.app_inviter(text, text), public.app_reinit(uuid), public.app_annuler(uuid),
  public.app_membre(uuid, text, boolean), public.app_supprimer_membre(uuid) from public, anon, service_role;
grant execute on function public.app_lire(), public.app_ecrire(text, jsonb), public.app_coller(text, text, bigint), public.app_retirer(text, bigint, boolean),
  public.app_abimee(text, boolean), public.app_comptes(), public.app_inviter(text, text), public.app_reinit(uuid), public.app_annuler(uuid),
  public.app_membre(uuid, text, boolean), public.app_supprimer_membre(uuid) to authenticated;
revoke all on function public.srv_invitation(text), public.srv_prendre(text, text), public.srv_rendre(text), public.srv_finir(text, uuid) from public, anon, authenticated;
grant execute on function public.srv_invitation(text), public.srv_prendre(text, text), public.srv_rendre(text), public.srv_finir(text, uuid) to service_role;
