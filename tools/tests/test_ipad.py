from playwright.sync_api import sync_playwright
B="http://localhost:8765/"
MOCK=r"""(() => { const w=(v)=>new Promise(r=>setTimeout(()=>r(v),100)); AI.warm=()=>{};
AI.toeflPrompt=()=>Promise.reject(new Error('x'));
AI.analyzeSentence=()=>w({ko:"번역",literal:"",skeleton:"S / V / O",chunks:[{text:"Working",role:"주어",note:""}],grammar:[{point:"명령문+and",explain:"설명"}],simple:"Simple.",expressions:[]}); })();"""
errs=[]
with sync_playwright() as p:
  b=p.chromium.launch()
  for name,vp in [("port",{"width":820,"height":1180}),("land",{"width":1180,"height":820})]:
    ctx=b.new_context(viewport=vp,device_scale_factor=1,user_agent="Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")
    pg=ctx.new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(B); pg.wait_for_timeout(900); pg.evaluate(MOCK)
    for h in ["", "cat/crafts", "read/seed-crafts-1", "write", "write/toefl/discussion", "write/upgrade", "vocab", "chat", "settings"]:
      pg.goto(B+"#/"+h); pg.wait_for_timeout(500)
      pg.screenshot(path=f"ipad/{name}_{h.replace('/','_') or 'home'}.png")
    pg.goto(B+"#/read/seed-crafts-1"); pg.wait_for_timeout(500)
    pg.locator(".r-body .w").nth(3).click(); pg.wait_for_timeout(300)
    pg.evaluate("AI.lookupWord=()=>Promise.resolve({lemma:\"x\",pos:\"n\",ipa:\"\",ko:\"뜻\",def:\"d\",nuance:\"\",collocations:[]})"); pg.locator(".r-body .w").nth(8).click(); pg.wait_for_timeout(600); pg.locator("#bbAnal").click(); pg.wait_for_timeout(900)
    pg.screenshot(path=f"ipad/{name}_panel.png")
    ctx.close()
  print(errs); b.close()
