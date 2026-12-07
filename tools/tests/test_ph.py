from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844}); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
  for h in ["","write/toefl/discussion","chat"]:
    pg.goto("http://localhost:8765/#/"+h); pg.wait_for_timeout(600); pg.screenshot(path=f"ipad/phone_{h.replace('/','_') or 'home'}.png")
  print(pg.evaluate("Speech._chunks('Great point! 🎨 I **really** think so. Dr. Kim said the 1.5 million figure is wrong?! What do you think about the long-term effects on local craft workshops, apprenticeships and the wider cultural economy of the region over the next decade? Yes.')"))
  print("tabbar visible:", pg.locator(".tabbar").is_visible(), errs); b.close()
