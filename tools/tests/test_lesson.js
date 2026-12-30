// 오늘의 레슨: node tools/tests/test_lesson.js out/ [ai|bank|cats]  (needs the local server on 8765 and Playwright for Node)
const { chromium } = require("playwright");
const assert = require("assert");
const OUT = process.argv[2], PART = process.argv[3], // PART: ai | bank | cats (없으면 전부)
   BASE = "http://localhost:8765/";
const W = [["vernacular", "The vernacular style survived."], ["provenance", "Its provenance is unclear."], ["tactile", "It has a tactile quality."], ["commodify", "Brands commodified the craft."], ["patina", "The patina deepened."], ["tacit knowledge", "Tacit knowledge is hard to teach."]];
W.push(...["ornament", "austerity", "lineage", "obsolete", "resonance", "bespoke"].map((w, i) => [w, `Scholars often discuss ${w} in chapter number ${i + 1} of the book.`]));
const LESSON = {
  title: "Why imperfection sells", title_ko: "불완전함이 팔리는 이유",
  words: W.map(([word, example], i) => ({ word, pos: "n.", ko: `뜻${i}번`, nuance: "주로 격식 있는 글에 써요.", example, example_ko: "예문 해석" })),
  sentences: ["Not only does the craft survive, but it also thrives in cities today.", "What buyers want is not perfection but a trace of the hand.", "Had machines replaced makers, the market might have vanished."].map((en, i) => ({ en, ko: "문장 해석" + i, pattern: "Not only A but also B", explain: "도치 구문" })),
  expressions: ["That said, …", "a case in point", "by the same token", "It is worth noting that…"].map((phrase, i) => ({ phrase, ko: "표현" + i, example: phrase + " example.", example_ko: "표현 해석" + i })),
  upgrades: ["get", "show", "big", "use"].map((plain, i) => ({ plain, ups: [["obtain", "demonstrate", "substantial", "employ"][i]], ko: "뉘앙스", example: "x", example_ko: "y" })),
  passage: W.map(([, en]) => ({ en, ko: "해석" })), model: "A model answer.", compose: [...Array(8).keys()].map((i) => ({ ko: "한국어 문장 " + i, en: "Model answer " + i + ".", hint: "not only · but also" })), prompt: "Is imperfection a luxury?", prompt_ko: "불완전함은 사치일까?",
};
(async () => {
  const b = await chromium.launch(), errs = [];
  const newPage = async (vp, ai) => {
    const pg = await (await b.newContext({ viewport: vp })).newPage();
    pg.on("pageerror", (e) => errs.push(e.message));
    await pg.goto(BASE); await pg.waitForTimeout(500);
    await pg.evaluate(([L, ai]) => {
      window.AI.warm = () => {};
      window.AI.generateLesson = () => new Promise((r, j) => setTimeout(() => (ai ? r(L) : j(new Error("offline"))), 600));
      window.AI.composeItems = () => (ai ? Promise.resolve(L.compose) : Promise.reject(new Error("offline")));
      window.AI.reviewCompose = (o) => (ai ? Promise.resolve({ score: 8, overall: "뜻이 잘 전달돼요.", corrections: [{ wrong: "a", right: "the", type: "문법", reason: "이유" }], upgraded: "Upgraded.", upgrade_notes: [{ phrase: "hinge on", why: "~에 달려 있다" }], model: o.model }) : Promise.reject(new Error("offline")));
      window.AI.reviewWriting = (o) => { window.__rv = o; return Promise.resolve({ band: "4", scores: { content: 7, organisation: 7, vocabulary: 7, grammar: 7 }, overall: "좋아요", corrections: [], upgraded: "Better.", upgrade_notes: [], model: "Model." }); };
    }, [LESSON, ai]);
    return pg;
  };
  const S = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem("depth-english-v1")));
  // 문제 풀기: 첫 문제만 일부러 틀리고 나머지는 맞혀요 → 틀린 문제가 두 번 더 나와야 해요
  const drill = async (pg, L, n, shot, order) => { // order: 순서 맞추기로 시작하는 묶음 (첫 문제를 맞혀요)
    let seen = 0, retries = 0;
    for (; seen < 200; seen++) {
      await pg.waitForSelector(".quiz-card, .score-big");
      if (await pg.locator(".score-big").count()) break;
      const wrongOne = seen === 0;
      if (/다시 ·/.test(await pg.innerText(".q-label"))) retries++;
      if (await pg.locator("#lsCh").count()) {
        await pg.evaluate((ens) => {
          const ps = [...document.querySelectorAll("#lsCh button")].map((b) => [b.dataset.k, b.textContent]);
          const solve = (rest, left) => (!left.length ? (rest ? null : []) : left.reduce((f, p) => { if (f || !rest.startsWith(p[1])) return f; const t = solve(rest.slice(p[1].length).trim(), left.filter((x) => x !== p)); return t && [p[0], ...t]; }, null));
          const order = ens.map((e) => solve(e, ps)).find(Boolean);
          order.forEach((k) => document.querySelector(`#lsCh button[data-k="${k}"]`).click());
        }, L.sentences.map((x) => x.en.trim().replace(/\s+/g, " ")));
        assert(await pg.locator("#lsBuilt.right").count(), "order answer"); if (shot) { await shot("order"); shot = null; }
      } else if (await pg.locator("#sp").count()) {
        await pg.evaluate(([L, bad]) => {
          const lines = document.querySelector(".quiz-card").innerText.split("\n").map((x) => x.trim()), sq = (x) => x.trim().replace(/\s+/g, " "), hint = document.querySelector(".q-hint").textContent.replace(/ /g, "");
          const pr = window.PAIRS.find((x) => lines.includes(x.ko) && x.gap.replace(/[A-Za-z]/g, (c, k) => (k ? "_" : c)) === hint);
          const w = pr ? { word: pr.gap } : L.words.concat(L.review || []).find((x) => lines.includes(x.ko.trim().replace(/\s+/g, " ")) && x.word.replace(/[A-Za-z]/g, (c, k) => (k ? "_" : c)).replace(/ /g, "") === hint);
          const fr = !pr && !w && L.sentences.find((x) => lines.includes(sq(x.ko))), fw = fr && (fr.en.match(/[A-Za-z][a-z'’]+/g) || []).find((y) => y.replace(/./g, (c, k) => (k ? "_" : c)) === hint && lines.includes(sq(fr.en.replace(new RegExp("\\b" + y + "\\b"), "_____"))));
          if (!bad && fw) { document.querySelector("#sp").value = fw; return document.querySelector("#spGo").click(); }
          if (bad || !w) return document.querySelector("#giveup").click();
          document.querySelector("#sp").value = w.word; document.querySelector("#spGo").click();
        }, [L, wrongOne]);
      } else {
        assert.equal(await pg.locator(".choices button").count(), 4);
        const pick = await pg.evaluate(([L, wrongOne]) => {
          const card = document.querySelector(".quiz-card").innerText, bs = [...document.querySelectorAll(".choices button")];
          const W = L.words.concat(L.review || []), sq = (x) => x.trim().replace(/\s+/g, " "), lines = card.split("\n").map(sq);
          const good = (o) => W.some((w) => (w.word === o && (lines.includes(sq(w.ko)) || w.example.split(new RegExp(w.word.slice(0, -1) + "\\w*", "i")).some((f) => f.trim().length > 8 && card.includes(f.trim())))) || (w.ko === o && lines.includes(sq(w.word))))
            || L.expressions.some((x) => x.phrase === o && (lines.includes(sq(x.ko)) || (card.includes("어울리는 표현") && lines.includes(sq(x.example_ko || "-"))))) || L.upgrades.some((x) => x.ups[0] === o && (lines.includes(x.plain) || card.includes(`'${x.plain}'`)));
          const pq = window.PAIRS.find((x) => card.includes("짝꿍") && card.split("\n").some((l) => l.trim() === x.ko)), gq = window.GRAMMAR.find((x) => card.includes("🔀") && card.includes(x.q.replace("___", "_____"))), fixed = pq ? pq.gap : gq && gq.right;
          if (fixed) { const k = bs.findIndex((b) => b.dataset.w === fixed); if (k < 0) throw new Error("no answer: " + card); return wrongOne ? (k + 1) % 4 : k; }
          const k = bs.findIndex((b) => good(b.dataset.w)); return wrongOne ? (k + 1) % 4 : Math.max(k, 0);
        }, [L, wrongOne]);
        await pg.evaluate((k) => document.querySelectorAll(".choices button")[k].click(), pick);
      }
      if (seen === 1) await pg.click("#nx"); else await pg.evaluate(() => document.querySelector("#nx").click()); // 한 번은 진짜 클릭으로
    }
    assert(retries >= (order ? 0 : 2), "wrong answer must come back twice"); assert(seen >= n + (order ? 0 : 2) && seen < 200, `seen ${seen} of ${n}`);
    return seen;
  };
  const run = async (name, vp, ai) => {
    const pg = await newPage(vp, ai), shot = (n) => OUT && pg.screenshot({ path: `${OUT}/ls_${name}_${n}.png`, fullPage: true });
    const noOverflow = async (at) => assert(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + at);
    await shot("home"); await pg.click(".ls-card"); await shot("start");
    if (!ai) await pg.uncheck("#lsOral");
    await pg.click("#lsGo"); await pg.waitForSelector("#lsBank"); await pg.waitForSelector(".tf-types"); await shot("overview");
    assert.equal(await pg.locator('.tf-type[href$="/speak"]').count(), ai ? 1 : 0);
    const L = Object.values((await S(pg)).lessons)[0];
    assert.equal(L.src, ai ? "ai" : "bank"); assert.equal(L.words.length, 50); assert.equal(new Set(L.words.map((w) => w.word)).size, 50); if (!ai) assert.deepEqual([L.sentences.length, L.expressions.length, L.upgrades.length, L.compose.length], [6, 8, 8, 10]); assert(L.model);
    await pg.click(".dock > a.btn");
    for (const st of ["words", "passage", "listen", "sentences", "expressions"]) {
      if (st === "listen" && !ai) continue;
      await pg.waitForFunction((s) => location.hash.endsWith(s), st); await pg.waitForTimeout(100);
      if (st === "passage") { assert(await pg.locator(".ls-line mark").count() >= (ai ? 12 : 0)); await pg.locator(".ls-line").first().click(); }
      if (st === "listen") { if (ai) { await pg.waitForSelector("#lnMode"); await pg.click("#lsPass"); } continue; }
      await noOverflow(st); await shot(st);
      if (st === "passage") { await pg.click("#lsNext"); continue; }
      if (st !== "words") { // 문장·표현: 첫 묶음은 풀고 나머지는 넘어가요
        const each = st === "sentences" ? 3 : 4, tot = st === "sentences" ? L.sentences.length : Math.max(L.expressions.length, L.upgrades.length);
        await pg.click("#lsNext"); await drill(pg, L, st === "sentences" ? (Math.min(3, L.sentences.length) * 2) : Math.min(4, L.expressions.length) + Math.min(4, L.upgrades.length), null, st === "sentences"); await shot(st + "_done"); await pg.click("#lsNext"); await pg.waitForTimeout(60);
        for (let k = 1; k < Math.ceil(tot / each); k++) { assert.match(await pg.innerText("h1"), new RegExp(`${k + 1}/`)); await pg.click("#lsSkip"); await pg.waitForTimeout(60); }
        continue;
      }
      for (let k = 0; k < 5; k++) {
        assert.equal(await pg.locator(".wr").count(), 10); assert.match(await pg.innerText("h1"), new RegExp(`${k + 1}/5`));
        if (k > 1) { await pg.click("#lsSkip"); await pg.waitForTimeout(60); continue; }
        await pg.click("#lsNext"); await drill(pg, L, 10); await noOverflow("drill"); if (!k) await shot("drill"); await pg.click("#lsNext"); await pg.waitForTimeout(60);
      }
    }
    const QN = 8 + 5 + 2 + 2 + 1; assert(L.compose.filter((x) => /오늘 배운/.test(x.from)).length >= 7);
    await pg.waitForSelector(".quiz-card"); await shot("quiz"); await noOverflow("quiz"); await drill(pg, L, QN, shot);
    await pg.waitForSelector(".score-big"); await pg.click("#lsNext");
    const compose = async (n, tag) => { for (let i = 0; i < n; i++) {
      await pg.waitForFunction((t) => document.querySelector("#cp")?.innerText.startsWith(t), `${i + 1} / ${n}`);
      if (i === n - 1) { await pg.click("#cpShow"); } else { await pg.fill("#cp textarea", "This is my own English sentence."); await pg.click("#cp .send-btn"); }
      await pg.waitForSelector("#cp .model"); assert.equal(await pg.locator("#cpShow").count(), 0); assert.equal(await pg.locator("#cp .review").count(), i < n - 1 ? 1 : 0); assert.equal(await pg.locator("#cp .band").count(), ai && i < n - 1 ? 1 : 0);
      if (!i) await shot(tag); await noOverflow(tag); await pg.click("#cpNext"); }
      await pg.waitForFunction(() => /한 번 더/.test(document.querySelector("#cp")?.innerText)); await pg.click("#cpShow"); await pg.click("#cpNext"); }; // 답만 본 문장은 한 번만 더
    await pg.click("#cpMore"); await pg.click("#cpMore"); await pg.click("#cpMore"); assert.equal(await pg.locator(".cp-h").count() >= 4, true); await pg.locator(".cp-keys button").first().click(); assert((await pg.inputValue("#cp textarea")).length > 1); await shot("hints");
    await compose(L.compose.length, "compose");
    if (ai) { await pg.waitForSelector("#spGo2"); await pg.click("#lsPass"); }
    await pg.waitForSelector("#lsBox textarea");
    await pg.fill("#lsBox textarea", `I think ${L.words[0].word} matters a great deal because people want something real today.`);
    assert(await pg.locator("#lsT span.on").count() >= 1); await pg.click("#lsBox .send-btn"); await pg.waitForSelector(".review");
    assert.equal(await pg.evaluate(() => window.__rv.kind), "lesson"); assert.equal(await pg.locator(".band").count(), 0);
    await noOverflow("write"); await shot("write");
    await pg.click("#lsNext"); await pg.waitForTimeout(200); await shot("done");
    const s = await S(pg), D = Object.values(s.lessons)[0];
    assert(D.done && D.score[1] === QN); const miss = Object.keys(D.miss); assert(miss.length >= 2 && miss.every((k) => s.saved[k] && s.saved[k].due <= new Date().setHours(24, 0, 0, 0))); assert.equal(s.streak.count, 1); assert.equal(s.writings.at(-1).kind, "lesson"); assert.equal(s.writings.length, L.compose.length);
    await pg.goto(BASE + "#/"); await pg.waitForTimeout(200); assert.match(await pg.innerText(".ls-card"), /완료/);
    await pg.goto(BASE + "#/write/compose"); await pg.click("#cpGo"); await compose(ai ? 8 : 15, "wcompose"); await pg.waitForSelector("#cpGo");
    if (ai) { await pg.goto(BASE + "#/write/history/0"); await pg.waitForSelector(".review .band"); }
    // 새로고침·지난 레슨·동기화 합치기
    const m = await pg.evaluate(() => Sync.merge({ lessons: { "2026-01-01": { step: 1 } } }, { lessons: { "2026-01-01": { step: 3 }, "2026-01-02": { step: 0 } } }).lessons);
    assert.deepEqual(m, { "2026-01-01": { step: 3 }, "2026-01-02": { step: 0 } });
    // 다음 날 레슨은 틀린 단어 복습부터, 한 번 맞혀도 내일 또 나와요
    await pg.evaluate(() => { const s = JSON.parse(localStorage["depth-english-v1"]); s.lessons = {}; Object.values(s.saved).forEach((w) => (w.due -= 864e5)); localStorage["depth-english-v1"] = JSON.stringify(s); window.onbeforeunload = null; });
    await pg.goto(BASE + "?2#/lesson"); await pg.click("#lsGo"); await pg.click("#lsBank", { timeout: 1500 }).catch(() => {}); await pg.waitForSelector(".tf-types");
    const L2 = Object.values((await S(pg)).lessons)[0]; assert.deepEqual(L2.review.slice(0, miss.length).map((w) => w.word.toLowerCase()).sort(), miss.sort()); assert(L2.review.length >= 30); // 모자라면 곧 나올 단어를 당겨 와요
    await pg.click(".dock > a.btn"); await drill(pg, L2, L2.review.length); await shot("review");
    const sv = (await S(pg)).saved; assert(miss.every((k) => sv[k].due < Date.now() + 864e5));
    console.log(name, "OK");
  };
  if (!PART || PART === "ai") await run("ai", { width: 390, height: 844 }, true);
  if (!PART || PART === "bank") await run("bank", { width: 1180, height: 820 }, false);
  if (!PART || PART === "cats") {
  // 모든 분야의 기본 레슨 + '기다리지 않고 시작' + 새로 만들기
  const pg = await newPage({ width: 390, height: 844 }, true);
  pg.on("dialog", (d) => d.accept());
  await pg.goto(BASE + "#/lesson"); 
  await pg.click("#lsGo"); await pg.click("#lsBank"); await pg.waitForSelector(".tf-types"); await pg.waitForTimeout(900);
  assert.equal(Object.values((await S(pg)).lessons)[0].src, "bank", "late AI result must not overwrite");
  for (const id of await pg.evaluate(() => CATEGORIES.map((c) => c.id))) {
    await pg.click(".hint-box summary"); await pg.selectOption("#lsCat", id); await pg.click("#lsNew"); await pg.click("#lsBank");
    await pg.waitForSelector(".tf-types"); const L = Object.values((await S(pg)).lessons)[0];
    assert(L.cat === id && L.words.length === 50 && L.words.every((w) => w.word && w.ko && w.example) && L.compose.length === 10 && L.expressions.every((x) => x.phrase) && L.upgrades.every((x) => x.ups[0]), id);
  }
  // 인터넷 없이: 기본 영작 → 모범 답안 + 첨삭 대기 → 연결되면 자동 첨삭
  await pg.goto(BASE + "#/write/compose");
  await pg.evaluate(() => { window.__ask = AI.ask; const off = () => Promise.reject(new Error("offline")); window.__rc = AI.reviewCompose; AI.composeItems = AI.reviewCompose = off; });
  await pg.context().setOffline(true);
  assert.equal(await pg.evaluate(() => AI.ask({ prompt: "x" }).catch((e) => e.code)), "NETWORK");
  await pg.click("#cpGo"); await pg.fill("#cp textarea", "It is the policy that people want."); await pg.click("#cp .send-btn"); await pg.waitForSelector("#cp .model");
  if (OUT) await pg.screenshot({ path: OUT + "/ls_offline.png", fullPage: true });
  assert.equal((await S(pg)).writings.at(-1).result.pending, true);
  await pg.evaluate(() => (location.hash = "#/write/history/0")); await pg.waitForSelector("#now"); await pg.click("#now"); await pg.waitForTimeout(200); assert(await pg.locator("#now").isEnabled());
  await pg.evaluate(() => { AI.reviewCompose = window.__rc; }); await pg.context().setOffline(false);
  await pg.waitForSelector(".review .band", { timeout: 8000 });
  assert(!(await S(pg)).writings.at(-1).result.pending);
  // 토플 쓰기도 저장되고 답안 틀이 보여요
  await pg.goto(BASE + "#/write/toefl/independent/0"); await pg.evaluate(() => { AI.reviewWriting = () => Promise.reject(new Error("offline")); });
  await pg.fill("textarea", "word ".repeat(40)); await pg.click("#check"); await pg.waitForSelector("#result .model"); assert.equal((await S(pg)).writings.length, 2);
  // 요약 쓰기
  await pg.goto(BASE + "#/read/seed-crafts-1/summary"); await pg.fill("textarea", "word ".repeat(40)); await pg.click("#check"); await pg.waitForSelector("#check:enabled"); assert.equal((await S(pg)).writings.at(-1).articleId, "seed-crafts-1");
  // 일반 단어 퀴즈도 그대로 (recordWord 분리 확인)
  await pg.goto(BASE + "#/vocab/quiz/art"); await pg.waitForTimeout(500);
  console.log("cats OK");
  }
  console.log("errors:", errs); assert.equal(errs.length, 0);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
