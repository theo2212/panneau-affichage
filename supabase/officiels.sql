-- Panneaux officiels de la présidentielle. À lancer après rgpd.sql.
-- Ils sont dans prive.base, comme les autres : « o » (mêmes lignes que « m » et « s », dans l'ordre des numéros de la préfecture),
-- leurs positions dans « pos », et « camp » : {"d": premier jour, "f": dernier jour, "maj": date de la liste, "aff": affiche par défaut}.
-- Avant « d » et après « f », l'appli les cache. Si les dates du scrutin changent :
--   update prive.base set data = jsonb_set(data, '{camp,d}', '"2027-03-29"');

-- Réglages choisis dans l'appli par un responsable : l'affiche du candidat, le numéro de son emplacement, les affiches par panneau.
alter table prive.docs drop constraint docs_chemin_check;
alter table prive.docs add constraint docs_chemin_check check (chemin ~ '^((panels|posters|mairies|remarques)/[a-z0-9-]{1,80}|campagne/reglages)$');

create or replace function public.app_ecrire(chemin text, data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); v jsonb; n jsonb;
begin
  if chemin !~ '^((panels|posters|mairies|remarques)/[a-z0-9-]{1,80}|campagne/reglages)$' or (data is not null and jsonb_typeof(data) not in ('object', 'null')) then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  if jsonb_typeof(data) = 'null' then data := null; end if;
  -- Un colleur peut indiquer le nombre d'affiches d'un panneau, et rien d'autre.
  if chemin not like 'remarques/%' and not coalesce(chemin like 'panels/%' and data ? 'nb' and data - 'nb' = '{}'::jsonb, false) then m := prive.moi(3); end if;
  perform pg_advisory_xact_lock(hashtext(chemin));
  select d.data into v from prive.docs d where d.chemin = app_ecrire.chemin;

  if chemin like 'panels/%' then
    if data is null then
      if chemin not like 'panels/p-%' or jsonb_array_length(coalesce(v -> 'h', '[]')) > 0 then
        raise exception using errcode = 'PT409', message = 'Ce panneau ne peut pas être effacé.';
      end if;
      return prive.ranger(chemin, null);
    end if;
    if m.role = 'colleur' then
      if v ->> 'k' = 'x' or (select o.lieu from prive.ou_est(substr(chemin, 8), coalesce(v, '{}')) o) is null then
        raise exception using errcode = 'PT409', message = 'Ce panneau n''existe plus.';
      end if;
      if coalesce(data ->> 'nb', '1') !~ '^[1-9][0-9]?$' then
        raise exception using errcode = 'PT400', message = 'Demande invalide.';
      end if;
    end if;
    n := jsonb_strip_nulls(coalesce(v, '{}') || (data - 'h' - 'hx'));
    return prive.ranger(chemin, n);
  elsif chemin like 'campagne/%' then
    if length(coalesce(data ->> 'aff', '')) not between 1 and 80 or coalesce(data ->> 'nb', '') !~ '^[1-9][0-9]?$' or coalesce(data ->> 'num', '1') !~ '^[1-9][0-9]{0,2}$' then
      raise exception using errcode = 'PT400', message = 'Demande invalide.';
    end if;
    return prive.ranger(chemin, jsonb_strip_nulls(jsonb_build_object('aff', data ->> 'aff', 'num', (data ->> 'num')::int, 'nb', (data ->> 'nb')::int)));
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

-- La ville et l'adresse d'un panneau officiel, pour les alertes et « Vos données ».
create or replace function prive.ou_est(panneau text, v jsonb, out ville text, out lieu text)
language plpgsql stable security definer set search_path = '' as $$
declare k text := split_part(panneau, '-', 1); s text := split_part(panneau, '-', 2); r int; l text;
begin
  if v ? 'c' and v ? 'p' then ville := v ->> 'c'; lieu := v ->> 'p'; return; end if;
  if panneau !~ '^[mso]-[a-z]+-[0-9]{1,3}$' then return; end if;
  r := split_part(panneau, '-', 3)::int;
  select x into l from prive.base b, unnest(string_to_array(b.data ->> k, E'\n')) x
    where prive.sans_accent(split_part(x, '|', 1)) = s limit 1;
  ville := nullif(split_part(l, '|', 1), ''); lieu := nullif(split_part(l, '|', r + 1), '');
end $$;
