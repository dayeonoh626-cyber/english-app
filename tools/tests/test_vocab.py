import sys
from playwright.sync_api import sync_playwright
OUT = sys.argv[1]; BASE = "http://localhost:8765/"
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 400, "height": 860})
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.on("console", lambda m: errs.append(m.text[:150]) if m.type == "error" and "403" not in m.text and "Storage" not in m.text else None)
    pg.goto(BASE + "#/vocab"); pg.wait_for_timeout(800)
    pg.screenshot(path=OUT + "/v1_home.png")
    pg.fill("#gq", "joinery"); pg.wait_for_timeout(1500)
    pg.screenshot(path=OUT + "/v2_gsearch.png")
    pg.goto(BASE + "#/vocab/cat/crafts"); pg.wait_for_timeout(800)
    pg.screenshot(path=OUT + "/v3_cat.png")
    pg.locator("#subs button").nth(2).click(); pg.wait_for_timeout(200)
    pg.fill("#q", "glaze"); pg.wait_for_timeout(400)
    print("cnt:", pg.inner_text("#cnt"))
    pg.goto(BASE + "#/vocab/quiz/crafts"); pg.wait_for_timeout(800)
    pg.screenshot(path=OUT + "/v4_setup.png")
    pg.click("#start"); pg.wait_for_timeout(300)
    for k in range(10):
        if pg.locator(".choices button").count():
            pg.locator(".choices button").first.click()
        elif pg.locator("#sp").count():
            pg.fill("#sp", "test"); pg.click("#spGo")
        pg.wait_for_timeout(150)
        if k == 0: pg.screenshot(path=OUT + "/v5_q.png")
        if k == 3: pg.screenshot(path=OUT + "/v6_q.png")
        pg.click("#nx"); pg.wait_for_timeout(150)
    pg.screenshot(path=OUT + "/v7_result.png", full_page=True)
    pg.goto(BASE + "#/vocab/saved"); pg.wait_for_timeout(400)
    print("saved:", pg.inner_text(".page-head p"))
    pg.goto(BASE + "#/vocab/quiz/all"); pg.wait_for_timeout(1500)
    pg.click("#start"); pg.wait_for_timeout(300)
    pg.goto(BASE + "#/vocab/review/politics"); pg.wait_for_timeout(600)
    b.close()
print("\n".join(errs) or "no errors")
