#!/bin/bash
# tests/tout.sh          tout (environ 15 minutes)
# tests/tout.sh t8 api5  seulement ceux-là. Un seul lancement à la fois : ils partagent la même base locale.
cd "$(dirname "$0")"; [ -x ${PILE:-/tmp/pile}/gt/auth ] || bash installer.sh || exit 1
for t in ${@:-api api2 api3 api4 api5 api6 api7 api8 api9 api10 t8 t9 t10 t11 t12 t13 t14 t15 t16 t17 t18 t19 t20 t21 t22 t23 t24 t25}; do
  bash up.sh >/tmp/up.log 2>&1 || { echo "== $t : la pile ne démarre pas"; tail -5 /tmp/up.log; continue; }
  sleep 1; echo "== $t"; timeout 290 python3 $t.py 2>&1 | grep -v "^  \| 200$\|^{'titre" | tail -12
done; echo FIN
