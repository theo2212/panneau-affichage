create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

create table prive.acces (empreinte text primary key);
create table prive.docs (
  chemin text primary key check (chemin ~ '^(panels|posters|mairies|remarques)/[a-z0-9-]{1,80}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) < 20000),
  maj timestamptz not null default now()
);
alter table prive.acces enable row level security;
alter table prive.docs enable row level security;

create function prive.verifier(code text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if code is null or not exists (
    select 1 from prive.acces a
    where a.empreinte = encode(sha256(convert_to(code, 'UTF8')), 'hex')
  ) then
    raise exception 'acces refuse' using errcode = '42501';
  end if;
end $$;

create function public.affichage_lire(code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.verifier(code);
  return (select coalesce(jsonb_object_agg(d.chemin, d.data), '{}'::jsonb) from prive.docs d);
end $$;

create function public.affichage_ecrire(code text, chemin text, data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform prive.verifier(code);
  if data is null or jsonb_typeof(data) = 'null' then
    delete from prive.docs d where d.chemin = affichage_ecrire.chemin;
    return;
  end if;
  if (select count(*) from prive.docs) >= 5000 then
    raise exception 'base pleine';
  end if;
  insert into prive.docs as d (chemin, data) values (affichage_ecrire.chemin, affichage_ecrire.data)
  on conflict on constraint docs_pkey do update set data = excluded.data, maj = now();
end $$;

revoke all on function prive.verifier(text) from public, anon, authenticated;
revoke all on function public.affichage_lire(text) from public, authenticated;
revoke all on function public.affichage_ecrire(text, text, jsonb) from public, authenticated;
grant execute on function public.affichage_lire(text) to anon;
grant execute on function public.affichage_ecrire(text, text, jsonb) to anon;
