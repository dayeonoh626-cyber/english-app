from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch(); ctx=b.new_context(viewport={"width":390,"height":844},user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")
  pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
  pg.add_init_script("navigator.audioSession={type:'auto'}; window.__types=[]; const d=Object.getOwnPropertyDescriptor; let t='auto'; Object.defineProperty(navigator.audioSession,'type',{get:()=>t,set:(v)=>{t=v;window.__types.push(v)}});")
  pg.goto("http://localhost:8765/#/settings"); pg.wait_for_timeout(800)
  print("on load:", pg.evaluate("window.__types"))
  pg.click("#test"); pg.wait_for_timeout(700); print("speaking:", pg.evaluate("window.__types"))
  print("speaking?", pg.evaluate("speechSynthesis.speaking")); pg.evaluate("speechSynthesis.cancel()"); pg.wait_for_timeout(1500); print("after:", pg.evaluate("window.__types"))
  pg.click("#sndMode button[data-m=mix]"); pg.evaluate("window.__types=[]"); pg.click("#test"); pg.wait_for_timeout(300); print("mix speaking:", pg.evaluate("window.__types"))
  pg.screenshot(path="shots2/snd.png",full_page=True); print(errs); b.close()
