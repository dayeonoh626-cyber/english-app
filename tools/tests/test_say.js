// 답을 고르면 읽어 주기, 보기 뜻, 이어 듣기: node tools/tests/test_say.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }), errs = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x")); window.__say = []; window.__stop = 0; Speech.speak = (t, o) => { __say.push([[].concat(t).join(". "), !!(o && o.auto)]); window.__end = o && o.onend; }; const st = Speech.stop; Speech.stop = () => { __stop++; st(); }; }));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), said = () => p.evaluate(() => __say), go = async (h) => { await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(150); }, shot = async (n) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + n); if (OUT) await p.screenshot({ path: `${OUT}/say_${n}.png`, fullPage: true }); };
  // Vocab 문제: 답마다 읽고, 모든 보기에 뜻
  await p.goto(B + "#/vocab/quiz/art"); await p.locator("button.btn", { hasText: /시작/ }).first().click();
  for (let k = 0, choices = 0; choices < 4; k++) {
    await p.waitForSelector(".quiz-card"); const n = (await said()).length;
    if (await p.locator("#sp").count()) await p.click("#giveup");
    else { await p.locator(".choices button").nth(k % 4).click(); assert.equal(await p.locator(".choices .opt-ko").count(), 4); if (!choices++) await shot("vocab"); }
    const s = await said(), w = await p.innerText(".q-ans"); assert.equal(s.length, n + 1); assert(s[n][0].startsWith(w + ". ") && s[n][1], s[n][0]); await p.click("#nx");
  }
  // 틀리면 정답을 한 번 써야 넘어가요 (안 쓰고 넘어가기도 있어요)
  await go("#/lesson"); await go("#/vocab/quiz/health"); await p.locator("button.btn", { hasText: /시작/ }).first().click();
  for (let k = 0, done = 0; done < 3 && k < 40; k++) {
    await p.waitForSelector(".quiz-card, .score-big"); if (await p.locator(".score-big").count()) break;
    const typing = await p.locator("#sp").count(); if (typing) await p.click("#giveup"); else await p.locator(".choices button").nth(k % 4).click();
    if (!(await p.locator("#cpIn").count())) { await p.click("#nx"); continue; }
    if (!done) await shot("copy"); assert.match(await p.innerText("#nx"), /안 쓰고/); if (typing) assert(await p.evaluate(() => document.activeElement.id === "cpIn"));
    const w = await p.innerText(".q-ans"), card = await p.innerText(".quiz-card"); await p.fill("#cpIn", "zzz"); await p.press("#cpIn", "Enter"); await p.waitForTimeout(600); assert.equal(await p.locator("#cpIn.bad").count(), 1); assert.equal(await p.innerText(".quiz-card"), card);
    await p.fill("#cpIn", w.toUpperCase()); if (done) await p.click("#cpGo"); else await p.press("#cpIn", "Enter"); await p.waitForFunction(() => !document.querySelector("#cpIn")); done++;
  }
  // 단어만 / 끄기
  await go("#/settings"); await p.click('#qSay [data-q="word"]'); await shot("settings"); assert.equal((await S()).settings.quizSay, "word");
  await go("#/vocab/quiz/art"); await p.locator("button.btn", { hasText: /시작/ }).first().click(); const one = async () => { await p.waitForSelector(".quiz-card"); if (await p.locator("#sp").count()) await p.click("#giveup"); else await p.locator(".choices button").first().click(); };
  await one(); assert.equal((await said()).at(-1)[0], await p.innerText(".q-ans"));
  await go("#/settings"); await p.click('#qSay [data-q="off"]'); let n = (await said()).length; await go("#/vocab/quiz/law"); await p.locator("button.btn", { hasText: /시작/ }).first().click(); await one(); assert.equal((await said()).length, n);
  await go("#/settings"); await p.click('#qSay [data-q="all"]');
  // 레슨: 이어 듣기
  await go("#/lesson"); await p.click("#lsGo"); await p.waitForSelector(".tf-types"); const D = Object.keys((await S()).lessons)[0], L = (await S()).lessons[D];
  await go(`#/lesson/${D}/words`); await p.click("#lsPlay"); assert((await said()).at(-1)[0].startsWith(L.words[0].word)); assert.match(await p.innerText("#lsPlay"), /1\/10/);
  await p.evaluate(() => __end()); await p.waitForFunction(() => /2\/10/.test(document.querySelector("#lsPlay").textContent)); assert.equal(await p.locator(".wr.now").count(), 1); await shot("play");
  const old = await p.evaluateHandle(() => __end); await p.locator(".wr [data-say]").first().click(); assert.match(await p.innerText("#lsPlay"), /이어 듣기/); n = (await said()).length; await old.evaluate((f) => f()); await p.waitForTimeout(800); assert.equal((await said()).length, n, "stopped"); assert.equal(await p.locator(".wr.now").count(), 0);
  // 끝까지 들으면 저절로 멈춰요
  await p.click("#lsPlay"); for (let i = 1; i <= 10; i++) { await p.waitForFunction((x) => document.querySelector("#lsPlay").textContent.includes(` ${x}/10`), i); await p.evaluate(() => { const st = window.setTimeout; window.setTimeout = (f) => st(f, 0); __end(); window.setTimeout = st; }); } await p.waitForFunction(() => /이어 듣기/.test(document.querySelector("#lsPlay").textContent));
  // 레슨 문제: 단어는 단어+예문, 짝꿍·표현 보기에도 뜻, 문법은 문장
  const seen = {};
  const play = async (kinds) => {
    for (let k = 0; k < 90 && !kinds.every((x) => seen[x]); k++) {
      await p.waitForSelector(".quiz-card, .score-big"); if (await p.locator(".score-big").count()) break;
      const label = await p.innerText(".q-label"), n = (await said()).length, kind = /짝꿍/.test(label) ? "pair" : /🔀/.test(label) ? "gram" : /이 뜻의 표현/.test(label) ? "expr" : /고급스럽게/.test(label) ? "up" : /순서/.test(label) ? "order" : "word";
      const t = await p.evaluate(([W, X, U]) => {
        const c = document.querySelector(".quiz-card").innerText, bs = [...document.querySelectorAll(".choices button")], has = (x) => c.split("\n").some((l) => l.trim() === x);
        if (document.querySelector("#sp")) { const pr = c.includes("짝꿍") && PAIRS.find((x) => has(x.ko)), w = W.find((x) => has(x.ko) || (x.example_ko && has(x.example_ko))), v = pr ? pr.gap : w && w.word; if (!v) document.querySelector("#giveup").click(); else { document.querySelector("#sp").value = v; document.querySelector("#spGo").click(); if (!document.querySelector("#nx")) document.querySelector("#spGo").click(); } return "typed"; }
        if (document.querySelector("#lsCh")) { while (document.querySelector("#lsCh button") && !document.querySelector("#nx")) document.querySelector("#lsCh button").click(); return "order"; }
        const g = GRAMMAR.find((x) => c.includes(x.q.replace("___", "_____"))), pr = PAIRS.find((x) => has(x.ko)), ok = (o) => (g ? o === g.right : pr && c.includes("짝꿍") ? o === pr.gap : W.some((w) => (w.word === o && (has(w.ko) || (w.example_ko && has(w.example_ko)))) || (w.ko === o && c.includes(w.word))) || X.some((x) => x.phrase === o && has(x.ko)) || U.some((x) => x.ups[0] === o && has(x.plain)));
        (bs.find((x) => ok(x.dataset.w)) || bs[0]).click(); return bs.length;
      }, [L.words, L.expressions, L.upgrades]);
      const s = await said(); assert.equal(s.length, n + 1, kind + " reads once"); assert(s[n][0] && s[n][1]);
      if (typeof t === "number") { const g = await p.locator(".choices .opt-ko").count(); if (kind === "gram") assert.equal(g, 0); else assert.equal(g, 4, kind + " " + (await p.innerText(".choices"))); if (!seen[kind]) await shot("ls_" + kind); }
      seen[kind] = 1; await p.evaluate(() => document.querySelector("#nx").click());
    }
  };
  await p.click("#lsNext"); await play(["pair", "word"]); await go(`#/lesson/${D}/quiz`); delete seen.word; await play(["expr", "up", "gram", "order"]); assert.deepEqual(Object.keys(seen).filter((x) => x !== "word").sort(), ["expr", "gram", "order", "pair", "up"]);
  // 카드: 뒤집으면 읽어요
  await go("#/vocab/review"); await p.waitForSelector("#flip"); n = (await said()).length; await p.click("#flip"); assert.equal((await said()).length, n + 1);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
