/*
 * Grand Trunk '97 — GT Pakistan offline cache
 *
 * This worker deliberately handles only the game's own shell, vendor code and
 * assets. It never removes caches owned by another application, and a failed
 * background refresh is always contained so it cannot surface as an unhandled
 * service-worker rejection.
 */
const CACHE_PREFIX = 'nfs2pk-offline-';
const CACHE_NAME = `${CACHE_PREFIX}v91.5-flora-preview`;
const GAME_ROOT = new URL(self.registration.scope);

const shellPath = path => new URL(path, GAME_ROOT).toString();
const legacy = new URL(self.location.href).searchParams.get('engine') === 'webgl1';
const SHELL = [
  ...(legacy ? ['./vendor/three.min.js','./vendor/meshopt_decoder.js','./vendor/GLTFLoader.js'] : ['./vendor/gt-engine.js']),
  ...['karachi','lahore','islamabad','peshawar','quetta','murree'].map(id=>'./vendor/infill/'+id+'.js'),
  './index.html',
  './credits.html',
  './NFS2PK.html',
  './manifest.webmanifest',
  './assets/app-icon.svg',
  './assets/attract/presentation.css',
  ...['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza'].map(id=>'./assets/attract/'+id+'.webp'),
  './vendor/peerjs.min.js',
  './vendor/multiplayer.js',
  './vendor/race-loading.js',
  './vendor/light-transport.js',
  './assets/skies/kloofendal_48d_partly_cloudy_puresky_1k.hdr',
  './assets/skies/kloofendal_43d_clear_puresky_1k.hdr',
  './vendor/three-shaders.js',
  './vendor/three-postfx.js',
  './vendor/car-models.js',

  './vendor/three-showroom.js',
  './vendor/nfs-platform.js',
  './vendor/nfs-audio-ext.js',
  './vendor/route-data.js',
  './vendor/street-data.js',
  './vendor/route-geometry.js',
  './vendor/tracks/expansion.js',
  './assets/terrain-pipeline/authentic-dem.js',
  './assets/terrain-pipeline/authentic-paths.js',
  './assets/terrain-pipeline/authentic-expansion-surroundings.js',
  './assets/terrain-pipeline/blocks.js',
  './vendor/terrain.js',
  './vendor/infill/islamabad-rc1.js',
  './vendor/infill/islamabad-rc2-city.js',
  './vendor/city-blocks.js',
  './vendor/intersections.js',
  './vendor/race-markers.js',
  './vendor/rear-view.js',
  './vendor/instant-replay.js',
  './vendor/road-film.js',
  './vendor/road-lane-data.js', './vendor/road-markings.js',
  './vendor/photomaterials.js',
  ...['asphalt_02_diff_1k.jpg','asphalt_02_nor_gl_512.jpg','asphalt_02_rough_512.jpg','broadleaf_photo_atlas.png','broadleaf_bark.jpg','concrete_wall_004_tint_512.jpg'].map(id=>'./assets/surfaces/'+id),
  './assets/skies/evening_road_01_puresky_1k.hdr',
  './vendor/three-race.js',
  './vendor/geo-signage.js', './vendor/districts.js',
  './vendor/regional-trees.js', './vendor/margalla-benchmark.js',
  './assets/benchmark/regional-tree-meta.js',
  ...['margalla-tree','dry-broadleaf','murree-pine','karachi-palm'].flatMap(id=>['albedo','normal'].map(kind=>'./assets/benchmark/'+id+'-'+kind+'-low.webp')),
  ...['margalla-canopy.webp','murree-canopy.webp','margalla-facade.jpg','regional-facades.jpg'].map(id=>'./assets/benchmark/'+id),
  ...['aerial_grass_rock','coast_sand_01','forest_ground_04','grass_path_2','rock_face_03',
      'rocky_terrain_02','sandstone_blocks_05','leafy_grass'].map(id=>'./assets/surfaces/'+id+'_diff_1k.jpg'),
  './vendor/people-models.js',
  './vendor/realistic-people.js','./vendor/drivers.js','./vendor/driver-cockpit.js','./vendor/driver-creator.js','./assets/attract/driver-creator.css',
  ...['q_man_casual','q_man_casual2','q_woman_casual','q_woman_formal','anatomy-male','anatomy-female'].map(id=>'./assets/models/people/'+id+'.glb'),
  './vendor/street-life.js',
  './vendor/env-models.js',
  './vendor/tracks/karachi.js',
  './vendor/tracks/lahore.js',
  './vendor/tracks/islamabad.js',
  './vendor/tracks/peshawar.js',
  './vendor/tracks/quetta.js',
  './vendor/tracks/murree.js'
].map(shellPath);

const gamePath = path => {
  const base = GAME_ROOT.pathname.endsWith('/') ? GAME_ROOT.pathname : `${GAME_ROOT.pathname}/`;
  return path === GAME_ROOT.pathname ||
    path === `${base}index.html` ||
    path === `${base}credits.html` ||
    path === `${base}NFS2PK.html` ||
    path === `${base}manifest.webmanifest` ||
    path.startsWith(`${base}vendor/`) ||
    path.startsWith(`${base}assets/`);
};

const isGameRequest = request => {
  const url = new URL(request.url);
  return request.method === 'GET' && url.origin === GAME_ROOT.origin && gamePath(url.pathname);
};

const cacheResponse = async (request, response) => {
  if (!response || !response.ok) return response;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch (_) {
    // Storage can be unavailable or full; the network response remains usable.
  }
  return response;
};

const offlineResponse = async request => {
  if (request.mode === 'navigate') {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    const fallback = cache && await cache.match(shellPath('./index.html'));
    if (fallback) return fallback;
  }
  return new Response('Offline resource not cached', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
};

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (!isGameRequest(request)) return;
  // Let the media stack negotiate byte ranges. Never cache partial cuts.
  if (new URL(request.url).pathname.startsWith(GAME_ROOT.pathname+'assets/ost/')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    const cached = cache && (await cache.match(request) || await cache.match(request, { ignoreSearch: true }));
    // Keep the engine and UI together when switching builds on the same host.
    // The shell stores index.html, which also serves offline visits to the root.
    if (request.mode === 'navigate' || request.destination === 'script') {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) return await cacheResponse(request,response);
        return cached || response;
      } catch (_) {
        return cached || offlineResponse(request);
      }
    }
    const refresh = fetch(request).then(response => cacheResponse(request, response));

    if (cached) {
      // Stale-while-revalidate: retain instant offline-friendly loads without
      // allowing a failed refresh to become an unhandled rejected promise.
      event.waitUntil(refresh.then(() => undefined, () => undefined));
      return cached;
    }

    try {
      return await refresh;
    } catch (_) {
      return offlineResponse(request);
    }
  })());
});
