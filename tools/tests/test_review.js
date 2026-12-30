// 복습 양과 레슨 구성: node tools/tests/test_review.js [화면 저장 폴더]
const { chromium } = require("playwright"), assert = require("assert"), fs = require("fs");
const B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); p.setDefaultTimeout(8000);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x")); }));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), shot = (n) => OUT && p.screenshot({ path: `${OUT}/rv_${n}.png`, fullPage: true });
  await p.goto(B + "#/settings"); await p.locator("#auto").click(); await p.waitForTimeout(100);
  const words = JSON.parse(fs.readFileSync("js/data/vocab/art.json")).subs.flatMap((s) => s.words.map((w) => w[0].toLowerCase())), D = new Date().toLocaleDateString("sv-SE"), day = Math.floor(Date.parse(D) / 864e5);
  const seed = async (n, d, num, short) => {
    await p.evaluate(([ws, d, num, short]) => { const s = JSON.parse(localStorage["depth-english-v1"]); s.lessons = {}; s.saved = {}; s.srs = Object.fromEntries(ws.map((w) => [w, { c: "art", b: 0, d }])); s.settings.dayWords = num; s.settings.short = short; localStorage["depth-english-v1"] = JSON.stringify(s); }, [words.slice(0, n), d, num, short]);
    await p.goto(`${B}?${Math.random()}#/lesson`); await p.selectOption("#lsCat", "law"); await p.click("#lsGo"); await p.waitForSelector(".ls-part"); return (await S()).lessons[D];
  };
  const size = (L) => [L.review.length, L.again.length];
  assert.deepEqual(size(await seed(150, day, 20, false)), [40, 24]);
  assert.deepEqual(size(await seed(60, day + 2, 50, false)), [30, 0], "nothing due: pull 30 early");
  assert.deepEqual(size(await seed(150, day, 50, true)), [20, 0]);
  const L = await seed(150, day, 50, false); assert.equal(L.review.length, 40); assert(L.again.length > 55 && L.again.length <= 60); // 새 단어와 겹치면 빠져요
  assert.equal(new Set(L.review.concat(L.again).map((w) => w.word)).size, 40 + L.again.length);
  assert.deepEqual((await p.locator(".ls-part").allInnerTexts()).map((t) => t.split(" ")[0]), ["1부", "2부", "3부"]); await shot("home");
  await p.goto(`${B}?z#/lesson/${D}/review`); await p.click("#lsPass"); await p.waitForSelector("#lsW"); assert.match(await p.innerText("#lsNext"), /10개 확인하기 \+ 복습 12개/); await shot("words");
  await p.click("#lsNext"); await p.waitForSelector(".quiz-card"); assert.equal(await p.innerText("#fbar .fb-n"), "1 / 22");
  const q = await p.evaluate(() => JSON.parse(localStorage["mongle-drill"] || "null"));
  await p.locator(".choices button").first().click(); await p.locator("#nx").click(); assert.match(await p.innerText(".q-label"), /지난 단어/); await shot("mixed");
  // 복습 단어를 맞히면 다음 확인은 3일 뒤
  const lab = await p.innerText(".quiz-card"), all = L.again.slice(0, 12), hit = all.find((w) => lab.includes(w.example_ko) || lab.includes(w.ko)); assert(hit);
  await p.locator(`.choices button[data-w="${hit.word}"]`).click(); assert.deepEqual([(await S()).srs[hit.word.toLowerCase()].b, (await S()).srs[hit.word.toLowerCase()].d], [1, day + 3]);
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/words`), D); await p.waitForTimeout(100); await p.goto(`${B}?y#/lesson/${D}/words`);
  for (let i = 0; i < 5; i++) { await p.click("#lsSkip"); await p.waitForTimeout(80); }
  assert(p.url().endsWith("/passage")); assert.match(await p.innerText("body"), /1부 외우기 끝/);
  // 영작은 오늘 배운 것 위주, 지난 레슨 문장도 섞여요
  await p.goto(`${B}?q#/settings`); await p.evaluate((d) => { const s = JSON.parse(localStorage["depth-english-v1"]), l = s.lessons[d]; s.lessons = {}; [1, 3].forEach((n) => (s.lessons[new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10)] = JSON.parse(JSON.stringify(Object.assign(l, { done: 1 }))))); localStorage["depth-english-v1"] = JSON.stringify(s); }, D);
  await p.goto(`${B}?r#/lesson`); await p.click("#lsGo"); await p.waitForSelector(".ls-part"); const N = (await S()).lessons[D], cnt = (re) => N.compose.filter((x) => re.test(x.from)).length; assert.equal(N.compose.length, 10); assert.equal(cnt(/지난/), 2); assert.equal(cnt(/오늘/), 8);
  const taught = JSON.stringify([N.words, N.sentences, N.expressions, N.upgrades]); assert(N.compose.filter((x) => /오늘/.test(x.from)).every((x) => taught.includes(JSON.stringify(x.en).slice(1, -1))));
  // 힌트 숨기고 시작하기는 다음 문장에도 이어져요
  await p.goto(`${B}?s#/lesson/${D}/compose`); await p.waitForSelector(".cp-keys button i"); await p.click("#cpHard"); assert.equal(await p.locator(".cp-h").count(), 0); await p.click("#cpNext"); await p.waitForSelector("#cpMore"); assert.equal(await p.locator(".cp-h").count(), 0); await p.click("#cpMore"); assert(await p.locator(".cp-h").count() >= 1);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
