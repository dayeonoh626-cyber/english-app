// 앱에 들어 있는 영어를 모두 모아 녹음할 목록을 만들어요: node tools/voice/list.js > list.jsonl  (한 줄에 [파일 이름, 읽을 글])
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "../.."); global.window = {};
require("./key.js"); ["lesson", "pairs", "phrases", "upgrade", "grammar", "articles"].forEach((f) => require(`${R}/js/data/${f}.js`));
const seen = new Set(), W = window, clean = (t) => String(t).replace(/…|\.\.\./g, " ").replace(/[~*_]+/g, " ").replace(/\s+/g, " ").trim().replace(/^[,.\s]+/, "").replace(/[,\s]+$/, "");
const add = (t) => { if (!t || !/[a-z]/i.test(t) || /[가-힣]/.test(t)) return; const k = W.voiceKey(t); if (seen.has(k)) return; seen.add(k); console.log(JSON.stringify([k, clean(t)])); };
const J = (d) => fs.readdirSync(`${R}/js/data/${d}`).sort().map((f) => JSON.parse(fs.readFileSync(`${R}/js/data/${d}/${f}`)));
W.LESSON_BANK.sentences.forEach((x) => add(x[0]));
W.PAIRS.forEach((p) => { add(p.word); add(p.example); });
W.GRAMMAR.forEach((g) => add(g.q.replace("___ ", g.right === "∅" ? "" : g.right + " ").replace("___", g.right).replace(/^./, (c) => c.toUpperCase())));
W.PHRASES.forEach((g) => g.items.forEach((x) => { add(x[0]); add(x[2]); }));
W.UPGRADE.forEach((g) => g.items.forEach((x) => { x[1].split(" · ").forEach(add); add(x[3]); }));
J("vocab").forEach((c) => c.subs.forEach((s) => s.words.forEach((x) => { add(x[0]); add(x[3]); })));
J("reads").forEach((c) => c.reads.forEach((a) => a.p.forEach((p) => p.forEach((s) => add(s[0])))));
W.SEED_ARTICLES.forEach((a) => a.paragraphs.forEach((p) => p.forEach((s) => add(s[0]))));
