import sys
from playwright.sync_api import sync_playwright
BASE = "https://dayeonoh626-cyber.github.io/english-app/"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 400, "height": 860})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "#/settings"); pg.wait_for_timeout(4000)
    print("chip:", pg.inner_text("#syncChip"))
    r = pg.evaluate("""async () => {
      const out = {};
      try { await Sync.signIn("probe-nonexistent@example.com", "wrongpass123"); out.auth = "signed in?!"; } catch (e) { out.auth = e.code + " | " + e.message; }
      try {
        const { app, base } = await AI.firebase();
        const F = await import(base + "firebase-firestore.js");
        await F.getDoc(F.doc(F.getFirestore(app), "users", "probe"));
        out.fs = "read ok (rules open?)";
      } catch (e) { out.fs = (e.code || "") + " | " + e.message.slice(0, 200); }
      return out;
    }""")
    print(r)
    pg.screenshot(path=sys.argv[1] + "/s1_settings.png")
    print("page errors:", errs)
    b.close()
