import sys, json
from playwright.sync_api import sync_playwright

OUT = sys.argv[1]
BASE = "http://localhost:8765/"
MOCK = r"""
(() => {
  const wait = (v) => new Promise(r => setTimeout(() => r(v), 150));
  AI.warm = () => {};
  AI.lookupWord = () => wait({ lemma: "absorption", pos: "n.", ipa: "əbˈzɔːrpʃən", ko: "몰입, 열중", def: "the state of being completely interested in something", nuance: "concentration보다 더 '빠져드는' 느낌이에요.", collocations: ["total absorption", "absorption in work"] });
  AI.analyzeSentence = () => wait({ ko: "흙을 다루는 일은 온전한 집중을 요구한다.", literal: "흙과 함께 일하는 것은 / 요구한다 / 완전한 주의를", skeleton: "Working with clay / demands / total attention", chunks: [{text:"Working with clay", role:"주어 (동명사구)", note:"동명사구가 주어"},{text:"demands", role:"동사", note:"3인칭 단수"},{text:"total attention", role:"목적어", note:""},{text:"lose focus for a second and the pot collapses", role:"부사절 (명령문+and)", note:"~하면 …한다"}], grammar: [{point:"명령문 + and (Imperative + and)", explain:"'~하면 …하게 된다'는 조건의 의미"}], simple: "You must concentrate fully when you work with clay.", expressions: [{phrase:"demand total attention", ko:"온전한 집중을 요구하다"}] });
  AI.analyzeArticle = () => wait({ vocab: [{word:"absorption",pos:"n.",ko:"몰입",def:"deep focus",example:"..."},{word:"sceptics",pos:"n.",ko:"회의론자",def:"doubters",example:"..."},{word:"authenticity",pos:"n.",ko:"진정성",def:"being genuine",example:"..."}], thesis: "The craft revival is both genuine and commercial.", thesis_ko: "공예 부흥은 진짜이면서 상업적이다.", points: [{claim:"Young people seek tactile focus.", claim_ko:"젊은이들은 촉각적 몰입을 찾는다.", evidence:"연구자 인용", evidence_type:"전문가·연구 인용", strength:"구체적 데이터가 없어 약함"}], assumptions:"화면 노동이 불만족스럽다는 전제", counter:"단순 유행일 수 있다", structure:"①도입\n②확산", questions:["Is it a fad?","Who benefits?"] });
  AI.chat = (o) => wait({ data: { has_errors: true, corrected: "I went to the museum yesterday.", corrections: [{wrong:"go",right:"went",type:"문법",reason:"과거 시제"}], upgrade: "I spent yesterday afternoon wandering around the museum.", upgrade_note: "wander around: 여유롭게 둘러보다", tip:"", role: "면접관 ↔ 지원자", reply: "Interesting! What caught your eye?", reply_ko: "흥미롭네요! 뭐가 눈에 띄었나요?" }, modelEntry: { role: "model", parts: [{ text: "{}" }] } });
  AI.discuss = AI.chat;
  AI.reviewWriting = () => wait({ scores: {content:7, organisation:6, vocabulary:5, grammar:8}, overall:"좋아요", corrected:"x", corrections:[{wrong:"a",right:"b",type:"문법",reason:"이유"}], upgraded:"Upgraded text here.", upgrade_notes:[{phrase:"hinges on",why:"~에 달려 있다"}], strengths:"명확", next_step:"연결어", model:"Model summary.", counterpoint:"" });
  AI.generateArticle = () => wait({ title: "Test Article", genre: "Opinion column", subtitle: "sub", paragraphs: [{ sentences: [{ en: "This is a test sentence about cities.", ko: "도시에 관한 테스트 문장." }] }] });
})();
"""

errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 400, "height": 860}, device_scale_factor=1)
    pg.on("console", lambda m: errors.append(m.type + ": " + m.text) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)))
    pg.goto(BASE)
    pg.wait_for_timeout(800)
    pg.evaluate(MOCK)
    pg.screenshot(path=OUT + "/01_home.png", full_page=True)
    pg.goto(BASE + "#/cat/crafts"); pg.wait_for_timeout(400)
    pg.screenshot(path=OUT + "/02_cat.png", full_page=True)
    pg.goto(BASE + "#/read/seed-crafts-1"); pg.wait_for_timeout(500)
    pg.screenshot(path=OUT + "/03_reader.png")
    # click a word
    pg.locator(".w", has_text="absorption").first.click(); pg.wait_for_timeout(400)
    pg.screenshot(path=OUT + "/04_bubble.png")
    pg.locator("#bbAnal").click(); pg.wait_for_timeout(700)
    pg.screenshot(path=OUT + "/05_panel.png")
    pg.locator(".sp-tabs button[data-t=claims]").click(); pg.wait_for_timeout(600)
    pg.screenshot(path=OUT + "/06_claims.png")
    pg.locator(".sp-close").click(); pg.wait_for_timeout(400)
    pg.locator("#tKo").click(); pg.wait_for_timeout(300)
    pg.screenshot(path=OUT + "/07_lines.png")
    pg.locator("#tKo").click()
    pg.goto(BASE + "#/read/seed-crafts-1/summary"); pg.wait_for_timeout(300)
    pg.fill("#wa", "The author argues that young people are learning crafts because they want to focus and make real things, although it is also commercial.")
    pg.click("#check"); pg.wait_for_timeout(600)
    pg.screenshot(path=OUT + "/08_summary.png", full_page=True)
    pg.goto(BASE + "#/read/seed-crafts-1/discuss"); pg.wait_for_timeout(400)
    pg.fill(".answer-box textarea", "I go to the museum yesterday")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    pg.screenshot(path=OUT + "/09_discuss.png", full_page=True)
    pg.goto(BASE + "#/chat"); pg.wait_for_timeout(400)
    pg.fill(".answer-box textarea", "너는 면접관이고 나는 지원자야")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    pg.screenshot(path=OUT + "/10_chat.png", full_page=True)
    pg.goto(BASE + "#/vocab"); pg.wait_for_timeout(300)
    pg.screenshot(path=OUT + "/11_vocab.png")
    pg.goto(BASE + "#/vocab/cat/art"); pg.wait_for_timeout(300)
    pg.locator(".star").first.click()
    pg.screenshot(path=OUT + "/12_vocabcat.png")
    pg.goto(BASE + "#/vocab/review"); pg.wait_for_timeout(300)
    pg.click("#flip"); pg.wait_for_timeout(200)
    pg.screenshot(path=OUT + "/13_review.png")
    pg.goto(BASE + "#/write"); pg.wait_for_timeout(300)
    pg.screenshot(path=OUT + "/14_write.png", full_page=True)
    pg.goto(BASE + "#/write/upgrade"); pg.wait_for_timeout(300)
    pg.goto(BASE + "#/write/phrases"); pg.wait_for_timeout(300)
    pg.goto(BASE + "#/write/notes"); pg.wait_for_timeout(300)
    pg.screenshot(path=OUT + "/15_notes.png", full_page=True)
    pg.goto(BASE + "#/settings"); pg.wait_for_timeout(300)
    pg.goto(BASE + "#/import"); pg.wait_for_timeout(300)
    pg.goto(BASE + "#/cat/urban"); pg.wait_for_timeout(300)
    pg.click("#gen"); pg.wait_for_timeout(800)
    print("hash after gen:", pg.evaluate("location.hash"))
    # desktop panel
    pg.set_viewport_size({"width": 1400, "height": 900})
    pg.goto(BASE + "#/read/seed-philosophy-5"); pg.wait_for_timeout(400)
    pg.locator("#tPanel").click(); pg.wait_for_timeout(500)
    pg.screenshot(path=OUT + "/16_desktop.png")
    b.close()
print("\n".join(errors) or "no console errors")
