// 맞힌 단어 간격 확인·실수 다시 고치기·듣기·말하기: node tools/tests/test_practice.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"]));
  const shot = (n) => OUT && p.screenshot({ path: `${OUT}/pr_${n}.png`, fullPage: true });
  const setup = () => p.evaluate(() => {
    AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x"));
    AI.reviewWriting = (o) => { window.__rv = o; return Promise.resolve({ band: "", scores: {}, overall: "좋아요", corrections: [], upgraded: "Up.", upgrade_notes: [], model: "M." }); };
    Speech.sttSupported = true; let n = 0;
    Speech.listen = ({ onInterim } = {}) => new Promise((res) => { const t = setTimeout(() => res("part " + ++n + " of my long spoken answer today"), 300); Speech.listen.stop = () => { clearTimeout(t); res("final words"); }; });
  });
  // 어제까지의 기록: 확인할 때가 된 단어 3개(단어장 1, AI 1, 두 번째 단계 1), 4일 전 첨삭
  await p.goto(B); await p.waitForTimeout(400);
  await p.locator("#sndBtn").count(); await p.goto(B + "#/settings"); await p.locator("#auto").click(); await p.waitForTimeout(100); // 저장 파일 만들기
  const day = await p.evaluate(() => Math.floor(Date.parse(new Date().toLocaleDateString("sv-SE")) / 864e5));
  await p.evaluate((d) => {
    const s = JSON.parse(localStorage["depth-english-v1"]);
    s.srs = { iconography: { c: "art", b: 0, d }, zeitgeisty: { c: "art", b: 3, d: d - 1, w: { word: "zeitgeisty", pos: "adj.", ko: "시대정신다운", example: "A zeitgeisty design sells.", example_ko: "" } }, chiaroscuro: { c: "art", b: 1, d: d + 5 }, canon: { c: "art", b: 0, d: d - 40 } };
    s.writings = [{ kind: "compose", text: "Many people says that a art is useless. It matter.", prompt: "x", date: Date.now() - 4 * 864e5, result: { corrections: [{ wrong: "says", right: "say", type: "문법", reason: "복수 주어" }, { wrong: "a", right: "", type: "문법", reason: "" }, { wrong: "matter", right: "matters", type: "문법", reason: "3인칭 단수" }], upgrade_notes: [] } }];
    s.settings.dayWords = 20; localStorage["depth-english-v1"] = JSON.stringify(s);
  }, day);
  await p.goto(B + "?1#/lesson"); await p.waitForTimeout(400); await setup();
  assert.equal(await p.innerText("#lsNum .on"), "20개"); await shot("start");
  await p.click("#lsGo"); await p.waitForSelector(".tf-types");
  let s = await S(), D = Object.keys(s.lessons)[0], L = s.lessons[D];
  assert.equal(L.words.length, 20); assert.deepEqual(L.review.map((w) => w.word), ["iconography", "zeitgeisty", "chiaroscuro"]); assert.equal(L.fix.length, 2); assert(!s.srs.canon);
  await p.click(".dock > a.btn");
  // 복습: iconography 고르기, zeitgeisty 직접 쓰기(한 글자 틀리면 기회 한 번 더)
  await p.locator(".choices button", { hasText: /^iconography$/ }).click(); await p.click("#nx");
  await p.fill("#sp", "zeitgeistty"); await p.click("#spGo"); assert.equal(await p.locator("#nx").count(), 0); await shot("type");
  await p.fill("#sp", "zeitgeisty"); await p.press("#sp", "Enter"); await p.click("#nx"); await p.fill("#sp", "chiaroscuro"); await p.click("#spGo"); await p.click("#nx"); await p.waitForSelector(".score-big");
  s = await S(); assert.deepEqual([s.srs.iconography.b, s.srs.iconography.d], [1, day + 3]); assert(!s.srs.zeitgeisty, "graduated"); assert.equal(s.srs.chiaroscuro.d, day + 5, "pulled early: schedule unchanged");
  await p.click("#lsNext");
  // 실수 고치기: 하나 맞히고 하나 틀리기
  await p.waitForSelector("#fxIn"); await p.fill("#fxIn", "say"); await p.click("#fxGo"); await shot("fix"); assert.equal(await p.locator(".q-fb.ok").count(), 1); await p.click("#fxNext"); await p.click("#lsPrev"); assert.equal(await p.inputValue("#qPast input"), "say"); await p.click("#qpNext");
  await p.click("#fxNo"); await p.click("#fxNext");
  s = await S(); assert.deepEqual(Object.values(s.fixes).map((f) => f[0]).sort(), [0, 1]);
  // 단어를 건너뛰어도 내일 확인에 들어가요
  await p.waitForSelector("#lsW"); await p.click("#lsSkip"); await p.waitForTimeout(100); s = await S();
  assert.equal(L.words.slice(0, 10).filter((w) => s.srs[w.word.toLowerCase()]?.d === day + 1).length, 10); assert(JSON.stringify(s.srs).length < 900, "bank words are stored without content");
  // 듣기
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/listen`), D); await p.waitForSelector("#lnMode"); await shot("shadow");
  await p.click("#lnMic"); await p.waitForSelector("#lnOut .ls-en"); assert.match(await p.innerText("#lnOut"), /% 일치/);
  await p.click('[data-m="dict"]'); const en = L.passage[0].en, ws = en.split(" ");
  await p.fill("#lnText", ws.filter((_, i) => i !== 1).join(" ").toUpperCase()); await p.click("#lnCheck"); await shot("dict");
  assert.equal((await p.locator("mark.miss").allInnerTexts()).join("-"), ws[1].replace(/[—–-]+$/, ""));
  for (let i = 0; i < 8; i++) await p.click("#lsNext");
  await p.waitForFunction(() => location.hash.endsWith("/sentences"));
  // 말하기: 세 번 말하고 첨삭
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/speak`), D);
  for (let i = 0; i < 3; i++) { await p.click("#spGo2"); await p.waitForTimeout(1100); await p.click("#spGo2"); await p.waitForFunction(() => !document.querySelector("#spGo2").disabled); }
  assert.match(await p.inputValue("#spText"), /part \d.*part \d/s); s = await S(); assert.equal(s.lessons[D].speak.length, 3); assert(s.lessons[D].speak.every((x) => x[0] > 5));
  await p.click("#spFix"); await p.waitForSelector(".review"); await shot("speak"); assert.equal(await p.evaluate(() => __rv.kind), "speaking");
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // 앞으로 빼기 → 단계에서 사라지고, 다시 켜면 돌아와요
  await p.click("#lsNoOral"); await p.waitForSelector("#lsBox"); await p.evaluate((d) => (location.hash = `#/lesson/${d}`), D);
  await p.waitForSelector("#lsOral"); assert.equal(await p.locator('.tf-type[href$="/listen"]').count(), 0); await p.check("#lsOral"); await p.waitForSelector('.tf-type[href$="/listen"]'); await shot("home");
  // 실수 노트 · 예전 형식 레슨 · 동기화
  await p.evaluate(() => (location.hash = "#/write/mistakes")); await p.waitForSelector(".mk-row"); await shot("mistakes");
  const old = await p.evaluate(() => { const m = Sync.merge({ srs: { a: { d: 3 } }, fixes: { x: [1, 9] } }, { srs: { a: { d: 9 }, b: { d: 1 } }, fixes: { x: [0, 5] } }); return [m.srs, m.fixes]; });
  assert.deepEqual(old, [{ a: { d: 9 }, b: { d: 1 } }, { x: [1, 9] }]);
  await p.evaluate((d) => { const s = JSON.parse(localStorage["depth-english-v1"]), l = s.lessons[d]; delete l.did; delete l.fix; l.review = []; l.step = 2; localStorage["depth-english-v1"] = JSON.stringify(s); }, D);
  await p.goto(B + "?2#/lesson"); await p.waitForSelector(".tf-types"); assert.match(await p.locator(".dock > a.btn").getAttribute("href"), /passage$/);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
