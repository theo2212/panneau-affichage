-- « Retirer cette affiche » : le panneau redevient vide, l'historique garde la trace. À lancer après remarques.sql.
-- r (date du retrait) sur un collage : il n'est plus en place. vx : de quoi annuler le dernier retrait.
create function public.app_vider(panneau text, remettre boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text := 'panels/' || panneau; v jsonb; h jsonb; r jsonb; vide boolean;
begin
  perform prive.moi(2);
  if panneau is null or panneau !~ '^[a-z0-9-]{1,80}$' then
    raise exception using errcode = 'PT400', message = 'Demande invalide.';
  end if;
  perform pg_advisory_xact_lock(hashtext(c));
  select d.data into v from prive.docs d where d.chemin = c;
  if v ->> 'k' = 'x' then raise exception using errcode = 'PT409', message = 'Ce panneau a été supprimé.'; end if;
  vide := not coalesce(v ? 'cv', false) and not exists (select 1 from jsonb_array_elements(coalesce(v -> 'h', '[]')) x where not x ? 'r');
  if coalesce(remettre, false) then
    if not vide or not coalesce(v ? 'vx', false) then
      raise exception using errcode = 'PT409', message = 'Ce panneau a changé entre-temps.';
    end if;
    r := v -> 'vx' -> 'r';
    select coalesce(jsonb_agg(case when x -> 'r' = r then x - 'r' else x end order by o), '[]') into h
      from jsonb_array_elements(coalesce(v -> 'h', '[]')) with ordinality a(x, o);
    return prive.ranger(c, (v - 'vx' - 'h') || case when h = '[]' then '{}'::jsonb else jsonb_build_object('h', h, 'gone', v -> 'vx' -> 'gone' = 'true'::jsonb) end
      || case when v -> 'vx' ? 'cv' then jsonb_build_object('cv', v -> 'vx' -> 'cv') else '{}'::jsonb end);
  end if;
  if vide then raise exception using errcode = 'PT409', message = 'Il n''y a déjà plus d''affiche sur ce panneau.'; end if;
  r := to_jsonb(floor(extract(epoch from clock_timestamp()) * 1000)::bigint);
  select coalesce(jsonb_agg(case when x ? 'r' then x else x || jsonb_build_object('r', r) end order by o), '[]') into h
    from jsonb_array_elements(coalesce(v -> 'h', '[]')) with ordinality a(x, o);
  return prive.ranger(c, (v - 'cv' - 'hx' - 'h') || case when h = '[]' then '{}'::jsonb else jsonb_build_object('h', h, 'gone', false) end
    || jsonb_build_object('vx', jsonb_build_object('r', r, 'gone', coalesce(v -> 'gone', 'false'))
      || case when v ? 'cv' then jsonb_build_object('cv', v -> 'cv') else '{}'::jsonb end));
end $$;

revoke all on function public.app_vider(text, boolean) from public, anon, service_role;
grant execute on function public.app_vider(text, boolean) to authenticated;
