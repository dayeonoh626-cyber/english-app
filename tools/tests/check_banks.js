// 짝꿍 표현·문법 자료 형식 확인: node tools/tests/check_banks.js
const assert = require("assert"); global.window = {}; require("../../js/data/pairs.js"); require("../../js/data/grammar.js");
const P = window.PAIRS, G = window.GRAMMAR, bad = [];
P.forEach((p) => { if (!p.example_ko || p.wrong.some((w) => !w || / /.test(w)) || new Set(p.wrong.concat(p.gap)).size !== 4 || !p.word.split(" ").includes(p.gap) || !p.example.toLowerCase().includes(p.word)) bad.push(p.word); });
G.forEach((g) => { if (!g.why || g.q.split("___").length !== 2 || new Set(g.wrong.concat(g.right)).size !== 4) bad.push(g.id + " " + g.q); });
P.forEach((p) => p.wrong.concat(p.gap).forEach((w) => { if (!window.PAIR_KO[w]) bad.push("뜻 없음: " + w); }));
assert.deepEqual(bad, []); assert.equal(new Set(P.map((p) => p.word)).size, P.length); assert.equal(P.length, 150); assert.equal(G.length, 96); console.log("OK");
