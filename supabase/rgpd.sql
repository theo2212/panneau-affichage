-- Données personnelles : l'accord de chaque personne, l'effacement automatique, voir et effacer ses données.
-- À lancer après groupe.sql. Demande l'extension pg_cron. Puis, à la main (le nom n'est pas dans le dépôt, qui est public) :
--   insert into prive.responsable (nom, mail) values ('Prénom Nom', 'adresse@exemple.fr');
-- Avoir un compte ici peut montrer une opinion politique : sans accord exprès, ces données sont interdites (article 9 du RGPD).

create table prive.responsable (
  id boolean primary key default true check (id),
  nom text not null check (length(btrim(nom)) between 1 and 80),
  mail text not null check (mail ~ '^[^@\s<>"]+@[^@\s<>"]+$')
);
alter table prive.responsable enable row level security;

-- La preuve de l'accord : sa date, et le numéro du texte affiché ce jour-là (TEXTE dans public/app.js ; l'historique du dépôt garde chaque version).
-- Pour redemander l'accord à tout le monde après un changement important : augmenter les deux numéros.
-- Le classement est un autre usage : il demande un choix à part, facultatif, que chacun change quand il veut.
alter table prive.membres add column accord timestamptz, add column accord_texte int, add column classe boolean not null default false;
create function prive.texte_accord() returns int language sql immutable set search_path = '' as $$ select 1 $$;
create function prive.accord(m prive.membres) returns boolean language sql immutable set search_path = '' as $$
  select m.accord is not null and coalesce(m.accord_texte, 0) >= prive.texte_accord()
$$;

-- Le classement après l'effacement des noms : un total par personne et par mois, sans dire où ni quand.
create table prive.points (
  membre uuid not null references prive.membres(id) on delete cascade,
  mois text not null check (mois ~ '^\d{4}-\d{2}$'),
  k int not null,
  dernier bigint not null,
  primary key (membre, mois)
);
alter table prive.points enable row level security;

-- Sans accord, un compte ne peut rien faire, à part donner son accord, voir ses données ou s'en aller (niveau 0).
create or replace function prive.moi(mini int) returns prive.membres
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
  if mini > 0 and not prive.accord(m) then
    raise exception using errcode = 'PT403', message = 'L''appli a changé. Fermez-la, puis rouvrez-la pour donner votre accord.';
  end if;
  return m;
end $$;

create function public.app_accord(texte int, classement boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(0);
begin
  if texte is distinct from prive.texte_accord() then
    raise exception using errcode = 'PT400', message = 'Ce texte a changé. Fermez l''appli, puis rouvrez-la.';
  end if;
  update prive.membres x set accord = now(), accord_texte = app_accord.texte, classe = coalesce(app_accord.classement, false) where x.id = m.id;
end $$;

-- Entrer dans le classement, ou en sortir : les points sont alors effacés.
create function public.app_classement(oui boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1);
begin
  update prive.membres x set classe = coalesce(oui, false) where x.id = m.id;
  if not coalesce(oui, false) then delete from prive.points p where p.membre = m.id; end if;
end $$;

-- Tout ce que la base garde sur la personne connectée.
create function public.app_mes_donnees() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m prive.membres := prive.moi(0); moi text := m.id::text;
begin
  return jsonb_build_object(
    'compte', jsonb_build_object('nom', m.nom, 'identifiant', m.identifiant, 'role', m.role, 'cree', m.cree, 'vu', m.vu, 'accord', m.accord, 'classe', m.classe),
    'collages', (select coalesce(jsonb_agg(jsonb_build_object('p', x ->> 'p', 'at', x -> 'at', 'ville', o.ville, 'lieu', o.lieu) order by (x ->> 'at')::numeric desc), '[]')
      from prive.docs d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.data -> 'h') = 'array' then d.data -> 'h' else '[]' end) x
        cross join lateral prive.ou_est(split_part(d.chemin, '/', 2), d.data) o
      where d.chemin like 'panels/%' and x ->> 'by' = moi),
    'points', (select coalesce(jsonb_agg(jsonb_build_object('m', p.mois, 'k', p.k) order by p.mois desc), '[]') from prive.points p where p.membre = m.id),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('t', x ->> 't', 'at', x -> 'at', 'c', x -> 'c') order by (x ->> 'at')::numeric desc), '[]')
      from prive.docs d cross join lateral jsonb_array_elements(jsonb_build_array(d.data) || coalesce(d.data -> 'f', '[]')) x
      where d.chemin like 'remarques/%' and x ->> 'by' = moi),
    'signalements', (select coalesce(jsonb_agg(jsonb_build_object('type', a.type, 'ville', a.ville, 'lieu', a.lieu, 'cree', a.cree) order by a.cree desc), '[]')
      from prive.alertes a where a.par = m.id and a.type in ('arrachee', 'recouverte')),
    'villes', coalesce((select to_jsonb(s.villes) from prive.suivis s where s.membre = m.id), '[]'),
    'appareils', (select count(*) from prive.appareils a where a.membre = m.id),
    'connexions', (select coalesce(jsonb_agg(jsonb_build_object('cree', s.created_at, 'ip', host(s.ip), 'tel', left(s.user_agent, 200)) order by s.created_at desc), '[]')
      from auth.sessions s where s.user_id = m.id));
