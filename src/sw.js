// Service worker: saves the whole site on first visit so it works offline.
// Pages and scripts are fetched fresh when online, and the saved copy is used
// when offline. Video and audio come from the saved copy. After replacing a
// media file, change the version number so visitors get the new one.
const VERSION = "surf-lab-v4";

const FILES = [
  "./", "index.html", "getting-started.html", "tutorial.html", "practice.html", "tips.html", "play.html", "workshop.html",
  "manifest.json", "js/knives.js", "js/chars.js", "readme.html", "js/access.js", "css/access.css", "css/xp.css", "js/sounds.js", "js/props.js", "js/decor.js", "js/mirror.js", "js/boom.js", "js/pc.js", "js/console.js", "js/textures.js", "js/binds.js", "js/models.js", "vendor/GLTFLoader.js", "CREDITS.txt", "img/illus-entry.svg", "img/illus-height.svg", "img/illus-airstrafe.svg", "counter-strike.html", "img/illus-surf.svg", "readme.txt", "css/style.css", "js/app.js", "js/play.js", "js/workshop.js", "js/practice.js", "js/game.js", "js/maps.js", "js/desktop.js", "css/game.css",
  "vendor/bootstrap.min.css", "vendor/bootstrap.bundle.min.js", "vendor/three.min.js",
  "img/logo.svg", "img/wallpaper.png", "img/icon-start.svg", "img/icon-tutorial.svg",
  "img/icon-practice.svg", "img/icon-play.svg", "img/icon-workshop.svg", "img/icon-tips.svg", "img/icon-access.svg",
  "img/diagram-annotated.svg",
  "icons/icon-192.png", "icons/icon-512.png",
  "media/walkthrough.mp4", "media/walkthrough.vtt", "media/poster.png",
  "media/step1.mp3", "media/step2.mp3", "media/step3.mp3", "media/step4.mp3", "media/step5.mp3",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name !== VERSION).map((name) => caches.delete(name)))),
  );
  self.clients.claim();
});

// Video and audio players ask for parts of a file, so cut the saved copy to size
async function partial(request, response) {
  const match = /bytes=(\d*)-(\d*)/.exec(request.headers.get("range"));
  if (!match) return response;
  const data = await response.arrayBuffer();
  const start = match[1] ? Number(match[1]) : data.byteLength - Number(match[2]);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), data.byteLength - 1) : data.byteLength - 1;
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": response.headers.get("Content-Type"),
      "Content-Range": `bytes ${start}-${end}/${data.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

async function respond(request) {
  const saved = await caches.match(request, { ignoreSearch: true });
  if (saved && new URL(request.url).pathname.includes("/media/")) {
    return request.headers.has("range") ? partial(request, saved) : saved;
  }
  try {
    const fresh = await fetch(request.url, { cache: "no-cache" });
    if (fresh.status === 200) {
      const cache = await caches.open(VERSION);
      await cache.put(request.url.split("?")[0], fresh.clone());
    }
    return fresh;
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(respond(request));
});
