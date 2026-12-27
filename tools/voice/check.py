"""녹음 확인: 받아쓰기 모델(Whisper)로 들어 보고, 글과 많이 다른 파일을 찾아요.
python check.py list.jsonl <audio 폴더> <개수, 0이면 전부> [몇 번째] [N]"""
import json, sys, os, re, random, difflib, subprocess
import numpy as np
from faster_whisper import WhisperModel
src, out, cnt = sys.argv[1], sys.argv[2], int(sys.argv[3])
n, N = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
rows = [json.loads(x) for x in open(src, encoding="utf-8")]
rows = [r for r in rows if os.path.exists(f"{out}/{r[0][-1]}/{r[0]}.m4a")][n::N]
random.seed(7)
if cnt: rows = random.sample(rows, min(cnt, len(rows)))
m = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=1)
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
bad = 0
for k, t in rows:
    seg, info = m.transcribe(np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{out}/{k[-1]}/{k}.m4a", "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout, dtype=np.float32), beam_size=1, language="en")
    h = " ".join(s.text for s in seg).strip(); q = difflib.SequenceMatcher(None, norm(t), norm(h), autojunk=False).ratio()
    if q < (0.85 if " " in t else 0.6): bad += 1; print(round(q, 2), round(info.duration, 1), "|", t, "|", h, flush=True)
print("checked", len(rows), "different", bad, flush=True)
