/* 듣기(브라우저 TTS) · 말하기(브라우저 음성 인식) — 영어
   - 아이폰 무음 모드에서도 소리: 오디오 세션을 'playback'으로 바꾸고, 첫 터치 때 무음 오디오를 한 번 재생해 깨워요
   - 목소리: 기기에 있는 가장 자연스러운 무료 음성을 골라요 (애플 Premium/Enhanced → Natural/Neural → Google 순) */
window.Speech = (function () {
  const synth = window.speechSynthesis;
  let rate = 0.95, voiceName = "", voices = [], accent = "en-US";
  const isApple = /iphone|ipad|ipod|macintosh/i.test(navigator.userAgent);

  /* ---------- 무음 모드에서도 소리 나게 ---------- */
  const SILENT = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
  let silentEl = null, unlocked = false;
  function applySession() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} }
  function unlock() {
    applySession();
    if (unlocked) return;
    try {
      silentEl = silentEl || Object.assign(new Audio(SILENT), { preload: "auto" });
      silentEl.setAttribute("playsinline", "");
      const p = silentEl.play();
      if (p && p.then) p.then(() => { unlocked = true; }).catch(() => {});
    } catch (e) {}
  }
  applySession();
  ["pointerdown", "touchend", "keydown"].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  /* ---------- 목소리 고르기 ---------- */
  // 로봇 같은 효과음 목소리(맥/아이폰의 Eloquence·노벨티 음성)는 빼요
  const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley/i;
  const APPLE_GOOD = /\b(Ava|Zoe|Evan|Nathan|Allison|Susan|Tom|Noelle|Joelle|Samantha|Serena|Daniel|Kate|Oliver|Stephanie|Jamie|Karen|Lee|Matilda|Moira|Fiona|Arthur|Martha)\b/i;
  function score(v) {
    let s = 0;
    if (/Premium/i.test(v.name)) s += 60;
    else if (/Enhanced|고품질|향상/i.test(v.name)) s += 45;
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
  let curBtn = null;
  function stop() { if (synth) synth.cancel(); if (curBtn) curBtn.classList.remove("playing"); curBtn = null; }
  function utter(text, opts = {}) {
    const u = new SpeechSynthesisUtterance(String(text));
    const v = pick();
    if (v) u.voice = v;
    u.lang = v ? v.lang : accent;
    u.rate = opts.rate || rate;
    return u;
  }
  function speak(text, opts = {}) {
    if (!synth || !text) return;
    unlock();
    stop();
    const u = utter(text, opts);
    if (opts.btn) { curBtn = opts.btn; curBtn.classList.add("playing"); }
    u.onend = u.onerror = () => { if (opts.btn) opts.btn.classList.remove("playing"); if (curBtn === opts.btn) curBtn = null; opts.onend && opts.onend(); };
    synth.speak(u);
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
      rec.onend = () => { applySession(); resolve(final.trim()); };
      rec.start();
      listen.stop = () => { try { rec.stop(); } catch (e) {} };
    });
  }

  return {
    speak, stop, listen, utter, sttSupported: !!SR, isApple,
    voices: () => voices, quality, current: () => pick(),
    setRate: (r) => (rate = r), setVoice: (n) => (voiceName = n || ""),
    setAccent: (a) => (accent = a || "en-US"), getAccent: () => accent,
  };
})();
