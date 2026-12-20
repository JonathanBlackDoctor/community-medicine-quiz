(function () {
  "use strict";
  var VERSION = "16";
  var LECS = [
    { id: "w01", week: 1, title: "보건의료에 대한 이해 1", prof: "이중정" },
    { id: "w02", week: 2, title: "보건의료에 대한 이해 2", prof: "이중정" },
    { id: "w03", week: 3, title: "의료 전달체계 1", prof: "이중정" },
    { id: "w04", week: 4, title: "의료 전달체계 2", prof: "이중정" },
    { id: "w05", week: 5, title: "보건의료 경제", prof: "이중정" },
    { id: "w06", week: 6, title: "보건의료정책", prof: "이중정" },
    { id: "w07", week: 7, title: "건강보장제도 1", prof: "우형택" },
    { id: "w08", week: 8, title: "건강보장제도 2", prof: "우형택" },
    { id: "w09", week: 9, title: "건강보장제도 3", prof: "우형택" },
    { id: "w10", week: 10, title: "TBL 1 · 영국 NHS와 국가별 건강보장 비교", prof: "이중정·우형택", tbl: true },
    { id: "w11", week: 11, title: "TBL 2 · 진료비 지불방식과 한국 의료보장", prof: "이중정·우형택", tbl: true },
    { id: "w12", week: 12, title: "TBL 3 · SICKO, 미국 민간보험과 사회보험", prof: "이중정·우형택", tbl: true },
    { id: "w13", week: 13, title: "TBL 4 · 의대정원·공공의대·지역 필수의료", prof: "이중정·우형택", tbl: true },
    { id: "w14", week: 14, title: "진료비 지불방법", prof: "우형택" },
    { id: "w15", week: 15, title: "국민의료비", prof: "우형택" }
  ];
  var YEARS = [2025, 2023, 2022, 2021, 2020];
  var MOCKS = ["m1", "m2", "m3"];
  var LEVELS = [["easy", "기초"], ["mid", "표준"], ["hard", "심화"]];
  var DB = { lec: {}, past: {}, extra: {}, mock: {} };
  window.QUIZ = {
    lecture: function (d) { DB.lec[d.id] = d; },
    past: function (d) { DB.past[d.year] = d; },
    extra: function (d) { DB.extra[d.id] = d; },
    mock: function (d) { DB.mock[d.id] = d; }
  };

  var app = document.getElementById("app");
  var session = null;

  /* ---------- 저장 ---------- */
  var KEY = "cmq1";
  var store = { best: {}, wrong: {}, prog: {}, stars: {}, results: {} };
  try {
    var raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && raw.best && raw.wrong) store = raw;
  } catch (e) { /* 저장소를 못 쓰는 환경에서는 기록 없이 동작 */ }
  if (!store.prog) store.prog = {};
  if (!store.stars) store.stars = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* 무시 */ } }

  /* ---------- 활동 기록 (익명) ---------- */
  var LOG_URL = "https://lfptlrvarmobagtbcqto.supabase.co", LOG_KEY = "sb_publishable_Eu4R_AG0bjnLNvc2i_zZ5A_zh07nhhp"; // Supabase 주소와 공개(publishable) 키. 비어 있으면 보내지 않음
  var logQueue = [], uid = "";
  function log(type, data) {
    if (!LOG_URL || !/\.github\.io$/.test(location.hostname)) return;
    try {
      if (!uid) {
        uid = localStorage.getItem("cmq1.uid") || Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem("cmq1.uid", uid);
      }
      logQueue.push({ uid: uid, type: type, data: data || {} });
      if (logQueue.length >= 20) flushLog();
    } catch (e) { /* 기록 실패는 풀이에 영향을 주지 않음 */ }
  }
  function flushLog() {
    if (!logQueue.length) return;
    try {
      fetch(LOG_URL + "/rest/v1/events", {
        method: "POST", keepalive: true, body: JSON.stringify(logQueue.splice(0)),
        headers: { apikey: LOG_KEY, "Content-Type": "application/json", Prefer: "return=minimal" }
      }).catch(function () {});
    } catch (e) { /* 무시 */ }
  }
  setInterval(flushLog, 10000);
  window.addEventListener("pagehide", flushLog);
  document.addEventListener("visibilitychange", function () { if (document.hidden) flushLog(); });

  /* ---------- 도우미 ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fmt(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\s*\[기출\]/g, '<span class="tag">기출</span>');
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function lecMeta(id) { for (var i = 0; i < LECS.length; i++) if (LECS[i].id === id) return LECS[i]; return null; }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  /* ---------- 문항 모으기 ---------- */
  function lecItems(id, lv) {
    var d = DB.lec[id];
    if (!d || !d.sets || !d.sets[lv]) return [];
    return d.sets[lv].map(function (q, i) {
      return Object.assign({ id: id + "." + lv + "." + i, mix: true }, q);
    });
  }
  function extraItems(id) {
    var d = DB.extra[id];
    if (!d || !DB.lec[id]) return [];
    return d.items.map(function (q, i) { return Object.assign({ id: id + ".x." + i, mix: true }, q); });
  }
  function pastItems(year) {
    var d = DB.past[year];
    if (!d) return [];
    return d.items.map(function (q) {
      return Object.assign({ id: "p" + year + "." + q.n, label: year + "년 기출 " + q.n + "번" }, q);
    });
  }
  function mockItems(id) {
    var d = DB.mock[id];
    if (!d) return [];
    return d.items.map(function (q, i) {
      return Object.assign({ id: id + ".q." + i, n: i + 1, label: d.title + " " + (i + 1) + "번", mix: true }, q);
    });
  }
  function lecPast(id) {
    var out = [];
    YEARS.forEach(function (y) { pastItems(y).forEach(function (q) { if (q.lec === id) out.push(q); }); });
    return out;
  }
  function allItems() {
    var out = [];
    LECS.forEach(function (l) { LEVELS.forEach(function (lv) { out = out.concat(lecItems(l.id, lv[0])); }); out = out.concat(extraItems(l.id)); });
    YEARS.forEach(function (y) { out = out.concat(pastItems(y)); });
    MOCKS.forEach(function (id) { out = out.concat(mockItems(id)); });
    return out;
  }
  function wrongItems() {
    return allItems().filter(function (q) { return store.wrong[q.id]; });
  }
  function starredItems() {
    return allItems().filter(function (q) { return store.stars[q.id]; });
  }
  function matchingStarProgress(items) {
    var p = store.prog.stars;
    if (!p || !p.it || p.it.length !== items.length) return false;
    var ids = new Set(items.map(function (q) { return q.id; }));
    return p.it.every(function (r) { return ids.has(r[0]); });
  }
  function getSet(key) {
    var m;
    if ((m = /^(w\d\d)\.(easy|mid|hard)$/.exec(key))) {
      var l = lecMeta(m[1]), name = LEVELS.filter(function (x) { return x[0] === m[2]; })[0][1];
      return { title: l.title + " · " + name, back: "#/l/" + m[1], items: lecItems(m[1], m[2]) };
    }
    if ((m = /^(w\d\d)\.extra$/.exec(key))) {
      var extraMeta = lecMeta(m[1]);
      return { title: extraMeta.title + (extraMeta.tbl ? " · 발표 핵심" : " · 보충"), back: "#/l/" + m[1], items: extraItems(m[1]) };
    }
    if ((m = /^(w\d\d)\.past$/.exec(key))) {
      return { title: lecMeta(m[1]).title + " · 기출", back: "#/l/" + m[1], items: lecPast(m[1]) };
    }
    if ((m = /^y(\d{4})$/.exec(key))) {
      return { title: m[1] + "년 기출", back: "#/past", items: pastItems(+m[1]) };
    }
    if ((m = /^m\d$/.exec(key)) && DB.mock[key]) {
      return { title: DB.mock[key].title, back: "#/mock", items: mockItems(key) };
    }
    if (key === "wrong") return { title: "오답 노트", back: "#/review", items: shuffle(wrongItems()), noBest: true };
    if (key === "stars") return { title: "별표 문제", back: "#/stars", items: starredItems(), noBest: true };
    if ((m = /^star\.(.+)$/.exec(key))) {
      var one = allItems().filter(function (q) { return q.id === m[1]; });
      return { title: "별표 문제", back: "#/stars", items: one, noBest: true };
    }
    if (key === "mock") {
      var pool = [];
      LECS.forEach(function (l) { pool = pool.concat(lecItems(l.id, "mid"), lecItems(l.id, "hard"), extraItems(l.id)); });
      return { title: "무작위 모의 36문항", back: "#/mock", items: shuffle(pool).slice(0, 36), noBest: true };
    }
    return null;
  }
  function bestText(key, total) {
    var p = store.prog[key];
    if (p) return "이어 풀기 " + p.it.filter(function (r) { return r[3] !== null; }).length + " / " + p.it.length;
    var b = store.best[key];
    if (!b) return total ? total + "문항" : "";
    return b[0] + " / " + b[1];
  }
  function bestClass(key) { var b = store.best[key]; return b && b[0] === b[1] ? " done" : ""; }

  /* ---------- 화면: 홈 ---------- */
  function mini(index, extraClass) {
    var xs = [2.7, 33.6, 65.25, 97.77];
    var ys = [3.89, 27.74, 51.24, 74.38, 97.17];
    return '<span class="mini ' + (extraClass || '') + '" style="--x:' + xs[index % 4] + '%;--y:' + ys[Math.floor(index / 4)] + '%" aria-hidden="true"></span>';
  }

  function viewHome() {
    var tab = location.hash === "#/past" ? "past" : location.hash === "#/mock" ? "mock" : location.hash === "#/review" ? "review" : "lecture";
    var total = 0, completed = 0;
    function countSet(key, items) {
      if (!items.length) return;
      total++;
      if (store.best[key]) completed++;
    }
    LECS.forEach(function (l) {
      LEVELS.forEach(function (lv) { countSet(l.id + "." + lv[0], lecItems(l.id, lv[0])); });
      countSet(l.id + ".extra", extraItems(l.id));
    });
    YEARS.forEach(function (y) { countSet("y" + y, pastItems(y)); });
    MOCKS.forEach(function (id) { countSet(id, mockItems(id)); });
    var progress = total ? Math.round(completed / total * 100) : 0;
    var h = '<header class="brandbar"><a class="brand" href="#/">' + mini(1, 'brand-mini') + '지역사회의료</a><span class="brand-caption">의료관리와 지역사회의학</span></header>' +
      '<div class="hero"><div><h1>문제 풀이</h1><p class="lead">강의록 ' + LECS.filter(function (l) { return !l.tbl && DB.lec[l.id]; }).length + '개 · TBL ' + LECS.filter(function (l) { return l.tbl && DB.lec[l.id]; }).length + '회 · 총 ' + allItems().length + '문항</p></div>' +
      '<div class="hero-art" aria-hidden="true">' + mini(0, 'hero-rabbit') + mini(2, 'hero-heart') + mini(3, 'hero-case') + '</div>' +
      '<div class="progress-ring" style="--progress:' + progress + '%" aria-label="전체 ' + total + '세트 중 ' + completed + '세트 완료"><div><strong>' + progress + '%</strong><small>완료율</small></div></div></div>';
    h += '<a class="btn lecture-video-link" href="https://m.youtube.com/playlist?list=PLL1SKy8ENjPw" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">▶</span> 강의 영상 바로가기 <span aria-hidden="true">↗</span></a>';
    h += '<nav class="home-tabs" aria-label="학습 유형">' + [["lecture", "#/", "강의·TBL"], ["past", "#/past", "기출"], ["mock", "#/mock", "모의고사"], ["review", "#/review", "복습"]].map(function (t) {
      return '<a href="' + t[1] + '"' + (tab === t[0] ? ' aria-current="page"' : '') + '>' + t[2] + '</a>';
    }).join("") + '</nav>';

    if (tab === "lecture") {
      h += '<div class="list home-list lecture-list" aria-label="강의 및 TBL">';
      var lectureIcons = [1, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 19, 12, 13];
      LECS.forEach(function (l, index) {
        var d = DB.lec[l.id], np = lecPast(l.id).length;
        if (!d) {
          h += '<div class="row off">' + mini(lectureIcons[index], 'row-mini') + '<span class="body"><div class="t">' + esc(l.title) + '</div><div class="s">' + pad(l.week) + '주차 · 준비 중</div></span></div>';
          return;
        }
        var keys = LEVELS.map(function (lv) { return l.id + "." + lv[0]; });
        if (extraItems(l.id).length) keys.push(l.id + ".extra");
        var done = keys.filter(function (key) { return !!store.best[key]; }).length;
        var inProgress = keys.concat([l.id + ".past"]).some(function (key) { return !!store.prog[key]; });
        var dots = keys.map(function (key) { return '<i class="dot' + (store.best[key] ? " on" : store.prog[key] ? " part" : "") + '"></i>'; }).join("");
        h += '<a class="row" href="#/l/' + l.id + '">' + mini(lectureIcons[index], 'row-mini') + '<span class="body"><div class="t">' + esc(d.title || l.title) +
          '</div><div class="s"><span class="week">' + pad(l.week) + '주차</span> · ' + (l.tbl ? '예상 ' : '문제 ') + LEVELS.reduce(function (n, lv) { return n + lecItems(l.id, lv[0]).length; }, extraItems(l.id).length) +
          (np ? ' · 기출 ' + np : '') + '</div></span>' + (inProgress ? '<span class="continue-label">이어 풀기</span>' : '<span class="dots" aria-label="' + keys.length + '세트 중 ' + done + '완료">' + dots + '</span>') + '<span class="chev" aria-hidden="true">›</span></a>';
      });
      h += '</div>';
    } else if (tab === "past") {
      h += '<div class="list home-list" aria-label="연도별 기출">';
      var pastIcons = [15, 14, 17, 8, 13];
      YEARS.forEach(function (y, index) {
        var d = DB.past[y];
        if (!d) return;
        h += '<a class="row" href="#/q/y' + y + '">' + mini(pastIcons[index], 'row-mini') + '<span class="body"><div class="t">' + y + '년</div><div class="s">' + esc(d.info || "") + '</div></span><span class="meta' + bestClass("y" + y) + '">' + bestText("y" + y, d.items.length) + '</span><span class="chev">›</span></a>';
      });
      h += '</div>';
    } else if (tab === "mock") {
      h += '<div class="list home-list" aria-label="실전모의고사">';
      var mockIcons = [15, 17, 13];
      MOCKS.forEach(function (id, index) {
        var d = DB.mock[id];
        if (!d) return;
        h += '<a class="row" href="#/q/' + id + '">' + mini(mockIcons[index], 'row-mini') + '<span class="body"><div class="t">' + esc(d.title) + '</div><div class="s">' + esc(d.info || "실제 시험 형식 5지선다") + '</div></span><span class="meta' + bestClass(id) + '">' + bestText(id, d.items.length) + '</span><span class="chev">›</span></a>';
      });
      h += '<a class="row" href="#/q/mock">' + mini(16, 'row-mini') + '<span class="body"><div class="t">무작위 모의 36문항</div><div class="s">표준·심화·보충에서 매번 새로 출제</div></span><span class="meta">' + bestText("mock", 0) + '</span><span class="chev">›</span></a></div>';
    } else {
      var nw = wrongItems().length, ns = starredItems().length;
      h += '<div class="list home-list" aria-label="복습">';
      h += '<a class="row" href="#/stars"><span class="star-row-icon" aria-hidden="true">★</span><span class="body"><div class="t">별표 노트</div><div class="s">별표한 문제 모아보기</div></span><span class="meta">' + ns + '문항</span><span class="chev">›</span></a>';
      h += nw ? '<a class="row" href="#/q/wrong">' + mini(18, 'row-mini') + '<span class="body"><div class="t">오답 노트</div><div class="s">틀린 문제 다시 풀기</div></span><span class="meta">' + nw + '문항</span><span class="chev">›</span></a>' :
        '<div class="row off">' + mini(18, 'row-mini') + '<span class="body"><div class="t">오답 노트</div><div class="s">틀린 문제가 여기에 모입니다</div></span><span class="meta">0문항</span></div>';
      h += '</div>';
    }
    h += '<p class="foot">풀이 기록은 이 브라우저에 저장됩니다.<br>기출은 복기 문항이며 불확실한 정답은 따로 표시합니다.<br><button data-act="reset">풀이 기록 지우기</button></p>';
    app.innerHTML = h;
  }

  function starButton(q, compact) {
    var marked = !!store.stars[q.id];
    var label = marked ? "별표 해제" : "별표 추가";
    return '<button type="button" class="star-toggle' + (compact ? ' compact' : '') + '" data-act="star" data-id="' + esc(q.id) + '" aria-pressed="' + marked + '" aria-label="' + label + '" title="' + label + '">' + (marked ? '★' : '☆') + '</button>';
  }

  function starSource(q) {
    if (q.label) return q.label;
    var parts = q.id.split("."), l = lecMeta(parts[0]);
    var level = LEVELS.filter(function (lv) { return lv[0] === parts[1]; })[0];
    return (l ? l.title : "") + " · " + (level ? level[1] : l && l.tbl ? "발표 핵심" : "보충");
  }

  function viewStars() {
    var items = starredItems();
    var h = '<div class="top"><a class="back" href="#/review">‹ 복습</a><span class="count">' + items.length + '문항</span></div><h1>별표 노트</h1>';
    if (items.length) {
      h += '<a class="btn star-practice" href="#/q/stars">' + (matchingStarProgress(items) ? bestText("stars", items.length) : '별표 문제 풀기') + '</a><div class="star-list">';
      items.forEach(function (q) {
        h += '<div class="star-item"><a class="star-question" href="#/q/star.' + esc(q.id) + '"><div class="s">' + esc(starSource(q)) + '</div><div class="t">' + fmt(q.q) + '</div></a>' + starButton(q, false) + '</div>';
      });
      h += '</div>';
    } else {
      h += '<p class="lead star-empty">문제에서 별표를 누르면 여기에 모입니다.</p>';
    }
    app.innerHTML = h;
  }

  /* ---------- 화면: 강의록 ---------- */
  function viewLecture(id) {
    var l = lecMeta(id), d = DB.lec[id];
    if (!l || !d) { location.hash = "#/"; return; }
    var h = '<div class="top"><a class="back" href="#/">‹ 목록</a></div>' +
      '<span class="eyebrow">' + l.week + "주차 · " + esc(l.prof) + " 교수</span><h1>" + esc(d.title || l.title) + "</h1>";
    if (d.basis) h += '<p class="lead">' + esc(d.basis) + '</p>';

    h += "<h2>문제</h2><div class=\"list\">";
    var nx = extraItems(id).length;
    var extraRow = nx ? '<a class="row" href="#/q/' + id + '.extra">' + mini(16, 'row-mini') + '<span class="body"><div class="t">' + (l.tbl ? '발표 핵심' : '보충') + '</div><div class="s">' + (l.tbl ? 'M112 녹화 발표 슬라이드 기반' : '위 세트에서 안 다룬 개념 채우기') + '</div></span><span class="meta' +
        bestClass(id + ".extra") + '">' + bestText(id + ".extra", nx) + '</span><span class="chev">›</span></a>' : '';
    if (l.tbl) h += extraRow;
    var desc = { easy: "정의와 분류를 바로 확인", mid: "실제 시험 수준", hard: "사례 적용과 통합" };
    LEVELS.forEach(function (lv) {
      var key = id + "." + lv[0], n = lecItems(id, lv[0]).length;
      if (!n) { h += '<div class="row off"><span class="body"><div class="t">' + lv[1] + '</div><div class="s">준비 중</div></span></div>'; return; }
      h += '<a class="row" href="#/q/' + key + '">' + mini({ easy: 14, mid: 17, hard: 18 }[lv[0]], 'row-mini') + '<span class="body"><div class="t">' + lv[1] + '</div><div class="s">' + desc[lv[0]] +
        '</div></span><span class="meta' + bestClass(key) + '">' + bestText(key, n) + '</span><span class="chev">›</span></a>';
    });
    if (!l.tbl) h += extraRow;
    var np = lecPast(id).length;
    if (!l.tbl || np) h += np
      ? '<a class="row" href="#/q/' + id + '.past">' + mini(15, 'row-mini') + '<span class="body"><div class="t">기출</div><div class="s">5개년 복기 중 이 강의 범위</div></span><span class="meta' +
        bestClass(id + ".past") + '">' + bestText(id + ".past", np) + '</span><span class="chev">›</span></a>'
      : '<div class="row off"><span class="body"><div class="t">기출</div><div class="s">' + (Object.keys(DB.past).length ? "이 강의 범위의 복기 문항 없음" : "준비 중") + "</div></span></div>";
    h += "</div>";

    h += "<h2>요약 · 풀기 전에 훑어보기</h2><div class=\"panel sum\">";
    (d.summary || []).forEach(function (s) {
      h += "<h3>" + fmt(s.h) + "</h3>";
      if (s.points && s.points.length) h += "<ul>" + s.points.map(function (p) { return "<li>" + fmt(p) + "</li>"; }).join("") + "</ul>";
      if (s.table) {
        h += '<div class="tbl"><table><thead><tr>' + s.table.head.map(function (c) { return "<th>" + fmt(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
          s.table.rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + fmt(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
      }
    });
    if (d.sources && d.sources.length) {
      h += '<h3>공개 참고 자료</h3><ul>' + d.sources.map(function (source) {
        return '<li><a href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(source.label) + ' ↗</a></li>';
      }).join("") + '</ul>';
    }
    h += "</div>";
    app.innerHTML = h;
  }

  /* ---------- 화면: 문제 풀이 ---------- */
  /* 진행 위치 저장: 세트별로 문항 순서, 보기 순서, 고른 답, 현재 위치를 남긴다 */
  /* 세트 시간은 풀이 화면이 보이는 동안 누적하고, 문항 시간은 답 공개 시 고정합니다. */
  var clockSince = null;
  var lastClockSave = 0;

  function validMs(value) {
    return Number.isFinite(value) && value >= 0;
  }

  function checkpointClock() {
    if (clockSince === null || !session || session.done) return;
    var now = performance.now();
    var delta = Math.max(0, now - clockSince);
    session.elapsedMs += delta;
    var it = session.items[session.i];
    if (it.ok === null && !it.shown) it.elapsedMs += delta;
    clockSince = now;
  }

  function clockText(ms) {
    var seconds = Math.floor(ms / 1000);
    var minutes = Math.floor(seconds / 60);
    var hours = Math.floor(minutes / 60);
    return (hours ? hours + ":" : "") + pad(minutes % 60) + ":" + pad(seconds % 60);
  }

  function questionTime(it) {
    if (!validMs(it.elapsedMs)) return "";
    return '<span class="question-time"><i class="clock-icon" aria-hidden="true"></i>풀이 ' + clockText(it.elapsedMs) + '</span>';
  }

  function setClockMarkup(s) {
    return '<span class="set-timer" aria-label="세트 풀이 시간"><i class="clock-icon" aria-hidden="true"></i><time data-set-timer>' + clockText(s.elapsedMs) + '</time></span>';
  }

  function refreshClock() {
    var el = app.querySelector('[data-set-timer]');
    if (!el || !session) return;
    var delta = clockSince === null ? 0 : Math.max(0, performance.now() - clockSince);
    var text = clockText(session.elapsedMs + delta);
    if (el.textContent !== text) el.textContent = text;
  }

  function resumeClock() {
    if (!session || session.done || document.hidden || !app.querySelector('[data-set-timer]')) return;
    if (clockSince === null) {
      clockSince = performance.now();
      lastClockSave = clockSince;
    }
    refreshClock();
  }

  function pauseClock() {
    if (clockSince !== null) persist();
    clockSince = null;
    refreshClock();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseClock(); else resumeClock();
  });
  window.addEventListener('pagehide', pauseClock);
  window.addEventListener('pageshow', resumeClock);
  setInterval(function () {
    if (clockSince === null) return;
    refreshClock();
    if (performance.now() - lastClockSave >= 5000) persist();
  }, 250);

  function persist() {
    var s = session;
    if (!s || s.done) return;
    checkpointClock();
    lastClockSave = performance.now();
    store.prog[s.key] = {
      t: s.title, nb: s.noBest ? 1 : 0, i: s.i, ms: s.elapsedMs,
      it: s.items.map(function (x) { return [x.q.id, x.order, x.picked, x.ok, x.shown ? 1 : 0, x.elapsedMs]; })
    };
    save();
  }
  function restore(key, set) {
    var p = store.prog[key];
    if (!p || !p.it || !p.it.length) return null;
    if (key === "stars" && !matchingStarProgress(set.items)) return null;
    var map = {}, items = [];
    allItems().forEach(function (q) { map[q.id] = q; });
    for (var k = 0; k < p.it.length; k++) {
      var r = p.it[k], q = map[r[0]];
      // 서술형에서 객관식으로 바뀐 문항: 풀던 세트를 지우지 않고 원래 보기 순서로 이어 풉니다.
      if (q && q.c && r[1] === null) r = [r[0], q.c.map(function (_, j) { return j; }), null, r[3], 0, r[5]];
      if (!q || (q.c && (!r[1] || r[1].length !== q.c.length)) || (!q.c && r[1])) return null;
      items.push({ q: q, order: r[1], picked: r[2], ok: r[3], shown: !!r[4], elapsedMs: validMs(r[5]) ? r[5] : r[3] === null && !r[4] ? 0 : null });
    }
    return { key: key, title: p.t || set.title, back: set.back, noBest: !!p.nb, elapsedMs: validMs(p.ms) ? p.ms : 0, items: items, i: Math.min(p.i || 0, items.length - 1), done: false };
  }

  function startQuiz(key, onlyItems, fresh) {
    pauseClock();
    var set = getSet(key);
    if (!set) { location.hash = "#/"; return false; }
    if (!onlyItems && !fresh) {
      var resumed = restore(key, set);
      if (resumed) { session = resumed; log("resume", { set: key, i: resumed.i }); return true; }
    }
    delete store.prog[key];
    var items = onlyItems || set.items;
    if (!items.length) { save(); location.hash = set.back; return false; }
    session = {
      key: key, title: set.title, back: set.back, noBest: set.noBest || !!onlyItems,
      items: items.map(function (q) {
        var order = q.c ? q.c.map(function (_, i) { return i; }) : null;
        if (order && q.mix) order = shuffle(order);
        return { q: q, order: order, picked: null, ok: null, shown: false, elapsedMs: 0 };
      }),
      i: 0, done: false, elapsedMs: 0
    };
    log("start", { set: key, n: items.length, retry: !!onlyItems });
    return true;
  }

  function viewQuiz() {
    var s = session;
    if (s.done) return viewResult();
    var it = s.items[s.i], q = it.q, n = s.items.length;
    var answered = it.ok !== null;
    var forward = '<button class="btn" data-act="next">' + (s.i + 1 < n ? "다음 문제" : "결과 보기") + '</button>';
    var action = "";
    var h = '<div class="top quiz-top"><a class="back" href="' + s.back + '">‹ 나가기</a>' + setClockMarkup(s) + '<span class="count"><button class="restart" data-act="restart">처음부터</button>' + (s.i + 1) + " / " + n + "</span></div>";
    var meta = [s.title];
    if (q.label) meta = [q.label];
    h += '<div class="qheading"><div class="qmeta">' + mini(17, 'inline-mini') + esc(meta.join(" · ")) + (q.unsure ? '<span class="tag">정답 불확실</span>' : "") + (q.c ? "" : '<span class="tag g">서술형</span>') + '</div>' + starButton(q, false) + '</div>';
    h += '<p class="q">' + fmt(q.q) + "</p>";

    if (q.c) {
      h += '<div class="choices">';
      it.order.forEach(function (ci, pos) {
        var cls = "ch";
        if (answered) {
          if (ci === q.a) cls += " right";
          else if (ci === it.picked) cls += " wrong";
        }
        h += '<button class="' + cls + '" data-act="pick" data-i="' + ci + '"' + (answered ? " disabled" : "") + '><span class="k">' + (pos + 1) +
          '</span><span class="x">' + fmt(q.c[ci]) + (answered && q.w && q.w[ci] ? '<span class="why">' + fmt(q.w[ci]) + "</span>" : "") + "</span></button>";
      });
      h += "</div>";
      if (answered) {
        h += '<div class="exp"><div class="verdict ' + (it.ok ? "ok" : "no") + '">' + mini(it.ok ? 2 : 18, 'inline-mini') + (it.ok ? "정답" : "오답") + questionTime(it) + starButton(q, true) + "</div>" + fmt(q.e) + cautions(q) + "</div>";
        action = forward;
      }
    } else {
      if (!it.shown) {
        action = '<button class="btn" data-act="show">답 보기</button>';
      } else {
        h += '<div class="exp"><div class="short-answer-time">' + questionTime(it) + starButton(q, true) + '</div><div class="ans">' + fmt(q.ans) + "</div>" + fmt(q.e) + cautions(q) + "</div>";
        if (!answered) {
          h += '<div class="actions"><button class="btn ghost" data-act="self" data-ok="0">몰랐어요</button><button class="btn" data-act="self" data-ok="1">알고 있었어요</button></div>';
        } else {
          action = forward;
        }
      }
    }
    var previous = s.i > 0 ? '<button class="btn ghost previous" data-act="prev">‹ 이전 문제</button>' : "";
    if (previous || action) h += '<div class="actions quiz-actions">' + previous + action + '</div>';
    app.innerHTML = h;
    resumeClock();
    window.scrollTo(0, 0);
  }
  function cautions(q) {
    var h = "";
    if (q.unsure) h += '<div class="caution">정답 불확실: ' + fmt(q.unsure) + "</div>";
    if (q.note) h += '<div class="caution">' + fmt(q.note) + "</div>";
    return h;
  }

  function mark(it, ok) {
    checkpointClock();
    it.ok = ok;
    if (ok) delete store.wrong[it.q.id]; else store.wrong[it.q.id] = 1;
    recordResult(it);
    persist();
    log("answer", { q: it.q.id, ok: ok, picked: it.picked, ms: Math.round(it.elapsedMs) || null, set: session.key });
  }

  function finish() {
    var s = session;
    pauseClock();
    s.done = true;
    delete store.prog[s.key];
    save();
    var score = s.items.filter(function (x) { return x.ok; }).length;
    log("finish", { set: s.key, score: score, n: s.items.length, ms: Math.round(s.elapsedMs) || null });
    if (!s.noBest) {
      var b = store.best[s.key];
      if (!b || score >= b[0] || b[1] !== s.items.length) store.best[s.key] = [score, s.items.length];
      save();
    }
  }

  function viewResult() {
    var s = session, n = s.items.length;
    var wrong = s.items.filter(function (x) { return !x.ok; });
    var score = n - wrong.length;
    var h = '<div class="top"><a class="back" href="' + s.back + '">‹ 돌아가기</a>' + setClockMarkup(s) + '</div>' +
      '<span class="eyebrow">' + esc(s.title) + '</span><div class="score">' + score + " <small>/ " + n + "</small>" + mini(19, 'score-mini') + "</div>" +
      '<p class="lead">' + (wrong.length ? "틀린 " + wrong.length + "문항은 오답 노트에 담았습니다." : "모두 맞혔습니다.") + "</p>" +
      '<div class="actions">' + (wrong.length ? '<button class="btn" data-act="retry-wrong">틀린 문제만 다시</button>' : "") +
      '<button class="btn ghost" data-act="retry">처음부터 다시</button><a class="btn ghost" href="' + s.back + '">돌아가기</a></div>';
    if (wrong.length) {
      h += "<h2>틀린 문제</h2><div class=\"panel review\">";
      wrong.forEach(function (it) {
        var q = it.q;
        h += '<div class="item"><div class="result-question"><div class="rq">' + fmt(q.q) + '</div>' + starButton(q, true) + '</div><div class="ra"><b>' + fmt(q.c ? q.c[q.a] : q.ans) + '</b></div><div class="re">' + fmt(q.e) + "</div></div>";
      });
      h += "</div>";
    }
    app.innerHTML = h;
    window.scrollTo(0, 0);
  }

  /* ---------- 풀이 보고서 ---------- */
  function recordResult(it) {
    store.results[it.q.id] = {
      ok: it.ok, shown: it.shown, picked: it.picked, order: it.order,
      ms: it.elapsedMs, set: session.title
    };
  }

  function migrateResults() {
    if (store.results) return;
    store.results = {};
    var candidates = {};
    Object.keys(store.prog).forEach(function (key) {
      var p = store.prog[key];
      (p.it || []).forEach(function (r) {
        if (r[3] !== true && r[3] !== false && !r[4]) return;
        var id = r[0];
        // 예전 오답 노트는 마지막 채점 결과를 반영합니다.
        if (r[3] !== null && r[3] !== !store.wrong[id]) return;
        if (r[3] === null && store.wrong[id]) return;
        var result = { ok: r[3], shown: !!r[4], picked: r[2], order: r[1], ms: r[5], set: p.t || key };
        if (!candidates[id]) candidates[id] = [];
        candidates[id].push(result);
      });
    });
    Object.keys(candidates).forEach(function (id) {
      var list = candidates[id], graded = list.filter(function (r) { return r.ok !== null; });
      if (graded.length) list = graded;
      // 여러 세트의 이전 기록에는 시각이 없으므로 답안 순서를 임의로 정하지 않습니다.
      store.results[id] = list.length === 1 ? list[0] : { ok: list[0].ok, shown: true, set: "기존 여러 세트" };
    });
    save();
  }

  function reportRows() {
    return allItems().filter(function (q) {
      return store.results[q.id] || store.wrong[q.id] || store.stars[q.id];
    }).map(function (q) {
      var r = store.results[q.id] || { ok: store.wrong[q.id] ? false : null };
      var graded = r.ok === true || r.ok === false;
      var parts = q.id.split(".");
      function choiceText(index) {
        if (!q.c || !Number.isInteger(index) || typeof q.c[index] !== "string") return "";
        var position = Array.isArray(r.order) ? r.order.indexOf(index) + 1 : 0;
        return (position ? position + "번 " : "") + q.c[index];
      }
      var selfGraded = !q.c || r.order === null; // 객관식으로 바뀌기 전에 서술형으로 푼 기록 포함
      var result = graded ? (!selfGraded ? (r.ok ? "정답" : "오답") : (r.ok ? "자가채점 정답" : "자가채점 오답"))
        : r.shown ? "해설 확인·미채점" : "미응답";
      return [
        "문항", starSource(q), q.label ? q.n : Number(parts[2]) + 1, q.id, result,
        store.stars[q.id] ? "★" : "", store.wrong[q.id] ? "오답 노트" : "",
        choiceText(r.picked), graded || r.shown ? (q.c ? choiceText(q.a) : q.ans) : "",
        validMs(r.ms) ? clockText(r.ms) : "", r.set || "", q.q,
        q.unsure || "", ""
      ];
    });
  }

  function bestRows() {
    return Object.keys(store.best).map(function (key) {
      var b = store.best[key], set = getSet(key);
      return ["세트 최고 점수", set ? set.title : key, "", key, "", "", "", "", "", "", "", "", "", b[0] + " / " + b[1]];
    });
  }

  var exportsPanel = document.getElementById("exports");
  var exportStatus = exportsPanel.querySelector("[role=status]");
  function exportReport(kind) {
    var rows = reportRows(), best = bestRows();
    if (!rows.length && !best.length) {
      exportStatus.textContent = "아직 저장된 풀이 또는 별표가 없어요.";
      return;
    }
    var count = function (label) { return rows.filter(function (r) { return r[4] === label; }).length; };
    var summary = "문항 기록 " + rows.length + "개 · 정답 " + (count("정답") + count("자가채점 정답"))
      + " · 오답 " + (count("오답") + count("자가채점 오답")) + " · 미채점/미응답 " + (count("미응답") + count("해설 확인·미채점"))
      + " · 별표 " + rows.filter(function (r) { return r[5]; }).length + " · 최고 점수 " + best.length + "세트";
    var report = kind === "report", content;
    if (report) {
      var lines = ["지역사회의료 통합 풀이 결과", summary,
        "이 브라우저의 문항별 최신 저장 기록과 현재 별표·오답 노트입니다.",
        "이전 버전에서 이미 완료한 세트는 남아 있는 최고 점수와 오답 기록만 포함되며 당시 개별 답안은 확인할 수 없습니다.",
        "예전에 서술형으로 푼 기출은 자가채점으로 표시합니다. 보기 번호는 실제 풀 때의 순서입니다."];
      rows.forEach(function (r) {
        lines.push("", "[" + r[1] + " · " + r[2] + "번 / " + r[3] + "] " + r[5] + " " + r[4],
          r[11], "내 답 " + (r[7] || "—") + " | 정답 " + (r[8] || "—") + " | 풀이 시간 " + (r[9] || "—"));
        if (r[6]) lines.push(r[6]);
        if (r[10]) lines.push("풀이 세트 " + r[10]);
        if (r[12]) lines.push("정답 불확실 " + r[12]);
      });
      if (best.length) {
        lines.push("", "[세트 최고 점수]");
        best.forEach(function (r) { lines.push(r[1] + " (" + r[3] + ") " + r[13]); });
      }
      content = lines.join("\r\n");
    } else {
      var header = ["기록 유형", "문항 출처", "문항 번호", "ID", "결과", "별표", "오답 노트", "내 답", "정답", "풀이 시간", "풀이 세트", "문제", "정답 불확실", "세트 최고 점수"];
      content = [header].concat(rows, best).map(function (r) {
        return r.map(function (v) {
          var cell = String(v == null ? "" : v).replace(/^(?=\s*[=+@-]|[\t\r\n])/, "'");
          return '"' + cell.replace(/"/g, '""') + '"';
        }).join(",");
      }).join("\r\n");
    }
    exportStatus.textContent = summary;
    var link = document.createElement("a");
    link.download = report ? "지역사회의료_통합풀이결과.txt" : "지역사회의료_풀이결과.csv";
    var url = URL.createObjectURL(new Blob(["\ufeff", content, "\r\n"], { type: report ? "text/plain;charset=utf-8" : "text/csv;charset=utf-8" }));
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  exportsPanel.addEventListener("click", function (ev) {
    var button = ev.target.closest("[data-export]");
    if (button) exportReport(button.getAttribute("data-export"));
  });
  exportsPanel.addEventListener("toggle", function () {
    if (exportsPanel.open) exportsPanel.scrollIntoView({ block: "nearest" });
  });
  window.addEventListener("hashchange", function () {
    exportsPanel.open = false;
    exportStatus.textContent = "";
  });

  /* ---------- 이벤트 ---------- */
  app.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act"), s = session, it = s && s.items[s.i];
    if (act === "star") {
      var id = el.getAttribute("data-id"), marked = !store.stars[id];
      if (marked) store.stars[id] = 1; else delete store.stars[id];
      save();
      log("star", { q: id, on: marked });
      if (location.hash === "#/stars") viewStars();
      else app.querySelectorAll('[data-act="star"]').forEach(function (button) {
        if (button.getAttribute("data-id") !== id) return;
        var label = marked ? "별표 해제" : "별표 추가";
        button.setAttribute("aria-pressed", String(marked));
        button.setAttribute("aria-label", label);
        button.title = label;
        button.textContent = marked ? "★" : "☆";
      });
    } else if (act === "pick" && it && it.ok === null) {
      it.picked = +el.getAttribute("data-i");
      mark(it, it.picked === it.q.a);
      viewQuiz();
      var ex = app.querySelector(".exp");
      if (ex && ex.getBoundingClientRect().bottom > window.innerHeight) ex.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (act === "show" && it) {
      checkpointClock(); it.shown = true; recordResult(it); persist(); viewQuiz();
    } else if (act === "self" && it) {
      mark(it, el.getAttribute("data-ok") === "1"); next();
    } else if (act === "next") {
      next();
    } else if (act === "prev") {
      previousQuestion();
    } else if (act === "restart") {
      if (confirm("이 세트를 처음부터 다시 풀까요? 지금까지의 진행 위치는 지워집니다.") && startQuiz(s.key, null, true)) viewQuiz();
    } else if (act === "retry") {
      if (startQuiz(s.key, null, true)) viewQuiz();
    } else if (act === "retry-wrong") {
      var qs = s.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.q; });
      if (startQuiz(s.key, qs)) { session.title = s.title; viewQuiz(); }
    } else if (act === "reset") {
      if (confirm("이 기기에 저장된 풀이 기록과 오답 노트, 별표를 모두 지울까요?")) { store = { best: {}, wrong: {}, prog: {}, stars: {}, results: {} }; save(); route(); }
    }
  });
  function next() {
    var s = session;
    if (s.i + 1 < s.items.length) { checkpointClock(); s.i++; persist(); viewQuiz(); } else { finish(); viewResult(); }
  }
  function previousQuestion() {
    var s = session;
    if (!s || s.done || s.i === 0) return;
    checkpointClock();
    s.i--;
    persist();
    viewQuiz();
  }
  document.addEventListener("keydown", function (ev) {
    if (!session || session.done || !/^#\/q\//.test(location.hash) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var it = session.items[session.i];
    if (/^[1-5]$/.test(ev.key) && it.q.c && it.ok === null) {
      var b = app.querySelectorAll(".ch")[+ev.key - 1];
      if (b) b.click();
    } else if (ev.key === "Enter" || ev.key === " ") {
      var btn = app.querySelector('.actions [data-act="next"], .actions [data-act="show"]');
      if (btn && document.activeElement.tagName !== "BUTTON") { ev.preventDefault(); btn.click(); }
    }
  });

  /* ---------- 라우팅 ---------- */
  function route() {
    pauseClock();
    var h = location.hash || "#/", m;
    if (!/^#\/q\//.test(h)) log("view", { page: h.slice(0, 40) });
    if ((m = /^#\/l\/(w\d\d)$/.exec(h))) { session = null; viewLecture(m[1]); window.scrollTo(0, 0); return; }
    if (h === "#/stars") { session = null; viewStars(); window.scrollTo(0, 0); return; }
    if ((m = /^#\/q\/([\w.]+)$/.exec(h))) {
      if (startQuiz(m[1])) viewQuiz();
      return;
    }
    session = null;
    viewHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  /* ---------- 데이터 불러오기 ---------- */
  var files = LECS.map(function (l) { return l.id; }).concat(LECS.map(function (l) { return l.id + "x"; }), YEARS.map(function (y) { return "past" + y; }), MOCKS.map(function (id) { return "mock" + id.slice(1); }));
  var left = files.length;
  files.forEach(function (f) {
    var s = document.createElement("script");
    s.src = "data/" + f + ".js?v=" + VERSION;
    s.onload = s.onerror = function () {
      if (--left === 0) {
        migrateResults();
        document.getElementById("export-footer").hidden = false;
        log("open", { v: VERSION, mobile: window.innerWidth < 768 });
        route();
      }
    };
    document.head.appendChild(s);
  });
})();
