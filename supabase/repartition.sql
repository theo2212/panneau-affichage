-- Combien d'affiches de chaque sorte. À lancer après officiels.sql.
-- Fiche d'un panneau : « nb » est le total, « na » le détail, par exemple {"Rassemblement national": 2, "Identité-Libertés": 1}.
-- Ce qui n'est pas dans « na » reste « à répartir ». Collage de plusieurs affiches d'un coup : « p » est la principale, « a » le détail.

create function prive.detail_ok(j jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; x jsonb; n int := 0; t int := 0;
begin
  if jsonb_typeof(j) is distinct from 'object' then return false; end if;
  for k, x in select * from jsonb_each(j) loop
    if length(btrim(k)) not between 1 and 80 or jsonb_typeof(x) <> 'number' or x #>> '{}' !~ '^[1-9][0-9]?$' then return false; end if;
    n := n + 1; t := t + (x #>> '{}')::int;
  end loop;
  return n between 1 and 10 and t <= 99;
end $$;

-- Les affiches d'un collage, en toutes lettres, la plus nombreuse d'abord.
create function prive.noms(h jsonb) returns text
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(h -> 'a') = 'object' and h -> 'a' <> '{}'::jsonb
    then (select string_agg(e.key, ' et ' order by e.key <> h ->> 'p', e.key) from jsonb_each(h -> 'a') e) else h ->> 'p' end
$$;

create or replace function public.app_ecrire(chemin text, data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); v jsonb; n jsonb;
begin
  if chemin !~ '^((panels|posters|mairies|remarques)/[a-z0-9-]{1,80}|campagne/reglages)$' or (data is not null and jsonb_typeof(data) not in ('object', 'null')) then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  if jsonb_typeof(data) = 'null' then data := null; end if;
  -- Un colleur peut indiquer le nombre d'affiches d'un panneau, et rien d'autre.
  if chemin not like 'remarques/%' and not coalesce(chemin like 'panels/%' and data ?| array['nb', 'na'] and data - 'nb' - 'na' = '{}'::jsonb, false) then m := prive.moi(3); end if;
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
    if jsonb_typeof(data -> 'na') <> 'null' and not prive.detail_ok(data -> 'na') then
      raise exception using errcode = 'PT400', message = 'Demande invalide.';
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

-- Coller plusieurs affiches d'un coup : « affiches » donne le nombre de chacune, « affiche » reste la principale.
drop function public.app_coller(text, text, bigint);
create function public.app_coller(panneau text, affiche text, quand bigint default null, affiches jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb; h jsonb; e jsonb;
  maintenant bigint := floor(extract(epoch from clock_timestamp()) * 1000);
begin
  affiche := btrim(coalesce(affiche, '')); quand := coalesce(quand, maintenant); affiches := nullif(affiches, 'null');
  if panneau is null or panneau !~ '^[a-z0-9-]{1,80}$' or length(affiche) not between 1 and 80
     or affiches is not null and not (prive.detail_ok(affiches) and affiches ? affiche) then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  if quand > maintenant + 120000 or quand < 1577836800000 then
    raise exception using errcode = 'PT400', message = 'La date du collage n''est pas valable.';
  end if;
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v ->> 'k' = 'x' then raise exception using errcode = 'PT409', message = 'Ce panneau a été supprimé.'; end if;
  e := jsonb_build_object('p', affiche, 'at', quand, 'by', m.id, 'n', m.nom)
    || case when affiches is not null then jsonb_build_object('a', affiches) else '{}'::jsonb end
    || case when coalesce((v ->> 'gone')::boolean, false) then '{"g": true}'::jsonb else '{}'::jsonb end
    || case when v ? 'cv' then jsonb_build_object('c', v -> 'cv') else '{}'::jsonb end;
  select jsonb_agg(t.x order by (t.x ->> 'at')::numeric desc, t.o) into h
  from (select x, o from jsonb_array_elements(jsonb_build_array(e) || coalesce(v -> 'h', '[]')) with ordinality as a(x, o)
        order by (x ->> 'at')::numeric desc, o limit 30) t;
  return prive.ranger(c, (coalesce(v, '{}') - 'hx' - 'cv') || jsonb_build_object('h', h, 'gone', false));
end $$;
revoke all on function public.app_coller(text, text, bigint, jsonb) from public, anon, service_role;
grant execute on function public.app_coller(text, text, bigint, jsonb) to authenticated;
revoke all on function prive.detail_ok(jsonb), prive.noms(jsonb) from public, anon, authenticated, service_role;

-- Les alertes et « Vos données » nomment toutes les affiches du collage, pas seulement la principale.
do $$
declare f text;
begin
  f := pg_get_functiondef('prive.alerter(text, text, jsonb, text, prive.membres)'::regprocedure);
  if f not like '%h ->> ''p'', autre%' then raise exception 'alerter a changé'; end if;
  execute replace(f, 'h ->> ''p'', autre', 'prive.noms(h), autre');
  f := pg_get_functiondef('public.app_mes_donnees()'::regprocedure);
  if f not like '%''p'', x ->> ''p''%' then raise exception 'app_mes_donnees a changé'; end if;
  execute replace(f, '''p'', x ->> ''p''', '''p'', prive.noms(x)');
end $$;
