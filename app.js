(function () {
  "use strict";
  var VERSION = "4";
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
    { id: "w14", week: 14, title: "진료비 지불방법", prof: "우형택" },
    { id: "w15", week: 15, title: "국민의료비", prof: "우형택" }
  ];
  var YEARS = [2025, 2023, 2022, 2021, 2020];
  var LEVELS = [["easy", "기초"], ["mid", "표준"], ["hard", "심화"]];
  var DB = { lec: {}, past: {}, extra: {} };
  window.QUIZ = {
    lecture: function (d) { DB.lec[d.id] = d; },
    past: function (d) { DB.past[d.year] = d; },
    extra: function (d) { DB.extra[d.id] = d; }
  };

  var app = document.getElementById("app");
  var session = null;

  /* ---------- 저장 ---------- */
  var KEY = "cmq1";
  var store = { best: {}, wrong: {}, prog: {} };
  try {
    var raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && raw.best && raw.wrong) store = raw;
  } catch (e) { /* 저장소를 못 쓰는 환경에서는 기록 없이 동작 */ }
  if (!store.prog) store.prog = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* 무시 */ } }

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
  function lecPast(id) {
    var out = [];
    YEARS.forEach(function (y) { pastItems(y).forEach(function (q) { if (q.lec === id) out.push(q); }); });
    return out;
  }
  function allItems() {
    var out = [];
    LECS.forEach(function (l) { LEVELS.forEach(function (lv) { out = out.concat(lecItems(l.id, lv[0])); }); out = out.concat(extraItems(l.id)); });
    YEARS.forEach(function (y) { out = out.concat(pastItems(y)); });
    return out;
  }
  function wrongItems() {
    return allItems().filter(function (q) { return store.wrong[q.id]; });
  }
  function getSet(key) {
    var m;
    if ((m = /^(w\d\d)\.(easy|mid|hard)$/.exec(key))) {
      var l = lecMeta(m[1]), name = LEVELS.filter(function (x) { return x[0] === m[2]; })[0][1];
      return { title: l.title + " · " + name, back: "#/l/" + m[1], items: lecItems(m[1], m[2]) };
    }
    if ((m = /^(w\d\d)\.extra$/.exec(key))) {
      return { title: lecMeta(m[1]).title + " · 보충", back: "#/l/" + m[1], items: extraItems(m[1]) };
    }
    if ((m = /^(w\d\d)\.past$/.exec(key))) {
      return { title: lecMeta(m[1]).title + " · 기출", back: "#/l/" + m[1], items: lecPast(m[1]) };
    }
    if ((m = /^y(\d{4})$/.exec(key))) {
      return { title: m[1] + "년 기출", back: "#/", items: pastItems(+m[1]) };
    }
    if (key === "wrong") return { title: "오답 노트", back: "#/", items: shuffle(wrongItems()), noBest: true };
    if (key === "mock") {
      var pool = [];
      LECS.forEach(function (l) { pool = pool.concat(lecItems(l.id, "mid"), lecItems(l.id, "hard"), extraItems(l.id)); });
      return { title: "실전 모의 36문항", back: "#/", items: shuffle(pool).slice(0, 36), noBest: true };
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
  function viewHome() {
    var h = '<div class="top"><span class="eyebrow">의료인문(3) · 의료관리와 지역사회의학(1)</span></div>' +
      "<h1>지역사회의료 문제 풀이</h1>" +
      '<p class="lead">요약을 훑고, 풀고, 틀린 문제의 해설로 개념을 잡습니다.</p>';

    h += "<h2>강의록</h2><div class=\"list\">";
    LECS.forEach(function (l) {
      var d = DB.lec[l.id];
      var np = lecPast(l.id).length;
      if (!d) {
        h += '<div class="row off"><span class="num">' + pad(l.week) + '</span><span class="body"><div class="t">' + esc(l.title) +
          '</div><div class="s">' + esc(l.prof) + " · 준비 중" + (np ? " · 기출 " + np : "") + "</div></span></div>";
        return;
      }
      var dots = LEVELS.map(function (lv) {
        var b = store.best[l.id + "." + lv[0]];
        return '<i class="dot' + (b ? (b[0] === b[1] ? " on" : " part") : "") + '"></i>';
      }).join("");
      h += '<a class="row" href="#/l/' + l.id + '"><span class="num">' + pad(l.week) + '</span><span class="body"><div class="t">' + esc(d.title || l.title) +
        '</div><div class="s">' + esc(l.prof) + " · 문제 " + LEVELS.reduce(function (n, lv) { return n + lecItems(l.id, lv[0]).length; }, extraItems(l.id).length) +
        (np ? " · 기출 " + np : "") + '</div></span><span class="dots" aria-hidden="true">' + dots + '</span><span class="chev">›</span></a>';
    });
    h += "</div>";

    h += "<h2>연도별 기출</h2><div class=\"list\">";
    YEARS.forEach(function (y) {
      var d = DB.past[y];
      if (!d) { h += '<div class="row off"><span class="body"><div class="t">' + y + '년</div><div class="s">준비 중</div></span></div>'; return; }
      h += '<a class="row" href="#/q/y' + y + '"><span class="body"><div class="t">' + y + '년</div><div class="s">' + esc(d.info || "") +
        '</div></span><span class="meta' + bestClass("y" + y) + '">' + bestText("y" + y, d.items.length) + '</span><span class="chev">›</span></a>';
    });
    h += "</div>";

    var nw = wrongItems().length, nl = Object.keys(DB.lec).length;
    h += "<h2>복습</h2><div class=\"list\">";
    h += nw
      ? '<a class="row" href="#/q/wrong"><span class="body"><div class="t">오답 노트</div><div class="s">틀린 문제만 다시 풀기 · 맞히면 빠집니다</div></span><span class="meta">' + nw + '문항</span><span class="chev">›</span></a>'
      : '<div class="row off"><span class="body"><div class="t">오답 노트</div><div class="s">틀린 문제가 여기에 모입니다</div></span></div>';
    h += nl
      ? '<a class="row" href="#/q/mock"><span class="body"><div class="t">실전 모의 36문항</div><div class="s">표준·심화·보충에서 무작위 출제</div></span><span class="meta">' + bestText("mock", 0) + '</span><span class="chev">›</span></a>'
      : "";
    h += "</div>";

    h += '<p class="foot">풀이 기록은 이 기기의 브라우저에만 저장됩니다. 기출은 복기본이라 보기와 정답이 불완전할 수 있으며, 그런 문항은 표시해 두었습니다.<br>' +
      '<button data-act="reset">풀이 기록 지우기</button></p>';
    app.innerHTML = h;
  }

  /* ---------- 화면: 강의록 ---------- */
  function viewLecture(id) {
    var l = lecMeta(id), d = DB.lec[id];
    if (!l || !d) { location.hash = "#/"; return; }
    var h = '<div class="top"><a class="back" href="#/">‹ 목록</a></div>' +
      '<span class="eyebrow">' + l.week + "주차 · " + esc(l.prof) + " 교수</span><h1>" + esc(d.title || l.title) + "</h1>";

    h += "<h2>문제</h2><div class=\"list\">";
    var desc = { easy: "정의와 분류를 바로 확인", mid: "실제 시험 수준", hard: "사례 적용과 통합" };
    LEVELS.forEach(function (lv) {
      var key = id + "." + lv[0], n = lecItems(id, lv[0]).length;
      if (!n) { h += '<div class="row off"><span class="body"><div class="t">' + lv[1] + '</div><div class="s">준비 중</div></span></div>'; return; }
      h += '<a class="row" href="#/q/' + key + '"><span class="body"><div class="t">' + lv[1] + '</div><div class="s">' + desc[lv[0]] +
        '</div></span><span class="meta' + bestClass(key) + '">' + bestText(key, n) + '</span><span class="chev">›</span></a>';
    });
    var nx = extraItems(id).length;
    if (nx) {
      h += '<a class="row" href="#/q/' + id + '.extra"><span class="body"><div class="t">보충</div><div class="s">위 세트에서 안 다룬 개념 채우기</div></span><span class="meta' +
        bestClass(id + ".extra") + '">' + bestText(id + ".extra", nx) + '</span><span class="chev">›</span></a>';
    }
    var np = lecPast(id).length;
    h += np
      ? '<a class="row" href="#/q/' + id + '.past"><span class="body"><div class="t">기출</div><div class="s">5개년 복기 중 이 강의 범위</div></span><span class="meta' +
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
    h += "</div>";
    app.innerHTML = h;
  }

  /* ---------- 화면: 문제 풀이 ---------- */
  /* 진행 위치 저장: 세트별로 문항 순서, 보기 순서, 고른 답, 현재 위치를 남긴다 */
  function persist() {
    var s = session;
    if (!s || s.done) return;
    store.prog[s.key] = {
      t: s.title, nb: s.noBest ? 1 : 0, i: s.i,
      it: s.items.map(function (x) { return [x.q.id, x.order, x.picked, x.ok, x.shown ? 1 : 0]; })
    };
    save();
  }
  function restore(key, set) {
    var p = store.prog[key];
    if (!p || !p.it || !p.it.length) return null;
    var map = {}, items = [];
    allItems().forEach(function (q) { map[q.id] = q; });
    for (var k = 0; k < p.it.length; k++) {
      var r = p.it[k], q = map[r[0]];
      if (!q || (q.c && (!r[1] || r[1].length !== q.c.length)) || (!q.c && r[1])) return null;
      items.push({ q: q, order: r[1], picked: r[2], ok: r[3], shown: !!r[4] });
    }
    return { key: key, title: p.t || set.title, back: set.back, noBest: !!p.nb, items: items, i: Math.min(p.i || 0, items.length - 1), done: false };
  }

  function startQuiz(key, onlyItems, fresh) {
    var set = getSet(key);
    if (!set) { location.hash = "#/"; return false; }
    if (!onlyItems && !fresh) {
      var resumed = restore(key, set);
      if (resumed) { session = resumed; return true; }
    }
    delete store.prog[key];
    if (!set.items.length) { save(); location.hash = "#/"; return false; }
    var items = onlyItems || set.items;
    session = {
      key: key, title: set.title, back: set.back, noBest: set.noBest || !!onlyItems,
      items: items.map(function (q) {
        var order = q.c ? q.c.map(function (_, i) { return i; }) : null;
        if (order && q.mix) order = shuffle(order);
        return { q: q, order: order, picked: null, ok: null, shown: false };
      }),
      i: 0, done: false
    };
    return true;
  }

  function viewQuiz() {
    var s = session;
    if (s.done) return viewResult();
    var it = s.items[s.i], q = it.q, n = s.items.length;
    var answered = it.ok !== null;
    var h = '<div class="top"><a class="back" href="' + s.back + '">‹ 나가기</a><span class="count"><button class="restart" data-act="restart">처음부터</button>' + (s.i + 1) + " / " + n + "</span></div>" +
      '<div class="bar"><i style="width:' + ((s.i + (answered ? 1 : 0)) / n * 100) + '%"></i></div>';
    var meta = [s.title];
    if (q.label) meta = [q.label];
    h += '<div class="qmeta">' + esc(meta.join(" · ")) + (q.unsure ? '<span class="tag">정답 불확실</span>' : "") + (q.c ? "" : '<span class="tag g">서술형</span>') + "</div>";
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
        h += '<div class="exp"><div class="verdict ' + (it.ok ? "ok" : "no") + '">' + (it.ok ? "정답" : "오답") + "</div>" + fmt(q.e) + cautions(q) + "</div>" +
          '<div class="actions"><button class="btn" data-act="next">' + (s.i + 1 < n ? "다음 문제" : "결과 보기") + "</button></div>";
      }
    } else {
      if (!it.shown) {
        h += '<div class="actions"><button class="btn" data-act="show">답 보기</button></div>';
      } else {
        h += '<div class="exp"><div class="ans">' + fmt(q.ans) + "</div>" + fmt(q.e) + cautions(q) + "</div>";
        if (!answered) {
          h += '<div class="actions"><button class="btn ghost" data-act="self" data-ok="0">몰랐어요</button><button class="btn" data-act="self" data-ok="1">알고 있었어요</button></div>';
        } else {
          h += '<div class="actions"><button class="btn" data-act="next">' + (s.i + 1 < n ? "다음 문제" : "결과 보기") + "</button></div>";
        }
      }
    }
    app.innerHTML = h;
    window.scrollTo(0, 0);
  }
  function cautions(q) {
    var h = "";
    if (q.unsure) h += '<div class="caution">정답 불확실: ' + fmt(q.unsure) + "</div>";
    if (q.note) h += '<div class="caution">' + fmt(q.note) + "</div>";
    return h;
  }

  function mark(it, ok) {
    it.ok = ok;
    if (ok) delete store.wrong[it.q.id]; else store.wrong[it.q.id] = 1;
    persist();
  }

  function finish() {
    var s = session;
    s.done = true;
    delete store.prog[s.key];
    save();
    var score = s.items.filter(function (x) { return x.ok; }).length;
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
    var h = '<div class="top"><a class="back" href="' + s.back + '">‹ 돌아가기</a></div>' +
      '<span class="eyebrow">' + esc(s.title) + '</span><div class="score">' + score + " <small>/ " + n + "</small></div>" +
      '<p class="lead">' + (wrong.length ? "틀린 " + wrong.length + "문항은 오답 노트에 담았습니다." : "모두 맞혔습니다.") + "</p>" +
      '<div class="actions">' + (wrong.length ? '<button class="btn" data-act="retry-wrong">틀린 문제만 다시</button>' : "") +
      '<button class="btn ghost" data-act="retry">처음부터 다시</button><a class="btn ghost" href="' + s.back + '">돌아가기</a></div>';
    if (wrong.length) {
      h += "<h2>틀린 문제</h2><div class=\"panel review\">";
      wrong.forEach(function (it) {
        var q = it.q;
        h += '<div class="item"><div class="rq">' + fmt(q.q) + '</div><div class="ra"><b>' + fmt(q.c ? q.c[q.a] : q.ans) + '</b></div><div class="re">' + fmt(q.e) + "</div></div>";
      });
      h += "</div>";
    }
    app.innerHTML = h;
    window.scrollTo(0, 0);
  }

  /* ---------- 이벤트 ---------- */
  app.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act"), s = session, it = s && s.items[s.i];
    if (act === "pick" && it && it.ok === null) {
      it.picked = +el.getAttribute("data-i");
      mark(it, it.picked === it.q.a);
      viewQuiz();
      var ex = app.querySelector(".exp");
      if (ex && ex.getBoundingClientRect().bottom > window.innerHeight) ex.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (act === "show" && it) {
      it.shown = true; persist(); viewQuiz();
    } else if (act === "self" && it) {
      mark(it, el.getAttribute("data-ok") === "1"); next();
    } else if (act === "next") {
      next();
    } else if (act === "restart") {
      if (confirm("이 세트를 처음부터 다시 풀까요? 지금까지의 진행 위치는 지워집니다.") && startQuiz(s.key, null, true)) viewQuiz();
    } else if (act === "retry") {
      if (startQuiz(s.key, null, true)) viewQuiz();
    } else if (act === "retry-wrong") {
      var qs = s.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.q; });
      if (startQuiz(s.key, qs)) { session.title = s.title; viewQuiz(); }
    } else if (act === "reset") {
      if (confirm("이 기기에 저장된 풀이 기록과 오답 노트를 모두 지울까요?")) { store = { best: {}, wrong: {}, prog: {} }; save(); route(); }
    }
  });
  function next() {
    var s = session;
    if (s.i + 1 < s.items.length) { s.i++; persist(); viewQuiz(); } else { finish(); viewResult(); }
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
    var h = location.hash || "#/", m;
    if ((m = /^#\/l\/(w\d\d)$/.exec(h))) { session = null; viewLecture(m[1]); window.scrollTo(0, 0); return; }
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
  var files = LECS.map(function (l) { return l.id; }).concat(LECS.map(function (l) { return l.id + "x"; }), YEARS.map(function (y) { return "past" + y; }));
  var left = files.length;
  files.forEach(function (f) {
    var s = document.createElement("script");
    s.src = "data/" + f + ".js?v=" + VERSION;
    s.onload = s.onerror = function () { if (--left === 0) route(); };
    document.head.appendChild(s);
  });
})();
