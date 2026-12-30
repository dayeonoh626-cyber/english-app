# Testing

Requirements: Python 3 + `playwright` (`pip install playwright && playwright install chromium`). On Windows always set `PYTHONIOENCODING=utf-8`.

## Local (mocked AI)
Before starting the server, check nothing else is on the port: `curl -s localhost:8765/CLAUDE.md | head -1` must print `# Mongle`. A stale server from an old session once served the retired folder.

```bash
python -m http.server 8765          # in the repo root, keep running
PYTHONIOENCODING=utf-8 python tools/tests/test_ui.py out/   # out/ = screenshot dir (gitignored)
```
Each script injects a `MOCK` that replaces `AI.*` (AI cannot run on localhost because App Check only allows github.io).

| Script | Covers |
|---|---|
| `test_ui.py` | Main flows: home, reading, word bubble, side panel, settings |
| `test_vocab.py` | Vocab categories, search, quiz |
| `test_t.py` | TOEFL writing views, review/band rendering |
| `test_tm.py` | Timer (Start button only) |
| `test_u.py` | Expression Upgrade tabs, daily candidates |
| `test_snd.py` | Speech modes, audio session hold/release, chunking |
| `test_ipad.py` | iPad 768/1024 layouts, docked panel (writes to `ipad/`) |
| `test_ph.py` | Phone layout overflow |

`node tools/tests/test_reads.js [out/]` covers the 220 built-in texts and the lesson made ahead.

`node tools/tests/test_keep.js [out/]` covers saving sentences and words everywhere, the saved list and its writing practice.

`node tools/tests/test_short.js [out/]` covers the 30-minute lesson, the lesson discussion and the Writing menu.

`node tools/tests/test_say.js [out/]` covers reading answers aloud, option meanings, copying a missed answer and playing a word set.

`node tools/tests/test_back.js [out/]` covers going back and forward in a lesson and the unchanged logo row.
`node tools/tests/test_review.js [out/]` covers how many review words a lesson gets, mixing them into word sets, and the three parts.

`node tools/tests/test_voice.js` covers recordings: playing, caching, fallback to the device voice, stopping and settings.

`node tools/tests/check_banks.js` checks the collocation and grammar data; `node tools/tests/test_mix.js [out/]` covers both in the app.

`node tools/tests/test_theme.js [out/]` covers text contrast on all screens (also when the device is in dark mode) and saved-sentence review.

`node tools/tests/test_ux.js` covers resuming, scroll memory, focus screens and number keys.

`node tools/tests/test_practice.js [out/]` covers spaced checks, typed answers, mistake re-fixing, listening, speaking (fake recognition), the skip options and old-lesson migration.

`node tools/tests/test_repeat.js` checks that missed words come back in the Vocab quiz and card review.

`node tools/tests/test_lesson.js out/ [ai|bank|cats]` covers the daily lesson (Node Playwright, not Python; the three parts can run in parallel): full flow with mocked AI, bank fallback on iPad width, bank lesson for all 22 fields, sync merge.

## Live (real Gemini, after deploying)
`live_t.py` (TOEFL prompt + review), `live_u.py` (upgradeWords / upgradeWord), `test_live.py` (general). These hit https://dayeonoh626-cyber.github.io/english-app/ and use the free tier, so run them sparingly.

`curl` from the sandbox can return HTTP 000; probe through Playwright on the live site instead.

## Firestore check
`curl -s "https://firestore.googleapis.com/v1/projects/language-study-f080e/databases/(default)/documents/users/probe?key=<apiKey from js/config.js>"` → 403 = database exists; "does not exist" = not created.

## Vocab pipeline (removed 2026-12-08)
The generator (`tools/vocab/gen_vocab.py`, `build_vocab.py`, `raw/`) was deleted in the cleanup; restore it from git history (`git show dbb4bf0:tools/vocab/...`) if new categories ever need bulk words. Do not rebuild from raw: hand-fixed Korean glosses live only in `js/data/vocab/`.
- `test_header.js`: the logo row stays visible on every screen, scrolled, with a simulated iOS keyboard and with a toast.
