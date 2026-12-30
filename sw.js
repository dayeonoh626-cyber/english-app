/* 오프라인 지원 — 새 버전을 올릴 때 CACHE 숫자를 올려요 */
const CACHE = "mongle-v34";
const CORE = [
  "./", "index.html", "manifest.webmanifest", "css/style.css", "css/depth.css",
  "js/config.js", "js/data/categories.js", "js/data/articles.js", "js/data/phrases.js", "js/data/toefl.js", "js/data/upgrade.js", "js/data/examples.js", "js/data/lesson.js", "js/data/keys.js", "js/data/pairs.js", "js/data/grammar.js", "js/data/voice.js",
  "js/speech.js", "js/ai.js", "js/sync.js", "js/app.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];
// 분야별 단어와 미리 써 둔 글: 인터넷이 없을 때도 쓸 수 있게 뒤에서 천천히 받아요 (실패해도 설치는 계속)
const VOCAB = ["politics", "realestate", "crafts", "interior", "law", "hospitality", "marketing", "urban", "art", "architecture", "history", "philosophy", "economics", "startups", "tech", "environment", "lifestyle", "education", "psychology", "health", "fashion", "graduate"].flatMap((id) => [`js/data/vocab/${id}.json`, `js/data/reads/${id}.json`]);
const CDN = ["cdn.jsdelivr.net", "www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE).then(() => { VOCAB.forEach((u) => c.add(u).catch(() => {})); })).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== "mongle-tts" && k !== "mongle-voice2").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && url.pathname.includes("/audio/")) return; // 녹음은 js/speech.js가 따로 저장해요
  if (!same && !CDN.includes(url.hostname)) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(req, { ignoreSearch: same });
    const net = fetch(req).then((res) => { if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()); return res; });
    if (!same) return cached || net.catch(() => cached);
    if (!cached) return net;
    return Promise.race([net.catch(() => cached), new Promise((r) => setTimeout(() => r(cached), 3500))]);
  }));
});
