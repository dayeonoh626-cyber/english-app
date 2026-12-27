// 녹음 목소리: node tools/tests/test_voice.js (local server on 8765). 진짜 녹음 파일을 틀고, 없으면 기기 음성으로 넘어가요
const { chromium } = require("playwright"), assert = require("assert"), B = "http://localhost:8765/";
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }), ctx = await b.newContext({ serviceWorkers: "block" }), p = await ctx.newPage(), errs = [], got = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message)); p.on("request", (r) => { if (r.url().includes("/audio/")) got.push(r.url()); });
  await p.addInitScript(() => {
    window.__played = []; const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { __played.push([this.src, this.playbackRate, this.duration]); return pl.call(this); };
    window.__synth = []; speechSynthesis.speak = (u) => { __synth.push(u.text); setTimeout(() => u.onend && u.onend(), 5); };
  });
  await p.goto(B + "#/settings"); await p.waitForSelector("#recSel");
  // 녹음은 새 주소(blob)로 틀어요. 첫 재생에만 소리를 깨우는 무음 클립이 하나 더 있어요
  const say = (t, wait = 9000) => p.evaluate(([t, wait]) => new Promise((ok) => { __played.length = 0; __synth.length = 0; const to = setTimeout(() => ok("timeout"), wait); Speech.speak(t, { rate: 1.5, onend: () => { clearTimeout(to); ok([__played.length, __synth.filter((x) => x.trim())]); } }); }), [t, wait]);
  const s1 = "Not only does the policy fail to reduce costs, but it also erodes public trust."; assert(await p.evaluate((t) => Speech.hasRec(t), s1));
  let r = await say(s1); assert.deepEqual(r[1], []); assert(r[0] >= 1); const n = got.length; assert.equal(n, 1);
  r = await say(s1); assert.deepEqual(r, [1, []]); assert.equal(got.length, n, "cached");
  // [표현, 예문]은 이어서 두 개
  const P = await p.evaluate(() => [PAIRS[0].word, PAIRS[0].example]); r = await say(P); assert.deepEqual(r, [2, []]);
  // 없는 문장·섞인 글은 기기 음성으로 (목소리가 섞이지 않게)
  r = await say("This sentence was never recorded, honestly."); assert.equal(r[0], 0); assert.equal(r[1].length, 1);
  r = await say(s1 + " This one was never recorded."); assert.equal(r[0], 0); assert(r[1].length);
  // 파일을 못 받으면 나머지는 기기 음성
  await p.route("**/audio/**", (x) => x.abort()); r = await say([P[0], await p.evaluate(() => PAIRS[1].example)]); assert.deepEqual([r[0], r[1].length], [1, 1], "rest by device"); await p.unroute("**/audio/**");
  // 멈추면 다음으로 넘어가지 않아요
  await p.evaluate((t) => { __played.length = 0; Speech.speak(t); }, P); await p.waitForFunction(() => __played.length === 1); await p.evaluate(() => Speech.stop()); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => __played.length), 1);
  // 설정: 기기 목소리 · 다른 나라 발음
  const has = () => p.evaluate((t) => Speech.hasRec(t), s1);
  await p.click('#recSel [data-r="0"]'); assert.equal(await has(), false); await p.click('#recSel [data-r="1"]'); assert(await has()); await p.click('#acc [data-a="en-GB"]'); assert.equal(await has(), false);
  assert.deepEqual(errs, []); console.log("OK"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
