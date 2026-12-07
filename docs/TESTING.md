# Testing

Requirements: Python 3 + `playwright` (`pip install playwright && playwright install chromium`). On Windows always set `PYTHONIOENCODING=utf-8`.

## Local (mocked AI)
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

## Live (real Gemini, after deploying)
`live_t.py` (TOEFL prompt + review), `live_u.py` (upgradeWords / upgradeWord), `test_live.py` (general), `probe_fb.py` (Firebase Auth / Firestore reachability). These hit https://dayeonoh626-cyber.github.io/english-app/ and use the free tier, so run them sparingly.

`curl` from the sandbox can return HTTP 000; probe through Playwright on the live site instead.

## Vocab pipeline
`tools/vocab/gen_vocab.py` generates words per category through the live site's AI into `tools/vocab/raw/<id>.json`; `tools/vocab/build_vocab.py` cleans them into `js/data/vocab/<id>.json` and writes counts into `categories.js`. Spot-check Korean glosses afterwards.
