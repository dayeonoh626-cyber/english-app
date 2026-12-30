// 짝꿍 표현과 문법 섞어 풀기: node tools/tests/test_mix.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }), errs = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message)); await p.addInitScript(() => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x")); }));
  const S = () => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), go = async (h) => { await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(150); }, shot = (n) => OUT && p.screenshot({ path: `${OUT}/mx_${n}.png` });
  await p.goto(B + "#/lesson"); await p.click("#lsGo"); await p.waitForSelector(".tf-types");
  const D = Object.keys((await S()).lessons)[0];
  // 레슨: 단어 50개 가운데 짝꿍 10개, 10개 묶음마다 2개
  const pairs = await p.evaluate(() => PAIRS.map((x) => x.word)), L = (await S()).lessons[D], at = L.words.map((w, i) => (pairs.includes(w.word) ? i : -1)).filter((i) => i >= 0);
  assert.equal(L.words.length, 50); assert.deepEqual(at, [8, 9, 18, 19, 28, 29, 38, 39, 48, 49]);
  // 예전 첨삭(유형 '문법')에 관사 실수가 많으면 관사 문제가 더 많이
  await go("#/settings"); await p.evaluate(() => { const s = JSON.parse(localStorage["depth-english-v1"]); s.writings = [{ kind: "compose", text: "I am teacher. It is good idea.", prompt: "x", date: Date.now(), result: { score: 6, corrections: [...Array(12).keys()].map((i) => ({ type: "문법", wrong: "teacher", right: "a teacher" + i, reason: "직업 앞에는 관사가 필요해요" })).concat({ type: "시제", wrong: "am", right: "was", reason: "과거" }) } }]; localStorage["depth-english-v1"] = JSON.stringify(s); window.onbeforeunload = null; });
  await p.goto(B + "?2#/write/mistakes"); await p.waitForSelector(".mk-row"); assert.match(await p.innerText(".mk-row >> nth=0"), /관사[\s\S]*12/); await shot("notes");
  let art = 0, seen = new Set();
  for (let round = 0; round < 4; round++) {
    await p.click('a[href="#/write/mistakes/mix"]'); let last = "", first = [], n = 0, wrong = "";
    for (; n < 40; n++) {
      await p.waitForSelector(".quiz-card, .score-big"); if (await p.locator(".score-big").count()) break;
      const r = await p.evaluate((bad) => { const label = document.querySelector(".q-label").textContent, g = GRAMMAR.find((x) => document.querySelector(".q-sent").textContent === x.q.replace("___", "_____")), bs = [...document.querySelectorAll(".choices button")]; if (bs.length !== 4) throw new Error("options"); bs.find((x) => (x.dataset.w === g.right) !== bad).click(); return { again: label.includes("다시"), type: g.type, id: g.id, show: document.querySelector(".q-ans").textContent }; }, n === 0);
      assert(!/_|∅/.test(r.show), r.show); if (n === 0) { wrong = r.id; if (!round) await shot("gram"); }
      if (!r.again) { assert.notEqual(r.type, last, "same type twice in a row"); last = r.type; first.push(r.id); if (r.type === "관사") art++; }
      await p.click("#nx");
    }
    assert.equal(first.length, 12); assert.equal(n, 14); assert.deepEqual((await S()).vstats[wrong][1] >= 1, true); await p.click("#lsNext"); await p.waitForSelector(".mk-row");
  }
  assert(art >= 10, "weighted " + art);
  // 짝꿍 문제: 보기 문제 → 틀리면 다시, 직접 쓰기
  // 예문마다 뜻: 표현 모음
  await go("#/write/phrases"); assert(await p.evaluate(() => { const x = [...document.querySelectorAll(".ph-ex")]; return x.length > 40 && x.every((e) => /[가-힣]/.test(e.nextElementSibling?.textContent || "")); }), "phrase examples have meanings");
  await go(`#/lesson/${D}/expressions`); assert.equal(await p.locator(".ph-ex + .small").count(), 8);
  await go(`#/lesson/${D}/words`); await p.waitForSelector(".wr"); assert.equal(await p.locator(".wr .bb-pos", { hasText: "짝꿍" }).count(), 2); await p.locator(".wr .bb-pos", { hasText: "짝꿍" }).first().scrollIntoViewIfNeeded(); await shot("words");
  await p.click("#lsNext"); let typed = 0, choice = 0, k = 0;
  for (; k < 80; k++) {
    await p.waitForSelector(".quiz-card, .score-big"); if (await p.locator(".score-big").count()) break;
    const isPair = /짝꿍/.test(await p.innerText(".q-label")), typing = await p.locator("#sp").count();
    if (isPair) { if (typing) { if (!typed++) await shot("type"); } else if (!choice++) await shot("pair"); }
    const ok = await p.evaluate(([isPair, typing, W]) => { const c = document.querySelector(".quiz-card").innerText, x = isPair && PAIRS.find((y) => c.split("\n").some((l) => l.trim() === y.ko)); if (typing) { if (x) { document.querySelector("#sp").value = x.gap; document.querySelector("#spGo").click(); return !!document.querySelector(".q-fb.ok"); } const w = Object.values(JSON.parse(localStorage["depth-english-v1"]).lessons)[0].words.find((y) => c.split("\n").some((l) => l.trim() === y.ko.trim().replace(/\s+/g, " "))); if (w) { document.querySelector("#sp").value = w.word; document.querySelector("#spGo").click(); } else document.querySelector("#giveup").click(); return true; } const bs = [...document.querySelectorAll(".choices button")]; const first = !document.querySelector(".q-label").textContent.includes("다시"); (x ? bs.find((z) => (z.dataset.w === x.gap) === !first) : bs.find((z) => W.some((w) => (w.word === z.dataset.w && (c.includes(w.example_ko || w.ko) || c.includes(w.ko))) || (w.ko === z.dataset.w && c.includes(w.word)))) || bs[0]).click(); if (document.querySelector(".right") === null) throw new Error("no right"); return true; }, [isPair, !!typing, L.words]);
    assert(ok, "typed pair answer"); await p.click("#nx"); if (typed >= 1 && choice >= 2) break;
  }
  assert(typed && choice >= 2, "pair questions " + typed + "/" + choice); assert(Object.keys((await S()).saved).some((w) => pairs.includes(w)), "missed pair saved");
  // 짝꿍도 며칠 뒤 복습에 내용과 함께 나와요 (기록에는 내용을 안 적어요)
  await go("#/settings"); await p.evaluate(() => { const s = JSON.parse(localStorage["depth-english-v1"]); s.lessons = {}; s.saved = {}; s.srs = { "raise concerns": { c: "art", b: 0, d: Math.floor(Date.now() / 864e5) - 1 } }; localStorage["depth-english-v1"] = JSON.stringify(s); window.onbeforeunload = null; });
  await p.goto(B + "?9#/lesson"); await p.click("#lsGo"); await p.waitForSelector(".tf-types"); const R = (await S()).lessons[D].review; assert.deepEqual(R.map((x) => [x.word, x.ko]), [["raise concerns", "우려를 제기하다"]]);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
