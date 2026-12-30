/* Mongle — 심화 영어 (main app) */
(function () {
  "use strict";

  /* ================= utils ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dayStr = (d = new Date()) => d.toLocaleDateString("sv-SE");
  const uid = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const view = $("#view");
  const CATS = window.CATEGORIES;
  const catById = (id) => CATS.find((c) => c.id === id);
  const LEVELS = {
    1: { name: "일반 뉴스 · 매거진", en: "News & Magazine" },
    2: { name: "전문 분야 칼럼", en: "Specialist Column" },
    3: { name: "연구 보고서 · 전문 기사", en: "Research Report" },
    4: { name: "Academic Papers", en: "Academic Paper" },
    5: { name: "대학원 수준 학술 자료", en: "Graduate Text" },
  };

  /* ================= store ================= */
  const STORE = "depth-english-v1";
  const APP_VERSION = "v35"; // sw.js CACHE 숫자와 같이 올려요
  const DEFAULTS = {
    streak: { last: "", count: 0 },
    articles: {},        // id → { id, cat, level, title, genre, subtitle, paragraphs:[[[en,ko]]], created, source }
    analysis: {},        // id → 핵심 어휘·주장 분석
    sents: {},           // "id|문장번호" → 문장 분석
    lookups: {},         // "id|단어" → 말풍선
    read: {},            // id → 읽은 날짜
    saved: {},           // 단어 → { word, pos, ko, def, example, cat, date, box, due }
    notes: [],           // 표현 노트 [{ phrase, why, src, date }]
    writings: [],        // 첨삭 기록 [{ kind, text, result, articleId, prompt, date }]
    extraVocab: {},      // cat → AI가 더 만든 단어
    upgradeCat: {},      // cat → 분야 전문어 (쉬운 말 → 전문 용어)
    lessons: {},         // 날짜 → 오늘의 레슨 (최근 14일)
    srs: {},             // 맞힌 단어 → { c 분야, b 단계, d 다음 확인 날(일 번호), w 단어장에 없는 단어 내용 }
    fixes: {},           // "첨삭 시각|번호" → [다시 맞힌 횟수, 다음에 고칠 시각]
    vstats: {},          // 단어 → [맞힘, 틀림]
    chat: null,
    discuss: {},
    hiddenSeeds: [],     // 지운 샘플 글
    tomb: {},            // 지운 항목 표시 (다른 기기에서도 지워지게)
    resetAt: 0,          // '모든 기록 지우기' 시각
    _mod: 0,             // 마지막으로 기록이 바뀐 시각
    _sync: 0,            // 마지막으로 맞춘 서버 버전
    settings: { rate: 0.95, voice: "", accent: "en-US", autoSpeak: false, chatLevel: "deep", showKo: false, showKw: true },
  };
  let S;
  try { S = JSON.parse(localStorage.getItem(STORE) || "{}"); } catch (e) { S = {}; }
  S = Object.assign(structuredClone(DEFAULTS), S);
  S.settings = Object.assign(structuredClone(DEFAULTS.settings), S.settings);
  (window.SEED_ARTICLES || []).forEach((a) => { if (!S.articles[a.id] && !S.hiddenSeeds.includes(a.id)) S.articles[a.id] = Object.assign({ created: 0, source: "seed" }, a); });

  function save() {
    S._mod = Date.now();
    writeLocal();
    scheduleSync();
  }
  function writeLocal() {
    try { localStorage.setItem(STORE, JSON.stringify(S)); }
    catch (e) {
      // 저장 공간이 꽉 차면 오래된 캐시부터 지워요
      S.lookups = {}; S.sents = {};
      try { localStorage.setItem(STORE, JSON.stringify(S)); toast("저장 공간이 부족해서 단어·문장 분석 캐시를 비웠어요"); }
      catch (e2) { toast("저장 공간이 부족해요. 설정에서 백업 후 오래된 자료를 지워 주세요."); }
    }
  }
  function forget(kind, id) { S.tomb[kind + ":" + id] = Date.now(); }
  function unsave(k) { delete S.saved[k]; forget("saved", k); }
  function studied() {
    const t = dayStr();
    if (S.streak.last !== t) {
      const y = dayStr(new Date(Date.now() - 864e5));
      S.streak.count = S.streak.last === y ? S.streak.count + 1 : 1;
      S.streak.last = t;
      save();
    }
    updateStreak();
  }
  function streakNow() { const y = dayStr(new Date(Date.now() - 864e5)); return S.streak.last === dayStr() || S.streak.last === y ? S.streak.count : 0; }
  function updateStreak() {}
  /* 위쪽 소리 버튼: 🔊 무음 모드에서도 듣기 ↔ 🎧 유튜브와 겹쳐 듣기 (어느 탭에서나) */
  const SND_ICON = {
    both: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
    mix: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3z"/><path d="M3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg>',
  };
  function drawSndBtn() {
    const b = $("#sndBtn"); if (!b) return;
    const m = S.settings.soundMode === "mix" ? "mix" : "both";
    b.innerHTML = SND_ICON[m];
    b.classList.toggle("mix", m === "mix");
    b.setAttribute("aria-label", m === "mix" ? "지금: 유튜브와 겹쳐 듣기 (누르면 무음 모드에서도 듣기)" : "지금: 무음 모드에서도 듣기 (누르면 유튜브와 겹쳐 듣기)");
    b.title = m === "mix" ? "🎧 유튜브와 겹쳐 듣기" : "🔊 무음 모드에서도 듣기";
    $$("#sndMode button").forEach((x) => x.classList.toggle("on", x.dataset.m === m));
  }
  function setSoundMode(m) {
    S.settings.soundMode = m; Speech.setMode(m); save(); drawSndBtn();
  }

  if (!S.settings.autoSpeak2) { S.settings.autoSpeak = true; S.settings.autoSpeak2 = true; }
  if (!S.settings.snd2) { S.settings.soundMode = "both"; S.settings.snd2 = true; } // 기본: 무음 모드에서도 들리게
  Speech.setRate(S.settings.rate); Speech.setVoice(S.settings.voice); Speech.setAccent(S.settings.accent); Speech.setMode(S.settings.soundMode); Speech.setRecorded(S.settings.recorded !== false);
  if (Speech.isIOS || Speech.isApple) {
    const sb = $("#sndBtn"); sb.hidden = false; drawSndBtn();
    sb.onclick = () => {
      const m = S.settings.soundMode === "mix" ? "both" : "mix";
      setSoundMode(m);
      toast(m === "mix" ? "🎧 유튜브와 겹쳐 들어요 · 무음 스위치를 켜면 안 들려요" : "🔊 무음 모드에서도 들려요 · 읽는 동안 유튜브는 잠깐 멈춰요");
    };
  }

  /* ================= small UI ================= */
  const ICON = {
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3.5"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  };
  const koOf = (en, ko) => ko || EX_KO[en] || ""; // 예문 뜻
  const sayBtn = (text, cls = "") => `<button class="speak-btn ${cls}" data-say="${esc(text)}" aria-label="듣기">${ICON.speaker}</button>`;
  const back = (href, label) => `<a class="back" href="${href}">${ICON.back}${esc(label)}</a>`;
  const lvlTag = (n) => `<span class="lvl-tag lv${n}">L${n}</span>`;

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* 답을 고르면 자동으로 읽기: all = 단어와 예문, word = 단어만, off = 끄기 (단어가 없는 문장 문제는 문장을 읽어요) */
  const quizSay = () => S.settings.quizSay || "all";
  const wordSay = (w, ex, mode = quizSay()) => (mode === "word" || !ex ? w : [w, ex]);
  function sayAnswer(text) { if (quizSay() !== "off" && text) Speech.speak(text, { auto: 1 }); }
  // 답을 고른 뒤 보기마다 뜻을 붙여요 (오답 단어도 같이 익히게)
  function glossOpts(get) {
    $$(".choices button").forEach((b) => { const t = get(b); if (t) b.insertAdjacentHTML("beforeend", `<span class="opt-ko">${esc(t)}</span>`); });
  }
  /* 틀린 문제: 정답을 보고 한 번 써야 다음으로 (쓰기 싫으면 '안 쓰고 넘어가기') */
  const copyHtml = (last) => `<div class="answer-box spell copy"><input id="cpIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="정답 따라 쓰기" placeholder="정답을 한 번 써 보세요" /><button class="send-btn" id="cpGo" aria-label="확인">${ICON.send}</button></div><button class="link-btn" id="nx">${last ? "안 쓰고 결과 보기" : "안 쓰고 넘어가기"}</button>`;
  function bindCopy(want, next, typed) {
    const inp = $("#cpIn"), c = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
    const go = () => {
      if (!inp.value.trim()) return inp.focus();
      if (c(inp.value) !== c(want)) { inp.classList.add("bad"); return toast("조금 달라요. 위의 정답을 보고 고쳐 보세요"); }
      inp.classList.remove("bad"); inp.classList.add("good"); inp.disabled = $("#cpGo").disabled = true;
      setTimeout(() => { if (inp.isConnected) next(); }, 450);
    };
    $("#cpGo").onclick = go;
    inp.oninput = () => inp.classList.remove("bad");
    inp.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); go(); } };
    // 고르기 문제에서는 폰 키보드가 보기 뜻을 가리지 않게 자동으로 열지 않아요
    if (typed || matchMedia("(hover: hover) and (pointer: fine)").matches) inp.focus({ preventScroll: !typed });
  }
  /* 이어 듣기: 단어와 예문을 차례로 읽어요. 다른 듣기 버튼을 누르면 멈춰요 */
  function bindPlayAll(btn, list, root) {
    let run = 0, on = false; const label = btn.textContent;
    const clear = () => $$(".wr.now", root).forEach((x) => x.classList.remove("now"));
    const stop = (quiet) => { if (!on) return; on = false; run++; if (!quiet) Speech.stop(); btn.textContent = label; btn.classList.remove("on"); clear(); };
    const step = (i, my) => {
      if (my !== run) return;
      if (i >= list.length) return stop(true);
      clear();
      const row = $$(".wr", root).find((x) => x.dataset.k === list[i].word.toLowerCase());
      if (row) { row.classList.add("now"); row.scrollIntoView({ block: "center", behavior: "smooth" }); }
      btn.textContent = `■ 멈추기 ${i + 1}/${list.length}`;
      Speech.speak(wordSay(list[i].word, list[i].example, "all"), { auto: 1, onend: () => setTimeout(() => step(i + 1, my), 700) });
    };
    btn.onclick = () => { if (on) return stop(); on = true; btn.classList.add("on"); step(0, ++run); };
    root.addEventListener("click", (e) => { if (e.target.closest("[data-say]")) stop(true); });
    onCleanup(() => stop());
  }
  // [data-say] 버튼 = 영어로 읽기
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-say]");
    if (!b) return;
    e.stopPropagation();
    Speech.speak(b.dataset.say, { btn: b, rate: b.dataset.rate ? +b.dataset.rate : undefined });
  });

  // 입력칸: textarea + 마이크 + 보내기
  function answerBox({ placeholder = "Write in English…", onSubmit, rows = 1, multiline = false, sendLabel = "첨삭받기" }) {
    const el = document.createElement("div");
    el.className = "answer-box" + (multiline ? " multi" : "");
    el.innerHTML = `<textarea rows="${rows}" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="true"></textarea>
      ${Speech.sttSupported ? `<button class="mic-btn" type="button" aria-label="말하기">${ICON.mic}</button>` : ""}
      <button class="send-btn" type="button" aria-label="${multiline ? sendLabel : "보내기"}">${multiline ? sendLabel : ICON.send}</button>`;
    const ta = $("textarea", el), sendB = $(".send-btn", el), mic = $(".mic-btn", el);
    const grow = () => { if (multiline) return; ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; };
    const submit = () => { const v = ta.value.trim(); if (v && !sendB.disabled) onSubmit(v); };
    ta.addEventListener("input", grow);
    ta.addEventListener("keydown", (e) => { if (!multiline && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
    sendB.onclick = submit;
    if (mic) mic.onclick = async () => {
      if (mic.classList.contains("listening")) { Speech.listen.stop && Speech.listen.stop(); return; }
      mic.classList.add("listening");
      const before = ta.value ? ta.value.trimEnd() + " " : "";
      try { const t = await Speech.listen({ onInterim: (x) => { ta.value = before + x; grow(); } }); ta.value = before + t; grow(); }
      catch (err) { toast(err.message); }
      finally { mic.classList.remove("listening"); ta.focus(); }
    };
    return {
      el, input: ta,
      setDisabled(d) { sendB.disabled = d; ta.disabled = d; if (mic) mic.disabled = d; },
      clear() { ta.value = ""; grow(); },
      focus() { ta.focus(); },
    };
  }

  function loading(msg) {
    return `<div class="loading-card"><div class="typing"><i></i><i></i><i></i></div><div class="small muted lc-msg">${esc(msg)}</div></div>`;
  }
  // 오래 걸리는 AI 작업의 경과 시간 표시
  function ticking(el, base) {
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (!document.body.contains(el)) return clearInterval(iv);
      const s = Math.round((Date.now() - t0) / 1000);
      const m = $(".lc-msg", el) || el;
      m.textContent = `${base} ${s}초`;
    }, 1000);
    return () => clearInterval(iv);
  }

  /* ================= articles helpers ================= */
  function sentsOf(a) {
    if (a._sents) return a._sents;
    const out = [];
    a.paragraphs.forEach((p, pi) => p.forEach(([en, ko]) => out.push({ p: pi, en, ko })));
    Object.defineProperty(a, "_sents", { value: out, enumerable: false, configurable: true });
    return out;
  }
  const textOf = (a) => a.paragraphs.map((p) => p.map((s) => s[0]).join(" ")).join("\n\n");
  const wordCount = (a) => textOf(a).split(/\s+/).filter(Boolean).length;
  function articleFromAI(data, extra) {
    const paragraphs = (data.paragraphs || []).map((p) => (p.sentences || []).filter((s) => s && s.en).map((s) => [s.en.trim(), (s.ko || "").trim()])).filter((p) => p.length);
    return Object.assign({ id: uid(), title: data.title || "Untitled", genre: data.genre || "", subtitle: data.subtitle || "", paragraphs, created: Date.now() }, extra);
  }
  /* 미리 써 둔 글: 분야마다 10편. js/data/reads/<분야>.json에서 필요할 때만 불러오고, 기록(S)에는 넣지 않아요 */
  const BASE_N = 10, baseReads = {}, baseTry = {};
  const baseCat = (id) => (/^base-([a-z]+)-\d+$/.exec(id || "") || [])[1];
  async function loadReads(cat) {
    if (baseReads[cat]) return baseReads[cat];
    baseTry[cat] = Date.now();
    try {
      const r = await fetch(`js/data/reads/${cat}.json`);
      if (!r.ok) throw new Error(r.status);
      return (baseReads[cat] = (await r.json()).reads.map((x, i) => ({ id: `base-${cat}-${i + 1}`, cat, level: x.level, title: x.title, subtitle: x.title_ko, genre: "", paragraphs: x.p, created: 0, source: "base" })));
    } catch (e) { console.warn("[reads]", e); return []; }
  }
  const artOf = (id) => S.articles[id] || (baseReads[baseCat(id)] || []).find((a) => a.id === id);
  const needReads = (cat) => cat && catById(cat) && !baseReads[cat] && !(Date.now() - baseTry[cat] < 5000); // 방금 실패했으면 다시 기다리지 않아요
  const articlesIn = (cat) => Object.values(S.articles).concat(baseReads[cat] || []).filter((a) => a.cat === cat).sort((x, y) => (x.level - y.level) || (y.created - x.created));

  function articleCard(a) {
    const c = catById(a.cat);
    return `<a class="art-card" href="#/read/${a.id}">
      <div class="ac-top">${lvlTag(a.level)}<span class="ac-genre">${esc(a.genre || LEVELS[a.level]?.en || "")}</span>${S.read[a.id] ? `<span class="ac-done">✓ 읽음</span>` : ""}</div>
      <div class="ac-title">${esc(a.title)}</div>
      ${a.subtitle ? `<div class="ac-sub">${esc(a.subtitle)}</div>` : ""}
      <div class="ac-meta">${c ? c.icon + " " + esc(c.ko) + " · " : ""}${wordCount(a)} words${a.source === "import" ? " · 내가 가져온 글" : a.source === "seed" ? " · 샘플" : a.source === "base" ? " · 기본 글" : ""}</div>
    </a>`;
  }

  /* ================= router ================= */
  let cleanups = [];
  function onCleanup(fn) { cleanups.push(fn); }
  function route() {
    cleanups.forEach((f) => { try { f(); } catch (e) {} });
    cleanups = [];
    Speech.stop();
    closeBubble(); closePanel(); document.body.classList.remove("focus", "qpast");
    const h = location.hash.replace(/^#\/?/, "");
    const parts = h.split("/").map(decodeURIComponent);
    const tab = { "": "home", cat: "home", read: "home", import: "home", lesson: "home", vocab: "vocab", write: "write", chat: "chat", settings: "" }[parts[0]] ?? "home";
    $$(".tabbar a").forEach((a) => { a.classList.toggle("active", a.dataset.tab === tab); if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    document.body.dataset.page = parts[0] || "home";
    window.scrollTo(0, 0);
    const need = parts[0] === "cat" ? parts[1] : baseCat(parts[0] === "read" ? parts[1] : parts[0] === "write" && parts[1] === "history" ? (S.writings[+parts[2]] || {}).articleId : "");
    if (needReads(need)) {
      const at = location.hash;
      view.innerHTML = loading("글을 불러오는 중…");
      loadReads(need).then(() => { if (location.hash === at) route(); });
      return;
    }
    try {
      switch (parts[0]) {
        case "": home(); break;
        case "cat": categoryView(parts[1]); break;
        case "import": importView(); break;
        case "lesson": lessonView(parts[1], parts[2]); break;
        case "read":
          if (parts[2] === "summary") writeAbout(parts[1], "summary");
          else if (parts[2] === "opinion") writeAbout(parts[1], "opinion");
          else if (parts[2] === "discuss") discussView(parts[1]);
          else reader(parts[1]);
          break;
        case "vocab": vocabView(parts[1], parts[2], parts[3]); break;
        case "write": writeView(parts[1], parts[2], parts[3]); break;
        case "chat": chatView(); break;
        case "settings": settingsView(); break;
        default: home();
      }
    } catch (err) {
      console.error(err);
      view.innerHTML = `<div class="card center" style="margin-top:20px">화면을 여는 중 오류가 났어요.<br/><span class="small muted">${esc(err.message)}</span><br/><a class="btn btn-sm" style="margin-top:12px" href="#/">처음으로</a></div>`;
    }
    view.focus({ preventScroll: true });
  }
  // 뒤로 가면 보던 자리로: 바로 앞 화면으로 돌아갈 때만 스크롤을 되돌려요
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const here = () => location.hash || "#/", trail = [here()], spots = {};
  window.addEventListener("hashchange", () => {
    const to = here(), from = trail[trail.length - 1], isBack = trail[trail.length - 2] === to;
    if (from !== undefined && from !== to) spots[from] = window.scrollY;
    if (isBack) trail.pop(); else if (from !== to) { trail.push(to); if (trail.length > 50) trail.shift(); }
    route();
    if (isBack && spots[to]) [0, 120, 400].forEach((ms) => setTimeout(() => { if (here() === to && window.scrollY < 5) window.scrollTo(0, spots[to]); }, ms));
  });
  // 집중 화면: 탭을 숨기고 위에 나가기·진행 막대만 보여요 (레슨 단계, 문제 풀기)
  // 로고 줄은 그대로 두고, 그 아래 한 줄에 나가기·제목·순서·진행 막대를 보여 줘요
  function focusBar(href, label, pct, text, title = label) {
    document.body.classList.add("focus");
    $("#fbar").innerHTML = `<a href="${href}" class="fb-x" aria-label="${esc(label)}(으)로 나가기">${ICON.close || "✕"}</a><b class="fb-title">${esc(title)}</b><span class="fb-n">${text}</span><div class="prog" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>`;
    $("#fbar .fb-x").onclick = (e) => { if (location.hash === href) { e.preventDefault(); route(); } };
  }
  const quizTop = (label, stat) => `<div class="q-top"><span class="q-label">${label}</span>${stat ? `<span class="q-stat">${stat}</span>` : ""}</div>`;
  /* 이전 문제 다시 보기: 답한 화면을 hist에 남겨 두고, 지금 문제는 숨겨 뒀다가 그대로 이어 풀어요 (점수·복습 기록은 안 바뀌어요) */
  function keepQ(hist, nodes) {
    const box = document.createElement("div");
    nodes.filter(Boolean).forEach((n) => {
      const c = n.cloneNode(true), from = n.querySelectorAll("input");
      c.querySelectorAll("input").forEach((x, i) => { x.setAttribute("value", from[i].value); x.disabled = true; });
      box.append(c);
    });
    box.querySelectorAll(".copy, #nx, #fxNext, #fxMine, .send-btn").forEach((x) => x.remove());
    box.querySelectorAll("button:not([data-say])").forEach((x) => (x.disabled = true));
    box.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    hist.push(box.innerHTML);
  }
  function bindPast(hist) {
    document.body.classList.remove("qpast");
    if (!document.body.classList.contains("focus")) return;
    const n = hist.length, num = $("#fbar .fb-n"); let b = $("#lsPrev"), at = n;
    if (!b) { if (!n) return; $("#fbar .fb-x").insertAdjacentHTML("afterend", `<button class="fb-go" id="lsPrev">‹ 이전</button>`); b = $("#lsPrev"); }
    if (b.before0 === undefined) b.before0 = b.onclick; // 첫 문제에서 누르면 원래 가던 곳(단어 목록·앞 단계)으로
    const paint = () => { b.style.visibility = at > 0 || b.before0 ? "" : "hidden"; };
    const open = (k) => {
      Speech.stop(); if ($("#qPast")) $("#qPast").remove();
      at = k; document.body.classList.toggle("qpast", k < n); paint(); num.style.visibility = k < n ? "hidden" : "";
      if (k < n) {
        view.insertAdjacentHTML("afterbegin", `<div id="qPast"><p class="small muted center">↩︎ ${n - k}문제 전 · 다시 보기만 해요 (점수는 그대로)</p>${hist[k]}<div class="dock"><button class="btn btn-block" id="qpNext">${k + 1 < n ? "다음 문제 ›" : "풀던 곳으로 ›"}</button></div></div>`);
        $("#qpNext").onclick = () => open(k + 1); $("#qpNext").focus({ preventScroll: true });
      }
      window.scrollTo(0, 0);
    };
    b.onclick = () => (at > 0 ? open(at - 1) : b.before0 && b.before0());
    num.style.visibility = ""; paint();
  }
  // 아이폰은 키보드가 뜨면 화면을 위로 밀어서 로고 줄이 가려져요. 밀린 만큼 내려서 늘 보이게 해요
  if (window.visualViewport) {
    const vv = window.visualViewport, bar = $(".topbar");
    const pin = () => { const y = vv.scale > 1.05 ? 0 : Math.max(0, Math.round(vv.offsetTop)); bar.style.transform = y ? `translateY(${y}px)` : ""; };
    vv.addEventListener("scroll", pin); vv.addEventListener("resize", pin); window.addEventListener("scroll", pin, { passive: true });
  }
  const reveal = (el) => el && el.scrollIntoView({ behavior: "smooth", block: "start" });
  // 키보드가 있으면 1~4로 보기 고르기
  document.addEventListener("keydown", (e) => {
    if (!/^[1-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    const b = $$(".choices button")[e.key - 1]; if (b && !b.disabled) b.click();
  });

  /* ================= HOME (카테고리) ================= */
  function home() {
    const readBase = Object.keys(S.read).filter(baseCat).sort((x, y) => S.read[y] - S.read[x]).slice(0, 3);
    const recentHtml = () => {
      const recent = Object.values(S.articles).filter((a) => a.source !== "seed" || S.read[a.id]).concat(readBase.map(artOf).filter(Boolean)).sort((x, y) => (S.read[y.id] || y.created) - (S.read[x.id] || x.created)).slice(0, 3);
      return recent.length ? `<div class="section-title">최근 읽기 자료</div><div class="art-list">${recent.map(articleCard).join("")}</div>` : "";
    };
    const readN = Object.keys(S.read).length;
    view.innerHTML = `
      <div class="page-head home-head">
        <h1 class="serif-h">Read deeper.<br/>Speak sharper.</h1>
        <p>하루 한 레슨, 그리고 관심 분야 깊이 읽기</p>
      </div>
      ${lessonCard()}${todoRow()}
      <div class="stat-row">
        <div class="stat"><b>${readN}</b><span>읽은 글</span></div>
        <a class="stat" href="#/vocab/saved"><b>${Object.keys(S.saved).length}</b><span>내 단어</span></a>
        <a class="stat" href="#/write/sentences"><b>${S.notes.length}</b><span>문장·표현</span></a>
        <a class="stat" href="#/write"><b>${S.writings.length}</b><span>첨삭</span></a>
      </div>
      <div class="section-title">분야 <small>${CATS.length}개</small></div>
      <div class="cat-grid">
        ${CATS.map((c) => {
          const n = articlesIn(c.id).length + (baseReads[c.id] ? 0 : BASE_N);
          return `<a class="cat-card" href="#/cat/${c.id}"><span class="cc-ico">${c.icon}</span><span class="cc-en">${esc(c.en)}</span><span class="cc-ko">${esc(c.ko)}${n ? ` · ${n}편` : ""}</span></a>`;
        }).join("")}
      </div>
      <div id="recent">${recentHtml()}</div>
      <a class="import-card" href="#/import"><span class="ic-ico">📋</span><span><b>내가 찾은 글로 공부하기</b><span class="small muted">뉴스·논문 텍스트를 붙여 넣으면 같은 방식으로 분석해요</span></span><span class="ic-arrow">›</span></a>`;
    const miss = [...new Set(readBase.map(baseCat))].filter(needReads);
    if (miss.length) Promise.all(miss.map(loadReads)).then(() => { if ($("#recent")) $("#recent").innerHTML = recentHtml(); });
  }

  // 홈: 오늘 밀린 복습을 한 번에 갈 수 있게
  function todoRow() {
    const w = savedDue().length, f = fixDue().length, d = streakNow();
    const x = [d > 1 ? `<span>🔥 ${d}일 연속</span>` : "", w ? `<a href="#/vocab/review">🃏 단어 복습 ${w} ›</a>` : "", f ? `<a href="#/write/mistakes">🩹 실수 고치기 ${f} ›</a>` : "", sentDue().length ? `<a href="#/write/sentences">⭐ 문장 복습 ${sentDue().length} ›</a>` : ""].join("");
    return x ? `<div class="todo">${x}</div>` : "";
  }

  /* ================= 오늘의 레슨 =================
     하루 분량: 1부 외우기(복습·실수·단어 10개씩 + 지난 단어 섞기) → 2부 만나기(읽기·듣기·문장·표현) → 3부 써 보기(퀴즈·영작·말하기·쓰기). 한 번 만든 레슨은 S.lessons[날짜]에 남아요. 단어 50개 = AI가 주제에 맞춰 고른 핵심 + 분야 단어장 */
  const LESSON_KEEP = 14;
  const LS_N = { words: 50, set: 10, core: 15, sentences: 6, expressions: 8, upgrades: 8, compose: 10, sset: 3, xset: 4, review: 40, mix: 12, miss: 30, min: 30, fix: 5, listen: 8 }; // 하루 분량 (AI 쪽 갯수는 ai.js generateLesson)
  const LS_STEPS = [["review", "🔁", "복습"], ["fix", "🩹", "실수"], ["words", "📖", "단어"], ["passage", "📰", "읽기"], ["listen", "🎧", "듣기"], ["sentences", "🧱", "문장"], ["expressions", "💎", "표현"], ["quiz", "🧩", "퀴즈"], ["compose", "🇰🇷", "영작"], ["speak", "🗣️", "말하기"], ["write", "✍️", "쓰기·토론"]];
  const LS_S = { words: 10, sentences: 3, expressions: 4, upgrades: 4, compose: 3, review: 20, again: 0, fix: 2 }; // 30분 레슨 (듣기·말하기는 빼요)
  // 세 부분으로 나눠요: 하루에 이어서 해도, 쉬었다 해도 돼요
  const LS_PARTS = [["외우기", ["review", "fix", "words"]], ["만나기", ["passage", "listen", "sentences", "expressions"]], ["써 보기", ["quiz", "compose", "speak", "write"]]];
  const partOf = (k) => LS_PARTS.findIndex(([, ks]) => ks.includes(k));
  const stepMin = (L, k) => { // 어림잡은 시간(분)
    const n = (x) => (L[x] || []).length;
    return { review: n("review") / 7, fix: n("fix") * 0.7, words: n("words") * 0.55 + n("again") / 7, passage: 4, listen: 6, sentences: n("sentences") * 1.2, expressions: (n("expressions") + n("upgrades")) * 0.4, quiz: L.short ? 3 : 4, compose: n("compose") * 1.5, speak: 8, write: L.short ? 7 : 12 }[k] || 0;
  };
  const partMin = (L, ks) => Math.max(1, Math.round(ks.reduce((a, k) => a + stepMin(L, k), 0)));
  const ORAL = ["listen", "speak"], CAN_SKIP = ["review", "fix", ...ORAL];
  const oralOn = () => S.settings.oral !== false;
  const lessonSteps = (L) => LS_STEPS.filter(([k]) => (ORAL.includes(k) ? oralOn() && !L.short : !["review", "fix", "passage", "compose"].includes(k) || (L[k] || []).length));
  // 끝낸 단계: { 단계: 1 또는 "skip" }. 예전 레슨은 순서 번호(step)로 남아 있어서 바꿔 줘요
  function didOf(L) {
    if (!L.did) { L.did = {}; ["review", "words", "sentences", "expressions", "passage", "quiz", "compose", "write"].filter((k) => !["fix", ...ORAL].includes(k) && (!["review", "passage", "compose"].includes(k) || (L[k] || []).length)).slice(0, L.step || 0).forEach((k) => (L.did[k] = 1)); }
    return L.did;
  }
  const dayWords = () => S.settings.dayWords || LS_N.words;
  const lessonDays = () => Object.keys(S.lessons).sort().reverse();
  const catOn = (n) => CATS[((Math.floor(Date.parse(dayStr()) / 864e5) + n) * 7) % CATS.length]; // 매일 다른 분야
  /* 다음 레슨 미리 만들기: 오늘 레슨을 한 단계라도 하면 뒤에서 하나 만들어 이 기기에 둬요 (쓸 때까지 남아 있어요) */
  const NEXT = "mongle-next", NEXT_TRY = "mongle-next-try";
  const nextLesson = () => { try { const n = JSON.parse(localStorage.getItem(NEXT)); return n && catById(n.cat) && n.data && n.data.words ? n : null; } catch (e) { return null; } };
  const lessonCat = () => { const n = nextLesson(); return n && n.day !== dayStr() ? catById(n.cat) : catOn(0); };
  let nextBusy = null;
  async function prepNext(force) {
    const day = dayStr(), today = S.lessons[day];
    if (nextBusy || lessonBusy || nextLesson() || !today || !(today.step || today.done) || navigator.onLine === false) return;
    const [d, n] = (localStorage.getItem(NEXT_TRY) || "").split("|"), tried = d === day ? +n : 0;
    if (!force && tried >= 3) return; // 무료 한도를 아끼려고 하루 세 번까지만 저절로 시도해요
    try { localStorage.setItem(NEXT_TRY, `${day}|${tried + 1}`); } catch (e) { return; }
    const c = catOn(1).id === today.cat ? catOn(2) : catOn(1);
    nextBusy = c; nextRefresh();
    try {
      const data = await lessonFromAI(c);
      localStorage.setItem(NEXT, JSON.stringify({ day, cat: c.id, data }));
    } catch (e) { console.warn("[next lesson]", e); if (force) toast("지금은 만들지 못했어요. 나중에 다시 해 볼게요"); }
    finally { nextBusy = null; nextRefresh(); }
  }
  function nextHtml() {
    const n = nextLesson(), c = n && catById(n.cat);
    if (n) return `⚡ 다음 레슨을 미리 만들어 뒀어요<br><b>${c.icon} ${esc(c.ko)} · ${esc(n.data.title)}</b>`;
    if (nextBusy) return `⏳ 다음 레슨(${esc(nextBusy.ko)})을 미리 만드는 중… 1~2분 걸려요. 앱을 열어 두세요.`;
    const t = S.lessons[dayStr()];
    return t && (t.step || t.done) ? `<button class="link-btn" data-prep>⚡ 다음 레슨 미리 만들기</button>` : "";
  }
  function nextRefresh() {
    $$(".ls-nx").forEach((x) => { x.innerHTML = nextHtml(); x.hidden = !x.innerHTML; });
    $$("[data-prep]").forEach((b) => (b.onclick = () => (navigator.onLine === false ? toast("인터넷이 연결되면 만들 수 있어요") : prepNext(true))));
  }
  const lessonFromAI = (c) => {
    const past = lessonDays().map((d) => S.lessons[d]);
    return AI.generateLesson({ category: c.en, avoidWords: past.flatMap((L) => L.words.map((w) => w.word)).slice(0, 160), avoidTitles: past.filter((L) => L.src === "ai").map((L) => L.title).slice(0, 20) });
  };
  const lessonDesc = (L) => `${L.short ? "⏱ 30분 · " : ""}${(L.review || []).length ? `복습 ${L.review.length + (L.again || []).length} · ` : ""}단어 ${L.words.length} · 문장 ${L.sentences.length} · 표현 ${L.expressions.length + L.upgrades.length}${(L.passage || []).length ? " · 읽기" : ""} · 퀴즈 · 영작 · 쓰기`;

  // AI 없이 쓰는 영작 문장: 반은 문장 패턴, 반은 그 분야 단어 예문
  function bankCompose(pool, n, skip = []) {
    const a = shuffle(LESSON_BANK.sentences.filter((x) => !skip.includes(x[0]))).map(([en, ko, pattern]) => ({ ko, en, hint: pattern }));
    const b = shuffle(pool.filter((v) => v.example && v.example_ko)).map((v) => ({ ko: v.example_ko, en: v.example, hint: "", keys: [{ en: v.word, ko: v.ko }] }));
    const k = Math.min(b.length, Math.floor(n / 2));
    return b.slice(0, k).concat(a.slice(0, n - k));
  }
  /* 영작: 한국어 뜻을 보고 한 문장씩 쓰고 첨삭받기 (레슨과 Writing 탭에서 같이 써요) */
  /* 저장한 문장도 3·7·16일 뒤에 다시 써 봐요. 노트 항목에 b(몇 번 했나)·d(다음 날 번호)를 적어요 */
  const sentDue = () => S.notes.filter((n) => n.s && n.why && (n.b || 0) < SRS_GAPS.length && (n.d || Math.floor(Date.parse(dayStr(new Date(n.date))) / 864e5) + SRS_GAPS[0]) <= dayNo());
  function sentDone(en, ok) {
    const n = sentDue().find((x) => x.phrase === en);
    if (!n) return; // 날짜가 안 된 문장은 연습만
    if (ok) n.b = (n.b || 0) + 1;
    n.d = dayNo() + (ok ? SRS_GAPS[n.b] || 0 : 1); n.m = Date.now(); save();
  }
  /* 레슨 영작: 오늘 배운 문장을 뜻만 보고 되살리고(6~8), 지난 레슨 문장을 다시 쓰고(2), AI가 있으면 새 문장에도 써 봐요 */
  function lessonCompose(data, day) {
    const N = LS_N.compose, take = (l, n, f) => shuffle(l || []).slice(0, n).map(f);
    const fromS = (from) => (x) => ({ ko: x.ko, en: x.en, hint: x.pattern || "", keys: x.keys, from });
    const ex = (en, tag, list, n) => take((list || []).filter((x) => x.example && koOf(x.example, x.example_ko)), n, (x) => ({ ko: koOf(x.example, x.example_ko), en: x.example, hint: en(x), keys: [{ en: en(x), ko: x.ko }], from: tag }));
    const fresh = data.src === "bank" ? [] : (data.compose || []).slice(0, 3).map((x) => Object.assign({}, x, { from: "🆕 새 문장" }));
    const days = lessonDays().filter((d) => d < day), ago = [1, 3, 7].map((n) => days.find((d) => Math.round((Date.parse(day) - Date.parse(d)) / 864e5) === n)).filter(Boolean);
    const now = new Set(data.sentences.map((x) => x.en)), old = [...new Set(ago.concat(days))].slice(0, 2).flatMap((d) => take(S.lessons[d].sentences.filter((x) => !now.has(x.en)), 1, fromS("🔁 지난 레슨 문장")));
    const out = [], have = new Set(), add = (l) => l.forEach((x) => { if (out.length < N && !have.has(x.en)) { have.add(x.en); out.push(x); } });
    const sents = take(data.sentences, 9, fromS("🧱 오늘 배운 문장")), room = N - fresh.length - old.length;
    const words = ex((x) => x.word, "📖 오늘 배운 단어", data.words.slice(0, LS_N.core), 9), phr = ex((x) => x.phrase, "💎 오늘 배운 표현", data.expressions, 9), ups = ex((x) => x.ups[0], "💎 오늘 배운 표현", data.upgrades, 9);
    // 짧은 레슨은 앞의 3개만 쓰니까 문장·단어·표현이 고루 앞에 오게
    const mine = [sents[0], words[0], phr[0], sents[1], ups[0], sents[2], words[1], ...sents.slice(3), ...words.slice(2), ...phr.slice(1), ...ups.slice(1)].filter(Boolean);
    add(mine.slice(0, Math.max(3, room))); add(old); add(fresh); add(mine);
    return out;
  }
  /* 영작 힌트: 핵심 단어(뜻)와 뼈대 → 시작 부분 → 빈칸 문장 → 문장 조각 */
  const STOP = new Set("about above after again against also although among because been before being between both could does doing down during each even every from further have having here into itself just less like many more most much must never only other over rather same should some such than that their them then there these they this those through thus under until upon very were what when where whether which while whom whose will with within without would your years people something".split(" "));
  const KEY_OF = new Map(LESSON_BANK.sentences.map((x, i) => [x[0], SENT_KEYS[i]]));
  const KEY_KO = Object.fromEntries(SENT_KEYS.flat().filter((k) => /^[a-z]+$/.test(k.en) && !/^~/.test(k.ko)).map((k) => [k.en, k.ko]).concat(Object.entries(WORD_KO)));
  function hintKeys(it, extra = []) {
    if (KEY_OF.has(it.en)) return KEY_OF.get(it.en);
    const out = (Array.isArray(it.keys) ? it.keys : []).filter((k) => k && k.en && k.ko && !/^[…~]/.test(k.en)).slice(0, 5), used = (w) => out.some((k) => norm(k.en).includes(w) || w.includes(norm(k.en)));
    const base = (w) => [w, w.replace(/ies$/, "y"), w.replace(/s$/, ""), w.replace(/e[sd]$/, ""), w.replace(/[sd]$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e"), w.replace(/(.)\1(ed|ing)$/, "$1"), w.replace(/ied$/, "y"), w.replace(/ly$/, "")];
    const dict = Object.fromEntries(extra.map((w) => [norm(w.word), w.ko]));
    const known = (w) => { const b = base(w).find((x) => dict[x] || KEY_KO[x] || PAIR_KO[x]); return b && { en: b, ko: dict[b] || KEY_KO[b] || PAIR_KO[b] }; };
    const ws = [...new Set((it.en.toLowerCase().match(/[a-z][a-z-]{3,}/g) || []))].filter((w) => !STOP.has(w));
    ws.map(known).filter(Boolean).forEach((k) => { if (out.length < 5 && !used(norm(k.en))) out.push(k); });
    ws.sort((a, b) => b.length - a.length).forEach((w) => { if (out.length < 4 && !used(w)) out.push({ en: w, ko: "" }); }); // 뜻을 모르는 단어는 영어만
    return out;
  }
  const headOf = (en) => { const w = en.split(/\s+/); return w.slice(0, Math.max(2, Math.round(w.length * 0.35))).join(" ") + " …"; };
  const gapOf = (en) => en.replace(/[A-Za-z][A-Za-z'’-]*/g, (w) => (w.length < 4 || STOP.has(w.toLowerCase()) ? w : w[0] + "_".repeat(Math.min(w.length - 1, 9))));
  function composeRun(root, { items, at = 0, src, onAt, onEnd, endLabel, words }) {
    const it = items[at], last = () => at + 1 >= items.length;
    root.innerHTML = `<div class="small muted" style="margin:0 2px 8px">${at + 1} / ${items.length} 문장</div>
      <div class="card stack">${it.from || it.retry ? `<div class="small muted">${[it.retry && "🔁 한 번 더", it.from && esc(it.from)].filter(Boolean).join(" · ")}</div>` : ""}<div class="cp-ko">${esc(it.ko)}</div>
        <div class="cp-hint"></div>
        <div class="cp-box"></div><div class="cp-out"></div></div>
      <button class="link-btn" id="cpShow" style="display:block;margin:8px auto 0">모범 답안만 보기</button>
      <div class="dock"><button class="btn btn-ghost btn-block" id="cpNext">${last() ? endLabel : "다음 문장"}</button></div>`;
    const out = $(".cp-out", root), show = $("#cpShow", root);
    // 못 쓴 문장은 이번 묶음 끝에 한 번만 더 나와요
    const again = () => { if (it.retry) return; items.push(Object.assign({}, it, { retry: 1 })); $("#cpNext", root).textContent = "다음 문장"; $("#cpNext", root).insertAdjacentHTML("beforebegin", `<p class="small muted center" style="margin:0 0 6px">🔁 이 문장은 마지막에 한 번 더 나와요</p>`); };
    const model = () => `<div class="rv-sec"><div class="sp-label">📄 모범 영작</div><div class="model">${esc(it.en)}</div><div class="row" style="margin-top:6px;gap:8px">${sayBtn(it.en, "sm")}${keepBtn(it.en, it.ko)}</div></div>`;
    const done = () => { $("#cpNext", root).classList.remove("btn-ghost"); reveal(out); }; // 답을 본 뒤에 다음 버튼을 진하게
    const box = answerBox({ placeholder: "영어로 써 보세요…", rows: 3, multiline: true, onSubmit: async (text) => {
      if (text.split(/\s+/).length < 3) return toast("문장으로 써 주세요");
      box.setDisabled(true); show.remove();
      out.innerHTML = loading("첨삭하는 중…");
      const stop = ticking(out, "첨삭하는 중…");
      try {
        const r = await AI.reviewCompose({ ko: it.ko, model: it.en, text });
        putWriting({ kind: "compose", text, result: r, prompt: it.ko, date: Date.now() });
        sentDone(it.en, !(+r.score < 7)); if (+r.score < 7) again();
        out.innerHTML = reviewHtml(r, "compose"); bindNoteBtns(out, src);
        // 한 문장 영작에서만: 고쳐 준 문장과 모범 문장도 저장할 수 있게
        [[".upgraded", r.upgraded], [".model", r.model]].forEach(([q, en]) => { if (en && $(q, out)) $(q, out).insertAdjacentHTML("afterend", `<div class="row" style="margin-top:6px">${keepBtn(en, it.ko)}</div>`); });
      } catch (err) { sentDone(it.en, true); out.innerHTML = keepForLater({ kind: "compose", text, prompt: it.ko }, it.en, err); $(".model", out).insertAdjacentHTML("afterend", `<div class="row" style="margin-top:6px">${keepBtn(it.en, it.ko)}</div>`); }
      finally { stop(); box.setDisabled(false); if (root.contains(out)) done(); }
    } });
    $(".cp-box", root).append(box.el);
    // 힌트를 누르면 쓰던 자리에 들어가요
    const put = (t) => { const ta = box.input; if (ta.disabled) return; const a = ta.selectionStart, b4 = ta.value.slice(0, a), rest = ta.value.slice(ta.selectionEnd); const add = (b4 && !/\s$/.test(b4) ? " " : "") + t + (/^\s/.test(rest) ? "" : " "); ta.value = b4 + add + rest; ta.selectionStart = ta.selectionEnd = (b4 + add).length; };
    const MORE = [["시작 부분", () => `<div class="cp-h"><b>시작</b><span class="cp-en">${esc(headOf(it.en))}</span></div>`], ["빈칸 문장", () => `<div class="cp-h"><b>빈칸</b><span class="cp-en">${esc(gapOf(it.en))}</span></div>`], ["문장 조각", () => `<div class="cp-h"><b>조각</b><span class="cp-keys">${shuffle(chunkUp(it.en)).map((c) => `<button data-put="${esc(c)}">${esc(c)}</button>`).join("")}</span></div>`]];
    let lv = S.settings.cpHard ? -1 : 0; const opened = [];
    const hints = () => {
      const ks = hintKeys(it, words), h = $(".cp-hint", root);
      h.innerHTML = `${lv < 0 ? "" : `${ks.length ? `<div class="cp-h"><b>단어</b><span class="cp-keys">${ks.map((k) => `<button data-put="${esc(k.en)}">${esc(k.en)}${k.ko ? ` <i>${esc(k.ko)}</i>` : ""}</button>`).join("")}</span></div>` : ""}${it.hint && !ks.some((k) => k.en === it.hint) ? `<div class="cp-h"><b>뼈대</b><span>${esc(it.hint)}</span></div>` : ""}`}${opened.join("")}
        <div class="row-between" style="margin-top:8px">${lv < MORE.length ? `<button class="tog" id="cpMore">💡 ${lv < 0 ? "단어·뼈대 보기" : `힌트 더: ${MORE[lv][0]}`}</button>` : "<span></span>"}<button class="link-btn" id="cpHard">${S.settings.cpHard ? "힌트 처음부터 보기" : "힌트 숨기고 시작하기"}</button></div>`;
      $$("[data-put]", h).forEach((b) => (b.onclick = () => put(b.dataset.put)));
      if ($("#cpMore", h)) $("#cpMore", h).onclick = () => { if (lv >= 0) opened.push(MORE[lv][1]()); lv++; hints(); };
      $("#cpHard", h).onclick = () => { S.settings.cpHard = !S.settings.cpHard; save(); if (S.settings.cpHard) { lv = -1; opened.length = 0; } else lv = Math.max(lv, 0); hints(); };
    };
    hints();
    show.onclick = () => { sentDone(it.en, false); again(); show.remove(); out.innerHTML = model(); done(); };
    $("#cpNext", root).onclick = () => {
      if (last()) return onEnd();
      if (onAt && !items[at + 1].retry) onAt(at + 1);
      composeRun(root, { items, at: at + 1, src, onAt, onEnd, endLabel, words }); window.scrollTo(0, 0);
    };
  }
  let compSet = null; // Writing 탭에서 풀던 영작 묶음 (다른 화면에 다녀와도 이어서)
  function composeView() {
    const head = `${back("#/write", "Writing")}<div class="page-head"><h1>🇰🇷 → 🇺🇸 심화 영작</h1><p>한국어 뜻을 보고 영어로 쓰면 AI가 첨삭해요</p></div>`;
    if (compSet) {
      view.innerHTML = `${head}<div id="cp"></div>`;
      composeRun($("#cp"), { items: compSet.items, at: compSet.at, src: "심화 영작", onAt: (n) => { compSet.at = n; }, endLabel: "마치고 새 문장 고르기", onEnd: () => { compSet = null; route(); } });
      return;
    }
    view.innerHTML = `${head}<div class="card stack"><div class="small muted">분야</div>${catSelect("cpCat", sessionStorage.getItem("mongle-cp-cat") || lessonCat().id)}<button class="btn btn-block" id="cpGo">15문장 시작하기</button><div id="cpOut"></div></div>`;
    $("#cpGo").onclick = async () => {
      const c = catById($("#cpCat").value), btn = $("#cpGo"), out = $("#cpOut");
      sessionStorage.setItem("mongle-cp-cat", c.id);
      btn.disabled = true; out.innerHTML = loading("문장을 고르는 중…");
      const stop = ticking(out, "문장을 고르는 중…");
      const avoid = S.writings.filter((w) => w.kind === "compose").slice(-20).map((w) => w.prompt);
      let items;
      try { items = await AI.composeItems({ category: c.en, avoid }); }
      catch (e) { console.warn("[compose]", e); toast("AI를 쓸 수 없어서 기본 문장을 준비했어요"); items = bankCompose((await loadVocab(c.id)).list, 15); }
      stop(); compSet = { items, at: 0 };
      if (/^#\/write\/compose/.test(location.hash)) route();
    };
  }

  // AI 없이 만드는 레슨: 앱에 들어 있는 단어·표현에서 아직 안 배운 것으로
  async function bankLesson(c) {
    const past = Object.values(S.lessons);
    const used = (f) => new Set(past.flatMap(f).map(norm));
    const fresh = (list, key, seen, n) => { const f = shuffle(list.filter((x) => !seen.has(norm(key(x))))); return (f.length >= n ? f : f.concat(shuffle(list.filter((x) => !f.includes(x))))).slice(0, n); };
    const seenW = used((L) => L.words.map((w) => w.word)), seenE = used((L) => L.expressions.map((x) => x.phrase)), seenU = used((L) => L.upgrades.map((x) => x.plain));
    const pool = (await loadVocab(c.id)).list.filter((v) => v.example);
    // 처음 보는 단어 먼저, 모자라면 자주 틀린 단어 → 덜 익힌 단어 → 익힌 단어
    const rank = (v) => { const k = norm(v.word); return !seenW.has(k) && !S.vstats[k] ? 0 : weak(k) ? 1 : mastered(k) ? 3 : 2; };
    // 글: 안 읽은 것부터, 지난 레슨에 나온 글은 뒤로. 글에 나오는 단어를 먼저 골라요
    const seenR = new Set(past.map((L) => L.rid)), late = (a) => (S.read[a.id] ? 2 : 0) + (seenR.has(a.id) ? 1 : 0);
    const read = shuffle(await loadReads(c.id)).sort((a, b) => late(a) - late(b))[0], txt = read ? textOf(read) : "";
    const inText = new Set(read ? pool.filter((v) => blankOf(txt, v.word)).map((v) => v.word) : []);
    const words = shuffle(pool).sort((a, b) => rank(a) - rank(b) || inText.has(b.word) - inText.has(a.word)).slice(0, dayWords());
    const qi = Math.floor(Math.random() * LESSON_BANK.prompts.length), [q, qKo] = LESSON_BANK.prompts[qi];
    const pats = fresh(LESSON_BANK.sentences, (x) => x[0], used((L) => L.sentences.map((x) => x.en)), LS_N.sentences);
    return {
      compose: bankCompose(pool, LS_N.compose, pats.map((x) => x[0])),
      title: read ? read.title : c.en, title_ko: read ? read.subtitle : c.ko, src: "bank", rid: read ? read.id : "", passage: read ? read.paragraphs.flat().map(([en, ko]) => ({ en, ko })) : [],
      words: mixPairs(words.map(({ word, pos, ko, example, example_ko }) => ({ word, pos, ko, example, example_ko, v: 1 }))),
      sentences: pats.map(([en, ko, pattern, explain]) => ({ en, ko, pattern, explain })),
      expressions: shuffle(PHRASES).slice(0, LS_N.expressions / 2).flatMap((g) => fresh(g.items, (x) => x[0], seenE, 2).map(([phrase, ko, example]) => ({ phrase, ko, example, example_ko: koOf(example), g: g.id }))),
      upgrades: fresh(UPGRADE.flatMap((g) => g.items), (x) => x[0], seenU, LS_N.upgrades).map(([plain, ups, ko, example]) => ({ plain, ups: ups.split(/\s*·\s*/), ko, example, example_ko: koOf(example) })),
      prompt: q.replace("{en}", c.en), prompt_ko: qKo.replace("{ko}", c.ko), model: LESSON_BANK.models[qi].replace("{en}", c.en),
    };
  }
  /* 짝꿍 표현: 단어 10개 묶음마다 2개씩 (개수는 그대로, 분야 단어 자리를 바꿔요) */
  const PAIR = new Map(PAIRS.map((p) => [p.word.toLowerCase(), p])), pairOf = (w) => PAIR.get(norm(w));
  function pickPairs(n) {
    const seen = new Set(Object.values(S.lessons).flatMap((L) => L.words.map((w) => norm(w.word))));
    const late = (p) => (weak(p.word) ? 1 : mastered(p.word) ? 4 : seen.has(norm(p.word)) ? 3 : S.vstats[norm(p.word)] ? 2 : 0);
    return shuffle(PAIRS).sort((a, b) => late(a) - late(b)).slice(0, n).map(({ word, pos, ko, example, example_ko }) => ({ word, pos, ko, example, example_ko }));
  }
  function mixPairs(words) {
    const n = dayWords(), ps = pickPairs(n / 5), out = words.filter((w) => !pairOf(w.word)).slice(0, n - ps.length);
    ps.forEach((p, i) => out.splice(Math.min(out.length, Math.floor(i / 2) * LS_N.set + 8 + (i % 2)), 0, p));
    return out;
  }
  // AI가 고른 핵심 단어 뒤에 분야 단어장을 붙여 50개로. AI가 못 만든 부분도 기본 자료로 채워요
  function fillLesson(data, b) {
    const have = new Set(data.words.map((w) => norm(w.word)));
    const out = Object.assign({}, data, { words: mixPairs(data.words.concat(b.words.filter((w) => !pairOf(w.word) && !have.has(norm(w.word))))) });
    if (!(out.compose || []).length) out.compose = b.compose;
    if (!(out.passage || []).length) Object.assign(out, { passage: b.passage, rid: b.rid, ptitle: b.title });
    if (!out.prompt) Object.assign(out, { prompt: b.prompt, prompt_ko: b.prompt_ko, model: b.model });
    return out;
  }
  /* 맞힌 단어도 다음 날, 그리고 3·7·16일 간격으로 확인 (네 번 맞히면 졸업). 틀리면 내 단어장으로 옮겨 날마다 복습해요 */
  const WORD_GAPS = [1, 3, 7, 16], SRS_GAPS = [3, 7, 16]; // 단어, 저장한 문장
  const dayNo = () => Math.floor(Date.parse(dayStr()) / 864e5);
  function trackWord(v, cat) {
    const k = v.word.toLowerCase(), e = S.srs[k], t = dayNo();
    if (S.saved[k]) delete S.srs[k];
    else if (!e) {
      const { word, pos, ko, example, example_ko } = v;
      S.srs[k] = Object.assign({ c: v.cat || cat, b: 0, d: t + WORD_GAPS[0] }, v.v || pairOf(k) ? {} : { w: { word, pos, ko, example, example_ko } });
    } else if (e.d <= t) { if (++e.b >= WORD_GAPS.length) delete S.srs[k]; else e.d = t + WORD_GAPS[e.b]; }
    save();
  }
  const srsDue = () => Object.keys(S.srs).filter((k) => S.srs[k].d <= dayNo());
  const savedDue = () => Object.values(S.saved).filter((w) => w.ko && (w.due || 0) <= Date.now());
  // 오늘 복습 max개까지: 자주 틀린 단어(30개까지) + 맞혔던 단어 확인. 30개가 안 되면 곧 나올 단어를 당겨 와요
  const learnedToday = (k) => { const L = S.lessons[dayStr()]; return !!L && L.words.some((w) => norm(w.word) === k); };
  async function reviewWords(max) {
    const miss = (w) => { const [ok, ng] = vstat(w.word); return weak(w.word) ? 1 + ng - ok / 2 : 0; };
    const mine = shuffle(savedDue()).sort((a, b) => miss(b) - miss(a)).slice(0, LS_N.miss)
      .map(({ word, pos, ko, example, example_ko, cat }) => ({ word, pos, ko, example, example_ko, cat, t: 2 }));
    srsDue().forEach((k) => { if (S.saved[k] || S.srs[k].d < dayNo() - 21) delete S.srs[k]; }); // 3주 넘게 밀린 건 놓아줘요
    const keys = shuffle(srsDue()).sort((a, b) => S.srs[a].b - S.srs[b].b || S.srs[a].d - S.srs[b].d).slice(0, max - mine.length);
    const lack = LS_N.min - mine.length - keys.length, t = dayNo();
    if (lack > 0) keys.push(...Object.keys(S.srs).filter((k) => S.srs[k].d > t && !S.saved[k] && !(S.srs[k].b === 0 && S.srs[k].d > t + 2) && !learnedToday(k)).sort((a, b) => S.srs[a].d - S.srs[b].d).slice(0, lack));
    const lists = {};
    await Promise.all([...new Set(keys.filter((k) => !S.srs[k].w).map((k) => S.srs[k].c))].filter(catById).map(async (c) => (lists[c] = (await loadVocab(c)).list)));
    const checks = keys.map((k) => {
      const e = S.srs[k], v = e.w || pairOf(k) || (lists[e.c] || []).find((x) => x.word.toLowerCase() === k);
      return v && { word: v.word, pos: v.pos, ko: v.ko, example: v.example, example_ko: v.example_ko, cat: e.c, t: e.b ? 2 : 0, ...(e.w ? {} : { v: 1 }) };
    }).filter(Boolean);
    return mine.concat(checks);
  }
  // 30분 레슨: 뒷부분을 L.rest에 접어 둬요. 늘리면 다시 붙이고, 이미 한 부분 다음부터 이어서 해요
  function shorten(L) {
    L.short = 1; L.rest = {};
    Object.entries(LS_S).forEach(([k, n]) => { const a = L[k] || []; L[k] = a.slice(0, n); L.rest[k] = a.slice(n); });
  }
  function growLesson(day) {
    const L = S.lessons[day]; if (!L || !L.short) return;
    const did = didOf(L), had = L.compose.length;
    if (did.words) L.setAt = 1;
    if (did.sentences) L.snAt = 1;
    if (did.expressions) L.exAt = 1;
    if (did.compose) L.cpAt = had;
    Object.entries(L.rest).forEach(([k, a]) => {
      L[k] = (["review", "fix"].includes(k) && did[k] ? [] : L[k] || []).concat(a);
      if (a.length) delete did[k === "upgrades" ? "expressions" : k];
    });
    delete did.quiz; delete L.score; delete L.rest; delete L.short; delete L.done;
    const n = Object.keys(did).length; L.grown = n ? 1 : 0; L.step = n ? 100 + n : 0; // 기기를 맞출 때 늘린 쪽이 이기게
    localStorage.removeItem(DRILL); save();
    if (location.hash === "#/lesson/" + day) route(); else location.hash = "#/lesson/" + day;
  }
  function putLesson(day, c, data, due) {
    const fresh = new Set(data.words.map((w) => norm(w.word)));
    const review = due.slice(0, LS_N.review), again = due.slice(LS_N.review).filter((w) => !fresh.has(norm(w.word))); // 먼저 40개, 나머지는 새 단어 문제 사이에
    Object.keys(S.lessons).forEach((d) => { if (d < day) { S.lessons[d].review = []; S.lessons[d].again = []; } }); // 지난 복습 사본은 공간만 차지해요
    data = Object.assign({ src: "ai" }, data, { sentences: data.sentences.slice(0, LS_N.sentences), expressions: data.expressions.slice(0, LS_N.expressions), upgrades: data.upgrades.slice(0, LS_N.upgrades) });
    data.compose = lessonCompose(data, day);
    S.lessons[day] = Object.assign({ review, again, fix: fixDue().slice(0, LS_N.fix).map((f) => f.id) }, data, { cat: c.id, created: Date.now(), step: 0 });
    if (S.settings.short) shorten(S.lessons[day]);
    lessonDays().slice(LESSON_KEEP).forEach((d) => delete S.lessons[d]);
    const keep = new Set(Object.values(S.lessons).map(talkKey)); // 없어진 레슨의 토론은 지워요
    Object.keys(S.discuss).forEach((k) => { if (k.startsWith("ls-") && !keep.has(k)) delete S.discuss[k]; });
    save();
  }
  let lessonBusy = null; // 만드는 중인 분야
  async function makeLesson(c, bank) {
    const day = dayStr(), run = (lessonBusy = { c });
    const ready = nextLesson(), use = !bank && ready && ready.cat === c.id;
    lessonRefresh();
    try {
      let data;
      if (!bank) {
        try { data = use ? ready.data : await lessonFromAI(c); }
        catch (e) { console.warn("[lesson]", e); if (lessonBusy === run) toast("AI를 쓸 수 없어서 기본 레슨을 준비했어요"); }
      }
      const b = await bankLesson(c);
      data = data ? fillLesson(data, b) : b;
      const review = await reviewWords(LS_N.review + Math.ceil(data.words.length / LS_N.set) * LS_N.mix);
      if (lessonBusy === run) { putLesson(day, c, data, review); if (use) localStorage.removeItem(NEXT); } // 그 사이 기본 레슨을 골랐으면 버려요
    } finally { if (lessonBusy === run) { lessonBusy = null; lessonRefresh(); } } // 버려진 요청은 화면을 건드리지 않아요
  }
  const lessonRefresh = () => { if (/^#\/lesson\/?$/.test(location.hash)) route(); };

  function lessonCard() {
    const L = S.lessons[dayStr()], c = L ? catById(L.cat) : lessonCat();
    const steps = L ? lessonSteps(L) : [];
    return `<a class="today-topic ls-card" href="#/lesson">
      <span class="sp-label">☀️ 오늘의 레슨${c ? ` · ${c.icon} ${esc(c.ko)}` : ""}</span>
      <span class="tt-q">${esc(L ? L.title : c.en)}</span>
      <span class="small" style="opacity:.75">${L ? lessonDesc(L) : "외우기 → 만나기 → 써 보기 · 나눠서 해도 돼요"}</span>
      ${L ? `<span class="ls-bar"><i style="width:${L.done ? 100 : (steps.filter(([k]) => didOf(L)[k]).length / steps.length) * 100}%"></i></span>` : ""}
      <span class="ls-go">${L && L.done ? "✓ 오늘 레슨 완료 · 다시 보기" : L && L.step ? "이어서 하기" : "시작하기"} ›</span></a>`;
  }

  // 새 단어와 지난 단어를 번갈아
  const weave = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);
  function lessonView(day, step) {
    const L = S.lessons[day || dayStr()];
    if (!L) return lessonStart();
    day = day || dayStr();
    if (step === "done") return lessonDone(L, day);
    const steps = lessonSteps(L), i = steps.findIndex(([k]) => k === step);
    if (i < 0) return lessonHome(L, day, steps);
    // 늘린 레슨은 이미 끝낸 단계를 건너뛰어요
    const following = (cur) => steps.slice(i + 1).find(([k]) => !(cur.grown && !cur.done && didOf(cur)[k]));
    const next = (how) => {
      const cur = S.lessons[day]; if (!cur) return (location.hash = "#/lesson");
      const d = didOf(cur); d[step] = how === "skip" && d[step] !== 1 ? "skip" : 1; cur.step = (cur.grown ? 100 : 0) + Object.keys(d).length;
      if (step === "passage" && cur.rid && !S.read[cur.rid]) S.read[cur.rid] = Date.now(); // 다음엔 다른 글이 나오게
      save();
      if (day === dayStr()) prepNext();
      const to = following(cur), pt = partOf(step);
      if (to && partOf(to[0]) > pt) toast(`${pt + 1}부 ${LS_PARTS[pt][0]} 끝! 쉬었다가 이어서 해도 돼요`);
      location.hash = `#/lesson/${day}/${to ? to[0] : "done"}`;
    };
    /* ‹ 이전: 확인 문제 → 단어 목록 → 앞 묶음·앞 문장 → 앞 단계. 이미 끝낸 단계에서는 '다음 ›'으로 바로 돌아올 수 있어요 */
    const POS = { words: ["setAt", Math.ceil(L.words.length / LS_N.set)], sentences: ["snAt", Math.ceil(L.sentences.length / LS_N.sset)], expressions: ["exAt", Math.ceil(Math.max(L.expressions.length, L.upgrades.length) / LS_N.xset)], compose: ["cpAt", (L.compose || []).length], listen: ["lnAt", Math.min(LS_N.listen, ((L.passage || []).length ? L.passage : L.sentences).length)] };
    let checking = false; // 단어 확인 문제를 푸는 중
    const move = (dir) => {
      const cur = S.lessons[day], pos = POS[step]; if (!cur) return (location.hash = "#/lesson");
      if (checking && dir < 0) return route();
      const at = pos ? Math.min(cur[pos[0]] || 0, pos[1] - 1) + dir : -1;
      if (pos && at >= 0 && at < pos[1]) { cur[pos[0]] = at; save(); route(); return window.scrollTo(0, 0); }
      if (dir > 0) { if (pos) cur[pos[0]] = 0; return next("skip"); } // 끝낸 기록은 그대로 둬요
      const [to] = steps[i - 1], tp = POS[to];
      if (tp) cur[tp[0]] = Math.max(0, tp[1] - 1); // 앞 단계의 마지막 부분으로
      save(); location.hash = `#/lesson/${day}/${to}`;
    };
    const nav = () => {
      const canBack = i > 0 || checking || (POS[step] && (S.lessons[day] || L)[POS[step][0]] > 0);
      if (canBack) $("#fbar .fb-x").insertAdjacentHTML("afterend", `<button class="fb-go" id="lsPrev">‹ 이전</button>`);
      if (didOf(S.lessons[day] || L)[step]) $("#fbar .fb-n").insertAdjacentHTML("afterend", `<button class="fb-go" id="lsFwd">다음 ›</button>`);
      if (canBack) $("#lsPrev").onclick = () => move(-1);
      if ($("#lsFwd")) $("#lsFwd").onclick = () => move(1);
    };
    const frame = (title, desc, body, label = "다음") => {
      view.innerHTML = `<div class="page-head"><h1>${title}</h1><p>${desc}</p></div>${body}
        ${label ? `<div class="dock"><button class="btn btn-block" id="lsNext">${label}</button></div>` : ""}`;
      focusBar("#/lesson/" + day, "레슨", (i / steps.length) * 100, `${i + 1} / ${steps.length} 단계`, "오늘의 레슨"); nav();
      if (label) $("#lsNext").onclick = () => next();
      if (CAN_SKIP.includes(step)) {
        view.insertAdjacentHTML("beforeend", `<div class="ls-skip"><button class="link-btn" id="lsPass">이 단계 건너뛰기 ›</button>${ORAL.includes(step) ? `<button class="link-btn" id="lsNoOral">앞으로 듣기·말하기 빼기</button>` : ""}</div>`);
        $("#lsPass").onclick = () => next("skip");
        if ($("#lsNoOral")) $("#lsNoOral").onclick = () => { S.settings.oral = false; toast("듣기·말하기를 뺐어요 · 레슨 첫 화면에서 다시 켤 수 있어요"); next("skip"); };
      }
    };
    const to = following(L), after = to ? `다음: ${to[1]} ${to[2]}` : "레슨 마치기";
    const src = "오늘의 레슨 " + day;
    // 문장·표현도 단어처럼: 몇 개 익히고 → 바로 확인 → 다음 묶음
    const part3 = (key, list, size) => {
      const sets = Math.max(1, Math.ceil(list.length / size)), at = Math.min(L[key] || 0, sets - 1), last = at + 1 >= sets;
      const go = () => { const cur = S.lessons[day]; if (!cur) return (location.hash = "#/lesson"); cur[key] = last ? 0 : at + 1; save(); if (last) next(); else { route(); window.scrollTo(0, 0); } };
      return { sets, at, part: list.slice(at * size, (at + 1) * size), bind(dt, items) {
        const d = drillSaved(L, day, dt); if (d) $("#lsNext").textContent = `🧩 이어서 확인하기 (${d.queue.length}개 남음)`;
        $("#lsNext").parentNode.insertAdjacentHTML("afterend", `<button class="link-btn" id="lsSkip" style="display:block;margin:4px auto 0">확인 없이 넘어가기</button>`);
        $("#lsSkip").onclick = go;
        $("#lsNext").onclick = () => { window.scrollTo(0, 0); checking = true; drill(L, day, frame, items(), { title: dt, label: last ? after : `다음 묶음 ${at + 2}/${sets}`, onEnd: go, list: () => { route(); window.scrollTo(0, 0); } }); };
      } };
    };
    if (step === "words") {
      const all = L.words.map((w) => Object.assign({ cat: L.cat }, w)), sets = Math.ceil(all.length / LS_N.set);
      const at = Math.min(L.setAt || 0, sets - 1), part = all.slice(at * LS_N.set, (at + 1) * LS_N.set), last = at + 1 >= sets;
      const per = Math.ceil((L.again || []).length / sets), old = (L.again || []).slice(at * per, (at + 1) * per);
      const go = () => {
        const cur = S.lessons[day]; if (!cur) return (location.hash = "#/lesson");
        cur.setAt = last ? 0 : at + 1; save();
        if (last) next(); else route();
      };
      const dt = `📖 단어 확인 ${at + 1}/${sets}`;
      frame(`📖 오늘의 단어 ${at + 1}/${sets}`, `${part.length}개씩 외우고 바로 확인해요. 고르기로 한 번, 직접 쓰기로 한 번 물어봐요.`, `<button class="tog" id="lsPlay" style="margin-bottom:10px">▶ 이어 듣기</button><div class="word-list" id="lsW">${part.map((w) => wordRow(w)).join("")}</div>`, (() => { const d = drillSaved(L, day, dt); return d ? `🧩 이어서 확인하기 (${d.queue.length}개 남음)` : `🧩 이 ${part.length}개 확인하기${old.length ? ` + 복습 ${old.length}개` : ""}`; })());
      $("#lsNext").parentNode.insertAdjacentHTML("afterend", `<button class="link-btn" id="lsSkip" style="display:block;margin:4px auto 0">확인 없이 넘어가기</button>`);
      bindWordRows($("#lsW"), part); bindPlayAll($("#lsPlay"), part, $("#lsW")); Speech.preload(part.flatMap((w) => [w.word, w.example]));
      $("#lsSkip").onclick = () => { part.forEach((w) => { if (!S.srs[norm(w.word)]) trackWord(w, L.cat); }); go(); };
      const label = last ? after : `다음 단어 ${at + 2}/${sets}`;
      $("#lsNext").onclick = () => { window.scrollTo(0, 0); checking = true; drill(L, day, frame, weave(shuffle(part).map((word) => ({ word, twice: 1 })), old.map((word) => ({ word, turn: word.t, rev: 1 }))), { title: dt, label, onEnd: go, list: () => { route(); window.scrollTo(0, 0); } }); };
    } else if (step === "review") {
      drill(L, day, frame, L.review.map((word) => ({ word, turn: word.t })), { title: "🔁 지난 단어 복습", label: after, onEnd: next });
    } else if (step === "fix") {
      frame("🩹 내 실수 다시 고치기", "전에 첨삭받은 문장이에요. 색칠한 부분을 바르게 고쳐 보세요.", `<div id="fx"></div>`, "");
      fixRun($("#fx"), L.fix, { onEnd: next, endLabel: after });
    } else if (step === "listen") lessonListen(L, frame, next, after);
    else if (step === "speak") {
      lessonSpeak(L, day, frame, after, src);
      $(".ls-skip").insertAdjacentHTML("afterbegin", `<button class="link-btn" id="lsTalk">💬 대신 AI와 토론하기 ›</button>`);
      $("#lsTalk").onclick = () => { setTalk(day, 1); next("skip"); };
    }
    else if (step === "sentences") {
      const p = part3("snAt", L.sentences, LS_N.sset), dt = `🧱 문장 확인 ${p.at + 1}/${p.sets}`;
      frame(`🧱 오늘의 문장 ${p.at + 1}/${p.sets}`, "뼈대를 눈여겨보고 소리 내어 읽어 보세요. 바로 순서 맞추기와 빈칸 쓰기로 확인해요.", `
        <div class="row-between" style="margin-bottom:10px"><span></span><button class="tog" id="lsHide">영어 가리기</button></div>
        <div id="lsS">${p.part.map((x, i) => `<div class="card ls-sent"><div class="ls-en">${tapWords(x.en, p.at * LS_N.sset + i)}</div><div class="ls-ko">${esc(x.ko)}</div>
          ${x.pattern ? `<div class="ls-pat">${esc(x.pattern)}</div>` : ""}${x.explain ? `<div class="small muted">${esc(x.explain)}</div>` : ""}
          <div class="row" style="gap:8px;margin-top:8px">${sayBtn(x.en, "sm")}${keepBtn(x.en, x.ko)}${x.pattern ? `<button class="mini-btn" data-note="${esc(x.pattern)}" data-why="${esc(x.en + " — " + (x.explain || x.ko))}">+ 구문 노트</button>` : ""}</div></div>`).join("")}</div>`, "🧩 바로 확인하기");
      p.bind(dt, () => shuffle(p.part).map(orderQ).concat(shuffle(p.part).map(frameQ)));
      $("#lsHide").onclick = (e) => { const on = $("#lsS").classList.toggle("hide-en"); e.currentTarget.classList.toggle("on", on); $$(".ls-en").forEach((x) => x.classList.remove("peek")); };
      $$(".ls-en").forEach((x) => (x.onclick = (e) => { if (!$("#lsS").classList.contains("hide-en")) return lessonBubble(L, L.sentences, e); x.classList.toggle("peek"); }));
      bindNoteBtns(view, src);
    } else if (step === "expressions") {
      const n = Math.max(L.expressions.length, L.upgrades.length), p = part3("exAt", Array.from({ length: n }, (_, i) => i), LS_N.xset), xs = p.part.map((i) => L.expressions[i]).filter(Boolean), us = p.part.map((i) => L.upgrades[i]).filter(Boolean), dt = `💎 표현 확인 ${p.at + 1}/${p.sets}`;
      frame(`💎 오늘의 표현 ${p.at + 1}/${p.sets}`, "예문 속에서 어떻게 쓰이는지 보고, 바로 빈칸으로 확인해요.", `
        <div class="section-title">토론 표현</div>
        <div class="card up-card">${xs.map((x) => `<div class="up-item"><div class="ph-top"><b>${esc(x.phrase)}</b><button class="mini-btn" data-note="${esc(x.phrase)}" data-why="${esc(x.ko)}">+ 노트</button></div><div class="small muted">${esc(x.ko)}</div>${x.example ? `<div class="ph-ex">${esc(x.example)} <button class="mini-btn" data-say="${esc(x.example)}">🔊</button> ${keepBtn(x.example, koOf(x.example, x.example_ko), 1)}</div>` : ""}${koOf(x.example, x.example_ko) ? `<div class="small muted">${esc(koOf(x.example, x.example_ko))}</div>` : ""}</div>`).join("")}</div>
        <div class="section-title">쉬운 말 → 고급 표현</div>
        <div class="card up-card">${us.map((x) => upItemHtml(x.plain, x.ups, x.ko || "", x.example, x.example_ko)).join("")}</div>`, "🧩 바로 확인하기");
      p.bind(dt, () => shuffle(xs.map((x) => exprQ(L, x, 1)).concat(us.map((x) => upQ(L, x, 1)))));
      bindNoteBtns(view, src);
    } else if (step === "passage") {
      const vocab = L.words.map((w) => ({ word: w.word }));
      frame("📰 " + esc(L.ptitle || L.title), L.passage.some((x) => vocab.some((v) => blankOf(x.en, v.word))) ? "오늘 배운 단어가 글 속에서 어떻게 쓰이는지 보세요. 문장을 누르면 해석이 나와요." : "오늘 분야의 글이에요. 먼저 영어로 읽고, 문장을 누르면 해석이 나와요.", `
        <div class="card ls-read">${L.passage.map((x, i) => `<div class="ls-line"><span>${markWords(x.en, vocab, i)}</span><div class="small muted ls-lko">${esc(x.ko || "")}<div class="row" style="gap:6px;margin-top:6px">${keepBtn(x.en, x.ko)}<button class="mini-btn" data-say="${esc(x.en)}">🔊</button></div></div></div>`).join("")}</div>
        <p class="small muted" style="margin:8px 2px 0">💡 해석을 연 문장에서 단어를 누르면 뜻을 보고 저장할 수 있어요.</p>
        <div class="row" style="gap:8px;margin-top:12px">${sayBtn(L.passage.map((x) => x.en).join(" "))}<button class="tog" id="lsKo">전체 해석</button></div>`, after);
      $$(".ls-line").forEach((x) => (x.onclick = (e) => { if (e.target.closest("button")) return; if (x.classList.contains("open") && lessonBubble(L, L.passage, e)) return; x.classList.toggle("open"); }));
      $("#lsKo").onclick = (e) => { const on = e.currentTarget.classList.toggle("on"); $$(".ls-line").forEach((x) => x.classList.toggle("open", on)); };
    } else if (step === "quiz") lessonQuiz(L, day, frame, next, after);
    else if (step === "compose") {
      frame("🇰🇷 → 🇺🇸 심화 영작", "오늘 배운 문장부터 뜻만 보고 써 봐요. 막히면 💡 힌트를 하나씩 열어 보세요.", `<div id="cp"></div>`, "");
      composeRun($("#cp"), { items: L.compose.slice(), words: L.words, at: Math.min(L.cpAt || 0, L.compose.length - 1), src, onAt: (n) => { const cur = S.lessons[day]; if (cur) { cur.cpAt = n; save(); } }, onEnd: () => { const cur = S.lessons[day]; if (cur) cur.cpAt = 0; next(); }, endLabel: after });
    } else {
      const talk = L.talk == null ? S.settings.talk : L.talk;
      (talk ? lessonTalk : lessonWrite)(L, day, frame, next, src);
      $(".page-head").insertAdjacentHTML("afterend", `<div class="pill-group" id="lsMode" style="margin-bottom:12px"><button data-m="0" class="${talk ? "" : "on"}">✍️ 글로 쓰기</button><button data-m="1" class="${talk ? "on" : ""}">💬 AI와 토론</button></div>`);
      $$("#lsMode button").forEach((b) => (b.onclick = () => { setTalk(day, +b.dataset.m); route(); }));
    }
  }
  function setTalk(day, on) { S.settings.talk = on; const L = S.lessons[day]; if (L) L.talk = on; save(); }
  /* 오늘 주제로 AI와 토론: 배운 말을 대화에서 써 봐요. 고친 부분은 마칠 때 첨삭 기록 → 내 실수 노트로 가요 */
  const talkKey = (L) => "ls-" + L.created;
  function lessonTalk(L, day, frame, next) {
    const target = lessonTarget(L), id = talkKey(L);
    if (!S.discuss[id]) {
      const g = { reply: `Let's talk about today's topic. ${L.prompt} Tell me where you stand, and give me one reason.`, reply_ko: `오늘 주제로 이야기해 봐요. ${L.prompt_ko || ""} 어떤 입장인지, 이유 하나와 함께 말해 주세요.` };
      S.discuss[id] = { history: [AI.userEntry("[START]"), AI.modelEntry(Object.assign({ has_errors: false, corrected: "", corrections: [], upgrade: "", upgrade_note: "", tip: "", role: "" }, g))], ui: [{ kind: "bot", en: g.reply, ko: g.reply_ko }] };
      save();
    }
    const c = S.discuss[id], mine = () => c.ui.filter((m) => m.kind === "me"), text = ((L.passage || []).length ? L.passage : L.sentences).map((x) => x.en).join(" ");
    frame("💬 오늘 주제로 토론", "배운 표현을 넣어 5번쯤 주고받아 보세요. 마이크로 말해도 되고, 막히면 한국어로 써도 돼요.", `
      <div class="ls-chips clip" id="tkT">${target.map((t) => `<span>${esc(t)}</span>`).join("")}${target.length > 10 ? `<button class="link-btn" id="tkMore">+${target.length - 10}개 더</button>` : ""}</div>
      <div class="chat-wrap" id="cw" style="margin-top:12px"></div>`, "");
    if ($("#tkMore")) $("#tkMore").onclick = (e) => { $("#tkT").classList.remove("clip"); e.currentTarget.remove(); };
    const used = () => { const t = mine().map((m) => m.text).join("\n"); return target.map((x) => !!blankOf(t, x.replace(/[….,]+/g, " ").trim())); };
    const draw = () => {
      if (!$("#tkEnd")) return;
      const u = used(), n = mine().length; $$("#tkT span").forEach((s, k) => s.classList.toggle("on", u[k]));
      $("#tkEnd").innerHTML = `<span class="small muted">내 답 ${n}번 · 오늘 표현 ${u.filter(Boolean).length}개 썼어요</span><button class="btn btn-sm ${n < 3 ? "btn-ghost" : ""}" id="tkGo">토론 마치기</button>`;
      $("#tkGo").onclick = () => {
        if (!n) return toast("한 번은 답해 보세요. 어려우면 위에서 '글로 쓰기'로 바꿀 수 있어요");
        logTalk(); next();
      };
    };
    // 토론에서 고친 부분을 첨삭 기록 하나로 남겨요 (이어서 더 하면 바꿔 써요)
    const logTalk = () => {
      const ms = mine(); if (c.logN === ms.length) return;
      const en = ms.filter((m) => !/[가-힣]/.test(m.text)), fb = en.map((m) => m.fb).filter(Boolean);
      if (c.logged) { forget("wr", c.logged); S.writings = S.writings.filter((w) => w.date !== c.logged); }
      c.logged = Date.now(); c.logN = ms.length;
      putWriting({ kind: "talk", text: ms.map((m) => m.text).join("\n"), prompt: L.prompt, date: c.logged, result: { overall: `AI와 ${ms.length}번 주고받으며 오늘 표현을 ${used().filter(Boolean).length}개 썼어요.`, corrections: fb.flatMap((f) => f.corrections || []), upgrade_notes: fb.filter((f) => f.upgrade).slice(-5).map((f) => ({ phrase: f.upgrade, why: f.upgrade_note || "" })) } });
    };
    mountChat({
      root: $("#cw"), c, who: () => "Discussion partner",
      send: async (history) => { const r = await AI.discuss({ history, article: { title: L.title, genre: "today's lesson", text, question: L.prompt, target } }); setTimeout(draw, 0); return r; },
    });
    $(".chat-input", $("#cw")).insertAdjacentHTML("beforebegin", `<div class="row-between" id="tkEnd" style="margin:10px 0"></div>`);
    draw();
    if (!mine().length) requestAnimationFrame(() => window.scrollTo(0, 0)); // 처음엔 안내부터 보이게
  }
  // 문장 속 오늘의 단어 표시 (변화형 포함)
  // 누르면 뜻이 나오는 단어들. lessonBubble은 레슨 문장을 읽기 글처럼 다뤄서 같은 말풍선을 써요
  const wordSpans = (t) => (t.match(/[A-Za-z0-9][A-Za-z0-9'’\-]*|[^A-Za-z0-9]+/g) || []).map((x) => (/^[A-Za-z0-9]/.test(x) ? `<span class="w">${esc(x)}</span>` : esc(x))).join("");
  const tapWords = (t, i) => `<span class="sent" data-s="${i}">${wordSpans(t)}</span>`;
  function lessonBubble(L, list, e) {
    const w = e.target.closest(".w"), s = w && w.closest(".sent");
    if (!s) return false;
    showBubble({ id: "lesson-" + norm(L.title), title: L.title, cat: L.cat, lite: 1, words: L.words, paragraphs: [list.map((x) => [x.en, x.ko || ""])] }, w.textContent, +s.dataset.s, w, null);
    return true;
  }
  function markWords(text, vocab, i) {
    const hits = vocab.map((v) => { const b = blankOf(text, v.word); return b && { s: b.text.indexOf("_____"), n: b.answer.length }; }).filter(Boolean).sort((a, b) => a.s - b.s);
    let out = "", at = 0;
    hits.forEach((h) => { if (h.s < at) return; out += wordSpans(text.slice(at, h.s)) + `<mark>${wordSpans(text.slice(h.s, h.s + h.n))}</mark>`; at = h.s + h.n; });
    return `<span class="sent" data-s="${i}">${out + wordSpans(text.slice(at))}</span>`;
  }

  const catSelect = (id, cur) => `<select class="input" id="${id}" aria-label="분야">${CATS.map((c) => `<option value="${c.id}" ${c.id === cur ? "selected" : ""}>${c.icon} ${esc(c.ko)}</option>`).join("")}</select>`;
  function pastLessons(except) {
    const days = lessonDays().filter((d) => d !== except && d !== dayStr());
    return days.length ? `<div class="section-title">지난 레슨 <small>${days.length}개</small></div><div class="hist-list">${days.map((d) => `<a class="hist" href="#/lesson/${d}"><span class="h-kind">${d.slice(5).replace("-", "/")}</span><span class="h-txt">${esc(S.lessons[d].title)}</span><span class="small muted">${S.lessons[d].done ? "✓ 완료" : "진행 중"}</span></a>`).join("")}</div>` : "";
  }
  // 하루 단어 수 · 듣기/말하기 넣고 빼기
  function lessonOpts() {
    const due = savedDue().length + srsDue().length;
    return `<div class="small muted">하루 분량 (새 단어 수)</div><div class="pill-group" id="lsNum">${[10, 20, 30, 50].map((n) => `<button data-n="${n}" class="${(S.settings.short ? 10 : dayWords()) === n ? "on" : ""}">${n === 10 ? "⏱ 30분 (10개)" : n + "개"}</button>`).join("")}</div>
      ${due > 150 ? `<div class="notice">복습할 단어가 ${due}개 쌓였어요. 오늘은 새 단어를 줄여도 좋아요.</div>` : ""}${oralHtml()}`;
  }
  const oralHtml = () => `<label class="row ls-oral"><input type="checkbox" id="lsOral" ${oralOn() ? "checked" : ""} /> 🎧 듣기 · 🗣️ 말하기 넣기 <span class="small muted">(30분은 제외)</span></label>`;
  function bindLessonOpts(redraw) {
    $$("#lsNum button").forEach((b) => (b.onclick = () => { const n = +b.dataset.n; S.settings.short = n === 10; if (n > 10) S.settings.dayWords = n; save(); $$("#lsNum button").forEach((x) => x.classList.toggle("on", x === b)); }));
    $$("#lsOral").forEach((x) => (x.onchange = () => { S.settings.oral = x.checked; save(); if (redraw) route(); }));
  }
  function lessonStart() {
    const head = `${back("#/", "홈")}<div class="page-head"><h1>☀️ 오늘의 레슨</h1><p>한 주제로 단어부터 토론까지 · 3부로 나눠서 해도 돼요 · 짧게는 30분</p></div>`;
    if (lessonBusy) {
      const c = lessonBusy.c;
      view.innerHTML = `${head}<div id="lsLoad">${loading("오늘의 레슨을 만드는 중…")}</div><button class="btn btn-ghost btn-block" id="lsBank" style="margin-top:12px">기다리지 않고 기본 레슨으로 시작</button>`;
      onCleanup(ticking($("#lsLoad"), `${c.ko} 레슨을 만드는 중… (보통 20~60초)`));
      $("#lsBank").onclick = () => makeLesson(c, true);
      return;
    }
    view.innerHTML = `${head}
      <div class="card stack">
        <div class="small muted">오늘의 분야 (바꿔도 돼요)</div>
        ${catSelect("lsCat", lessonCat().id)}
        ${lessonOpts()}
        <div class="notice" id="lsReady" hidden></div>
        <button class="btn btn-block" id="lsGo">레슨 시작하기</button>
      </div>${pastLessons()}`;
    bindLessonOpts();
    const rd = nextLesson(), showReady = () => { const on = rd && rd.cat === $("#lsCat").value; $("#lsReady").hidden = !on; if (on) $("#lsReady").innerHTML = `⚡ 미리 만들어 둔 레슨이 바로 열려요<br><b>${esc(rd.data.title)}</b>`; };
    $("#lsCat").onchange = showReady; showReady();
    $("#lsGo").onclick = () => makeLesson(catById($("#lsCat").value));
  }
  const stepInfo = (L, k) => ({
    review: () => `지난 단어 ${(L.review || []).length}개`, fix: () => `틀렸던 문장 ${(L.fix || []).length}개`,
    words: () => `${L.words.length}개${(L.again || []).length ? ` + 복습 ${L.again.length}개` : ""}${L.setAt ? ` · ${L.setAt + 1}번째 세트` : ""}`, sentences: () => `고급 구문 ${L.sentences.length}개`,
    expressions: () => `${L.expressions.length + L.upgrades.length}개`, passage: () => `${L.passage.length}문장 글`,
    listen: () => "섀도잉 · 받아쓰기", quiz: () => "오늘 배운 것 확인", compose: () => `한국어 → 영어 ${(L.compose || []).length}문장${L.cpAt ? ` · ${L.cpAt + 1}번째` : ""}`,
    speak: () => "2분 · 1분 30초 · 1분", write: () => "글로 답하거나 AI와 토론",
  }[k] || (() => ""))();
  function lessonHome(L, day, steps) {
    const c = catById(L.cat), did = didOf(L), at = Math.max(0, steps.findIndex(([k]) => !did[k])), today = day === dayStr(), canShort = !L.step && !L.setAt && !L.done && !(localStorage[DRILL] || "").includes(`"${day}|${L.created}|`);
    if (today && lessonBusy) return lessonStart();
    view.innerHTML = `${back("#/", "홈")}
      <div class="page-head"><p>${today ? "☀️ 오늘의 레슨" : "🗓 " + day}${c ? ` · ${c.icon} ${esc(c.ko)}` : ""}</p><h1>${esc(L.title)}</h1><p>${esc(L.title_ko || "")}</p></div>
      ${LS_PARTS.map(([name, ks], pi) => { const mine = steps.filter(([k]) => ks.includes(k)); return mine.length ? `<div class="section-title ls-part">${pi + 1}부 ${name} <small>${L.done || mine.every(([k]) => did[k]) ? "✓ 끝" : `약 ${partMin(L, mine.map(([k]) => k))}분`}</small></div><div class="tf-types">${mine.map(([k, ic, n]) => `<a class="tf-type ls-step${did[k] || L.done ? " ok" : k === steps[at][0] ? " now" : ""}" href="#/lesson/${day}/${k}"><span class="tf-ico">${ic}</span><span><b>${n}</b><span class="small muted">${stepInfo(L, k)}</span></span><span class="small muted">${did[k] === "skip" ? "건너뜀" : L.done || did[k] ? "✓" + (k === "quiz" && L.score ? ` ${L.score[0]}/${L.score[1]}` : "") : ""}</span><span class="ic-arrow">›</span></a>`).join("")}</div>` : ""; }).join("")}
      <div class="dock"><a class="btn btn-block" href="#/lesson/${day}/${L.done ? steps[0][0] : steps[at][0]}">${L.done ? "처음부터 다시 보기" : L.step ? "이어서 하기" : "시작하기"}</a></div>
      ${L.short ? `<button class="btn btn-ghost btn-block" id="lsGrow" style="margin-top:10px">➕ 전체 레슨으로 늘리기</button>` : canShort ? `<button class="btn btn-ghost btn-block" id="lsShort" style="margin-top:10px">⏱ 오늘은 30분만 하기</button>` : ""}
      ${L.short ? "" : `<div style="margin-top:14px">${oralHtml()}</div>`}
      ${today ? `<div class="notice ls-nx" hidden></div>` : ""}
      ${today ? `<details class="hint-box" style="margin-top:14px"><summary>🔄 새 레슨 만들기 (분야·단어 수 바꾸기)</summary><div class="stack" style="margin-top:8px">${catSelect("lsCat", L.cat)}${lessonOpts().replace(oralHtml(), "")}<button class="btn btn-ghost btn-block" id="lsNew">✨ 새로 만들기</button><p class="small muted">지금 레슨은 새 레슨으로 바뀌어요.</p></div></details>` : ""}
      ${pastLessons(day)}`;
    bindLessonOpts(true); nextRefresh();
    if ($("#lsGrow")) $("#lsGrow").onclick = () => growLesson(day);
    if ($("#lsShort")) $("#lsShort").onclick = () => { shorten(L); save(); route(); window.scrollTo(0, 0); };
    if (today) $("#lsNew").onclick = () => {
      if (L.step && !confirm("오늘 하던 레슨이 새 레슨으로 바뀌어요. 계속할까요?")) return;
      const c2 = catById($("#lsCat").value);
      if (location.hash !== "#/lesson") history.replaceState(null, "", "#/lesson");
      makeLesson(c2);
    };
  }

  // 단어 문제: 다시 나올 때마다 묻는 방식을 바꿔요 (빈칸 고르기 → 뜻 보고 고르기 → 직접 쓰기 → 단어 보고 뜻 → 직접 쓰기…)
  const four = (right, others) => shuffle([right, ...shuffle([...new Set(others)].filter((x) => x && norm(x) !== norm(right))).slice(0, 3)]);
  const sameWord = (t, v) => { const c = (x) => x.toLowerCase().replace(/[^a-z]/g, ""), bl = blankOf(v.example, v.word); return c(t) === c(v.word) || !!(bl && c(t) === c(bl.answer)); };
  // 한 글자만 다르면 철자 실수로 보고 한 번 더 기회를 줘요
  function oneOff(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    if (a.length < b.length) [a, b] = [b, a];
    if (b.length < 5 || a.length - b.length > 1) return false;
    let i = 0; while (i < b.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(a.length === b.length ? i + 1 : i) || (a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  function wordQ(v, pool, turn) {
    const pr = pairOf(v.word);
    if (pr) { // 짝꿍 표현: 함께 쓰는 단어 하나만 비워요
      const text = pr.example.replace(new RegExp(pr.word, "i"), (m) => m.replace(new RegExp("\\b" + pr.gap + "\\b", "i"), "_____"));
      const type = turn > 1 && turn % 2 === 0, base = { gl: PAIR_KO, info: pr.ko, ex: pr.example, exKo: pr.example_ko, say: pr.example, show: pr.word, right: pr.gap };
      const html = `<div class="q-sent">${esc(text)}</div><div class="center small muted" style="margin-top:6px">${esc(pr.ko)}</div>`;
      return type ? { ...base, type: { word: pr.gap }, label: "🤝 짝꿍 단어를 직접 써 보세요", html: html + `<div class="center q-hint">${esc(pr.gap.replace(/[A-Za-z]/g, (ch, k) => (k ? "_" : ch)).split("").join(" "))}</div>` }
        : { ...base, label: "🤝 함께 쓰는 짝꿍 단어는?", html, opts: shuffle([pr.gap, ...pr.wrong]) };
    }
    const bl = blankOf(v.example, v.word), way = turn < 2 ? (turn || !bl ? "ko" : "blank") : turn % 2 ? "en" : "type", info = v.ko, ex = v.example || "", exKo = koOf(v.example, v.example_ko), say = v.example || v.word;
    if (way === "en") return { gl: Object.fromEntries(pool.map((x) => [x.ko, x.word])), label: "이 단어의 뜻은?", html: `<div class="q-word">${esc(v.word)}</div>`, right: v.ko, show: v.word, opts: four(v.ko, pool.map((x) => x.ko)), info, ex, exKo, say };
    if (way === "type") return { type: v, label: "뜻에 맞는 단어를 직접 써 보세요", html: `<div class="q-word ko">${esc(v.ko)}</div>${bl ? `<div class="q-sent small">${esc(bl.text)}</div>` : ""}<div class="center q-hint">${esc(v.word.replace(/[A-Za-z]/g, (ch, k) => (k ? "_" : ch)).split("").join(" "))}</div>`, right: v.word, info, ex, exKo, say };
    return { gl: Object.fromEntries(pool.concat(v).map((x) => [x.word, x.ko])), label: way === "blank" ? "빈칸에 알맞은 단어는?" : "이 뜻의 단어는?", html: way === "blank" ? `<div class="q-sent">${esc(bl.text)}</div><div class="center small muted" style="margin-top:6px">${esc(v.example_ko || v.ko)}</div>` : `<div class="q-word ko">${esc(v.ko)}</div>`,
      right: v.word, opts: four(v.word, pool.map((x) => x.word)), info, ex, exKo, say };
  }
  /* 헷갈리는 문법 섞어 풀기: 첨삭에서 자주 틀린 유형을 더 많이, 같은 유형이 잇달아 나오지 않게 */
  const GTYPES = [...new Set(GRAMMAR.map((g) => g.type))];
  const GRE = [["가정법", /가정법|가정하/], ["관사", /관사|\bthe\b.*붙|a\/an/], ["시제", /시제|완료|과거형|현재형|진행형/], ["전치사", /전치사/], ["수 일치", /수 ?일치|단수|복수|셀 수|불가산|가산/], ["관계사", /관계(대명|부)?사|관계절/], ["동사 형태", /부정사|동명사|분사|동사원형/], ["연결어", /접속사|연결어|접속부사/]];
  // 예전 첨삭은 유형이 '문법' 하나라서 이유를 보고 나눠요
  function gramType(x) {
    if (GTYPES.includes(x.type)) return x.type;
    const hit = /문법/.test(x.type || "") && GRE.find(([, re]) => re.test(x.reason || ""));
    return hit ? hit[0] : x.type || "기타";
  }
  function gramPick(n) {
    const w = {}; GTYPES.forEach((t) => (w[t] = 1));
    fixItems().forEach((f) => { const t = gramType(f.x); if (w[t]) w[t] += 1; });
    GRAMMAR.forEach((g) => { if (weak(g.id)) w[g.type] += 0.5; });
    const late = (g) => (weak(g.id) ? 0 : !S.vstats[g.id] ? 1 : mastered(g.id) ? 3 : 2);
    const by = {}; GTYPES.forEach((t) => (by[t] = shuffle(GRAMMAR.filter((g) => g.type === t)).sort((a, b) => late(a) - late(b))));
    const out = []; let last = "";
    while (out.length < n) {
      const ts = GTYPES.filter((t) => t !== last && by[t].length);
      let r = Math.random() * ts.reduce((s, t) => s + Math.min(w[t], 5), 0);
      last = ts.find((t) => (r -= Math.min(w[t], 5)) < 0) || ts[0];
      out.push(by[last].shift());
    }
    return out;
  }
  const gramQ = (g) => { const full = g.q.replace("___ ", g.right === "∅" ? "" : g.right + " ").replace("___", g.right).replace(/^./, (c) => c.toUpperCase()); return { g: g.id, label: `🔀 ${g.type} · 빈칸에 알맞은 것은?`, html: `<div class="q-sent">${esc(g.q.replace("___", "_____"))}</div>${g.right === "∅" || g.wrong.includes("∅") ? `<div class="center small muted" style="margin-top:6px">∅ = 아무것도 안 써요</div>` : ""}`, right: g.right, show: full, opts: shuffle([g.right, ...g.wrong]), info: g.why, exKo: koOf(full), say: full }; };
  function mixView() {
    const frame = (title, desc, body, label) => {
      view.innerHTML = `<div class="page-head"><h1>${title}</h1><p>${desc}</p></div>${body}${label ? `<div class="dock"><button class="btn btn-block" id="lsNext">${label}</button></div>` : ""}`;
      focusBar("#/write/mistakes", "내 실수 노트", (Math.min(parseInt(desc) || 0, 12) / 12) * 100, "");
    };
    const start = () => drill({ words: [], created: 0 }, "mix", frame, gramPick(12).map(gramQ), { title: "🔀 문법 섞어 풀기", label: "마치기", onEnd: () => { studied(); location.hash = "#/write/mistakes"; }, again: start });
    start();
  }
  const moreOf = (L, k) => L[k].concat((L.rest || {})[k] || []);
  const orderQ = (x) => ({ label: "순서대로 눌러 문장을 완성하세요", html: `<div class="q-sent" style="font-family:inherit">${esc(x.ko)}</div>`, order: chunkUp(x.en), right: x.en, info: x.pattern || "", say: x.en });
  // 문장의 뼈대가 되는 단어 하나를 직접 쓰기
  function frameQ(x) {
    const ws = x.en.match(/[A-Za-z][a-z'’]+/g) || [], pat = new Set(((x.pattern || "").toLowerCase().match(/[a-z]{3,}/g)) || []);
    const long = (l) => l.slice().sort((a, b) => b.length - a.length)[0], w = long(ws.filter((y) => pat.has(y.toLowerCase()) && y.length > 3)) || long(ws) || "";
    const hint = w.split("").map((c, i) => (i ? "_" : c)).join(" ");
    return { type: { word: w }, label: "뼈대 단어를 직접 써 보세요", html: `<div class="q-sent">${esc(x.en.replace(new RegExp("\\b" + w + "\\b"), "_____"))}</div><div class="center small muted" style="margin-top:6px">${esc(x.ko)}</div><div class="center q-hint">${esc(hint)}</div>`, right: w, show: w, info: x.pattern || "", ex: x.en, say: x.en };
  }
  // use = 1이면 예문 빈칸, 아니면 뜻(쉬운 말)만 보고 고르기
  const useHtml = (ex, ko, phrase) => { const core = String(phrase).replace(/^[\s….,]+|[\s….,]+$/g, ""), i = core.length > 2 ? ex.toLowerCase().indexOf(core.toLowerCase()) : -1; const bl = i >= 0 ? { text: ex.slice(0, i) + "_____" + ex.slice(i + core.length) } : /…/.test(core) ? null : blankOf(ex, core); return bl && `<div class="q-sent">${esc(bl.text)}</div><div class="center small muted" style="margin-top:6px">${esc(ko)}</div>`; };
  function exprQ(L, x, use) {
    const all = moreOf(L, "expressions"), exKo = koOf(x.example, x.example_ko), u = use && x.example && useHtml(x.example, exKo, x.phrase);
    return { gl: Object.fromEntries(all.map((y) => [y.phrase, y.ko])), label: u ? "빈칸에 어울리는 표현은?" : "이 뜻의 표현은?", html: u || `<div class="q-word ko">${esc(x.ko)}</div>`, right: x.phrase, opts: four(x.phrase, all.filter((y) => u || !x.g || y.g !== x.g).map((y) => y.phrase)), info: x.ko || "", ex: x.example || "", exKo, say: x.example || x.phrase };
  }
  function upQ(L, x, use) {
    const all = moreOf(L, "upgrades"), exKo = koOf(x.example, x.example_ko), u = use && x.example && useHtml(x.example, exKo, x.ups[0]);
    return { gl: Object.fromEntries(all.map((y) => [y.ups[0], (y.ko || y.plain).split(/ [—–-] |[.;]/)[0]])), label: u ? `'${esc(x.plain)}'을(를) 고급스럽게 쓰면?` : "더 고급스럽게 바꾸면?", html: u || `<div class="q-word">${esc(x.plain)}</div>`, right: x.ups[0], opts: four(x.ups[0], all.map((y) => y.ups[0])), info: x.ko || "", ex: x.example || "", exKo, say: x.example || x.ups[0] };
  }
  function lessonQuiz(L, day, frame, next, after) {
    const miss = L.miss || {}, qs = [], [nw, ng, ne, nu, ns] = L.short ? [5, 2, 2, 2, 1] : [8, 5, 2, 2, 1]; // 단계마다 확인하니까 마지막은 18문제, 짧은 레슨은 12문제
    // 오늘 틀린 단어를 먼저 넣고 나머지를 채워요
    shuffle(L.words).sort((a, b) => (miss[norm(b.word)] || 0) - (miss[norm(a.word)] || 0)).slice(0, nw).forEach((word, n) => qs.push({ word, turn: miss[norm(word.word)] || n % 2 ? 2 : 1 })); // 틀렸던 단어는 꼭 직접 쓰기
    gramPick(ng).forEach((g) => qs.push(gramQ(g)));
    shuffle(L.expressions).slice(0, ne).forEach((x) => qs.push(exprQ(L, x)));
    shuffle(L.upgrades).slice(0, nu).forEach((x) => qs.push(upQ(L, x)));
    shuffle(L.sentences).slice(0, ns).forEach((x) => qs.push(orderQ(x)));
    drill(L, day, frame, qs, { title: "🧩 확인 퀴즈", label: after, onEnd: next, onScore: (sc, n) => { const cur = S.lessons[day]; if (cur) { cur.score = [sc, n]; save(); } }, again: () => lessonQuiz(L, day, frame, next, after) });
  }
  /* 문제 풀기: 틀린 문제는 3문제 뒤, 맞히면 6문제 뒤에 한 번 더 (두 번 맞혀야 통과). 점수와 기록은 첫 답만 */
  // 풀다 나가도 이어서: 남은 문제를 이 기기에 적어 둬요 (한 번에 하나)
  const DRILL = "mongle-drill", drillKey = (L, day, title) => `${day}|${L.created}|${title}`;
  function drillSaved(L, day, title) { try { const d = JSON.parse(localStorage[DRILL]); return d.key === drillKey(L, day, title) ? d : null; } catch (e) { return null; } }
  let drillPast = { key: "", list: [] }; // 단어 목록에 다녀와도 이전 문제가 남아 있게
  function drill(L, day, frame, items, { title, label, onEnd, onScore, again, list }) {
    const old = drillSaved(L, day, title), key = drillKey(L, day, title);
    if (!old || drillPast.key !== key) drillPast = { key, list: [] };
    const hist = drillPast.list;
    const queue = old ? old.queue : items.map((it, n) => ({ n, it, need: 0, first: true, turn: it.turn || 0 })), total = old ? old.total : items.length;
    const pool = L.words.concat(L.review || [], L.again || []);
    let score = old ? old.score : 0, done = old ? old.done : 0;
    const missed = new Set(old ? old.missed : []);
    const keep = () => { if (day === "mix") return; try { localStorage[DRILL] = JSON.stringify({ key: drillKey(L, day, title), queue, total, score, done, missed: [...missed] }); } catch (e) {} };
    const show = () => {
      Speech.stop();
      if (!queue.length) {
        if (day !== "mix") localStorage.removeItem(DRILL); // 섞어 풀기는 레슨에서 풀던 문제를 덮지 않게 저장하지 않아요
        if (onScore) onScore(score, total);
        const pct = score / total;
        frame(title, missed.size ? `틀린 ${missed.size}문제도 다시 풀어서 다 맞혔어요.` : "한 번에 다 맞혔어요!", `<div class="card center"><div style="font-size:44px">${pct >= 0.9 ? "🏆" : pct >= 0.7 ? "✨" : "💪"}</div><div class="score-big">${score} / ${total}</div><div class="small muted">첫 번째 답 기준</div>${again ? `<button class="btn btn-ghost btn-sm" id="lsAgain" style="margin-top:12px">다시 풀기</button>` : ""}</div>`, label);
        $("#lsNext").onclick = () => onEnd();
        if (again) $("#lsAgain").onclick = again;
        bindPast(hist);
        return;
      }
      const slot = queue.shift(), q = slot.it.word ? wordQ(slot.it.word, pool, slot.turn) : slot.it;
      const back2 = queue.filter((x) => !x.first).length + (slot.first ? 0 : 1);
      frame(title, `${Math.min(done + (slot.first ? 1 : 0), total)} / ${total} · 맞힘 ${score}${back2 ? ` · 🔁 다시 볼 문제 ${back2}` : ""}`, `<div class="quiz-card">${quizTop((slot.first ? (slot.it.rev ? "↩️ 지난 단어 · " : "") : slot.typed && !missed.has(slot.n) ? "✍️ 이번엔 직접 · " : "🔁 다시 · ") + q.label, `맞힘 ${score}${back2 ? ` · 🔁 ${back2}` : ""}`)}${q.html}</div>
        ${q.type ? `<div class="answer-box spell"><input id="sp" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="영어로 입력" /><button class="send-btn" id="spGo" aria-label="확인">${ICON.send}</button></div><button class="link-btn" id="giveup" style="margin-top:10px">모르겠어요</button>` : q.order ? `<div class="ls-built" id="lsBuilt"></div><div class="ls-chunks" id="lsCh"></div>` : `<div class="choices ${/[가-힣]/.test(q.right) ? "" : "en"}">${q.opts.map((o) => `<button data-w="${esc(o)}">${esc(o)}</button>`).join("")}</div>`}<div id="fb" class="fb" aria-live="polite"></div>`, "");
      // 문제 화면에서는 레슨 단계 대신 지금 몇 번째 문제인지 보여 줘요 (큰 제목은 화면 읽기용으로만 남겨요)
      const at = Math.min(done + (slot.first ? 1 : 0), total);
      $("#fbar .fb-title").textContent = title; $("#fbar .fb-n").textContent = `${at} / ${total}`;
      $("#fbar .prog i").style.width = (done / total) * 100 + "%"; $("#fbar .prog").setAttribute("aria-valuenow", Math.round((done / total) * 100));
      bindPast(hist);
      if (list) { $("#fb").insertAdjacentHTML("beforebegin", `<button class="link-btn" id="qList" style="display:block;margin:12px auto 0">📖 배운 내용 다시 보기</button>`); $("#qList").onclick = list; }
      const answer = (ok) => {
        const w = slot.it.word;
        if (slot.first) { done++; if (ok) score++; if (w) { recordWord(Object.assign({ cat: L.cat }, w), ok); trackWord(w, L.cat); } if (slot.it.g) { const s = S.vstats[slot.it.g] || [0, 0]; s[ok ? 0 : 1]++; S.vstats[slot.it.g] = s; save(); } }
        if (!ok) {
          missed.add(slot.n); slot.need = 2;
          const cur = S.lessons[day];
          if (w && cur) { cur.miss = cur.miss || {}; cur.miss[norm(w.word)] = (cur.miss[norm(w.word)] || 0) + 1; save(); }
        } else if (slot.need) slot.need--;
        else if (slot.first && slot.it.twice) { slot.need = 1; slot.turn = 1; slot.typed = true; } // 처음에 맞힌 새 단어도 조금 뒤 직접 써 봐요
        slot.first = false; slot.turn++;
        if (slot.need) queue.splice(ok ? 6 : 3, 0, slot);
        keep();
        const copy = ok || q.order || q.right === "∅" ? "" : slot.it.g ? q.right : q.show || q.right; // 문장 순서 문제는 길어서 빼요
        $("#fb").innerHTML = `<div class="q-fb ${ok ? "ok" : "ng"}"><div class="q-fb-t">${ok ? (slot.need ? (slot.typed && !missed.has(slot.n) ? "맞았어요! 조금 뒤에 직접 써 볼게요" : "맞았어요! 한 번만 더 나올게요") : "정답이에요! 👏") : "아쉬워요. 잠시 뒤에 다시 나와요"}</div>
          <div class="row" style="gap:8px"><b class="q-ans">${esc(q.show || q.right)}</b>${sayBtn(q.say, "sm")}</div>${q.g && q.exKo ? `<div class="wr-exko">${esc(q.exKo)}</div>` : ""}<div class="small">${esc(q.info)}</div>${q.g ? "" : `${q.ex ? `<div class="wr-ex">${esc(q.ex)}</div>` : ""}${q.exKo ? `<div class="wr-exko">${esc(q.exKo)}</div>` : ""}`}
          ${copy ? copyHtml(!queue.length) : `<button class="btn btn-block" id="nx" style="margin-top:12px">${queue.length ? "다음 문제" : "결과 보기"}</button>`}</div>`;
        $("#nx").onclick = show;
        const sw = slot.it.word; sayAnswer(sw ? wordSay(sw.word, sw.example) : q.say);
        if (q.gl) glossOpts((b) => q.gl[b.dataset.w]);
        keepQ(hist, [$(".quiz-card"), $(".choices") || $("#lsBuilt") || $("#sp").parentNode, $("#fb")]);
        if (copy) bindCopy(copy, show, !!q.type); else $("#nx").focus({ preventScroll: true });
      };
      if (q.type) {
        let warned = false;
        const end = (ok) => { $("#sp").disabled = true; $("#spGo").disabled = true; $("#giveup").remove(); answer(ok); };
        const go = () => {
          const t = $("#sp").value.trim(); if (!t) return;
          if (!sameWord(t, q.type) && !warned && oneOff(t, q.type.word)) { warned = true; return toast("거의 맞았어요! 철자를 한 번만 더 확인해 보세요"); }
          end(sameWord(t, q.type));
        };
        $("#spGo").onclick = go; $("#giveup").onclick = () => end(false);
        $("#sp").onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); go(); } };
        $("#sp").focus();
      } else if (q.order) {
        const parts = shuffle(q.order.map((t, k) => ({ t, k }))), picked = [];
        const draw = (lock) => {
          $("#lsBuilt").innerHTML = picked.map((p, n) => `<button data-n="${n}" ${lock ? "disabled" : ""}>${esc(p.t)}</button>`).join("") || `<span class="small muted">아래 조각을 순서대로 눌러 주세요 · 다시 누르면 빠져요</span>`;
          $("#lsCh").innerHTML = parts.filter((p) => !picked.includes(p)).map((p) => `<button data-k="${p.k}">${esc(p.t)}</button>`).join("");
          if (lock) return;
          $$("#lsBuilt button").forEach((b) => (b.onclick = () => { picked.splice(+b.dataset.n, 1); draw(); }));
          $$("#lsCh button").forEach((b) => (b.onclick = () => {
            picked.push(parts.find((p) => p.k === +b.dataset.k));
            const full = picked.length === parts.length; draw(full);
            if (full) { const ok = picked.map((p) => p.t).join(" ") === q.order.join(" "); $("#lsBuilt").classList.add(ok ? "right" : "wrong"); answer(ok); }
          }));
        };
        draw();
      } else $$(".choices button").forEach((b) => (b.onclick = () => {
        $$(".choices button").forEach((x) => { x.disabled = true; if (x.dataset.w === q.right) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
        answer(b.dataset.w === q.right);
      }));
    };
    show();
  }
  // 문장을 5~6조각으로. 문장부호와 첫 대문자는 그대로 둬요
  function chunkUp(en) {
    const w = en.trim().split(/\s+/), n = Math.min(6, w.length), out = [];
    for (let k = 0; k < n; k++) out.push(w.slice(Math.round((k * w.length) / n), Math.round(((k + 1) * w.length) / n)).join(" "));
    return out;
  }

  const lessonTarget = (L) => [...L.words.filter((w) => !pairOf(w.word)).slice(0, LS_N.core).map((w) => w.word), ...L.expressions.map((x) => x.phrase), ...L.upgrades.map((x) => x.ups[0])];

  /* 듣기: 한 문장씩 섀도잉(듣고 따라 말하기) 또는 받아쓰기 */
  function diffWords(right, mine) {
    const cl = (x) => x.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9']/g, "");
    const A = right.match(/[^\s—–-]+[\s—–-]*/g) || [], a = A.map(cl), // 하이픈 단어는 양쪽 다 나눠서 비교해요
      b = mine.split(/[\s—–-]+/).map(cl).filter(Boolean);
    const T = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    let i = 0, j = 0, hit = 0, all = 0, html = "";
    for (; i < a.length; i++) {
      while (j < b.length && a[i] !== b[j] && T[i][j + 1] >= T[i + 1][j]) j++;
      const ok = !a[i] || (j < b.length && a[i] === b[j]);
      if (a[i]) { all++; if (ok) { hit++; j++; } }
      const w = A[i].replace(/[\s—–-]+$/, "");
      html += (ok ? esc(w) : `<mark class="miss">${esc(w)}</mark>`) + esc(A[i].slice(w.length));
    }
    return { html, pct: all ? Math.round((hit / all) * 100) : 0 };
  }
  function lessonListen(L, frame, next, after) {
    const items = ((L.passage || []).length ? L.passage : L.sentences).slice(0, LS_N.listen);
    let at = Math.min(L.lnAt || 0, items.length - 1), mode = sessionStorage.getItem("mongle-listen") || "shadow";
    const show = () => {
      Speech.stop();
      const it = items[at], last = at + 1 >= items.length, dict = mode === "dict";
      frame("🎧 듣기", dict ? "듣고 그대로 써 보세요. 몇 번이고 다시 들어도 돼요." : "글을 보지 않고 듣고, 바로 뒤따라 억양까지 흉내 내 보세요.", `
        <div class="pill-group" id="lnMode"><button data-m="shadow" class="${dict ? "" : "on"}">🗣️ 섀도잉</button><button data-m="dict" class="${dict ? "on" : ""}">✏️ 받아쓰기</button></div>
        <div class="small muted" style="margin:14px 2px 8px">${at + 1} / ${items.length}</div>
        <div class="card stack"><div class="row" style="gap:8px"><button class="btn btn-sm" data-say="${esc(it.en)}">▶ 듣기</button><button class="btn btn-sm btn-ghost" data-say="${esc(it.en)}" data-rate="0.7">🐢 천천히</button></div>
          <div id="lnBox">${dict ? `<textarea class="input" id="lnText" rows="3" placeholder="들은 문장을 써 보세요…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
            <button class="btn btn-ghost btn-block" id="lnCheck" style="margin-top:8px">확인</button>` : Speech.sttSupported ? `<button class="btn btn-ghost btn-block" id="lnMic">🎤 따라 말하고 비교하기 (선택)</button>` : ""}</div>
          <div id="lnOut"></div><button class="link-btn" id="lnSee">글 보기</button></div>`, last ? after : "다음 문장");
      const see = (d) => { $("#lnOut").innerHTML = `${d ? `<div class="small" style="font-weight:700">${d.pct}% 일치${d.pct < 100 ? " · 색칠한 부분이 빠졌거나 달라요" : " 👏"}</div>` : ""}<div class="ls-en" style="margin-top:4px">${d ? d.html : esc(it.en)}</div><div class="ls-ko">${esc(it.ko || "")}</div><div class="row" style="margin-top:8px">${keepBtn(it.en, it.ko)}</div>`; $("#lnSee").hidden = true; $("#lnSee").style.display = "none"; };
      $$("#lnMode button").forEach((b) => (b.onclick = () => { mode = b.dataset.m; sessionStorage.setItem("mongle-listen", mode); show(); }));
      $("#lnSee").onclick = () => see();
      if ($("#lnCheck")) $("#lnCheck").onclick = () => { const t = $("#lnText").value.trim(); if (t) see(diffWords(it.en, t)); };
      if ($("#lnMic")) $("#lnMic").onclick = async (e) => {
        const b = e.currentTarget;
        if (b.classList.contains("on")) return Speech.listen.stop && Speech.listen.stop();
        Speech.stop(); b.classList.add("on"); b.textContent = "듣고 있어요… (누르면 끝)";
        try { const t = await Speech.listen(); if (b.isConnected) { if (t) see(diffWords(it.en, t)); else toast("소리를 못 들었어요. 다시 해 보세요"); } }
        catch (err) { toast(err.message); }
        b.classList.remove("on"); b.textContent = "🎤 다시 말하기";
      };
      $("#lsNext").onclick = () => { L.lnAt = last ? 0 : at + 1; if (last) return next(); at++; save(); show(); window.scrollTo(0, 0); };
    };
    show();
    onCleanup(() => Speech.listen.stop && Speech.listen.stop());
  }

  /* 말하기: 같은 질문에 2분 → 1분 30초 → 1분. 반복할수록 같은 표현이 빨리 나오게 */
  function lessonSpeak(L, day, frame, after, src) {
    const ROUNDS = [120, 90, 60], target = lessonTarget(L), full = `${L.prompt}\nTarget language: ${target.join("; ")}`;
    const log = (L.speak || []).slice(); // [단어 수, 초]
    let round = 0, iv = null, on = false, left = 0;
    const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
    frame("🗣️ 세 번 말하기", "같은 내용을 점점 짧은 시간에 말해요. 두 번째부터는 더 매끄럽게, 핵심만!", `
      <div class="card stack"><div class="tf-post" style="font-size:18px">${esc(L.prompt)}</div><div class="small muted">🇰🇷 ${esc(L.prompt_ko || "")}</div>
        <div class="ls-chips clip">${target.slice(0, 20).map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="sp-rounds" id="spR"></div><div class="sp-time" id="spT"></div><button class="btn btn-block" id="spGo2"></button>
        <textarea class="input" id="spText" rows="5" placeholder="말한 내용이 여기에 적혀요"></textarea>
        <div class="small muted">${Speech.sttSupported ? "받아 적기가 안 되면" : "이 브라우저는 자동으로 받아 적지 못해요."} 이 칸을 누르고 키보드의 🎤 받아쓰기로 말하거나, 소리 내어 말하기만 해도 돼요.</div>
        <button class="btn btn-ghost btn-block" id="spFix">✏️ 말한 내용 첨삭받기</button><div id="spOut"></div></div>`, after);
    $("#lsNext").classList.add("btn-ghost");
    const words = () => $("#spText").value.split(/\s+/).filter(Boolean).length;
    const draw = () => {
      $("#spR").innerHTML = ROUNDS.map((sec, k) => `<div class="${k === round ? "on" : ""}"><b>${k + 1}회 · ${mmss(sec)}</b><span class="small">${log[k] ? (log[k][0] ? `${log[k][0]}단어 · 분당 ${Math.round((log[k][0] / log[k][1]) * 60)}` : "✓ 말함") : "–"}</span></div>`).join("");
      $("#spT").textContent = mmss(on ? left : ROUNDS[Math.min(round, 2)]);
      if (round > 2) $("#lsNext").classList.remove("btn-ghost");
      $("#spGo2").textContent = on ? "■ 여기까지" : round > 2 ? "🔄 처음부터 다시" : `▶ ${round + 1}회 시작`;
    };
    const stop = () => { on = false; clearInterval(iv); Speech.listen.stop && Speech.listen.stop(); };
    const finish = () => {
      const sec = Math.max(1, ROUNDS[round] - left); stop();
      // 마지막 받아쓰기 조각이 들어올 때까지 잠깐 기다려요
      const k = round++; draw(); $("#spGo2").disabled = true;
      setTimeout(() => { if (!$("#spGo2")) return; log[k] = [words(), sec]; $("#spGo2").disabled = false; const cur = S.lessons[day]; if (cur) { cur.speak = log.slice(); save(); } studied(); draw(); }, 700);
    };
    // 말이 끊겨도 시간이 남아 있으면 이어서 받아 적어요
    async function hear(id) {
      let fails = 0;
      while (on && round === id && fails < 6) {
        const ta = $("#spText"), before = ta.value.trimEnd(); let part = "";
        const put = (t) => { part = t; if (ta.isConnected) ta.value = (before ? before + " " : "") + t; };
        const t0 = Date.now();
        try { const t = await Speech.listen({ onInterim: put }); if (t) put(t); fails = part || Date.now() - t0 > 1500 ? 0 : fails + 1; }
        catch (e) { if (/권한/.test(e.message)) return toast(e.message); fails = part || Date.now() - t0 > 1500 ? 0 : fails + 1; }
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    $("#spGo2").onclick = () => {
      if (on) return finish();
      if (round > 2) { round = 0; log.length = 0; }
      Speech.stop(); on = true; left = ROUNDS[round]; $("#spText").value = ""; draw();
      const t1 = Date.now() + left * 1000;
      iv = setInterval(() => { left = Math.max(0, Math.round((t1 - Date.now()) / 1000)); $("#spT").textContent = mmss(left); if (!left) finish(); }, 250);
      if (Speech.sttSupported) hear(round);
    };
    $("#spFix").onclick = async () => {
      const text = $("#spText").value.trim(), out = $("#spOut"), b = $("#spFix");
      if (on) return toast("말하기를 먼저 끝내 주세요");
      if (text.split(/\s+/).length < 8) return toast("한 문장 이상 말하거나 써 주세요");
      b.disabled = true; out.innerHTML = loading("첨삭하는 중…"); const st = ticking(out, "첨삭하는 중…");
      try {
        const r = await AI.reviewWriting({ kind: "speaking", text, prompt: full }); r.band = "";
        putWriting({ kind: "speaking", text, result: r, prompt: L.prompt, date: Date.now() });
        out.innerHTML = reviewHtml(r, "speaking"); bindNoteBtns(out, src);
      } catch (err) { out.innerHTML = keepForLater({ kind: "speaking", text, prompt: L.prompt, ask: full }, L.model || "", err); }
      finally { st(); b.disabled = false; if (out.isConnected) { reveal(out); $("#lsNext").classList.remove("btn-ghost"); } }
    };
    if (log.length > 2) round = 3;
    else round = log.length;
    draw(); onCleanup(stop);
  }

  /* 내 실수: 첨삭에서 고친 부분을 3일 뒤, 또 7일 뒤에 다시 고쳐 봐요 (말하기는 받아쓰기 오류가 섞여서 빼요) */
  // 낱말 단위로 찾기 ("a"가 다른 단어 속 글자와 겹치지 않게)
  const wordAt = (t, w) => { const m = t.match(new RegExp("(^|[^A-Za-z])(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![A-Za-z])")); return m ? m.index + m[1].length : -1; };
  function fixItems() {
    const out = [];
    S.writings.forEach((w) => {
      if (w.kind === "speaking" || !w.result || w.result.pending || Date.now() - w.date > 120 * 864e5) return;
      (w.result.corrections || []).forEach((x, i) => {
        if (!x.wrong || !x.right || norm(x.wrong) === norm(x.right)) return;
        const sent = w.text.split(/(?<=[.?!])\s+|\n+/).find((t) => wordAt(t, x.wrong) >= 0) || (w.text.length < 300 && wordAt(w.text, x.wrong) >= 0 ? w.text : "");
        const id = w.date + "|" + i, [ok, due] = S.fixes[id] || [0, new Date(w.date).setHours(0, 0, 0, 0) + 3 * 864e5];
        out.push({ id, x, sent, ok, due, date: w.date });
      });
    });
    return out;
  }
  const fixDue = () => fixItems().filter((f) => f.sent && f.ok < 2 && f.due <= Date.now()).sort((a, b) => a.due - b.due);
  function fixRun(root, ids, { onEnd, endLabel, at = 0, hist = [] }) {
    const f = fixItems().find((y) => y.id === ids[at]), last = at + 1 >= ids.length;
    const go = () => (last ? onEnd() : (fixRun(root, ids, { onEnd, endLabel, at: at + 1, hist }), window.scrollTo(0, 0)));
    if (!f || !f.sent) return go(); // 그 사이 지운 글
    const p = wordAt(f.sent, f.x.wrong);
    root.innerHTML = `<div class="small muted" style="margin:0 2px 8px">${at + 1} / ${ids.length}</div>
      <div class="card stack"><div class="ls-en">${esc(f.sent.slice(0, p))}<mark class="miss">${esc(f.x.wrong)}</mark>${esc(f.sent.slice(p + f.x.wrong.length))}</div>
        <div class="small muted">힌트: ${esc(gramType(f.x))}</div>
        <div class="answer-box spell"><input id="fxIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="색칠한 부분만 고쳐 쓰기" /><button class="send-btn" id="fxGo" aria-label="확인">${ICON.send}</button></div>
        <button class="link-btn" id="fxNo">모르겠어요</button><div id="fxOut"></div></div>`;
    bindPast(hist);
    const cl = (t) => norm(t).replace(/’/g, "'").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
    const day0 = new Date().setHours(0, 0, 0, 0);
    const mark = (ok) => { S.fixes[f.id] = ok ? [f.ok + 1, day0 + 7 * 864e5] : [0, day0 + 864e5]; save(); };
    const answer = (t) => {
      // 부분만 쓰거나 문장 전체를 써도 인정
      const full = f.sent.slice(0, p) + f.x.right + f.sent.slice(p + f.x.wrong.length), ok = !!t && (cl(t) === cl(f.x.right) || cl(t) === cl(full));
      mark(ok); $("#fxIn").disabled = true; $("#fxGo").disabled = true; $("#fxNo").remove();
      $("#fxOut").innerHTML = `<div class="q-fb ${ok ? "ok" : "ng"}"><div class="q-fb-t">${ok ? "맞아요! 이제 내 거예요 👏" : "이렇게 고쳐요 · 내일 다시 나와요"}</div><b class="q-ans">${esc(f.x.right)}</b><div class="small">${esc(f.x.reason || "")}</div>
        ${!ok && t ? `<button class="link-btn" id="fxMine">내 답도 같은 뜻으로 맞아요</button>` : ""}<button class="btn btn-block" id="fxNext" style="margin-top:10px">${last ? endLabel : "다음"}</button></div>`;
      if ($("#fxMine")) $("#fxMine").onclick = (e) => { mark(true); e.currentTarget.textContent = "✓ 맞은 걸로 바꿨어요"; e.currentTarget.disabled = true; };
      keepQ(hist, [$(".card", root)]);
      $("#fxNext").onclick = () => { Speech.stop(); go(); }; $("#fxNext").focus();
      sayAnswer(full);
    };
    const send = () => { const t = $("#fxIn").value.trim(); if (t) answer(t); };
    $("#fxGo").onclick = send; $("#fxNo").onclick = () => answer("");
    $("#fxIn").onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); send(); } };
  }
  function mistakesView(sub) {
    if (sub === "mix") return mixView();
    const all = fixItems(), due = fixDue(), by = {};
    if (sub === "drill" && due.length) {
      view.innerHTML = `<div class="page-head"><h1>🩹 다시 고치기</h1><p>색칠한 부분을 바르게 고쳐 보세요</p></div><div id="fx"></div>`;
      focusBar("#/write/mistakes", "내 실수 노트", 0, "", "🩹 다시 고치기");
      return fixRun($("#fx"), due.slice(0, 20).map((f) => f.id), { endLabel: "마치기", onEnd: () => { studied(); location.hash = "#/write/mistakes"; } });
    }
    all.forEach((f) => { const t = gramType(f.x); (by[t] = by[t] || []).push(f); });
    const types = Object.entries(by).sort((a, b) => b[1].length - a[1].length), max = types.length ? types[0][1].length : 1;
    view.innerHTML = `${back("#/write", "Writing")}<div class="page-head"><h1>🩹 내 실수 노트</h1><p>첨삭에서 고친 부분을 유형별로 모아요 (최근 120일)</p></div>
      <a class="import-card" href="#/write/mistakes/mix" style="margin:0 0 14px"><span class="ic-ico">🔀</span><span><b>헷갈리는 문법 섞어 풀기</b><span class="small muted">12문제 · 자주 틀리는 유형이 더 많이 나와요</span></span><span class="ic-arrow">›</span></a>
      ${all.length ? `<div class="card">${types.map(([t, l]) => `<div class="sc mk-row"><span>${esc(t)}</span><div class="bar"><i style="width:${(l.length / max) * 100}%"></i></div><b>${l.length}</b></div>`).join("")}</div>
        ${due.length ? `<a class="btn btn-block" style="margin-top:14px" href="#/write/mistakes/drill">다시 고치기 ${Math.min(20, due.length)}개</a>` : `<p class="small muted center" style="margin-top:14px">지금 다시 고칠 문장은 없어요. 첨삭받고 3일 뒤에 나와요.</p>`}
        ${types.map(([t, l]) => `<details class="card phrase-group"><summary>${esc(t)} <span class="small muted">${l.length}</span></summary>${l.slice(-15).reverse().map((f) => `<div class="ph"><div class="chg"><del>${esc(f.x.wrong)}</del> → <ins>${esc(f.x.right)}</ins>${f.ok >= 2 ? " ✓" : ""}</div><div class="small muted">${esc(f.x.reason || "")}</div></div>`).join("")}</details>`).join("")}`
      : `<div class="card center small muted">아직 모인 실수가 없어요. 영작이나 쓰기에서 첨삭을 받으면 여기에 모여요.</div>`}`;
  }

  function lessonWrite(L, day, frame, next, src) {
    const target = lessonTarget(L);
    const key = "mongle-draft-lesson-" + day, full = `${L.prompt}\nTarget language: ${target.join("; ")}`;
    frame("✍️ 오늘 배운 걸로 쓰기", "오늘의 표현을 2개 이상 넣어 3~5문장으로 답해 보세요. 마이크로 말해도 돼요.", `
      <div class="card stack"><div class="tf-post" style="font-size:18px">${esc(L.prompt)}</div><div class="small muted">🇰🇷 ${esc(L.prompt_ko || "")}</div>
        <div class="ls-chips clip" id="lsT">${target.map((t) => `<span>${esc(t)}</span>`).join("")}${target.length > 10 ? `<button class="link-btn" id="lsMore">+${target.length - 10}개 더</button>` : ""}</div><div id="lsBox"></div><div id="lsOut"></div></div>`, "레슨 마치기");
    $("#lsNext").classList.add("btn-ghost");
    const box = answerBox({ placeholder: "Write or speak in English…", rows: 6, multiline: true, onSubmit: async (text) => {
      if (text.split(/\s+/).length < 8) return toast("한 문장 이상 써 주세요");
      const out = $("#lsOut"), stop = (box.setDisabled(true), out.innerHTML = loading("첨삭하는 중…"), ticking(out, "첨삭하는 중…"));
      try {
        const r = await AI.reviewWriting({ kind: "lesson", text, prompt: full });
        r.band = "";
        putWriting({ kind: "lesson", text, result: r, prompt: L.prompt, date: Date.now() });
        localStorage.removeItem(key);
        out.innerHTML = reviewHtml(r, "lesson"); bindNoteBtns(out, src);
      } catch (err) { out.innerHTML = keepForLater({ kind: "lesson", text, prompt: L.prompt, ask: full }, L.model || "", err); }
      finally { stop(); box.setDisabled(false); if ($("#lsOut")) { reveal($("#lsOut")); $("#lsNext").classList.remove("btn-ghost"); } }
    } });
    if ($("#lsMore")) $("#lsMore").onclick = (e) => { $("#lsT").classList.remove("clip"); e.currentTarget.remove(); };
    $("#lsBox").append(box.el);
    const mark = () => { const t = box.input.value; $$("#lsT span").forEach((s, k) => s.classList.toggle("on", !!blankOf(t, target[k].replace(/[….,]+/g, " ").trim()))); localStorage.setItem(key, t); };
    box.input.value = localStorage.getItem(key) || ""; mark();
    box.input.addEventListener("input", mark); box.input.addEventListener("focus", mark);
  }

  function lessonDone(L, day) {
    if (!L.done) {
      L.done = Date.now(); L.step = L.grown ? 199 : 99; L.review = []; L.again = []; L.fix = []; // 복습 단어 사본은 공간만 차지해서 비워요
      save(); studied();
      localStorage.removeItem("mongle-draft-lesson-" + day);
    }
    const due = Object.values(S.saved).filter((w) => (w.due || 0) <= Date.now()).length;
    view.innerHTML = `${back("#/lesson/" + day, "레슨")}
      <div class="card center" style="margin-top:14px"><div style="font-size:48px">🎉</div><h2 style="margin-top:6px">레슨 완료!</h2><p class="muted small" style="margin-top:4px">🔥 ${streakNow()}일 연속 · ${L.score ? `퀴즈 ${L.score[0]}/${L.score[1]} · ` : ""}단어 ${L.words.length}개를 봤어요</p>${Object.keys(L.miss || {}).length ? `<p class="small" style="margin-top:6px">🔁 틀린 단어 ${Object.keys(L.miss).length}개는 내 단어장에 담았고, 내일 레슨에 다시 나와요</p>` : ""}<p class="small muted" style="margin-top:4px">맞힌 단어도 내일부터 1일·3일·7일·16일 뒤에 짧게 확인해요</p></div>
      ${day === dayStr() ? `<div class="notice ls-nx" style="margin-top:12px" hidden></div>` : ""}
      <div class="section-title">더 해 볼까요?</div>
      <div class="tf-types">
        ${L.short ? `<a class="tf-type" href="#/lesson/${day}" id="lsGrow"><span class="tf-ico">➕</span><span><b>나머지도 하기</b><span class="small muted">단어 ${L.rest.words.length}개 · 문장 ${L.rest.sentences.length}개 더</span></span><span class="ic-arrow">›</span></a>` : ""}
        ${due ? `<a class="tf-type" href="#/vocab/review"><span class="tf-ico">🃏</span><span><b>지난 단어 복습</b><span class="small muted">오늘 복습할 단어 ${due}개</span></span><span class="ic-arrow">›</span></a>` : ""}
        <a class="tf-type" href="#/write/compose"><span class="tf-ico">🇰🇷</span><span><b>영작 더 하기</b><span class="small muted">분야별 심화 문장 15개씩</span></span><span class="ic-arrow">›</span></a>
        <a class="tf-type" href="#/cat/${esc(L.cat)}"><span class="tf-ico">📰</span><span><b>이 분야 더 읽기</b><span class="small muted">레벨별 읽기 자료와 토론</span></span><span class="ic-arrow">›</span></a>
        <a class="tf-type" href="#/"><span class="tf-ico">🏠</span><span><b>홈으로</b><span class="small muted">내일 새 레슨이 준비돼요</span></span><span class="ic-arrow">›</span></a>
      </div>`;
    if ($("#lsGrow")) $("#lsGrow").onclick = (e) => { e.preventDefault(); growLesson(day); };
    nextRefresh(); if (day === dayStr()) prepNext();
  }

  /* ================= CATEGORY ================= */
  function categoryView(id) {
    const c = catById(id);
    if (!c) return home();
    const lv = +(sessionStorage.getItem("depth-lv-" + id) || 2);
    const list = articlesIn(id);
    view.innerHTML = `
      ${back("#/", "분야")}
      <div class="page-head"><div class="cat-hero">${c.icon}</div><h1>${esc(c.en)}</h1><p>${esc(c.ko)}</p></div>
      <details class="card gen-box"${list.length ? "" : " open"}><summary>✨ 원하는 주제로 새 글 만들기</summary><div class="stack" style="margin-top:12px">
        <div class="level-list" id="lvList">
          ${[1, 2, 3, 4, 5].map((n) => `<button data-lv="${n}" class="${n === lv ? "on" : ""}">${lvlTag(n)}<span><b>${LEVELS[n].name}</b><span class="small muted">${esc(AI.LEVEL_SPEC[n].words)} words</span></span></button>`).join("")}
        </div>
        <input class="input" id="topic" placeholder="(선택) 원하는 주제 — 예: 서울의 전세 제도, AI와 저작권…" />
        <button class="btn btn-block" id="gen">✨ AI로 읽기 자료 만들기</button>
        <div id="genOut"></div>
      </div></details>
      <div class="section-title">읽기 자료 <small>${list.length}편</small></div>
      <div class="art-list" id="artList">${list.length ? list.map(articleCard).join("") : `<div class="card center muted small">아직 자료가 없어요. 위에서 레벨을 골라 만들어 보세요.</div>`}</div>
      <a class="btn btn-ghost btn-block" style="margin-top:16px" href="#/vocab/cat/${c.id}">📖 ${esc(c.ko)} 전문 어휘 보기</a>`;

    let level = lv;
    $$("#lvList button").forEach((b) => (b.onclick = () => {
      level = +b.dataset.lv;
      sessionStorage.setItem("depth-lv-" + id, level);
      $$("#lvList button").forEach((x) => x.classList.toggle("on", x === b));
    }));
    $("#gen").onclick = async () => {
      const btn = $("#gen"), out = $("#genOut");
      btn.disabled = true;
      out.innerHTML = loading("AI가 글을 쓰고 번역하는 중… (보통 15~40초)");
      const stop = ticking(out, "AI가 글을 쓰고 번역하는 중…");
      try {
        const data = await AI.generateArticle({ category: c.en, level, topic: $("#topic").value.trim(), avoid: list.map((a) => a.title) });
        const a = articleFromAI(data, { cat: id, level, source: "ai" });
        if (!a.paragraphs.length) throw new Error("글이 비어 있어요. 다시 시도해 주세요.");
        S.articles[a.id] = a; save();
        location.hash = "#/read/" + a.id;
      } catch (err) {
        out.innerHTML = `<div class="notice warn">${esc(err.message)}</div>`;
      } finally { stop(); btn.disabled = false; }
    };
  }

  /* ================= IMPORT (내 글 붙여넣기) ================= */
  function importView() {
    view.innerHTML = `
      ${back("#/", "홈")}
      <div class="page-head"><h1>내가 찾은 글로 공부하기</h1><p>기사·칼럼·논문 일부를 붙여 넣으면 문장별 번역·단어 말풍선·구조 분석·토론까지 똑같이 쓸 수 있어요.</p></div>
      <div class="card stack">
        <div class="field"><label>본문 (영어)</label><textarea class="input" id="txt" rows="10" placeholder="Paste an English article here…"></textarea><span class="help" id="wc">0 words · 최대 약 1,800 단어</span></div>
        <div class="grid-2">
          <div class="field"><label>분야</label><select class="input" id="cat">${CATS.map((c) => `<option value="${c.id}">${c.icon} ${esc(c.ko)}</option>`).join("")}</select></div>
          <div class="field"><label>레벨</label><select class="input" id="lv">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 2 ? "selected" : ""}>L${n} ${LEVELS[n].name}</option>`).join("")}</select></div>
        </div>
        <button class="btn btn-block" id="go">문장 나누고 번역하기</button>
        <div id="out"></div>
        <p class="small muted">저작권이 있는 글은 개인 공부용으로만 써 주세요. 글은 이 브라우저에만 저장돼요.</p>
      </div>`;
    const ta = $("#txt");
    ta.oninput = () => ($("#wc").textContent = ta.value.split(/\s+/).filter(Boolean).length + " words · 최대 약 1,800 단어");
    $("#go").onclick = async () => {
      const text = ta.value.trim();
      if (text.split(/\s+/).length < 30) return toast("30단어 이상 붙여 넣어 주세요");
      const btn = $("#go"), out = $("#out");
      btn.disabled = true;
      out.innerHTML = loading("문장을 나누고 번역하는 중…");
      const stop = ticking(out, "문장을 나누고 번역하는 중…");
      try {
        const data = await AI.prepareText({ text });
        const a = articleFromAI(data, { cat: $("#cat").value, level: +$("#lv").value, source: "import" });
        S.articles[a.id] = a; save();
        location.hash = "#/read/" + a.id;
      } catch (err) { out.innerHTML = `<div class="notice warn">${esc(err.message)}</div>`; }
      finally { stop(); btn.disabled = false; }
    };
  }

  /* ================= READER ================= */
  // 핵심 어휘 위치(문자 범위) 찾기
  function kwRanges(sentence, vocab) {
    const out = [];
    (vocab || []).forEach((v, vi) => {
      const w = String(v.word || "").trim();
      if (!w || w.length < 3) return;
      const parts = w.split(/\s+/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      // 마지막 단어는 어미 변화(-s, -ed, -ing…) 허용
      const stem = (p) => (p.length > 4 ? p.replace(/(e|y)$/i, "") : p);
      const re = new RegExp("\\b" + parts.map((p, i) => (i === parts.length - 1 ? stem(p) + "[a-z]*" : p)).join("[\\s-]+") + "\\b", "gi");
      let m;
      while ((m = re.exec(sentence))) out.push({ s: m.index, e: m.index + m[0].length, vi });
    });
    return out;
  }
  function sentenceHtml(en, si, vocab) {
    const ranges = S.settings.showKw ? kwRanges(en, vocab) : [];
    let html = "", pos = 0;
    for (const tok of en.match(/[A-Za-z0-9][A-Za-z0-9'’\-]*|[^A-Za-z0-9]+/g) || []) {
      const s = pos, e = pos + tok.length;
      pos = e;
      if (/^[A-Za-z0-9]/.test(tok)) {
        const r = ranges.find((x) => s < x.e && e > x.s);
        html += `<span class="w${r ? " kw" : ""}"${r ? ` data-kw="${r.vi}"` : ""}>${esc(tok)}</span>`;
      } else html += esc(tok);
    }
    return `<span class="sent" data-s="${si}">${html}</span>`;
  }

  let readerRefresh = null;
  function reader(id) {
    const a = artOf(id);
    if (!a) { view.innerHTML = `<div class="card center">자료를 찾지 못했어요. <a href="#/">처음으로</a></div>`; return; }
    const c = catById(a.cat);
    const sents = sentsOf(a);
    const an = S.analysis[id];
    studied();

    function bodyHtml() {
      const vocab = S.analysis[id] ? S.analysis[id].vocab : [];
      let si = 0;
      if (S.settings.showKo) {
        return a.paragraphs.map((p) => `<div class="para para-lines">${p.map(([en, ko]) => {
          const i = si++;
          return `<div class="line"><div class="line-en">${sentenceHtml(en, i, vocab)}</div><div class="line-ko">${esc(ko)}</div><div class="line-tools"><button class="mini-btn" data-say="${esc(en)}">🔊</button>${keepBtn(en, ko)}<button class="mini-btn" data-anal="${i}">🧩 구조 분석</button></div></div>`;
        }).join("")}</div>`).join("");
      }
      return a.paragraphs.map((p) => `<p class="para">${p.map(([en]) => sentenceHtml(en, si++, vocab)).join(" ")}</p>`).join("");
    }

    view.innerHTML = `
      ${back(c ? "#/cat/" + c.id : "#/", c ? c.ko : "홈")}
      <article class="reader">
        <div class="r-meta">${lvlTag(a.level)} <span>${esc(a.genre || LEVELS[a.level].en)}</span> · <span>${wordCount(a)} words</span>${["ai", "base"].includes(a.source) ? ` · <span title="AI가 쓴 학습용 글이에요. 수치·연구는 실제가 아닐 수 있어요">AI 작성</span>` : ""}</div>
        <h1 class="r-title">${sentenceHtml(a.title, -1, [])}</h1>
        ${a.subtitle ? `<p class="r-sub">${sentenceHtml(a.subtitle, -2, [])}</p>` : ""}
        ${a.focus ? `<a class="focus-banner" href="#/vocab/word/${esc(a.cat || "-")}/${encodeURIComponent(a.focus.word)}">🎯 핵심 단어 <b>${esc(a.focus.word)}</b>${a.focus.ko ? `<span>${esc(a.focus.ko)}</span>` : ""}</a>` : ""}
        <div class="r-toolbar">
          <button class="tog ${S.settings.showKo ? "on" : ""}" id="tKo">문장별 번역</button>
          <button class="tog ${S.settings.showKw ? "on" : ""}" id="tKw">핵심 어휘 표시</button>
          <button class="tog" id="tListen">🔊 전체 듣기</button>
          <button class="tog" id="tPanel">🧩 분석 탭</button>
        </div>
        <p class="r-hint small muted">💡 모르는 단어를 누르면 뜻이 말풍선으로 떠요. 여러 단어를 드래그하면 구절 뜻도 볼 수 있어요. 말풍선의 ☆로 단어와 문장을 저장해요.</p>
        <div class="r-body" id="rBody">${bodyHtml()}</div>
      </article>
      <div class="after-read">
        <div class="section-title">다 읽었다면</div>
        <div class="after-grid">
          <button class="after-card" data-go="claims"><span>🧭</span><b>주장과 근거 분석</b><small>논지 · 근거 · 반론</small></button>
          <button class="after-card" data-go="vocab"><span>🔑</span><b>핵심 어휘</b><small>자동 추출 · 저장</small></button>
          <a class="after-card" href="#/read/${id}/summary"><span>📝</span><b>영어로 요약하기</b><small>AI 첨삭 + 모범 요약</small></a>
          <a class="after-card" href="#/read/${id}/opinion"><span>💭</span><b>내 의견 쓰기</b><small>첨삭 + AI 반론</small></a>
        </div>
        <a class="btn btn-block discuss-btn" href="#/read/${id}/discuss">${a.focus ? `🗣️ ‘${esc(a.focus.word)}’ 써 보며 AI와 토론하기` : "🗣️ Deep Discussion — 이 글로 AI와 토론하기"}</a>
        <div class="row" style="margin-top:14px;justify-content:center;gap:16px">
          <button class="link-btn" id="markRead">${S.read[id] ? "✓ 읽음으로 표시됨" : "읽음으로 표시"}</button>
          ${a.source === "base" ? "" : `<button class="link-btn danger" id="delArt">이 자료 삭제</button>`}
        </div>
      </div>`;

    const body = $("#rBody");
    const rerender = () => { body.innerHTML = bodyHtml(); };
    readerRefresh = rerender;
    onCleanup(() => { readerRefresh = null; });
    $("#tKo").onclick = (e) => { S.settings.showKo = !S.settings.showKo; save(); e.currentTarget.classList.toggle("on", S.settings.showKo); rerender(); };
    $("#tKw").onclick = async (e) => {
      S.settings.showKw = !S.settings.showKw; save();
      e.currentTarget.classList.toggle("on", S.settings.showKw);
      if (S.settings.showKw && !S.analysis[id]) { toast("핵심 어휘를 추출하는 중…"); await ensureAnalysis(a).catch((err) => toast(err.message)); }
      rerender();
    };
    let listening = false;
    $("#tListen").onclick = (e) => {
      const b = e.currentTarget;
      if (listening) { Speech.stop(); listening = false; b.textContent = "🔊 전체 듣기"; return; }
      listening = true; b.textContent = "⏹ 멈추기";
      let i = 0;
      const next = () => {
        if (!listening || i >= sents.length) { listening = false; b.textContent = "🔊 전체 듣기"; $$(".sent.reading").forEach((x) => x.classList.remove("reading")); return; }
        $$(".sent.reading").forEach((x) => x.classList.remove("reading"));
        const el = $(`.sent[data-s="${i}"]`); if (el) { el.classList.add("reading"); el.scrollIntoView({ block: "center", behavior: "smooth" }); }
        const u = sents[i++].en;
        speakThen(u, next);
      };
      next();
    };
    onCleanup(() => { listening = false; });
    $("#tPanel").onclick = () => openPanel(a, "sentence", null);
    $$(".after-card[data-go]").forEach((b) => (b.onclick = () => openPanel(a, b.dataset.go)));
    $("#markRead").onclick = (e) => { S.read[id] = Date.now(); save(); e.currentTarget.textContent = "✓ 읽음으로 표시됨"; toast("읽음으로 표시했어요"); };
    if ($("#delArt")) $("#delArt").onclick = () => {
      if (!confirm("이 읽기 자료와 분석 기록을 지울까요?")) return;
      delete S.articles[id]; delete S.analysis[id]; delete S.read[id]; delete S.discuss[id];
      forget("art", id);
      if (a.source === "seed") S.hiddenSeeds.push(id); // 샘플은 다시 생기지 않게
      save();
      location.hash = c ? "#/cat/" + c.id : "#/";
    };
    // 끝까지 스크롤하면 읽음 표시
    const io = new IntersectionObserver((ents) => { if (ents.some((x) => x.isIntersecting) && !S.read[id]) { S.read[id] = Date.now(); save(); } }, { threshold: 0.6 });
    io.observe($(".after-read"));
    onCleanup(() => io.disconnect());

    // 단어 클릭 → 말풍선 / 구조 분석 버튼 (제목·부제목·본문 모두)
    const art = $(".reader");
    art.addEventListener("click", (e) => {
      const ab = e.target.closest("[data-anal]");
      if (ab) { openPanel(a, "sentence", +ab.dataset.anal); return; }
      const w = e.target.closest(".w");
      if (!w) return;
      const sel = window.getSelection();
      if (sel && String(sel).trim().split(/\s+/).length > 1) return; // 드래그 선택은 mouseup에서 처리
      e.stopPropagation();
      const si = +w.closest(".sent").dataset.s;
      showBubble(a, w.textContent, si, w, w.dataset.kw != null ? +w.dataset.kw : null);
    });
    const onSelect = () => {
      setTimeout(() => {
        const sel = window.getSelection();
        const txt = String(sel || "").trim().replace(/\s+/g, " ");
        if (!txt || txt.split(" ").length < 2 || txt.split(" ").length > 8) return;
        const anchor = sel.anchorNode && sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest(".sent");
        if (!anchor || !art.contains(anchor)) return;
        const range = sel.getRangeAt(0);
        showBubble(a, txt.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ""), +anchor.dataset.s, range, null);
      }, 10);
    };
    art.addEventListener("mouseup", onSelect);
    art.addEventListener("touchend", onSelect);
  }

  function speakThen(text, done) {
    if (!window.speechSynthesis) return done();
    Speech.speak(text, { onend: done });
  }

  async function ensureAnalysis(a) {
    if (S.analysis[a.id]) return S.analysis[a.id];
    const data = await AI.analyzeArticle({ article: { title: a.title, text: textOf(a) } });
    S.analysis[a.id] = data; save();
    return data;
  }

  /* ---------- 문장 저장: 어디서든 keepBtn(영어, 한국어) 하나로. 표현 노트와 같은 S.notes에 s:1 로 표시해 둬요 ---------- */
  const isKept = (en) => S.notes.some((n) => n.s && n.phrase === en);
  const keepText = (on, small) => (on ? "★" : "☆") + (small ? "" : on ? " 저장됨" : " 문장 저장");
  function keepBtn(en, ko = "", small) {
    const on = isKept(en);
    return `<button class="mini-btn keep${on ? " on" : ""}" data-keep="${esc(en)}" data-ko="${esc(ko || "")}"${small ? " data-small" : ""} aria-label="문장 저장" aria-pressed="${on}">${keepText(on, small)}</button>`;
  }
  function pageSrc() {
    const p = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent), a = p[0] === "read" && artOf(p[1]);
    return a ? a.title : { lesson: "오늘의 레슨", vocab: "단어 예문", write: "Writing", chat: "AI 채팅" }[p[0]] || "";
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-keep]");
    if (!b) return;
    e.stopPropagation(); e.preventDefault(); // 문장을 누르면 접히는 화면이 함께 움직이지 않게
    const en = b.dataset.keep, on = !isKept(en);
    if (on) { S.notes = S.notes.filter((n) => n.phrase !== en); S.notes.unshift({ phrase: en, why: b.dataset.ko, src: pageSrc(), date: Date.now(), s: 1 }); }
    else { forget("note", en); S.notes = S.notes.filter((n) => n.phrase !== en); }
    save(); toast(on ? "문장을 저장했어요 · Writing › 저장한 문장" : "저장을 취소했어요");
    $$("[data-keep]").forEach((x) => { if (x.dataset.keep !== en) return; x.textContent = keepText(on, "small" in x.dataset); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
  }, true);

  /* ---------- 단어 말풍선 ---------- */
  let bubble = null;
  function closeBubble() { if (bubble) { bubble.remove(); bubble = null; } }
  document.addEventListener("click", (e) => { if (bubble && !bubble.contains(e.target) && !e.target.closest(".w")) closeBubble(); });
  window.addEventListener("resize", closeBubble);

  function placeBubble(target) {
    const r = target.getBoundingClientRect();
    const bw = Math.min(330, window.innerWidth - 24);
    bubble.style.width = bw + "px";
    let left = r.left + r.width / 2 - bw / 2 + window.scrollX;
    left = Math.max(12 + window.scrollX, Math.min(left, window.scrollX + window.innerWidth - bw - 12));
    const below = r.bottom + 10 + window.scrollY;
    bubble.style.left = left + "px";
    bubble.style.top = below + "px";
    const arrowX = r.left + r.width / 2 + window.scrollX - left;
    bubble.style.setProperty("--ax", Math.max(18, Math.min(bw - 18, arrowX)) + "px");
    // 화면 아래로 넘치면 위쪽에 띄우기
    requestAnimationFrame(() => {
      if (!bubble) return;
      const bh = bubble.offsetHeight;
      if (r.bottom + 10 + bh > window.innerHeight - 80 && r.top - bh - 10 > 60) {
        bubble.style.top = r.top + window.scrollY - bh - 10 + "px";
        bubble.classList.add("up");
      }
    });
  }

  async function showBubble(a, word, si, target, kwIdx) {
    closeBubble();
    const sent = si >= 0 ? sentsOf(a)[si] : { en: si === -1 ? a.title : a.subtitle || "" };
    bubble = document.createElement("div");
    bubble.className = "bubble";
    document.body.appendChild(bubble);
    const key = a.id + "|" + word.toLowerCase();
    const an = S.analysis[a.id];
    const kw = kwIdx != null && an ? an.vocab[kwIdx] : null;

    const render = (d, fromKw) => {
      if (!bubble) return;
      const w = d.lemma || d.word || word;
      const isSaved = !!S.saved[w.toLowerCase()];
      bubble.innerHTML = `
        <div class="bb-head"><b class="bb-word">${esc(w)}</b>${d.pos ? `<span class="bb-pos">${esc(d.pos)}</span>` : ""}${d.ipa ? `<span class="bb-ipa">/${esc(String(d.ipa).replace(/^\/|\/$/g, ""))}/</span>` : ""}${sayBtn(w, "sm")}</div>
        <div class="bb-ko">${esc(d.ko)}</div>
        ${d.def ? `<div class="bb-def">${esc(d.def)}</div>` : ""}
        ${d.nuance ? `<div class="bb-nu">💡 ${esc(d.nuance)}</div>` : ""}
        ${d.collocations && d.collocations.length ? `<div class="bb-col">${d.collocations.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
        ${fromKw ? `<div class="bb-tag">🔑 이 글의 핵심 어휘</div>` : ""}
        <div class="bb-actions">
          <button class="mini-btn" id="bbSave">${isSaved ? "★ 저장됨" : "☆ 단어장"}</button>
          ${si >= 0 ? keepBtn(sent.en, sent.ko) : ""}
          ${si >= 0 && !a.lite ? `<button class="mini-btn" id="bbAnal">🧩 이 문장 구조 분석</button>` : ""}
        </div>`;
      $("#bbSave", bubble).onclick = () => {
        const k = w.toLowerCase();
        if (S.saved[k]) { unsave(k); $("#bbSave", bubble).textContent = "☆ 단어장"; }
        else { S.saved[k] = { word: w, pos: d.pos || "", ko: d.ko || "", def: d.def || "", example: sent.en, example_ko: sent.ko || "", cat: a.cat, src: a.id, date: Date.now(), box: 0, due: 0 }; $("#bbSave", bubble).textContent = "★ 저장됨"; toast("단어장에 저장했어요"); }
        save();
      };
      if ($("#bbAnal", bubble)) $("#bbAnal", bubble).onclick = () => { closeBubble(); openPanel(a, "sentence", si); };
      placeBubble(target);
    };

    if (kw) return render({ word: kw.word, pos: kw.pos, ko: kw.ko, def: kw.def }, true);
    // 단어장에서 찾기: 같은 단어 먼저, 없으면 -s·-ed·-ing 같은 변화형까지만
    const known = (list) => {
      const x = word.toLowerCase(), same = list.find((v) => v.word.toLowerCase() === x);
      if (same || / /.test(x)) return same;
      const base = x.length > 4 ? [x.replace(/s$/, ""), x.replace(/es$/, ""), x.replace(/ies$/, "y"), x.replace(/ied$/, "y"), x.replace(/d$/, ""), x.replace(/ed$/, ""), x.replace(/ing$/, ""), x.replace(/ing$/, "e")].filter((y) => y !== x) : [];
      return list.find((v) => base.includes(v.word.toLowerCase()));
    };
    const mine = a.words && known(a.words);
    if (mine) return render(mine);
    if (S.lookups[key]) return render(S.lookups[key]);
    bubble.innerHTML = `<div class="bb-head"><b class="bb-word">${esc(word)}</b></div><div class="typing" style="box-shadow:none;padding:8px 0"><i></i><i></i><i></i></div>`;
    placeBubble(target);
    try {
      const d = await AI.lookupWord({ word, sentence: sent.en });
      const keys = Object.keys(S.lookups);
      if (keys.length > 600) keys.slice(0, 200).forEach((k) => delete S.lookups[k]);
      S.lookups[key] = d; save();
      render(d);
    } catch (err) {
      const at = bubble, all = (await Promise.all(CATS.map((c) => loadVocab(c.id)))).flatMap((x) => x.list), v = known(all); // 인터넷이 없으면 앱 단어장에서
      if (!bubble || bubble !== at) return;
      if (v) return render(v);
      bubble.innerHTML = `<div class="bb-head"><b class="bb-word">${esc(word)}</b></div><div class="small" style="color:var(--berry)">${esc(err.message)}</div>${si >= 0 ? `<div class="bb-actions">${keepBtn(sent.en, sent.ko)}</div>` : ""}`;
    }
  }

  /* ---------- 옆 분석 탭 (문장 분석 · 핵심 어휘 · 주장과 근거) ---------- */
  let panel = null;
  function closePanel() {
    if (!panel) return;
    const p = panel; panel = null;
    p.classList.remove("open");
    document.body.classList.remove("panel-open");
    setTimeout(() => p.remove(), 250);
  }
  function openPanel(a, tab = "sentence", si = null) {
    closeBubble();
    if (!panel) {
      panel = document.createElement("aside");
      panel.className = "sidepanel";
      panel.innerHTML = `<div class="sp-backdrop"></div><div class="sp-inner">
        <div class="sp-head"><div class="sp-tabs">
          <button data-t="sentence">🧩 문장 분석</button><button data-t="vocab">🔑 핵심 어휘</button><button data-t="claims">🧭 주장·근거</button>
        </div><button class="icon-btn sp-close" aria-label="닫기">${ICON.close}</button></div>
        <div class="sp-body"></div></div>`;
      document.body.appendChild(panel);
      $(".sp-close", panel).onclick = closePanel;
      $(".sp-backdrop", panel).onclick = closePanel;
      $$(".sp-tabs button", panel).forEach((b) => (b.onclick = () => showTab(b.dataset.t)));
      requestAnimationFrame(() => { panel.classList.add("open"); document.body.classList.add("panel-open"); });
    }
    const pb = $(".sp-body", panel);
    let curSi = si != null ? si : panel._si != null ? panel._si : null;

    function showTab(t) {
      $$(".sp-tabs button", panel).forEach((b) => b.classList.toggle("on", b.dataset.t === t));
      pb.scrollTop = 0;
      if (t === "sentence") sentenceTab();
      else analysisTab(t);
    }

    function sentenceTab() {
      const sents = sentsOf(a);
      if (curSi == null) {
        pb.innerHTML = `<p class="small muted" style="margin-bottom:10px">분석할 문장을 고르세요. (본문에서 단어를 누르고 '이 문장 구조 분석'을 눌러도 돼요)</p>
          <div class="pick-list">${sents.map((s, i) => `<button data-i="${i}"><span class="pl-n">${i + 1}</span>${esc(s.en)}</button>`).join("")}</div>`;
        $$(".pick-list button", pb).forEach((b) => (b.onclick = () => { curSi = +b.dataset.i; panel._si = curSi; sentenceTab(); }));
        return;
      }
      panel._si = curSi;
      $$(".sent.focus").forEach((x) => x.classList.remove("focus"));
      const sEl = $(`.sent[data-s="${curSi}"]`); if (sEl) sEl.classList.add("focus");
      const s = sents[curSi];
      const key = a.id + "|" + curSi;
      const nav = `<div class="sp-nav"><button class="mini-btn" id="spPrev" ${curSi === 0 ? "disabled" : ""}>‹ 이전 문장</button><button class="mini-btn" id="spList">목록</button><button class="mini-btn" id="spNext" ${curSi === sents.length - 1 ? "disabled" : ""}>다음 문장 ›</button></div>`;
      const head = `${nav}<div class="sp-sent"><span>${esc(s.en)}</span>${sayBtn(s.en, "sm")}</div>`;
      const bindNav = () => {
        $("#spPrev", pb).onclick = () => { curSi--; sentenceTab(); };
        $("#spNext", pb).onclick = () => { curSi++; sentenceTab(); };
        $("#spList", pb).onclick = () => { curSi = null; panel._si = null; sentenceTab(); };
      };
      const d = S.sents[key];
      if (!d) {
        pb.innerHTML = head + `<div class="sp-ko">${esc(s.ko)}</div>` + loading("문장 구조를 분석하는 중…");
        bindNav();
        const ctx = sents.slice(Math.max(0, curSi - 2), curSi + 2).map((x) => x.en).join(" ");
        const want = curSi;
        AI.analyzeSentence({ sentence: s.en, context: ctx }).then((r) => {
          S.sents[key] = r; save();
          if (panel && curSi === want && $(".sp-tabs .on", panel)?.dataset.t === "sentence") sentenceTab();
        }).catch((err) => { if (panel && curSi === want) { const l = $(".loading-card", pb); if (l) l.outerHTML = `<div class="notice warn">${esc(err.message)} <button class="mini-btn" id="spRetry">다시</button></div>`; const rb = $("#spRetry", pb); if (rb) rb.onclick = sentenceTab; } });
        return;
      }
      const ROLE_COLOR = (r) => /주어/.test(r) ? "c-subj" : /동사/.test(r) ? "c-verb" : /목적어|보어/.test(r) ? "c-obj" : /절/.test(r) ? "c-clause" : /접속/.test(r) ? "c-conj" : "c-mod";
      pb.innerHTML = head + `
        <div class="sp-block"><div class="sp-label">해석</div><div class="sp-ko">${esc(d.ko || s.ko)}</div></div>
        <div class="sp-block"><div class="sp-label">문장 뼈대</div><div class="skeleton">${esc(d.skeleton)}</div></div>
        <div class="sp-block"><div class="sp-label">구조 나누기</div>
          <div class="chunks">${d.chunks.map((ch) => `<div class="chunk ${ROLE_COLOR(ch.role || "")}"><div class="ch-t">${esc(ch.text)}</div><div class="ch-r">${esc(ch.role)}</div>${ch.note ? `<div class="ch-n">${esc(ch.note)}</div>` : ""}</div>`).join("")}</div>
        </div>
        <div class="sp-block"><div class="sp-label">직독직해</div><div class="literal">${esc(d.literal)}</div></div>
        ${d.grammar.length ? `<div class="sp-block"><div class="sp-label">문법 포인트</div>${d.grammar.map((g) => `<div class="gp"><b>${esc(g.point)}</b><div>${esc(g.explain)}</div></div>`).join("")}</div>` : ""}
        ${d.simple ? `<div class="sp-block"><div class="sp-label">쉬운 영어로 바꾸면</div><div class="simple">${esc(d.simple)} ${sayBtn(d.simple, "sm")}</div></div>` : ""}
        ${d.expressions.length ? `<div class="sp-block"><div class="sp-label">가져갈 표현</div>${d.expressions.map((x) => `<div class="expr"><span><b>${esc(x.phrase)}</b> — ${esc(x.ko)}</span><button class="mini-btn" data-note="${esc(x.phrase)}" data-why="${esc(x.ko)}">+ 노트</button></div>`).join("")}</div>` : ""}`;
      bindNav();
      bindNoteBtns(pb, a.title);
    }

    async function analysisTab(t) {
      let an = S.analysis[a.id];
      if (!an) {
        pb.innerHTML = loading("글 전체를 분석하는 중… (10~30초)");
        const stop = ticking(pb, "글 전체를 분석하는 중…");
        try { an = await ensureAnalysis(a); }
        catch (err) { stop(); pb.innerHTML = `<div class="notice warn">${esc(err.message)}</div><button class="btn btn-sm" style="margin-top:10px" id="rt">다시 시도</button>`; $("#rt", pb).onclick = () => analysisTab(t); return; }
        stop();
        if (!panel || $(".sp-tabs .on", panel)?.dataset.t !== t) return;
        if (S.settings.showKw && readerRefresh) readerRefresh(); // 본문에 핵심 어휘 밑줄 다시 그리기
      }
      if (t === "vocab") {
        // 예문은 글에 나온 문장이라 글의 해석을 가져와요
        const flat = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        an.vocab.forEach((v) => { const e = flat(v.example), hit = e.length > 12 && sentsOf(a).find((x) => flat(x.en).includes(e) || e.includes(flat(x.en))); if (!v.example_ko && hit) v.example_ko = hit.ko; });
        pb.innerHTML = `<p class="small muted" style="margin-bottom:10px">이 글에서 자동으로 뽑은 핵심 어휘 ${an.vocab.length}개</p>` +
          an.vocab.map((v) => {
            const k = String(v.word).toLowerCase();
            return `<div class="kv"><div class="kv-top"><b>${esc(v.word)}</b> <span class="bb-pos">${esc(v.pos)}</span>${sayBtn(v.word, "sm")}<button class="mini-btn kv-save" data-k="${esc(k)}">${S.saved[k] ? "★" : "☆"}</button></div>
              <div class="kv-ko">${esc(v.ko)}</div><div class="kv-def">${esc(v.def)}</div><div class="kv-ex">“${esc(v.example)}”</div>${v.example_ko ? `<div class="wr-exko">${esc(v.example_ko)}</div>` : ""}</div>`;
          }).join("") + `<button class="btn btn-ghost btn-sm btn-block" id="saveAll" style="margin-top:10px">☆ 모두 단어장에 저장</button>`;
        const saveV = (v) => { const k = String(v.word).toLowerCase(); if (!S.saved[k]) S.saved[k] = { word: v.word, pos: v.pos, ko: v.ko, def: v.def, example: v.example, example_ko: v.example_ko || "", cat: a.cat, src: a.id, date: Date.now(), box: 0, due: 0 }; };
        $$(".kv-save", pb).forEach((b) => (b.onclick = () => {
          const v = an.vocab.find((x) => String(x.word).toLowerCase() === b.dataset.k);
          if (S.saved[b.dataset.k]) { unsave(b.dataset.k); b.textContent = "☆"; } else { saveV(v); b.textContent = "★"; }
          save();
        }));
        $("#saveAll", pb).onclick = () => { an.vocab.forEach(saveV); save(); $$(".kv-save", pb).forEach((b) => (b.textContent = "★")); toast(`${an.vocab.length}개 저장했어요`); };
      } else {
        pb.innerHTML = `
          <div class="sp-block thesis"><div class="sp-label">중심 주장 (Thesis)</div><div class="th-en">${esc(an.thesis)}</div><div class="th-ko">${esc(an.thesis_ko)}</div></div>
          <div class="sp-block"><div class="sp-label">주장과 근거</div>
            ${an.points.map((p, i) => `<div class="claim"><div class="cl-n">${i + 1}</div><div>
              <div class="cl-en">${esc(p.claim)}</div><div class="cl-ko">${esc(p.claim_ko)}</div>
              <div class="cl-ev"><span class="ev-type">${esc(p.evidence_type)}</span>${esc(p.evidence)}</div>
              ${p.strength ? `<div class="cl-st">⚖️ ${esc(p.strength)}</div>` : ""}</div></div>`).join("")}
          </div>
          ${an.structure ? `<div class="sp-block"><div class="sp-label">글의 구성</div><div class="pre">${esc(an.structure)}</div></div>` : ""}
          ${an.assumptions ? `<div class="sp-block"><div class="sp-label">숨은 전제</div><div>${esc(an.assumptions)}</div></div>` : ""}
          ${an.counter ? `<div class="sp-block counter"><div class="sp-label">예상 반론</div><div>${esc(an.counter)}</div></div>` : ""}
          ${an.questions.length ? `<div class="sp-block"><div class="sp-label">토론 질문</div>${an.questions.map((q) => `<div class="q">• ${esc(q)}</div>`).join("")}
            <a class="btn btn-sm btn-block" style="margin-top:10px" href="#/read/${a.id}/discuss">🗣️ 이 질문들로 토론하기</a></div>` : ""}`;
      }
    }
    showTab(tab);
  }

  function bindNoteBtns(root, src) {
    $$("[data-note]", root).forEach((b) => (b.onclick = () => {
      if (S.notes.some((n) => n.phrase === b.dataset.note)) { toast("이미 노트에 있어요"); return; }
      S.notes.unshift({ phrase: b.dataset.note, why: b.dataset.why || "", src: src || "", date: Date.now() });
      save(); b.textContent = "✓ 저장"; b.disabled = true; toast("표현 노트에 저장했어요");
    }));
  }

  /* ================= 요약 · 의견 쓰기 ================= */
  function writeAbout(id, kind) {
    const a = artOf(id);
    if (!a) return home();
    const isSum = kind === "summary";
    const an = S.analysis[id];
    const prev = S.writings.filter((w) => w.articleId === id && w.kind === kind);
    view.innerHTML = `
      ${back("#/read/" + id, "글로 돌아가기")}
      <div class="page-head"><h1>${isSum ? "📝 영어로 요약하기" : "💭 내 의견 쓰기"}</h1><p class="serif-s">${esc(a.title)}</p></div>
      <div class="card stack">
        ${isSum
          ? `<div class="notice">글의 <b>중심 주장</b>과 <b>핵심 근거 2~3개</b>를 내 말로 80~150단어 안에 정리해 보세요. 내 의견은 넣지 않아요.</div>
             <details class="hint-box"><summary>요약에 쓰기 좋은 표현</summary><div class="small">The author argues / contends that… · The text examines… · Drawing on…, the author shows… · A key point is that… · The author concludes that…</div></details>`
          : `<div class="notice">저자의 주장에 <b>동의/반대/부분 동의</b>하는지 밝히고, 이유와 예시를 들어 써 보세요 (100~200단어).</div>
             ${an ? `<div class="thesis-mini"><span class="sp-label">저자의 주장</span>${esc(an.thesis)}<div class="small muted">${esc(an.thesis_ko)}</div></div>` : ""}
             <details class="hint-box"><summary>의견 쓰기 표현</summary><div class="small">I largely agree with the author's view that… · While the author makes a compelling case for…, I'm not convinced that… · The argument overlooks… · A case in point is… · On balance, …</div></details>`}
        <details class="hint-box"><summary>원문 다시 보기</summary><div class="orig">${a.paragraphs.map((p) => `<p>${esc(p.map((s) => s[0]).join(" "))}</p>`).join("")}</div></details>
        <textarea class="input write-area" id="wa" rows="9" placeholder="${isSum ? "In this article, the author argues that…" : "I partly agree with the author…"}"></textarea>
        <div class="row-between"><span class="small muted" id="wc">0 words</span><button class="btn btn-sm" id="check">AI 첨삭 받기</button></div>
      </div>
      <div id="result"></div>
      ${prev.length ? `<div class="section-title">이전 기록 <small>${prev.length}개</small></div>${prev.slice().reverse().map((w) => `<details class="card prev"><summary>${new Date(w.date).toLocaleDateString()} · ${esc(w.text.slice(0, 60))}…</summary><div class="prev-body"></div></details>`).join("")}` : ""}`;

    const ta = $("#wa");
    const draftKey = "depth-draft-" + kind + "-" + id;
    ta.value = localStorage.getItem(draftKey) || "";
    const wc = () => ($("#wc").textContent = ta.value.split(/\s+/).filter(Boolean).length + " words");
    wc();
    ta.oninput = () => { wc(); localStorage.setItem(draftKey, ta.value); };
    $$(".prev").forEach((d, i) => d.addEventListener("toggle", () => { const w = prev.slice().reverse()[i]; const b = $(".prev-body", d); if (d.open && !b.innerHTML) { b.innerHTML = `<div class="my-text">${esc(w.text)}</div>` + reviewHtml(w.result, kind); bindNoteBtns(b, a.title); } }));
    $("#check").onclick = async () => {
      const text = ta.value.trim();
      if (text.split(/\s+/).length < 15) return toast("15단어 이상 써 주세요");
      const btn = $("#check"), out = $("#result");
      btn.disabled = true;
      out.innerHTML = loading("첨삭하는 중…");
      const stop = ticking(out, "첨삭하는 중…");
      try {
        const r = await AI.reviewWriting({ kind, text, article: { title: a.title, text: textOf(a) } });
        putWriting({ kind, text, result: r, articleId: id, date: Date.now() });
        localStorage.removeItem(draftKey);
        out.innerHTML = reviewHtml(r, kind) + (kind === "opinion" ? `<a class="btn btn-block" style="margin-top:12px" href="#/read/${id}/discuss">🗣️ 이 반론으로 토론 이어가기</a>` : "");
        bindNoteBtns(out, a.title);
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) { out.innerHTML = keepForLater({ kind, text, articleId: id }, isSum && an ? [an.thesis, ...(an.points || []).map((x) => x.claim)].join(" ") : "", err); }
      finally { stop(); btn.disabled = false; }
    };
  }

  // 첨삭 결과 공통 렌더
  /* ---------- 첨삭 대기: 인터넷이 없거나 AI가 안 될 때 모범 답안을 먼저 보여 주고, 연결되면 자동으로 첨삭 ---------- */
  function putWriting(w) {
    // 같은 문제의 대기 중이던 글은 새 글로 바꿔요
    S.writings = S.writings.filter((x) => { const old = x.result && x.result.pending && x.kind === w.kind && (w.prompt || w.articleId) && x.prompt === w.prompt && x.articleId === w.articleId; if (old) forget("wr", x.date); return !old; });
    S.writings.push(w); save(); studied();
  }
  function keepForLater(w, model, err) {
    const result = { pending: true, model, corrections: [], upgrade_notes: [] };
    putWriting(Object.assign({ date: Date.now(), result }, w));
    return `<div class="notice warn">${esc(err.message)}</div>${pendingHtml(result, w.kind, w.text)}`;
  }
  function pendingHtml(r, kind, text = "") {
    const mine = new Set((text.toLowerCase().match(/[a-z'’-]{4,}/g) || []));
    let hit = 0;
    const isT = !!TT[kind];
    const body = esc(r.model).replace(/&#?\w+;|[A-Za-z'’-]{4,}/g, (m) => (!isT && mine.has(m.toLowerCase()) ? (hit++, `<mark>${m}</mark>`) : m));
    return `<div class="review card"><div class="rv-good">⏳ 쓴 글은 저장했어요. 인터넷이 연결되면 자동으로 첨삭해 둘게요 (Writing › 첨삭 기록).</div>
      ${r.model ? `<div class="rv-sec"><div class="sp-label">📄 ${isT ? "모범 답안 틀" : kind === "summary" ? "글의 핵심 (비교해 보세요)" : "모범 답안"}</div><div class="model">${body}</div>
        ${isT ? "" : `<div class="small muted" style="margin-top:6px">${hit ? "색칠한 부분은 내가 쓴 단어와 겹쳐요. " : ""}답은 여러 가지예요. 뜻이 다 들어갔는지, 구조가 어떻게 다른지 비교해 보세요.</div><div class="row" style="margin-top:6px">${sayBtn(r.model, "sm")}</div>`}</div>` : ""}</div>`;
  }
  let flushing = false;
  async function flushPending() {
    const wait = S.writings.filter((w) => w.result && w.result.pending).slice(0, 8); // 무료 한도를 아끼려고 조금씩
    if (flushing || !wait.length || navigator.onLine === false) return 0;
    flushing = true;
    let n = 0;
    try {
      for (const { kind, date } of wait) {
        const find = () => S.writings.find((x) => x.kind === kind && x.date === date && x.result && x.result.pending);
        const w = find(); if (!w) continue;
        if (needReads(baseCat(w.articleId))) await loadReads(baseCat(w.articleId));
        const a = w.articleId && artOf(w.articleId);
        const r = kind === "compose" ? await AI.reviewCompose({ ko: w.prompt, model: w.result.model, text: w.text }) : await AI.reviewWriting({ kind, text: w.text, prompt: w.ask || w.prompt, article: a ? { title: a.title, text: textOf(a) } : undefined });
        if (kind === "lesson" || kind === "speaking") r.band = "";
        const cur = find(); if (!cur) continue; // 기다리는 동안 지웠거나 다시 쓴 글
        cur.result = r; delete cur.ask; save(); n++;
      }
    } catch (e) { console.warn("[pending]", e); }
    finally { flushing = false; }
    if (n) {
      toast(`✏️ 기다리던 글 ${n}개를 첨삭했어요 · Writing › 첨삭 기록`);
      if (/^#\/write(\/history\/\d+)?$/.test(location.hash)) route();
    }
    return n;
  }
  window.addEventListener("online", () => setTimeout(flushPending, 2000));
  setTimeout(flushPending, 5000);

  function reviewHtml(r, kind, text) {
    if (r.pending) return pendingHtml(r, kind, text);
    const SC = [["content", "내용"], ["organisation", "구성"], ["vocabulary", "어휘"], ["grammar", "문법"]];
    const sc = r.scores || {};
    const band = r.band && String(r.band).trim();
    return `<div class="review card">
      ${band ? `<div class="band"><span>TOEFL 예상 점수</span><b>${esc(band)}<small> / 5</small></b></div>` : ""}
      ${r.score ? `<div class="band"><span>영작 점수</span><b>${esc(r.score)}<small> / 10</small></b></div>` : ""}
      ${r.scores ? `<div class="scores">${SC.map(([k, l]) => { const v = Math.max(0, Math.min(10, +sc[k] || 0)); return `<div class="sc"><span>${l}</span><div class="bar"><i style="width:${v * 10}%"></i></div><b>${v}</b></div>`; }).join("")}</div>` : ""}
      ${r.overall ? `<div class="rv-overall">${esc(r.overall)}</div>` : ""}
      ${r.strengths ? `<div class="rv-good">👍 ${esc(r.strengths)}</div>` : ""}
      ${r.corrections.length ? `<div class="rv-sec"><div class="sp-label">✏️ 고칠 부분 ${r.corrections.length}개</div>${r.corrections.map((x) => `<div class="fix-item"><div class="chg"><span class="tag">${esc(x.type)}</span><del>${esc(x.wrong)}</del> → <ins>${esc(x.right)}</ins></div><div class="why">${esc(x.reason)}</div></div>`).join("")}</div>` : `<div class="ok-card" style="align-self:flex-start;display:inline-block;margin-top:10px">✓ 문법 오류가 없어요</div>`}
      ${r.upgraded ? `<div class="rv-sec"><div class="sp-label">🚀 업그레이드 버전</div><div class="upgraded">${esc(r.upgraded)}</div><div class="row" style="margin-top:6px">${sayBtn(r.upgraded, "sm")}<button class="mini-btn" data-copy="${esc(r.upgraded)}">복사</button></div></div>` : ""}
      ${r.upgrade_notes.length ? `<div class="rv-sec"><div class="sp-label">💎 훔쳐 갈 표현</div>${r.upgrade_notes.map((n) => `<div class="expr"><span><b>${esc(n.phrase)}</b><br/><span class="small muted">${esc(n.why)}</span></span><button class="mini-btn" data-note="${esc(n.phrase)}" data-why="${esc(n.why)}">+ 노트</button></div>`).join("")}</div>` : ""}
      ${r.model ? `<div class="rv-sec"><div class="sp-label">${kind === "summary" ? "📄 모범 요약" : kind === "upgrade" ? "🔁 다른 스타일" : kind === "lesson" || kind === "speaking" ? "📄 모범 답안" : kind === "compose" ? "📄 모범 영작" : "📄 5점 모범 답안"}</div><div class="model">${esc(r.model)}</div></div>` : ""}
      ${r.counterpoint ? `<div class="rv-sec counter"><div class="sp-label">🤔 AI의 반론</div><div>${esc(r.counterpoint)}</div></div>` : ""}
      ${r.next_step ? `<div class="rv-next">🎯 다음에 연습할 것: ${esc(r.next_step)}</div>` : ""}
    </div>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    navigator.clipboard && navigator.clipboard.writeText(b.dataset.copy).then(() => toast("복사했어요"));
  });

  /* ================= 대화 화면 공통 (자유 대화 · Deep Discussion) ================= */
  function mountChat({ root, c, send: callAI, who, onRole, suggestions }) {
    root.innerHTML = `<div class="chat-log" id="log"></div>
      ${suggestions && suggestions.length ? `<div class="sugg" id="sugg">${suggestions.map((s) => `<button>${esc(s)}</button>`).join("")}</div>` : ""}
      <div class="chat-input"><div id="chatIn"></div></div>`;
    const log = $("#log", root);
    const inp = answerBox({ placeholder: "영어로 (한국어도 돼요)…", onSubmit: (t) => send(t) });
    $("#chatIn", root).appendChild(inp.el);
    if ($("#sugg", root)) $$("#sugg button", root).forEach((b) => (b.onclick = () => { inp.input.value = ""; Speech.speak(b.textContent); toast("질문을 들려드렸어요. 답을 영어로 써 보세요"); }));

    function renderMsg(m) {
      const frag = document.createDocumentFragment();
      if (m.kind === "me") {
        const d = document.createElement("div");
        d.className = "msg me";
        d.innerHTML = `<div class="bub">${esc(m.text)}</div>`;
        frag.appendChild(d);
        if (m.fb) frag.appendChild(fbCard(m));
      } else {
        const d = document.createElement("div");
        d.className = "msg them";
        d.innerHTML = `<div class="who">${esc(who())}</div><div class="bub">${esc(m.en)}</div>
          <div class="tools"><button class="mini-btn" data-say="${esc(m.en)}">🔊 듣기</button><button class="mini-btn" data-say="${esc(m.en)}" data-rate="0.75">🐢</button><button class="mini-btn tr-btn">해석</button>${keepBtn(m.en, m.ko, 1)}</div>
          <div class="tr hidden">${esc(m.ko)}</div>`;
        $(".tr-btn", d).onclick = () => $(".tr", d).classList.toggle("hidden");
        frag.appendChild(d);
      }
      return frag;
    }
    function fbCard(m) {
      const f = m.fb;
      const box = document.createElement("div");
      const korean = /[가-힣]/.test(m.text);
      const up = f.upgrade && f.upgrade.trim() && f.upgrade.trim() !== (f.corrected || m.text).trim()
        ? `<div class="up-box"><div class="up-title">🚀 이렇게 말하면 더 좋아요</div><div class="up-text">${esc(f.upgrade)}</div>${f.upgrade_note ? `<div class="why">${esc(f.upgrade_note)}</div>` : ""}<div class="row" style="margin-top:6px">${sayBtn(f.upgrade, "sm")}<button class="mini-btn" data-note="${esc(f.upgrade)}" data-why="${esc(f.upgrade_note || "")}">+ 표현 노트</button></div></div>` : "";
      if (korean && f.corrected) {
        box.className = "fix-card";
        box.innerHTML = `<div class="fix-title">💡 영어로는 이렇게</div><div class="fixed">${sayBtn(f.corrected)}<span>${esc(f.corrected)}</span></div>${f.corrections.map((x) => `<div class="why">${esc(x.reason)}</div>`).join("")}${up}`;
      } else if (f.has_errors && f.corrections.length) {
        box.className = "fix-card";
        box.innerHTML = `<div class="fix-title">✏️ 고친 문장</div><div class="fixed">${sayBtn(f.corrected)}<span>${esc(f.corrected)}</span></div>
          ${f.corrections.map((x) => `<div class="fix-item"><div class="chg"><span class="tag">${esc(x.type)}</span><del>${esc(x.wrong)}</del> → <ins>${esc(x.right)}</ins></div><div class="why">${esc(x.reason)}</div></div>`).join("")}${up}
          ${f.tip ? `<div class="tip">💡 ${esc(f.tip)}</div>` : ""}`;
      } else {
        box.className = up ? "fix-card good" : "ok-card";
        box.innerHTML = up ? `<div class="fix-title ok">✓ 문법은 완벽해요</div>${up}${f.tip ? `<div class="tip">💡 ${esc(f.tip)}</div>` : ""}` : "✓ 완벽한 문장이에요!" + (f.tip ? ` · 💡 ${esc(f.tip)}` : "");
      }
      bindNoteBtns(box, "대화");
      return box;
    }
    function renderLog() { log.innerHTML = ""; c.ui.forEach((m) => log.appendChild(renderMsg(m))); }
    const scrollBottom = () => requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }));

    let busy = false;
    async function send(text) {
      if (busy) return;
      busy = true; inp.setDisabled(true);
      if (S.settings.autoSpeak) Speech.prime();
      const me = { kind: "me", text };
      c.ui.push(me); log.appendChild(renderMsg(me)); inp.clear();
      c.history.push(AI.userEntry(text));
      const typing = document.createElement("div");
      typing.className = "typing";
      typing.innerHTML = "<i></i><i></i><i></i><span class='typing-t'></span>";
      log.appendChild(typing); scrollBottom();
      const t0 = Date.now();
      const tt = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); const el = $(".typing-t", typing); if (el && s >= 3) el.textContent = ` 답장 쓰는 중… ${s}초`; }, 1000);
      try {
        const { data, modelEntry } = await callAI(c.history);
        c.history.push(modelEntry);
        me.fb = { has_errors: data.has_errors, corrected: data.corrected, corrections: data.corrections, upgrade: data.upgrade, upgrade_note: data.upgrade_note, tip: data.tip };
        c.ui.push({ kind: "bot", en: data.reply, ko: data.reply_ko });
        if (onRole) onRole(data.role);
        // 기록이 너무 길면 앞부분을 줄여요 (첫 인사 2개는 유지)
        if (c.history.length > 42) c.history.splice(2, c.history.length - 40);
        save(); studied();
        renderLog(); scrollBottom();
        if (S.settings.autoSpeak) Speech.speak(data.reply);
      } catch (err) {
        c.history.pop(); c.ui.pop();
        inp.input.value = text;
        renderLog();
        toast(err.message || "오류가 났어요");
      } finally {
        clearInterval(tt); typing.remove();
        busy = false; inp.setDisabled(false); inp.focus();
      }
    }
    renderLog(); scrollBottom();
    return { renderLog };
  }

  /* ================= Deep Discussion ================= */
  function discussView(id) {
    const a = artOf(id);
    if (!a) return home();
    const an = S.analysis[id];
    if (!S.discuss[id]) {
      const g = a.focus ? { reply: `Let's dig into “${a.title}”. This piece is built around the term “${a.focus.word}”. In your own words — and try to use “${a.focus.word}” yourself — what is the author really arguing, and are you convinced?`, reply_ko: `“${a.title}”에 대해 이야기해 봐요. 이 글의 핵심 단어는 “${a.focus.word}”${a.focus.ko ? `(${a.focus.ko})` : ""}예요. 저자의 주장이 뭔지 당신의 말로 설명해 주세요. “${a.focus.word}”를 직접 넣어서요. 그리고 설득됐나요?` } : { reply: `Let's dig into “${a.title}”. Before we get into the details — in your own words, what is the author really arguing here, and are you convinced?`, reply_ko: `“${a.title}”에 대해 깊이 이야기해 봐요. 세부 내용에 들어가기 전에, 저자가 진짜 주장하는 게 뭐라고 생각하는지 당신의 말로 설명해 주시겠어요? 그리고 설득됐나요?` };
      S.discuss[id] = { history: [AI.userEntry("[START]"), AI.modelEntry(Object.assign({ has_errors: false, corrected: "", corrections: [], upgrade: "", upgrade_note: "", tip: "", role: "" }, g))], ui: [{ kind: "bot", en: g.reply, ko: g.reply_ko }] };
      save();
    }
    const c = S.discuss[id];
    view.innerHTML = `
      ${back("#/read/" + id, "글로 돌아가기")}
      <div class="chat-head"><div class="ch-ico">🗣️</div><div style="flex:1;min-width:0"><div class="t">Deep Discussion</div><div class="s">${esc(a.title)}</div></div><button class="mini-btn" id="reset">🔄 새로</button></div>
      <p class="small muted" style="margin:-4px 2px 10px">틀린 문장은 고쳐 주고, 맞아도 <b>더 좋은 표현</b>을 알려 줘요. 🚀 표현은 노트에 모을 수 있어요.</p>
      <div class="chat-wrap" id="cw"></div>`;
    $("#reset").onclick = () => { if (confirm("토론 기록을 지우고 새로 시작할까요?")) { delete S.discuss[id]; save(); route(); } };
    mountChat({
      root: $("#cw"), c,
      who: () => "Discussion partner",
      send: (history) => AI.discuss({ history, article: { title: a.title, genre: a.genre, text: textOf(a), focus: a.focus } }),
      suggestions: c.ui.length < 3 && an ? an.questions.slice(0, 3) : null,
    });
  }

  /* ================= AI 자유 대화 ================= */
  const SCENARIOS = [
    { id: "free", icon: "☕", title: "자유 대화", hint: "일상 대화부터 시작해요" },
    { id: "interview", icon: "💼", title: "영어 면접", ai: "a sharp but fair hiring manager at an international design and cultural organisation", user: "a candidate interviewing for a senior project manager role", goal: "a realistic job interview with behavioural (STAR) and situational questions, follow-ups on vague answers", first: ["Thanks for coming in today. To kick things off, could you walk me through your background and what draws you to this role?", "오늘 와 주셔서 감사합니다. 먼저, 지금까지의 경력과 이 직무에 끌린 이유를 설명해 주시겠어요?"] },
    { id: "supervisor", icon: "🎓", title: "지도교수 면담", ai: "a demanding but supportive graduate supervisor (professor)", user: "a graduate student presenting a research idea", goal: "discuss, question and sharpen the research question, theory, method and literature", first: ["Come in, have a seat. So — you said you had a research idea you wanted to run past me. What's the question you're trying to answer?", "들어와서 앉아요. 그래서, 나한테 얘기해 보고 싶은 연구 아이디어가 있다고 했죠. 답하려는 질문이 뭔가요?"] },
    { id: "conference", icon: "🎤", title: "학회 Q&A", ai: "a critical audience member (an expert in the field) at an academic conference Q&A", user: "the speaker who has just presented a paper (the learner will first say briefly what the talk was about)", goal: "ask probing questions about method, evidence, limitations and implications", first: ["Thank you for a fascinating talk. Before I ask my question — could you remind us in a sentence or two what your main finding was?", "흥미로운 발표 감사합니다. 질문하기 전에, 주요 결과가 무엇이었는지 한두 문장으로 다시 말씀해 주시겠어요?"] },
    { id: "debate", icon: "⚔️", title: "토론 상대", ai: "a skilled debate opponent who always takes the opposite side of the learner's position and argues it rigorously but politely", user: "a debater", goal: "a structured civil debate on a motion the learner chooses", first: ["Alright, let's debate. Pick a motion — anything from 'Tourism does more harm than good' to 'AI art is real art' — and tell me which side you're on. I'll take the other.", "좋아요, 토론해 봐요. 주제를 하나 고르세요 — '관광은 득보다 실이 많다'부터 'AI 예술도 예술이다'까지 뭐든요. 어느 편인지 말해 주면 제가 반대편을 맡을게요."] },
    { id: "curator", icon: "🖼️", title: "갤러리 큐레이터", ai: "a contemporary art curator at a respected museum", user: "an artist/maker proposing an exhibition of their work", goal: "pitch meeting: concept, materials, audience, space and budget", first: ["Lovely to meet you. I've had a quick look at your portfolio — tell me, what's the idea behind the exhibition you'd like to propose?", "만나서 반가워요. 포트폴리오를 잠깐 봤어요. 제안하고 싶은 전시의 아이디어가 뭔지 말해 주세요."] },
    { id: "estate", icon: "🔑", title: "부동산 중개인", ai: "a smooth, slightly pushy letting agent in London", user: "a flat-hunter viewing a flat who wants to negotiate the rent and terms", goal: "viewing, asking about the lease, negotiating price and conditions", first: ["Here we are — lovely bright flat, just come on the market, and honestly, it won't last the weekend. What do you think so far?", "자, 여기예요. 밝고 좋은 집이고 막 매물로 나왔어요. 솔직히 주말을 못 넘길 거예요. 지금까지 어떠세요?"] },
    { id: "investor", icon: "📈", title: "투자자 피칭", ai: "a sceptical venture capital investor", user: "a founder pitching their startup", goal: "a tough pitch meeting: problem, market, traction, business model, risks", first: ["You've got ten minutes. What problem are you solving, and why should I care?", "10분 드릴게요. 어떤 문제를 해결하는 거고, 제가 왜 관심을 가져야 하죠?"] },
  ];
  const DEE_HELLO = ["Hey! I'm Dee. How's your day going? Tell me something you've been thinking about lately — big or small.", "안녕하세요! 저는 Dee예요. 오늘 하루 어때요? 요즘 생각하고 있는 걸 하나 얘기해 줘요. 큰 거든 작은 거든요."];
  const EMPTY_FB = { has_errors: false, corrected: "", corrections: [], upgrade: "", upgrade_note: "", tip: "", role: "" };

  function newChat(sc) {
    const s = SCENARIOS.find((x) => x.id === sc) || SCENARIOS[0];
    const g = s.first || DEE_HELLO;
    S.chat = { scenario: s.id, role: "", history: [AI.userEntry("[START]"), AI.modelEntry(Object.assign({}, EMPTY_FB, { reply: g[0], reply_ko: g[1] }))], ui: [{ kind: "bot", en: g[0], ko: g[1] }] };
    save();
  }

  function chatView() {
    AI.warm();
    if (!S.chat) newChat("free");
    const c = S.chat;
    const sc = SCENARIOS.find((x) => x.id === c.scenario) || SCENARIOS[0];
    const lv = S.settings.chatLevel;
    view.innerHTML = `
      <div class="topic-chips">${SCENARIOS.map((x) => `<button data-sc="${x.id}" class="${x.id === sc.id ? "on" : ""}">${x.icon} ${esc(x.title)}</button>`).join("")}</div>
      <div class="chat-head">
        <div class="ch-ico">${sc.icon}</div>
        <div style="flex:1;min-width:0"><div class="t" id="roleT"></div><div class="s">틀린 문장 교정 + 더 좋은 표현</div></div>
        <button class="mini-btn" id="reset">🔄 새 대화</button>
      </div>
      <div class="pill-group lvl-pills" id="lv">${[["daily", "Daily"], ["deep", "Deep"], ["academic", "Academic"]].map(([k, l]) => `<button data-l="${k}" class="${k === lv ? "on" : ""}">${l}</button>`).join("")}<span class="small muted" style="align-self:center;margin-left:4px">AI 말투 수준</span></div>
      ${sc.id === "free" ? `<details class="role-help" ${c.ui.length <= 1 ? "open" : ""}><summary>🎭 역할극 하는 법</summary><div class="small">첫 문장에서 역할을 정해 주면 그 캐릭터로 대화해요.<br/>예) <i>“너는 뉴욕 갤러리의 깐깐한 큐레이터고, 나는 작품을 팔러 온 작가야”</i><br/>예) <i>“You're my landlord in London and I'm complaining about the heating.”</i><br/>끝내려면 “역할극 그만” 또는 “let's stop the role-play”.</div></details>` : ""}
      ${Speech.isApple && S.settings.autoSpeak && !S.settings.voiceTipOff && !Speech.natural() ? `<div class="notice voice-tip"><span>🍎 아이폰·아이패드의 <b>무료 고품질 목소리</b>를 받으면 훨씬 자연스럽게 읽어 줘요. <a href="#/settings" style="text-decoration:underline">받는 법 보기</a></span><button class="link-btn" id="vtOff">닫기</button></div>` : ""}
      <div class="chat-wrap" id="cw"></div>`;
    if ($("#vtOff")) $("#vtOff").onclick = () => { S.settings.voiceTipOff = true; save(); $(".voice-tip").remove(); };
    const roleT = $("#roleT");
    const setRole = (r) => { c.role = r || ""; roleT.textContent = sc.id !== "free" ? `${sc.title} 역할극` : c.role ? `🎭 ${c.role}` : "Dee와 자유 대화"; };
    setRole(c.role);
    $$(".topic-chips button").forEach((b) => (b.onclick = () => {
      if (b.dataset.sc === c.scenario) return;
      if (c.ui.length > 2 && !confirm("지금 대화를 끝내고 새로 시작할까요?")) return;
      newChat(b.dataset.sc); route();
    }));
    $$("#lv button").forEach((b) => (b.onclick = () => {
      S.settings.chatLevel = b.dataset.l; save();
      $$("#lv button").forEach((x) => x.classList.toggle("on", x === b));
      toast({ daily: "편한 일상 대화체로 말할게요", deep: "조금 더 깊이 있는 대화로 이끌게요", academic: "학술 세미나 톤으로 말할게요" }[b.dataset.l]);
    }));
    $("#reset").onclick = () => { if (c.ui.length <= 1 || confirm("대화를 지우고 새로 시작할까요?")) { newChat(c.scenario); route(); } };
    mountChat({
      root: $("#cw"), c,
      who: () => (sc.id !== "free" ? sc.title : c.role ? "🎭 " + c.role : "Dee"),
      send: (history) => AI.chat({ history, level: S.settings.chatLevel, scenario: sc.ai ? sc : null }),
      onRole: (r) => { if (sc.id === "free") setRole(r); },
    });
  }

  /* ================= VOCAB ================= */
  /* ================= 단어 하나로 글 읽고 토론하기 ================= */
  async function wordFocusView(cat, word) {
    const c = catById(cat), k = word.toLowerCase();
    let v = S.saved[k];
    if (!v && c) { try { const { list } = await loadVocab(c.id); v = list.find((x) => x.word.toLowerCase() === k); } catch (e) {} }
    if (location.hash.indexOf("#/vocab/word/") !== 0) return;
    v = v || { word, pos: "", ko: "" };
    const lv = +(sessionStorage.getItem("depth-lv-word") || 2);
    const mine = Object.values(S.articles).filter((a) => a && a.focus && a.focus.word.toLowerCase() === k).sort((x, y) => y.created - x.created);
    view.innerHTML = `
      ${back(c ? "#/vocab/cat/" + c.id : "#/vocab", c ? c.ko + " 단어" : "Vocab")}
      <div class="page-head"><h1>📰 단어로 읽고 토론하기</h1><p>이 단어가 핵심인 글을 AI가 써 줘요. 다 읽고 나면 이 단어를 직접 써 보며 토론해요.</p></div>
      <div class="card focus-word">
        <div class="wr-top"><b>${esc(v.word)}</b><span class="bb-pos">${esc(v.pos || "")}</span><span style="flex:1"></span>${sayBtn(v.word, "sm")}</div>
        ${v.ko ? `<div class="wr-ko">${esc(v.ko)}</div>` : ""}
        ${v.example ? `<div class="wr-ex">${esc(v.example)}</div>` : ""}
        ${c ? `<div class="wr-cat">${c.icon} ${esc(c.ko)}</div>` : ""}
      </div>
      <div class="card stack" style="margin-top:12px">
        <b>글 수준</b>
        <div class="level-list" id="lvList">
          ${[1, 2, 3, 4, 5].map((n) => `<button data-lv="${n}" class="${n === lv ? "on" : ""}">${lvlTag(n)}<span><b>${LEVELS[n].name}</b><span class="small muted">${esc(AI.LEVEL_SPEC[n].words)} words</span></span></button>`).join("")}
        </div>
        <input class="input" id="topic" placeholder="(선택) 원하는 관점 — 예: 한국 사례, 윤리 문제, 최신 연구…" />
        <button class="btn btn-block" id="gen">✨ ‘${esc(v.word)}’ 중심의 글 만들기</button>
        <div id="genOut"></div>
      </div>
      ${mine.length ? `<div class="section-title">이 단어로 만든 글 <small>${mine.length}편</small></div>
      <div class="art-list">${mine.map((a) => articleCard(a) + `<a class="link-btn" style="display:block;margin:-2px 4px 10px" href="#/read/${a.id}/discuss">🗣️ 이 글로 토론하기</a>`).join("")}</div>` : ""}`;
    let level = lv;
    $$("#lvList button").forEach((b) => (b.onclick = () => {
      level = +b.dataset.lv; sessionStorage.setItem("depth-lv-word", level);
      $$("#lvList button").forEach((x) => x.classList.toggle("on", x === b));
    }));
    $("#gen").onclick = async () => {
      const btn = $("#gen"), out = $("#genOut");
      btn.disabled = true;
      out.innerHTML = loading("AI가 글을 쓰고 번역하는 중… (보통 15~40초)");
      const stop = ticking(out, "AI가 글을 쓰고 번역하는 중…");
      try {
        const focus = { word: v.word, ko: v.ko || "" };
        const data = await AI.generateArticle({ category: c ? c.en : "General academic English", level, topic: $("#topic").value.trim(), focus, avoid: mine.map((a) => a.title) });
        const a = articleFromAI(data, { cat: c ? c.id : "", level, source: "ai", focus });
        if (!a.paragraphs.length) throw new Error("글이 비어 있어요. 다시 시도해 주세요.");
        S.articles[a.id] = a; save();
        location.hash = "#/read/" + a.id;
      } catch (err) {
        out.innerHTML = `<div class="notice warn">${esc(err.message)}</div>`;
      } finally { stop(); btn.disabled = false; }
    };
  }

  // 분야별 단어 파일(js/data/vocab/<id>.json)은 그 분야를 열 때만 불러와요
  const vocabCache = {};
  async function loadVocab(id) {
    if (vocabCache[id]) return vocabCache[id];
    const c = catById(id);
    let subs;
    try {
      const r = await fetch(`js/data/vocab/${id}.json`);
      if (!r.ok) throw new Error(r.status);
      subs = (await r.json()).subs;
    } catch (e) {
      subs = [{ en: "Core", ko: "핵심", words: c.vocab }];
    }
    const list = [], seen = new Set();
    subs.forEach((s, si) => s.words.forEach(([word, pos, ko, example, example_ko]) => {
      const k = word.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      list.push({ word, pos, ko, example, example_ko: koOf(example, example_ko), sub: si, cat: id });
    }));
    (S.extraVocab[id] || []).forEach((w) => { const k = w.word.toLowerCase(); if (!seen.has(k)) { seen.add(k); list.push(Object.assign({ sub: -1, cat: id }, w)); } });
    return (vocabCache[id] = { subs, list });
  }
  const vocabCount = (c) => (c.count || c.vocab.length) + (S.extraVocab[c.id] || []).length;
  const vstat = (w) => S.vstats[w.toLowerCase()] || [0, 0];
  const mastered = (w) => { const [ok, ng] = vstat(w); return ok >= 2 && ok > ng; };
  // 자주 틀리는 단어: 틀린 횟수보다 2번 더 맞힐 때까지 날마다 복습에 나와요
  const weak = (w) => { const [ok, ng] = vstat(w); return ng > 0 && ok < ng + 2; };
  const norm = (s) => String(s || "").toLowerCase();
  function matchWord(v, q) { q = norm(q).trim(); return !q || norm(v.word).includes(q) || norm(v.ko).includes(q) || norm(v.example).includes(q); }

  function vocabTabs(cur) {
    return `<div class="seg seg4">${[["", "분야별"], ["quiz", "문제 풀기"], ["saved", "내 단어장"], ["review", "카드 복습"]].map(([k, l]) => `<a href="#/vocab${k ? "/" + k : ""}" class="${cur === k ? "on" : ""}">${l}</a>`).join("")}</div>`;
  }

  function vocabView(sub, arg, arg2) {
    if (sub === "saved") return savedView();
    if (sub === "review") return reviewView(arg);
    if (sub === "cat") return vocabCat(arg, arg2);
    if (sub === "word") return wordFocusView(arg, arg2 || "");
    if (sub === "quiz") return arg ? quizSetup(arg) : quizHome();
    const total = CATS.reduce((n, c) => n + vocabCount(c), 0);
    view.innerHTML = `
      <div class="page-head"><h1>Specialized Vocabulary</h1><p>${CATS.length}개 분야 · 전문 어휘 ${total.toLocaleString()}개</p></div>
      ${vocabTabs("")}
      <div class="search-box"><input class="input" id="gq" placeholder="🔍 전체 분야에서 검색 (영어·한국어)" autocomplete="off" /></div>
      <div id="gres"></div>
      <div class="vocab-cats" id="vcats">${CATS.map((c) => `<a href="#/vocab/cat/${c.id}" class="vc"><span>${c.icon}</span><span class="vc-t"><b>${esc(c.en)}</b><span class="small muted">${esc(c.ko)} · ${vocabCount(c)}개</span></span><span class="ic-arrow">›</span></a>`).join("")}</div>`;
    let tm;
    $("#gq").oninput = (e) => {
      clearTimeout(tm);
      const q = e.target.value.trim();
      tm = setTimeout(async () => {
        if (q.length < 2) { $("#gres").innerHTML = ""; $("#vcats").classList.remove("hidden"); return; }
        $("#gres").innerHTML = loading("검색 중…");
        const all = await Promise.all(CATS.map((c) => loadVocab(c.id)));
        if ($("#gq").value.trim() !== q) return;
        const hits = [];
        all.forEach((d) => d.list.forEach((v) => { if (matchWord(v, q)) hits.push(v); }));
        // 단어 자체가 일치하는 것을 먼저
        hits.sort((a, b) => (norm(b.word).startsWith(norm(q)) - norm(a.word).startsWith(norm(q))) || (norm(b.word).includes(norm(q)) - norm(a.word).includes(norm(q))));
        $("#vcats").classList.add("hidden");
        $("#gres").innerHTML = `<p class="small muted" style="margin:0 2px 8px">${hits.length}개 찾음${hits.length > 60 ? " · 위 60개만 보여요" : ""}</p><div class="word-list" id="gl">${hits.slice(0, 60).map((v) => wordRow(v, true)).join("")}</div>`;
        bindWordRows($("#gl"), hits);
      }, 250);
    };
  }

  async function vocabCat(id, subArg) {
    const c = catById(id);
    if (!c) return vocabView();
    view.innerHTML = `${back("#/vocab", "분야 목록")}<div class="page-head"><h1>${c.icon} ${esc(c.en)}</h1><p>${esc(c.ko)}</p></div>${loading("단어를 불러오는 중…")}`;
    const { subs, list } = await loadVocab(id);
    if (location.hash.indexOf("#/vocab/cat/" + id) !== 0) return;
    let sub = subArg != null && subArg !== "" ? +subArg : null;
    let q = "", shown = 50;
    let hide = sessionStorage.getItem("mongle-hideko") === "1";
    const subCount = (i) => list.filter((v) => v.sub === i).length;
    const doneN = list.filter((v) => mastered(v.word)).length;
    view.innerHTML = `
      ${back("#/vocab", "분야 목록")}
      <div class="page-head"><h1>${c.icon} ${esc(c.en)}</h1><p>${esc(c.ko)} · ${list.length}개 · 익힌 단어 ${doneN}개</p></div>
      <div class="prog"><i style="width:${(doneN / list.length) * 100}%"></i></div>
      <div class="grid-2" style="margin:14px 0 12px"><a class="btn" id="goQuiz" href="#/vocab/quiz/${id}">🧩 문제 풀기</a><a class="btn btn-ghost" href="#/vocab/review/${id}">🃏 카드 복습</a></div>
      <div class="search-box"><input class="input" id="q" placeholder="🔍 이 분야에서 검색" autocomplete="off" /></div>
      <div class="topic-chips sub-chips" id="subs">
        <button data-s="" class="${sub == null ? "on" : ""}">전체 ${list.length}</button>
        ${subs.map((s, i) => `<button data-s="${i}" class="${sub === i ? "on" : ""}">${esc(s.ko)} ${subCount(i)}</button>`).join("")}
        ${list.some((v) => v.sub === -1) ? `<button data-s="-1" class="${sub === -1 ? "on" : ""}">✨ AI 추가 ${subCount(-1)}</button>` : ""}
      </div>
      <div class="row-between" style="margin-bottom:10px"><span class="small muted" id="cnt"></span><button class="tog ${hide ? "on" : ""}" id="hideKo">뜻 가리기</button></div>
      <div class="word-list ${hide ? "hide-ko" : ""}" id="wl"></div>
      <button class="btn btn-ghost btn-block hidden" style="margin-top:12px" id="moreList">더 보기</button>
      <button class="btn btn-ghost btn-block" style="margin-top:14px" id="more">✨ AI로 12개 더 만들기</button>
      <a class="btn btn-ghost btn-block" style="margin-top:8px" href="#/cat/${id}">📰 이 분야 읽기 자료</a>`;
    const filtered = () => list.filter((v) => (sub == null || v.sub === sub) && matchWord(v, q));
    function draw() {
      const f = filtered();
      $("#cnt").textContent = `${f.length}개${sub != null && subs[sub] ? " · " + subs[sub].en : ""}`;
      $("#wl").innerHTML = f.length ? f.slice(0, shown).map((v) => wordRow(v)).join("") : `<div class="card center small muted">검색 결과가 없어요</div>`;
      bindWordRows($("#wl"), f);
      $("#moreList").classList.toggle("hidden", f.length <= shown);
      $("#moreList").textContent = `더 보기 (${f.length - shown}개 남음)`;
      $("#goQuiz").href = `#/vocab/quiz/${id}` + (sub != null ? "/" + sub : "");
    }
    draw();
    $$("#subs button").forEach((b) => (b.onclick = () => {
      sub = b.dataset.s === "" ? null : +b.dataset.s; shown = 50;
      $$("#subs button").forEach((x) => x.classList.toggle("on", x === b));
      draw();
    }));
    let tm;
    $("#q").oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value; shown = 50; draw(); }, 150); };
    $("#moreList").onclick = () => { shown += 50; draw(); };
    $("#hideKo").onclick = (e) => { hide = !hide; sessionStorage.setItem("mongle-hideko", hide ? "1" : "0"); e.currentTarget.classList.toggle("on", hide); $("#wl").classList.toggle("hide-ko", hide); };
    $("#more").onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "만드는 중…";
      try {
        const words = await AI.moreVocab({ category: c.en, exclude: list.map((v) => v.word) });
        const have = new Set(list.map((v) => v.word.toLowerCase()));
        const fresh = words.filter((w) => w.word && !have.has(w.word.toLowerCase()));
        S.extraVocab[id] = (S.extraVocab[id] || []).concat(fresh); save();
        delete vocabCache[id];
        toast(`${fresh.length}개 추가했어요`);
        route();
      } catch (err) { toast(err.message); b.disabled = false; b.textContent = "✨ AI로 12개 더 만들기"; }
    };
  }

  function wordRow(v, showCat) {
    const k = v.word.toLowerCase();
    const c = showCat && catById(v.cat);
    return `<div class="wr" data-k="${esc(k)}">
      <div class="wr-top"><b>${esc(v.word)}</b><span class="bb-pos" style="white-space:nowrap">${pairOf(v.word) ? "짝꿍" : esc(v.pos || "")}</span>${mastered(v.word) ? `<span class="mst" title="문제에서 익힌 단어">✓</span>` : ""}<span style="flex:1"></span><a class="wr-go" href="#/vocab/word/${esc(v.cat || "-")}/${encodeURIComponent(v.word)}" title="이 단어로 글 읽고 토론하기">📰<span class="wg-t"> 글·토론</span></a>${sayBtn(v.word, "sm")}<button class="star ${S.saved[k] ? "on" : ""}" aria-label="저장">${S.saved[k] ? "★" : "☆"}</button></div>
      <div class="wr-ko">${esc(v.ko)}</div>
      ${v.example ? `<div class="wr-ex">${esc(v.example)} <button class="mini-btn" data-say="${esc(v.example)}">🔊</button> ${keepBtn(v.example, koOf(v.example, v.example_ko), 1)}</div>` : ""}
      ${koOf(v.example, v.example_ko) ? `<div class="wr-exko">${esc(koOf(v.example, v.example_ko))}</div>` : ""}
      ${v.nuance ? `<div class="ls-tip">💡 ${esc(v.nuance)}</div>` : ""}
      ${c ? `<div class="wr-cat">${c.icon} ${esc(c.ko)}</div>` : ""}
    </div>`;
  }
  function saveWord(v) {
    const k = v.word.toLowerCase();
    if (!S.saved[k]) S.saved[k] = { word: v.word, pos: v.pos || "", ko: v.ko, def: v.def || "", example: v.example || "", example_ko: v.example_ko || "", cat: v.cat || "", date: Date.now(), box: 0, due: 0 };
  }
  function bindWordRows(root, list) {
    $$(".wr", root).forEach((row) => {
      $(".wr-ko", row).onclick = () => row.classList.toggle("peek");
      $(".star", row).onclick = (e) => {
        const k = row.dataset.k, v = list.find((x) => x.word.toLowerCase() === k);
        if (S.saved[k]) { unsave(k); e.currentTarget.textContent = "☆"; e.currentTarget.classList.remove("on"); }
        else { saveWord(v); e.currentTarget.textContent = "★"; e.currentTarget.classList.add("on"); }
        save();
      };
    });
  }
  function savedView() {
    const list = Object.values(S.saved).sort((a, b) => b.date - a.date);
    const due = list.filter((w) => (w.due || 0) <= Date.now()).length;
    view.innerHTML = `
      <div class="page-head"><h1>내 단어장</h1><p>${list.length}개 · 오늘 복습할 단어 ${due}개 · 문제에서 틀린 단어도 자동으로 모여요</p></div>
      ${vocabTabs("saved")}
      <a class="vc" href="#/write/sentences" style="margin-bottom:12px"><span>⭐</span><span class="vc-t"><b>저장한 문장 · 표현</b><span class="small muted">${S.notes.length}개</span></span><span class="ic-arrow">›</span></a>
      ${list.length ? `<div class="grid-2" style="margin-bottom:12px"><a class="btn" href="#/vocab/quiz/saved">🧩 문제 풀기</a><a class="btn btn-ghost" href="#/vocab/review">🃏 카드 복습 (${due})</a></div>
        <div class="search-box"><input class="input" id="q" placeholder="🔍 내 단어장에서 검색" autocomplete="off" /></div>
        <div class="word-list" id="wl"></div>`
        : `<div class="card center muted">아직 저장한 단어가 없어요.<br/>읽기 자료나 분야별 어휘에서 ☆를 누르거나, 문제에서 틀리면 여기에 모여요.</div>`}`;
    if (!list.length) return;
    const draw = (q) => { const f = list.filter((v) => matchWord(v, q)); $("#wl").innerHTML = f.map((v) => wordRow(v, true)).join(""); bindWordRows($("#wl"), f); };
    draw("");
    $("#q").oninput = (e) => draw(e.target.value);
  }

  /* ---------- 단어 문제 ---------- */
  const QMODES = [
    ["mix", "🎲 섞어서", "아래 네 가지를 골고루"],
    ["ko", "영 → 한", "단어를 보고 뜻 고르기"],
    ["en", "한 → 영", "뜻을 보고 단어 고르기"],
    ["blank", "빈칸 채우기", "예문 빈칸에 맞는 단어 고르기"],
    ["spell", "철자 쓰기", "뜻·예문 보고 단어 직접 쓰기"],
  ];
  function quizHome() {
    const savedN = Object.keys(S.saved).length;
    view.innerHTML = `
      <div class="page-head"><h1>단어 문제</h1><p>분야를 고르면 4가지 유형으로 문제를 내요. 틀린 단어는 내 단어장에 자동 저장돼요.</p></div>
      ${vocabTabs("quiz")}
      ${savedN ? `<a class="vc" href="#/vocab/quiz/saved" style="margin-bottom:10px"><span>⭐</span><span class="vc-t"><b>내 단어장</b><span class="small muted">${savedN}개</span></span><span class="ic-arrow">›</span></a>` : ""}
      <a class="vc" href="#/vocab/quiz/all" style="margin-bottom:10px"><span>🌐</span><span class="vc-t"><b>전체 분야 섞어서</b><span class="small muted">모든 분야에서 무작위</span></span><span class="ic-arrow">›</span></a>
      <div class="vocab-cats">${CATS.map((c) => `<a href="#/vocab/quiz/${c.id}" class="vc"><span>${c.icon}</span><span class="vc-t"><b>${esc(c.en)}</b><span class="small muted">${esc(c.ko)} · ${vocabCount(c)}개</span></span><span class="ic-arrow">›</span></a>`).join("")}</div>`;
  }

  async function quizPool(scope, sub) {
    if (scope === "saved") return { pool: Object.values(S.saved).map((w) => Object.assign({}, w)), dist: null, title: "내 단어장" };
    if (scope === "all") {
      const all = await Promise.all(CATS.map((c) => loadVocab(c.id)));
      const list = all.flatMap((d) => d.list);
      return { pool: list, dist: list, title: "전체 분야" };
    }
    const c = catById(scope);
    const { subs, list } = await loadVocab(scope);
    const pool = sub != null ? list.filter((v) => v.sub === sub) : list;
    return { pool, dist: list, title: `${c.icon} ${c.ko}${sub != null && subs[sub] ? " · " + subs[sub].ko : ""}` };
  }

  async function quizSetup(scope) {
    const subArg = location.hash.split("/")[4];
    const sub = subArg != null && subArg !== "" ? +subArg : null;
    view.innerHTML = loading("문제를 준비하는 중…");
    const { pool, dist, title } = await quizPool(scope, sub);
    if (!pool.length) { view.innerHTML = `${back("#/vocab/quiz", "단어 문제")}<div class="card center muted">문제로 낼 단어가 없어요</div>`; return; }
    const mode = sessionStorage.getItem("mongle-qmode") || "mix";
    const n = +(sessionStorage.getItem("mongle-qn") || 10);
    const newN = pool.filter((v) => !S.vstats[v.word.toLowerCase()]).length;
    const wrongN = pool.filter((v) => { const [ok, ng] = vstat(v.word); return ng > 0 && ng >= ok; }).length;
    view.innerHTML = `
      ${back(scope === "saved" ? "#/vocab/saved" : scope === "all" ? "#/vocab/quiz" : "#/vocab/cat/" + scope + (sub != null ? "/" + sub : ""), "뒤로")}
      <div class="page-head"><h1>단어 문제</h1><p>${title} · ${pool.length}개 · 처음 보는 단어 ${newN}개${wrongN ? ` · 약한 단어 ${wrongN}개` : ""}</p></div>
      <div class="card stack">
        <b>문제 유형</b>
        <div class="level-list" id="modes">${QMODES.map(([k, l, d]) => `<button data-m="${k}" class="${k === mode ? "on" : ""}"><span><b>${l}</b><span class="small muted">${d}</span></span></button>`).join("")}</div>
        <b>문제 수</b>
        <div class="pill-group" id="ns">${[10, 20, 30].map((x) => `<button data-n="${x}" class="${x === n ? "on" : ""}">${x}문제</button>`).join("")}</div>
        ${wrongN ? `<label class="row" style="font-weight:700;cursor:pointer"><input type="checkbox" id="weak" style="width:20px;height:20px;accent-color:var(--ink)" /> 약한 단어만 (${wrongN}개)</label>` : ""}
        <button class="btn btn-block" id="start">시작하기</button>
      </div>`;
    let m = mode, cnt = n;
    $$("#modes button").forEach((b) => (b.onclick = () => { m = b.dataset.m; sessionStorage.setItem("mongle-qmode", m); $$("#modes button").forEach((x) => x.classList.toggle("on", x === b)); }));
    $$("#ns button").forEach((b) => (b.onclick = () => { cnt = +b.dataset.n; sessionStorage.setItem("mongle-qn", cnt); $$("#ns button").forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#start").onclick = () => {
      let p = pool;
      if ($("#weak") && $("#weak").checked) p = pool.filter((v) => { const [ok, ng] = vstat(v.word); return ng > 0 && ng >= ok; });
      runQuiz(pickWeighted(p, cnt), dist || pool, m, () => quizSetup(scope));
    };
  }

  // 처음 보는 단어·틀린 단어를 더 자주, 익힌 단어는 가끔
  function pickWeighted(pool, n) {
    const w = pool.map((v) => { const [ok, ng] = vstat(v.word); return { v, r: Math.random() * (ok + ng === 0 ? 3 : 1 + ng * 2 - Math.min(ok, 3) * 0.3) }; });
    return w.sort((a, b) => b.r - a.r).slice(0, n).map((x) => x.v);
  }

  function blankOf(example, word) {
    if (!example) return null;
    const parts = word.split(/\s+/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const stem = (p) => (p.length > 4 ? p.replace(/(e|y)$/i, "") : p);
    const re = new RegExp("\\b" + parts.map((p, i) => (i === parts.length - 1 ? stem(p) + "[a-z]*" : p)).join("[\\s-]+") + "\\b", "i");
    const m = example.match(re);
    if (!m) return null;
    return { text: example.replace(re, "_____"), answer: m[0] };
  }

  // 문제 결과 기록: 틀리면 단어장에 담고, 맞히면 다음 복습을 늦춰요
  function recordWord(v, ok) {
    const k = v.word.toLowerCase();
    const s = S.vstats[k] || [0, 0];
    s[ok ? 0 : 1]++;
    S.vstats[k] = s;
    if (!ok) { saveWord(v); const sv = S.saved[k]; sv.box = 0; sv.due = 0; delete S.srs[k]; }
    else if (S.saved[k]) { const sv = S.saved[k]; sv.box = weak(k) ? 1 : Math.min(5, (sv.box || 0) + 1); sv.due = new Date().setHours(0, 0, 0, 0) + GAPS[sv.box] * 864e5; } // 날짜가 바뀌면 바로 나오게
    save();
  }
  function runQuiz(items, dist, mode, onAgain) {
    const modes = ["ko", "en", "blank", "spell"];
    const qs = items.map((v, i) => {
      let m = mode === "mix" ? modes[i % 4] : mode;
      const bl = blankOf(v.example, v.word);
      if ((m === "blank" || m === "spell") && !bl && m === "blank") m = "ko";
      return { v, m, bl };
    });
    shuffleInPlace(qs); Speech.preload(qs.flatMap((q) => [q.v.word, q.v.example]));
    let i = 0, score = 0;
    const hist = [];
    const wrong = [], total = qs.length; // 틀린 문제는 뒤에 다시 끼워 넣어요 (점수는 첫 답만)
    function distractors(v, key) {
      const samePos = dist.filter((x) => x.word !== v.word && x[key] !== v[key] && (x.pos || "") === (v.pos || ""));
      const any = dist.filter((x) => x.word !== v.word && x[key] !== v[key]);
      const pick = shuffle(samePos.length >= 3 ? samePos : any).slice(0, 3);
      return shuffle([v, ...pick]);
    }
    function show() {
      Speech.stop();
      if (i >= qs.length) return finish();
      const { v, m, bl, retry } = qs[i];
      let prompt = "", body = "";
      if (m === "ko") {
        prompt = `${quizTop(`${retry ? "🔁 다시 · " : ""}이 단어의 뜻은?`, `맞힘 ${score}`)}<div class="q-word">${esc(v.word)} <span class="q-side">${v.pos ? `<span class="bb-pos">${esc(v.pos)}</span>` : ""}${sayBtn(v.word, "sm")}</span></div>`;
        body = `<div class="choices">${distractors(v, "ko").map((x) => `<button data-w="${esc(x.word)}">${esc(x.ko)}</button>`).join("")}</div>`;
      } else if (m === "en") {
        prompt = `${quizTop(`${retry ? "🔁 다시 · " : ""}이 뜻의 영어 단어는?`, `맞힘 ${score}`)}<div class="q-word ko">${esc(v.ko)}</div>${v.pos ? `<div class="center small muted">${esc(v.pos)}</div>` : ""}`;
        body = `<div class="choices en">${distractors(v, "word").map((x) => `<button data-w="${esc(x.word)}">${esc(x.word)}</button>`).join("")}</div>`;
      } else if (m === "blank") {
        prompt = `${quizTop(`${retry ? "🔁 다시 · " : ""}빈칸에 알맞은 단어는?`, `맞힘 ${score}`)}<div class="q-sent">${esc(bl.text)}</div>${v.example_ko ? `<div class="center small muted" style="margin-top:6px">${esc(v.example_ko)}</div>` : ""}`;
        body = `<div class="choices en">${distractors(v, "word").map((x) => `<button data-w="${esc(x.word)}">${esc(x.word)}</button>`).join("")}</div>`;
      } else {
        const hint = v.word.replace(/[A-Za-z]/g, (ch, idx) => (idx === 0 ? ch : "_")).split("").join(" ");
        prompt = `${quizTop(`${retry ? "🔁 다시 · " : ""}뜻에 맞는 단어를 써 보세요`, `맞힘 ${score}`)}<div class="q-word ko">${esc(v.ko)}</div>${bl ? `<div class="q-sent small">${esc(bl.text)}</div>` : ""}<div class="center q-hint">${esc(hint)} <span class="small muted">(${v.word.length}글자)</span></div>`;
        body = `<div class="answer-box spell"><input id="sp" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="영어로 입력" /><button class="send-btn" id="spGo">${ICON.send}</button></div><button class="link-btn" id="giveup" style="margin-top:10px">모르겠어요</button>`;
      }
      const nth = qs.slice(0, i + 1).filter((x) => !x.retry).length; // 다시 나온 문제는 세지 않아요
      focusBar(location.hash, "문제 고르기", (nth - (retry ? 0 : 1)) / total * 100, `${nth} / ${total}`, "🧩 단어 문제");
      view.innerHTML = `<div class="quiz-card">${prompt}</div>${body}<div id="fb" class="fb" aria-live="polite"></div>`;
      bindPast(hist);
      const answer = (ok, picked) => {
        if (!retry) { if (ok) score++; else wrong.push(v); recordWord(v, ok); }
        if (!ok) qs.splice(Math.min(i + 4, qs.length), 0, { v, m, bl, retry: true });
        $$(".choices button").forEach((b) => { b.disabled = true; if (b.dataset.w === v.word) b.classList.add("right"); else if (b.dataset.w === picked) b.classList.add("wrong"); });
        if ($("#sp")) { $("#sp").disabled = true; $("#spGo").disabled = true; $("#giveup").remove(); }
        $("#fb").innerHTML = `<div class="q-fb ${ok ? "ok" : "ng"}">
          <div class="q-fb-t">${ok ? "정답이에요! 👏" : "아쉬워요 · 내 단어장에 담았어요"}</div>
          <div class="row" style="gap:8px"><b class="q-ans">${esc(v.word)}</b><span class="bb-pos">${esc(v.pos || "")}</span>${sayBtn(v.word, "sm")}<span class="q-ko">${esc(v.ko)}</span></div>
          ${v.example ? `<div class="wr-ex">${esc(v.example)}</div>` : ""}${koOf(v.example, v.example_ko) ? `<div class="wr-exko">${esc(koOf(v.example, v.example_ko))}</div>` : ""}
          ${ok ? `<button class="btn btn-block" id="nx" style="margin-top:12px">${i + 1 < qs.length ? "다음 문제" : "결과 보기"}</button>` : copyHtml(i + 1 >= qs.length)}</div>`;
        const next = () => { i++; show(); };
        $("#nx").onclick = next;
        glossOpts((b) => { const x = dist.concat(v).find((y) => y.word === b.dataset.w); return x && (m === "ko" ? x.word : x.ko); });
        sayAnswer(wordSay(v.word, v.example));
        keepQ(hist, [$(".quiz-card"), $(".choices") || $("#sp").parentNode, $("#fb")]);
        if (ok) $("#nx").focus({ preventScroll: true }); else bindCopy(v.word, next, m === "spell");
      };
      $$(".choices button").forEach((b) => (b.onclick = () => answer(b.dataset.w === v.word, b.dataset.w)));
      if (m === "spell") {
        const cleanA = (s) => s.toLowerCase().replace(/[^a-z]/g, "");
        const go = () => { const t = $("#sp").value.trim(); if (!t) return; answer(cleanA(t) === cleanA(v.word) || (bl && cleanA(t) === cleanA(bl.answer)), null); };
        $("#spGo").onclick = go;
        $("#sp").onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if ($("#nx")) $("#nx").click(); else go(); } };
        $("#giveup").onclick = () => answer(false, null);
        $("#sp").focus();
      }
    }
    function finish() {
      studied(); document.body.classList.remove("focus", "qpast");
      const pct = Math.round((score / total) * 100);
      view.innerHTML = `
        <div class="page-head"><h1>결과</h1></div>
        <div class="card center"><div style="font-size:44px">${pct >= 90 ? "🏆" : pct >= 70 ? "✨" : pct >= 50 ? "💪" : "📚"}</div>
          <div class="score-big">${score} / ${total}</div><div class="muted small">${pct}% 정답</div>
          <div class="grid-2" style="margin-top:16px">${wrong.length ? `<button class="btn" id="retry">틀린 ${wrong.length}개 다시</button>` : `<a class="btn" href="#/vocab/quiz">다른 분야</a>`}<button class="btn btn-ghost" id="again">새 문제</button></div>
        </div>
        ${wrong.length ? `<div class="section-title">틀린 단어 <small>내 단어장에 저장됨</small></div><div class="word-list">${wrong.map((v) => wordRow(v)).join("")}</div>` : ""}`;
      if (wrong.length) { bindWordRows(view, wrong); $("#retry").onclick = () => runQuiz(shuffle(wrong), dist, mode, onAgain); }
      $("#again").onclick = onAgain;
    }
    show();
  }
  function shuffleInPlace(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // 간격 반복 카드 (박스 0~5: 다음 복습까지 0,1,3,7,16,35일)
  const GAPS = [0, 1, 3, 7, 16, 35];
  async function reviewView(arg) {
    let pool;
    if (arg && catById(arg)) pool = shuffle((await loadVocab(arg)).list).slice(0, 15);
    else pool = shuffle(Object.values(S.saved).filter((w) => (w.due || 0) <= Date.now())).sort((a, b) => weak(b.word) - weak(a.word)).slice(0, 30); // 자주 틀린 단어 먼저
    const tabs = vocabTabs("review");
    if (!pool.length) {
      view.innerHTML = `<div class="page-head"><h1>카드 복습</h1><p>간격 반복으로 오래 기억해요</p></div>${tabs}
        <div class="card center"><div style="font-size:40px">🎉</div><b>오늘 복습할 단어가 없어요</b><p class="small muted" style="margin-top:6px">단어를 저장하거나 문제를 풀면 복습할 단어가 생겨요.</p></div>`;
      return;
    }
    let i = 0, known = 0;
    const total = pool.length, again = new Set(); // 몰랐던 카드는 잠시 뒤 다시
    const show = () => {
      if (i >= pool.length) {
        view.innerHTML = `<div class="page-head"><h1>복습 완료</h1></div>${tabs}<div class="card center"><div style="font-size:40px">✨</div><b>${total}개 중 ${known}개를 알고 있었어요</b><div class="row" style="justify-content:center;margin-top:14px"><a class="btn btn-sm" href="#/vocab">어휘 홈</a><button class="btn btn-sm btn-ghost" id="again">다시</button></div></div>`;
        $("#again").onclick = route; studied();
        return;
      }
      const w = pool[i]; Speech.stop();
      view.innerHTML = `<div class="page-head"><h1>카드 복습</h1><p>${i + 1} / ${pool.length}</p></div>${tabs}
        <div class="flash" id="fc">
          <div class="fl-word">${esc(w.word)}</div><div class="fl-pos">${esc(w.pos || "")}</div>
          <div class="row" style="justify-content:center">${sayBtn(w.word)}</div>
          <div class="fl-back hidden"><div class="fl-ko">${esc(w.ko)}</div>${w.def ? `<div class="small muted">${esc(w.def)}</div>` : ""}${w.example ? `<div class="fl-ex">${esc(w.example)}</div>` : ""}${koOf(w.example, w.example_ko) ? `<div class="small muted">${esc(koOf(w.example, w.example_ko))}</div>` : ""}</div>
          <button class="btn btn-ghost btn-block" id="flip" style="margin-top:16px">뜻 보기</button>
          <div class="grid-2 hidden" id="judge" style="margin-top:16px"><button class="btn btn-ghost" id="no">😵 몰랐어요</button><button class="btn" id="yes">😎 알았어요</button></div>
        </div>`;
      $("#flip").onclick = () => { sayAnswer(wordSay(w.word, w.example)); $(".fl-back").classList.remove("hidden"); $("#flip").classList.add("hidden"); $("#judge").classList.remove("hidden"); };
      const judge = (ok) => {
        const k = w.word.toLowerCase();
        if (!again.has(k)) { if (ok) known++; if (!ok || S.saved[k]) recordWord(w, ok); }
        if (!ok) { again.add(k); pool.splice(Math.min(i + 4, pool.length), 0, w); }
        i++; show();
      };
      $("#yes").onclick = () => judge(true);
      $("#no").onclick = () => judge(false);
    };
    show();
  }

  /* ================= WRITING ================= */
  const KIND_KO = { talk: "AI 토론", speaking: "말하기", compose: "영작", lesson: "레슨", summary: "요약", opinion: "의견", upgrade: "업그레이드", essay: "에세이", discussion: "토플 토론", email: "토플 이메일", independent: "토플 에세이" };
  const TT = {
    discussion: { name: "Academic Discussion", ko: "토론 게시판 답글", min: 10, words: 100, icon: "💬", desc: "교수 질문 + 학생 2명 의견 → 내 의견 100단어+" },
    email: { name: "Write an Email", ko: "이메일 쓰기", min: 7, words: 120, icon: "✉️", desc: "상황 + 꼭 넣을 3가지 → 이메일" },
    independent: { name: "Independent Essay", ko: "독립형 에세이", min: 30, words: 300, icon: "📄", desc: "찬반·선호 질문 → 300단어 에세이" },
  };
  const dayIndex = () => Math.floor(Date.now() / 864e5);
  function taskText(type, t) {
    if (type === "discussion") return `${t.professor.name} (professor): ${t.professor.post}\n${t.students.map((s) => `${s.name}: ${s.post}`).join("\n")}`;
    if (type === "email") return `Write an email to ${t.to}. ${t.situation}\nIn your email, do the following:\n- ${t.bullets.join("\n- ")}`;
    return t.prompt;
  }
  function taskHtml(type, t) {
    if (type === "discussion") return `
      <div class="tf-prof"><div class="tf-who">👩‍🏫 ${esc(t.professor.name)}</div><div class="tf-post">${esc(t.professor.post)}</div></div>
      ${t.students.map((s) => `<div class="tf-stu"><div class="tf-who">🎓 ${esc(s.name)}</div><div class="tf-post">${esc(s.post)}</div></div>`).join("")}
      <div class="small muted" style="margin-top:8px">🇰🇷 ${esc(t.ko || "")}</div>`;
    if (type === "email") return `
      <div class="tf-post">${esc(t.situation)}</div>
      <div class="tf-to">To: <b>${esc(t.to)}</b></div>
      <div class="sp-label" style="margin-top:10px">이메일에 꼭 넣을 것</div>
      <ol class="tf-bul">${t.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ol>
      <div class="small muted">🇰🇷 ${esc(t.ko || "")}</div>`;
    return `<div class="tf-post">${esc(t.prompt)}</div><div class="small muted" style="margin-top:8px">🇰🇷 ${esc(t.ko || "")}</div>`;
  }

  /* ---------- 오늘의 주제: 매일 AI가 새 후보 3개 (실패하면 기본 주제에서) ---------- */
  const DAILY_KEY = "mongle-daily", DAILY_HIST = "mongle-daily-hist";
  const todayStr = () => new Date().toLocaleDateString("sv");
  const DAILY_TYPES = ["discussion", "independent", "email"];
  function dailyFallback() {
    const d = dayIndex();
    return DAILY_TYPES.map((t, k) => ({ type: t, task: TOEFL[t][(d + k * 3) % TOEFL[t].length], fallback: true }));
  }
  function getDaily() {
    try { const v = JSON.parse(localStorage.getItem(DAILY_KEY)); if (v && v.day === todayStr() && v.items && v.items.length === 3) return v; } catch (e) {}
    return { day: todayStr(), items: dailyFallback(), fallback: true };
  }
  let dailyBusy = false;
  async function refreshDaily(force) {
    const cur = getDaily();
    if (dailyBusy || (!cur.fallback && !force)) return;
    dailyBusy = true;
    try {
      const hist = JSON.parse(localStorage.getItem(DAILY_HIST) || "[]");
      // 분야는 날마다 돌아가며, 최근 읽은 분야를 하나 섞어요
      const d = dayIndex() + (force ? Math.floor(Math.random() * 97) : 0);
      const recent = Object.entries(S.read || {}).sort((a, b) => b[1] - a[1]).map(([id]) => baseCat(id) || (S.articles[id] && S.articles[id].cat)).filter(Boolean);
      const cats = [recent[0] || CATS[d % CATS.length].id, CATS[(d * 7 + 5) % CATS.length].id, CATS[(d * 11 + 9) % CATS.length].id];
      const items = await Promise.all(DAILY_TYPES.map(async (type, k) => {
        const c = catById(cats[k]) || CATS[k];
        return { type, task: Object.assign({ cat: c.id }, await AI.toeflPrompt({ type, category: c.en, avoid: hist })) };
      }));
      localStorage.setItem(DAILY_KEY, JSON.stringify({ day: todayStr(), items }));
      localStorage.setItem(DAILY_HIST, JSON.stringify(hist.concat(items.map((x) => x.task.ko)).slice(-40)));
      const box = $("#daily"); if (box) { box.outerHTML = dailyHtml(); bindDaily(); }
    } catch (e) { console.warn("[daily]", e); if (force) toast(e.message); }
    finally { dailyBusy = false; }
  }
  const taskQ = (type, t) => type === "discussion" ? (t.professor.post.split(/(?<=[.?!])\s+/).filter((x) => /\?$/.test(x)).slice(-2).join(" ") || t.professor.post)
    : type === "email" ? `Email to ${t.to}: ${t.situation}` : t.prompt;
  function dailyHtml() {
    const D = getDaily(), [main, ...rest] = D.items;
    const cat = (t) => { const c = catById(t.cat); return c ? `${c.icon} ${esc(c.ko)}` : ""; };
    return `<div id="daily">
      <div class="today-topic">
        <div class="sp-label">✍️ 오늘의 주제</div><div class="small" style="opacity:.6;margin-top:2px">${TT[main.type].icon} ${TT[main.type].name} · ${cat(main.task)}</div>
        <div class="tt-q">${esc(taskQ(main.type, main.task))}</div>
        <div class="small" style="opacity:.75">🇰🇷 ${esc(main.task.ko || "")}</div>
        <a class="btn btn-block" href="#/write/toefl/${main.type}/d0" style="margin-top:12px;background:#F6F4EF;color:#17181C">이 주제로 쓰기 · ${TT[main.type].min}분</a>
      </div>
      <div class="cand-list">${rest.map((x, k) => `<a class="cand" href="#/write/toefl/${x.type}/d${k + 1}">
        <span class="cand-top"><span class="cand-type">${TT[x.type].icon} ${TT[x.type].name} · ${TT[x.type].min}분</span><span class="small muted">${cat(x.task)}</span></span>
        <span class="cand-q">${esc(taskQ(x.type, x.task))}</span>
        <span class="small muted">🇰🇷 ${esc(x.task.ko || "")}</span></a>`).join("")}</div>
      <div class="daily-foot small muted">${D.fallback ? (dailyBusy ? "✨ 오늘의 새 주제를 만드는 중…" : "기본 주제예요") : `${D.day} · 매일 새 주제가 와요`}<button class="link-btn" id="dailyNew">🔄 다른 후보</button></div>
    </div>`;
  }
  function bindDaily() {
    const b = $("#dailyNew");
    if (b) b.onclick = async () => { b.disabled = true; b.textContent = "만드는 중…"; await refreshDaily(true); const n = $("#dailyNew"); if (n) { n.disabled = false; n.textContent = "🔄 다른 후보"; } };
  }

  function writeView(sub, arg, arg2) {
    if (sub === "compose") return composeView();
    if (sub === "mistakes") return mistakesView(arg);
    if (sub === "upgrade") return arg === "sentence" ? writeTool("upgrade") : upgradeView(arg);
    if (sub === "essay") return toeflView("independent");
    if (sub === "toefl") return toeflView(arg || "discussion", arg2);
    if (sub === "phrases") return phrasesView();
    if (sub === "notes") return notesView();
    if (sub === "sentences") return notesView(true);
    if (sub === "history") return historyView(arg);
    const nUp = UPGRADE.reduce((n, g) => n + g.items.length, 0);
    const row = (href, icon, title, desc, meta = "") => `<a class="tf-type" href="${href}"><span class="tf-ico">${icon}</span><span><b>${title}</b><span class="small muted">${desc}</span></span>${meta ? `<span class="small muted">${meta}</span>` : ""}<span class="ic-arrow">›</span></a>`;
    view.innerHTML = `
      <div class="page-head"><h1>Academic Writing</h1><p>토플 스타일 주제로 쓰고 채점·첨삭받아요</p></div>
      ${dailyHtml()}
      <div class="section-title">TOEFL Writing</div>
      <div class="tf-types">${Object.entries(TT).map(([k, v]) => row(`#/write/toefl/${k}`, v.icon, v.name, `${v.ko} · ${v.min}분 · ${v.desc}`)).join("")}</div>
      <div class="section-title">더 보기</div>
      <div class="tf-types">
        ${row("#/write/compose", "🇰🇷", "심화 영작", "한국어 뜻 → 영어로 쓰기 → 첨삭")}
        ${row("#/write/mistakes", "🩹", "내 실수 노트", "다시 고치기 · 헷갈리는 문법 섞어 풀기", (() => { const n = fixDue().length; return n ? n + "개 고치기" : ""; })())}
        ${row("#/write/phrases", "📚", "표현 모음", "토론 표현 · 쉬운 말 → 고급 표현 · 전문어", nUp + PHRASES.reduce((n, g) => n + g.items.length, 0) + "개")}
        ${row("#/write/sentences", "⭐", "내 저장함", "저장한 문장 · 표현 · 단어, 문장 다시 영작하기", S.notes.length + Object.keys(S.saved).length + "개")}
      </div>
      <div class="section-title">첨삭 기록 <small>${S.writings.length}개</small></div>
      ${S.writings.length ? `<div class="hist-list">${S.writings.map((w, i) => ({ w, i })).reverse().slice(0, 30).map(({ w, i }) => `<a href="#/write/history/${i}" class="hist"><span class="h-kind">${KIND_KO[w.kind] || w.kind}</span><span class="h-txt">${esc(w.text.slice(0, 70))}</span><span class="small muted">${w.result && w.result.pending ? "⏳ 첨삭 대기 · " : ""}${w.result && w.result.band ? "★" + esc(w.result.band) + " · " : ""}${new Date(w.date).toLocaleDateString()}</span></a>`).join("")}</div>` : `<div class="card center small muted">아직 기록이 없어요</div>`}`;
    bindDaily();
    refreshDaily();
  }

  /* ---------- Expression Upgrade: 쉬운 말 → 학술·전문 용어 ---------- */
  function upItemHtml(plain, ups, ko, ex, exKo) {
    exKo = koOf(ex, exKo);
    const list = Array.isArray(ups) ? ups : String(ups).split(/\s*·\s*/);
    return `<div class="up-item">
      <div class="up-row"><span class="up-plain">${esc(plain)}</span><span class="up-arrow">→</span><span class="up-ups">${list.map((u) => `<b>${esc(u)}</b>`).join("")}</span><button class="mini-btn up-note" data-note="${esc(list[0])}" data-why="${esc(plain + " → " + list.join(", ") + " · " + ko)}">+ 노트</button></div>
      <div class="small muted">${esc(ko)}</div>
      ${ex ? `<div class="ph-ex">${esc(ex)} <button class="mini-btn" data-say="${esc(ex)}">🔊</button> ${keepBtn(ex, exKo, 1)}</div>${exKo ? `<div class="small muted">${esc(exKo)}</div>` : ""}` : ""}
    </div>`;
  }
  // 표현 모음: 네 화면을 탭으로 오가요
  const exprHead = (tab, desc) => `${back("#/write", "Writing")}<div class="page-head"><h1>📚 표현 모음</h1><p>${desc}</p></div>
    <div class="seg seg4">${[["phrases", "토론 표현"], ["upgrade/words", "기본 단어"], ["upgrade/field", "전문어"], ["upgrade/sentence", "내 문장"]].map(([k, l]) => `<a href="#/write/${k}" class="${k === tab ? "on" : ""}">${l}</a>`).join("")}</div>`;
  function upgradeView(tab) {
    if (!["words", "field"].includes(tab)) tab = "words";
    S.upgradeCat = S.upgradeCat || {};
    view.innerHTML = `
      ${exprHead("upgrade/" + tab, "쉬운 말을 학술적이고 전문적인 말로 바꿔 써요")}
      <div id="upBody"></div>`;
    const body = $("#upBody");
    if (tab === "words") {
      body.innerHTML = `
        <div class="search-row"><input class="input" id="upQ" placeholder="쉬운 단어 검색 (예: show, 많은, problem)" autocomplete="off" /></div>
        <div class="pill-group" id="upG" style="margin:10px 0 4px"><button data-g="" class="on">전체</button>${UPGRADE.map((g) => `<button data-g="${g.id}">${g.icon} ${esc(g.title)}</button>`).join("")}</div>
        <div id="upAsk"></div>
        <div id="upList"></div>`;
      let g = "";
      const draw = () => {
        const q = $("#upQ").value.trim().toLowerCase();
        const groups = UPGRADE.filter((x) => !g || x.id === g).map((x) => ({ x, items: x.items.filter((it) => !q || it.slice(0, 3).join(" ").toLowerCase().includes(q)) })).filter((r) => r.items.length);
        $("#upList").innerHTML = groups.length ? groups.map(({ x, items }) => `<div class="section-title">${x.icon} ${esc(x.title)} <small>${items.length}</small></div><div class="card up-card">${items.map((it) => upItemHtml(it[0], it[1], it[2], it[3])).join("")}</div>`).join("")
          : `<div class="card center small muted">목록에 없어요. 위의 ✨ 버튼으로 AI에게 물어보세요.</div>`;
        $("#upAsk").innerHTML = q ? `<button class="btn btn-sm btn-block btn-ghost" id="upAI" style="margin:8px 0">✨ "${esc(q)}" 더 학술적인 말 AI에게 묻기</button>` : "";
        if ($("#upAI")) $("#upAI").onclick = async (e) => {
          const b = e.currentTarget; b.disabled = true; b.textContent = "찾는 중…";
          try {
            const r = await AI.upgradeWord({ word: q });
            $("#upAsk").innerHTML = `<div class="card up-card" style="margin:8px 0"><div class="sp-label">✨ AI 추천 · ${esc(r.plain || q)} (${esc(r.ko || "")})</div>${(r.options || []).map((o) => upItemHtml(r.plain || q, [o.word], o.nuance, o.example, o.example_ko)).join("")}</div>`;
            bindNoteBtns($("#upAsk"), "표현 모음");
          } catch (err) { $("#upAsk").innerHTML = `<div class="notice warn">${esc(err.message)}</div>`; }
        };
        bindNoteBtns($("#upList"), "표현 모음");
      };
      $("#upQ").oninput = draw;
      $("#upQ").onkeydown = (e) => { if (e.key === "Enter" && $("#upAI")) $("#upAI").click(); };
      $$("#upG button").forEach((b) => (b.onclick = () => { g = b.dataset.g; $$("#upG button").forEach((x) => x.classList.toggle("on", x === b)); draw(); }));
      draw();
      return;
    }
    // 분야 전문어 (AI가 만들고 저장해요)
    const sel = sessionStorage.getItem("mongle-up-cat") || (CATS[0] && CATS[0].id);
    body.innerHTML = `
      <div class="row" style="gap:8px"><select class="input" id="upCat">${CATS.map((c) => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${c.icon} ${esc(c.ko)}${(S.upgradeCat[c.id] || []).length ? " · " + S.upgradeCat[c.id].length : ""}</option>`).join("")}</select></div>
      <p class="small muted" style="margin:8px 2px">이 분야 사람들이 쉬운 말 대신 쓰는 전문 용어예요. 처음 열 때 AI가 만들고, 저장해 둬요.</p>
      <div id="fieldList"></div>`;
    const drawField = async (more) => {
      const id = $("#upCat").value, c = catById(id);
      sessionStorage.setItem("mongle-up-cat", id);
      const have = S.upgradeCat[id] || [];
      const box = $("#fieldList");
      const render = () => {
        const L = S.upgradeCat[id] || [];
        box.innerHTML = `${L.length ? `<div class="card up-card">${L.map((it) => upItemHtml(it.plain, it.ups, it.ko, it.example, it.example_ko)).join("")}</div>` : ""}
          <button class="btn btn-sm btn-block btn-ghost" id="upMore" style="margin-top:10px">✨ ${L.length ? "15개 더 만들기" : "이 분야 전문어 만들기"}</button>`;
        bindNoteBtns(box, "표현 모음");
        $("#upMore").onclick = () => drawField(true);
      };
      if (have.length && !more) return render();
      box.insertAdjacentHTML(more ? "beforeend" : "afterbegin", loading(`${c.ko} 전문어를 모으는 중…`));
      if ($("#upMore")) $("#upMore").disabled = true;
      try {
        const fresh = await AI.upgradeWords({ category: c.en, exclude: have.map((x) => x.plain) });
        const seen = new Set(have.map((x) => x.plain.toLowerCase()));
        S.upgradeCat[id] = have.concat(fresh.filter((x) => !seen.has(x.plain.toLowerCase()))); save();
        if ($("#upCat") && $("#upCat").value === id) render();
      } catch (err) { box.innerHTML = `<div class="notice warn">${esc(err.message)}</div>`; }
    };
    $("#upCat").onchange = () => drawField();
    drawField();
  }

  function toeflView(type, idx) {
    if (!TT[type]) type = "discussion";
    const T = TT[type], bank = TOEFL[type];
    const curKey = "mongle-toefl-" + type;
    let task;
    const dm = /^d(\d)$/.exec(idx || ""), dItem = dm && getDaily().items[+dm[1]];
    if (dItem && dItem.type === type) { task = dItem.task; sessionStorage.setItem(curKey, JSON.stringify(task)); }
    else if (idx != null && idx !== "" && bank[+idx]) { task = bank[+idx]; sessionStorage.setItem(curKey, JSON.stringify(task)); }
    else { try { task = JSON.parse(sessionStorage.getItem(curKey)); } catch (e) {} }
    if (!task) { task = bank[Math.floor(Math.random() * bank.length)]; sessionStorage.setItem(curKey, JSON.stringify(task)); }
    const draftKey = "mongle-draft-toefl-" + type;
    view.innerHTML = `
      ${back("#/write", "Writing")}
      <div class="seg seg3">${Object.entries(TT).map(([k, v]) => `<a href="#/write/toefl/${k}" class="${k === type ? "on" : ""}">${v.icon} ${v.ko}</a>`).join("")}</div>
      <div class="page-head" style="margin-top:6px"><h1>${T.name}</h1><p>${T.min}분 · 목표 ${T.words}단어 이상 · TOEFL 0~5점 기준으로 채점해요</p></div>
      <div class="tf-split"><div class="tf-l">
      <div class="card tf-task" id="task">${taskHtml(type, task)}</div>
      <div class="row" style="margin:10px 0;flex-wrap:wrap">
        <button class="tog" id="other">🔀 다른 주제</button>
        <select class="tog" id="aiCat">${CATS.map((c) => `<option value="${c.id}" ${c.id === task.cat ? "selected" : ""}>${c.icon} ${esc(c.ko)}</option>`).join("")}</select>
        <button class="tog" id="aiNew">✨ 이 분야로 새 주제</button>
      </div>
      </div><div class="tf-r">
      <div class="card stack">
        <div class="row-between"><span class="row" style="gap:8px"><button class="tog" id="tBtn">▶ Start</button><span class="timer" id="timer">⏱ ${T.min}:00</span></span><span class="small muted" id="wc">0 / ${T.words} words</span></div>
        <textarea class="input write-area" id="wa" rows="${type === "independent" ? 14 : 9}" placeholder="${type === "email" ? "Dear …," : "Write your response here…"}"></textarea>
        <div class="row-between"><button class="link-btn" id="clear">지우기</button><button class="btn btn-sm" id="check">채점·첨삭 받기</button></div>
      </div>
      <div id="result"></div>
      </div></div>`;
    const ta = $("#wa");
    ta.value = localStorage.getItem(draftKey) || "";
    const wc = () => { const n = ta.value.split(/\s+/).filter(Boolean).length; $("#wc").textContent = `${n} / ${T.words} words`; $("#wc").style.color = n >= T.words ? "var(--mint)" : ""; };
    wc();
    // 타이머: Start 버튼을 눌렀을 때만
    let t0 = null, iv = null;
    const tick = () => {
      const left = T.min * 60 - Math.floor((Date.now() - t0) / 1000);
      const el = $("#timer"); if (!el) return clearInterval(iv);
      const m = Math.floor(Math.abs(left) / 60), s = String(Math.abs(left) % 60).padStart(2, "0");
      el.textContent = left >= 0 ? `⏱ ${m}:${s}` : `⏱ 시간 종료 +${m}:${s}`;
      el.classList.toggle("over", left < 0);
    };
    onCleanup(() => clearInterval(iv));
    ta.oninput = () => { wc(); localStorage.setItem(draftKey, ta.value); };
    $("#tBtn").onclick = () => {
      if (t0) { clearInterval(iv); t0 = null; $("#timer").textContent = `⏱ ${T.min}:00`; $("#timer").classList.remove("over"); $("#tBtn").textContent = "▶ Start"; return; }
      t0 = Date.now(); iv = setInterval(tick, 1000); tick(); $("#tBtn").textContent = "■ Stop"; ta.focus();
    };
    const setTask = (t) => { task = t; sessionStorage.setItem(curKey, JSON.stringify(t)); $("#task").innerHTML = taskHtml(type, t); $("#result").innerHTML = ""; };
    $("#other").onclick = () => { const rest = bank.filter((x) => JSON.stringify(x) !== JSON.stringify(task)); setTask(rest[Math.floor(Math.random() * rest.length)]); };
    $("#aiNew").onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "만드는 중…";
      try { const c = catById($("#aiCat").value); setTask(Object.assign({ cat: c.id }, await AI.toeflPrompt({ type, category: c.en }))); }
      catch (err) { toast(err.message); }
      finally { b.disabled = false; b.textContent = "✨ 이 분야로 새 주제"; }
    };
    $("#clear").onclick = () => { if (ta.value && confirm("쓴 내용을 지울까요?")) { ta.value = ""; localStorage.removeItem(draftKey); wc(); } };
    $("#check").onclick = async () => {
      const text = ta.value.trim();
      if (text.split(/\s+/).length < 30) return toast("30단어 이상 써 주세요");
      const btn = $("#check"), out = $("#result");
      btn.disabled = true;
      out.innerHTML = loading("토플 기준으로 채점하는 중…");
      const stop = ticking(out, "토플 기준으로 채점하는 중…");
      const used = t0 ? Math.round((Date.now() - t0) / 60000) : null;
      try {
        const prompt = taskText(type, task);
        const r = await AI.reviewWriting({ kind: type, text, prompt });
        putWriting({ kind: type, text, result: r, prompt, task, minutes: used, date: Date.now() });
        localStorage.removeItem(draftKey);
        clearInterval(iv);
        out.innerHTML = reviewHtml(r, type);
        bindNoteBtns(out, "토플 " + T.ko);
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) { out.innerHTML = keepForLater({ kind: type, text, prompt: taskText(type, task), task, minutes: used }, LESSON_BANK.toefl[type] || "", err); }
      finally { stop(); btn.disabled = false; }
    };
  }
  function writeTool(kind) {
    const isEssay = kind === "essay";
    const draftKey = "depth-draft-" + kind;
    const promptKey = "depth-essay-prompt";
    let task = isEssay ? JSON.parse(localStorage.getItem(promptKey) || "null") : null;
    view.innerHTML = `
      ${isEssay ? `${back("#/write", "Writing")}<div class="page-head"><h1>📄 Essay Feedback</h1><p>주제에 대해 150~300단어로 쓰면 IELTS·학술 글쓰기 기준으로 채점하고 첨삭해요</p></div>` : exprHead("upgrade/sentence", "평소 쓰는 영어를 넣으면 고쳐 주고, 더 세련된 학술 영어로 바꿔 줘요")}
      <div class="card stack">
        ${isEssay ? `<div class="field"><label>분야</label><div class="row"><select class="input" id="ecat">${CATS.map((c) => `<option value="${c.id}">${c.icon} ${esc(c.ko)}</option>`).join("")}</select><button class="btn btn-sm" id="newPrompt">주제 받기</button></div></div>
          <div id="taskBox"></div>
          <input class="input" id="ownPrompt" placeholder="또는 직접 주제 입력 (영어/한국어)" />` : ""}
        <textarea class="input write-area" id="wa" rows="${isEssay ? 11 : 7}" placeholder="${isEssay ? "Write your essay here…" : "예) I think this design is very good because it is simple and people can use it easily."}"></textarea>
        <div class="row-between"><span class="small muted" id="wc">0 words</span><button class="btn btn-sm" id="check">${isEssay ? "채점·첨삭 받기" : "업그레이드"}</button></div>
      </div>
      <div id="result"></div>`;
    const ta = $("#wa");
    ta.value = localStorage.getItem(draftKey) || "";
    const wc = () => ($("#wc").textContent = ta.value.split(/\s+/).filter(Boolean).length + " words");
    wc();
    ta.oninput = () => { wc(); localStorage.setItem(draftKey, ta.value); };
    const showTask = () => { if (task) $("#taskBox").innerHTML = `<div class="task"><div class="task-en">${esc(task.prompt)}</div><div class="small muted">${esc(task.prompt_ko)}</div>${task.hint ? `<div class="small" style="margin-top:6px">💡 ${esc(task.hint)}</div>` : ""}</div>`; };
    if (isEssay) {
      showTask();
      $("#newPrompt").onclick = async (e) => {
        const b = e.currentTarget; b.disabled = true;
        $("#taskBox").innerHTML = loading("주제를 만드는 중…");
        try { task = await AI.essayPrompt({ category: catById($("#ecat").value).en }); localStorage.setItem(promptKey, JSON.stringify(task)); showTask(); }
        catch (err) { $("#taskBox").innerHTML = `<div class="notice warn">${esc(err.message)}</div>`; }
        finally { b.disabled = false; }
      };
    }
    $("#check").onclick = async () => {
      const text = ta.value.trim();
      if (text.split(/\s+/).length < (isEssay ? 40 : 3)) return toast(isEssay ? "40단어 이상 써 주세요" : "문장을 입력해 주세요");
      const own = isEssay ? $("#ownPrompt").value.trim() : "";
      const prompt = isEssay ? own || (task && task.prompt) || "" : "";
      const btn = $("#check"), out = $("#result");
      btn.disabled = true;
      out.innerHTML = loading("AI가 읽고 있어요…");
      const stop = ticking(out, "AI가 읽고 있어요…");
      try {
        const r = await AI.reviewWriting({ kind, text, prompt });
        putWriting({ kind, text, result: r, prompt, date: Date.now() });
        localStorage.removeItem(draftKey);
        out.innerHTML = reviewHtml(r, kind);
        bindNoteBtns(out, isEssay ? "에세이" : "업그레이드");
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) { out.innerHTML = keepForLater({ kind, text, prompt }, "", err); }
      finally { stop(); btn.disabled = false; }
    };
  }
  function historyView(i) {
    const w = S.writings[+i];
    if (!w) return writeView();
    const a = w.articleId && artOf(w.articleId);
    view.innerHTML = `${back("#/write", "Writing")}
      <div class="page-head"><h1>${KIND_KO[w.kind] || w.kind} 첨삭</h1><p>${new Date(w.date).toLocaleString()}${a ? " · " + esc(a.title) : ""}</p></div>
      ${w.task && TT[w.kind] ? `<div class="card tf-task">${taskHtml(w.kind, w.task)}</div>` : w.prompt ? `<div class="task">${esc(w.prompt)}</div>` : ""}
      ${w.minutes != null ? `<p class="small muted" style="margin:8px 2px">⏱ ${w.minutes}분 동안 씀</p>` : ""}
      <div class="card"><div class="sp-label">내가 쓴 글</div><div class="my-text">${esc(w.text)}</div></div>
      <div id="r">${reviewHtml(w.result, w.kind, w.text)}</div>
      ${w.result.pending ? `<button class="btn btn-block" id="now" style="margin-top:12px">지금 첨삭받기</button>` : ""}
      <button class="link-btn danger" id="del" style="margin-top:14px">이 기록 삭제</button>`;
    bindNoteBtns($("#r"), "첨삭");
    if ($("#now")) $("#now").onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = "첨삭하는 중…";
      if (!(await flushPending())) { toast("아직 첨삭할 수 없어요. 인터넷을 확인하고 다시 시도해 주세요."); b.disabled = false; b.textContent = "지금 첨삭받기"; }
    };
    $("#del").onclick = () => { if (confirm("삭제할까요?")) { forget("wr", w.date); S.writings.splice(+i, 1); save(); location.hash = "#/write"; } };
  }
  function phrasesView() {
    view.innerHTML = `${exprHead("phrases", "토론과 학술 글쓰기에서 바로 쓰는 표현")}
      ${PHRASES.map((g) => `<details class="card phrase-group"><summary>${g.icon} ${esc(g.title)} <span class="small muted">${g.items.length}</span></summary>
        ${g.items.map(([p, ko, ex]) => `<div class="ph"><div class="ph-top"><b>${esc(p)}</b><button class="mini-btn" data-note="${esc(p)}" data-why="${esc(ko)}">+ 노트</button></div><div class="small muted">${esc(ko)}</div><div class="ph-ex">${esc(ex)} <button class="mini-btn" data-say="${esc(ex)}">🔊</button> ${keepBtn(ex, koOf(ex), 1)}</div>${koOf(ex) ? `<div class="small muted">${esc(koOf(ex))}</div>` : ""}</div>`).join("")}
      </details>`).join("")}`;
    bindNoteBtns(view, "표현 모음");
  }
  function notesView(sent) {
    const all = S.notes.filter((n) => !!n.s === !!sent), sn = S.notes.filter((n) => n.s).length, drill = sent ? all.filter((n) => n.why) : [], due = sent ? sentDue() : [];
    view.innerHTML = `${back("#/write", "Writing")}
      <div class="page-head"><h1>⭐ 내 저장함</h1><p>${sent ? "저장한 문장은 3·7·16일 뒤에 다시 나와요" : "대화·첨삭·문장 분석에서 모은 표현"} · ${all.length}개</p></div>
      <div class="seg"><a href="#/write/sentences" class="${sent ? "on" : ""}">문장 ${sn}</a><a href="#/write/notes" class="${sent ? "" : "on"}">표현 ${S.notes.length - sn}</a><a href="#/vocab/saved">단어 ${Object.keys(S.saved).length}</a></div>
      ${sent && all.length ? `<div class="row" style="gap:8px;margin-bottom:12px">${drill.length ? `<button class="btn btn-sm" id="ntDrill">${due.length ? `🔁 오늘 복습 ${due.length}문장` : "✍️ 뜻 보고 영작하기"}</button>` : ""}<button class="tog" id="ntHide">영어 가리기</button></div>` : ""}
      ${all.length ? `<div class="notes" id="nts">${all.map((n, i) => `<div class="note"><div class="ph-top"><b class="${sent ? "ls-en" : ""}">${esc(n.phrase)}</b><span class="row" style="gap:4px">${sayBtn(n.phrase, "sm")}<button class="mini-btn" data-del="${i}">삭제</button></span></div>${n.why ? `<div class="small muted">${esc(n.why)}</div>` : ""}<div class="small" style="color:var(--muted);margin-top:4px">${n.src ? esc(n.src) + " · " : ""}${new Date(n.date).toLocaleDateString()}</div></div>`).join("")}</div>`
        : `<div class="card center small muted">${sent ? "읽기 글, 레슨, 단어 예문, 채팅에서 <b>☆</b>를 누르면 문장이 여기에 모여요.<br/>읽기 글에서는 단어를 누르면 나오는 말풍선에 <b>☆ 문장 저장</b>이 있어요." : "AI 채팅의 🚀 '더 좋은 표현'이나 첨삭 결과에서 <b>+ 노트</b>를 누르면 여기에 모여요."}</div>`}`;
    $$("[data-del]").forEach((b) => (b.onclick = () => { const n = all[+b.dataset.del]; forget("note", n.phrase); S.notes = S.notes.filter((x) => x !== n); save(); const y = window.scrollY; route(); window.scrollTo(0, y); }));
    if ($("#ntHide")) $("#ntHide").onclick = (e) => { e.currentTarget.classList.toggle("on", $("#nts").classList.toggle("hide-en")); $$(".ls-en").forEach((x) => x.classList.remove("peek")); };
    if (sent) $$("#nts .ls-en").forEach((x) => (x.onclick = () => x.classList.toggle("peek")));
    if ($("#ntDrill")) $("#ntDrill").onclick = () => { compSet = { items: shuffle(due.length ? due : drill).slice(0, 15).map((n) => ({ ko: n.why, en: n.phrase })), at: 0 }; location.hash = "#/write/compose"; };
  }

  /* ================= SETTINGS ================= */
  function settingsView() {
    const st = S.settings;
    view.innerHTML = `
      <div class="page-head"><h1>설정</h1></div>
      <div class="section-title">☁️ 계정 · 기기 동기화</div>
      ${accountHtml()}
      <div class="section-title">🔊 소리</div>
      <div class="card stack">
        <div class="field"><label>발음</label><div class="pill-group" id="acc">${[["en-US", "🇺🇸 미국"], ["en-GB", "🇬🇧 영국"], ["en-AU", "🇦🇺 호주"]].map(([k, l]) => `<button data-a="${k}" class="${k === st.accent ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="field"><label>읽기 속도 <span class="muted" id="rv">${st.rate.toFixed(2)}x</span></label><input type="range" id="rate" min="0.6" max="1.3" step="0.05" value="${st.rate}" /></div>
        <div class="field"><label>읽는 목소리</label><div class="pill-group" id="recSel">${[[1, "🎙️ 녹음 목소리"], [0, "📱 기기 목소리"]].map(([k, l]) => `<button data-r="${k}" class="${(st.recorded !== false) === !!k ? "on" : ""}">${l}</button>`).join("")}</div>
          <p class="small muted" style="margin:6px 2px 0">녹음은 앱에 있는 단어·예문·글에 있어요(미국 발음). AI가 새로 쓴 문장과 영국·호주 발음은 기기 목소리로 읽어요.</p></div>
        <div class="field"><label>기기 목소리 고르기</label><div class="row"><select class="input" id="voice"></select><button class="speak-btn" id="test">${ICON.speaker}</button></div></div>
        <label class="row" style="font-weight:700;cursor:pointer"><input type="checkbox" id="auto" ${st.autoSpeak ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--ink)" /> AI 채팅 답변 자동으로 읽기</label>
        <div class="field"><label>문제를 풀면 읽어 주기</label><div class="pill-group" id="qSay">${[["all", "단어 + 예문"], ["word", "단어만"], ["off", "끄기"]].map(([k, l]) => `<button data-q="${k}" class="${quizSay() === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
        ${Speech.isApple ? `<details class="hint-box"><summary>🍎 더 자연스러운 애플 목소리 받기 (무료)</summary><div class="small">아이폰: <b>설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 영어</b>에서 <b>Ava · Zoe · Evan · Nathan</b> 중 하나의 <b>(고품질)</b> 또는 <b>(프리미엄)</b>을 내려받으세요. 맥: 시스템 설정 → 손쉬운 사용 → 읽기 및 말하기 → 시스템 음성 → 음성 관리. 받은 뒤 앱을 다시 열면 '자동'이 그 목소리를 골라요.</div></details>` : ""}
        ${Speech.isIOS || Speech.isApple ? `<div class="field"><label>🔇 무음 모드 · 유튜브와 함께 <span class="small muted">(위쪽 🔊/🎧 버튼으로도 바꿀 수 있어요)</span></label>
          <div class="snd-modes" id="sndMode">
            <button data-m="both" class="${st.soundMode !== "mix" ? "on" : ""}"><b>🔊 무음 모드에서도 듣기</b><span>무음 스위치를 켜도 들려요. 몽글이 읽는 몇 초 동안만 유튜브가 멈추고, 다 읽으면 오디오를 바로 돌려줘요.</span></button>
            <button data-m="mix" class="${st.soundMode === "mix" ? "on" : ""}"><b>🎧 유튜브와 겹쳐 듣기</b><span>유튜브·음악을 끊지 않고 그 위에 같이 들려요. 대신 무음 스위치를 켜면 몽글 소리는 안 들려요.</span></button>
          </div>
          <p class="small muted" style="margin:6px 2px 0">아이폰에서는 웹앱이 '무음 모드 무시'와 '다른 앱과 동시 재생'을 한꺼번에 할 수 없어서 둘 중 하나를 골라야 해요. 유튜브가 자동으로 다시 재생되지 않으면 ▶ 한 번만 눌러 주세요.</p></div>` : ""}
      </div>
      <div class="section-title">💾 내 학습 데이터</div>
      <div class="card data-card">
        <p class="small muted" style="margin:0 0 12px">지금까지 공부한 기록이에요. 이 기기에 저장되고, 로그인하면 다른 기기와 자동으로 맞춰져요.</p>
        <div class="data-stats">
          ${[["📖", Object.values(S.articles).filter(Boolean).length + CATS.length * BASE_N, "읽기 자료"], ["⭐", Object.keys(S.saved).length, "저장 단어"], ["📝", S.notes.length, "문장·표현"],
             ["✍️", S.writings.length, "첨삭 기록"], ["💬", Object.keys(S.discuss || {}).length, "토론"], ["🔥", streakNow(), "연속 학습일"]]
            .map(([i, n, l]) => `<div class="data-stat"><span class="ds-ico">${i}</span><b>${n}</b><span>${l}</span></div>`).join("")}
        </div>
        ${(() => { const kb = JSON.stringify(S).length / 1024, pct = Math.min(100, kb / 50); return `<div class="data-store">
          <div class="row-between small"><span>저장 공간</span><span class="muted">${kb.toFixed(0)} KB / 약 5,000 KB</span></div>
          <div class="data-bar"><i style="width:${Math.max(1.5, pct).toFixed(1)}%"></i></div></div>`; })()}
        <div class="data-sub">백업 파일</div>
        <div class="grid-2"><button class="btn btn-ghost btn-sm" id="exp">⬇️ 내보내기</button><label class="btn btn-ghost btn-sm" style="cursor:pointer">⬆️ 불러오기<input type="file" id="imp" accept=".json" hidden /></label></div>
        <div class="data-danger">
          <button class="link-btn" id="clearCache">🧹 단어·문장 분석 캐시 비우기</button>
          <button class="link-btn danger" id="resetAll">🗑 모든 기록 지우기</button>
        </div>
      </div>
      <div class="section-title">🔧 진단</div>
      <div class="card stack">
        <p class="small muted" style="margin:0">소리나 화면이 이상하면 무음 스위치를 켠 채로 아래 버튼을 누르고, 나온 결과를 캡처해서 보내 주세요.</p>
        <button class="btn btn-ghost btn-sm" id="diagBtn">🔊 소리·화면 진단하기</button>
        <pre class="diag-out hidden" id="diagOut"></pre>
      </div>
      <p class="center small muted" style="margin-top:20px">Mongle ${APP_VERSION} · 로그인하면 기록이 기기끼리 자동으로 맞춰져요.</p>`;
    bindAccount();
    $$("#acc button").forEach((b) => (b.onclick = () => { st.accent = b.dataset.a; st.voice = ""; Speech.setAccent(st.accent); Speech.setVoice(""); save(); route(); }));
    $$("#recSel button").forEach((b) => (b.onclick = () => { st.recorded = b.dataset.r === "1"; Speech.setRecorded(st.recorded); save(); $$("#recSel button").forEach((x) => x.classList.toggle("on", x === b)); Speech.speak("Not only does the policy fail to reduce costs, but it also erodes public trust."); }));
    $("#rate").oninput = (e) => { st.rate = +e.target.value; $("#rv").textContent = st.rate.toFixed(2) + "x"; Speech.setRate(st.rate); save(); };
    const fill = () => {
      const vs = Speech.voices().filter((v) => v.lang.replace("_", "-").startsWith(st.accent));
      const cur = Speech.current();
      $("#voice").innerHTML = `<option value="">자동 (가장 자연스러운 목소리${cur ? ": " + esc(cur.name) : ""})</option>` + vs.map((v) => `<option value="${esc(v.name)}" ${v.name === st.voice ? "selected" : ""}>${esc(v.name)} · ${Speech.quality(v)}</option>`).join("");
    };
    fill();
    if (window.speechSynthesis) { speechSynthesis.addEventListener("voiceschanged", fill); onCleanup(() => speechSynthesis.removeEventListener("voiceschanged", fill)); }
    $("#voice").onchange = (e) => { st.voice = e.target.value; Speech.setVoice(st.voice); save(); };
    $("#diagBtn").onclick = (e) => {
      const out = $("#diagOut"); out.classList.remove("hidden"); out.textContent = "읽는 중… (2초)";
      Speech.speak("Testing, one two three.", { btn: e.currentTarget });
      setTimeout(() => {
        const d = Speech.diag(), probe = document.createElement("div");
        probe.style.cssText = "position:fixed;bottom:0;height:env(safe-area-inset-bottom);width:1px;visibility:hidden"; document.body.appendChild(probe);
        const sab = probe.getBoundingClientRect().height; probe.remove();
        const tb = $(".tabbar").getBoundingClientRect(), vs = getComputedStyle(view);
        out.textContent = [
          `Mongle ${APP_VERSION} · ${new Date().toLocaleString("ko-KR")}`,
          `기기: ${d.isIOS ? "iPhone/iPad" : "기타"} · 홈 화면 앱: ${navigator.standalone ? "예" : "아니요(사파리)"}`,
          `소리 모드: ${d.mode === "mix" ? "🎧 겹쳐 듣기" : "🔊 무음에서도"} · audioSession: ${d.audioSession}`,
          `목소리: ${d.voice}`,
          "— 소리 기록 —", ...d.log.slice(-12),
          "— 화면 —",
          `창 높이 ${innerHeight} · 홈 막대 ${Math.round(sab)}px · 탭바 ${Math.round(tb.top)}~${Math.round(tb.bottom)}`,
          `본문 아래 여백 ${vs.paddingBottom} · 문서 높이 ${document.documentElement.scrollHeight}`,
          `UA: ${navigator.userAgent.replace(/^Mozilla\/5.0 /, "").slice(0, 90)}`,
        ].join("\n");
      }, 2000);
    };
    $("#test").onclick = (e) => Speech.speak("The crux of the matter is who actually benefits from the policy.", { btn: e.currentTarget });
    $$("#qSay button").forEach((b) => (b.onclick = () => { st.quizSay = b.dataset.q; save(); $$("#qSay button").forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#auto").onchange = (e) => { st.autoSpeak = e.target.checked; save(); };
    $$("#sndMode button").forEach((b) => (b.onclick = () => setSoundMode(b.dataset.m)));
    $("#exp").onclick = () => {
      const blob = new Blob([JSON.stringify(S)], { type: "application/json" });
      const u = URL.createObjectURL(blob);
      const l = document.createElement("a"); l.href = u; l.download = `mongle-backup-${dayStr()}.json`; l.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
    };
    $("#imp").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d.articles) throw new Error();
        if (!confirm("지금 기록을 백업 파일 내용으로 바꿀까요?")) return;
        const keepSync = { _sync: S._sync, resetAt: S.resetAt };
        S = Object.assign(structuredClone(DEFAULTS), d, keepSync); S.settings = Object.assign(structuredClone(DEFAULTS.settings), d.settings); save(); toast("불러왔어요"); route();
      } catch (err) { toast("백업 파일을 읽지 못했어요"); }
    };
    $("#clearCache").onclick = () => { S.lookups = {}; S.sents = {}; save(); toast("캐시를 비웠어요"); route(); };
    $("#resetAll").onclick = () => {
      if (!confirm(Sync.verified() ? "읽기 자료·단어장·노트·첨삭·대화 기록을 로그인한 모든 기기에서 지울까요?" : "읽기 자료·단어장·노트·첨삭·대화 기록을 모두 지울까요?")) return;
      const keep = S.settings; S = Object.assign(structuredClone(DEFAULTS), { settings: keep, resetAt: Date.now(), _sync: S._sync });
      (window.SEED_ARTICLES || []).forEach((a) => (S.articles[a.id] = Object.assign({ created: 0, source: "seed" }, a)));
      localStorage.removeItem(NEXT); save(); updateStreak(); toast("모두 지웠어요"); route();
    };
  }

  /* ================= 동기화 (다른 기기와 기록 맞추기) ================= */
  const DEVICE = localStorage.getItem("mongle-device") || (() => { const d = uid(); localStorage.setItem("mongle-device", d); return d; })();
  const SYNC_KEYS = ["articles", "analysis", "read", "saved", "notes", "writings", "extraVocab", "upgradeCat", "lessons", "srs", "fixes", "chat", "discuss", "vstats", "streak", "hiddenSeeds", "tomb", "resetAt"];
  const syncState = () => { const o = {}; SYNC_KEYS.forEach((k) => (o[k] = S[k])); return JSON.parse(JSON.stringify(o)); };
  let syncT = null, syncChain = Promise.resolve(), syncInfo = { status: "off", at: 0, msg: "" };

  function setSync(status, msg = "") {
    syncInfo = { status, at: status === "ok" ? Date.now() : syncInfo.at, msg };
    const c = $("#syncChip");
    if (c) {
      const L = { off: "☁︎ 로그인", wait: "☁︎ 인증 필요", busy: "☁︎ 동기화 중", ok: "☁︎ 동기화됨", err: "☁︎ 오류" };
      c.textContent = L[status] || L.off;
      c.className = "chip chip-sync s-" + status;
      c.title = msg || (status === "ok" ? "다른 기기와 기록이 맞춰져 있어요" : "");
    }
    const st = $("#syncStatus");
    if (st) st.innerHTML = syncStatusHtml();
  }
  function syncStatusHtml() {
    if (syncInfo.status === "busy") return "동기화 중…";
    if (syncInfo.status === "err") return `<span style="color:var(--berry)">⚠️ ${esc(syncInfo.msg)}</span>`;
    return syncInfo.at ? `마지막 동기화: ${new Date(syncInfo.at).toLocaleString()}` : "";
  }
  function scheduleSync() {
    if (!window.Sync || !Sync.verified()) return;
    clearTimeout(syncT);
    syncT = setTimeout(() => syncNow(), 2500);
  }
  // 동기화 작업은 한 번에 하나씩 차례로
  function syncNow(remote) {
    syncChain = syncChain.then(() => reconcile(remote)).catch((e) => { console.warn("[sync]", e); setSync("err", e.message || "동기화 오류"); });
    return syncChain;
  }
  function applyState(st) {
    SYNC_KEYS.forEach((k) => { if (st[k] !== undefined) S[k] = st[k]; });
    (window.SEED_ARTICLES || []).forEach((a) => { if (!S.articles[a.id] && !S.hiddenSeeds.includes(a.id)) S.articles[a.id] = Object.assign({ created: 0, source: "seed" }, a); });
  }
  async function reconcile(remote) {
    if (!Sync.verified()) return;
    setSync("busy");
    const r = remote === undefined ? await Sync.pull() : remote;
    const localChanged = S._mod > S._sync;
    let changedHere = false;
    if (!r) {
      // 서버에 아직 기록이 없음 → 이 기기 기록을 올려요
      const ts = Date.now();
      await Sync.push(syncState(), ts, DEVICE);
      S._sync = S._mod = ts;
    } else if ((r.state.resetAt || 0) > (S.resetAt || 0)) {
      // 다른 기기에서 '모든 기록 지우기'를 했어요
      const keep = S.settings;
      S = Object.assign(structuredClone(DEFAULTS), { settings: keep });
      applyState(r.state);
      S._sync = S._mod = r.ts; changedHere = true;
    } else if (r.ts === S._sync) {
      if (localChanged) { const ts = Date.now(); await Sync.push(syncState(), ts, DEVICE); S._sync = S._mod = ts; }
    } else if (!localChanged) {
      // 다른 기기에서만 바뀜 → 그대로 받아요
      applyState(r.state);
      S._sync = S._mod = r.ts; changedHere = true;
    } else {
      // 양쪽 다 바뀜 → 합쳐서 다시 올려요
      const local = syncState();
      const remoteNewer = r.ts > S._mod;
      const merged = Sync.merge(remoteNewer ? r.state : local, remoteNewer ? local : r.state);
      applyState(merged);
      const ts = Date.now();
      await Sync.push(syncState(), ts, DEVICE);
      S._sync = S._mod = ts; changedHere = true;
    }
    writeLocal();
    setSync("ok");
    if (changedHere) afterRemoteChange();
  }
  function afterRemoteChange() {
    updateStreak();
    const page = document.body.dataset.page;
    const typing = document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName);
    if (!typing && ["home", "", "cat", "vocab", "write", "settings"].includes(page) && !/\/quiz\/|\/review/.test(location.hash)) route();
    else toast("다른 기기의 기록을 가져왔어요");
  }
  function startSync() {
    Sync.onChange((u) => {
      if (u && u.emailVerified) {
        localStorage.setItem("mongle-auth", "1");
        Sync.watch((r) => { if (r && !(r.device === DEVICE && r.ts === S._sync)) syncNow(r); }, (e) => setSync("err", e.message));
        syncNow();
      } else {
        Sync.stopWatch();
        setSync(u ? "wait" : "off");
        if (!u) localStorage.removeItem("mongle-auth");
      }
      if (document.body.dataset.page === "settings" && !(document.activeElement && document.activeElement.tagName === "INPUT")) route();
    });
    Sync.init().catch((e) => console.warn("[sync init]", e));
    // 앱으로 돌아올 때 한 번 더 확인
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Sync.verified()) syncNow(); });
  }

  function accountHtml() {
    const u = window.Sync && Sync.user();
    if (!u) return `
      <div class="card stack" id="acct">
        <p class="small" style="color:var(--ink-2)">로그인하면 폰·PC 등 여러 기기에서 읽기 자료, 단어장, 노트, 첨삭, 대화 기록이 자동으로 맞춰져요.</p>
        <input class="input" id="aEmail" type="email" autocomplete="email" placeholder="이메일" />
        <input class="input" id="aPw" type="password" autocomplete="current-password" placeholder="비밀번호 (6자 이상)" />
        <div class="grid-2"><button class="btn btn-sm" id="aIn">로그인</button><button class="btn btn-sm btn-ghost" id="aUp">회원가입</button></div>
        <button class="link-btn" id="aReset" style="align-self:center">비밀번호를 잊었어요</button>
        <div id="aMsg" class="small"></div>
      </div>`;
    if (!u.emailVerified) return `
      <div class="card stack" id="acct">
        <div class="verify-box"><div style="font-size:28px">📧</div><b>${esc(u.email)}</b>로 인증 메일을 보냈어요.
          <div class="small" style="margin-top:6px">메일함(스팸함도)에서 <b>인증 링크</b>를 누른 뒤, 이 앱으로 돌아와 아래 버튼을 눌러 주세요. 인증을 마쳐야 동기화가 켜져요.</div></div>
        <button class="btn btn-block" id="aCheck">✓ 인증 완료했어요</button>
        <div class="grid-2"><button class="btn btn-sm btn-ghost" id="aResend">인증 메일 다시 보내기</button><button class="btn btn-sm btn-ghost" id="aOut">로그아웃</button></div>
        <div id="aMsg" class="small"></div>
      </div>`;
    return `
      <div class="card stack" id="acct">
        <div class="row-between"><span>✅ <b>${esc(u.email)}</b></span><span class="chip chip-on">인증됨</span></div>
        <div class="small muted" id="syncStatus">${syncStatusHtml()}</div>
        <div class="grid-2"><button class="btn btn-sm" id="aSync">지금 동기화</button><button class="btn btn-sm btn-ghost" id="aOut">로그아웃</button></div>
        <p class="small muted">로그아웃해도 이 기기의 기록은 그대로 남아요. 다른 기기에서 같은 이메일로 로그인하면 두 기기의 기록이 합쳐져요.</p>
        <div id="aMsg" class="small"></div>
      </div>`;
  }
  function bindAccount() {
    const msg = (t, bad) => { const m = $("#aMsg"); if (m) m.innerHTML = `<span style="color:${bad ? "var(--berry)" : "var(--mint)"}">${esc(t)}</span>`; };
    const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { msg(e.message, true); } finally { btn.disabled = false; } };
    const creds = () => [$("#aEmail").value.trim(), $("#aPw").value];
    if ($("#aIn")) $("#aIn").onclick = (e) => busy(e.currentTarget, async () => { const [m, p] = creds(); await Sync.signIn(m, p); toast("로그인했어요"); });
    if ($("#aUp")) $("#aUp").onclick = (e) => busy(e.currentTarget, async () => {
      const [m, p] = creds();
      if (p.length < 6) throw new Error("비밀번호는 6자 이상이어야 해요.");
      await Sync.signUp(m, p); toast("인증 메일을 보냈어요");
    });
    if ($("#aReset")) $("#aReset").onclick = (e) => busy(e.currentTarget, async () => { const [m] = creds(); if (!m) throw new Error("이메일을 먼저 입력해 주세요."); await Sync.resetPassword(m); msg("비밀번호 재설정 메일을 보냈어요."); });
    if ($("#aCheck")) $("#aCheck").onclick = (e) => busy(e.currentTarget, async () => {
      const u = await Sync.refresh();
      if (u && u.emailVerified) toast("인증됐어요! 동기화를 시작해요");
      else msg("아직 인증이 확인되지 않았어요. 메일의 링크를 눌렀는지 확인해 주세요.", true);
    });
    if ($("#aResend")) $("#aResend").onclick = (e) => busy(e.currentTarget, async () => { await Sync.resendVerification(); msg("인증 메일을 다시 보냈어요."); });
    if ($("#aOut")) $("#aOut").onclick = (e) => busy(e.currentTarget, async () => { await Sync.signOut(); toast("로그아웃했어요"); });
    if ($("#aSync")) $("#aSync").onclick = (e) => busy(e.currentTarget, async () => { await syncNow(); if (syncInfo.status === "ok") msg("동기화했어요."); });
  }

  /* ================= boot ================= */

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {}));
  }
  updateStreak();
  route();
  AI.warm();
  setTimeout(prepNext, 6000); // 어제 못 만들었으면 다시
  if (window.Sync) startSync();
})();
