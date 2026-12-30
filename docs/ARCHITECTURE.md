# Architecture

## Files
| Path | Role |
|---|---|
| `index.html` | Shell: topbar (brand "M" Mongle, streak chip), `#view`, tabbar (카테고리 / Vocab / Writing / AI 채팅), side panel, script tags |
| `sw.js` | Service worker. `CACHE = "mongle-vN"`. Network-first for same origin, cache-first for CDN. `CORE` lists precached files |
| `manifest.webmanifest`, `icons/` | PWA install |
| `js/config.js` | Public Firebase web config + `recaptchaSiteKey` (App Check) |
| `js/ai.js` | `window.AI`: all Gemini calls (Firebase AI Logic) |
| `js/speech.js` | `window.Speech`: TTS/STT, voice ranking, iOS audio session |
| `js/sync.js` | `window.Sync`: Firebase Auth (email + verification) and Firestore sync |
| `js/app.js` | Everything else: state `S`, hash router, all views |
| `js/data/categories.js` | 22 categories (id, ko name, icon, word count) |
| `js/data/vocab/<id>.json` | 5,371 specialist words, loaded on demand |
| `js/data/articles.js` | Seed reading articles |
| `js/data/phrases.js` | Expression bank (academic phrases) |
| `js/data/toefl.js` | `window.TOEFL` = {discussion: 8, email: 6, independent: 8} task bank |
| `js/data/upgrade.js` | `window.UPGRADE`: 5 groups (verb 46, adj 34, noun 26, link 27, phrase 25 = 158), items `[plain, "up · up", ko nuance, example]` |
| `js/data/reads/<id>.json` | 10 built-in texts per field (220), levels 1,1,2,2,2,3,3,3,4,4, 9 sentences with Korean each, loaded on demand |
| `js/data/lesson.js` | `window.LESSON_BANK`: 60 advanced sentence patterns, discussion prompts with model answers, TOEFL answer skeletons, used when AI is unavailable |
| `css/style.css` | Base styles (inherited from the earlier deutsch-app look) |
| `css/depth.css` | Mongle-specific styles + responsive (768 / 1024 px) |
| `firestore.rules` | `users/{uid}` readable/writable only by that uid with `email_verified` |
| `tools/tests/` | Playwright scripts (see TESTING.md) |

## AI (`js/ai.js`)
- Firebase AI Logic, Gemini backend, free tier. Model `gemini-3.5-flash-lite`, fallback `gemini-4-hydrogen`. App Check enforced (github.io only).
- Core helper: `ask({system, prompt | contents, schema, timeout, temperature})` → JSON via responseSchema.
- Exports: `chat`, `discuss`, `generateArticle`, `prepareText`, `analyzeArticle`, `lookupWord`, `analyzeSentence`, `reviewWriting` (WRITE_SCHEMA incl. `band` 0–5 and a model answer; kinds summary / opinion / upgrade / essay / discussion / email / independent), `essayPrompt`, `toeflPrompt({type, category, avoid})`, `moreVocab`, `upgradeWords({category, exclude})` → 15 × {plain, ups[], ko, example, example_ko}, `upgradeWord({word})` → {plain, ko, options[{word, nuance, example, example_ko}]}, `LEVEL_SPEC` (L1–L5), `firebase()`.

## State and sync
- `S` in localStorage, `DEFAULTS` in app.js. Includes settings (accent, rate, voice, `soundMode`, `autoSpeak` default true via `autoSpeak2` migration, `voiceTipOff`), vocab stats `vstats`, `extraVocab`, `upgradeCat`, `writings`, readings, streak.
- Sync: Firestore doc `users/{uid}` = {data: gzip Bytes, ts, device, v, size}.
  - Versioning with `S._mod` / `S._sync`; deletions as tombstones in `S.tomb`; `resetAt` for full resets.
  - Merge = union, newer side wins; `vstats` element-wise max; `extraVocab` and `upgradeCat` merged per category (`upgradeCat` by `plain`).
  - `SYNC_KEYS` in app.js lists synced keys.
  - Sync UI appears only in Settings.
