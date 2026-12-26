// 미리 써 둔 글 220편 · 다음 레슨 미리 만들기: node tools/tests/test_reads.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), fs = require("fs"), B = "http://localhost:8765/", OUT = process.argv[2];
const dir = __dirname + "/../../js/data/", ids = fs.readdirSync(dir + "vocab").map((f) => f.slice(0, -5));
for (const id of ids) {
  const r = JSON.parse(fs.readFileSync(`${dir}reads/${id}.json`)).reads; assert.equal(r.length, 10, id);
  r.forEach((x) => assert(x.title && x.title_ko && x.level >= 1 && x.p.flat().length === 9 && x.p.flat().every((s) => s.length === 2 && s[0] && s[1]), id + x.title));
}
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [];
  p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept());
  await p.addInitScript(() => { window.__n = 0; window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.reviewWriting = (o) => { window.__rv = o; return Promise.reject(new Error("x")); }; AI.generateLesson = (o) => { window.__n++; window.__o = o; return window.__fail ? Promise.reject(new Error("x")) : new Promise((r) => setTimeout(() => r({ title: "Prepared Topic", title_ko: "미리", passage: [], compose: [], words: [...Array(15).keys()].map((i) => ({ word: "preword" + "abcdefghijklmno"[i], pos: "n.", ko: "뜻" + i, example: "A preword" + "abcdefghijklmno"[i] + " here.", example_ko: "예" })), sentences: [...Array(9).keys()].map((i) => ({ en: "Sentence number " + i + " is here.", ko: "문장" })), expressions: [...Array(12).keys()].map((i) => ({ phrase: "phrase " + i, ko: "표현" + i })), upgrades: [...Array(12).keys()].map((i) => ({ plain: "p" + i, ups: ["u" + i], ko: "k" })) }), 500)); }; }); });
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), go = (h) => p.evaluate((x) => (location.hash = x), h), next = () => p.evaluate(() => JSON.parse(localStorage["mongle-next"] || "null"));
  const shot = (n) => OUT && p.screenshot({ path: `${OUT}/rd_${n}.png`, fullPage: true });
  await p.goto(B); await p.waitForSelector(".cat-card"); assert.match(await p.locator(".cat-card").nth(3).innerText(), /10편/);
  // 분야 → 글 → 읽음 → 홈의 최근 글, 새로고침 뒤에도
  await go("#/cat/law"); await p.waitForSelector(".art-card"); assert.equal(await p.locator(".art-card").count(), 10); await shot("cat");
  await p.locator(".art-card").nth(4).click(); await p.waitForSelector(".r-title"); assert.equal(await p.locator("#delArt").count(), 0); assert.equal(await p.locator(".sent").count() >= 9, true);
  await p.click("#markRead"); await shot("reader"); const title = (await p.innerText(".r-title")).trim();
  let s = await S(); assert(!Object.keys(s.articles).some((k) => k.startsWith("base-")), "not in records"); assert(s.read["base-law-5"]);
  await p.goto(B + "?2#/"); await p.waitForSelector("#recent .art-card"); assert((await p.innerText("#recent")).includes(title));
  for (const k of ["", "/summary", "/opinion", "/discuss"]) { await p.goto(B + "?3#/read/base-law-5" + k); await p.waitForFunction((t) => document.querySelector("#view, main").innerText.includes(t), title); }
  // 파일을 못 불러와도 앱은 살아 있어요
  await p.route("**/reads/art.json", (r) => r.abort()); await go("#/cat/art"); await p.waitForSelector("#artList"); await p.unroute("**/reads/art.json");
  // 기본 레슨에도 글이 있고, 한 단계를 하면 다음 레슨을 미리 만들어요
  await p.evaluate(() => (window.__fail = 1)); await go("#/lesson"); await p.selectOption("#lsCat", "law"); await p.click("#lsGo"); await p.waitForSelector(".tf-types");
  s = await S(); let D = Object.keys(s.lessons)[0], L = s.lessons[D]; assert.equal(L.src, "bank"); assert.equal(L.passage.length, 9); assert.match(L.rid, /^base-law-/); assert.notEqual(L.rid, "base-law-5");
  const n0 = await p.evaluate(() => __n); await p.evaluate(() => (window.__fail = 0)); await go(`#/lesson/${D}/passage`); await p.waitForSelector(".ls-line"); assert.equal(await p.locator(".ls-line").count(), 9); assert.equal(await p.locator(".ls-line mark").count() > 0, /오늘 배운 단어/.test(await p.innerText(".page-head p"))); await shot("passage"); await p.click("#lsNext");
  await go(`#/lesson/${D}`); await p.waitForSelector(".ls-nx:not([hidden])"); assert.match(await p.innerText(".ls-nx"), /만드는 중/); await shot("making");
  await p.waitForFunction(() => /미리 만들어 뒀어요/.test(document.querySelector(".ls-nx").innerText)); await shot("ready"); assert.equal(await p.evaluate(() => __n), n0 + 1);
  s = await S(); assert(s.read[L.rid]); let N = await next(); assert.notEqual(N.cat, "law");
  // 다음 날: 그 분야가 골라져 있고, AI를 부르지 않고(인터넷이 없어도) 바로 열려요
  await p.evaluate(() => { const s = JSON.parse(localStorage["depth-english-v1"]); s.lessons = {}; localStorage["depth-english-v1"] = JSON.stringify(s); const n = JSON.parse(localStorage["mongle-next"]); n.day = "2020-01-01"; localStorage["mongle-next"] = JSON.stringify(n); });
  await p.goto(B + "?4#/lesson"); await p.waitForSelector("#lsReady:not([hidden])"); assert.equal(await p.inputValue("#lsCat"), N.cat); await shot("start");
  await p.selectOption("#lsCat", "art"); assert(await p.locator("#lsReady").isHidden()); await p.selectOption("#lsCat", N.cat);
  await p.click("#lsGo"); await p.waitForSelector(".tf-types", { timeout: 2500 }); assert.equal(await p.evaluate(() => __n), 0);
  L = Object.values((await S()).lessons)[0]; assert.deepEqual([L.title, L.src, L.words.length, L.cat, L.passage.length, L.compose.length], ["Prepared Topic", "ai", 50, N.cat, 9, 12]); assert(L.ptitle); assert.equal(await next(), null);
  // 실패하면 하루 세 번까지만 저절로
  await p.evaluate(() => { window.__fail = 1; localStorage.removeItem("mongle-next-try"); }); D = Object.keys((await S()).lessons)[0];
  for (let i = 0; i < 5; i++) { await go(`#/lesson/${D}/passage`); await p.waitForSelector(".ls-line"); await p.click("#lsNext"); await p.waitForTimeout(80); }
  assert.equal(await p.evaluate(() => __n), 3); await go(`#/lesson/${D}`); await p.evaluate(() => (window.__fail = 0)); await p.click("[data-prep]"); await p.waitForFunction(() => localStorage["mongle-next"]);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
