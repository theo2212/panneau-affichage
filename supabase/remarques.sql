-- Remarques sous forme de conversation : on écrit, on reçoit une réponse, on peut répondre. À lancer après affiches.sql.
-- Une remarque : t (texte), at, by, n (auteur), id et l (panneau), c (écran et téléphone au moment de l'envoi),
-- f (la suite des messages), cours / ok (état), lu (dernière lecture par l'auteur).

create function prive.ajouter_message(chemin text, message jsonb, etat jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  select d.data into v from prive.docs d where d.chemin = ajouter_message.chemin;
  if v is null then raise exception using errcode = 'PT409', message = 'Cette remarque n''existe plus.'; end if;
  if length(v::text) + length(message::text) > 19000 then
    raise exception using errcode = 'PT409', message = 'Cette conversation est trop longue. Écrivez une nouvelle remarque.';
  end if;
  return prive.ranger(chemin, v || jsonb_build_object('f', coalesce(v -> 'f', '[]') || jsonb_build_array(message)) || etat);
end $$;

-- remarque = null : nouvelle remarque. Sinon, un message de plus : l'auteur ou un responsable.
create function public.app_remarque(remarque text, texte text, infos jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1); c text; v jsonb; mien boolean;
  maintenant bigint := floor(extract(epoch from clock_timestamp()) * 1000);
begin
  texte := btrim(coalesce(texte, ''), E' \n\r\t');
  if length(texte) not between 1 and 1000 then
    raise exception using errcode = 'PT400', message = 'Écrivez votre message, 1000 caractères au maximum.';
  end if;
  if remarque is null then
    perform pg_advisory_xact_lock(hashtext('remarques'));
    if (select count(*) from prive.docs d where d.chemin like 'remarques/%' and d.data ->> 'by' = m.id::text
        and coalesce(d.data ->> 'ok', 'false') <> 'true') >= 30 then
      raise exception using errcode = 'PT409', message = 'Vous avez déjà 30 remarques en attente. Continuez dans l''une d''elles.';
    end if;
    c := 'remarques/r-' || encode(extensions.gen_random_bytes(8), 'hex');
    v := jsonb_build_object('t', texte, 'at', maintenant, 'by', m.id, 'n', m.nom, 'lu', maintenant);
    if jsonb_typeof(infos) = 'object' then
      if infos ->> 'id' ~ '^[a-z0-9-]{1,80}$' then
        v := v || jsonb_build_object('id', infos ->> 'id', 'l', left(coalesce(infos ->> 'l', ''), 160));
      end if;
      if jsonb_typeof(infos -> 'c') = 'object' then
        v := v || jsonb_build_object('c', (select coalesce(jsonb_object_agg(k.key, left(k.value, 40)), '{}')
          from jsonb_each_text(infos -> 'c') k where k.key in ('vue', 'tel', 'appli', 'ecran', 'version')));
      end if;
    end if;
    return jsonb_build_object('i', split_part(c, '/', 2), 'doc', prive.ranger(c, v));
  end if;
  c := 'remarques/' || remarque;
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  mien := v ->> 'by' = m.id::text;
  if v is not null and mien is not true and prive.niveau(m.role) < 3 then
    raise exception using errcode = 'PT403', message = 'Cette remarque n''est pas la vôtre.';
  end if;
  -- Si l'auteur réécrit, la remarque est de nouveau à traiter.
  return jsonb_build_object('i', remarque, 'doc', prive.ajouter_message(c, jsonb_build_object('t', texte, 'at', maintenant, 'by', m.id, 'n', m.nom),
    case when mien then jsonb_build_object('lu', maintenant, 'ok', false) else '{}'::jsonb end));
end $$;

-- geste : 'ok' (réglée), 'rouvrir', 'lu' (l'auteur a lu la réponse), 'effacer'.
create function public.app_remarque_geste(remarque text, geste text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1); c text := 'remarques/' || remarque; v jsonb; mien boolean;
begin
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v is null then raise exception using errcode = 'PT409', message = 'Cette remarque n''existe plus.'; end if;
  mien := v ->> 'by' = m.id::text;
  if mien is not true and (geste = 'lu' or prive.niveau(m.role) < 3) then
    raise exception using errcode = 'PT403', message = 'Cette remarque n''est pas la vôtre.';
  end if;
  case geste
    when 'ok' then return prive.ranger(c, v - 'cours' || '{"ok": true}');
    when 'rouvrir' then return prive.ranger(c, v || '{"ok": false}');
    when 'lu' then return prive.ranger(c, v || jsonb_build_object('lu', floor(extract(epoch from clock_timestamp()) * 1000)::bigint));
    when 'effacer' then return prive.ranger(c, null);
    else raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end case;
end $$;

-- ---- Pour l'assistant, depuis l'éditeur SQL seulement (aucun rôle de l'appli n'y a accès).
--   select * from prive.remarques_ouvertes;
--   select prive.repondre('r-…', 'Le texte de la réponse', 'ok');   -- 'cours', 'ok', ou rien
create view prive.remarques_ouvertes with (security_invoker = true) as
  select split_part(d.chemin, '/', 2) as remarque, coalesce(d.data ->> 'n', 'compte supprimé') as auteur, x.role,
    to_char(to_timestamp((d.data ->> 'at')::numeric / 1000) at time zone 'Europe/Paris', 'DD/MM HH24:MI') as le,
    d.data ->> 'l' as panneau, d.data ->> 't' as texte, d.data -> 'f' as suite, d.data -> 'c' as contexte,
    coalesce((d.data ->> 'cours')::boolean, false) as en_cours,
    coalesce(d.data -> 'f' -> -1 ->> 'by', case when d.data ? 'f' then '' else d.data ->> 'by' end) is not distinct from d.data ->> 'by' as attend_une_reponse
  from prive.docs d left join prive.membres x on x.id::text = d.data ->> 'by'
  where d.chemin like 'remarques/%' and coalesce(d.data ->> 'ok', 'false') <> 'true'
  order by d.data ->> 'at';

create function prive.repondre(remarque text, texte text, etat text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := 'remarques/' || remarque;
begin
  if length(btrim(coalesce(texte, ''))) not between 1 and 2000 or coalesce(etat, 'ok') not in ('cours', 'ok') then
    raise exception 'texte ou état invalide';
  end if;
  perform pg_advisory_xact_lock(hashtext(c));
  return prive.ajouter_message(c, jsonb_build_object('t', btrim(texte), 'at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint, 'n', 'Claude', 'ia', true),
    case etat when 'ok' then '{"ok": true, "cours": false}'::jsonb when 'cours' then '{"ok": false, "cours": true}'::jsonb else '{}'::jsonb end);
end $$;

-- ---- Fonctions existantes adaptées
-- Lecteurs et colleurs ne lisent que leurs conversations, et les remarques encore ouvertes sur un panneau.
create or replace function public.app_lire() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(1); tout boolean := prive.niveau(m.role) >= 3;
begin
  update prive.membres x set vu = now() where x.id = m.id and (x.vu is null or x.vu < now() - interval '5 minutes');
  if m.role = 'admin' and exists (select 1 from prive.acces) then
    delete from prive.acces a where a.empreinte is not null;
  end if;
  return jsonb_build_object(
    'moi', jsonb_build_object('id', m.id, 'nom', m.nom, 'identifiant', m.identifiant, 'role', m.role),
    'docs', (select coalesce(jsonb_object_agg(d.chemin,
        case when d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text then d.data else d.data - 'f' - 'c' - 'lu' end), '{}'::jsonb)
      from prive.docs d
      where d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text
        or (d.data ? 'id' and coalesce(d.data ->> 'ok', 'false') <> 'true')));
end $$;

-- Les pages ouvertes avant cette mise à jour écrivent encore par ici : une remarque se crée, se coche ou s'efface,
-- mais son texte et ses réponses ne se réécrivent pas.
create or replace function public.app_ecrire(chemin text, data jsonb) returns jsonb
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
    if v is not null then return prive.ranger(chemin, v || jsonb_build_object('ok', data -> 'ok' = 'true'::jsonb and data ? 'ok')); end if;
    if length(btrim(coalesce(data ->> 't', ''))) not between 1 and 1000 then
      raise exception using errcode = 'PT400', message = 'Écrivez votre remarque.';
    end if;
    return prive.ranger(chemin, jsonb_strip_nulls(jsonb_build_object('t', data ->> 't', 'at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint,
      'by', m.id, 'n', m.nom, 'id', case when data ->> 'id' ~ '^[a-z0-9-]{1,80}$' then data ->> 'id' end, 'l', left(data ->> 'l', 160))));
  end if;
  return prive.ranger(chemin, data);
end $$;

-- Supprimer un compte retire aussi le nom de la personne de ses messages.
create or replace function public.app_supprimer_membre(membre uuid) returns void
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
  update prive.docs d set data = d.data
      || jsonb_build_object('f', (select coalesce(jsonb_agg(case when x ->> 'by' = membre::text then x - 'by' - 'n' else x end order by o), '[]')
           from jsonb_array_elements(d.data -> 'f') with ordinality a(x, o)))
    where d.chemin like 'remarques/%' and jsonb_typeof(d.data -> 'f') = 'array' and d.data::text like '%' || membre::text || '%';
  update prive.docs d set data = d.data - 'by' - 'n' - 'c' - 'lu' where d.chemin like 'remarques/%' and d.data ->> 'by' = membre::text;
  delete from prive.invitations i where i.identifiant = (select x.identifiant from prive.membres x where x.id = app_supprimer_membre.membre);
  delete from auth.users u where u.id = membre;
end $$;

revoke all on prive.remarques_ouvertes from public, anon, authenticated;
revoke all on function prive.ajouter_message(text, jsonb, jsonb), prive.repondre(text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.app_remarque(text, text, jsonb), public.app_remarque_geste(text, text) from public, anon, service_role;
grant execute on function public.app_remarque(text, text, jsonb), public.app_remarque_geste(text, text) to authenticated;
