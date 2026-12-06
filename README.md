# Mongle · 심화 영어

일상 회화는 되는데, 전문 분야와 학술 주제로도 깊이 있게 이야기하고 싶을 때 쓰는 영어 공부 웹앱이에요. Mallang(deutsch-app)과 같은 구조로 만들었어요: 바닐라 JS, GitHub Pages, PWA, 무료 Gemini(Firebase AI Logic).

| 탭 | 내용 |
|---|---|
| 카테고리 | 21개 분야 → 레벨 1~5 읽기 자료(AI 생성 + 샘플 3편 + 내가 붙여 넣은 글) · 단어를 누르면 말풍선으로 뜻 · 옆 탭에서 문장 구조/문법 분석 · 핵심 어휘 자동 추출 · 주장·근거 분석 · 영어 요약/의견 쓰기 첨삭 · Deep Discussion |
| Vocab | 분야별 전문 어휘 5,371개(분야당 228~252개, 세부 영역 8개씩, AI로 더 추가) · 분야 안·전체 검색 · 단어 문제 4유형(영→한, 한→영, 빈칸, 철자) · 오답 자동 저장 · 카드 복습 |
| Writing | 문장 업그레이드 · 에세이 채점·첨삭 · 학술 표현 뱅크 · 내 표현 노트 · 첨삭 기록 |
| AI 채팅 | 자유 대화(Dee) · 첫 문장에서 "너는 OO, 나는 OO야"라고 하면 그 역할로 역할극 · 면접/지도교수/학회 Q&A/토론 등 프리셋 · 교정 + 더 좋은 표현 |

- AI는 `js/config.js`의 Firebase 설정(deutsch-app과 같은 프로젝트)을 써요. App Check 때문에 **`dayeonoh626-cyber.github.io` 주소에서만** AI가 동작하고, localhost에서는 막혀요.
- 기록은 브라우저 localStorage에 저장돼요. 기기를 옮길 땐 설정 → 백업 내보내기/불러오기.

## 파일
```
index.html, css/style.css(Mallang 공통), css/depth.css(이 앱 전용)
js/ai.js        모든 AI 기능(대화·토론·글 생성·단어·문장 분석·첨삭)
js/app.js       화면과 로직
js/speech.js    TTS / 음성 인식
js/data/categories.js  분야 + 전문 어휘   js/data/articles.js  샘플 글   js/data/phrases.js  표현 뱅크
```
새 버전을 올릴 때 `sw.js`의 `CACHE` 숫자를 올려 주세요.

## ☁️ 기기 간 동기화 (이메일 로그인)
설정 → 계정에서 이메일/비밀번호로 가입 → 인증 메일 링크 클릭 → "인증 완료했어요" → 동기화 시작.
Firebase 콘솔에서 한 번만 설정: Authentication → 이메일/비밀번호 사용 설정, Firestore 데이터베이스 만들기 + `firestore.rules` 내용을 규칙에 붙여 넣기.
