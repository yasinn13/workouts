// Change the version number whenever any file changes, so the phone fetches the update.
// A "service worker": a helper that keeps a copy of the app on your phone.
// CACHE names that copy.
const CACHE='workout-v1';
// The files to copy.
const FILES=['./','index.html','app.js','manifest.json','icon-192.png','icon-512.png'];
// On install: download every file into the copy.
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
// When a new version takes over: delete older copies (your saved data is not touched).
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('workout-')&&n!==CACHE).map(n=>caches.delete(n))))));
// When the app asks for a file: use the copy, or the internet if there is none.
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request))));
