from playwright.sync_api import sync_playwright
B="https://dayeonoh626-cyber.github.io/english-app/"
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":400,"height":860}); errs=[]
  pg.on("pageerror",lambda e:errs.append(str(e)))
  pg.goto(B+"#/write"); pg.wait_for_timeout(25000)
  print("daily:", pg.inner_text("#daily")[:400].replace("\n"," | "))
  pg.goto(B+"#/write/upgrade/field"); pg.wait_for_timeout(30000)
  print("field items:", pg.locator(".up-item").count(), pg.locator(".up-item").first.inner_text()[:200].replace("\n"," | ") if pg.locator(".up-item").count() else pg.inner_text("#fieldList")[:200])
  r=pg.evaluate("AI.upgradeWord({word:'중요한'}).then(r=>r.options.map(o=>o.word).join(', '))"); print("word:", r)
  pg.screenshot(path="shots2/live_field.png"); print(errs); b.close()
