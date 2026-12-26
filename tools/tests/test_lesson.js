// 오늘의 레슨: node tools/tests/test_lesson.js out/ [ai|bank|cats]  (needs the local server on 8765 and Playwright for Node)
const { chromium } = require("playwright");
const assert = require("assert");
const OUT = process.argv[2], PART = process.argv[3], // PART: ai | bank | cats (없으면 전부)
   BASE = "http://localhost:8765/";
const W = [["vernacular", "The vernacular style survived."], ["provenance", "Its provenance is unclear."], ["tactile", "It has a tactile quality."], ["commodify", "Brands commodified the craft."], ["patina", "The patina deepened."], ["tacit knowledge", "Tacit knowledge is hard to teach."]];
const LESSON = {
  title: "Why imperfection sells", title_ko: "불완전함이 팔리는 이유",
  words: W.map(([word, example], i) => ({ word, pos: "n.", ko: "뜻" + i, nuance: "주로 격식 있는 글에 써요.", example, example_ko: "예문 해석" })),
  sentences: ["Not only does the craft survive, but it also thrives in cities today.", "What buyers want is not perfection but a trace of the hand.", "Had machines replaced makers, the market might have vanished."].map((en) => ({ en, ko: "문장 해석", pattern: "Not only A but also B", explain: "도치 구문" })),
  expressions: ["That said, …", "a case in point", "by the same token", "It is worth noting that…"].map((phrase, i) => ({ phrase, ko: "표현" + i, example: phrase + " example.", example_ko: "해석" })),
  upgrades: ["get", "show", "big", "use"].map((plain, i) => ({ plain, ups: [["obtain", "demonstrate", "substantial", "employ"][i]], ko: "뉘앙스", example: "x", example_ko: "y" })),
  passage: W.map(([, en]) => ({ en, ko: "해석" })), compose: [0, 1, 2, 3].map((i) => ({ ko: "한국어 문장 " + i, en: "Model answer " + i + ".", hint: "not only · but also" })), prompt: "Is imperfection a luxury?", prompt_ko: "불완전함은 사치일까?",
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
  const run = async (name, vp, ai) => {
    const pg = await newPage(vp, ai), shot = (n) => OUT && pg.screenshot({ path: `${OUT}/ls_${name}_${n}.png`, fullPage: true });
    const noOverflow = async (at) => assert(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + at);
    await shot("home"); await pg.click(".ls-card"); await shot("start");
    await pg.click("#lsGo"); await pg.waitForSelector("#lsBank"); await pg.waitForSelector(".tf-types"); await shot("overview");
    const L = Object.values((await S(pg)).lessons)[0];
    assert.equal(L.src, ai ? "ai" : "bank"); assert.equal(L.words.length, 6); assert.equal(L.sentences.length, 3); assert.equal(L.expressions.length, 4); assert.equal(L.upgrades.length, 4);
    await pg.click(".view > a.btn");
    for (const st of ["words", "sentences", "expressions", ...(ai ? ["passage"] : [])]) {
      await pg.waitForFunction((s) => location.hash.endsWith(s), st); await pg.waitForTimeout(100);
      if (st === "passage") { assert.equal(await pg.locator(".ls-line mark").count(), 6); await pg.locator(".ls-line").first().click(); }
      await noOverflow(st); await shot(st); await pg.click("#lsNext");
    }
    for (let i = 0; i < 10; i++) {
      await pg.waitForSelector(".quiz-card");
      if (await pg.locator("#lsCh").count()) {
        if (i === 0 || i === 8) await shot("order");
        const en = L.sentences.map((x) => x.en);
        const ps = await pg.locator("#lsCh button").allInnerTexts();
        const right = en.find((e) => ps.every((p) => e.includes(p)));
        for (let rest = right; rest; ) { const p = (await pg.locator("#lsCh button").allInnerTexts()).filter((x) => rest.startsWith(x)).sort((a, c) => c.length - a.length)[0]; await pg.locator("#lsCh button", { hasText: p }).first().click(); rest = rest.slice(p.length).trim(); }
        assert(await pg.locator("#lsBuilt.right").count(), "order answer");
      } else { assert.equal(await pg.locator(".choices button").count(), 4); if (i === 0) await shot("quiz"); await pg.locator(".choices button").first().click(); }
      await noOverflow("quiz"); await pg.click("#nx");
    }
    await pg.waitForSelector(".score-big"); await pg.click("#lsNext");
    const compose = async (n, tag) => { for (let i = 0; i < n; i++) {
      await pg.waitForFunction((t) => document.querySelector("#cp")?.innerText.startsWith(t), `${i + 1} / ${n}`);
      if (i === n - 1) { await pg.click("#cpShow"); } else { await pg.fill("#cp textarea", "This is my own English sentence."); await pg.click("#cp .send-btn"); }
      await pg.waitForSelector("#cp .model"); assert.equal(await pg.locator("#cpShow").count(), 0); assert.equal(await pg.locator("#cp .review").count(), ai && i < n - 1 ? 1 : 0);
      if (!i) await shot(tag); await noOverflow(tag); await pg.click("#cpNext"); } };
    await compose(4, "compose");
    await pg.waitForSelector("#lsBox textarea");
    await pg.fill("#lsBox textarea", `I think ${L.words[0].word} matters a great deal because people want something real today.`);
    assert(await pg.locator("#lsT span.on").count() >= 1); await pg.click("#lsBox .send-btn"); await pg.waitForSelector(".review");
    assert.equal(await pg.evaluate(() => window.__rv.kind), "lesson"); assert.equal(await pg.locator(".band").count(), 0);
    await noOverflow("write"); await shot("write");
    await pg.click("#lsNext"); await pg.waitForTimeout(200); await shot("done");
    const s = await S(pg), D = Object.values(s.lessons)[0];
    assert(D.done && D.score[1] === 10); assert.equal(Object.keys(s.saved).length, 6); assert.equal(s.streak.count, 1); assert.equal(s.writings.at(-1).kind, "lesson"); assert.equal(s.writings.length, ai ? 4 : 1);
    await pg.goto(BASE + "#/"); await pg.waitForTimeout(200); assert.match(await pg.innerText(".ls-card"), /완료/);
    await pg.goto(BASE + "#/write/compose"); await pg.click("#cpGo"); await compose(ai ? 4 : 5, "wcompose"); await pg.waitForSelector("#cpGo");
    if (ai) { await pg.goto(BASE + "#/write/history/0"); await pg.waitForSelector(".review .band"); }
    // 새로고침·지난 레슨·동기화 합치기
    const m = await pg.evaluate(() => Sync.merge({ lessons: { "2026-01-01": { step: 1 } } }, { lessons: { "2026-01-01": { step: 3 }, "2026-01-02": { step: 0 } } }).lessons);
    assert.deepEqual(m, { "2026-01-01": { step: 3 }, "2026-01-02": { step: 0 } });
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
    assert(L.cat === id && L.words.length === 6 && L.words.every((w) => w.word && w.ko && w.example) && L.compose.length === 4 && L.expressions.every((x) => x.phrase) && L.upgrades.every((x) => x.ups[0]), id);
  }
  // 일반 단어 퀴즈도 그대로 (recordWord 분리 확인)
  await pg.goto(BASE + "#/vocab/quiz/art"); await pg.waitForTimeout(500);
  console.log("cats OK");
  }
  console.log("errors:", errs); assert.equal(errs.length, 0);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
