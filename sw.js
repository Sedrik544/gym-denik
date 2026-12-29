// Service worker: díky němu aplikace funguje i bez internetu.
//
// Při instalaci si uloží všechny soubory do telefonu a pak je bere odtamtud.
// Novou verzi pozná podle toho, že se změní VERZE. Tu nepiš ručně:
// po každé změně aplikace spusť `npm run verze`.

const VERZE = '9faa2ae1771b';
const SOUBORY = [
  './',
  'manifest.webmanifest',
  'css/styl.css',
  'js/app.js',
  'js/cviky.js',
  'js/data.js',
  'js/kresleni.js',
  'js/obrazovky.js',
  'js/ranky.js',
  'js/reakce.js',
  'js/telo.js',
  'js/trener.js',
  'fonts/archivo-latin.woff2',
  'fonts/archivo-latin-ext.woff2',
  'ikony/ikona-180.png',
  'ikony/ikona-192.png',
  'ikony/ikona-512.png',
];
const PREDPONA = 'gym-denik-';
const SKRYS = PREDPONA + VERZE;

self.addEventListener('install', (e) => {
  // cache: 'reload' znamená „vezmi to opravdu z internetu, ne ze staré paměti prohlížeče“
  e.waitUntil(caches.open(SKRYS).then((s) => s.addAll(SOUBORY.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const jmeno of await caches.keys()) {
      if (jmeno.startsWith(PREDPONA) && jmeno !== SKRYS) await caches.delete(jmeno);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  const hledat = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith((async () => {
    const skrys = await caches.open(SKRYS);
    return (await skrys.match(hledat, { ignoreSearch: true })) ?? fetch(e.request);
  })());
});

// Aplikace pošle „aktualizovat“, když klepneš na tlačítko s novou verzí.
self.addEventListener('message', (e) => {
  if (e.data === 'aktualizovat') self.skipWaiting();
});
