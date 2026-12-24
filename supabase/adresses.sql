-- Les adresses de départ ne sont plus dans le code du site : seule une personne connectée les reçoit. À lancer après retirer.sql.
-- Une seule ligne : {"m": "Commune|adresse|adresse…\n…", "s": "…", "pos": {"m-commune-1": [lat, lon]}}
-- m = publiées par la mairie, s = source non officielle. L'identifiant d'un panneau vient de son rang : ajouter à la fin, ne pas réordonner.
create table prive.base (
  id boolean primary key default true check (id),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);
alter table prive.base enable row level security;
revoke all on prive.base from public, anon, authenticated;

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
    'base', (select b.data from prive.base b),
    'docs', (select coalesce(jsonb_object_agg(d.chemin,
        case when d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text then d.data else d.data - 'f' - 'c' - 'lu' end), '{}'::jsonb)
      from prive.docs d
      where d.chemin not like 'remarques/%' or tout or d.data ->> 'by' = m.id::text
        or (d.data ? 'id' and coalesce(d.data ->> 'ok', 'false') <> 'true')));
end $$;