- `Sync` exports: init, onChange, user, verified, signUp, signIn, signOut, resendVerification, resetPassword, refresh, push, pull, watch, stopWatch, merge.

## Recorded voice (`audio/`, `tools/voice/`)
- `audio/<last key char>/<key>.m4a` (AAC 32 kbps mono). `voiceKey(text)` turns text into the file name; `js/data/voice.js` (generated) holds that function and `VOICE_HAVE`, the last 5 characters of every key.
- `Speech.speak(text | [word, example])` uses recordings only when every part has one (`recParts`), otherwise the older path (device voice, or Gemini files on iPhone). A failed download falls back to the device voice. Heard clips stay in the `mongle-voice2` cache (rename it when existing clips are re-recorded), which survives version bumps; the service worker ignores `/audio/`. `Speech.preload` fetches the next words quietly.
- Settings: `settings.recorded` (default on), US accent only.
- **After adding or changing built-in English**: `node tools/voice/list.js > list.jsonl`, `python tools/voice/make.py list.jsonl audio <model dir>` (skips existing files), `python tools/voice/check.py list.jsonl audio 200`, `node tools/voice/index.js`. Without this, new text is simply read by the device voice.
- `tools/voice/say.txt` holds pronunciations for names, loanwords and abbreviations; after editing it, rerun `make.py` with `FORCE=1` on a list of just those lines.
- Setup used: Python 3.12, `pip install onnxruntime spacy num2words espeakng-loader phonemizer-fork addict regex huggingface_hub faster-whisper`, `pip install --no-deps misaki`, spaCy `en_core_web_sm`; from Hugging Face `onnx-community/Kokoro-82M-v1.0-ONNX` the files `onnx/model.onnx`, `tokenizer.json`, `voices/af_heart.bin` (set `HF_HUB_DISABLE_XET=1`). Kokoro is Apache 2.0. About 2 files per second on 4 cores.

## Speech (`js/speech.js`)
- Modes (Settings › 소리, Apple devices only):
  - `both` (default): while speaking, set `navigator.audioSession.type = "playback"` and loop a silent WAV so it sounds even with the silent switch on. Release 600 ms after speech ends (reschedule while still speaking) back to `ambient`, so YouTube can resume.
  - `mix`: always `ambient`. Plays alongside YouTube, but is muted by the silent switch.
- `speak()` waits for the silent loop's `play()` to resolve (cap 350 ms) before speaking on iOS; otherwise the first words can still be muted by the silent switch.
- iOS + 🔊 mode: speech is Gemini TTS audio (`AI.tts`) played via `<audio>` (`speakFile`), cached in Cache Storage `mongle-tts`; device voice (`speakSynth`) is the fallback and the 🎧 / non-iOS path.
- `prime()`: a volume-0 utterance on the first pointerdown (and when sending a chat with auto-read on), to unlock iOS.
- Voice ranking: Premium/프리미엄 +60, Enhanced/고품질/향상 +45 (name + voiceURI), Natural/Neural/Online +50, Siri +40, known good Apple names +20, Google +15; novelty voices excluded. In the chat view, Apple users without a natural voice see a `.voice-tip` explaining how to download one.
- `clean()` strips emoji/markdown. `chunks()` splits on sentence punctuation followed by whitespace (so "1.5" stays intact) and merges chunks under 160 chars; utterances are queued sentence by sentence.
- Exports: speak(text, {btn, rate, onend}), stop, listen, utter, sttSupported, isApple, isIOS (incl. iPadOS via maxTouchPoints), prime, setMode, getMode, voices, quality, current, natural, _chunks, setRate, setVoice, setAccent, getAccent.

