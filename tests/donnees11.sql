-- Réponses des mairies au 24/12/2026 (fichier de suivi) : notes et statuts, puis panneaux d'Égly.
insert into prive.docs(chemin,data,maj) select 'mairies/'||v.c, jsonb_build_object('s',v.s,'at',(extract(epoch from now())*1000)::bigint,'note',v.n), now() from (values
('egly','done','Réponse du 24 décembre : 3 panneaux d''affichage libre. Ils sont sur la carte.'),
('angervilliers','non','Réponse du 24 décembre : pas de panneau. Un arrêté municipal interdit tout affichage autre que celui des associations de la commune.'),
('arpajon','todo','Message non reçu : un contrôle anti-robot est à valider dans le mail de retour.'),
('leplessispate','todo','Message en attente : il faut le valider dans le mail de retour (Mailinblack).'),
('bretignysurorge','todo','Message non reçu : l''ancienne boîte mail est fermée, remplacée par une plateforme en ligne. Passez par le site de la ville ou par téléphone.'),
('dourdan','todo','Message non distribué par leur serveur. À renvoyer à l''adresse ci-dessous, ou à demander par téléphone.'),
('lesgrangesleroi','todo','L''adresse utilisée n''existe plus. À renvoyer à l''adresse ci-dessous.'),
('saintcheron','todo','L''adresse utilisée n''existe plus. À renvoyer à l''adresse ci-dessous.'),
('authonlaplaine','sent','Secrétariat fermé, de retour le 4 janvier 2027.'),
('breuxjouy','sent','Mairie fermée jusqu''au 27 décembre. La demande sera traitée à la réouverture.')
) v(c,s,n)
on conflict (chemin) do update set data=excluded.data, maj=now();
insert into prive.docs(chemin,data,maj) values ('panels/m-egly-3','{"nb":3}',now()) on conflict (chemin) do nothing;
insert into prive.docs(chemin,data,maj) values ('panels/s-egly-1','{"k":"x","kp":"s"}',now()) on conflict (chemin) do update set data=prive.docs.data||'{"k":"x","kp":"s"}'::jsonb, maj=now();
