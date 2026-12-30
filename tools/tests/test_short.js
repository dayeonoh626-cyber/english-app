// 30분 레슨(줄이기·늘리기), 오늘 주제로 AI와 토론, Writing 메뉴 정리: node tools/tests/test_short.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }), errs = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message)); await p.addInitScript(() => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x"));
    AI.discuss = (o) => { window.__d = o; if (window.__fail) return Promise.reject(new Error("offline")); return Promise.resolve({ data: { reply: "Interesting. Why?", reply_ko: "왜요?", has_errors: true, corrected: "I went.", corrections: [{ type: "시제", wrong: "go yesterday", right: "went yesterday", reason: "과거" }], upgrade: "I'd argue that.", upgrade_note: "더 격식", tip: "", role: "" }, modelEntry: { role: "model", parts: [{ text: "{}" }] } }); }; }));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), go = async (h) => { await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(120); };
  const shot = async (n) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + n); if (OUT) { await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/sh_${n}.png` }); } };
  const D = new Date().toLocaleDateString("sv-SE"), L = async () => (await S()).lessons[D], sizes = (l) => ["words", "sentences", "expressions", "upgrades", "compose"].map((k) => l[k].length), steps = () => p.$$eval(".ls-step", (x) => x.map((a) => a.getAttribute("href").split("/").pop()));
  // 처음부터 30분으로 만들기
  await p.goto(B + "#/lesson"); await p.click('#lsNum [data-n="10"]'); await shot("start"); await p.click("#lsGo"); await p.waitForSelector(".tf-types"); await shot("home");
  let l = await L(); assert.deepEqual(sizes(l), [10, 3, 4, 4, 3]); assert.equal(l.rest.words.length, 40); assert.deepEqual(await steps(), ["words", "passage", "sentences", "expressions", "quiz", "compose", "write"]);
  // 한 단계도 안 했으면 늘렸다가 다시 줄일 수 있어요
  const all = l.words.concat(l.rest.words).map((w) => w.word); await p.click("#lsGrow"); await p.waitForTimeout(100); l = await L(); assert.deepEqual(sizes(l), [50, 6, 8, 8, 10]); assert.deepEqual(l.words.map((w) => w.word), all); assert(!l.short && !l.rest); assert.equal(await p.locator("#lsShort").count(), 1); assert((await steps()).includes("speak"));
  await p.evaluate(() => { const s = JSON.parse(localStorage["depth-english-v1"]); s.lessons = {}; s.settings.short = false; localStorage["depth-english-v1"] = JSON.stringify(s); window.onbeforeunload = null; });
  await p.goto(B + "?2#/lesson"); assert.match(await p.innerText("#lsNum .on"), /50/); await p.click("#lsGo"); await p.waitForSelector("#lsShort"); await p.click("#lsShort"); await p.waitForSelector("#lsGrow"); assert.deepEqual(sizes(await L()), [10, 3, 4, 4, 3]);
  // 단어 → 퀴즈(12문제, 보기 4개) → 영작
  await p.click(".dock > a.btn"); await p.waitForSelector(".wr"); assert.match(await p.innerText("h1"), /1\/1/); await p.click("#lsSkip"); for (const k of ["passage", "sentences", "expressions"]) { await p.waitForFunction((x) => location.hash.endsWith(x), k); await p.waitForTimeout(60); await p.click(k === "passage" ? "#lsNext" : "#lsSkip"); }
  await p.waitForSelector(".quiz-card"); assert.match(await p.innerText(".page-head p"), /\/ 12/);
  for (let i = 0; i < 40 && !(await p.locator(".score-big").count()); i++) await p.evaluate(() => {
    const bs = [...document.querySelectorAll(".choices button")]; if (bs.length) { if (bs.length !== 4) throw new Error("options " + document.querySelector(".quiz-card").innerText); (bs.find((x) => window.__a && x.dataset.w === window.__a[document.querySelector(".quiz-card").innerText.replace(/.*\n/, "")]) || bs[0]).click(); }
    else if (document.querySelector("#sp")) document.querySelector("#giveup").click(); else { while (document.querySelector("#lsCh button") && !document.querySelector("#nx")) document.querySelector("#lsCh button").click(); }
    window.__a = window.__a || {}; const r = document.querySelector(".choices .right"); if (r) window.__a[document.querySelector(".quiz-card").innerText.replace(/.*\n/, "")] = r.dataset.w;
    document.querySelector("#nx").click();
  });
  await go(`#/lesson/${D}/write`); await p.waitForSelector("#lsBox textarea"); await shot("write"); // 직접 쓰기와 순서 문제는 다른 테스트에서 봐요
  // 토론: 실패해도 쓴 글이 남고, 표현을 세고, 마치면 고친 부분이 실수 노트로
  await p.click('#lsMode [data-m="1"]'); await p.waitForSelector("#tkEnd"); await shot("talk0"); await p.click("#tkGo"); assert(/write$/.test(p.url()), "needs one answer");
  const say = async (t) => { const n = await p.locator(".msg.them").count(); await p.fill("#cw textarea, #cw input", t); await p.click("#cw .send-btn"); await p.waitForFunction((x) => document.querySelectorAll(".msg.them").length > x, n); await p.waitForTimeout(80); };
  await p.evaluate(() => (window.__fail = 1)); await p.fill("#cw textarea, #cw input", "I go yesterday."); await p.click("#cw .send-btn"); await p.waitForTimeout(200); assert.equal(await p.inputValue("#cw textarea, #cw input"), "I go yesterday."); await p.evaluate(() => (window.__fail = 0));
  const w = (await L()).words[0].word; await say("I go yesterday."); await say(`Honestly, ${w} matters here.`); assert.match(await p.innerText("#tkEnd"), /2번[\s\S]*표현 1개/); assert.equal(await p.locator("#tkT .on").count(), 1);
  const art = await p.evaluate(() => __d.article); assert(art.target.includes(w) && art.question && art.text.length > 100);
  await say("한국어로 말해요"); await shot("talk"); await p.goto(B + `?3#/lesson/${D}/write`); await p.waitForSelector("#tkEnd"); assert.match(await p.innerText("#tkEnd"), /3번/); // 나갔다 와도 그대로
  await p.click("#tkGo"); await p.waitForFunction(() => location.hash.endsWith("/done")); await shot("done"); let s = await S(); const wr = s.writings.filter((x) => x.kind === "talk"); assert.equal(wr.length, 1); assert.equal(wr[0].result.corrections.length, 2);
  await go("#/write/history/" + (s.writings.length - 1)); await p.waitForSelector(".review"); await shot("history"); await go("#/write/mistakes"); assert.match(await p.innerText(".mk-row"), /시제/);
  // 마친 뒤 나머지 하기: 단어는 2번째 묶음부터, 영작은 4번째부터, 끝낸 단계는 건너뛰기
  await go(`#/lesson/${D}/done`); await p.click("#lsGrow"); await p.waitForSelector(".ls-step"); l = await L(); assert.deepEqual(sizes(l), [50, 6, 8, 8, 10]); assert.equal(l.setAt, 1); assert(!l.done && l.step > 100); assert.equal(await p.locator(".ls-step.now").getAttribute("href"), `#/lesson/${D}/words`);
  await p.click(".dock > a.btn"); await p.waitForSelector(".wr"); assert.match(await p.innerText("h1"), /2\/5/); await go(`#/lesson/${D}/passage`); assert.match(await p.innerText("#lsNext"), /듣기/);
  const m = await p.evaluate((d) => { const me = JSON.parse(localStorage["depth-english-v1"]).lessons[d]; return Sync.merge({ lessons: { [d]: { step: 99, done: 1 } } }, { lessons: { [d]: me } }).lessons[d].words.length; }, D); assert.equal(m, 50);
  assert.equal(await p.evaluate(() => Sync.merge({ lessons: { a: { step: 105, grown: 1 } } }, { lessons: { a: { step: 199, grown: 1, done: 1 } } }).lessons.a.done), 1);
  // 메뉴 6 → 4, 표현 모음 탭
  await go("#/write"); assert.equal(await p.locator('.tf-type:not([href*="toefl"])').count(), 4); await p.click('a[href="#/write/phrases"]');
  for (const k of ["upgrade/words", "upgrade/field", "upgrade/sentence", "phrases"]) { await p.click(`.seg4 a[href="#/write/${k}"]`); await p.waitForTimeout(120); assert.equal(await p.locator(".seg4 .on").getAttribute("href"), "#/write/" + k); await shot("expr_" + k.replace("/", "_")); }
  await go("#/write"); await p.locator('a[href="#/write/sentences"]').last().click(); await p.waitForSelector(".seg"); await shot("saved"); await p.click('.seg a[href="#/write/notes"]'); await p.waitForTimeout(100); assert.match(await p.innerText("h1"), /내 저장함/);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
