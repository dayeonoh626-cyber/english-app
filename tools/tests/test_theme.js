// 다크 모드(글자 대비) · 학습 달력 · 저장한 문장 복습: node tools/tests/test_theme.js [out/] (local server on 8765)
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
const init = () => window.addEventListener("DOMContentLoaded", () => { AI.warm = () => {}; AI.generateLesson = () => Promise.reject(new Error("x")); AI.toeflPrompt = () => Promise.reject(new Error("x")); AI.reviewCompose = () => Promise.resolve({ score: window.__score, corrections: [{ type: "관사", wrong: "a", right: "the", reason: "이유" }], upgrade_notes: [{ phrase: "p", why: "w" }], upgraded: "Better.", model: "Model.", overall: "좋아요", strengths: "강점" }); });
// 화면에 보이는 글자마다 실제 배경과의 대비를 재요
const audit = () => {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = (c) => { const f = c.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), out = {};
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode()); ) {
    const e = n.parentElement; if (!/[A-Za-z가-힣0-9]/.test(n.data) || !e.offsetParent || e.closest("script,option,.toast,[disabled]")) continue;
    const chain = []; let op = 1; for (let x = e; x; x = x.parentElement) { chain.push(x); op *= +getComputedStyle(x).opacity; }
    let bg = rgb(getComputedStyle(document.documentElement).getPropertyValue("--bg").trim()); chain.reverse().forEach((x) => { bg = over(rgb(getComputedStyle(x).backgroundColor), bg); });
    const c = rgb(getComputedStyle(e).color); c[3] *= op; const fg = over(c, bg), [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x), r = (a + 0.05) / (b + 0.05);
    if (r < 4.2) out[(e.className || e.tagName) + " «" + n.data.trim().slice(0, 18) + "»"] = r.toFixed(2);
  }
  return out;
};
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (scheme) => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme })).newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message)); await p.addInitScript(init); await p.goto(B); await p.waitForSelector(".cat-card"); return p; };
  const S = (p) => p.evaluate(() => JSON.parse(localStorage["depth-english-v1"])), go = async (p, h) => { await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(150); };
  const seed = async (p) => { await go(p, "#/settings"); await p.click('#theme [data-t="auto"]'); await p.locator("#auto").click(); await p.evaluate(() => { const s = JSON.parse(localStorage["depth-english-v1"]), D = 864e5, t = Date.now(); s.saved.canon = { word: "canon", pos: "n.", ko: "정전", example: "The canon is contested.", example_ko: "예", cat: "art", date: t, box: 0, due: 0 };
    s.notes = [["Due sentence number one is here.", 4], ["Due sentence number two is here.", 5], ["A fresh sentence is here.", 0]].map(([phrase, d]) => ({ phrase, why: "뜻 " + phrase.length, src: "x", date: t - d * D, s: 1 })).concat({ phrase: "an expression", why: "표현", src: "x", date: t - 9 * D });
    s.writings = [0, 1, 8].map((d, i) => ({ kind: "independent", text: "Some text.", prompt: "Prompt", date: t - d * D + i, result: { band: "4", scores: { content: 7, organisation: 6, vocabulary: 6, grammar: 7 }, overall: "총평", strengths: "강점", corrections: [{ type: "시제", wrong: "go", right: "went", reason: "이유" }], upgrade_notes: [{ phrase: "p", why: "w" }], upgraded: "Up.", model: "Mo.", counterpoint: "반론", next_step: "다음" } }));
    s.read["base-law-1"] = t - D; localStorage["depth-english-v1"] = JSON.stringify(s); window.onbeforeunload = null; }); };
  const theme = async (scheme) => {
    const p = await open(scheme); await seed(p); await p.goto(B + "?2#/"); await p.waitForSelector(".cat-card"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), scheme);
    await go(p, "#/lesson"); await p.click("#lsGo"); await p.waitForSelector(".tf-types"); const D = Object.keys((await S(p)).lessons)[0], bad = {};
    for (const r of ["", "stats", "lesson", ...["words", "sentences", "expressions", "passage", "listen", "quiz", "compose", "speak", "write", "done"].map((x) => `lesson/${D}/${x}`), "cat/law", "read/base-law-5", "read/base-law-5/discuss", "read/base-law-5/opinion", "vocab", "vocab/cat/art", "vocab/quiz", "vocab/quiz/art", "vocab/saved", "vocab/review", "write", "write/compose", "write/mistakes", "write/upgrade", "write/phrases", "write/sentences", "write/notes", "write/history/0", "write/toefl/email/0", "chat", "import", "settings"]) {
      await go(p, "#/" + r); const o = await p.evaluate(audit); if (Object.keys(o).length) bad[r] = o;
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow " + r);
      if (OUT && ["", "stats", `lesson/${D}/passage`, "read/base-law-5", "write", "write/history/0", "chat", "settings", "vocab/saved"].includes(r)) await p.screenshot({ path: `${OUT}/th_${scheme}_${r.replace(/\W/g, "_") || "home"}.png` });
    }
    // 답을 고른 뒤 색
    await go(p, `#/lesson/${D}/quiz`); await p.locator(".choices button").first().click(); await p.waitForTimeout(600); const o = await p.evaluate(audit); if (Object.keys(o).length) bad.answered = o; if (OUT) await p.screenshot({ path: `${OUT}/th_${scheme}_answered.png` });
    return [p, bad];
  };
  const [[p, d], [, l]] = await Promise.all([theme("dark"), theme("light")]);
  assert.deepEqual({ dark: d, light: l }, { dark: {}, light: {} });
  // 직접 고른 화면 색은 새로고침해도 그대로
  await go(p, "#/settings"); await p.click('#theme [data-t="light"]'); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light"); await p.goto(B + "?3#/"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
  await go(p, "#/settings"); await p.click('#theme [data-t="auto"]'); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "dark");
  // 달력: 이전 달, 날짜 누르기, 기록
  let s = await S(p), t = new Date().toLocaleDateString("sv-SE"); assert(s.days[t].w >= 1);
  await go(p, "#/stats"); await p.click(".cal .today"); assert.match(await p.innerText("#view"), /단어 문제 \d+개/); await p.click("#cPrev"); assert.equal(await p.locator(".cal .today").count(), 0); await p.click("#cNext"); await p.waitForSelector(".cal .today");
  // 저장한 문장 복습: 잘 쓰면 7일 뒤, 못 쓰거나 답만 보면 내일
  const day = Math.floor(Date.parse(t) / 864e5); await go(p, "#/"); await p.click('.todo a[href="#/write/sentences"]'); assert.match(await p.innerText("#ntDrill"), /복습 2문장/); await p.click("#ntDrill"); await p.waitForSelector("#cp textarea");
  await p.evaluate(() => (window.__score = 9)); await p.fill("#cp textarea", "This is my own sentence."); await p.click("#cp .send-btn"); await p.waitForSelector("#cp .review"); await p.click("#cpNext"); await p.click("#cpShow");
  s = await S(p); assert.deepEqual(s.notes.filter((n) => n.s).map((n) => [n.b || 0, n.d ? n.d - day : null]).sort(), [[0, 1], [0, null], [1, 7]].sort());
  await p.click("#cpNext"); await go(p, "#/"); assert.equal(await p.locator('.todo a[href="#/write/sentences"]').count(), 0);
  const m = await p.evaluate(() => { const m = Sync.merge({ days: { a: { w: 5 } }, notes: [{ phrase: "x", date: 1, m: 1, d: 2 }] }, { days: { a: { w: 3, l: 1 }, b: { w: 1 } }, notes: [{ phrase: "x", date: 1, m: 9, d: 8, b: 1 }] }); return [m.days, m.notes[0].d, m.notes.length]; });
  assert.deepEqual(m, [{ a: { w: 5, l: 1 }, b: { w: 1 } }, 8, 1]);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(require("util").inspect(e.actual || e, { depth: 5, breakLength: 200 }).slice(0, 7000)); process.exit(1); });
