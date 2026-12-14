const CACHE = "minhas-financas-v2.4-import2";
const assets = [
  "./",
  "index.html",
  "app.js?import2",
  "storage.js",
  "finance.js",
  "import.js",
  "xlsx.js",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll(assets.map((path) => new Request(path, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("minhas-financas-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    new URL(e.request.url).origin !== self.location.origin
  )
    return;
  e.respondWith(
    caches
      .match(e.request)
      .then(
        (c) =>
          c ||
          fetch(e.request).catch(() =>
            e.request.mode === "navigate"
              ? caches.match("index.html")
              : Response.error(),
          ),
      ),
  );
});
