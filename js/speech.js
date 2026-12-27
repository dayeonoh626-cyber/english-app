/* 듣기(브라우저 TTS) · 말하기(브라우저 음성 인식) — 영어
   - 아이폰 무음 모드: 말하는 동안만 오디오를 잡고(playback) 끝나면 놓아요(ambient) → 유튜브 등 다른 앱 소리와 번갈아 들을 수 있어요
   - 목소리: 기기에 있는 가장 자연스러운 무료 음성을 골라요 (애플 Premium/Enhanced → Natural/Neural → Google 순) */
window.Speech = (function () {
  const synth = window.speechSynthesis;
  let rate = 0.95, voiceName = "", voices = [], accent = "en-US";
  const isApple = /iphone|ipad|ipod|macintosh/i.test(navigator.userAgent);

  /* ---------- 무음 모드에서도 소리 나게 ---------- */
  // 0.5초짜리 진짜 무음 WAV (16bit · 44.1kHz). 음소거(muted)가 아니라 '재생 중'이어야 아이폰이 미디어 재생으로 쳐요
  let silentSrc = "";
  function silentUrl() {
    if (silentSrc) return silentSrc;
    const n = 22050, buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf);
    const w = (o, t) => { for (let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); };
    w(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
    d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, 44100, true); d.setUint32(28, 88200, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
    w(36, "data"); d.setUint32(40, n * 2, true);
    try { return (silentSrc = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }))); } catch (e) { return ""; }
  }
  // 소리 모드
  //  - "both": 무음 모드에서도 들려요. 말하는 동안만 오디오를 잡고, 끝나면 바로 돌려줘서 유튜브·음악이 다시 나올 수 있어요
  //  - "mix" : 유튜브·음악 위에 겹쳐 들려요(끊지 않음). 대신 무음 스위치를 켜면 안 들려요
  let mode = "both", silentEl = null, voiceEl = null, holding = false, holdP = null, releaseT = null;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // 진단용 기록 (설정 › 진단에서 보여줘요)
  const dlog = [], t0 = Date.now();
  const note = (m) => { dlog.push(((Date.now() - t0) / 1000).toFixed(2) + "s " + m); if (dlog.length > 40) dlog.shift(); };
  function setSession(t) { try { if (navigator.audioSession && navigator.audioSession.type !== t) { navigator.audioSession.type = t; note("session→" + t + " (now " + navigator.audioSession.type + ")"); } } catch (e) { note("session error " + e.name); } }
  function silent() {
    if (!silentEl) { silentEl = new Audio(silentUrl()); silentEl.loop = true; silentEl.preload = "auto"; silentEl.setAttribute("playsinline", ""); silentEl.setAttribute("x-webkit-airplay", "deny"); }
    return silentEl;
  }
  // 말하기 직전: 무음 모드에서도 나오게 오디오를 잡아요
  // 아이폰은 오디오가 실제로 재생되기 시작한 뒤에 말해야 무음 스위치를 무시해요 → 잡힐 때까지(최대 0.35초) 기다려요
  function hold() {
    clearTimeout(releaseT);
    if (mode !== "both") { setSession("ambient"); return Promise.resolve(); }
    setSession("playback");
    if (!isIOS) return Promise.resolve();
    const el = silent();
    if (holding && holdP) return holdP; // 이미 잡는 중·잡은 상태면 그걸 기다려요
    holding = true;
    return (holdP = new Promise((res) => {
      const t = setTimeout(res, 350);
      const ok = () => { clearTimeout(t); setTimeout(res, 60); };
      try {
        const p = el.play(); // 터치 안에서 바로 불러야 해요
        note("clip.play()");
        if (p && p.then) p.then(() => { note("clip playing"); ok(); }, (err) => { note("clip FAILED " + (err && err.name)); holding = false; holdP = null; clearTimeout(t); res(); }); else ok();
      } catch (e) { note("clip threw " + e.name); holding = false; clearTimeout(t); res(); }
    }));
  }
  // 다 읽은 뒤: 오디오를 놓아서 다른 앱 소리가 돌아오게 해요
  function release() {
    clearTimeout(releaseT);
    releaseT = setTimeout(() => {
      if ((synth && (synth.speaking || synth.pending)) || (voiceEl && !voiceEl.paused && !voiceEl.ended)) return release(); // 아직 읽는 중이면 조금 뒤 다시 확인
      if (silentEl) { try { silentEl.pause(); } catch (e) {} }
      holding = false; holdP = null;
      setSession("ambient");
    }, 600);
  }
  // 앱을 열기만 해서는 다른 앱 소리를 끊지 않아요
  setSession("ambient");
  // 첫 탭 때 음성 엔진과 무음 클립을 깨워 둬요 (소리는 안 나요). 아이폰은 pointerdown을 '사용자 동작'으로 안 쳐서 touchend/click에서 해요
  let primed = false;
  const primeOnce = () => {
    if (primed || !synth) return; primed = true;
    if (mode === "both" && isIOS) { hold(); release(); }
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; synth.speak(u); } catch (e) {}
  };
  ["touchend", "click"].forEach((ev) => window.addEventListener(ev, primeOnce, { capture: true, passive: true }));

  /* ---------- 무음 모드: AI 음성 파일로 읽기 ----------
     아이폰 홈 화면 앱은 기기 음성(speechSynthesis)이 무음 스위치를 따라가요 (진단으로 확인: 재생 모드·무음 클립·읽기 모두 정상인데 무소리).
     오디오 파일은 무음 스위치를 넘으니, '무음에서도' 모드일 땐 Gemini가 만든 음성 파일을 틀어요. 실패하면 기기 음성으로 읽어요 */
  const ttsMem = new Map();
  let ttsOffUntil = 0;
  const useFile = () => mode === "both" && isIOS && Date.now() > ttsOffUntil && window.AI && AI.tts && AI.isReady();
  function voice() {
    if (!voiceEl) { voiceEl = new Audio(); voiceEl.preload = "auto"; voiceEl.setAttribute("playsinline", ""); voiceEl.setAttribute("x-webkit-airplay", "deny"); }
    return voiceEl;
  }
  // 터치 안에서 한 번 재생해 둬야 나중에(음성 파일이 도착한 뒤) 코드로 틀 수 있어요
  function unlockVoice() {
    const el = voice();
    if (el.dataset.unlocked) return;
    try { el.src = silentUrl(); const p = el.play(); if (p && p.then) p.then(() => { el.dataset.unlocked = "1"; if (el.src === silentSrc) el.pause(); }, () => {}); } catch (e) {}
  }
  // 자동으로 읽을 때: 이미 만들어 둔 음성 파일이 있으면 쓰고, 새로 만들지는 않아요 (무료 한도를 아껴요)
  async function haveFiles(parts) {
    try {
      const cache = await caches.open("mongle-tts");
      for (const t of parts) { const key = accent + "|" + t; if (!ttsMem.has(key) && !(await cache.match("https://tts.mongle.local/" + encodeURIComponent(key)))) return false; }
      return true;
    } catch (e) { return false; }
  }
  /* ---------- 미리 녹음해 둔 목소리 (audio/, 앱에 들어 있는 단어·예문·글) ----------
     기기 음성보다 자연스럽고, 음성 파일이라 아이폰 무음 스위치도 넘어요. 들은 파일은 기기에 남아서 인터넷 없이도 나와요 */
  let recOn = true, recSet = null;
  const recMem = new Map();
  const hasRec = (t) => {
    if (!window.voiceKey || !window.VOICE_HAVE) return false;
    if (!recSet) recSet = new Set(VOICE_HAVE.match(/.{5}/g));
    return recSet.has(voiceKey(t).slice(-5));
  };
  // 읽을 글을 녹음이 있는 문장들로 나눠요. 하나라도 없으면 null (목소리가 섞이지 않게)
  function recParts(list) {
    if (!recOn || accent !== "en-US") return null;
    const out = [];
    for (const t of list) {
      if (hasRec(t)) { out.push(t); continue; }
      const bits = t.split(/(?<=[.!?]["'”’)]*)\s+/);
      for (let i = 0; i < bits.length; ) {
        let n = 1; // "Dr. Lee"처럼 문장 중간에서 잘린 조각은 이어 붙여 봐요
        while (n <= 5 && i + n <= bits.length && !hasRec(bits.slice(i, i + n).join(" "))) n++;
        if (n > 5 || i + n > bits.length) return null;
        out.push(bits.slice(i, i + n).join(" ")); i += n;
      }
    }
    return out.length ? out : null;
  }
  async function recUrl(text) {
    const k = voiceKey(text), path = `audio/${k.slice(-1)}/${k}.m4a`;
    if (recMem.has(k)) return recMem.get(k);
    let cache = null, blob = null;
    try { cache = await caches.open("mongle-voice2"); const hit = await cache.match(path); if (hit) blob = await hit.blob(); } catch (e) {}
    if (!blob) {
      const res = await fetch(path, window.AbortSignal && AbortSignal.timeout ? { signal: AbortSignal.timeout(6000) } : {});
      if (!res.ok) throw new Error("no recording " + res.status);
      blob = new Blob([await res.arrayBuffer()], { type: "audio/mp4" });
      try { if (cache) await cache.put(path, new Response(blob, { headers: { "Content-Type": "audio/mp4" } })); } catch (e) {}
    }
    const u = URL.createObjectURL(blob); recMem.set(k, u);
    return u;
  }
  // 곧 들을 것을 미리 받아 둬요 (하나씩 천천히, 데이터 절약 모드에서는 안 해요)
  let preRun = 0;
  async function preload(list) {
    if (navigator.connection && navigator.connection.saveData) return;
    const my = ++preRun, parts = recParts(list.filter((t) => t && hasRec(clean(t))).map(clean)) || [];
    for (const t of parts) { if (my !== preRun) return; try { await recUrl(t); } catch (e) { return; } }
  }
  async function ttsUrl(text) {
    const key = accent + "|" + text;
    if (ttsMem.has(key)) return ttsMem.get(key);
    const ck = "https://tts.mongle.local/" + encodeURIComponent(key);
    let cache = null;
    try {
      cache = await caches.open("mongle-tts");
      const hit = await cache.match(ck);
      if (hit) { const u = URL.createObjectURL(await hit.blob()); ttsMem.set(key, u); note("tts cache"); return u; }
    } catch (e) {}
    const t = Date.now();
    const buf = await AI.tts({ text, lang: accent });
    note("tts ok " + (Date.now() - t) + "ms");
    const blob = new Blob([buf], { type: "audio/wav" });
    try { if (cache) await cache.put(ck, new Response(blob, { headers: { "Content-Type": "audio/wav" } })); } catch (e) {}
    const u = URL.createObjectURL(blob); ttsMem.set(key, u);
    return u;
  }
  function speakFile(parts, my, opts, finish, fallback, url = ttsUrl) {
    const el = voice();
    let i = 0;
    const get = (k) => { const pr = url(parts[k]); pr.catch(() => {}); return pr; };
    let pending = get(0);
    const fail = (why, e) => {
      note(why + " " + ((e && (e.code || e.name || e.message)) || ""));
      if (e && e.code === "RATE") ttsOffUntil = Date.now() + 10 * 60 * 1000; // 무료 한도: 10분 동안은 기기 음성으로
      if (my === seq) fallback(parts.slice(i));
    };
    const step = async () => {
      if (my !== seq) return;
      if (i >= parts.length) return finish();
      let url;
      try { url = await pending; } catch (e) { return fail("tts FAILED", e); }
      if (my !== seq) return;
      if (i + 1 < parts.length) pending = get(i + 1);
      el.onended = () => { i++; if (url === recUrl && i < parts.length) setTimeout(step, 220); else step(); }; // 녹음은 문장 사이를 조금 띄워요
      el.onerror = () => fail("file error", el.error);
      el.src = url; el.loop = false;
      try { el.playbackRate = opts.rate || rate; } catch (e) {}
      try { await el.play(); el.dataset.unlocked = "1"; note("file playing"); } catch (e) { fail("file play FAILED", e); }
    };
    step();
  }

  /* ---------- 목소리 고르기 ---------- */
  // 로봇 같은 효과음 목소리(맥/아이폰의 Eloquence·노벨티 음성)는 빼요
  const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley/i;
  const APPLE_GOOD = /\b(Ava|Zoe|Evan|Nathan|Allison|Susan|Tom|Noelle|Joelle|Samantha|Serena|Daniel|Kate|Oliver|Stephanie|Jamie|Karen|Lee|Matilda|Moira|Fiona|Arthur|Martha)\b/i;
  // 아이폰은 기기 언어로 이름을 보여줘요: "Ava (프리미엄)", "Zoe (향상된 음질)" — voiceURI에도 premium/enhanced가 들어 있어요
  function score(v) {
    let s = 0;
    const id = v.name + " " + (v.voiceURI || "");
    if (/Premium|프리미엄|プレミアム/i.test(id)) s += 60;
    else if (/Enhanced|고품질|향상|拡張/i.test(id)) s += 45;
    if (/Natural|Neural|Online/i.test(v.name)) s += 50;
    if (/Siri/i.test(v.name)) s += 40;
    if (APPLE_GOOD.test(v.name)) s += 20;
    if (/Google/i.test(v.name)) s += 15;
    if (v.localService === false && !/Google/i.test(v.name)) s += 5;
    return s;
  }
  function load() {
    voices = synth ? synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang) && !NOVELTY.test(v.name)) : [];
    voices.sort((a, b) => score(b) - score(a));
  }
  if (synth) { load(); synth.addEventListener && synth.addEventListener("voiceschanged", load); }
  const sameAccent = (v) => v.lang.replace("_", "-").toLowerCase().startsWith(accent.toLowerCase());
  function pick() {
    if (voiceName) { const v = voices.find((x) => x.name === voiceName); if (v) return v; }
    return voices.find(sameAccent) || voices[0] || null;
  }
  const quality = (v) => (score(v) >= 45 ? "자연스러움 ★★★" : score(v) >= 20 ? "보통 ★★" : "기본 ★");

  /* ---------- 읽기 ---------- */
  let curBtn = null, seq = 0;
  function stop() { seq++; if (synth) synth.cancel(); if (voiceEl) { voiceEl.onended = voiceEl.onerror = null; try { voiceEl.pause(); } catch (e) {} } if (curBtn) curBtn.classList.remove("playing"); curBtn = null; release(); }
  function utter(text, opts = {}) {
    const u = new SpeechSynthesisUtterance(String(text));
    const v = pick();
    if (v) u.voice = v;
    u.lang = v ? v.lang : accent;
    u.rate = opts.rate || rate;
    return u;
  }
  // 소리 내어 읽기 좋게: 이모지·마크다운 기호를 빼고, 문장 단위로 나눠요 (아이폰은 긴 글을 중간에 끊기도 해요)
  function clean(t) {
    return String(t)
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
      .replace(/[*_#`>|~]+/g, "")
      .replace(/\s+/g, " ").trim();
  }
  function chunks(t) {
    const out = [];
    t.split(/(?<=[.!?…]["'”’)]*)\s+/).forEach((x) => {
      x = x.trim(); if (!x) return;
      const last = out[out.length - 1];
      if (last && last.length + x.length < 160) out[out.length - 1] = last + " " + x; else out.push(x);
    });
    return out.length ? out : [t];
  }
  function speak(text, opts = {}) {
    // text는 글 하나 또는 [단어, 예문]
    const list = [].concat(text || []).map(clean).filter(Boolean), rec = recParts(list);
    text = list.map((t, i) => (i + 1 < list.length && !/[.!?]$/.test(t) ? t + "." : t)).join(" ");
    if (!text || (!synth && !rec)) return;
    const busy = synth && (synth.speaking || synth.pending);
    if (synth) synth.cancel();
    if (voiceEl) { voiceEl.onended = voiceEl.onerror = null; try { voiceEl.pause(); } catch (e) {} }
    if (curBtn) curBtn.classList.remove("playing");
    const my = ++seq, ready = Promise.all([hold(), new Promise((r) => setTimeout(r, busy ? 90 : 0))]);
    if (opts.btn) { curBtn = opts.btn; curBtn.classList.add("playing"); }
    let done = false;
    const finish = () => { if (done) return; done = true; if (opts.btn) opts.btn.classList.remove("playing"); if (curBtn === opts.btn) curBtn = null; release(); opts.onend && opts.onend(); };
    const parts = chunks(text);
    const file = !rec && useFile();
    if (rec || file) unlockVoice();
    ready.then(async () => {
      const useIt = file && (!opts.auto || (await haveFiles(parts)));
      if (my !== seq) return; // 기다리는 사이에 멈추거나 다른 걸 읽기 시작했어요
      if (mode === "both") setSession("playback");
      if (rec) return speakFile(rec, my, opts, finish, (rest) => (synth ? speakSynth(rest, my, opts, finish) : finish()), recUrl);
      if (useIt) return speakFile(parts, my, opts, finish, (rest) => speakSynth(rest, my, opts, finish));
      speakSynth(parts, my, opts, finish);
    });
  }
  function speakSynth(parts, my, opts, finish) {
    {
      note("speak (clip " + (silentEl ? (silentEl.paused ? "paused" : "playing") : "none") + ", session " + (navigator.audioSession ? navigator.audioSession.type : "n/a") + ")");
      parts.forEach((t, i) => {
        const u = utter(t, opts);
        if (i === 0) u.onstart = () => note("speech started");
        if (i === parts.length - 1) u.onend = () => { note("speech ended"); finish(); };
        u.onerror = (e) => { note("speech error " + (e && e.error)); finish(); };
        synth.speak(u);
      });
    }
  }

  /* ---------- 말하기 ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function listen({ onInterim } = {}) {
    return new Promise((resolve, reject) => {
      if (!SR) return reject(new Error("이 브라우저는 음성 인식이 안 돼요."));
      const rec = new SR();
      rec.lang = accent; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      let final = "";
      rec.onresult = (e) => {
        let t = "";
        for (const r of e.results) { t += r[0].transcript; if (r.isFinal) final = t; }
        onInterim && onInterim(t);
        final = final || t;
      };
      rec.onerror = (e) => reject(new Error(e.error === "not-allowed" ? "마이크 권한을 허용해 주세요." : "음성을 알아듣지 못했어요."));
      rec.onend = () => { release(); resolve(final.trim()); };
      rec.start();
      listen.stop = () => { try { rec.stop(); } catch (e) {} };
    });
  }

  return {
    diag: () => ({ log: dlog.slice(), mode, isIOS, audioSession: navigator.audioSession ? navigator.audioSession.type : "없음(iOS 17 미만?)", voice: (pick() || {}).name || "" }),
    speak, stop, listen, utter, sttSupported: !!SR, isApple, isIOS,
    // 터치 순간에 한 번 오디오 권한을 받아 둬요 (나중에 자동으로 읽을 때 쓰려고)
    prime: () => { if (mode === "both" && isIOS) { hold(); release(); } },
    setMode: (m) => (mode = m === "mix" ? "mix" : "both"), getMode: () => mode,
    voices: () => voices, quality, current: () => pick(),
    natural: () => { const v = pick(); return !!v && score(v) >= 45; }, _chunks: (t) => chunks(clean(t)),
    preload, hasRec: (t) => !!recParts([].concat(t).map(clean)), setRecorded: (b) => (recOn = b),
    setRate: (r) => (rate = r), setVoice: (n) => (voiceName = n || ""),
    setAccent: (a) => (accent = a || "en-US"), getAccent: () => accent,
  };
})();
