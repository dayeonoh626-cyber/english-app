// 있는 녹음의 목록을 js/data/voice.js로 만들어요: node tools/voice/index.js
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "../.."), A = R + "/audio";
const ks = fs.readdirSync(A).flatMap((d) => fs.readdirSync(`${A}/${d}`)).filter((f) => /^[0-9a-z]{11}\.m4a$/.test(f)).map((f) => f.slice(-9, -4)); // 끝 5글자면 충분해요
fs.writeFileSync(R + "/js/data/voice.js", fs.readFileSync(__dirname + "/key.js", "utf8") + `window.VOICE_HAVE = "${[...new Set(ks)].sort().join("")}";\n`);
console.log(ks.length, "files");
