// 로고 줄이 모든 화면에서, 스크롤해도, 키보드가 떠도 보이는지: node tools/tests/test_header.js [out/]
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/", OUT = process.argv[2];
(async () => {
  const b = await chromium.launch();
  await Promise.all([[390, 844], [820, 1180]].map(async ([width, height]) => {
    const p = await b.newPage({ viewport: { width, height } });
    const seen = async (name, y = 0) => { const r = await p.evaluate((y) => { const e = document.querySelector(".brand"), q = e.getBoundingClientRect(), h = document.elementFromPoint(q.x + 12, q.y + q.height / 2); return [Math.round(q.top - y), !!h && e.contains(h)]; }, y); assert(r[0] >= 0 && r[0] < 60 && r[1], `${width} ${name} ${r}`); };
    const both = async (n) => { await p.waitForTimeout(250); await seen(n); await p.evaluate(() => window.scrollTo(0, 1e6)); await p.waitForTimeout(80); await seen(n + " scrolled"); };
    await p.goto(B);
    for (const r of ["", "cat/art", "import", "read/seed-crafts-1", "vocab", "vocab/cat/art", "vocab/quiz/art", "vocab/saved", "write", "write/compose", "write/mistakes", "write/upgrade", "write/notes", "write/toefl/email/0", "chat", "settings", "lesson"]) { await p.goto(B + "#/" + r); await both(r); }
    await p.click("#lsGo"); await p.waitForSelector("#lsBank, .tf-types"); if (await p.locator("#lsBank").count()) await p.click("#lsBank", { timeout: 2000 }).catch(() => {});
    await p.waitForSelector(".tf-types"); const D = await p.evaluate(() => Object.keys(JSON.parse(localStorage["depth-english-v1"]).lessons)[0]);
    for (const s of ["words", "passage", "listen", "sentences", "expressions", "quiz", "compose", "speak", "write"]) { await p.goto(B + `#/lesson/${D}/${s}`); await both(s); }
    await p.goto(B + `#/lesson/${D}/sentences`); await p.waitForTimeout(150); await p.click("#lsNext"); await p.waitForSelector(".quiz-card"); await both("drill");
    // 아이폰 키보드 흉내: 화면이 180px 밀리면 그만큼 내려와요
    await p.evaluate(() => { window.scrollTo(0, 0); Object.defineProperty(visualViewport, "offsetTop", { value: 180, configurable: true }); visualViewport.dispatchEvent(new Event("scroll")); }); await seen("keyboard", 180);
    await p.evaluate(() => { Object.defineProperty(visualViewport, "offsetTop", { value: 0, configurable: true }); visualViewport.dispatchEvent(new Event("resize")); }); await seen("keyboard closed");
    // 알림은 로고 줄 아래에
    await p.evaluate(() => document.querySelector(".toast") && document.querySelector(".toast").classList.add("show")); await p.waitForTimeout(400); await seen("toast");
    if (OUT) await p.screenshot({ path: `${OUT}/header_${width}.png` });
  }));
  console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
