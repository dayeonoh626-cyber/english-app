# Mongle — personal English study PWA

Goal: take the user (Korean speaker) from everyday conversation to in-depth academic and specialist discussion in English.
UI text is Korean; learning content is English. Read `docs/HISTORY.md` for every past request and decision, and `docs/ARCHITECTURE.md` before changing code.

## Hard rules (from the user, always apply)
- **Never spend money.** Free tiers only (Firebase Spark, Gemini via Firebase AI Logic free tier, GitHub Pages). No paid APIs, no billing upgrades.
- **Never commit secrets** (`.env`, `*.key`, the Fish Audio key from the user's other project). `js/config.js` holds the *public* Firebase web config only, which is fine.
- **The user's email is private.** Never put it in requests to outside services, commits, test data, or docs.
- **Be token-light**, but everything must keep working: verify before you deploy.
- Use they/them or no pronoun for people in prompts and copy (AI prompts are written gender-neutral).
- Reply to the user in Korean, short.

## Stack
Vanilla JS PWA, no build step, no npm. Firebase (Auth, Firestore, AI Logic → Gemini) loaded from the gstatic CDN inside `js/ai.js` and `js/sync.js`.
- Repo: `dayeonoh626-cyber/english-app` (GitHub), branch `main`.
- Live: https://dayeonoh626-cyber.github.io/english-app/ (GitHub Pages from `main` root).
- The old local copy `C:\Users\dayeon\english-app` is retired. Work only here.

## Release checklist (every change)
1. `node --check js/*.js js/data/*.js`
2. Bump `CACHE` in `sw.js` (`mongle-vN` → `vN+1`; currently **mongle-v15**) and `APP_VERSION` in `js/app.js` to the same number. Add any new JS/CSS file to `CORE` in `sw.js` and a `<script>` in `index.html` (order matters: config, data/*, speech, ai, sync, app).
3. Local smoke test (see `docs/TESTING.md`): `python -m http.server 8765` in the repo root, then the relevant `tools/tests/test_*.py`.
4. `git add -A && git commit -m "..." && git push`
5. Confirm deploy: `curl -s https://dayeonoh626-cyber.github.io/english-app/sw.js | grep mongle-vN` (Pages takes about 1 minute).

## Gotchas
- AI does **not** work on localhost: App Check (reCAPTCHA v3) is enforced and only allows the github.io domain. Local tests mock `AI.*`; to test real AI use `tools/tests/live_*.py` against the live site after deploying.
- Windows console: run Python with `PYTHONIOENCODING=utf-8`.
- Inline Python heredocs choke on JS regex `\u{...}`; write patch scripts to a file with raw strings.
- Headless Chromium never fires `speechSynthesis` end events; test speech state after `Speech.stop()`.
- iOS: silent-switch bypass (`audioSession.type="playback"`) and mixing with YouTube cannot both be on at once. See ARCHITECTURE › Speech.
- Gemini sometimes garbles Korean in generated data; spot-check generated vocab.

## Pending (waiting on the user or real devices)
- Firestore database exists (confirmed 2026-12-08: REST probe returns 403, not "does not exist"). Not yet verified that `firestore.rules` is published (production-mode default also gives 403). Next: test signup → verify email → sync across two devices.
- Real-device checks not yet done: iPhone silent mode, YouTube resuming after speech, Apple Premium/Enhanced voice selection, iPad layout.
