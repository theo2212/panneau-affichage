# panneau-affichage

Suivi des panneaux d'affichage libre de la 3e circonscription de l'Essonne : quelle affiche est collée où, depuis quand, et quelles mairies restent à contacter.

- `public/index.html` : toute l'application (HTML, CSS et JS, sans étape de build). Render sert ce dossier.
- `public/leaflet/` : Leaflet 1.9.4 (licence BSD), pour la carte. Fonds de carte : OpenStreetMap et IGN.
- Tournées : l'ordre des panneaux est calculé dans la page (exact jusqu'à 12 panneaux, optimisé au-delà) avec les temps de route du service FOSSGIS (`routing.openstreetmap.de`, usage modéré, une requête par seconde), puis ouvert dans Google Maps par étapes de 10 arrêts.
- `supabase/schema.sql` : la base. Les données sont dans un schéma privé, accessible seulement par deux fonctions qui demandent un code d'accès.

## Accès

On ouvre le site avec un lien du type `https://<site>/#acces=<code>`. Seule l'empreinte SHA-256 du code est stockée dans la base. **Ne mettez jamais le code dans ce dépôt, il est public.**

Pour changer le code, lancez dans l'éditeur SQL de Supabase, avec un code long et aléatoire :

```sql
delete from prive.acces;
insert into prive.acces values (encode(sha256(convert_to('NOUVEAU_CODE', 'UTF8')), 'hex'));
```

## Modifier la liste des panneaux

Les panneaux de départ et les adresses des mairies sont en haut du script de `public/index.html`, avec leur position GPS (`POS`). Un panneau ajouté depuis la page est placé automatiquement grâce au géocodage de l'IGN, et sa position se corrige avec « Placer sur la carte ». Les panneaux ajoutés depuis la page vont dans la base. Chaque push sur `main` met le site à jour.
