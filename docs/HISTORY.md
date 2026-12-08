# History and decisions

Verbatim user messages: `docs/REQUESTS.md`. This file records what was built for each request, plus why.

## Releases (git log, oldest first)
1. **309d2ec Depth: advanced English study app** (2026-12-05). Initial spec: AI free conversation (role-play set in the first message), specialist vocab per field, academic reading L1–L5 (L1 news/magazine, L2 specialist columns, L3 research reports, L4 academic papers, L5 graduate), with per-sentence translation, sentence-structure analysis, key vocab extraction, claim/evidence analysis, English summary, own-opinion writing, Deep Discussion (corrections + better expressions), Academic Writing & Expression Upgrade. Word-click bubble, side panel, tabs modelled on the user's deutsch-app (말랑). Deployed to GitHub Pages ("배포해줘").
2. **6018633 Rename app to Mongle** ("이름 Mongle로 해줘").
3. **2e9be69 Vocab: 5,371 words**. Request: at least 150–200+ words per category, search inside a category, quizzes. 22 categories (Graduate added). Generated with Gemini on the live site (tools/vocab), Korean glosses fixed by hand where garbled; the Startups key rename once broke counts and was fixed in raw and rebuilt.
4. **f4bbe06 Email login with verification and cross-device sync**. Firebase Auth email/password + sendEmailVerification, Firestore gzip doc per user, merge with tombstones. The user asked if email/password alone is enough: yes, but Firestore must exist; the user enabled Auth ("로그인기능은 켰는데").
5. **9b663ed Firestore security rules and sync docs** (README).
6. **bb30230** Requests: word lookup in title/subtitle; sound in silent mode; natural Apple voices for chat auto-read; sync UI only in Settings; TOEFL-style writing with prompts; home: recent readings and "내가 찾은 글로 공부하기" moved to the bottom. Then: AI model setting removed from Settings; "기록" explained and renamed "💾 내 학습 데이터".
7. **b2ddb50** Expression Upgrade rebuilt around words (plain/everyday → academic/specialist; 158 built-in + AI per field + AI lookup); today's topic now 3 candidates (discussion, independent, email), refreshed daily by AI with a 40-item no-repeat history; "더 보기" layout cleaned up.
8. **d85041d** Timer starts only from a ▶ Start button (user picks when).
9. **13d6324** Sound: audible in silent mode only while speaking, then the audio session is released so YouTube resumes; optional "mix with YouTube" mode. iOS cannot do both at once, so it is a setting.
10. **b44605d** iPad UX/UI (rail sidebar, wide grids, split TOEFL editor, docked analysis panel); better natural voice choice (Korean voice labels, voiceURI matching), sentence-by-sentence reading. sw `mongle-v9`.
11. **2026-12-07 Moved to `C:\Users\dayeon\Mongle`** (cloned with full history; same GitHub remote). Added CLAUDE.md, docs/, tools/ (tests and vocab pipeline moved out of the temp scratchpad).

12. **2026-12-08 Cleanup**: removed ~110 unused CSS rules (leftovers from the deutsch-app template: mascot, lang menu, umlauts, dict, quiz-top…), the dead AI-model override (`depth-gemini-model` in localStorage is now cleared; the model comes from `config.js` only), the vocab generator + 1.7 MB raw data, and `probe_fb.py`. Fixed the stale mock in `test_t.py`. Verified with before/after screenshots of 25 routes (phone + iPad) and all local tests.
13. **2026-12-08 Silent mode, data card, word → article + discussion** (sw v11).
    - Speech: on iOS `speak()` now waits until the silent loop is actually playing (max 350 ms) before `synth.speak`, because speech that starts before the audio session switches to `playback` is still muted by the silent switch. `stop()` during that wait cancels the pending speech (`seq`). One-time migration `settings.snd2` resets `soundMode` to `both` (default). iOS cannot be silent-switch-proof and mix with YouTube at once; asked the user how to handle the YouTube case.
    - Settings › 내 학습 데이터 redesigned: 6 stat tiles (3 columns on phone, 6 on iPad), storage bar, backup buttons, cache/reset as quiet links below a divider.
    - Vocab: every word row has "📰 글·토론" → `#/vocab/word/<cat>/<word>`: pick level (+ optional angle), `AI.generateArticle({focus})` writes a text built around the word (used 3+ times). Article stores `focus {word, ko}`; the reader shows a 🎯 banner; the discussion opens by asking the learner to use the word, and `discussSystem` gives usage feedback in `tip`.
    - Note: the local server on port 8765 left over from an older session served the retired english-app folder; tests were rerun on port 8777 from this repo.
