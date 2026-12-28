-- Lien de groupe : un seul lien pour plusieurs personnes (un groupe WhatsApp, par exemple). Chacun crée son compte, sans aucun
-- droit (rôle « attente », niveau 0), puis un administrateur choisit ce que la personne pourra faire. À passer après alertes.sql.
-- Le lien ne donne accès à rien : il est gardé en clair pour qu'un administrateur puisse le renvoyer.

alter table prive.membres drop constraint membres_role_check,
  add constraint membres_role_check check (role in ('attente', 'lecteur', 'colleur', 'responsable', 'admin'));
alter table prive.invitations drop constraint invitations_role_check, drop constraint invitations_type_check, drop constraint invitations_check,
  add column lien text,
  add constraint invitations_role_check check (role in ('attente', 'lecteur', 'colleur', 'responsable', 'admin')),
  add constraint invitations_type_check check (type in ('compte', 'mdp', 'groupe')),
  add constraint invitations_check check ((type = 'compte' and role is not null and membre is null) or (type = 'mdp' and membre is not null)
    or (type = 'groupe' and role is null and membre is null)),
  add constraint invitations_lien_check check (lien is null or type = 'groupe');
alter table prive.alertes drop constraint alertes_type_check,
  add constraint alertes_type_check check (type in ('arrachee', 'recouverte', 'essai', 'demande'));

-- Le lien du groupe : toujours le même pendant 30 jours, sauf si un administrateur l'annule (app_annuler).
create function public.app_groupe() returns text
language plpgsql security definer set search_path = '' as $$
declare m prive.membres; j text;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(4);
  select i.lien into j from prive.invitations i where i.type = 'groupe' and i.expire > now() + interval '1 day' order by i.cree desc limit 1;
  if found then return j; end if;
  delete from prive.invitations i where i.type = 'groupe' and i.expire < now();
  j := prive.nouveau_lien('groupe', 'Groupe', null, null, m.id);
  update prive.invitations i set lien = j, expire = now() + interval '30 days' where i.empreinte = prive.empreinte(j);
  return j;
end $$;

create or replace function public.app_comptes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.moi(4);
  return jsonb_build_object(
    'membres', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nom', x.nom, 'identifiant', x.identifiant, 'role', x.role, 'actif', x.actif, 'cree', x.cree, 'vu', x.vu)
      order by prive.niveau(x.role) desc, lower(x.nom)), '[]') from prive.membres x),
    'groupe', (select jsonb_build_object('id', i.id, 'expire', i.expire) from prive.invitations i
      where i.type = 'groupe' and i.expire > now() order by i.cree desc limit 1),
    'invitations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'type', i.type, 'nom', i.nom, 'role', i.role, 'expire', i.expire) order by i.cree desc), '[]')
      from prive.invitations i where i.utilisee is null and i.expire > now() and i.type <> 'groupe' and i.role is distinct from 'attente'));
end $$;

-- Une personne en attente peut se connecter, mais ne reçoit que son nom : ni panneau, ni ville, ni personne.
create or replace function public.app_lire() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(0); tout boolean := prive.niveau(m.role) >= 3; qui jsonb;
begin
  update prive.membres x set vu = now() where x.id = m.id and (x.vu is null or x.vu < now() - interval '5 minutes');
  qui := jsonb_build_object('id', m.id, 'nom', m.nom, 'identifiant', m.identifiant, 'role', m.role);
  if prive.niveau(m.role) < 1 then return jsonb_build_object('moi', qui, 'docs', '{}'::jsonb); end if;
  if m.role = 'admin' and exists (select 1 from prive.acces) then
    delete from prive.acces a where a.empreinte is not null;
  end if;
  return jsonb_build_object(
    'moi', qui,
    'demandes', case when m.role = 'admin' then (select count(*) from prive.membres x where x.role = 'attente' and x.actif) end,
    'base', (select b.data from prive.base b),
    'docs', (select coalesce(jsonb_object_agg(d.chemin,
        case when d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text then d.data else d.data - 'f' - 'c' - 'lu' end), '{}'::jsonb)
      from prive.docs d
      where d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text
        or (d.data ? 'id' and coalesce(d.data ->> 'ok', 'false') <> 'true')));
end $$;

