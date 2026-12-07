import sys, json
from playwright.sync_api import sync_playwright
BASE = "https://dayeonoh626-cyber.github.io/english-app/"
OUT = sys.argv[1]
logs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 400, "height": 860})
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:200]) if m.type in ("error", "warning") else None)
    pg.goto(BASE); pg.wait_for_timeout(3000)
    r = pg.evaluate("""async () => {
      const out = {};
      const t = async (name, fn) => { const t0 = Date.now(); try { const v = await fn(); out[name] = { ok: true, ms: Date.now() - t0, v: JSON.stringify(v).slice(0, 400) }; } catch (e) { out[name] = { ok: false, ms: Date.now() - t0, err: e.message }; } };
      await t("lookup", () => AI.lookupWord({ word: "absorption", sentence: "Participants describe a kind of absorption that their phones constantly interrupt." }));
      await t("sentence", () => AI.analyzeSentence({ sentence: "Working with clay demands total attention: lose focus for a second and the pot collapses." }));
      await t("chat", () => AI.chat({ history: [AI.userEntry("너는 런던의 집주인이고 나는 난방 고장 때문에 항의하는 세입자야")], level: "deep" }).then(r => r.data));
      await t("article", () => AI.generateArticle({ category: "Interior & Spatial Design", level: 2 }).then(d => ({ title: d.title, n: d.paragraphs.length, first: d.paragraphs[0].sentences[0] })));
      return out;
    }""")
    print(json.dumps(r, ensure_ascii=False, indent=1))
    b.close()
print("\n".join(logs[:15]))