## Views (hash routes in app.js)
- **Home**: stats, categories grid, then (bottom) recent readings and "내가 찾은 글로 공부하기" import card.
- **Today's lesson** (`#/lesson`, `#/lesson/<YYYY-MM-DD>/<step>`; card at the top of Home): one ~90 min lesson per day on a single topic. Three parts (`LS_PARTS`, minutes from `stepMin`). 외우기: review (up to 40 missed/due words, omitted if none) → fix → words (50 in sets of 10, each set followed by a drill). 만나기: passage → listen → sentences (6, sets of 3 + drill) → expressions (8) + upgrades (8) (sets of 4+4 + drill). 써 보기: quiz (30, today's misses first, incl. sentence ordering) → compose (12 Korean sentences → English, `composeRun`) → write (`reviewWriting` kind `lesson`) → done.
  - Field rotates daily (`lessonCat()`), the user can pick another. `AI.generateLesson` on start (two requests: 15 core words + language, then passage/compose/prompt; `fillLesson` adds bank words up to 50 and fills whatever failed), avoiding recent words/titles; on failure or "기본 레슨으로 시작" → `bankLesson()` from vocab JSON, PHRASES, UPGRADE, LESSON_BANK (no quota, works offline once vocab is cached).
  - Stored in `S.lessons[day]` {cat, src, step, score, done, …}, last 14 days (size), synced; merge keeps the copy with more progress. Only missed (or starred) words go to 내 단어장. Finishing counts for the streak.
  - **Repeating mistakes**: `drill()` re-asks a missed question after 3 questions, then once more 6 later (two correct answers to clear; word questions change form each time). Only the first answer counts for score/`vstats`. `weak(word)` = missed and not yet correct (misses + 2) times → stays due daily. `runQuiz` and the card review also bring misses back within the session.
  - **Steps and skipping**: order in `LS_STEPS`; progress is `L.did[step] = 1 | "skip"` (`didOf` converts older lessons that only had the number `step`). `S.settings.oral` (this device) hides listen + speak; review, fix, listen and speak also have "이 단계 건너뛰기". `S.settings.dayWords` = 20/30/50.
  - **Known words** `S.srs[word] = {c, b, d, w?}`: first-time-correct or skipped words are checked after 1, 3, 7 and 16 days (`WORD_GAPS`; saved sentences use `SRS_GAPS` 3, 7, 16), then dropped. `d` is a day number; `w` holds content only for words not in the vocab files. `reviewWords(max)` returns up to 30 missed words plus due ones, topped up to 30 with words due soon (an early correct answer does not change the schedule). The first 40 become `L.review`, the rest `L.again` (up to 12 mixed into each word set by `weave`); entries over 3 weeks late are dropped. A miss moves the word to `S.saved`.
  - **Typing**: `wordQ` asks for typed answers from the third appearance, in reviews, and for missed words in the final quiz; one-letter slips get a second try (`oneOff`).
  - **Listen** (`lessonListen`): 8 sentences, shadowing or dictation, compared by `diffWords`. **Speak** (`lessonSpeak`): the same question for 2:00, 1:30, 1:00; repeated `Speech.listen` fills an editable text box; reviewed as kind `speaking`.
  - **Focus screens**: `focusBar(href,label,pct,text)` sets `body.focus` (tabbar hidden on phones, topbar shows exit + progress); `route()` clears it. Main buttons sit in `.dock` (sticky bottom; static while the button is `.btn-ghost`, i.e. not the main action yet). Quiz feedback `#fb` is sticky too.
  - **Header**: the logo row never changes. `focusBar` fills `#fbar`, a second row in the sticky header (exit, title, count, progress); `drill` rewrites it with question counts. `move`/`nav` in `lessonView` add ‹ 이전 / 다음 › using `setAt`, `cpAt`, `lnAt`.
  - **After an answer** (`drill`, `runQuiz`): `sayAnswer` reads it (`settings.quizSay` = all/word/off; `Speech.speak(…, {auto: 1})` never creates new TTS files), `glossOpts` adds meanings to all options (collocation options from `PAIR_KO` in `pairs.js`), and a miss shows `copyHtml`/`bindCopy` (type the answer once; `#nx` becomes the skip link). `bindPlayAll` plays a word set.
  - **Example meanings**: `koOf(example, example_ko)` falls back to `EX_KO` (`js/data/examples.js`, keyed by the English sentence); `check_banks.js` fails if a bundled example has none.
  - **Learn, check, write**: `part3` runs sentence/expression sets like word sets (`snAt`, `exAt`); questions come from `orderQ`, `frameQ`, `exprQ`, `upQ`. A drill item with `twice` is asked again as typing after a correct first answer. `lessonCompose` picks the writing items (`from` labels where each came from). `hintKeys` = item `keys`, `SENT_KEYS` (`js/data/keys.js`, same order as `LESSON_BANK.sentences`), then glosses from today's words, `KEY_KO`, `PAIR_KO`. `composeRun` appends a failed item once (`retry`).
  - **Previous question**: `keepQ(hist, nodes)` stores a cleaned copy of an answered question; `bindPast(hist)` takes over `#lsPrev` and shows copies in `#qPast` while the live question stays hidden (`body.qpast`). Nothing is re-scored. Copies live in memory only.
  - **Resuming**: `drill` stores its remaining queue in `localStorage["mongle-drill"]` (this device, one at a time); `L.cpAt`, `L.lnAt`, `L.setAt` hold the compose/listen/word-set positions.
  - **Scroll memory**: the `hashchange` listener keeps `trail`/`spots` and restores the position only when returning to the previous screen.
