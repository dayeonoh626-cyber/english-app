"""분야별 전문 어휘를 배포된 앱의 무료 Gemini(AI.ask)로 생성 → 분야별 raw JSON 저장 (이어하기 지원)"""
import sys, json, os, time, re
from playwright.sync_api import sync_playwright

OUT = sys.argv[1]
ONLY = sys.argv[2].split(",") if len(sys.argv) > 2 else None
BASE = "https://dayeonoh626-cyber.github.io/english-app/"
os.makedirs(OUT, exist_ok=True)

JS_SUBS = """async ([cat]) => {
  const r = await AI.ask({
    system: "You design specialised English vocabulary curricula for advanced Korean learners.",
    prompt: `Field: ${cat}\\nSplit this field into exactly 8 distinct sub-areas that together cover the vocabulary a professional or graduate student needs to discuss the field in depth (theory, practice, materials/tools, institutions, current debates, methods, etc.). JSON "subs": each with "en" (short English name, 1-4 words) and "ko" (Korean name).`,
    schema: { subs: [{ en: "string", ko: "string" }] }, timeout: 40000, temperature: 0.4 });
  return r.data.subs;
}"""

JS_WORDS = """async ([cat, sub, exclude]) => {
  const r = await AI.ask({
    system: "You are an expert lexicographer writing a bilingual English–Korean specialised vocabulary list for an advanced Korean learner (fluent everyday English, aiming at C1–C2 discussion of specialised topics). Korean meanings must be accurate, natural and concise, as in a good Korean–English dictionary. English examples must sound like real professional or academic writing.",
    prompt: `Field: ${cat}\\nSub-area: ${sub}\\n\\nGive 30 genuinely useful, advanced (B2–C2) words and fixed expressions for discussing this sub-area in depth: technical terms, academic verbs/adjectives, strong collocations and idiomatic phrases professionals actually use. No basic everyday words (e.g. "house", "money", "important"). Each entry must be different from these existing entries: ${exclude.join(", ")}.\\n\\nJSON "words": each with "word" (headword or phrase, lowercase unless a proper noun), "pos" (one of n. / v. / adj. / adv. / phr.), "ko" (Korean meaning, max ~20 characters, add brief clarification in parentheses only if needed), "example" (one natural example sentence, 10–22 words), "example_ko" (natural Korean translation of the example).`,
    schema: { words: [{ word: "string", pos: "string", ko: "string", example: "string", example_ko: "string" }] }, timeout: 70000, temperature: 0.5 });
  return r.data.words;
}"""

def cats(page):
    return page.evaluate("CATEGORIES.map(c => ({ id: c.id, en: c.en, ko: c.ko, seed: c.vocab }))")

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    pg.goto(BASE); pg.wait_for_timeout(3000)
    for c in cats(pg):
        if ONLY and c["id"] not in ONLY: continue
        path = os.path.join(OUT, c["id"] + ".json")
        data = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {"id": c["id"], "subs": None, "words": {}}
        if not data["subs"]:
            for attempt in range(4):
                try:
                    data["subs"] = pg.evaluate(JS_SUBS, [c["en"]])[:8]; break
                except Exception as e:
                    print("subs err", c["id"], str(e)[:120], flush=True); time.sleep(20)
            json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False)
        have = [w[0].lower() for w in c["seed"]] + [w["word"].lower() for s in data["words"].values() for w in s]
        for s in data["subs"]:
            key = s["en"]
            if len(data["words"].get(key, [])) >= 20: continue
            for attempt in range(4):
                try:
                    ws = pg.evaluate(JS_WORDS, [c["en"], key, have[-150:]])
                    data["words"][key] = ws
                    have += [w["word"].lower() for w in ws if w.get("word")]
                    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False)
                    print(c["id"], "|", key, len(ws), flush=True)
                    break
                except Exception as e:
                    print("err", c["id"], key, str(e)[:150], flush=True); time.sleep(25)
            time.sleep(2)
        print("DONE", c["id"], len(set(have)), flush=True)
    b.close()
