// 레슨에서 이전/다음, 로고 줄 그대로: node tools/tests/test_back.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 375, height: 667 } }), errs = []; p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x")); }));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), shot = async (n) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + n); if (OUT) await p.screenshot({ path: `${OUT}/back_${n}.png` }); };
  const logo = () => p.evaluate(() => { const r = (q) => { const x = document.querySelector(q).getBoundingClientRect(); return [x.x, x.y, x.width, x.height]; }; return [r(".brand"), r(".topbar-right a")]; });
  const h1 = async (re) => { await p.waitForFunction((r) => { const h = document.querySelector(".page-head h1"); return h && new RegExp(r).test(h.textContent); }, re.source); }, prev = () => p.click("#lsPrev"), fwd = () => p.click("#lsFwd");
  await p.goto(B + "#/"); await p.waitForSelector(".cat-card"); const at0 = await logo();
  await p.evaluate(() => (location.hash = "#/lesson")); await p.click("#lsGo"); await p.waitForSelector(".tf-types"); const D = Object.keys((await S()).lessons)[0];
  await p.click(".dock > a.btn"); await h1(/오늘의 단어 1\/5/); assert.deepEqual(await logo(), at0); assert.equal(await p.locator("#lsPrev").count(), 0); assert.equal(await p.locator("#lsFwd").count(), 0);
  // 확인 문제 → 단어 목록 → 이어서 확인
  await p.click("#lsNext"); await p.waitForSelector(".quiz-card"); assert.deepEqual(await logo(), at0); assert.equal(await p.innerText(".fb-n"), "1 / 10"); await p.locator(".choices button").first().click(); await shot("check"); await p.click("#nx"); await p.waitForSelector("#lsPrev"); const q2 = await p.innerText(".quiz-card"); await prev(); assert.match(await p.innerText("#qPast"), /1문제 전/); assert.equal(await p.locator("#qPast .choices button.right").count(), 1); assert.equal(await p.locator("#qPast .copy, #qPast [id]:not(#qpNext)").count(), 0); await shot("past"); assert.deepEqual(await logo(), at0);
  const sc = JSON.stringify((await S()).vstats); await p.click("#qpNext"); assert.equal(await p.locator("#qPast").count(), 0); assert.equal(await p.innerText(".quiz-card"), q2, "live question unchanged"); assert.equal(JSON.stringify((await S()).vstats), sc);
  await p.locator(".choices button").first().click(); await prev(); await p.click("#qpNext"); await p.waitForSelector("#nx"); await p.click("#nx"); await prev(); assert.match(await p.innerText("#qPast"), /1문제 전/); await prev(); assert.match(await p.innerText("#qPast"), /2문제 전/); await prev(); await p.waitForSelector("#lsW"); assert.match(await p.innerText("#lsNext"), /이어서 확인/);
  await p.click("#lsNext"); await prev(); assert.match(await p.innerText("#qPast"), /1문제 전/); await p.click("#qpNext"); await p.click("#qList"); await p.waitForSelector("#lsW");
  // Vocab 문제: 첫 문제엔 '이전'이 없고, 쓰기 답도 남아요
  await p.evaluate(() => { sessionStorage.setItem("mongle-qmode", "spell"); location.hash = "#/vocab/quiz/health"; }); await p.waitForSelector("#start, #qGo, .btn-block"); await p.locator(".btn-block").last().click(); await p.waitForSelector("#sp"); assert.equal(await p.locator("#lsPrev").count(), 0); await p.fill("#sp", "zzz"); await p.click("#spGo"); await p.click("#nx"); await p.waitForSelector("#sp"); await p.fill("#sp", "half"); await prev(); assert.equal(await p.inputValue("#qPast input"), "zzz"); assert(!(await p.isVisible("#lsPrev"))); await shot("past_vocab"); await p.click("#qpNext"); assert.equal(await p.inputValue("#sp"), "half", "typing kept");
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/words`), D); await p.waitForSelector("#lsW"); assert(!(await p.evaluate(() => document.body.classList.contains("qpast"))));
  // 묶음 사이
  await p.click("#lsSkip"); await h1(/단어 2\/5/); await shot("words"); await prev(); await h1(/단어 1\/5/); for (const n of [2, 3, 4, 5]) { await p.click("#lsSkip"); await h1(new RegExp(`단어 ${n}/5`)); }
  await p.click("#lsSkip"); await h1(/📰/); await prev(); await h1(/단어 5\/5/); await prev(); await h1(/단어 4\/5/); await shot("both"); await fwd(); await h1(/단어 5\/5/); await fwd(); await h1(/📰/); assert.equal(await p.locator("#lsFwd").count(), 0);
  assert.equal((await S()).lessons[D].setAt, 0); assert.equal((await S()).lessons[D].step, 1, "going back keeps progress");
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/sentences`), D); await h1(/오늘의 문장/); await p.click("#lsNext"); await h1(/오늘의 표현/); await prev(); await h1(/오늘의 문장/); await fwd(); await h1(/오늘의 표현/);
  // 영작: 문장 사이, 다음 단계에서 돌아오면 마지막 문장
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/compose`), D); await h1(/심화 영작/); await p.click("#cpNext"); await p.waitForFunction(() => /^2 \//.test((document.querySelector("#cp") || {}).innerText)); await prev(); await p.waitForFunction(() => /^1 \//.test((document.querySelector("#cp") || {}).innerText)); await prev(); await p.waitForFunction(() => /quiz$/.test(location.hash));
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/speak`), D); await h1(/말하기/); await prev(); await p.waitForFunction(() => /^12 \//.test((document.querySelector("#cp") || {}).innerText)); assert.equal(await p.locator("#lsFwd").count(), 0);
  // 듣기: 건너뛴 단계는 다시 와도 '건너뜀'으로 남아요
  await p.evaluate((d) => (location.hash = `#/lesson/${d}/listen`), D); await h1(/듣기/); await p.click("#lsNext"); await p.waitForTimeout(80); assert.equal((await S()).lessons[D].lnAt, 1); await prev(); await p.waitForTimeout(80); assert.equal((await S()).lessons[D].lnAt, 0); await p.click("#lsPass"); await p.waitForFunction(() => /sentences$/.test(location.hash)); await prev(); await h1(/듣기/); await fwd(); await p.waitForFunction(() => /sentences$/.test(location.hash)); assert.equal((await S()).lessons[D].did.listen, "skip");
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