- **Built-in texts** (`loadReads(cat)`, ids `base-<cat>-<n>`, `source: "base"`): never copied into `S.articles` (size, sync); look any article up with `artOf(id)`. `route()` loads the field file first when a category, reader or writing-history screen needs it. They cannot be deleted. `bankLesson` picks an unread one (`L.rid`, marked read after the passage step). Keep the order in the files: ids depend on it.
- **Next lesson** (`prepNext`): after the first finished step of today's lesson, one AI lesson for the next field is made in the background and kept in `localStorage["mongle-next"]` (this device only, until used). `lessonCat()` suggests its field; `makeLesson` uses it without calling AI. Up to 3 automatic tries a day (`mongle-next-try`), plus a manual button (`.ls-nx`).
- **Saving**: `keepBtn(en, ko, small)` renders the ☆ for a sentence; one delegated click handler toggles it and updates every copy on screen. Saved sentences live in `S.notes` with `s: 1` (`why` = Korean), so sync and tombstones work as for expressions. Lists: `#/write/sentences`, `#/write/notes` (`notesView`); "뜻 보고 영작하기" feeds up to 15 into `composeRun`. Words go to `S.saved`. Lesson sentences and text use the reader's word bubble via `lessonBubble` (a `lite` article: no structure analysis). When AI lookup fails, the bubble falls back to the built-in vocab (exact or inflected form only).
  Saved sentences with Korean come back after 3, 7 and 16 days (`sentDue`, `sentDone`; fields `b` step, `d` day number, `m` time on the note). Score below 7 or only viewing the answer → tomorrow.
