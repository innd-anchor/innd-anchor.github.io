// INND Anchor, offline shell for index_bridge.html only (the web version's own sw.js is not touched).
// - the page: network first (so updates arrive at once), the last good copy when there is no network;
// - the Firebase scripts: kept after the first load, so the app can start with no internet.
// Data itself is kept by Firestore (IndexedDB) and sent when the network is back.
'use strict';
var PAGE = 'anchor-page-v1', LIBS = 'anchor-libs-v1';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(clients.claim());
});

function pageKey(u) { return u.origin + u.pathname; }
function keep(name, key, res) {
  if (res && res.ok) { var c = res.clone(); caches.open(name).then(function (ch) { return ch.put(key, c); }).catch(function () {}); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);

  if (r.mode === 'navigate' && u.origin === self.location.origin && /\/index_bridge\.html$/.test(u.pathname)) {
    var key = pageKey(u);
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      function cached() { return caches.open(PAGE).then(function (ch) { return ch.match(key); }); }
      var timer = setTimeout(function () {
        cached().then(function (c) { if (c && !done) { done = true; resolve(c); } });
      }, 4000);
      fetch(r).then(function (res) {
        clearTimeout(timer);
        if (done) { keep(PAGE, key, res); return; }
        done = true; resolve(keep(PAGE, key, res));
      }).catch(function () {
        clearTimeout(timer);
        if (done) return;
        cached().then(function (c) { done = true; resolve(c || Response.error()); });
      });
    }));
    return;
  }

  if (u.hostname === 'www.gstatic.com' && u.pathname.indexOf('/firebasejs/') === 0) {
    e.respondWith(caches.open(LIBS).then(function (ch) {
      return ch.match(r).then(function (c) {
        var net = fetch(r).then(function (res) { if (res && res.ok) ch.put(r, res.clone()); return res; });
        if (c) { net.catch(function () {}); return c; }
        return net;
      });
    }));
  }
});
