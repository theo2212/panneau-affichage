-- Photos des affiches, et affiche d'un autre parti vue sur un panneau. À lancer après comptes.sql.

-- Les photos sont à part : la page relit prive.docs toutes les 30 secondes, une photo ne se télécharge qu'une fois.
create table prive.images (
  id text primary key default encode(extensions.gen_random_bytes(8), 'hex'),
  data text not null check (length(data) < 150000 and data ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$'),
  cree timestamptz not null default now()
);
alter table prive.images enable row level security;

create function public.app_images(ids text[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.moi(1);
  if coalesce(array_length(ids, 1), 0) > 20 then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  return (select coalesce(jsonb_object_agg(i.id, i.data), '{}'::jsonb) from prive.images i where i.id = any (ids));
end $$;

-- Met une photo sur une affiche de la liste. L'ancienne photo est gardée un jour, pour pouvoir annuler.
create function public.app_image_poser(affiche text, image text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := 'posters/' || affiche; v jsonb; n text;
begin
  perform prive.moi(3);
  perform pg_advisory_xact_lock(hashtext('images'));
  select d.data into v from prive.docs d where d.chemin = c;
  if not found then raise exception using errcode = 'PT409', message = 'Cette affiche n''est plus dans la liste.'; end if;
  if image is null or length(image) >= 150000 or image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$' then
    raise exception using errcode = 'PT400', message = 'Cette photo ne peut pas être enregistrée.';
  end if;
  delete from prive.images i where i.cree < now() - interval '1 day'
    and not exists (select 1 from prive.docs d where d.chemin like 'posters/%' and d.data ->> 'im' = i.id);
  if (select count(*) from prive.images) >= 300 then
    raise exception using errcode = 'PT409', message = 'Trop de photos. Retirez-en avant d''en ajouter.';
  end if;
  insert into prive.images (data) values (image) returning id into n;
  return prive.ranger(c, v || jsonb_build_object('im', n));
end $$;

-- « cv » : l'affiche d'un autre vue sur le panneau. null = plus rien à signaler.
create function public.app_couvrir(panneau text, affiche text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := 'panels/' || panneau; v jsonb;
begin
  perform prive.moi(2);
  affiche := nullif(btrim(coalesce(affiche, '')), '');
  if panneau is null or panneau !~ '^[a-z0-9-]{1,80}$' or length(affiche) > 80 then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v ->> 'k' = 'x' then raise exception using errcode = 'PT409', message = 'Ce panneau a été supprimé.'; end if;
  v := coalesce(v, '{}') - 'cv';
  if affiche is not null then
    v := v || jsonb_build_object('cv', jsonb_build_object('p', affiche, 'at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint));
  end if;
  return prive.ranger(c, v);
end $$;

-- Coller efface le signalement, annuler le collage le remet.
create or replace function public.app_coller(panneau text, affiche text, quand bigint default null) returns jsonb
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
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v ->> 'k' = 'x' then raise exception using errcode = 'PT409', message = 'Ce panneau a été supprimé.'; end if;
  e := jsonb_build_object('p', affiche, 'at', quand, 'by', m.id, 'n', m.nom)
    || case when coalesce((v ->> 'gone')::boolean, false) then '{"g": true}'::jsonb else '{}'::jsonb end
    || case when v ? 'cv' then jsonb_build_object('c', v -> 'cv') else '{}'::jsonb end;
  select jsonb_agg(t.x order by (t.x ->> 'at')::numeric desc, t.o) into h
  from (select x, o from jsonb_array_elements(jsonb_build_array(e) || coalesce(v -> 'h', '[]')) with ordinality as a(x, o)
        order by (x ->> 'at')::numeric desc, o limit 30) t;
  return prive.ranger(c, (coalesce(v, '{}') - 'hx' - 'cv') || jsonb_build_object('h', h, 'gone', false));
end $$;

create or replace function public.app_retirer(panneau text, quand bigint, remettre boolean default false) returns jsonb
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
    return prive.ranger(c, (v - 'hx' - 'cv') || jsonb_build_object('h', h, 'gone', coalesce(v -> 'hx' -> 'gone', 'false'))
      || case when v -> 'hx' ? 'cv' then jsonb_build_object('cv', v -> 'hx' -> 'cv') else '{}'::jsonb end);
  end if;
  select coalesce(jsonb_agg(x order by o), '[]') into h from jsonb_array_elements(v -> 'h') with ordinality a(x, o)
  where o <> (select min(o2) from jsonb_array_elements(v -> 'h') with ordinality b(x2, o2) where x2 = e);
  return prive.ranger(c, (v - 'cv') || jsonb_build_object('h', h, 'gone', coalesce((e ->> 'g')::boolean, false),
      'hx', jsonb_build_object('e', e, 'gone', coalesce((v ->> 'gone')::boolean, false))
        || case when v ? 'cv' then jsonb_build_object('cv', v -> 'cv') else '{}'::jsonb end)
    || case when e ? 'c' then jsonb_build_object('cv', e -> 'c') else '{}'::jsonb end);
end $$;

create or replace function public.app_abimee(panneau text, oui boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m prive.membres := prive.moi(2); c text := 'panels/' || panneau; v jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if jsonb_array_length(coalesce(v -> 'h', '[]')) = 0 then
    raise exception using errcode = 'PT409', message = 'Aucune affiche n''est collée sur ce panneau.';
  end if;
  return prive.ranger(c, (v - 'cv') || jsonb_build_object('gone', coalesce(oui, false)));
end $$;

revoke all on function public.app_images(text[]), public.app_image_poser(text, text), public.app_couvrir(text, text) from public, anon, service_role;
grant execute on function public.app_images(text[]), public.app_image_poser(text, text), public.app_couvrir(text, text) to authenticated;
