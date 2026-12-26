// 문장·단어 저장: node tools/tests/test_keep.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = [];
  p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x"));
    AI.lookupWord = ({ word }) => (window.__off ? Promise.reject(new Error("인터넷 없음")) : Promise.resolve({ word, pos: "n.", ko: "뜻" })); AI.reviewCompose = () => Promise.resolve({ score: 8, corrections: [], upgrade_notes: [], upgraded: "A better sentence here.", model: "The model sentence here." }); }));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), go = (h) => p.evaluate((x) => (location.hash = x), h), sents = async () => (await S()).notes.filter((n) => n.s);
  const shot = (n) => OUT && p.screenshot({ path: `${OUT}/kp_${n}.png` }), fits = async (n) => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n);
  await p.goto(B); await p.waitForSelector(".cat-card");
  // 읽기 글: 말풍선에서 단어와 문장 저장, 다시 누르면 취소
  await go("#/read/base-law-5"); await p.waitForSelector(".r-body .w"); await p.locator(".r-body .w").nth(1).click(); await p.click("#bbSave"); await p.click(".bubble [data-keep]"); await shot("bubble");
  let s = await S(), k = Object.keys(s.saved)[0]; assert(s.saved[k].ko && s.saved[k].example && s.saved[k].example_ko);
  let n = await sents(); assert.equal(n.length, 1); assert(n[0].why && n[0].src === "The Case for Forgetting"); assert.match(await p.innerText(".bubble [data-keep]"), /★/);
  await p.click(".bubble [data-keep]"); assert.equal((await sents()).length, 0); await p.click(".bubble [data-keep]");
  await p.click(".r-meta"); await p.click("#tKo"); assert.equal(await p.locator(".line-tools .keep.on").count(), 1); await p.locator(".line-tools .keep").nth(3).click(); assert.equal((await sents()).length, 2); await fits("reader");
  // 인터넷이 없으면 앱 단어장에서 뜻을 찾고, 없어도 문장은 저장돼요. 비슷하게 생긴 다른 단어를 잘못 보여 주지 않아요
  await p.evaluate(() => (window.__off = 1)); await p.locator(".line-en .w", { hasText: /^allowed$/ }).first().click(); await p.waitForSelector(".bubble .bb-actions");
  assert.equal(await p.locator(".bubble [data-keep]").count(), 1); await p.evaluate(() => (window.__off = 0));
  // 레슨: 문장·예문·글
  await go("#/lesson"); await p.selectOption("#lsCat", "art") /* 위에서 저장한 글과 겹치지 않게 */; await p.click("#lsGo"); await p.waitForSelector(".tf-types"); const D = Object.keys((await S()).lessons)[0], L = (await S()).lessons[D];
  await go(`#/lesson/${D}/words`); await p.waitForSelector(".wr"); await p.locator(".wr .keep").first().click(); await p.locator(".wr .star").first().click(); await shot("words"); await fits("words");
  s = await S(); assert(s.saved[L.words[0].word.toLowerCase()]); assert(s.notes.some((x) => x.phrase === L.words[0].example));
  await go(`#/lesson/${D}/sentences`); await p.waitForSelector(".ls-sent"); await p.locator(".ls-sent .keep").first().click(); await p.locator(".ls-sent .w").nth(2).click(); await p.waitForSelector("#bbSave"); assert.equal(await p.locator("#bbAnal").count(), 0); await shot("sentences"); await fits("sentences");
  await p.click("#lsHide"); await p.locator(".ls-en").first().click(); assert.equal(await p.locator(".ls-en.peek").count(), 1); assert.equal(await p.locator(".bubble").count(), 0);
  await go(`#/lesson/${D}/expressions`); await p.waitForSelector(".up-item"); await p.locator(".up-item .keep").first().click(); await fits("expressions");
  await go(`#/lesson/${D}/passage`); await p.waitForSelector(".ls-line"); const ln = p.locator(".ls-line").first(); await ln.locator(".w").first().click(); assert.equal(await p.locator(".bubble").count(), 0); assert.match(await ln.getAttribute("class"), /open/);
  await ln.locator(".keep").click(); assert.match(await ln.getAttribute("class"), /open/); await ln.locator(".w").first().click(); await p.waitForSelector("#bbSave"); await shot("passage"); await fits("passage");
  n = await sents(); assert.equal(n.length, 6); assert.equal(n[0].phrase, L.passage[0].en);
  await go(`#/lesson/${D}/compose`); await p.waitForSelector("#cp textarea"); await p.fill("#cp textarea", "This is my own sentence."); await p.click("#cp .send-btn"); await p.waitForSelector("#cp .review .keep"); assert.equal(await p.locator("#cp .review .keep").count(), 2); await p.locator("#cp .review .keep").last().click();
  // 모아 보기: 가리기, 삭제, 영작 연습, 새로고침 뒤에도
  await go("#/"); await p.click('.stat[href="#/write/sentences"]'); await p.waitForSelector("#nts"); assert.equal(await p.locator(".note").count(), 7); await shot("list"); await fits("list");
  await p.click("#ntHide"); await p.locator("#nts .ls-en").first().click(); assert.equal(await p.locator(".ls-en.peek").count(), 1);
  const gone = await p.locator("#nts .ls-en").first().innerText(); await p.locator("[data-del]").first().click(); assert.equal(await p.locator(".note").count(), 6); assert((await S()).tomb["note:" + gone]);
  await p.goto(B + "?2#/write/sentences"); await p.waitForSelector("#nts"); assert.equal(await p.locator(".note").count(), 6);
  const withKo = (await sents()).filter((x) => x.why).length; await p.click("#ntDrill"); await p.waitForSelector("#cp .cp-ko"); assert.match(await p.innerText("#cp"), new RegExp(`^1 / ${withKo} `));
  await go("#/write/notes"); await p.waitForSelector(".seg"); assert.equal(await p.locator(".note").count(), 0); await go("#/vocab/saved"); await p.waitForSelector(".wr"); await shot("saved"); await fits("saved"); await go("#/write/phrases"); await p.waitForSelector(".phrase-group"); assert(await p.locator(".ph .keep").count() > 10);
  await go("#/chat"); await p.waitForTimeout(300);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
