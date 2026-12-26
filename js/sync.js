/* 계정 · 기기 간 동기화 (Firebase Authentication + Firestore, 무료 Spark 요금제)
   - 이메일 + 비밀번호로 가입 → 인증 메일의 링크를 눌러야 동기화가 켜져요
   - 기록 전체를 gzip으로 압축해서 users/{uid} 문서 하나에 저장해요
   - 두 기기의 기록은 합쳐요(merge). 지운 항목은 tomb(삭제 표시)로 다른 기기에서도 지워져요 */
window.Sync = (function () {
  let A = null, F = null, auth = null, db = null, user = null, ready = null;
  const subs = new Set();
  const emit = () => subs.forEach((f) => { try { f(user); } catch (e) {} });

  function friendly(e) {
    const c = String((e && e.code) || e && e.message || e);
    const M = {
      "auth/invalid-email": "이메일 주소 형식이 올바르지 않아요.",
      "auth/missing-password": "비밀번호를 입력해 주세요.",
      "auth/weak-password": "비밀번호는 6자 이상이어야 해요.",
      "auth/email-already-in-use": "이미 가입된 이메일이에요. 로그인해 주세요.",
      "auth/invalid-credential": "이메일 또는 비밀번호가 맞지 않아요.",
      "auth/wrong-password": "이메일 또는 비밀번호가 맞지 않아요.",
      "auth/user-not-found": "가입되지 않은 이메일이에요.",
      "auth/too-many-requests": "시도가 너무 많아요. 잠시 후 다시 해 주세요.",
      "auth/network-request-failed": "인터넷 연결을 확인해 주세요.",
      "auth/operation-not-allowed": "Firebase 콘솔에서 '이메일/비밀번호' 로그인이 아직 꺼져 있어요.",
      "auth/configuration-not-found": "Firebase 콘솔에서 Authentication을 아직 시작하지 않았어요.",
      "permission-denied": "동기화 권한이 없어요. 이메일 인증을 마쳤는지, Firestore 보안 규칙을 넣었는지 확인해 주세요.",
      "unavailable": "동기화 서버에 연결하지 못했어요. 잠시 후 다시 시도해요.",
      "not-found": "Firestore 데이터베이스가 아직 만들어지지 않았어요.",
    };
    for (const k in M) if (c.includes(k)) { const err = new Error(M[k]); err.code = k; return err; }
    const err = new Error("오류가 났어요: " + c.slice(0, 140)); err.code = c; return err;
  }

  function init() {
    if (ready) return ready;
    ready = (async () => {
      const { app, base } = await AI.firebase();
      [A, F] = await Promise.all([import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
      auth = A.getAuth(app);
      auth.languageCode = "ko"; // 인증 메일을 한국어로
      db = F.getFirestore(app);
      await new Promise((res) => { const off = A.onAuthStateChanged(auth, (u) => { user = u; emit(); res(); }); });
      A.onAuthStateChanged(auth, (u) => { user = u; emit(); });
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }

  const wrap = (fn) => async (...a) => { await init(); try { return await fn(...a); } catch (e) { throw e && e.message && !e.code ? e : friendly(e); } };

  const signUp = wrap(async (email, pw) => {
    const cred = await A.createUserWithEmailAndPassword(auth, email.trim(), pw);
    await A.sendEmailVerification(cred.user);
    return cred.user;
  });
  const signIn = wrap(async (email, pw) => (await A.signInWithEmailAndPassword(auth, email.trim(), pw)).user);
  const signOut = wrap(async () => { stopWatch(); await A.signOut(auth); });
  const resendVerification = wrap(async () => { if (user) await A.sendEmailVerification(user); });
  const resetPassword = wrap(async (email) => A.sendPasswordResetEmail(auth, email.trim()));
  // 인증 메일의 링크를 누른 뒤: 사용자 정보와 토큰을 새로 받아야 email_verified가 반영돼요
  const refresh = wrap(async () => { if (!user) return null; await user.reload(); user = auth.currentUser; await user.getIdToken(true); emit(); return user; });

  /* ---------- 압축 ---------- */
  async function gzip(str) {
    const cs = new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Uint8Array(await new Response(cs).arrayBuffer());
  }
  async function gunzip(bytes) {
    const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(ds).text();
  }

  /* ---------- 저장 · 불러오기 ---------- */
  const ref = () => F.doc(db, "users", user.uid);
  const push = wrap(async (state, ts, device) => {
    const bytes = await gzip(JSON.stringify(state));
    if (bytes.length > 950000) throw new Error("기록이 너무 커서 동기화할 수 없어요(1MB 한도). 오래된 읽기 자료를 지워 주세요.");
    await F.setDoc(ref(), { data: F.Bytes.fromUint8Array(bytes), ts, device, v: 1, size: bytes.length, updated: F.serverTimestamp() });
    return bytes.length;
  });
  async function decode(snap) {
    if (!snap.exists()) return null;
    const d = snap.data();
    return { ts: d.ts || 0, device: d.device || "", size: d.size || 0, state: JSON.parse(await gunzip(d.data.toUint8Array())), pending: snap.metadata.hasPendingWrites };
  }
  const pull = wrap(async () => decode(await F.getDoc(ref())));

  let unwatch = null;
  async function watch(cb, onErr) {
    await init();
    stopWatch();
    if (!user) return;
    unwatch = F.onSnapshot(ref(), async (snap) => {
      if (snap.metadata.hasPendingWrites) return; // 내가 방금 쓴 것
      try { cb(await decode(snap)); } catch (e) { onErr && onErr(friendly(e)); }
    }, (e) => onErr && onErr(friendly(e)));
  }
  function stopWatch() { if (unwatch) { unwatch(); unwatch = null; } }

  /* ---------- 두 기기의 기록 합치기 ---------- */
  // prefer: 충돌할 때 이기는 쪽(더 최근에 바뀐 쪽), other: 나머지
  function merge(prefer, other) {
    const out = JSON.parse(JSON.stringify(prefer));
    const o = other || {};
    const MAPS = ["articles", "analysis", "read", "saved", "discuss"];
    MAPS.forEach((m) => { out[m] = out[m] || {}; for (const k in o[m] || {}) if (!(k in out[m])) out[m][k] = o[m][k]; });
    // 단어 문제 기록: 맞힘·틀림 각각 큰 값
    out.vstats = out.vstats || {};
    for (const k in o.vstats || {}) { const a = out.vstats[k] || [0, 0], b = o.vstats[k]; out.vstats[k] = [Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
    // 학습 달력: 날짜마다 각각 큰 값
    out.days = out.days || {};
    for (const d in o.days || {}) { const a = out.days[d] || {}, b = o.days[d]; out.days[d] = Object.assign({}, a); for (const k in b) out.days[d][k] = Math.max(a[k] || 0, b[k]); }
    // AI로 추가한 단어: 분야별로 합치기
    out.extraVocab = out.extraVocab || {};
    for (const c in o.extraVocab || {}) {
      const have = new Set((out.extraVocab[c] || []).map((w) => w.word.toLowerCase()));
      out.extraVocab[c] = (out.extraVocab[c] || []).concat(o.extraVocab[c].filter((w) => !have.has(w.word.toLowerCase())));
    }
    out.upgradeCat = out.upgradeCat || {};
    for (const c in o.upgradeCat || {}) {
      const have = new Set((out.upgradeCat[c] || []).map((w) => w.plain.toLowerCase()));
      out.upgradeCat[c] = (out.upgradeCat[c] || []).concat(o.upgradeCat[c].filter((w) => !have.has(w.plain.toLowerCase())));
    }
    // 오늘의 레슨: 같은 날이면 더 많이 진행한 쪽, 최근 14일만
    const ls = Object.assign({}, o.lessons || {}), far = (l) => (l.done ? 100 : l.step || 0);
    for (const d in out.lessons || {}) if (!ls[d] || far(out.lessons[d]) >= far(ls[d])) ls[d] = out.lessons[d];
    out.lessons = {};
    Object.keys(ls).sort().slice(-14).forEach((d) => { out.lessons[d] = ls[d]; });
    // 맞힌 단어 확인 일정·실수 다시 고치기: 더 많이 진행한 쪽
    const later = (a, b, f) => { const m = Object.assign({}, b || {}); for (const k in a || {}) if (!m[k] || f(a[k]) >= f(m[k])) m[k] = a[k]; return m; };
    out.srs = later(out.srs, o.srs, (e) => e.d); out.fixes = later(out.fixes, o.fixes, (e) => e[1]);
    const unionBy = (a = [], b = [], key) => { const seen = new Set(a.map(key)); return a.concat(b.filter((x) => !seen.has(key(x)))); };
    // 저장한 문장: 복습을 더 최근에 한 쪽의 일정
    (o.notes || []).forEach((n) => { const x = n.m && (out.notes || []).find((y) => y.phrase === n.phrase); if (x && n.m > (x.m || 0)) Object.assign(x, { b: n.b, d: n.d, m: n.m }); });
    out.notes = unionBy(out.notes, o.notes, (n) => n.phrase).sort((x, y) => y.date - x.date);
    out.writings = unionBy(out.writings, o.writings, (w) => w.kind + "|" + w.date).sort((x, y) => x.date - y.date);
    out.hiddenSeeds = Array.from(new Set([...(out.hiddenSeeds || []), ...(o.hiddenSeeds || [])]));
    // 연속 학습일: 더 최근에 공부한 쪽, 같은 날이면 큰 값
    const sa = out.streak || { last: "", count: 0 }, sb = o.streak || { last: "", count: 0 };
    out.streak = sa.last > sb.last ? sa : sb.last > sa.last ? sb : { last: sa.last, count: Math.max(sa.count, sb.count) };
    // 삭제 표시 합치고 적용
    const tomb = Object.assign({}, o.tomb || {});
    for (const k in out.tomb || {}) tomb[k] = Math.max(tomb[k] || 0, out.tomb[k]);
    const cut = Date.now() - 120 * 864e5;
    for (const k in tomb) {
      const ts = tomb[k];
      if (ts < cut) { delete tomb[k]; continue; }
      const i = k.indexOf(":"), kind = k.slice(0, i), id = k.slice(i + 1);
      if (kind === "saved" && out.saved[id] && (out.saved[id].date || 0) <= ts) delete out.saved[id];
      if (kind === "art" && out.articles[id] && (out.articles[id].created || 0) <= ts) { delete out.articles[id]; delete out.analysis[id]; delete out.read[id]; delete out.discuss[id]; }
      if (kind === "note") out.notes = out.notes.filter((n) => !(n.phrase === id && (n.date || 0) <= ts));
      if (kind === "wr") out.writings = out.writings.filter((w) => String(w.date) !== id);
    }
    out.hiddenSeeds.forEach((id) => { delete out.articles[id]; });
    out.tomb = tomb;
    return out;
  }

  return {
    init, onChange: (f) => { subs.add(f); return () => subs.delete(f); },
    user: () => user, verified: () => !!(user && user.emailVerified),
    signUp, signIn, signOut, resendVerification, resetPassword, refresh,
    push, pull, watch, stopWatch, merge,
  };
})();
