from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":400,"height":860}); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
  pg.goto("http://localhost:8765/#/write/toefl/discussion"); pg.wait_for_timeout(700)
  pg.fill("#wa","hello world"); pg.wait_for_timeout(1200); print("after typing:", pg.inner_text("#timer"))
  pg.click("#tBtn"); pg.wait_for_timeout(2100); print("started:", pg.inner_text("#timer"), pg.inner_text("#tBtn"))
  pg.click("#tBtn"); pg.wait_for_timeout(300); print("stopped:", pg.inner_text("#timer"), pg.inner_text("#tBtn"), errs); b.close()
