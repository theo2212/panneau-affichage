#!/bin/bash
# À lancer une fois : récupère GoTrue et PostgREST (les mêmes logiciels que Supabase) dans /tmp/pile.
set -e; P=${PILE:-/tmp/pile}; mkdir -p $P/dl $P/gt; cd $P/dl
A=auth-v2.200.0-x86.tar.gz; G=postgrest-v16.8-linux-static-x86-64.tar.xz
curl -fsSL -o $A https://github.com/supabase/auth/releases/download/v2.200.0/$A
curl -fsSL -o $G https://github.com/PostgREST/postgrest/releases/download/v16.8/$G
sha256sum -c <<S
84447339cac18d6932a2fb849e021056c9e0a8a74a65c433cde9af16851dafe1  $A
b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac  $G
S
tar xzf $A -C $P/gt; tar xJf $G -C $P/dl
[ -x /usr/lib/postgresql/16/bin/initdb ] || { apt-get update -qq; apt-get install -y -qq postgresql-16; }
python3 -c "import playwright, PIL, cryptography" || pip install --break-system-packages -q playwright pillow cryptography
echo "pile prête dans $P"
