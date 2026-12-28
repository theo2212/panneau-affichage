-- Version d'essai : une copie complète de l'appli, à côté de la vraie, dans le même projet Supabase.
-- Le site d'essai (branche develop) appelle les fonctions public.essai_app_…, qui ne lisent et n'écrivent que le schéma prive_essai.
-- À relancer pour repartir d'une copie neuve de la vraie appli : tout ce qui a été fait dans l'essai est alors perdu.
-- Ne copie que les administrateurs (même identifiant, même mot de passe), et aucun nom de colleur.
set check_function_bodies = off;
do $$
declare r record; d text; g text;
  essai constant text := 'prive_essai';
begin
  -- 1. On repart de zéro, côté essai seulement.
  for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'essai\_%' loop
    execute 'drop function ' || r.f;
  end loop;
  drop schema if exists prive_essai cascade;
  create schema prive_essai;

  -- 2. Tables, liens entre elles, vues.
  for r in select c.relname from pg_class c where c.relnamespace = 'prive'::regnamespace and c.relkind = 'r' loop
    execute format('create table prive_essai.%I (like prive.%I including all)', r.relname, r.relname);
    execute format('alter table prive_essai.%I enable row level security', r.relname);
  end loop;
  for r in select k.conrelid::regclass::text as t, k.conname, pg_get_constraintdef(k.oid) as def from pg_constraint k
           where k.connamespace = 'prive'::regnamespace and k.contype = 'f' loop
    execute format('alter table %s add constraint %I %s', replace(r.t, 'prive.', 'prive_essai.'), r.conname, replace(r.def, 'prive.', 'prive_essai.'));
  end loop;

  -- 3. Fonctions, avec les mêmes droits. L'essai partage la connexion avec la vraie appli : il ne supprime jamais un compte ni une session.
  for r in select p.oid, p.proname, p.oid::regprocedure::text as f, pg_get_functiondef(p.oid) as def, p.pronamespace = 'public'::regnamespace as publique from pg_proc p
           where p.proname <> 'sur_invitation' and (p.pronamespace = 'prive'::regnamespace
             or p.pronamespace = 'public'::regnamespace and p.proname ~ '^(app|srv)_') loop
    d := replace(r.def, 'delete from auth.users u where', 'delete from prive_essai.membres u where');
    d := regexp_replace(replace(d, 'prive.', 'prive_essai.'), '\mpublic\.(app|srv)_', 'public.essai_\1_', 'g');
    d := regexp_replace(d, 'delete from auth\.(\w+) (\w+) where', 'delete from auth.\1 \2 where false and', 'g');
    if r.publique then d := regexp_replace(d, '\m' || r.proname || '\.', 'essai_' || r.proname || '.', 'g'); end if;
    execute d;
    g := regexp_replace(replace(r.f, 'prive.', 'prive_essai.'), '^(public\.)?(app|srv)_', 'public.essai_\2_');
    execute 'revoke all on function ' || g || ' from public, anon, authenticated, service_role';
    if has_function_privilege('anon', r.oid, 'execute') then execute 'grant execute on function ' || g || ' to anon'; end if;
    if has_function_privilege('authenticated', r.oid, 'execute') then execute 'grant execute on function ' || g || ' to authenticated'; end if;
    if has_function_privilege('service_role', r.oid, 'execute') then execute 'grant execute on function ' || g || ' to service_role'; end if;
  end loop;
  for r in select c.relname, pg_get_viewdef(c.oid) as def from pg_class c where c.relnamespace = 'prive'::regnamespace and c.relkind = 'v' loop
    execute format('create view prive_essai.%I as %s', r.relname, replace(r.def, 'prive.', 'prive_essai.'));
  end loop;
  revoke all on schema prive_essai from public, anon, authenticated;

  -- 4. Données : panneaux, affiches et mairies. Pas de noms sur les collages, ni messages, ni appareils, ni invitations.
  insert into prive_essai.base select * from prive.base;
  insert into prive_essai.images select * from prive.images;
  insert into prive_essai.responsable select * from prive.responsable;
  insert into prive_essai.membres select * from prive.membres m where m.role = 'admin' and m.actif;
  insert into prive_essai.docs select * from prive.docs c where c.chemin not like 'remarques/%';
  update prive_essai.docs c set data = (c.data - 'hx') || jsonb_build_object('h', (select coalesce(jsonb_agg(x - 'n' - 'by' order by o), '[]') from jsonb_array_elements(c.data -> 'h') with ordinality a(x, o)))
    where c.chemin like 'panels/%' and jsonb_typeof(c.data -> 'h') = 'array';
end $$;
reset check_function_bodies;
notify pgrst, 'reload schema';
