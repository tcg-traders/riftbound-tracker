/* Set checklists (your collection, set by set) and the trade checker. */
(function () {
  var R = window.RB, S = { show: "all", special: false, goal: 1, shown: 120 }, T = null, Q = { a: "", b: "" };
  function esc(s) { return R.esc(s); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function mass(o) { return "https://www.tcgplayer.com/massentry?productline=" + encodeURIComponent("Riftbound: League of Legends Trading Card Game") + "&c=" + encodeURIComponent(Object.keys(o).map(function (id) { return o[id] + "-" + id.split(":")[0]; }).join("||")); }

  /* ---------- collection: one saved index that the checklists fill in ---------- */
  function rec() { var id = get("collection"), r = id && Indexes.get(id); return r && /(^|&)c=/.test(r.q) ? r : Indexes.all().filter(function (x) { var p = new URLSearchParams(x.q); return p.get("c") && /^my collection$/i.test(p.get("title") || ""); })[0] || null; }
  function cards() { var r = rec(); return r ? Indexes.decode(new URLSearchParams(r.q).get("c")) : {}; }
  function setCards(o) {
    var r = rec(), p = new URLSearchParams(r ? r.q : ""); if (!p.get("title")) p.set("title", "My collection");
    if (!Object.keys(o).length) { if (r) Indexes.remove(r.id); return true; }
    p.set("c", Indexes.encode(o)); var out = Indexes.put(r ? { id: r.id, q: p.toString() } : { q: p.toString() }); if (typeof out === "string") return false;
    if (get("collection") !== out.id) { put("collection", out.id); if (!get("owned")) put("owned", out.id); } return true;
  }
  /* one line per printed card: a plain and a foil copy of the same card count as the same line */
  function lines(set, special) {
    var by = {}, out = []; R.CARDS.forEach(function (c) { if (c.s !== set || c.token) return; var k = c.id.split(":")[0]; (by[k] = by[k] || []).push(c); });
    Object.keys(by).forEach(function (k) { var c = by[k].sort(function (a, b) { return a.p - b.p; })[0], m = /^(\d+)([a-z*]?)\/(\d+)$/.exec(c.no || ""), main = m ? !m[2] && +m[1] <= +m[3] && c.r !== "Showcase" : c.r !== "Showcase"; if (main || special) out.push({ c: c, ids: by[k].map(function (x) { return x.id; }), n: m ? +m[1] + (m[2] ? 0.5 : 0) : 9999, main: main }); });
    return out.sort(function (a, b) { return a.n - b.n || a.c.n.localeCompare(b.c.n); });
  }
  function need(l) { return /^(Legend|Battlefield|Rune)/.test(l.c.t) ? 1 : S.goal; }
  function have(l, o) { return l.ids.reduce(function (a, id) { return a + (o[id] || 0); }, 0); }
  function tally(ls, o) { var t = { done: 0, all: 0, cost: 0, buy: {} }; ls.forEach(function (l) { var n = need(l), h = Math.min(n, have(l, o)); t.all += n; t.done += h; if (h < n) { t.cost += l.c.p * (n - h); t.buy[l.c.id] = n - h; } }); return t; }
  function bar(t) { return '<span class="prog" role="img" aria-label="' + Math.round(t.done / (t.all || 1) * 100) + '% complete"><i style="width:' + (t.done / (t.all || 1) * 100).toFixed(1) + '%"></i></span>'; }
  function home() {
    var o = cards(), r = rec(), ids = Object.keys(o).filter(function (k) { return R.BY[k]; }), worth = ids.reduce(function (a, k) { return a + R.BY[k].p * o[k]; }, 0), total = ids.reduce(function (a, k) { return a + o[k]; }, 0);
    return { title: "Set checklists", tab: "my", html: '<a class="back" href="' + R.ROOT + '#/my">‹ My cards</a><h1 class="title">Set checklists</h1><p>Tick off the cards you own. See how close you are to finishing each set, and what the rest costs today.</p>' +
      (r ? '<dl class="stats card">' + R.stat("Cards owned", total.toLocaleString("en-US")) + R.stat("Worth today", R.money(worth)) + R.stat("Chart", '<a href="' + R.ROOT + "#/my/" + r.id + '">Open my collection</a>') + "</dl>" : "") +
      '<div class="sets">' + R.SETS.map(function (s) { return [s, tally(lines(s), o), / Cards$|Bundle/.test(s)]; }).sort(function (a, b) { return a[2] - b[2]; }).map(function (x) { var s = x[0], t = x[1]; return t.all ? '<a class="way" href="' + R.ROOT + "#/checklist/" + encodeURIComponent(s) + '"><b>' + esc(s) + "</b>" + bar(t) + "<span>" + t.done + " of " + t.all + (t.done === t.all ? ". Complete!" : ". " + R.money(t.cost) + " to finish") + "</span></a>" : ""; }).join("") + '</div><p class="meta">Counts one copy of each card in the main set, without special art versions. Saved on this device only.</p>' };
  }
  var cur = null;
  function list(p, qs, keep) {
    if (R.SETS.indexOf(p[1]) < 0) return home();
    if (!keep) S.shown = 120; cur = p[1]; var ls = lines(cur, S.special), o = cards(), t = tally(ls, o), a = ls.filter(function (l) { var ok = have(l, o) >= need(l); return S.show === "all" || (S.show === "need" ? !ok : have(l, o) > 0); });
    var sg = function (k, opts) { return '<div class="seg small" role="group">' + opts.map(function (x) { return '<button data-rb="sets.' + k + '" data-v="' + x[0] + '" aria-pressed="' + (String(S[k]) === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>"; };
    return { title: cur + " checklist", tab: "my", html: '<a class="back" href="' + R.ROOT + '#/checklists">‹ Set checklists</a><h1 class="title">' + esc(cur) + '</h1><section class="card hero"><div class="price"><div><div class="big">' + Math.floor(t.done / (t.all || 1) * 100) + "%<small>" + t.done + " of " + t.all + "</small></div>" + (t.done < t.all ? '<p class="unit"><b>' + R.money(t.cost) + "</b> to finish at today’s prices</p>" : '<p class="unit"><b>Set complete.</b> Nicely done.</p>') + "</div>" + (t.done < t.all ? R.buy(mass(t.buy), "cta", "Buy what’s missing") : "") + "</div>" + bar(t) + "</section>" +
      '<div class="two tight">' + sg("show", [["all", "All"], ["need", "Missing"], ["own", "Owned"]]) + sg("goal", [["1", "1 of each"], ["3", "Playset (3)"]]) + '</div><label class="check"><input type="checkbox" id="spec"' + (S.special ? " checked" : "") + "> Include special art versions</label>" + '<p class="meta" id="dmsg" role="status">Tap a card to add a copy.</p>' +
      '<div class="grid small ticks">' + a.slice(0, S.shown).map(function (l) { var h = have(l, o), id = l.ids.filter(function (x) { return o[x]; })[0] || l.c.id; return '<div class="tile' + (h >= need(l) ? " got" : h ? " part" : "") + '"><button class="add" data-rb="sets.plus" data-id="' + esc(l.c.id) + '" aria-label="' + esc("Add " + l.c.n + ", you have " + h) + '">' + R.art(l.c) + (h ? '<span class="n">' + h + "</span>" : "") + '</button><span class="nm"><a href="' + R.cardHref(l.c) + '">' + esc(l.c.base) + '</a></span><span class="line"><b>' + R.money(l.c.p) + "</b>" + (h ? '<button class="minus" data-rb="sets.less" data-id="' + esc(id) + '" aria-label="' + esc("Remove one " + l.c.n) + '">−</button>' : "") + "</span></div>"; }).join("") + "</div>" + (a.length ? "" : '<div class="card empty">Nothing here.</div>') + (a.length > S.shown ? '<button class="more" id="more">Show more (' + (a.length - S.shown) + " left)</button>" : "") };
  }
  R.pages.checklists = home; R.pages.checklist = list;
  R.acts.sets = function (a, b) {
    if (a === "show") S.show = b.dataset.v; else if (a === "goal") S.goal = +b.dataset.v;
    else {
      var o = cards(), id = b.dataset.id; if (a === "plus") { if (!o[id] && Object.keys(o).length >= Indexes.CARDS_MAX) { R.$("#dmsg").textContent = "Your collection is full."; return; } o[id] = Math.min(Indexes.QTY_MAX, (o[id] || 0) + 1); } else if (--o[id] < 1) delete o[id];
      if (!setCards(o)) { R.$("#dmsg").textContent = "This couldn’t be saved. You may have 30 indexes already, or your browser is blocking storage."; return; }
    }
    R.route(true); if (b.dataset.id) { var f = R.$('[data-rb="sets.plus"][data-id="' + b.dataset.id + '"]'); if (f) f.focus({ preventScroll: true }); }
  };

  /* ---------- trade checker ---------- */
  function load() { if (T) return; var p = new URLSearchParams(get("trade") || ""); T = { a: ok(Indexes.decode(p.get("a"))), b: ok(Indexes.decode(p.get("b"))) }; }
  function ok(o) { Object.keys(o).forEach(function (k) { if (!R.BY[k]) delete o[k]; }); return o; }
  function text() { var p = new URLSearchParams(); ["a", "b"].forEach(function (k) { if (Object.keys(T[k]).length) p.set(k, Indexes.encode(T[k])); }); return p.toString(); }
  function sum(o) { return Object.keys(o).reduce(function (a, k) { return a + R.BY[k].p * o[k]; }, 0); }
  function side(k, name) {
    return '<section class="card hero"><div class="shead"><h2>' + name + '</h2><b class="tot" id="tt' + k + '"></b></div><input type="search" id="tq' + k + '" placeholder="Add a card" aria-label="' + esc("Add a card to " + name) + '" autocomplete="off" value="' + esc(Q[k]) + '"><div id="tf' + k + '"></div><div id="tl' + k + '"></div></section>';
  }
  function trade(p, qs, keep) {
    var q = new URLSearchParams(qs); if (!keep && (q.get("a") || q.get("b"))) { T = { a: ok(Indexes.decode(q.get("a"))), b: ok(Indexes.decode(q.get("b"))) }; } else load(); if (!keep) Q = { a: "", b: "" };
    return { title: "Trade checker", tab: "my", html: '<h1 class="title">Trade checker</h1><p>Add the cards on each side to see whether the trade is even.</p><section class="card hero verdictbox" id="tv" role="status"></section><div class="two tight trade">' + side("a", "You give") + side("b", "You get") + '</div><div class="acts wrapacts"><button class="starbig" data-rb="trade.swap">Swap sides</button><button class="starbig" data-rb="trade.link">Copy link</button><button class="plain" data-rb="trade.clear">Start over</button></div><p class="meta">Uses TCGplayer market prices for near mint cards. Agree on a fair price together for worn or graded cards.</p>' };
  }
  function paint() {
    if (!R.$("#tv")) return; put("trade", text()); var a = sum(T.a), b = sum(T.b), d = b - a, top = Math.max(a, b);
    R.$("#tv").innerHTML = !top ? '<p class="meta">Your result will appear here.</p>' : !a || !b ? '<p class="verdict">Add cards to ' + (a ? "the other side" : "your side") + ".</p>" : Math.abs(d) / top <= 0.05 ? '<div class="big">Even trade</div><p class="unit">Within ' + R.money(Math.abs(d)) + " of each other.</p>" : '<div class="big">' + (d > 0 ? "You gain " : "You give ") + R.money(Math.abs(d)) + (d > 0 ? "" : " more") + '</div><p class="unit">' + (d > 0 ? "You could add " : "Ask for ") + R.money(Math.abs(d)) + (d > 0 ? " to make it even." : " more in cards or cash to make it even.") + "</p>";
    ["a", "b"].forEach(function (k) {
      R.$("#tt" + k).textContent = R.money(sum(T[k]));
      R.$("#tl" + k).innerHTML = Object.keys(T[k]).map(function (id) { var c = R.BY[id]; return '<div class="row slim">' + R.thumb(c) + '<span class="grow"><span class="nm">' + esc(c.n) + '</span><span class="meta">' + R.money(c.p) + " · " + esc(c.s) + '</span></span><span class="qty"><button data-rb="trade.less' + k + '" data-id="' + esc(id) + '" aria-label="' + esc("One fewer " + c.n) + '">−</button><b>' + T[k][id] + '</b><button data-rb="trade.plus' + k + '" data-id="' + esc(id) + '" aria-label="' + esc("One more " + c.n) + '">+</button></span></div>'; }).join("");
      var q = Q[k].trim(), f = q.length < 2 ? [] : R.find(q).filter(function (c) { return !c.token; }).sort(function (x, y) { var l = q.toLowerCase(); return (y.n.toLowerCase().indexOf(l) === 0) - (x.n.toLowerCase().indexOf(l) === 0) || y.p - x.p; }).slice(0, 6);
      R.$("#tf" + k).innerHTML = f.length ? '<div class="found">' + f.map(function (c) { return '<button data-rb="trade.add' + k + '" data-id="' + esc(c.id) + '">' + R.thumb(c) + '<span class="grow"><b>' + esc(c.n) + '</b><span class="meta">' + esc(c.s) + "</span></span><b>" + R.money(c.p) + "</b></button>"; }).join("") + "</div>" : q.length > 1 ? '<p class="meta">No cards match.</p>' : "";
    });
  }
  R.pages.trade = trade;
  R.acts.trade = function (a, b) {
    var m = /^(add|plus|less)([ab])$/.exec(a), id = b.dataset.id;
    if (m) { var o = T[m[2]]; if (m[1] === "less") { if (--o[id] < 1) delete o[id]; } else o[id] = Math.min(99, (o[id] || 0) + 1); if (m[1] === "add") { Q[m[2]] = ""; var i = R.$("#tq" + m[2]); i.value = ""; i.focus(); } }
    else if (a === "swap") T = { a: T.b, b: T.a }; else if (a === "clear") T = { a: {}, b: {} };
    else if (a === "link") { (navigator.clipboard ? navigator.clipboard.writeText(location.origin + R.ROOT + "#/trade?" + text()) : Promise.reject()).then(function () { R.flash(b, "Link copied"); }, function () { R.flash(b, "Copying is blocked"); }); return; }
    paint(); if (m && m[1] !== "add") { var f = R.$('[data-rb="trade.' + a + '"][data-id="' + id + '"]'); if (f) f.focus(); }
  };
  /* join the page hooks the deck builder already uses */
  var after = R.after, more = R.more, input = R.input, change = R.change;
  R.after = function (v) { after(v); if (v === "trade") paint(); };
  R.more = function () { if (R.$(".ticks")) { S.shown += 120; R.route(true); return true; } return more(); };
  R.input = function (t) { if (t.id === "tqa" || t.id === "tqb") { Q[t.id.slice(2)] = t.value; paint(); } else input(t); };
  R.change = function (t) { if (t.id === "spec") { S.special = t.checked; R.route(true); return true; } return /^tq/.test(t.id) || change(t); };
  R.toolTest = { lines: lines, tally: tally };
})();