-- Avec un lien de groupe, chaque inscription passe par une invitation à elle, valable dix minutes, que la fonction « comptes » termine.
drop function public.srv_prendre(text, text);
create function public.srv_prendre(jeton text, identifiant text, nom text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i prive.invitations; x prive.membres; qui text := btrim(regexp_replace(coalesce(srv_prendre.nom, ''), '\s+', ' ', 'g')); j text := srv_prendre.jeton; g boolean;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  select y.* into i from prive.invitations y where y.empreinte = prive.empreinte(j) and y.utilisee is null and y.expire > now() for update;
  if not found then raise exception using errcode = 'PT410', message = 'Ce lien n''est plus valable.'; end if;
  g := i.type = 'groupe';
  if g then
    if length(qui) not between 2 and 60 then raise exception using errcode = 'PT400', message = 'Indiquez votre prénom et votre nom.'; end if;
    if (select count(*) from prive.membres y where y.role = 'attente') >= 40 then
      raise exception using errcode = 'PT409', message = 'Trop de personnes attendent déjà. Prévenez la personne qui gère l''appli.';
    end if;
  elsif i.prise > now() - interval '1 minute' then
    raise exception using errcode = 'PT409', message = 'Ce lien est en cours d''utilisation. Réessayez dans une minute.';
  end if;
  if i.type = 'mdp' then
    select y.* into x from prive.membres y where y.id = i.membre;
    identifiant := x.identifiant;
  else
    if identifiant is null or identifiant !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then
      raise exception using errcode = 'PT400', message = 'Identifiant : 3 à 30 lettres sans accent, chiffres, points ou tirets.';
    end if;
    if exists (select 1 from prive.membres y where y.identifiant = srv_prendre.identifiant)
      or exists (select 1 from prive.invitations y where y.id <> i.id and y.identifiant = srv_prendre.identifiant and y.utilisee is null and y.prise > now() - interval '1 minute') then
      raise exception using errcode = 'PT409', message = 'Cet identifiant est déjà pris. Ajoutez un chiffre, par exemple.';
    end if;
  end if;
  if g then
    delete from prive.invitations y where y.role = 'attente' and y.expire < now();
    j := prive.nouveau_lien('compte', qui, 'attente', null, i.cree_par);
    update prive.invitations y set expire = now() + interval '10 minutes' where y.empreinte = prive.empreinte(j) returning y.* into i;
  end if;
  update prive.invitations y set prise = now(), identifiant = srv_prendre.identifiant where y.id = i.id;
  return jsonb_build_object('type', i.type, 'membre', i.membre, 'identifiant', srv_prendre.identifiant, 'jeton', j);
end $$;

create or replace function public.srv_rendre(jeton text) returns void
language sql security definer set search_path = '' as $$
  delete from prive.invitations i where i.empreinte = prive.empreinte(srv_rendre.jeton) and i.utilisee is null and i.role = 'attente';
  update prive.invitations i set prise = null, identifiant = null where i.empreinte = prive.empreinte(srv_rendre.jeton) and i.utilisee is null;
$$;

create or replace function public.srv_finir(jeton text, utilisateur uuid) returns void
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
  -- prévenir les administrateurs qui ont activé les alertes
  if i.role = 'attente' and exists (select 1 from prive.appareils a join prive.membres x on x.id = a.membre and x.actif and x.role = 'admin') then
    insert into prive.alertes (type, par, par_nom) values ('demande', utilisateur, i.nom);
    perform prive.prevenir();
  end if;
end $$;

-- Rend les alertes à envoyer et les marque parties. Un signalement attend 12 secondes, le temps de l'annuler.
-- Une demande d'accès part tout de suite, aux administrateurs seulement, et plus du tout si la réponse est déjà donnée.
create or replace function public.srv_alertes() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare z jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('alertes'));
  with pretes as (
    update prive.alertes a set partie = now()
    where a.partie is null and a.cree > now() - interval '1 hour' and (a.type in ('essai', 'demande') or a.cree <= now() - interval '12 seconds')
    returning a.*
  )
  select jsonb_agg(jsonb_build_object('type', p.type, 'panneau', p.panneau, 'ville', p.ville, 'lieu', p.lieu, 'affiche', p.affiche,
      'autre', p.autre, 'nb', p.nb, 'par', p.par_nom, 'appareils', q.l)) into z
  from pretes p cross join lateral (
    select jsonb_agg(jsonb_build_object('a', a.adresse, 'p', a.p256dh, 's', a.auth)) l
    from prive.appareils a join prive.membres m on m.id = a.membre and m.actif
    where case p.type
      when 'essai' then a.adresse = p.appareil and a.membre = p.par
      when 'demande' then m.role = 'admin' and exists (select 1 from prive.membres y where y.id = p.par and y.role = 'attente')
      else a.membre is distinct from p.par
        and exists (select 1 from prive.suivis s where s.membre = a.membre and prive.sans_accent(p.ville) = any (s.villes))
        and exists (select 1 from prive.docs d where d.chemin = 'panels/' || p.panneau and d.data ->> 'k' is distinct from 'x'
          and case p.type when 'arrachee' then coalesce((d.data ->> 'gone')::boolean, false) else d.data -> 'cv' ->> 'p' = p.autre end) end
  ) q where q.l is not null;
  return jsonb_build_object('alertes', coalesce(z, '[]'),
    'encore', exists (select 1 from prive.alertes a where a.partie is null and a.cree > now() - interval '1 hour'));
end $$;

revoke all on function public.app_groupe() from public, anon, service_role;
grant execute on function public.app_groupe() to authenticated;
revoke all on function public.srv_prendre(text, text, text) from public, anon, authenticated;
grant execute on function public.srv_prendre(text, text, text) to service_role;
