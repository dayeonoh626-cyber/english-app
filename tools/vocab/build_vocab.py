"""raw/<id>.json → js/data/vocab/<id>.json  (+ categories.js 에 count 기록)"""
import json, os, re, subprocess, sys
RAW = os.path.join(os.path.dirname(__file__), "raw")
import pathlib; APP = str(pathlib.Path(__file__).resolve().parents[2])
OUT = os.path.join(APP, "js/data/vocab")
os.makedirs(OUT, exist_ok=True)

cats = json.loads(subprocess.check_output(["node", "-e", "global.window={};require('%s/js/data/categories.js');console.log(JSON.stringify(window.CATEGORIES))" % APP], text=True, encoding="utf-8"))
POS = {"n": "n.", "noun": "n.", "v": "v.", "verb": "v.", "adj": "adj.", "adjective": "adj.", "adv": "adv.", "adverb": "adv.", "phr": "phr.", "phrase": "phr."}
HANGUL = re.compile("[가-힣]")
report = []
for c in cats:
    path = os.path.join(RAW, c["id"] + ".json")
    seen = set()
    subs = []
    core = []
    for w in c["vocab"]:
        seen.add(w[0].lower()); core.append(w)
    subs.append({"en": "Core", "ko": "핵심", "words": core})
    bad = 0
    if os.path.exists(path):
        raw = json.load(open(path, encoding="utf-8"))
        for s in raw["subs"] or []:
            ws = []
            for w in raw["words"].get(s["en"], []):
                word = (w.get("word") or "").strip().strip(".")
                ko = (w.get("ko") or "").strip()
                ex = (w.get("example") or "").strip()
                exko = (w.get("example_ko") or "").strip()
                pos = (w.get("pos") or "").strip().lower().rstrip(".")
                pos = POS.get(pos, (w.get("pos") or "").strip())
                k = word.lower()
                if not word or not HANGUL.search(ko) or len(word) > 40 or k in seen or HANGUL.search(word) or not ex:
                    bad += 1; continue
                seen.add(k)
                ws.append([word, pos, ko, ex, exko])
            if ws:
                subs.append({"en": s["en"], "ko": s["ko"], "words": ws})
    n = sum(len(s["words"]) for s in subs)
    json.dump({"id": c["id"], "subs": subs}, open(os.path.join(OUT, c["id"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    report.append((c["id"], n, bad))

# categories.js 에 count 넣기
p = os.path.join(APP, "js/data/categories.js")
s = open(p, encoding="utf-8").read()
for cid, n, _ in report:
    s = re.sub(r'(\{ id: "%s", [^\n]*?icon: "[^"]+",)( count: \d+,)?' % cid, r'\1 count: %d,' % n, s, count=1)
open(p, "w", encoding="utf-8").write(s)
for r in report: print(*r)
print("total", sum(r[1] for r in report), "min", min(r[1] for r in report))
