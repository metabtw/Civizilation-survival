const PREFIX='otuken-';
const CACHE=PREFIX+'demo-1';
const FILES=[
  "./",
  "index.html",
  "style.css",
  "app.js",
  "data.json",
  "battle.js",
  "sim.js",
  "camera.js",
  "rules.js",
  "profile.js",
  "share.js",
  "pwa.js",
  "icons.js",
  "settlement.js",
  "sound.js",
  "visuals.js",
  "manifest.webmanifest",
  "assets/battle-figures.webp",
  "assets/building-0.webp",
  "assets/building-1.webp",
  "assets/building-2.webp",
  "assets/building-3.webp",
  "assets/building-4.webp",
  "assets/capital-1.webp",
  "assets/capital-2.webp",
  "assets/capital-3.webp",
  "assets/eye-horizon.webp",
  "assets/eye-reins.webp",
  "assets/eye-scenery.webp",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/leader-0.webp",
  "assets/leader-1.webp",
  "assets/leader-2.webp",
  "assets/leader-3.webp",
  "assets/leader-4.webp",
  "assets/leader-5.webp",
  "assets/leader-6.webp",
  "assets/leader-7.webp",
  "assets/otuken.webp",
  "assets/sefer.mp3",
  "assets/terrain-forest.webp",
  "assets/terrain-pass.webp",
  "assets/terrain-valley.webp",
  "assets/troops.webp"
];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).catch(()=>caches.match(new URL('index.html',self.registration.scope))));
    return;
  }
  const url=new URL(request.url);
  if(!FILES.some(path=>new URL(path,self.registration.scope).href===url.href))return;
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
});
