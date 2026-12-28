-- Photo de l'endroit où se trouve un panneau. À lancer après repartition.sql.
-- « ph », dans la fiche du panneau, est le numéro d'une photo de prive.images. On ne garde pas qui l'a prise.

-- Efface les photos que plus rien n'utilise. On attend un jour, pour que le bouton « Annuler » marche.
create function prive.trier_images() returns void
language sql security definer set search_path = '' as $$
  delete from prive.images i where i.cree < now() - interval '1 day'
    and not exists (select 1 from prive.docs d where d.chemin like 'posters/%' and d.data ->> 'im' = i.id
      or d.chemin like 'panels/%' and d.data ->> 'ph' = i.id)
$$;
revoke all on function prive.trier_images() from public, anon, authenticated, service_role;

create or replace function public.app_image_poser(affiche text, image text) returns jsonb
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
  perform prive.trier_images();
  if (select count(*) from prive.images) >= 600 then
    raise exception using errcode = 'PT409', message = 'Trop de photos. Retirez-en avant d''en ajouter.';
  end if;
  insert into prive.images (data) values (image) returning id into n;
  return prive.ranger(c, v || jsonb_build_object('im', n));
end $$;

-- image : la photo à mettre. remettre : le numéro d'une photo déjà envoyée, pour annuler. Ni l'une ni l'autre : on retire la photo.
create function public.app_photo_lieu(panneau text, image text default null, remettre text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := 'panels/' || panneau; v jsonb; n text;
begin
  perform prive.moi(2);
  perform pg_advisory_xact_lock(hashtext('images'));
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if panneau is null or panneau !~ '^[a-z0-9-]{1,80}$' or v ->> 'k' = 'x'
     or (select o.lieu from prive.ou_est(panneau, coalesce(v, '{}')) o) is null then
    raise exception using errcode = 'PT409', message = 'Ce panneau n''existe plus.';
  end if;
  if image is not null then
    if length(image) >= 150000 or image !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$' then
      raise exception using errcode = 'PT400', message = 'Cette photo ne peut pas être enregistrée.';
    end if;
    perform prive.trier_images();
    if (select count(*) from prive.images) >= 600 then
      raise exception using errcode = 'PT409', message = 'Trop de photos. Retirez-en avant d''en ajouter.';
    end if;
    insert into prive.images (data) values (image) returning id into n;
  elsif remettre is not null then
    select i.id into n from prive.images i where i.id = remettre;
    if n is null then raise exception using errcode = 'PT409', message = 'Cette photo n''existe plus.'; end if;
  end if;
  return prive.ranger(c, case when n is null then coalesce(v, '{}') - 'ph' else coalesce(v, '{}') || jsonb_build_object('ph', n) end);
end $$;
revoke all on function public.app_photo_lieu(text, text, text) from public, anon, service_role;
grant execute on function public.app_photo_lieu(text, text, text) to authenticated;

-- Chaque nuit, avec le ménage : une photo supprimée ne reste pas dans la base.
select cron.schedule('photos', '50 1 * * *', 'select prive.trier_images()');
