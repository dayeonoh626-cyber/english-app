import sys
from playwright.sync_api import sync_playwright
OUT=sys.argv[1]; BASE="http://localhost:8765/"
MOCK=r"""(() => { const w=(v)=>new Promise(r=>setTimeout(()=>r(v),300)); AI.warm=()=>{};
let n=0; AI.toeflPrompt=({type})=>w(type==='discussion'?{professor:{name:'Dr. X',post:'Some say A. Others say B. Which do you prefer, and why?'},students:[{name:'A',post:'a'},{name:'B',post:'b'}],ko:'AI 토론 '+(++n)}:type==='email'?{to:'Ms Y',situation:'Your order was late.',bullets:['a','b','c'],ko:'AI 이메일'}:{prompt:'Do you agree that X? Use reasons.',ko:'AI 에세이'});
AI.upgradeWord=()=>w({plain:'many',ko:'많은',options:[{word:'numerous',nuance:'격식',example:'Numerous studies agree.',example_ko:'수많은 연구'}]});
AI.upgradeWords=()=>w([{plain:'fix a building',ups:['restore','rehabilitate'],ko:'복원하다',example:'They restored the façade.',example_ko:'복원했다'}]); })();"""
errs=[]
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":400,"height":860})
  pg.on("pageerror",lambda e:errs.append(str(e)))
  pg.goto(BASE); pg.wait_for_timeout(700); pg.evaluate("localStorage.removeItem('mongle-daily')"); pg.evaluate(MOCK)
  pg.goto(BASE+"#/write"); pg.wait_for_timeout(200); pg.screenshot(path=OUT+"/w_fallback.png",full_page=True)
  pg.wait_for_timeout(1200); pg.screenshot(path=OUT+"/w_daily.png",full_page=True)
  pg.locator(".cand").first.click(); pg.wait_for_timeout(400); print("cand task:", pg.inner_text("#task")[:50].replace("\n"," "))
  pg.goto(BASE+"#/write/upgrade"); pg.wait_for_timeout(400); pg.screenshot(path=OUT+"/up_words.png")
  pg.fill("#upQ","show"); pg.wait_for_timeout(200); print("filtered:", pg.locator(".up-item").count())
  pg.fill("#upQ","xyzzy"); pg.wait_for_timeout(200); pg.click("#upAI"); pg.wait_for_timeout(700); pg.screenshot(path=OUT+"/up_ai.png")
  pg.goto(BASE+"#/write/upgrade/field"); pg.wait_for_timeout(900); pg.screenshot(path=OUT+"/up_field.png")
  print("field items:", pg.locator(".up-item").count())
  pg.goto(BASE+"#/write/upgrade/sentence"); pg.wait_for_timeout(300); print("sentence:", pg.inner_text("h1"))
  print("errs:", errs); b.close()
