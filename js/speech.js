/* 듣기(브라우저 TTS) · 말하기(브라우저 음성 인식) — 영어 */
window.Speech = (function () {
  const synth = window.speechSynthesis;
  let rate = 0.95, voiceName = "", voices = [], accent = "en-US";

  function load() { voices = synth ? synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang)) : []; }
  if (synth) { load(); synth.addEventListener && synth.addEventListener("voiceschanged", load); }

  function pick() {
    if (voiceName) { const v = voices.find((x) => x.name === voiceName); if (v) return v; }
    const main = new RegExp("^" + accent.replace("-", "[-_]"), "i");
    const pref = [/Natural/i, /Neural/i, /Google/i, /Samantha|Daniel|Serena|Aria|Jenny|Guy|Sonia|Libby/i];
    for (const p of pref) { const v = voices.find((x) => p.test(x.name) && main.test(x.lang)); if (v) return v; }
    return voices.find((x) => main.test(x.lang)) || voices[0] || null;
  }

  let curBtn = null;
  function stop() { if (synth) synth.cancel(); if (curBtn) curBtn.classList.remove("playing"); curBtn = null; }
  function speak(text, opts = {}) {
    if (!synth || !text) return;
    stop();
    const u = new SpeechSynthesisUtterance(String(text));
    const v = pick();
    if (v) u.voice = v;
    u.lang = v ? v.lang : accent;
    u.rate = opts.rate || rate;
    if (opts.btn) { curBtn = opts.btn; curBtn.classList.add("playing"); }
    u.onend = u.onerror = () => { if (opts.btn) opts.btn.classList.remove("playing"); if (curBtn === opts.btn) curBtn = null; };
    synth.speak(u);
  }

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
      rec.onend = () => resolve(final.trim());
      rec.start();
      listen.stop = () => { try { rec.stop(); } catch (e) {} };
    });
  }

  return {
    speak, stop, listen, sttSupported: !!SR,
    voices: () => voices,
    setRate: (r) => (rate = r), setVoice: (n) => (voiceName = n || ""),
    setAccent: (a) => (accent = a || "en-US"), getAccent: () => accent,
  };
})();
