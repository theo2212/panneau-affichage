// Reçoit les alertes, même quand l'appli est fermée. Rien n'est mis en cache ici.
'use strict';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let m={};try{m=e.data.json()}catch{}
 e.waitUntil(self.registration.showNotification(m.titre||'Tournée d\'affichage',{body:m.corps||'',icon:'icones/icone-192.png?v=11',lang:'fr',tag:m.panneau||m.page||'essai',renotify:true,data:{panneau:m.panneau||'',page:m.page||''}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const p=e.notification.data?.panneau||'',v=e.notification.data?.page||'';
 e.waitUntil((async()=>{const L=await self.clients.matchAll({type:'window',includeUncontrolled:true}),c=L.find(x=>x.visibilityState=='visible')||L[0];
  if(c){try{await c.focus()}catch{}return c.postMessage(v?{page:v}:{panneau:p})}
  return self.clients.openWindow('./'+(p?'#panneau='+p:v?'#page='+v:''))})())});
