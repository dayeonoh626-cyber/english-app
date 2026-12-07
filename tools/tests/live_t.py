from playwright.sync_api import sync_playwright
B="https://dayeonoh626-cyber.github.io/english-app/"
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":400,"height":860}); errs=[]
  pg.on("pageerror",lambda e:errs.append(str(e)))
  pg.goto(B+"#/write/toefl/email"); pg.wait_for_timeout(3000)
  r=pg.evaluate("""async()=>{try{const t=await AI.toeflPrompt({type:'discussion',category:'Fashion & Textile'});
   const w=await AI.reviewWriting({kind:'discussion',text:'I agree with Leila because students will use AI at work. However, they should still learn to write on their own first, so teachers need to set clear rules about when AI is allowed and when it is not. For example, brainstorming with AI could be fine.',prompt:'Should students use AI?'});
   return {prof:t.professor&&t.professor.post.slice(0,80), band:w.band, model:(w.model||'').slice(0,60)}}catch(e){return 'ERR '+e.message}}""")
  print(r, errs); b.close()
