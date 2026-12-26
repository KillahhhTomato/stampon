var C="stamp-v7";
self.addEventListener("install",function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"])}));self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==C}).map(function(x){return caches.delete(x)}))}));self.clients.claim()});
self.addEventListener("fetch",function(e){if(e.request.method!=="GET")return;if(new URL(e.request.url).pathname.indexOf("/api/")===0)return;e.respondWith(fetch(e.request).then(function(r){var c2=r.clone();caches.open(C).then(function(c){c.put(e.request,c2)});return r}).catch(function(){return caches.match(e.request).then(function(m){return m||caches.match("index.html")})}))});

// Optional daily nudge (Web Push). The push carries no text; we always show the same fixed notification.
self.addEventListener("push",function(e){e.waitUntil(Promise.all([self.registration.showNotification("StamPON!",{tag:"stampon-daily",icon:"icon-192.png",badge:"icon-192.png"}),(self.navigator&&self.navigator.setAppBadge?self.navigator.setAppBadge(1):Promise.resolve()).catch(function(){})]))});
self.addEventListener("notificationclick",function(e){e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(l){for(var i=0;i<l.length;i++){if("focus"in l[i])return l[i].focus()}return self.clients.openWindow("./")}))});
