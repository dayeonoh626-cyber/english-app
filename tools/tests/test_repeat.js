// Vocab 문제·카드 복습에서 틀린 단어가 다시 나오는지: node tools/tests/test_repeat.js (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/";
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"]));
  await p.goto(B + "#/vocab/quiz/art"); await p.waitForTimeout(500);
  await p.locator("button.btn", { hasText: /시작/ }).first().click();
  let n = 0, retries = 0; const answers = {};
  for (; n < 400 && !(await p.locator(".score-big").count()); n++) {
    const r = await p.evaluate((A) => {
      const label = document.querySelector(".q-label").textContent, key = document.querySelector(".q-word,.q-sent").textContent.trim(), bs = [...document.querySelectorAll(".choices button")];
      if (bs.length) (bs.find((x) => x.dataset.w === A[key]) || bs[0]).click();
      else if (A[key]) { document.querySelector("#sp").value = A[key]; document.querySelector("#spGo").click(); } else document.querySelector("#giveup").click();
      const out = { retry: label.includes("다시"), key, ans: document.querySelector(".q-ans").textContent };
      document.querySelector("#nx").click(); return out;
    }, answers);
    answers[r.key] = r.ans; if (r.retry) retries++;
  }
  const [sc, tot] = (await p.innerText(".score-big")).split("/").map(Number), miss = Object.keys((await S()).saved).length;
  console.log({ n, retries, sc, tot, miss }); assert.equal(retries, tot - sc); assert.equal(n, tot + retries); assert.equal(miss, tot - sc);
  await p.goto(B + "#/vocab/review"); await p.waitForSelector("#fc");
  const first = await p.innerText(".fl-word"), seen = [];
  await p.click("#flip"); await p.click("#no");
  while (await p.locator("#fc").count()) { seen.push(await p.innerText(".fl-word")); await p.click("#flip"); await p.click("#yes"); }
  assert(seen.includes(first), "missed card returns"); assert.match(await p.innerText(".card"), new RegExp(`${miss}개 중 ${miss - 1}개`));
  assert.equal(errs.length, 0); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
