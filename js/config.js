/* 앱 설정 — 여기 값은 공개돼도 괜찮은 값만 넣어요. (Claude API 키 같은 비밀 키는 절대 넣지 마세요!)
   firebase: Firebase 콘솔 → ⚙️ 프로젝트 설정 → 내 앱(웹) → "SDK 설정 및 구성" → 구성(Config)의 값.
             여기에 넣어 두면 폰·PC 어디서 열어도 바로 AI 채팅이 돼요. */
window.APP_CONFIG = {
  firebase: {
    apiKey: "AIzaSyBfmLlC6iz-gdPll_Sfrmv-UXXZeDENbx0",
    authDomain: "language-study-f080e.firebaseapp.com",
    projectId: "language-study-f080e",
    storageBucket: "language-study-f080e.firebasestorage.app",
    messagingSenderId: "525639745470",
    appId: "1:525639745470:web:9c2f68d9fbc5d65ea643ef",
  },
  // 예시:
  // firebase: {
  //   apiKey: "AIza...",
  //   authDomain: "my-project.firebaseapp.com",
  //   projectId: "my-project",
  //   storageBucket: "my-project.firebasestorage.app",
  //   messagingSenderId: "1234567890",
  //   appId: "1:1234567890:web:abcdef",
  // },
  recaptchaSiteKey: "6LeaFz8uAAAAAE-FlBQb7mLLvJ1yqGondfrHDQj_",                 // (선택) App Check용 reCAPTCHA v3 사이트 키
  recaptchaEnterprise: true,             // App Check: Fraud Defense(reCAPTCHA Enterprise) 방식
  geminiModel: "gemini-3.5-flash-lite",   // 무료 · 가장 빠름 (기본)
  geminiFallbackModel: "gemini-4-hydrogen", // 한도에 걸리거나 응답이 없으면 이 모델로 자동 재시도
  geminiExtraFallbacks: []
};
