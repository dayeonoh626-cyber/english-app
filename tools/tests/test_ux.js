// 이어 풀기·보던 자리로 돌아가기·집중 화면·키보드: node tools/tests/test_ux.js (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/";
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 760 } })).newPage(), errs = [];
  p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), go = (h) => p.evaluate((x) => (location.hash = x), h);
  const tabs = () => p.locator(".tabbar").isVisible();
  await p.goto(B); await p.waitForSelector(".cat-card");
  // 보던 자리로 돌아가기: 앱 안의 뒤로 링크와 브라우저 뒤로 둘 다, 새로 여는 화면은 맨 위
  for (const how of ["link", "browser"]) {
    await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(80);
    await p.evaluate(() => document.querySelectorAll(".cat-card")[12].click()); await p.waitForSelector(".back");
    assert.equal(await p.evaluate(() => scrollY), 0);
    if (how === "link") await p.click(".back"); else await p.goBack();
    await p.waitForSelector(".cat-grid"); await p.waitForTimeout(500);
    assert(Math.abs(await p.evaluate(() => scrollY) - 900) < 5, how);
  }
  // 레슨: 집중 화면에서는 탭이 숨고, 나가면 돌아와요
  await p.evaluate(() => { AI.generateLesson = () => Promise.reject(new Error("x")); });
  await go("#/lesson"); await p.click("#lsGo"); await p.waitForSelector(".dock > a.btn"); assert(await tabs());
  await p.click(".dock > a.btn"); await p.waitForSelector("#lsW"); assert(!(await tabs()));
  await p.click("#lsNext"); await p.waitForSelector(".choices button");
  // 답한 뒤 다음 버튼이 화면 안에 보여요 · 숫자 키로 고르기
  for (let i = 0; i < 4; i++) {
    await p.keyboard.press("2"); await p.waitForSelector("#nx");
    const y = await p.evaluate(() => document.querySelector("#nx").getBoundingClientRect().bottom); assert(y <= 760, "next button visible " + y);
    if (i < 3) { if (await p.locator("#cpIn").count()) await p.click("#nx"); else await p.keyboard.press("Enter"); } await p.waitForTimeout(60);
  }
  const before = await p.evaluate(() => JSON.parse(localStorage["mongle-drill"]));
  // 풀다 나갔다가(새로고침까지) 이어서 풀기: 남은 문제·점수가 그대로
  await p.click(".fb-x"); await p.waitForSelector(".ls-step.now"); assert(await tabs());
  await p.reload(); await p.waitForSelector(".dock > a.btn"); await p.click(".dock > a.btn");
  assert.match(await p.innerText("#lsNext"), new RegExp("이어서.*" + before.queue.length)); await p.click("#lsNext"); await p.waitForSelector(".quiz-card");
  assert.match(await p.innerText(".page-head p"), new RegExp(`맞힘 ${before.score}`));
  const n0 = Object.values((await S()).vstats).reduce((a, x) => a + x[0] + x[1], 0); assert.equal(n0, before.done);
  // 영작: 3번째에서 나갔다 와도 3번째
  const D = Object.keys((await S()).lessons)[0];
  await go(`#/lesson/${D}/compose`); for (let i = 0; i < 2; i++) await p.click("#cpNext");
  await p.click(".fb-x"); await p.waitForSelector(".ls-step"); await go(`#/lesson/${D}/compose`); await p.waitForSelector("#cpNext");
  assert.match(await p.innerText("#cp"), /^3 \/ 10/);
  // 단어장 문제: 나가기가 문제 고르기로 돌아가요
  await go("#/vocab/quiz/art"); await p.getByRole("button", { name: "시작하기" }).click(); await p.waitForSelector(".quiz-card"); assert(!(await tabs()));
  await p.click(".fb-x"); await p.getByRole("button", { name: "시작하기" }).waitFor(); assert(await tabs());
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