end $$;

-- Efface un compte, et le nom de la personne partout où il est écrit.
create function prive.effacer_membre(membre uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update prive.docs d set data = d.data
      || jsonb_build_object('h', (select coalesce(jsonb_agg(case when x ->> 'by' = membre::text then x - 'by' - 'n' else x end order by o), '[]')
           from jsonb_array_elements(d.data -> 'h') with ordinality a(x, o)))
    where d.chemin like 'panels/%' and jsonb_typeof(d.data -> 'h') = 'array' and d.data::text like '%' || membre::text || '%';
  update prive.docs d set data = d.data - 'hx' where d.chemin like 'panels/%' and d.data -> 'hx' -> 'e' ->> 'by' = membre::text;
  update prive.docs d set data = d.data
      || jsonb_build_object('f', (select coalesce(jsonb_agg(case when x ->> 'by' = membre::text then x - 'by' - 'n' else x end order by o), '[]')
           from jsonb_array_elements(d.data -> 'f') with ordinality a(x, o)))
    where d.chemin like 'remarques/%' and jsonb_typeof(d.data -> 'f') = 'array' and d.data::text like '%' || membre::text || '%';
  update prive.docs d set data = d.data - 'by' - 'n' - 'c' - 'lu' where d.chemin like 'remarques/%' and d.data ->> 'by' = membre::text;
  delete from prive.alertes a where a.par = effacer_membre.membre;
  delete from prive.invitations i where i.identifiant = (select x.identifiant from prive.membres x where x.id = effacer_membre.membre);
  delete from auth.users u where u.id = effacer_membre.membre;
end $$;

create or replace function public.app_supprimer_membre(membre uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(4);
  if membre = m.id then raise exception using errcode = 'PT409', message = 'Pour supprimer votre propre compte, ouvrez Plus, puis « Vos données ».'; end if;
  if not exists (select 1 from prive.membres x where x.id = membre) then
    raise exception using errcode = 'PT409', message = 'Ce compte n''existe plus.';
  end if;
  perform prive.effacer_membre(membre);
end $$;

-- Retirer son accord : le compte disparaît tout de suite. Le dernier administrateur doit d'abord passer la main.
create function public.app_partir() returns void
language plpgsql security definer set search_path = '' as $$
declare m prive.membres;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  m := prive.moi(0);
  if m.role = 'admin' and not exists (select 1 from prive.membres x where x.role = 'admin' and x.actif and x.id <> m.id) then
    raise exception using errcode = 'PT409', message = 'Vous êtes le seul administrateur. Nommez d''abord une autre personne dans Comptes.';
  end if;
  perform prive.effacer_membre(m.id);
end $$;

-- ---- Le ménage, chaque nuit
-- Noms sur les collages : 2 semaines (par jours entiers, heure de Paris). Comptes : 6 mois sans ouvrir l'appli, sauf le dernier administrateur vu.
-- Messages : 6 mois après le dernier de la conversation. Alertes : 2 semaines. Liens d'invitation : dès qu'ils ne servent plus.
create function prive.menage() returns void
language plpgsql security definer set search_path = '' as $$
declare z text := 'Europe/Paris'; x record;
  avant bigint := floor(extract(epoch from (((now() at time zone z)::date - 14)::timestamp at time zone z)) * 1000);
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  -- les points d'abord : un panneau par jour et par personne ; retiré dans la journée, c'était une erreur (même règle que points() dans app.js)
  insert into prive.points as p (membre, mois, k, dernier)
  select v.membre, to_char(v.jour, 'YYYY-MM'), count(*), max(v.quand) from (
    select d.chemin, m.id as membre, (to_timestamp((e ->> 'at')::numeric / 1000) at time zone z)::date as jour, max((e ->> 'at')::bigint) as quand
    from prive.docs d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.data -> 'h') = 'array' then d.data -> 'h' else '[]' end) e
      join prive.membres m on m.id::text = e ->> 'by' and m.classe
    where d.chemin like 'panels/%' and e ? 'n' and (e ->> 'at')::bigint < avant
      and (not e ? 'r' or (e ->> 'r')::bigint - (e ->> 'at')::bigint >= 86400000)
    group by 1, 2, 3) v
  group by 1, 2
  on conflict (membre, mois) do update set k = p.k + excluded.k, dernier = greatest(p.dernier, excluded.dernier);
  update prive.docs d set data = d.data || jsonb_build_object('h',
      (select jsonb_agg(case when (e ->> 'at')::bigint < avant then e - 'by' - 'n' else e end order by o) from jsonb_array_elements(d.data -> 'h') with ordinality a(e, o)))
    where d.chemin like 'panels/%' and jsonb_typeof(d.data -> 'h') = 'array'
      and exists (select 1 from jsonb_array_elements(d.data -> 'h') e where (e ? 'by' or e ? 'n') and (e ->> 'at')::bigint < avant);
  update prive.docs d set data = d.data - 'hx' where d.chemin like 'panels/%' and (d.data -> 'hx' -> 'e' ->> 'at')::bigint < avant;

  delete from prive.docs d where d.chemin like 'remarques/%'
    and to_timestamp(coalesce(d.data -> 'f' -> -1 ->> 'at', d.data ->> 'at')::numeric / 1000) < now() - interval '6 months';
  delete from prive.alertes a where a.cree < now() - interval '14 days';
  delete from prive.invitations i where i.expire < now() or i.utilisee < now() - interval '1 day';
  for x in select m.id from prive.membres m where coalesce(m.vu, m.cree) < now() - interval '6 months'
      and m.id is distinct from (select y.id from prive.membres y where y.role = 'admin' and y.actif order by coalesce(y.vu, y.cree) desc limit 1) loop
    perform prive.effacer_membre(x.id);
  end loop;
  -- connexions (adresse IP, type de téléphone) qui ne servent plus
  delete from auth.sessions s where coalesce(s.refreshed_at at time zone 'UTC', s.updated_at, s.created_at) < now() - interval '6 months';
  delete from auth.audit_log_entries l where l.created_at < now() - interval '14 days';
