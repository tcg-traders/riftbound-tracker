/* Lets the site be installed and open without a connection. Pages and prices always come from the network first. */
var C = "rpt-VERSION";
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf("rpt-") === 0 && n !== C; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  function keep(r) { if (r.ok) { var c = r.clone(); caches.open(C).then(function (x) { x.put(e.request, c); }); } return r; }
  if (/[?&]v=|\.woff2$/.test(u.href)) e.respondWith(caches.match(e.request).then(function (m) { return m || fetch(e.request).then(keep); }));
  else if (e.request.mode === "navigate" || /\/data\//.test(u.pathname)) e.respondWith(fetch(e.request).then(keep).catch(function () { return caches.match(e.request).then(function (m) { return m || Promise.reject(new Error("offline")); }); }));
});
