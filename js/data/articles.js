/* 기본 읽기 자료 (오프라인에서도 바로 읽을 수 있는 샘플)
   paragraphs: [ [ [영어 문장, 한국어], ... ], ... ]  — 나머지 자료는 앱에서 AI가 만들어요 */
window.SEED_ARTICLES = [
  {
    id: "seed-crafts-1", cat: "crafts", level: 1, genre: "Magazine feature",
    title: "Why a Generation Glued to Screens Is Learning to Throw Pots",
    subtitle: "Pottery studios are fully booked, and it isn't only about the mugs.",
    paragraphs: [
      [
        ["On a wet Tuesday evening in east London, every wheel in a converted railway arch is spinning.", "비 오는 화요일 저녁, 런던 동부의 개조된 철도 아치 공간에서 물레란 물레는 모두 돌아가고 있다."],
        ["The waiting list for the studio's beginners' course is now four months long, and its owner says she has never seen anything like it.", "이 공방의 초급 과정 대기 명단은 이제 4개월이나 되고, 주인은 이런 일은 처음 본다고 말한다."],
      ],
      [
        ["Pottery is not alone.", "도예만 그런 것이 아니다."],
        ["Across Europe and East Asia, classes in weaving, woodwork and bookbinding are booming, and the people signing up are overwhelmingly in their twenties and thirties.", "유럽과 동아시아 전역에서 직조, 목공, 제본 수업이 호황을 누리고 있으며, 등록하는 사람들은 압도적으로 20~30대다."],
        ["Many of them spend their working days in front of laptops, producing things they can neither see nor touch.", "그들 중 상당수는 노트북 앞에서 일과를 보내며, 보지도 만지지도 못하는 것들을 만들어 낸다."],
      ],
      [
        ["That, according to researchers who study leisure, is precisely the point.", "여가를 연구하는 학자들에 따르면, 바로 그 점이 핵심이다."],
        ["Working with clay demands total attention: lose focus for a second and the pot collapses.", "흙을 다루는 일은 온전한 집중을 요구한다. 한순간이라도 집중을 놓치면 그릇은 무너져 버린다."],
        ["Participants describe a kind of absorption that their phones constantly interrupt, and a rare satisfaction in finishing something real.", "참가자들은 휴대전화가 끊임없이 방해하는 일종의 몰입감, 그리고 실재하는 무언가를 완성하는 드문 만족감을 이야기한다."],
      ],
      [
        ["Sceptics point out that the trend has an obvious commercial side.", "회의론자들은 이 유행에 뻔한 상업적 측면이 있다고 지적한다."],
        ["Classes are expensive, and a hand-thrown bowl photographed in soft light performs extremely well on social media.", "수업료는 비싸고, 부드러운 빛 속에서 찍은 물레 성형 그릇은 소셜 미디어에서 엄청난 반응을 얻는다."],
        ["Is this a genuine return to making, or simply a new form of consumption dressed up as authenticity?", "이것은 만들기로의 진정한 회귀일까, 아니면 진정성으로 포장된 새로운 형태의 소비일 뿐일까?"],
      ],
      [
        ["The honest answer is probably both.", "솔직한 답은 아마 둘 다일 것이다."],
        ["But for professional makers, who have struggled for decades to earn a living, the renewed interest is welcome.", "하지만 수십 년간 생계를 꾸리느라 애써 온 전문 공예가들에게 이 새로운 관심은 반가운 일이다."],
        ["People who have tried to centre a lump of clay themselves, one potter told me, finally understand why a handmade cup costs more than a factory one.", "직접 흙덩이를 물레 중심에 맞춰 본 사람들은, 왜 손으로 만든 컵이 공장 컵보다 비싼지 마침내 이해하게 된다고 한 도예가는 내게 말했다."],
      ],
    ],
  },
  {
    id: "seed-urban-3", cat: "urban", level: 3, genre: "Policy report (summary)",
    title: "Proximity as Policy: Assessing the Promise of the 15-Minute City",
    subtitle: "A review of early evidence from European pilots suggests real benefits — and real blind spots.",
    paragraphs: [
      [
        ["Few planning concepts have travelled as quickly as the '15-minute city', the proposition that residents should be able to reach most daily needs — work, schools, groceries, healthcare and green space — within a short walk or cycle of their homes.", "'15분 도시', 즉 주민들이 일터, 학교, 식료품점, 의료 시설, 녹지 등 일상적 필요의 대부분을 집에서 짧은 도보나 자전거 거리 안에서 해결할 수 있어야 한다는 구상만큼 빠르게 퍼진 도시계획 개념은 드물다."],
        ["Since 2020, more than a dozen European municipalities have adopted some version of the model in their strategic plans.", "2020년 이후 유럽의 십여 개가 넘는 지자체가 전략 계획에 이 모델의 어떤 형태든 채택했다."],
      ],
      [
        ["Early evaluations are broadly encouraging.", "초기 평가는 대체로 고무적이다."],
        ["In districts where street space was reallocated from parking to pedestrians and cyclists, short car trips fell by between 10 and 20 per cent within two years, while footfall in local shops rose.", "도로 공간을 주차 용도에서 보행자·자전거 이용자에게 재배분한 지역에서는 2년 안에 단거리 자동차 이동이 10~20% 감소한 반면, 지역 상점의 방문객 수는 늘었다."],
        ["Surveys also point to improvements in perceived safety and social contact, particularly among older residents and parents of young children.", "설문 조사는 또한 체감 안전과 사회적 교류가 개선되었음을 시사하는데, 특히 고령 주민과 어린 자녀를 둔 부모 사이에서 그렇다."],
      ],
      [
        ["However, these gains are unevenly distributed.", "그러나 이러한 이득은 고르게 분배되지 않는다."],
        ["The neighbourhoods best placed to become '15-minute' districts tend to be dense, central and already relatively affluent; peripheral estates, where services are sparse and public transport is weakest, often see little change.", "'15분' 지역이 되기에 가장 유리한 동네는 대체로 밀도가 높고 도심에 있으며 이미 비교적 부유한 곳인 반면, 서비스가 드물고 대중교통이 가장 취약한 외곽 단지들은 변화가 거의 없는 경우가 많다."],
        ["There is also some evidence that improved amenities feed into rising rents, raising the risk that the very residents the policy was meant to serve are gradually displaced.", "또한 개선된 편의시설이 임대료 상승으로 이어져, 정작 정책의 수혜 대상이었던 주민들이 점차 밀려날 위험이 커진다는 증거도 일부 있다."],
      ],
      [
        ["The concept has also become unexpectedly politicised.", "이 개념은 또한 예상치 못하게 정치화되었다."],
        ["Online campaigns have portrayed it as a scheme to restrict freedom of movement, a claim with no basis in any adopted plan but one that has nonetheless slowed consultation processes in several cities.", "온라인 캠페인들은 이를 이동의 자유를 제한하려는 계획으로 묘사해 왔는데, 이는 채택된 어떤 계획에도 근거가 없는 주장이지만 그럼에도 여러 도시에서 의견 수렴 절차를 늦췄다."],
      ],
      [
        ["This review concludes that proximity is a valuable planning objective but an insufficient one on its own.", "본 검토는 근접성이 가치 있는 계획 목표이지만 그 자체만으로는 불충분하다고 결론짓는다."],
        ["Unless it is paired with investment in peripheral areas, protections for existing tenants and transparent public engagement, the 15-minute city risks becoming a premium amenity for the already well-served rather than a tool for more equitable cities.", "외곽 지역에 대한 투자, 기존 세입자 보호, 투명한 시민 참여가 함께 이루어지지 않는다면, 15분 도시는 더 공평한 도시를 위한 도구가 아니라 이미 충분한 서비스를 누리는 이들을 위한 고급 편의시설이 될 위험이 있다."],
      ],
    ],
  },
  {
    id: "seed-philosophy-5", cat: "philosophy", level: 5, genre: "Monograph chapter (excerpt)",
    title: "The Hand and the Machine: Authenticity After Generative Production",
    subtitle: "Revisiting Benjamin's 'aura' at a moment when images, texts and objects can be produced without a maker.",
    paragraphs: [
      [
        ["Walter Benjamin's claim that mechanical reproduction strips the artwork of its 'aura' — its unique presence in time and space — has long served as a touchstone for debates about authenticity in art and design.", "기계적 복제가 예술 작품에서 '아우라', 즉 시간과 공간 속 그 작품만의 유일한 현존을 박탈한다는 발터 벤야민의 주장은 오랫동안 예술과 디자인의 진정성 논쟁에서 시금석 역할을 해 왔다."],
        ["Yet Benjamin was concerned with the copy, not the origin: the reproduced photograph still presupposed an original act of making, however mediated.", "그러나 벤야민이 관심을 둔 것은 기원이 아니라 복제본이었다. 복제된 사진도 아무리 매개되었다 할지라도 여전히 원래의 제작 행위를 전제로 했다."],
      ],
      [
        ["Generative systems unsettle precisely this presupposition.", "생성형 시스템은 바로 이 전제를 흔든다."],
        ["When an image or an object can be produced from a statistical model of prior works, without an identifiable author whose intention it expresses, the question is no longer whether the aura survives reproduction, but whether there was ever a singular presence to lose.", "어떤 이미지나 사물이 그 의도를 표현하는 식별 가능한 저자 없이 기존 작품들의 통계적 모델로부터 생산될 수 있을 때, 질문은 더 이상 아우라가 복제를 견디고 살아남는가가 아니라, 애초에 잃을 만한 유일한 현존이 있었는가가 된다."],
      ],
      [
        ["One influential response, which we might call the expressivist position, relocates authenticity in the maker's intention and biography.", "표현주의적 입장이라 부를 수 있는 한 가지 영향력 있는 대응은 진정성의 자리를 제작자의 의도와 생애로 옮긴다."],
        ["On this view, a handmade bowl is authentic not because of its material properties, which a machine might replicate perfectly, but because it records a particular person's decisions, hesitations and errors.", "이 관점에서 손으로 만든 그릇이 진정한 것은 기계가 완벽하게 재현할 수 있는 물질적 속성 때문이 아니라, 그것이 특정한 사람의 결정, 망설임, 실수를 기록하기 때문이다."],
        ["The difficulty is that intention is notoriously inaccessible: the viewer encounters the object, not the mind behind it, and is easily persuaded by a convincing narrative of origin.", "문제는 의도란 접근하기 어렵기로 악명 높다는 점이다. 관람자는 그 뒤에 있는 마음이 아니라 사물을 마주할 뿐이며, 그럴듯한 기원 서사에 쉽게 설득된다."],
      ],
      [
        ["A more promising account, drawing on Richard Sennett's work on craft, treats authenticity not as a property of objects but as a quality of practice.", "공예에 관한 리처드 세넷의 연구를 바탕으로 한 좀 더 유망한 설명은 진정성을 사물의 속성이 아니라 실천의 특질로 다룬다."],
        ["What matters, on this account, is the sustained dialogue between hand and material through which skill — and with it, judgement — is formed.", "이 설명에서 중요한 것은 기술이, 그리고 그와 함께 판단력이 형성되는 손과 재료 사이의 지속적인 대화이다."],
        ["Generative tools need not abolish such dialogue; they may simply relocate it, from the shaping of clay to the iterative curation of outputs.", "생성형 도구가 반드시 그러한 대화를 없애는 것은 아니다. 그것은 단지 그 대화를 흙을 빚는 일에서 결과물을 반복적으로 선별하는 일로 옮겨 놓을 뿐일지도 모른다."],
      ],
      [
        ["Whether curation of this kind constitutes a genuine practice, or merely the consumption of possibilities generated elsewhere, is the question on which the future of authorship may turn.", "이러한 종류의 선별이 진정한 실천을 구성하는지, 아니면 다른 곳에서 생성된 가능성을 소비하는 것에 불과한지가 바로 저자성의 미래가 달려 있을지도 모르는 질문이다."],
        ["What seems clear is that neither nostalgia for the hand nor enthusiasm for the machine offers an adequate answer; both mistake a question about practice for a question about things.", "분명해 보이는 것은 손에 대한 향수도 기계에 대한 열광도 적절한 답을 주지 못한다는 점이다. 둘 다 실천에 관한 질문을 사물에 관한 질문으로 오인하고 있다."],
      ],
    ],
  },
];
