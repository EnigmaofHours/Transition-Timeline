/* ============================================================
   Transition Ops — offline shell.

   The app is four local files plus two icons. Webfonts come from
   Google and are cached opportunistically at runtime: offline
   without them the page still renders correctly, because every
   font token declares a real system fallback stack.

   BUMP `CACHE` WHENEVER ANY SHELL FILE CHANGES.
   The old cache is deleted on activate, so a stale build cannot
   outlive the bump — but forget to bump and phones will keep
   serving the previous version indefinitely.
   ============================================================ */
var CACHE = "transition-ops-v1";
var RUNTIME = "transition-ops-fonts-v1";

var SHELL = [
  "./",
  "./index.html",
  "./assets/css/app.css",
  "./assets/js/data.js",
  "./assets/js/app.js",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && k !== RUNTIME) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  /* Google Fonts: serve what is cached, refresh in the background. */
  if (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com") {
    e.respondWith(
      caches.open(RUNTIME).then(function (c) {
        return c.match(req).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && res.status === 200) c.put(req, res.clone());
            return res;
          }).catch(function () { return hit; });
          return hit || net;
        });
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  /* Own files: cache first, then network, then the shell for navigations. */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === "basic") {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === "navigate") return caches.match("./index.html");
      });
    })
  );
});
