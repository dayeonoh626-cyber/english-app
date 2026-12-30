// 짝꿍 표현·문법 자료 형식 확인: node tools/tests/check_banks.js
const assert = require("assert"); global.window = {}; require("../../js/data/pairs.js"); require("../../js/data/grammar.js");
const P = window.PAIRS, G = window.GRAMMAR, bad = [];
P.forEach((p) => { if (!p.example_ko || p.wrong.some((w) => !w || / /.test(w)) || new Set(p.wrong.concat(p.gap)).size !== 4 || !p.word.split(" ").includes(p.gap) || !p.example.toLowerCase().includes(p.word)) bad.push(p.word); });
G.forEach((g) => { if (!g.why || g.q.split("___").length !== 2 || new Set(g.wrong.concat(g.right)).size !== 4) bad.push(g.id + " " + g.q); });
P.forEach((p) => p.wrong.concat(p.gap).forEach((w) => { if (!window.PAIR_KO[w]) bad.push("뜻 없음: " + w); }));
// 영작 힌트: 문장마다 한 줄, 뜻이 모두 있어야 해요
["lesson", "keys"].forEach((f) => require(`../../js/data/${f}.js`)); assert.equal(window.SENT_KEYS.length, window.LESSON_BANK.sentences.length); window.SENT_KEYS.flat().forEach((k) => { if (!k.en || !/[가-힣]/.test(k.ko)) bad.push("힌트: " + k.en); });
// 앱에 든 예문에는 모두 뜻이 있어야 해요
["phrases", "upgrade", "examples"].forEach((f) => require(`../../js/data/${f}.js`));
const fs = require("fs"), dir = __dirname + "/../../js/data/vocab/", ko = (e) => /[가-힣]/.test(window.EX_KO[e] || "");
fs.readdirSync(dir).forEach((f) => JSON.parse(fs.readFileSync(dir + f)).subs.forEach((s) => s.words.forEach((w) => { if (w[3] && !w[4] && !ko(w[3])) bad.push("예문 뜻 없음: " + w[3]); })));
window.PHRASES.forEach((g) => g.items.forEach((x) => ko(x[2]) || bad.push("예문 뜻 없음: " + x[2]))); window.UPGRADE.forEach((g) => g.items.forEach((x) => ko(x[3]) || bad.push("예문 뜻 없음: " + x[3])));
G.forEach((g) => { const full = g.q.replace("___ ", g.right === "∅" ? "" : g.right + " ").replace("___", g.right).replace(/^./, (c) => c.toUpperCase()); if (!ko(full)) bad.push("예문 뜻 없음: " + full); });
assert.deepEqual(bad, []); assert.equal(new Set(P.map((p) => p.word)).size, P.length); assert.equal(P.length, 150); assert.equal(G.length, 96); console.log("OK");
