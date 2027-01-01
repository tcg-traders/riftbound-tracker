/* Price Check: five "which card costs more?" questions, the same for everyone each day, with a streak. Nothing is staked or won. */
(function () {
  var R = window.RB, ROUNDS = 5, free = null;
  function esc(s) { return R.esc(s); }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function today() { return R.DATES[R.DATES.length - 1]; }
  function number() { return Math.round((Date.parse(today()) - Date.parse("2026-12-31")) / 864e5); }
  function pool() { return R.CARDS.filter(function (c) { return c.p >= 2 && c.img && !c.token && !c.soon && c.t !== "Rune"; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }); }
  function pair(r, P, gap) { // the closer the prices, the harder the question
    for (var i = 0; i < 400; i++) { var a = P[Math.floor(r() * P.length)], b = P[Math.floor(r() * P.length)], q = Math.max(a.p, b.p) / Math.min(a.p, b.p); if (a.base !== b.base && q >= gap[0] && q <= gap[1]) return [a, b]; }
    return [P[0], P[P.length - 1]];
  }
  var GAPS = [[4, 12], [2.5, 6], [1.8, 3.5], [1.4, 2.2], [1.15, 1.5]];
  function puzzle() { var r = rng(number() * 7919 + 17), P = pool(), used = {}; return GAPS.map(function (g) { var p; do { p = pair(r, P, g); } while (used[p[0].id] || used[p[1].id]); used[p[0].id] = used[p[1].id] = 1; return p; }); }
  function load() { try { return JSON.parse(localStorage.getItem("daily")) || {}; } catch (e) { return {}; } }
  function store(s) { try { localStorage.setItem("daily", JSON.stringify(s)); } catch (e) { /* plays fine, just forgets */ } }
  var mem = null;
  function state() { var s = mem || load(); if (s.day !== today()) s = { day: today(), got: [], last: s.got && s.got.length === ROUNDS ? s.day : s.last, streak: s.streak || 0, best: s.best || 0, played: s.played || 0, score: s.score || 0, free: s.free || 0 }; if (!Array.isArray(s.got)) s.got = []; mem = s; return s; }
  function live() { var s = state(), prev = R.DATES[R.DATES.length - 2]; return s.got.length === ROUNDS || s.last === prev ? s.streak : 0; }
  function squares(g) { return g.map(function (x) { return x ? "🟩" : "🟥"; }).join(""); }

  function choice(c, side, shown, right) { return '<button class="pick' + (shown ? (right ? " win" : " lose") : "") + '" data-rb="daily.' + side + '"' + (shown ? " disabled" : "") + ">" + R.art(c) + '<span class="nm">' + esc(c.n) + '</span><span class="meta">' + esc(c.s) + '</span><strong>' + (shown ? R.money(c.p) : "?") + "</strong></button>"; }
  function ask(p, shown, top) { return '<div class="ptop">' + top + "</div><h2>Which card costs more today?</h2><div class=\"picks\">" + choice(p[0], "a", shown, p[0].p > p[1].p) + choice(p[1], "b", shown, p[1].p > p[0].p) + "</div>"; }
  var reveal = null; // the answer being shown: { p, ok, free }
  function page() {
    var s = state(), P = puzzle(), i = s.got.length, h = '<h1 class="title">Price Check <span class="meta">#' + number() + "</span></h1>";
    var dots = '<span class="dots">' + P.map(function (_, k) { return '<i class="' + (k < s.got.length ? (s.got[k] ? "y" : "x") : k === i ? "now" : "") + '"></i>'; }).join("") + "</span>";
    if (reveal) h += '<section class="card game">' + ask(reveal.p, true, reveal.free ? "<span>Endless</span><span>Score " + free.n + "</span>" : dots) + '<p class="verdict" role="status">' + (reveal.ok ? "Right!" : "Not this time.") + '</p><div class="acts mid"><button class="cta" data-rb="daily.next">' + (reveal.free && !reveal.ok ? "See your score" : !reveal.free && i === ROUNDS ? "See your result" : "Next") + "</button>" + R.buy((reveal.p[0].p > reveal.p[1].p ? reveal.p[0] : reveal.p[1]).u, "plain", "View on TCGplayer", "") + "</div></section>";
    else if (free && !free.over) h += '<section class="card game">' + ask(free.p, false, "<span>Endless</span><span>Score " + free.n + " · best " + s.free + "</span>") + "</section>";
    else if (i < ROUNDS) h += '<section class="card game">' + ask(P[i], false, dots + "<span>" + (live() ? "Streak " + live() : "New every day") + "</span>") + "</section>";
    else {
      var n = s.got.filter(Boolean).length; h += '<section class="card game done"><p class="squares" aria-label="' + n + ' of 5 right">' + squares(s.got) + '</p><div class="big">' + n + "/5</div><p>" + ["Tough one. Tomorrow’s is new.", "One is a start.", "Not bad.", "Solid eye for prices.", "So close to perfect.", "Perfect. You know this market."][n] + "</p>" + (free && free.over ? '<p class="verdict">Endless score: ' + free.n + (free.n && free.n >= s.free ? ", your best yet" : "") + "</p>" : "") +
        '<dl class="stats">' + R.stat("Streak", s.streak) + R.stat("Best streak", s.best) + R.stat("Days played", s.played) + R.stat("Right overall", Math.round(s.score / (s.played * ROUNDS) * 100) + "%") + '</dl><div class="acts mid"><button class="cta" data-rb="daily.share">Share result</button><button class="starbig" data-rb="daily.free">Play endless</button></div><p class="meta">A new Price Check arrives with each day’s prices.</p></section>' + R.head("Today’s cards") + '<div class="grid">' + [].concat.apply([], P).map(function (c) { return R.tile(c); }).join("") + "</div>";
    }
    return { title: "Price Check", tab: "home", html: h };
  }
  function answer(side) {
    var s = state(), p = free && !free.over ? free.p : puzzle()[s.got.length], ok = side === "a" ? p[0].p > p[1].p : p[1].p > p[0].p; if (!p || reveal) return;
    if (free && !free.over) { if (ok) { free.n++; if (free.n > s.free) s.free = free.n; } }
    else { s.got.push(ok ? 1 : 0); if (s.got.length === ROUNDS) { s.streak = s.last === R.DATES[R.DATES.length - 2] ? s.streak + 1 : 1; s.best = Math.max(s.best, s.streak); s.played++; s.score += s.got.filter(Boolean).length; } }
    reveal = { p: p, ok: ok, free: !!(free && !free.over) }; store(s); R.route(true);
  }
  function deal() { var P = pool(), g = Math.max(1.15, 3 - free.n * 0.12); free.p = pair(Math.random, P, [g, g * 2.2]); }
  R.acts.daily = function (a, b) {
    if (a === "a" || a === "b") answer(a);
    else if (a === "next") { if (reveal.free) { if (reveal.ok) deal(); else free.over = true; } reveal = null; R.route(true); window.scrollTo(0, 0); }
    else if (a === "free") { free = { n: 0 }; deal(); reveal = null; R.route(true); window.scrollTo(0, 0); }
    else if (a === "share") {
      var s = state(), t = "Riftbound Price Check #" + number() + " " + s.got.filter(Boolean).length + "/5\n" + squares(s.got) + (s.streak > 1 ? "\nStreak: " + s.streak : "") + "\n" + location.origin + R.ROOT + "#/daily";
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) navigator.share({ text: t }).catch(function () { /* closed */ });
      else (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { R.flash(b, "Copied"); }, function () { R.flash(b, "Copying is blocked"); });
    }
  };
  R.pages.daily = function (p, qs, keep) { if (!keep) { reveal = null; free = null; } return page(); };
  R.dailyCard = function () {
    var s = state(), P = puzzle(), i = s.got.length, done = i === ROUNDS, q = P[Math.min(i, ROUNDS - 1)];
    return '<a class="feature dailyf" href="' + R.ROOT + '#/daily"><b>Price Check #' + number() + "</b><span>" + (done ? squares(s.got) + " Come back tomorrow for a new one." : "Which costs more? Five quick questions, new every day.") + '</span><span class="fan">' + R.art(q[0]) + R.art(q[1]) + "</span><em>" + (done ? "See your result" : i ? "Keep going" : "Play today’s") + "</em>" + (live() > 1 ? '<i class="streak">' + live() + "-day streak</i>" : "") + "</a>";
  };
  R.dailyTest = { puzzle: puzzle, number: number };
})();
