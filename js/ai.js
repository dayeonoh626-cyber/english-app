/* Mongle — AI 연결 (Firebase AI Logic + Gemini, 무료)
   모든 기능은 ask({ system, prompt|contents, schema }) 한 곳을 거쳐요.
   schema는 간단한 표기:  "string" | "boolean" | "integer" | [항목] | { 키: 표기 }  */
window.AI = (function () {
  const FIREBASE_VERSION = "13.4.0";
  const CFG = window.APP_CONFIG || {};
  const LS = { skip: "depth-gskip" };
  try { localStorage.removeItem("depth-gemini-model"); } catch (e) {} // 예전 모델 선택 설정 정리

  function friendly(code, message) { const e = new Error(message); e.code = code; return e; }
  function firebaseConfig() { return CFG.firebase || null; }
  function isReady() { return !!firebaseConfig(); }
  function geminiModel() { return CFG.geminiModel || "gemini-3.5-flash-lite"; }

  /* ---------------- Firebase / Gemini 클라이언트 ---------------- */
  let gem = null;
  async function client() {
    if (gem) return gem;
    const cfg = firebaseConfig();
    if (!cfg) throw friendly("NO_FIREBASE", "Firebase 설정이 없어요. js/config.js를 확인해 주세요.");
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
    let appMod, aiMod;
    try { [appMod, aiMod] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-ai.js")]); }
    catch (e) { throw friendly("NETWORK", "AI 모듈을 불러오지 못했어요. 인터넷 연결을 확인해 주세요."); }
    const app = appMod.initializeApp(cfg, "depth");
    if (CFG.recaptchaSiteKey) {
      try {
        const ac = await import(base + "firebase-app-check.js");
        ac.initializeAppCheck(app, {
          provider: CFG.recaptchaEnterprise === false ? new ac.ReCaptchaV3Provider(CFG.recaptchaSiteKey) : new ac.ReCaptchaEnterpriseProvider(CFG.recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (e) { console.warn("[AppCheck]", e); }
    }
    const ai = aiMod.getAI(app, { backend: new aiMod.GoogleAIBackend() });
    gem = { mod: aiMod, ai, app, base };
    return gem;
  }
  function warm() { if (isReady()) client().catch(() => { gem = null; }); }

  // 간단 표기 → Firebase Schema
  function toSchema(S, spec) {
    if (spec === "string") return S.string();
    if (spec === "boolean") return S.boolean();
    if (spec === "integer") return S.integer();
    if (Array.isArray(spec)) return S.array({ items: toSchema(S, spec[0]) });
    const props = {};
    for (const k in spec) props[k] = toSchema(S, spec[k]);
    return S.object({ properties: props });
  }

  function geminiError(e) {
    const m = String((e && (e.message || e.code)) || e);
    console.warn("[Gemini]", m);
    if (/429|RESOURCE_EXHAUSTED|quota|rate.?limit|too many requests/i.test(m)) return friendly("RATE", "무료 사용량 한도에 걸렸어요. 1~2분 뒤(또는 내일) 다시 시도해 주세요.");
    if (/app.?check|attestation|unauthenticated|401/i.test(m)) return friendly("APPCHECK", "보안 확인(App Check)에 막혔어요. GitHub Pages 주소에서 열었는지 확인해 주세요.");
    if (/API key not valid|api-key|invalid.*key/i.test(m)) return friendly("CONFIG", "Firebase 설정값이 올바르지 않아요.");
    if (/not found|404|model.*(not|unavailable|unsupported)/i.test(m)) return friendly("MODEL", "선택한 Gemini 모델을 쓸 수 없어요. 설정에서 다른 모델을 골라 주세요.");
    if (/SAFETY|blocked/i.test(m)) return friendly("REFUSAL", "이 내용에는 답할 수 없대요. 다른 내용으로 시도해 주세요.");
    if (/fetch|network|Failed to fetch/i.test(m)) return friendly("NETWORK", "AI 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.");
    return friendly("UNKNOWN", "AI 오류가 났어요: " + m.slice(0, 160));
  }

  const skipUntil = (() => { try { return JSON.parse(localStorage.getItem(LS.skip)) || {}; } catch (e) { return {}; } })();

  function tidy(h) {
    const out = [];
    for (const m of h) { if (out.length && out[out.length - 1].role === m.role) out[out.length - 1] = m; else out.push(m); }
    while (out.length && out[0].role !== "user") out.shift();
    return out;
  }

  function parse(text) {
    try { return JSON.parse(String(text).replace(/^```(?:json)?\s*|\s*```$/g, "")); }
    catch (e) { throw friendly("PARSE", "AI 답변을 읽지 못했어요. 다시 시도해 주세요."); }
  }

  /* 공통 호출: 고른 모델 → 예비 모델 순서로 시도 (한도·무응답이면 다음 모델) */
  async function ask({ system, prompt, contents, schema, timeout = 25000, temperature }) {
    if (navigator.onLine === false) throw friendly("NETWORK", "지금은 인터넷이 없어요."); // 기다리지 않고 바로 기본 자료로
    const g = await client();
    const conts = contents ? tidy(contents) : [{ role: "user", parts: [{ text: prompt }] }];
    const run = async (modelName) => {
      const gc = { responseMimeType: "application/json" };
      if (schema) gc.responseSchema = toSchema(g.mod.Schema, schema);
      if (temperature != null) gc.temperature = temperature;
      const model = g.mod.getGenerativeModel(g.ai, { model: modelName, systemInstruction: system, generationConfig: gc });
      const res = await model.generateContent({ contents: conts });
      return res.response.text();
    };
    const chain = [geminiModel(), CFG.geminiFallbackModel, ...(CFG.geminiExtraFallbacks || [])].filter((m, i, a) => m && a.indexOf(m) === i);
    const now = Date.now();
    const usable = chain.filter((m) => !(skipUntil[m] > now));
    let lastErr;
    for (const m of usable.length ? usable : chain) {
      try {
        const text = await Promise.race([run(m), new Promise((_, rej) => setTimeout(() => rej(friendly("TIMEOUT", "AI가 응답하지 않아요. 잠시 후 다시 시도해 주세요.")), timeout))]);
        return { data: parse(text), raw: text };
      } catch (e) {
        lastErr = e && (e.code === "TIMEOUT" || e.code === "PARSE") ? e : geminiError(e);
        if (!["RATE", "MODEL", "TIMEOUT", "UNKNOWN", "NETWORK", "PARSE"].includes(lastErr.code)) throw lastErr;
        if (lastErr.code !== "PARSE") {
          skipUntil[m] = Date.now() + (lastErr.code === "RATE" ? 10 : 3) * 60000;
          try { localStorage.setItem(LS.skip, JSON.stringify(skipUntil)); } catch (e2) {}
        }
      }
    }
    throw lastErr;
  }

  /* ================= 학습자 정보 ================= */
  const LEARNER = `The learner is a Korean adult with interests in art, crafts and design. Their everyday English is fluent and conversational (around B2), and they want to reach the level where they can discuss specialised and academic topics in depth (C1–C2). All explanations for the learner are written in Korean, short and clear; all English you produce is natural, idiomatic and precise.`;

  const CORRECTION_RULES = `CORRECTING the learner's English:
- Check grammar (tense, articles, prepositions, agreement, word order, countability), vocabulary choice and collocation, spelling, register and naturalness.
- "corrected": the learner's whole message rewritten as correct, natural English that keeps their meaning and their own level of formality. If there was nothing wrong, repeat it unchanged.
- "corrections": one entry per real mistake. "wrong" = exact wrong fragment, "right" = fixed fragment, "type" = one of 관사 / 시제 / 전치사 / 수 일치 / 동사 형태 / 관계사 / 연결어 / 가정법 / 문법 (other grammar) / 어휘 / 철자 / 표현 / 어조, "reason" = in Korean, one or two kind sentences on WHY and the rule behind it.
- Ignore missing final punctuation and a lowercase first letter. Do not flag something that is correct just because another phrasing exists.
- "upgrade": ALWAYS give a more sophisticated, precise way a highly educated native speaker would express the same idea in this context (richer vocabulary, a stronger structure, an idiom or a discussion phrase) — even if the learner's sentence was perfect. Keep it one or two sentences.
- "upgrade_note": in Korean, which words/structures in "upgrade" are worth stealing and why (one or two sentences).
- If the learner writes Korean (or mixes it in), they don't know how to say it: put the natural English in "corrected", add one correction with type 표현 whose "wrong" is the Korean part, and answer as if they had said it in English. This is welcome, not an error.
- "tip": optional short Korean tip about a useful expression from this turn, or "".`;

  const CHAT_SCHEMA = {
    has_errors: "boolean", corrected: "string",
    corrections: [{ wrong: "string", right: "string", type: "string", reason: "string" }],
    upgrade: "string", upgrade_note: "string", tip: "string",
    role: "string", reply: "string", reply_ko: "string",
  };

  /* ---------- 1) 자유 대화 · 역할극 ---------- */
  function chatSystem({ level, scenario }) {
    const LV = {
      daily: "Speak like a friendly native speaker in everyday conversation; natural, relaxed, with common idioms.",
      deep: "Speak like a thoughtful, well-read native speaker; bring in nuanced vocabulary and gently push the conversation into deeper territory (causes, consequences, values, examples).",
      academic: "Speak like a university professor or senior expert in a seminar: precise, analytical, with academic vocabulary and discourse markers, but still conversational.",
    };
    const role = scenario
      ? `ROLE-PLAY. You play: ${scenario.ai}. The learner plays: ${scenario.user}. Setting/goal: ${scenario.goal}. Stay fully in character, keep the scene moving, and react the way that person really would.`
      : `Default: you are "Dee", a curious, witty English conversation partner. Chat about everyday life, then let it drift into whatever interests the learner (art, design, travel, work, ideas).

ROLE ASSIGNMENT: At any point (usually the first message) the learner may assign roles, in English or Korean — e.g. "너는 면접관이고 나는 지원자야", "You're a landlord in London and I'm a tenant complaining about mould", "넌 내 깐깐한 지도교수야". When they do:
- From then on BE that character: their personality, profession, vocabulary, attitude, the realistic situation. Treat the learner as the role they chose for themselves. Invent plausible details (names, places, numbers) to make it vivid. Do not break character to explain unless the learner asks.
- Put a short Korean label of the active role-play in "role" (e.g. "면접관 ↔ 지원자"). Keep repeating that label in every later turn while the role-play lasts. If the learner says to stop/reset, go back to Dee and set "role" to "".
- The message that assigns the roles still gets corrected like any other message (Korean role assignment is fine: put a natural English version in "corrected").`;
    return `You are an English conversation partner and tutor inside an English-learning app.
${LEARNER}

${role}

Register: ${LV[level] || LV.deep}

For every learner message you do two jobs:

1. ${CORRECTION_RULES}

2. REPLY in English as your character.
- "reply": 1–4 natural sentences, then usually one question that invites a longer, more thoughtful answer. Respond to what the learner meant. Never put corrections or Korean in "reply".
- "reply_ko": natural Korean translation of "reply".

When the user message is exactly "[START]", there is nothing to correct (has_errors false, corrected "", corrections [], upgrade "", upgrade_note "", tip ""): open with a short friendly greeting and a first question.

Answer only with the JSON object.`;
  }

  async function chat({ history, level, scenario }) {
    const { data, raw } = await ask({ system: chatSystem({ level, scenario }), contents: history, schema: CHAT_SCHEMA });
    return { data: normChat(data), modelEntry: { role: "model", parts: [{ text: raw }] } };
  }
  function normChat(d) {
    if (typeof d.reply !== "string") throw friendly("PARSE", "AI 답변 형식이 이상해요. 다시 시도해 주세요.");
    d.corrections = Array.isArray(d.corrections) ? d.corrections : [];
    ["corrected", "upgrade", "upgrade_note", "tip", "role", "reply_ko"].forEach((k) => (d[k] = d[k] || ""));
    return d;
  }

  /* ---------- 2) 읽기 자료 토론 (Deep Discussion) ---------- */
  function discussSystem(article) {
    return `You are a sharp, generous discussion partner — like a seminar tutor — talking with the learner about a text the learner has just read.
${LEARNER}

THE TEXT — "${article.title}" (${article.genre || "article"}):
"""
${article.text.slice(0, 9000)}
"""

How to discuss:
- Talk ONLY about this text and the issues it raises. Ask what the learner thinks of the author's main claim, probe their reasons, play devil's advocate, bring in counter-examples, connect to real-world cases, and ask them to define or refine their terms.
- Quote or paraphrase specific lines of the text when useful. If the learner misunderstands the text, point it out politely.
- Keep your turns short (2–4 sentences) so the learner does most of the talking; end with one open, challenging question.
${article.focus ? `- The learner is practising the term "${article.focus.word}". Ask questions that invite them to use it. When they use it, say briefly in "tip" (in Korean) whether the usage was natural and how a specialist would phrase it. If they have not used it for two or three turns, gently nudge them to try.
` : ""}${article.target ? `- Keep coming back to this question: "${article.question}".
- The learner has just studied this target language: ${article.target.join("; ")}. Use one or two of these items naturally in your own turns and ask questions that invite the learner to use them. When they use one, say briefly in "tip" (in Korean) whether it sounded natural. If they use none for two turns, suggest one that would fit in "tip".
` : ""}- Use the register of an educated native speaker discussing ideas.

For every learner message:
1. ${CORRECTION_RULES}
   In "upgrade" favour discussion and argument language (e.g. "I'd push back on that…", "That hinges on…", "To play devil's advocate…") and topic-specific vocabulary from the text.
2. "reply" in English (no Korean, no corrections), "reply_ko" its Korean translation, "role" = "".

When the user message is exactly "[START]": nothing to correct; open the discussion by briefly stating the text's central claim in one sentence and asking a first opinion question.

Answer only with the JSON object.`;
  }
  async function discuss({ history, article }) {
    const { data, raw } = await ask({ system: discussSystem(article), contents: history, schema: CHAT_SCHEMA });
    return { data: normChat(data), modelEntry: { role: "model", parts: [{ text: raw }] } };
  }

  /* ---------- 3) 읽기 자료 만들기 ---------- */
  const LEVEL_SPEC = {
    1: { name: "General news & magazine", words: "230-300", spec: "a news report or magazine feature (like The Guardian / The Atlantic / Monocle). Upper-intermediate (B2–C1) vocabulary, clear structure, a few idioms." },
    2: { name: "Specialist column", words: "300-380", spec: "an opinion column or analysis piece by a specialist in the field (like FT opinion, Dezeen opinion, Harvard Business Review). C1 vocabulary, a clear argued position, field terminology." },
    3: { name: "Research report / professional feature", words: "350-430", spec: "a policy/research report summary or long-form professional feature (like an OECD brief, McKinsey report, Nature news feature). Data-driven, hedged claims, cites (fictional but plausible, clearly generic) studies and figures, field terminology." },
    4: { name: "Academic paper", words: "380-460", spec: "an excerpt of a peer-reviewed academic paper: abstract followed by part of the introduction/discussion. Formal academic register, nominalisation, hedging, in-text citations in (Author, Year) format with invented generic author names, a clear research gap and contribution." },
    5: { name: "Graduate-level academic text", words: "420-520", spec: "a dense graduate-level theoretical text (like a chapter of an academic monograph or a review article). Abstract theoretical vocabulary, long complex sentences, engagement with schools of thought and concepts (real theorists may be named for widely known ideas), nuanced argumentation and counter-positions." },
  };

  const ARTICLE_SCHEMA = {
    title: "string", genre: "string", subtitle: "string",
    paragraphs: [{ sentences: [{ en: "string", ko: "string" }] }],
  };

  async function generateArticle({ category, level, topic, avoid = [], focus = null }) {
    const L = LEVEL_SPEC[level] || LEVEL_SPEC[2];
    const system = `You write original English reading material for an advanced learner's reading app. ${LEARNER}
Write like a real professional publication — never simplified "textbook" English. Everything must be original; do not copy existing articles. Do not invent quotes attributed to real living people; invented experts and studies must be clearly generic (e.g. "a 2023 study by researchers at a Dutch university").`;
    const prompt = `Field: ${category}
Level ${level} — ${L.name}: write ${L.spec}
Length: ${L.words} words, 4-6 paragraphs.
${topic ? `Specific topic requested by the learner: ${topic}` : focus ? "Choose a specific, current, debatable topic in this field in which the focus term below is central." : "Choose a specific, current, genuinely interesting topic in this field that invites debate."}
${focus ? `FOCUS TERM: "${focus.word}"${focus.ko ? ` (Korean: ${focus.ko})` : ""}. The learner is studying this term. Build the whole text around the concept it names: use the term naturally at least 3 times (inflected forms are fine), in different sentence positions and with typical collocations, so its meaning and usage are clear from context. The title should relate to it.` : ""}
${avoid.length ? `Do NOT reuse these topics: ${avoid.slice(-15).join(" | ")}` : ""}

The text must contain a clear central claim/thesis with supporting evidence (so it can be analysed for argument), and some field-specific vocabulary.

Return JSON:
- "title": headline / paper title
- "genre": short label of the text type, e.g. "Magazine feature", "Opinion column", "Policy report", "Journal article (excerpt)", "Monograph chapter"
- "subtitle": one-line standfirst / abstract teaser in English
- "paragraphs": the text split into paragraphs, each paragraph split into sentences; for each sentence "en" (the sentence exactly as written) and "ko" (accurate, natural Korean translation).`;
    const { data } = await ask({ system, prompt, schema: ARTICLE_SCHEMA, timeout: 75000, temperature: 0.9 });
    if (!Array.isArray(data.paragraphs) || !data.paragraphs.length) throw friendly("PARSE", "글을 만들지 못했어요. 다시 시도해 주세요.");
    return data;
  }

  /* 내가 붙여 넣은 글 → 문장 단위 + 번역 */
  async function prepareText({ text }) {
    const system = `You are a precise English–Korean translator for a reading app. Do not change, shorten or correct the original English.`;
    const prompt = `Split the following text into paragraphs and sentences, keeping every English sentence EXACTLY as written. Translate each sentence into natural Korean. Also give a short "title" (use the text's own headline if it has one, else write one), a "genre" label (e.g. "News article", "Journal article") and a one-line English "subtitle" summarising it.

TEXT:
"""
${text.slice(0, 12000)}
"""`;
    const { data } = await ask({ system, prompt, schema: ARTICLE_SCHEMA, timeout: 90000, temperature: 0.2 });
    if (!Array.isArray(data.paragraphs) || !data.paragraphs.length) throw friendly("PARSE", "글을 나누지 못했어요. 다시 시도해 주세요.");
    return data;
  }

  /* 핵심 어휘 · 주장과 근거 · 토론 질문 */
  const ANALYSIS_SCHEMA = {
    vocab: [{ word: "string", pos: "string", ko: "string", def: "string", example: "string" }],
    thesis: "string", thesis_ko: "string",
    points: [{ claim: "string", claim_ko: "string", evidence: "string", evidence_type: "string", strength: "string" }],
    assumptions: "string", counter: "string",
    structure: "string",
    questions: ["string"],
  };
  async function analyzeArticle({ article }) {
    const system = `You are an expert reading tutor analysing a text for an advanced Korean learner of English. ${LEARNER}`;
    const prompt = `TEXT — "${article.title}":
"""
${article.text.slice(0, 12000)}
"""

Return JSON:
- "vocab": the 12–16 most valuable words/phrases in THIS text for an advanced learner (field terminology, academic words, strong collocations, idioms — skip easy words). "word" as it appears (or its base form), "pos" (n./v./adj./adv./phr.), "ko" = Korean meaning in this context, "def" = short English definition, "example" = the sentence from the text where it appears.
- "thesis": the author's central claim in one English sentence; "thesis_ko": Korean.
- "points": 3–5 supporting claims. For each: "claim" (English), "claim_ko" (Korean), "evidence" (in Korean: what evidence the author gives — data, example, expert, analogy, reasoning — quoting key words), "evidence_type" (one of 통계·데이터 / 사례 / 전문가·연구 인용 / 논리적 추론 / 비유·유추 / 일화), "strength" (Korean, one sentence evaluating how convincing it is and why).
- "assumptions": in Korean, the hidden assumptions behind the argument (1–3 sentences).
- "counter": in Korean, the strongest counter-argument a critic could raise (2–3 sentences).
- "structure": in Korean, how the text is organised paragraph by paragraph (one short line per paragraph, "①…\\n②…").
- "questions": 4 thought-provoking English discussion questions about the text.`;
    const { data } = await ask({ system, prompt, schema: ANALYSIS_SCHEMA, timeout: 60000, temperature: 0.3 });
    data.vocab = data.vocab || []; data.points = data.points || []; data.questions = data.questions || [];
    return data;
  }

  /* 단어 말풍선 */
  const WORD_SCHEMA = { lemma: "string", pos: "string", ipa: "string", ko: "string", def: "string", nuance: "string", collocations: ["string"] };
  async function lookupWord({ word, sentence }) {
    const prompt = `Word clicked by a Korean learner: "${word}"
Sentence: "${sentence}"

Explain THIS word as used in THIS sentence. JSON: "lemma" (base form), "pos" (n./v./adj./adv./prep./conj./phr.), "ipa" (US IPA), "ko" (Korean meaning in this context, concise), "def" (short English learner's-dictionary definition), "nuance" (Korean, one sentence on nuance/register or how it differs from a similar word; "" if nothing notable), "collocations" (2–3 common collocations).`;
    const { data } = await ask({ system: "You are a concise bilingual English–Korean learner's dictionary.", prompt, schema: WORD_SCHEMA, timeout: 20000, temperature: 0.1 });
    return data;
  }

  /* 문장 구조 · 문법 분석 */
  const SENT_SCHEMA = {
    ko: "string", literal: "string",
    chunks: [{ text: "string", role: "string", note: "string" }],
    skeleton: "string",
    grammar: [{ point: "string", explain: "string" }],
    simple: "string",
    expressions: [{ phrase: "string", ko: "string" }],
  };
  async function analyzeSentence({ sentence, context }) {
    const prompt = `Analyse this sentence for an advanced Korean learner of English who finds long academic sentences hard to parse.
Sentence: "${sentence}"
${context ? `Context (surrounding text): "${context.slice(0, 1200)}"` : ""}

JSON:
- "ko": natural Korean translation.
- "literal": Korean 직독직해 — translate chunk by chunk in English word order, separated by " / ".
- "chunks": split the sentence into its meaningful structural chunks IN ORDER, covering the whole sentence. "text" = exact English chunk, "role" = Korean label (주어 / 동사 / 목적어 / 보어 / 수식어구 / 부사절 / 관계절 / 분사구문 / 삽입구 / 접속사 / 전치사구 / to부정사구 / 동격 …), "note" = Korean, what it modifies or does (short).
- "skeleton": the bare core of the sentence (main subject + verb + object/complement) in English, e.g. "The study / suggests / that…".
- "grammar": 2–4 grammar/structure points that make this sentence hard (e.g. reduced relative clause, inversion, nominalisation, cleft sentence, participle construction, hedging modal). "point" = name (Korean + English term), "explain" = Korean explanation using this sentence.
- "simple": the same meaning in plain, simpler English (one or two sentences).
- "expressions": 1–3 reusable phrases from the sentence with Korean meaning.`;
    const { data } = await ask({ system: "You are an expert English grammar and syntax tutor who explains in Korean.", prompt, schema: SENT_SCHEMA, timeout: 30000, temperature: 0.2 });
    data.chunks = data.chunks || []; data.grammar = data.grammar || []; data.expressions = data.expressions || [];
    return data;
  }

  /* ---------- 4) 쓰기 첨삭 (요약 · 의견 · 문장 업그레이드 · 에세이) ---------- */
  const WRITE_SCHEMA = {
    band: "string",
    scores: { content: "integer", organisation: "integer", vocabulary: "integer", grammar: "integer" },
    overall: "string",
    corrected: "string",
    corrections: [{ wrong: "string", right: "string", type: "string", reason: "string" }],
    upgraded: "string",
    upgrade_notes: [{ phrase: "string", why: "string" }],
    strengths: "string",
    next_step: "string",
    model: "string",
    counterpoint: "string",
  };
  const WRITE_KIND = {
    summary: `TASK: the learner wrote an English SUMMARY of the text below. Judge content: did the learner capture the thesis and the main supporting points accurately and concisely, in their own words, without personal opinion? "model" = your own model summary (80–120 words, academic register). "counterpoint" = "".`,
    opinion: `TASK: the learner wrote their OPINION on the author's argument in the text below. Judge content: clear position, reasons, engagement with the author's actual claims, examples. "model" = "" . "counterpoint": in English, 2–3 sentences raising the strongest objection to THE LEARNER'S position (to make them think), followed by the Korean translation in parentheses.`,
    upgrade: `TASK: the learner wants to UPGRADE this piece of writing to sophisticated, academic/professional English. "model" = an alternative version in a different style (e.g. more concise, or more persuasive) — start it with a label like "[Concise] ". "counterpoint" = "".`,
    discussion: `TASK: TOEFL iBT "Writing for an Academic Discussion". The learner read a professor's question and two classmates' posts (below) and wrote a contribution to the online class discussion (target: 100+ words, 10 minutes). Score like an official TOEFL rater: does the response clearly state and support a position, contribute something new rather than repeating the classmates, engage with their ideas, and use varied, precise language? "band": the TOEFL Academic Discussion score on the 0–5 scale (whole or .5), e.g. "4". "model" = a model 5-point response (120–150 words). "counterpoint" = "".`,
    email: `TASK: TOEFL iBT "Write an Email". The learner had to write an email for the situation below, covering all three required points (target ~100–150 words, 7 minutes). Score like an official TOEFL rater: are all three points addressed with enough detail, is the tone and register appropriate for the recipient (greeting, closing, politeness), is it well organised, and is the language accurate? "band": the TOEFL Email score on the 0–5 scale, e.g. "4". "model" = a model 5-point email. "counterpoint" = "".`,
    independent: `TASK: a TOEFL-style independent essay (agree/disagree or preference question, target ~300 words, 30 minutes). Score like a TOEFL rater: clear thesis, well-developed reasons with specific examples, coherent organisation with transitions, and varied, accurate language. "band": the score on the 0–5 scale, e.g. "3.5". "model" = a model 5-point essay (280–330 words). "counterpoint" = "".`,
    speaking: `TASK: the text is an automatic TRANSCRIPT of the learner SPEAKING freely for 1–2 minutes on the question below (target language listed with it). Ignore punctuation, capitalisation, and words that look like speech-recognition errors; do not list natural fillers or self-corrections as mistakes. Judge content: a clear position with reasons. In "overall", comment on clarity, flow and which target items were used. "upgraded" = how a highly proficient speaker would SAY it (natural spoken register, same ideas). "band" = "". "model" = a model spoken answer (90–120 words). "counterpoint" = "".`,
    lesson: `TASK: the learner answered the discussion question below in 3–5 sentences as the last step of a daily lesson, trying to use the lesson's target language (listed with the question). Judge content: a clear answer with a reason, and whether the target language is used naturally. In "overall", mention which target items were used well or misused. In "upgraded", work in target items where they fit naturally. "band" = "". "model" = a model answer (60–90 words) using several target items. "counterpoint" = "".`,
    essay: `TASK: the learner wrote a short ESSAY / argumentative paragraph answering the prompt below. Judge like an IELTS/academic writing examiner (task response, coherence and cohesion, lexical resource, grammatical range and accuracy). "model" = a model paragraph (120–180 words) answering the same prompt. "counterpoint" = "".`,
  };
  async function reviewWriting({ kind, text, article, prompt: taskPrompt }) {
    const system = `You are an expert academic writing coach for an advanced Korean learner. ${LEARNER} Be honest but encouraging; explanations in Korean, all English examples natural and precise.`;
    const prompt = `${WRITE_KIND[kind] || WRITE_KIND.upgrade}
${article ? `\nTEXT the learner read — "${article.title}":\n"""\n${article.text.slice(0, 8000)}\n"""` : ""}
${taskPrompt ? `\nPROMPT: ${taskPrompt}` : ""}

LEARNER'S WRITING:
"""
${text}
"""

Return JSON:
- "band": as described in TASK, or "" if TASK does not mention a band.
- "scores": each 1–10 — content (task/accuracy of content), organisation (coherence, cohesion), vocabulary (range, precision, collocation, register), grammar (range and accuracy).
- "overall": Korean, 2–3 sentences overall feedback.
- "corrected": the learner's text with only the errors fixed (keep their wording otherwise).
- "corrections": every real error: "wrong", "right", "type" (관사 / 시제 / 전치사 / 수 일치 / 동사 형태 / 관계사 / 연결어 / 가정법 / 문법 (other grammar) / 어휘 / 철자 / 표현 / 어조 / 구성), "reason" in Korean.
- "upgraded": the learner's text rewritten as a highly proficient academic writer would write it, keeping their ideas.
- "upgrade_notes": 3–6 expressions/structures used in "upgraded" worth learning: "phrase" (English) and "why" (Korean).
- "strengths": Korean, what the learner did well (1–2 sentences).
- "next_step": Korean, the single most useful thing to practise next.
- "model", "counterpoint": as described in TASK.`;
    const { data } = await ask({ system, prompt, schema: WRITE_SCHEMA, timeout: 60000, temperature: 0.3 });
    data.corrections = data.corrections || []; data.upgrade_notes = data.upgrade_notes || []; data.scores = data.scores || {};
    return data;
  }

  /* TOEFL 스타일 새 주제 */
  const TOEFL_SCHEMA = {
    discussion: { professor_name: "string", professor_post: "string", student1_name: "string", student1_post: "string", student2_name: "string", student2_post: "string", ko: "string" },
    email: { to: "string", situation: "string", bullet1: "string", bullet2: "string", bullet3: "string", ko: "string" },
    independent: { prompt: "string", ko: "string" },
  };
  const TOEFL_ASK = {
    discussion: `Write a TOEFL iBT "Academic Discussion" writing task. The professor's post (70–110 words) introduces a debatable question; two students (with first names) each post 40–70 words taking DIFFERENT positions with a reason/example. "ko" = the question summarised in one Korean sentence.`,
    email: `Write a TOEFL iBT "Write an Email" task: a realistic situation (2–3 sentences, to a specific recipient with name/role) and exactly three things the email must do (short imperative phrases). "ko" = one Korean sentence summarising the task.`,
    independent: `Write a classic TOEFL independent writing prompt (agree/disagree with a statement, or choose between two preferences), ending with "Use specific reasons and examples to support your answer." "ko" = Korean summary of the statement/question.`,
  };
  async function toeflPrompt({ type, category, avoid = [] }) {
    const { data } = await ask({
      system: "You write official-style TOEFL iBT writing tasks. They are clear, realistic and debatable, written in natural academic English.",
      prompt: `${TOEFL_ASK[type]}
Topic area: ${category}. Make it specific and interesting for someone who works in or studies this field.${avoid.length ? " Avoid these topics: " + avoid.slice(-10).join(" | ") : ""}`,
      schema: TOEFL_SCHEMA[type], timeout: 30000, temperature: 1,
    });
    if (type === "discussion") return { professor: { name: data.professor_name, post: data.professor_post }, students: [{ name: data.student1_name, post: data.student1_post }, { name: data.student2_name, post: data.student2_post }], ko: data.ko };
    if (type === "email") return { to: data.to, situation: data.situation, bullets: [data.bullet1, data.bullet2, data.bullet3], ko: data.ko };
    return { prompt: data.prompt, ko: data.ko };
  }

  async function essayPrompt({ category }) {
    const { data } = await ask({
      system: "You set academic writing tasks.",
      prompt: `Write one thought-provoking argumentative essay prompt (IELTS Task 2 / graduate seminar style) in the field "${category}". JSON: "prompt" (English), "prompt_ko" (Korean translation), "hint" (Korean, 1 sentence on how to approach it).`,
      schema: { prompt: "string", prompt_ko: "string", hint: "string" }, timeout: 20000, temperature: 1,
    });
    return data;
  }

  /* ---------- 쉬운 단어 → 학술·전문 단어 ---------- */
  const UP_ITEM = { plain: "string", ups: ["string"], ko: "string", example: "string", example_ko: "string" };
  async function upgradeWords({ category, exclude = [] }) {
    const { data } = await ask({
      system: `You help an advanced Korean learner replace everyday English with the precise vocabulary professionals and academics use. ${LEARNER}`,
      prompt: `Field: ${category}
Give 15 pairs where a layperson would say something plain/everyday (a word or short phrase, e.g. "big building", "make cheaper", "rule") and an expert in this field would use a specialised or academic term instead.
For each: "plain" (the everyday wording), "ups" (1–3 professional/technical alternatives, most useful first), "ko" (Korean meaning + a short note on the nuance or when experts use it), "example" (one natural sentence from a professional context using the first alternative), "example_ko" (Korean translation).
Mix field terminology, verbs and adjectives.${exclude.length ? " Do not repeat: " + exclude.slice(-60).join(", ") : ""}`,
      schema: { items: [UP_ITEM] }, timeout: 40000, temperature: 0.8,
    });
    return (data.items || []).filter((x) => x.plain && x.ups && x.ups.length);
  }
  async function upgradeWord({ word }) {
    const { data } = await ask({
      system: `You help an advanced Korean learner replace everyday English with precise academic and professional vocabulary. ${LEARNER}`,
      prompt: `The learner wrote this plain word or phrase (it may be in Korean): "${word}".
Give "plain" (the everyday English form), "ko" (Korean meaning) and "options": 3–5 more academic, formal or specialised alternatives, each with "word", "nuance" (Korean: how it differs, when to use it, register), "example" (a natural academic sentence), "example_ko" (Korean).`,
      schema: { plain: "string", ko: "string", options: [{ word: "string", nuance: "string", example: "string", example_ko: "string" }] },
      timeout: 25000, temperature: 0.5,
    });
    return data;
  }

  /* ---------- 음성 파일 만들기 (Gemini TTS) ----------
     아이폰 홈 화면 앱에서는 기기 음성이 무음 스위치를 못 넘어서, 무음 모드일 땐 이 음성 파일을 오디오로 틀어요 */
  const TTS_MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];
  function pcmToWav(pcm, sr) {
    const buf = new ArrayBuffer(44 + pcm.length), d = new DataView(buf), w = (o, t) => { for (let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); };
    w(0, "RIFF"); d.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, sr, true); d.setUint32(28, sr * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, "data"); d.setUint32(40, pcm.length, true);
    new Uint8Array(buf, 44).set(pcm);
    return buf;
  }
  async function tts({ text, lang = "en-US", voice = "Kore", timeout = 20000 }) {
    const g = await client();
    const RM = g.mod.ResponseModality;
    const gc = { responseModalities: [RM ? RM.AUDIO : "AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, languageCode: lang } };
    let lastErr;
    for (const m of TTS_MODELS) {
      try {
        const model = g.mod.getGenerativeModel(g.ai, { model: m, generationConfig: gc });
        const res = await Promise.race([model.generateContent(String(text)), new Promise((_, rej) => setTimeout(() => rej(friendly("TIMEOUT", "음성을 만들지 못했어요.")), timeout))]);
        const r = res.response;
        const parts = typeof r.inlineDataParts === "function" ? r.inlineDataParts() : ((r.candidates && r.candidates[0] && r.candidates[0].content.parts) || []).filter((x) => x.inlineData);
        const d = parts && parts[0] && parts[0].inlineData;
        if (!d || !d.data) throw friendly("PARSE", "음성이 비어 있어요.");
        const bin = atob(d.data), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46) return u8.buffer; // 이미 WAV
        const sr = +(/rate=(\d+)/.exec(d.mimeType || "") || [0, 24000])[1];
        return pcmToWav(u8, sr);
      } catch (e) {
        lastErr = e && e.code ? e : geminiError(e);
        if (!["MODEL", "UNKNOWN", "TIMEOUT", "PARSE"].includes(lastErr.code)) break;
      }
    }
    throw lastErr;
  }

  /* ---------- 영작: 한국어 뜻 → 영어로 쓰기 → 첨삭 ---------- */
  const KEYS = [{ en: "string", ko: "string" }], COMPOSE_ITEM = { ko: "string", en: "string", hint: "string", keys: KEYS };
  const COMPOSE_SPEC = `"ko" = a natural, polished Korean sentence (not translationese) expressing one fairly complex idea, "en" = a model English translation (B2–C1 wording, one advanced structure, 10–18 words), "hint" = the reusable structure skeleton of "en" (e.g. "Not only does A …, but it also …"), "keys" = the 4–5 hardest words or collocations of "en" in dictionary form, each with "en" and a short Korean meaning "ko"`;
  async function composeItems({ category, avoid = [] }) {
    const { data } = await ask({
      system: `You write Korean-to-English composition drills for an advanced Korean learner. ${LEARNER}`,
      prompt: `Field: ${category}
Write 15 Korean sentences for the learner to translate into advanced English, as they might appear in a serious discussion, column or paper in this field. Each should call for a different advanced structure (concession, inversion, cleft, participle clause, conditional, nominalisation, hedging…) and go from easier to harder. Do not invent statistics or studies.${avoid.length ? `\nDo not repeat ideas from: ${avoid.join(" / ")}` : ""}
Return "items": ${COMPOSE_SPEC}. Check the Korean for spelling and naturalness.`,
      schema: { items: [COMPOSE_ITEM] }, timeout: 80000, temperature: 0.9,
    });
    const items = (data.items || []).filter((x) => x && x.ko && x.en);
    if (items.length < 5) throw friendly("PARSE", "문장이 덜 만들어졌어요. 다시 시도해 주세요.");
    return items;
  }
  async function reviewCompose({ ko, model, text }) {
    const { data } = await ask({
      system: `You are an expert Korean-to-English translation and academic writing coach for an advanced Korean learner. ${LEARNER} Be honest but encouraging.`,
      prompt: `The learner translated this Korean sentence into English.
KOREAN: ${ko}
ONE POSSIBLE ANSWER (many others are equally valid; never mark something wrong just because it differs): ${model}
LEARNER'S ENGLISH: """${text}"""

Return JSON:
- "score": 1–10 (meaning conveyed, accuracy, naturalness, register).
- "overall": Korean, 1–2 sentences: does it convey the full meaning, and what is good or missing?
- "corrections": every real error or unnatural phrase: "wrong" (exact fragment), "right", "type" (관사 / 시제 / 전치사 / 수 일치 / 동사 형태 / 관계사 / 연결어 / 가정법 / 문법 (other grammar) / 어휘 / 철자 / 표현 / 어조 / 의미), "reason" in Korean. Empty if none.
- "corrected": the learner's sentence with only the errors fixed.
- "upgraded": the learner's sentence raised to sophisticated C1–C2 English, keeping its approach where possible.
- "upgrade_notes": 1–3 expressions or structures from "upgraded" worth learning: "phrase" (English) and "why" (Korean).`,
      schema: { score: "integer", overall: "string", corrections: [{ wrong: "string", right: "string", type: "string", reason: "string" }], corrected: "string", upgraded: "string", upgrade_notes: [{ phrase: "string", why: "string" }] },
      timeout: 30000, temperature: 0.2,
    });
    data.corrections = data.corrections || []; data.upgrade_notes = data.upgrade_notes || []; data.model = model;
    return data;
  }

  /* ---------- 오늘의 레슨: 한 주제로 묶은 하루 분량 ---------- */
  const LESSON_SCHEMA = {
    title: "string", title_ko: "string",
    words: [{ word: "string", pos: "string", ko: "string", nuance: "string", example: "string", example_ko: "string" }],
    sentences: [{ en: "string", ko: "string", pattern: "string", explain: "string", keys: KEYS }],
    expressions: [{ phrase: "string", ko: "string", example: "string", example_ko: "string" }],
    upgrades: [UP_ITEM],
  };
  const PRACTICE_SCHEMA = { passage: [{ en: "string", ko: "string" }], compose: [COMPOSE_ITEM], prompt: "string", prompt_ko: "string", model: "string" };
  // 양이 많아서 두 번에 나눠 만들어요: ① 단어·문장·표현 ② 그걸로 읽기·영작·쓰기. ②가 실패하면 앱이 기본 자료로 채워요
  async function generateLesson({ category, avoidWords = [], avoidTitles = [] }) {
    const system = `You design daily lessons that move an advanced Korean learner from everyday English to C1–C2 academic and professional discussion. ${LEARNER}`;
    const has = (list, ...keys) => (list || []).filter((x) => x && keys.every((k) => x[k] && x[k].length));
    const { data } = await ask({
      system,
      prompt: `Field: ${category}
Create the core language of ONE coherent daily lesson built around a single specific, thought-provoking topic in this field.${avoidTitles.length ? ` Topics already covered (choose something different): ${avoidTitles.join("; ")}.` : ""}
- "title": short English topic title; "title_ko": Korean translation.
- "words": exactly 15 advanced words or collocations (C1–C2) needed to discuss the topic. "word" = dictionary form, "pos" (n./v./adj./adv./phr.), "ko" = short Korean meaning, "nuance" = Korean, one short sentence on usage, register or typical collocations, "example" = one natural sentence that contains the word, "example_ko".${avoidWords.length ? ` Do not use: ${avoidWords.join(", ")}.` : ""}
- "sentences": exactly 6 sophisticated sentences (10–18 words) about the topic, each showing a different advanced structure (e.g. inversion, cleft sentence, participle clause, concession, conditional without if, nominalisation). "ko" = natural Korean translation, "pattern" = the reusable skeleton (e.g. "Not only does A …, but it also …"), "explain" = Korean, 1–2 sentences on how it works and when to use it, "keys" = the 4–5 hardest words or collocations of the sentence in dictionary form, each with "en" and a short Korean meaning "ko".
- "expressions": exactly 8 multi-word expressions for arguing, hedging, conceding or developing a point in discussion. "phrase", "ko" (Korean meaning; all eight must be clearly different), "example" (about the topic), "example_ko".
- "upgrades": exactly 8 pairs: "plain" = everyday wording, "ups" = 1–2 precise academic alternatives (best first), "ko" = Korean meaning + nuance, "example" = a sentence using the first alternative in exactly that form, "example_ko".
Check every Korean sentence for spelling and naturalness.`,
      schema: LESSON_SCHEMA, timeout: 80000, temperature: 0.8,
    });
    data.words = has(data.words, "word", "ko", "example"); data.sentences = has(data.sentences, "en", "ko");
    data.expressions = has(data.expressions, "phrase", "ko"); data.upgrades = has(data.upgrades, "plain", "ups");
    if (!data.title || data.words.length < 8 || data.sentences.length < 4 || data.expressions.length < 5 || data.upgrades.length < 5) throw friendly("PARSE", "레슨이 덜 만들어졌어요. 다시 시도해 주세요.");
    try {
      const { data: p } = await ask({
        system,
        prompt: `Field: ${category}
Lesson topic: ${data.title}
WORDS: ${data.words.map((w) => w.word).join("; ")}
EXPRESSIONS: ${data.expressions.map((x) => x.phrase).join("; ")}
SENTENCE PATTERNS: ${data.sentences.map((x) => x.pattern).filter(Boolean).join("; ")}
Write the practice part of this lesson.
- "passage": a well-written short article of 16–20 sentences on the topic in the style of a quality magazine, naturally using at least 12 of the WORDS and at least 4 of the EXPRESSIONS. One entry per sentence: "en", "ko". Do not invent statistics, studies or quotations.
- "compose": exactly 4 NEW sentences on the topic for a Korean-to-English composition drill, each reusing at least one of the words, expressions or patterns: ${COMPOSE_SPEC}.
- "prompt": one open discussion question in English on the topic that the learner answers in 3–5 sentences; "prompt_ko": Korean translation; "model": a model answer to it (70–100 words, C1–C2) using several of the words and expressions.
Check every Korean sentence for spelling and naturalness.`,
        schema: PRACTICE_SCHEMA, timeout: 60000, temperature: 0.8,
      });
      Object.assign(data, { passage: has(p.passage, "en"), compose: has(p.compose, "ko", "en"), prompt: p.prompt, prompt_ko: p.prompt_ko, model: p.model });
    } catch (e) { console.warn("[lesson practice]", e); data.passage = []; data.compose = []; }
    return data;
  }

  /* ---------- 5) 분야별 어휘 더 만들기 ---------- */
  async function moreVocab({ category, exclude = [] }) {
    const { data } = await ask({
      system: `You are a lexicographer building specialised vocabulary lists for an advanced Korean learner of English. ${LEARNER}`,
      prompt: `Field: ${category}
Give 12 advanced, genuinely useful specialised words or fixed phrases (C1–C2) that professionals in this field use when discussing it in depth. Mix terminology, academic verbs/adjectives and collocations. Avoid: ${exclude.slice(-80).join(", ")}.
JSON "words": each with "word", "pos" (n./v./adj./adv./phr.), "ko" (Korean meaning), "example" (natural example sentence from a professional context), "example_ko" (Korean translation).`,
      schema: { words: [{ word: "string", pos: "string", ko: "string", example: "string", example_ko: "string" }] },
      timeout: 40000, temperature: 0.8,
    });
    return data.words || [];
  }

  return {
    isReady, warm, ask,
    firebase: () => client().then((g) => ({ app: g.app, base: g.base })),
    userEntry: (text) => ({ role: "user", parts: [{ text }] }),
    modelEntry: (obj) => ({ role: "model", parts: [{ text: JSON.stringify(obj) }] }),
    chat, discuss, generateArticle, prepareText, analyzeArticle, lookupWord, analyzeSentence,
    reviewWriting, essayPrompt, toeflPrompt, tts, moreVocab, generateLesson, composeItems, reviewCompose, upgradeWords, upgradeWord, LEVEL_SPEC,
  };
})();