end $$;
select cron.schedule('menage', '40 1 * * *', 'select prive.menage()');

-- ---- Fonctions existantes adaptées

-- « accord » : la page demande l'accord avant d'afficher quoi que ce soit. « points » : le classement des mois dont les noms sont effacés.
create or replace function public.app_lire() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(0); tout boolean := prive.niveau(m.role) >= 3; qui jsonb;
begin
  update prive.membres x set vu = now() where x.id = m.id and (x.vu is null or x.vu < now() - interval '5 minutes');
  qui := jsonb_build_object('moi', jsonb_build_object('id', m.id, 'nom', m.nom, 'identifiant', m.identifiant, 'role', m.role, 'accord', prive.accord(m)),
    'resp', (select jsonb_build_object('nom', r.nom, 'mail', r.mail) from prive.responsable r));
  if prive.niveau(m.role) < 1 then return qui || '{"docs": {}}'; end if;
  if m.role = 'admin' and exists (select 1 from prive.acces) then
    delete from prive.acces a where a.empreinte is not null;
  end if;
  return qui || jsonb_build_object(
    'demandes', case when m.role = 'admin' then (select count(*) from prive.membres x where x.role = 'attente' and x.actif) end,
    'points', (select coalesce(jsonb_agg(jsonb_build_object('id', p.membre, 'n', x.nom, 'm', p.mois, 'k', p.k, 'd', p.dernier)), '[]')
      from prive.points p join prive.membres x on x.id = p.membre),
    'classes', (select coalesce(jsonb_agg(x.id), '[]') from prive.membres x where x.classe),
    'base', (select b.data from prive.base b),
    'docs', (select coalesce(jsonb_object_agg(d.chemin,
        case when d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text then d.data else d.data - 'f' - 'c' - 'lu' end), '{}'::jsonb)
      from prive.docs d
      where d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text
        or (d.data ? 'id' and coalesce(d.data ->> 'ok', 'false') <> 'true')));
end $$;