14. **2026-12-08 Sound toggle in the top bar** (sw v12). The user wanted silent-switch control of "silent-proof vs mix with YouTube"; a web app cannot read the switch, so a 🔊/🎧 button next to Settings (Apple devices only) flips `soundMode` from any tab, with a toast explaining the trade-off. Settings › 소리 uses the same `setSoundMode()`. The "N일 연속" chip was removed from the top bar (streak still shows in 내 학습 데이터).
15. **2026-12-08 Silent mode, round 2 + fixed tab bar** (sw v13). The user reported word/example audio still muted in silent mode on the iPhone. Changes based on other projects' iOS fixes: the silent clip is now a generated 0.5 s 16-bit 44.1 kHz WAV (was 0.1 s 8-bit); the first-tap primer moved from `pointerdown` (not a user activation on iOS) to `touchend`/`click` and also unlocks the clip; `speak()` never calls `cancel()` and `speak()` in the same tick (90 ms gap when something was playing), waits for the clip's `play()` (shared `holdP`) and re-asserts `playback` right before speaking. Tab bar: `overscroll-behavior-y: none` on html/body stops the iOS rubber-band bounce that dragged the fixed bar. Still unconfirmed on a real iPhone.
16. **2026-12-08 Bottom boxes cut off** (sw v14). The tab bar is `--tabbar-h + safe-area` tall but `.view` bottom padding ignored the safe area, so on an iPhone with a home bar the last box sat behind the bar; the rubber-band bounce used to hide this until v13 turned it off. New `--sab` var (= `env(safe-area-inset-bottom)`) is added to `.view` padding, `.chat-input` sticky offset and the tab bar height. Checked 21 routes with `--sab` 0 and 34 px.
17. **2026-12-08 Diagnostics** (sw v15). Both problems persisted on the user's iPhone after v13/v14, and they cannot be reproduced headless. Added Settings › 🔧 진단: speaks a test line and shows the speech/audio-session event log (`Speech.diag()`), standalone or Safari, safe-area inset, tab bar rect, view padding, UA, and the app version (`APP_VERSION` in app.js, shown in the settings footer, bump it with `CACHE`). Waiting for the user's screenshot.
18. **2026-12-08 Silent mode via AI voice files** (sw v16). The user's diagnostics (iOS 18.7, home-screen app) showed session=playback, silent clip playing, speech started and ended, yet no sound: in a standalone web app `speechSynthesis` follows the silent switch no matter what the page does, while `<audio>` does not. So in 🔊 mode on iOS, `Speech.speak()` now fetches Gemini TTS audio (`AI.tts`, `gemini-3.8-flash-tts` → `-lite-tts`, free on Spark, WAV 24 kHz) per sentence, prefetches the next, and plays it through an `<audio>` element unlocked inside the tap. Files are cached in memory and in Cache Storage `mongle-tts` (kept by sw.js across versions). On failure it falls back to the device voice; a RATE error disables AI voice for 10 minutes. 🎧 mode and non-iOS keep the device voice.

## Decisions worth keeping
- No build step, no framework: the app must stay editable and deployable with git push alone.
- Free tier only. Gemini via Firebase AI Logic (no key in the client beyond the public Firebase config), protected by App Check.
- AI prompts use gender-neutral wording.
- Vocab ships as static JSON per category (lazy loaded) rather than AI calls, to save quota and work offline.
- TOEFL formats follow the current iBT: Academic Discussion (10 min, 100+ words), Write an Email (7 min, 3 bullets), plus classic Independent Essay (30 min, 300 words). Scored as a 0–5 band with a band-5 model answer.
- Sound mode default is "both" (silent-mode audible, YouTube released after speech). Switch quickly with the top-bar 🔊/🎧 button; the silent switch itself cannot be detected by a web app.
- Settings intentionally has no AI model picker.
- iOS home-screen app: speechSynthesis cannot beat the silent switch (verified on the user's iPhone). Silent-proof speech = audio files (Gemini TTS) through `<audio>`.

## Known issues / fixed bugs (do not regress)
- Last box hidden behind the tab bar on iPhones with a home bar → `.view` bottom padding must include `var(--sab)`.
- Phone home stats overflowed → `.stat {min-width: 0}`.
- Dark frame around the view on iPad → `.view:focus-visible {outline: none}`.
- Sentence chunker split "1.5" → split only on punctuation followed by whitespace.
- Audio session stayed "playback" → `release()` reschedules while still speaking.
- Firestore "client is offline" = the database had not been created yet. The user created it; confirmed existing on 2026-12-08.
- Auth "configuration-not-found" = Auth not enabled (fixed by the user).
