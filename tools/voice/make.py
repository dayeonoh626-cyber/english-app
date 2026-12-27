"""녹음 파일 만들기 (무료 공개 모델 Kokoro-82M, Apache 2.0). 이미 있는 파일은 건너뛰어요.
python make.py list.jsonl <audio 폴더> <모델 폴더> [몇 번째 0..N-1] [N] · 준비물은 docs/ARCHITECTURE.md > Recorded voice
발음을 고칠 때: say.txt에 적고 FORCE=1 로 그 글만 담은 목록을 다시 만들어요 (있는 파일도 덮어써요)"""
import json, sys, os, subprocess, re
import numpy as np, onnxruntime as ort
from misaki import en, espeak
src, out, mdl = sys.argv[1:4]; n, N = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
V = json.load(open(f"{mdl}/tokenizer.json"))["model"]["vocab"]
g2p = en.G2P(trf=False, british=False, fallback=espeak.EspeakFallback(british=False))
o = ort.SessionOptions(); o.intra_op_num_threads = 1
s = ort.InferenceSession(f"{mdl}/onnx/model.onnx", o, providers=["CPUExecutionProvider"])
v = np.fromfile(f"{mdl}/voices/af_heart.bin", dtype=np.float32).reshape(-1, 1, 256)
FIX = dict(x.strip().split(" = ") for x in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "say.txt"), encoding="utf-8") if " = " in x and x[0] != "#")
LOW = {k.lower(): p for k, p in FIX.items()}
RX = re.compile(r"(?<!\w)(" + "|".join(re.escape(k) for k in sorted(FIX, key=len, reverse=True)) + r")('s)?(?!\w)", re.I)
def fixed(t):
    def r(m):
        p = LOW[m[1].lower()]
        if m[2]: p += "ᵻz" if p[-1] in "szʃʒʧʤ" else "s" if p[-1] in "ptkfθ" else "z"
        return f"[{m[0]}](/{p}/)"
    return RX.sub(r, t.replace("’", "'"))
def say(t):
    t = fixed(t)
    ph, _ = g2p(t if re.search(r"[.!?][\"')]*$", t) else t + ".")
    ids = [V[c] for c in ph if c in V][:508]
    a = s.run(None, {"input_ids": np.array([[0, *ids, 0]], dtype=np.int64), "style": v[len(ids)], "speed": np.array([1.0], dtype=np.float32)})[0].ravel()
    loud = np.where(np.abs(a) > 0.012)[0]
    if len(loud): a = a[max(0, loud[0] - 1200): loud[-1] + 3600]  # 앞뒤 빈 소리 자르기
    e = np.sqrt(np.mean(a[np.abs(a) > 0.012] ** 2)); a = a * min(0.13 / e, 0.95 / np.max(np.abs(a)))  # 크기 맞추기
    return a
rows = [json.loads(x) for x in open(src, encoding="utf-8")][n::N]
for k, t in rows:
    f = f"{out}/{k[-1]}/{k}.m4a"
    if os.path.exists(f) and not os.environ.get("FORCE"): continue
    os.makedirs(os.path.dirname(f), exist_ok=True)
    try:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", "24000", "-ac", "1", "-i", "-", "-c:a", "aac", "-b:a", "32k", "-movflags", "+faststart", "-map_metadata", "-1", f + ".tmp.m4a"], input=say(t).astype(np.float32).tobytes(), check=True)
        os.rename(f + ".tmp.m4a", f)
    except Exception as e: print("FAIL", k, t[:60], e, flush=True)
print("done", n, flush=True)