create or replace function public.app_comptes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.moi(4);
  return jsonb_build_object(
    'membres', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nom', x.nom, 'identifiant', x.identifiant, 'role', x.role, 'actif', x.actif, 'cree', x.cree, 'vu', x.vu,
        'accord', case when prive.accord(x) then x.accord end)
      order by prive.niveau(x.role) desc, lower(x.nom)), '[]') from prive.membres x),
    'groupe', (select jsonb_build_object('id', i.id, 'expire', i.expire) from prive.invitations i
      where i.type = 'groupe' and i.expire > now() order by i.cree desc limit 1),
    'invitations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'type', i.type, 'nom', i.nom, 'role', i.role, 'expire', i.expire) order by i.cree desc), '[]')
      from prive.invitations i where i.utilisee is null and i.expire > now() and i.type <> 'groupe' and i.role is distinct from 'attente'));
end $$;

-- Le nom du responsable s'affiche avant l'inscription, seulement à qui a un lien valable.
create or replace function public.srv_invitation(jeton text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('type', i.type, 'nom', i.nom, 'role', i.role, 'identifiant', x.identifiant,
    'resp', (select jsonb_build_object('nom', r.nom, 'mail', r.mail) from prive.responsable r))
  from prive.invitations i left join prive.membres x on x.id = i.membre
  where i.empreinte = prive.empreinte(jeton) and i.utilisee is null and i.expire > now()
$$;

-- Pas de compte sans accord. « accord » est le numéro du texte que la personne a lu.
drop function public.srv_finir(text, uuid);
create function public.srv_finir(jeton text, utilisateur uuid, accord int default null, classement boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare i prive.invitations;
begin
  perform pg_advisory_xact_lock(hashtext('comptes'));
  select y.* into i from prive.invitations y where y.empreinte = prive.empreinte(jeton) and y.utilisee is null and y.prise is not null for update;
  if not found then raise exception using errcode = 'PT410', message = 'Ce lien n''est plus valable.'; end if;
  if i.type = 'compte' then
    if srv_finir.accord is distinct from prive.texte_accord() then
      raise exception using errcode = 'PT400', message = 'Cette page a changé. Rechargez-la, puis cochez la case pour donner votre accord.';
    end if;
    insert into prive.membres (id, nom, identifiant, role, accord, accord_texte, classe)
    values (utilisateur, i.nom, i.identifiant, i.role, now(), srv_finir.accord, coalesce(srv_finir.classement, false));
  else
    delete from auth.sessions s where s.user_id = i.membre;
  end if;
  update prive.invitations y set utilisee = now() where y.id = i.id;
  if i.role = 'attente' and exists (select 1 from prive.appareils a join prive.membres x on x.id = a.membre and x.actif and x.role = 'admin') then
    insert into prive.alertes (type, par, par_nom) values ('demande', utilisateur, i.nom);
    perform prive.prevenir();
  end if;
end $$;

-- L'assistant n'a pas besoin de savoir qui écrit : le rôle suffit.
create or replace view prive.remarques_ouvertes with (security_invoker = true) as
  select split_part(d.chemin, '/', 2) as remarque, coalesce(x.role, 'compte supprimé') as auteur, x.role,
    to_char(to_timestamp((d.data ->> 'at')::numeric / 1000) at time zone 'Europe/Paris', 'DD/MM HH24:MI') as le,
    d.data ->> 'l' as panneau, d.data ->> 't' as texte,
    (select jsonb_agg(jsonb_build_object('de', case when f ? 'ia' then 'Claude' when f ->> 'by' = d.data ->> 'by' then 'auteur' else 'un responsable' end, 't', f -> 't', 'at', f -> 'at') order by o)
      from jsonb_array_elements(d.data -> 'f') with ordinality a(f, o)) as suite,
    d.data -> 'c' as contexte,
    coalesce((d.data ->> 'cours')::boolean, false) as en_cours,
    coalesce(d.data -> 'f' -> -1 ->> 'by', case when d.data ? 'f' then '' else d.data ->> 'by' end) is not distinct from d.data ->> 'by' as attend_une_reponse
  from prive.docs d left join prive.membres x on x.id::text = d.data ->> 'by'
  where d.chemin like 'remarques/%' and coalesce(d.data ->> 'ok', 'false') <> 'true'
  order by d.data ->> 'at';

revoke all on prive.responsable, prive.points from public, anon, authenticated;
revoke all on function prive.texte_accord(), prive.accord(prive.membres), prive.effacer_membre(uuid), prive.menage() from public, anon, authenticated, service_role;
revoke all on function public.app_accord(int, boolean), public.app_classement(boolean), public.app_mes_donnees(), public.app_partir() from public, anon, service_role;
grant execute on function public.app_accord(int, boolean), public.app_classement(boolean), public.app_mes_donnees(), public.app_partir() to authenticated;
revoke all on function public.srv_finir(text, uuid, int, boolean) from public, anon, authenticated;
grant execute on function public.srv_finir(text, uuid, int, boolean) to service_role;
