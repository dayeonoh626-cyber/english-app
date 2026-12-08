import sys
from playwright.sync_api import sync_playwright
OUT=sys.argv[1]; BASE="http://localhost:8765/"
MOCK=r"""(() => { const w=(v)=>new Promise(r=>setTimeout(()=>r(v),150)); AI.warm=()=>{};
AI.lookupWord=()=>w({lemma:"craft",pos:"n.",ipa:"x",ko:"공예",def:"d",nuance:"",collocations:[]});
AI.reviewWriting=()=>w({band:"4",scores:{content:7,organisation:6,vocabulary:5,grammar:8},overall:"좋아요",corrected:"x",corrections:[],upgraded:"U",upgrade_notes:[],strengths:"s",next_step:"n",model:"Model response.",counterpoint:""});
AI.toeflPrompt=({type})=>w(type==='discussion'?{professor:{name:'Dr. X',post:'Some say A. Others say B. Which do you prefer, and why?'},students:[{name:'A',post:'a'},{name:'B',post:'b'}],ko:'AI 토론'}:type==='email'?{to:'Ms Y',situation:'Your order was late.',bullets:['a','b','c'],ko:'AI 이메일'}:{prompt:'AI made prompt?',ko:'AI 주제'}); })();"""
errs=[]
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":400,"height":860})
  pg.on("pageerror",lambda e:errs.append(str(e)))
  pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
  pg.goto(BASE); pg.wait_for_timeout(800); pg.evaluate("localStorage.removeItem('mongle-daily')"); pg.evaluate(MOCK)
  pg.screenshot(path=OUT+"/home.png",full_page=True)
  print("home order:", pg.evaluate("[...document.querySelectorAll('#view .section-title')].map(e=>e.textContent.trim())"))
  pg.goto(BASE+"#/read/seed-crafts-1"); pg.wait_for_timeout(500)
  t=pg.locator(".r-title .w, h1 .w").first; print("title words:", pg.locator(".r-title .w, h1 .w").count()); t.click(); pg.wait_for_timeout(500)
  print("bubble:", pg.locator(".bubble").count()); pg.screenshot(path=OUT+"/title_bubble.png")
  pg.goto(BASE+"#/write"); pg.wait_for_timeout(400); pg.screenshot(path=OUT+"/write.png",full_page=True)
  pg.locator(".today-topic a").click(); pg.wait_for_timeout(400)
  pg.fill("#wa"," ".join(["word"]*40)); pg.wait_for_timeout(1200)
  print("timer:", pg.inner_text("#timer"), "| wc:", pg.inner_text("#wc"))
  pg.click("#check"); pg.wait_for_timeout(800); pg.screenshot(path=OUT+"/toefl_disc.png",full_page=True)
  print("band:", pg.inner_text(".band") if pg.locator(".band").count() else None)
  for t in ["email","independent"]:
    pg.goto(BASE+"#/write/toefl/"+t); pg.wait_for_timeout(400); pg.screenshot(path=OUT+f"/toefl_{t}.png",full_page=True)
  pg.click("#aiNew"); pg.wait_for_timeout(500); print("ai task:", pg.inner_text("#task")[:40])
  pg.goto(BASE+"#/write"); pg.wait_for_timeout(300); pg.locator(".hist").first.click(); pg.wait_for_timeout(400)
  pg.screenshot(path=OUT+"/hist.png",full_page=True)
  pg.goto(BASE+"#/settings"); pg.wait_for_timeout(500); pg.screenshot(path=OUT+"/settings.png",full_page=True)
  print("settings AI model text:", pg.locator("text=AI 모델").count())
  print("errs:", errs); b.close()