- **Short lesson**: `shorten(L)` keeps the first part of each list (`LS_S`) and folds the rest into `L.rest`; `growLesson(day)` joins them again, continues after the finished part and sets `step` above 100 so sync keeps the grown copy. `S.settings.short` makes new lessons short.
- **Lesson discussion** (`lessonTalk`, last step when `L.talk`): chat stored in `S.discuss["ls-" + L.created]`, removed with its lesson; `AI.discuss` gets `article.target` and `article.question`. Finishing writes one `kind: "talk"` record to `S.writings`.
- **Collocations** (`js/data/pairs.js`, 150): `mixPairs` puts 2 in every set of 10 lesson words (a fifth of the daily words). They are ordinary words everywhere else (saved, spaced checks); `wordQ` finds them with `pairOf` and blanks only the partner word.
- **Mixed grammar** (`js/data/grammar.js`, 96 in 8 types, append only because results are stored by position as `S.vstats["g:n"]`): `gramPick` never repeats a type back to back and favours types from the learner's corrections (`gramType` reads the reason for old corrections typed just 문법). Used at `#/write/mistakes/mix` and in the lesson quiz (13 words, 5 grammar, 4 expressions, 4 upgrades, 4 sentences).
- **Colours**: light theme only (dark mode was removed in v25 at the user's request). Use the CSS variables (`--card`, `--on-ink`, `--*-tx`).
- **내 실수 노트** (`#/write/mistakes`, `/drill`): corrections from `S.writings` by type; `S.fixes["date|i"] = [ok, due]` schedules re-fixing after 3 then 7 days (tomorrow after a miss). Up to 5 are placed in the lesson's fix step. Speaking is excluded because of transcription errors.
- **심화 영작** (`#/write/compose`, `composeView`): pick a field, 15 Korean sentences (`AI.composeItems`, fallback `bankCompose`), each corrected by `AI.reviewCompose` (score /10, corrections, upgrade, model answer) and saved in `S.writings` as kind `compose`.
- **Offline / AI failure**: every writing review goes through `putWriting`; on error `keepForLater()` stores the text with `result.pending` and shows a model answer (compose, lesson), answer skeleton (TOEFL) or thesis + claims (summary, if analysed). `flushPending()` reviews up to 8 waiting texts on app start, on the `online` event, or from the button in 첨삭 기록. `AI.ask` fails immediately when `navigator.onLine` is false. sw.js caches all vocab JSON in the background after install. Lesson sizes: `LS_N` (bank) and the prompt in `generateLesson` (AI).
- **Category / Reading**: AI articles L1–L5. Every word is clickable (title and subtitle too) → bubble from `lookupWord`. Side panel: sentence structure and grammar (`analyzeSentence`), key vocab, claims and evidence (`analyzeArticle`), Deep Discussion (`discuss`).
- **Vocab**: 22 categories, search, quizzes, `moreVocab`.
- **Writing** (`writeView(sub, arg, arg2)`):
  - Main page: today's topic card (3 daily items: discussion, independent, email; "🔄 다른 후보"), TOEFL task list, "더 보기" rows (Expression Upgrade 158개, 표현 뱅크, 내 표현 노트), history with band.
  - Daily topics: localStorage `mongle-daily` {day, items}, history `mongle-daily-hist` (last 40). `refreshDaily()` runs 3 parallel `toeflPrompt` calls, categories rotated by day plus the last-read category; `dailyFallback()` rotates the bank.
  - `toeflView(type, idx)`: idx `d0..d2` = daily items, else bank index. Layout `.tf-split > .tf-l` (task) / `.tf-r` (editor + result). Timer only via `#tBtn` (▶ Start / ■ Stop resets). Word count; draft in `mongle-draft-toefl-<type>`; AI new topic by category; submit → `reviewWriting` → saved in `S.writings` {kind, text, result, prompt, task, minutes, date}.
  - `reviewHtml`: `.band` "TOEFL 예상 점수 X / 5", model answer labelled "📄 5점 모범 답안" (not for upgrade/summary).
  - `upgradeView(tab)`: 기본 단어 (search, group pills, AI lookup via `upgradeWord`) / 분야 전문어 (category select, cached `S.upgradeCat[cat]`, "15개 더 만들기") / 문장 통째로 (sentence rewrite tool). Items via `upItemHtml(plain, ups, ko, ex, exKo)` with "+ 노트" and 🔊.
  - Also phrases (표현 뱅크), notes (내 표현 노트), history (`KIND_KO`, task, minutes).
- **AI 채팅**: role-play set by the first message; auto-read replies (natural voice).
- **Settings**: account/sync at top; sound (accent, rate, voice list with quality, auto-read, Apple voice tip, `#sndMode` both/mix); "💾 내 학습 데이터" (stats, backup export/import, clear cache, reset). No AI model picker (removed on purpose).

## Responsive
- < 768 px: phone, bottom tabbar.
- ≥ 768 px: left icon rail (`--rail: 88px`), `--tabbar-h: 0`, wider grids.
- ≥ 1024 px: rail 208 px with labels, TOEFL editor split into two columns, side panel docked (`body.panel-open .app {padding-right: 440px}`).
- `.view:focus, .view:focus-visible {outline: none}` (fixes a dark frame on iPad). `.stat {min-width: 0}` (fixes phone overflow).
