/* Deck builder: pick a legend, add cards, see the price, and buy the list. Decks are query strings like indexes:
   title, c = every card with copies, s = sideboard. What a card is (legend, rune, battlefield, main) comes from its type. */
(function () {
  var R = window.RB, MAXD = 30, D = null, F = { q: "", dom: [], type: "", cost: "", shown: 24, tab: "cards" };
  var esc = function (s) { return R.esc(s); }, money = function (n) { return R.money(n); };

  /* ---------- saved on this device ---------- */
  function all() { try { var a = JSON.parse(localStorage.getItem("decks") || "[]"); return (Array.isArray(a) ? a : []).filter(function (d) { return d && /^[a-z0-9]{4,12}$/.test(d.id) && typeof d.q === "string"; }); } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem("decks", JSON.stringify(list)); return true; } catch (e) { return false; } }

  /* ---------- what a deck is ---------- */
  function read(q) {
    var p = new URLSearchParams(q), d = { title: (p.get("title") || "").slice(0, 60), c: {}, s: {} };
    [["c", "c"], ["s", "s"]].forEach(function (k) { var g = Indexes.decode(p.get(k[0])); Object.keys(g).forEach(function (id) { if (R.BY[id] && !R.BY[id].sealed) d[k[1]][id] = Math.min(60, g[id]); }); });
    return d;
  }
  function write(d) { var p = new URLSearchParams(); if (d.title) p.set("title", d.title); if (Object.keys(d.c).length) p.set("c", Indexes.encode(d.c)); if (Object.keys(d.s).length) p.set("s", Indexes.encode(d.s)); return p.toString(); }
  function kind(c) { return /^Legend/.test(c.t) ? "legend" : /^Rune/.test(c.t) ? "rune" : /^Battlefield/.test(c.t) ? "field" : "main"; }
  function part(d, k) { return Object.keys(d.c).map(function (id) { return R.BY[id]; }).filter(function (c) { return kind(c) === k; }).sort(function (a, b) { return (a.e == null ? 99 : a.e) - (b.e == null ? 99 : b.e) || a.n.localeCompare(b.n); }); }
  function count(o, list) { return list.reduce(function (a, c) { return a + o[c.id]; }, 0); }
  function cost(d) { var t = 0; [d.c, d.s].forEach(function (o) { Object.keys(o).forEach(function (id) { t += R.BY[id].p * o[id]; }); }); return t; }
  function legend(d) { return part(d, "legend")[0]; }
  function champOf(l) { return l ? l.g.filter(function (g) { return l.base.toLowerCase().indexOf(g.toLowerCase()) >= 0; })[0] || l.ch || l.g[0] || "" : ""; }
  function fits(c, l) { return !l || c.d.every(function (x) { return l.d.indexOf(x) >= 0; }); }
  function cheapest(c) { return (R.BASES[c.base] || [c]).filter(function (x) { return kind(x) === kind(c) && !x.token && !x.soon; }).sort(function (a, b) { return a.p - b.p; })[0] || c; }
  function byName(d) { var n = {}; [d.c, d.s].forEach(function (o) { Object.keys(o).forEach(function (id) { var b = R.BY[id].base; n[b] = (n[b] || 0) + o[id]; }); }); return n; }

  /* Construction rules for tournament play: 1 legend, 40 main deck cards including a matching champion, 12 runes, 3 different battlefields */
  function check(d) {
    var l = legend(d), main = part(d, "main"), n = count(d.c, main), runes = count(d.c, part(d, "rune")), fields = part(d, "field"), f = count(d.c, fields), side = Object.keys(d.s).reduce(function (a, k) { return a + d.s[k]; }, 0), names = byName(d), who = champOf(l);
    var champ = l && main.some(function (c) { return /^Champion Unit/.test(c.t) && c.g.indexOf(who) >= 0; });
    var sig = main.concat(Object.keys(d.s).map(function (k) { return R.BY[k]; })).filter(function (c) { return /^Signature/.test(c.t); }), sn = sig.reduce(function (a, c) { return a + (d.c[c.id] || 0) + (d.s[c.id] || 0); }, 0);
    var over = Object.keys(names).filter(function (b) { return names[b] > 3 && !/ Rune$/.test(b) && (R.BASES[b] || []).some(function (c) { return kind(c) === "main"; }); });
    var off = l ? main.concat(part(d, "rune"), Object.keys(d.s).map(function (k) { return R.BY[k]; })).filter(function (c) { return !fits(c, l); }) : [];
    var out = [[count(d.c, part(d, "legend")) === 1, l ? "Legend" : "Choose a legend"], [n === 40, "Main deck " + n + "/40"], [!!champ, champ ? "Champion" : "Needs a " + (who || "matching") + " champion unit"], [runes === 12, "Runes " + runes + "/12"], [f === 3 && fields.length === new Set(fields.map(function (c) { return c.base; })).size && fields.length === 3, "Battlefields " + f + "/3"]];
    if (over.length) out.push([false, "More than 3 copies: " + over.slice(0, 3).join(", ")]);
    if (off.length) out.push([false, "Outside your domains: " + off.slice(0, 3).map(function (c) { return c.base; }).join(", ")]);
    if (sn > 3) out.push([false, "More than 3 signature cards"]);
    else if (sig.some(function (c) { return who && c.g.indexOf(who) < 0; })) out.push([false, "A signature card doesn’t match your legend"]);
    if (side) out.push([side === 8, "Sideboard " + side + "/8"]);
    return out;
  }
  function massLink(o) { // TCGplayer's Mass Entry reads quantity-productnumber pairs
    return "https://www.tcgplayer.com/massentry?productline=" + encodeURIComponent("Riftbound: League of Legends Trading Card Game") + "&c=" + encodeURIComponent(Object.keys(o).map(function (id) { return o[id] + "-" + id.split(":")[0]; }).join("||"));
  }
  function everything(d) { var o = Object.assign({}, d.c); Object.keys(d.s).forEach(function (k) { o[k] = (o[k] || 0) + d.s[k]; }); return o; }
  function owned() { // copies by card name across one saved collection index
    var id = localStorageGet("owned"), r = id && Indexes.get(id), got = {}; if (!r) return null;
    var f = R.customFund(r.q); if (!f.list) return null; f.cards.forEach(function (c, i) { got[c.base] = (got[c.base] || 0) + f.qty[i]; }); return got;
  }
  function localStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function missing(d, own) { var left = Object.assign({}, own), out = {}, e = everything(d); Object.keys(e).forEach(function (id) { var b = R.BY[id].base, have = Math.min(left[b] || 0, e[id]); if (have) left[b] -= have; if (e[id] > have) out[id] = e[id] - have; }); return out; }
  function asText(d) {
    var l = function (list, o) { return list.map(function (c) { return o[c.id] + " " + c.base; }).join("\n"); }, out = [];
    [["Legend", "legend"], ["Main Deck", "main"], ["Battlefields", "field"], ["Runes", "rune"]].forEach(function (x) { var a = part(d, x[1]); if (a.length) out.push(x[0] + ":\n" + l(a, d.c)); });
    var s = Object.keys(d.s).map(function (k) { return R.BY[k]; }); if (s.length) out.push("Sideboard:\n" + l(s, d.s)); return out.join("\n\n");
  }

  /* ---------- lists of decks ---------- */
  function cover(d) { var l = legend(d); return l ? R.art(l) : '<span class="art"></span>'; }
  function home() {
    var mine = all(), legs = {}, L;
    R.CARDS.forEach(function (c) { if (kind(c) === "legend" && !c.soon && (!legs[c.base] || c.p < legs[c.base].p)) legs[c.base] = c; });
    L = Object.keys(legs).sort().map(function (k) { return legs[k]; }).filter(function (c) { return F.dom.every(function (x) { return c.d.indexOf(x) >= 0; }); });
    return { title: "Deck builder", tab: "decks", html: '<h1 class="title">Deck builder</h1><p>Choose a legend, add cards, and see what the deck costs today. Buy the whole list on TCGplayer, or only what you’re missing.</p>' +
      (mine.length ? R.head("Your decks") + '<div class="decks">' + mine.map(function (r) { var d = read(r.q), l = legend(d), ok = check(d).every(function (x) { return x[0]; }); return '<a class="deck" href="' + R.ROOT + "#/deck/" + r.id + '">' + cover(d) + "<span><b>" + esc(d.title || "My deck") + '</b><span class="meta">' + (l ? esc(l.base) : "No legend yet") + "</span><span>" + money(cost(d)) + (ok ? ' <span class="tag">Complete</span>' : "") + "</span></span></a>"; }).join("") + '</div><p class="meta">Saved on this device only.</p>' : "") +
      '<details class="card pad"' + (mine.length ? "" : "") + '><summary>Paste a decklist</summary><p class="meta">One card per line, like “3 Irelia, Fervent”.</p><textarea id="dpaste" aria-label="Decklist"></textarea><button class="more" data-rb="decks.paste">Price this deck</button><p class="meta" id="dmsg" role="status"></p></details>' +
      R.head("Start with a legend") + '<div data-own-dom="1" id="ldom">' + R.domChips(F.dom) + '</div><div class="grid legends">' + L.map(function (c) { return '<button class="tile" data-rb="decks.legend" data-id="' + esc(c.id) + '">' + R.art(c) + '<span class="nm">' + esc(c.base) + '</span><span class="line"><span>' + R.pips(c) + "</span><b>" + money(c.p) + "</b></span></button>"; }).join("") + "</div>" };
  }

  /* ---------- one deck: editing and viewing ---------- */
  function rows(d, list, o, edit) {
    return list.map(function (c) { return '<div class="dr"><span class="en">' + (c.e != null && kind(c) === "main" ? c.e : "") + '</span><a class="grow" href="' + R.cardHref(c) + '">' + R.pips(c) + esc(c.base) + (c.v ? ' <span class="meta">' + esc(c.v) + "</span>" : "") + '</a><span class="meta">' + money(c.p * o[c.id]) + "</span>" + (edit ? '<span class="qty"><button data-rb="decks.less" data-id="' + esc(c.id) + '" data-in="' + (o === d.s ? "s" : "c") + '" aria-label="' + esc("One fewer " + c.base) + '">−</button><b>' + o[c.id] + '</b><button data-rb="decks.plus" data-id="' + esc(c.id) + '" data-in="' + (o === d.s ? "s" : "c") + '" aria-label="' + esc("One more " + c.base) + '">+</button></span>' : "<b>×" + o[c.id] + "</b>") + "</div>"; }).join("");
  }
  function curve(d) { var b = [0, 0, 0, 0, 0, 0, 0, 0], m; part(d, "main").forEach(function (c) { if (c.e != null) b[Math.min(7, c.e)] += d.c[c.id]; }); m = Math.max.apply(null, b) || 1; return '<div class="curve" role="img" aria-label="Cards by energy cost: ' + b.map(function (v, i) { return (i === 7 ? "7 or more" : i) + ": " + v; }).join(", ") + '">' + b.map(function (v, i) { return "<span><em>" + (v || "") + '</em><i style="height:' + Math.round(v / m * 46) + 'px"></i>' + (i === 7 ? "7+" : i) + "</span>"; }).join("") + "</div>"; }
  function panel(d, edit) {
    var own = owned(), miss = own && missing(d, own), mc = miss && Object.keys(miss).reduce(function (a, k) { return a + R.BY[k].p * miss[k]; }, 0), idx = R.customFund("c=" + Indexes.encode(everything(d))), ch = idx.list ? Core.change(R.levels(idx), R.from()) : { pct: null }, n = Object.keys(everything(d)).length;
    var secs = [["legend", "Legend"], ["main", "Main deck"], ["field", "Battlefields"], ["rune", "Runes"]].map(function (x) { var a = part(d, x[0]); return a.length ? "<h3>" + x[1] + ' <span class="meta">' + count(d.c, a) + "</span></h3>" + rows(d, a, d.c, edit) : ""; }).join("");
    var s = Object.keys(d.s).map(function (k) { return R.BY[k]; }), lists = Indexes.all().filter(function (r) { return /(^|&)c=/.test(r.q); }), cheaper = Object.keys(everything(d)).some(function (id) { return cheapest(R.BY[id]).p < R.BY[id].p - 0.005; });
    return '<div class="price"><div class="big">' + money(cost(d)) + " " + (ch.pct == null ? "" : R.pct(ch.pct) + "<small>" + R.rangeText() + "</small>") + "</div>" + (n ? R.buy(massLink(everything(d)), "cta", "Buy the whole deck") : "") + "</div>" +
      (n && lists.length ? '<label class="vsl">I own the cards in <select id="ownsel"><option value="">none of my indexes</option>' + lists.map(function (r) { return '<option value="' + r.id + '"' + (localStorageGet("owned") === r.id ? " selected" : "") + ">" + esc(R.customFund(r.q).name) + "</option>"; }).join("") + "</select></label>" : "") +
      (miss ? '<p class="verdict">' + (Object.keys(miss).length ? "You still need " + money(mc) + " of cards. " + R.buy(massLink(miss), "plain", "Buy what I’m missing") : "You own every card in this deck.") + "</p>" : "") +
      '<ul class="checks">' + check(d).map(function (x) { return '<li class="' + (x[0] ? "ok" : "no") + '">' + (x[0] ? "✓ " : "○ ") + esc(x[1]) + "</li>"; }).join("") + "</ul>" + (n ? curve(d) : "") + (cheaper && edit ? '<button class="more" data-rb="decks.cheap">Switch to the cheapest versions</button>' : "") + secs + (s.length ? '<h3>Sideboard <span class="meta">' + s.reduce(function (a, c) { return a + d.s[c.id]; }, 0) + "</span></h3>" + rows(d, s, d.s, edit) : "") + (n ? "" : '<p class="empty">Your cards will appear here.</p>');
  }
  function results() {
    var l = legend(D), box = R.$("#dfound"); if (!box) return;
    var best = {}; R.find(F.q).forEach(function (c) { if (c.token || c.soon || kind(c) === "legend") return; if (!fits(c, l) || !F.dom.every(function (x) { return c.d.indexOf(x) >= 0; }) || !R.isType(c, F.type) || (F.cost && (F.cost === "7" ? !(c.e >= 7) : c.e !== +F.cost))) return; if (/^Signature/.test(c.t) && l && c.g.indexOf(champOf(l)) < 0) return; if (!best[c.base] || c.p < best[c.base].p) best[c.base] = c; });
    var who = champOf(l), a = Object.keys(best).map(function (k) { return best[k]; }), names = byName(D), rank = function (c) { return /^Signature/.test(c.t) || (/^Champion/.test(c.t) && c.g.indexOf(who) >= 0) ? 0 : kind(c) === "main" ? 1 : 2; };
    a.sort(function (x, y) { return rank(x) - rank(y) || (x.e == null ? 99 : x.e) - (y.e == null ? 99 : y.e) || x.n.localeCompare(y.n); });
    box.innerHTML = '<p class="meta" role="status">' + a.length + " cards" + (l ? " fit " + esc(l.base) : "") + '</p><div class="grid small">' + a.slice(0, F.shown).map(function (c) { var n = names[c.base] || 0; return '<button class="tile add" data-rb="decks.plus" data-id="' + esc(c.id) + '" data-in="c" aria-label="' + esc("Add " + c.base + ", " + money(c.p) + (n ? ", " + n + " in deck" : "")) + '">' + R.art(c) + (n ? '<span class="n">' + n + "</span>" : "") + '<span class="nm">' + esc(c.base) + '</span><span class="line"><b>' + money(c.p) + "</b></span></button>"; }).join("") + "</div>" + (a.length > F.shown ? '<button class="more" id="more">Show more (' + (a.length - F.shown) + " left)</button>" : "");
  }
  var OPT = function (a, cur) { return a.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur ? " selected" : "") + ">" + x[1] + "</option>"; }).join(""); };
  function page(p, qs, keep) { // #/deck/<id> edits a saved deck, #/deck?… shows a shared one
    var rec = p[1] && all().filter(function (r) { return r.id === p[1]; })[0];
    if (p[1] && !rec) return { title: "Deck", tab: "decks", html: '<div class="empty">This deck isn’t saved on this device.<br><a href="' + R.ROOT + '#/decks">Build a deck</a></div>' };
    if (!rec) { var v = read(qs), l = legend(v); return { title: v.title || "Shared deck", tab: "decks", html: '<a class="back" href="' + R.ROOT + '#/decks">‹ Decks</a><div class="dview"><div>' + cover(v) + '</div><section class="card hero"><h1 class="title xl">' + esc(v.title || "Shared deck") + '</h1><p class="meta">' + (l ? esc(l.base) + " · " + l.d.join(" + ") : "") + '</p><div class="acts wrapacts"><button class="cta" data-rb="decks.copy">Save and edit a copy</button><button class="starbig" data-rb="decks.text">Copy as text</button></div>' + panel(v, false) + "</section></div>" }; }
    if (!keep || !D || D.id !== rec.id) { D = read(rec.q); D.id = rec.id; F = { q: "", dom: [], type: "", cost: "", shown: 24, tab: keep ? F.tab : Object.keys(D.c).length > 1 ? "deck" : "cards" }; }
    return { title: D.title || "My deck", tab: "decks", html: '<a class="back" href="' + R.ROOT + '#/decks">‹ Decks</a><div class="dhead"><input id="dname" maxlength="60" aria-label="Deck name" placeholder="Name your deck" value="' + esc(D.title) + '"><button class="starbig" data-rb="decks.share">Copy link</button><button class="starbig" data-rb="decks.text">Copy as text</button><button class="starbig" data-rb="decks.index">Track as an index</button></div><p class="meta" id="dmsg" role="status"></p>' +
      '<div class="seg dtabs" role="group" aria-label="View"><button data-rb="decks.tab" data-v="cards" aria-pressed="' + (F.tab === "cards") + '">Add cards</button><button data-rb="decks.tab" data-v="deck" aria-pressed="' + (F.tab === "deck") + '">Your deck</button></div><div class="build" data-tab="' + F.tab + '"><section class="bcards"><div class="filters" data-own-dom="1"><input id="dq" type="search" placeholder="Name or rules text" aria-label="Search cards to add" value="' + esc(F.q) + '">' + R.domChips(F.dom) + '<div class="sel"><select id="dty" aria-label="Type">' + OPT([["", "All types"], ["Champion Unit", "Champions"], ["Unit", "Units"], ["Spell", "Spells"], ["Gear", "Gear"], ["Battlefield", "Battlefields"], ["Rune", "Runes"]], F.type) + '</select><select id="dco" aria-label="Energy cost">' + OPT([["", "Any cost"]].concat([0, 1, 2, 3, 4, 5, 6].map(function (x) { return ["" + x, "Energy " + x]; }), [["7", "Energy 7+"]]), F.cost) + '</select></div></div><div id="dfound"></div></section><section class="card hero bdeck" id="dpanel">' + panel(D, true) + "</section></div>" + '<button class="plain danger" data-rb="decks.del">Delete this deck</button>' };
  }
  function keepDeck() { var a = all(), r = a.filter(function (x) { return x.id === D.id; })[0]; if (r) { r.q = write(D); if (!save(a)) say("Your browser is blocking storage, so changes can’t be saved."); } }
  function refresh() { keepDeck(); R.$("#dpanel").innerHTML = panel(D, true); results(); }
  function say(t) { var m = R.$("#dmsg"); if (m) m.textContent = t; }
  function create(d) { var a = all(); if (a.length >= MAXD) { say("You can save up to " + MAXD + " decks. Delete one to make room."); return; } var r = { id: Math.random().toString(36).slice(2, 10).padEnd(6, "0"), q: write(d) }; a.unshift(r); if (!save(a)) { say("Your browser is blocking storage, so decks can’t be saved."); return; } R.go(R.ROOT + "#/deck/" + r.id); }
  function shown() { return D && /^#\/deck\/./.test(location.hash) ? D : read(location.hash.slice(location.hash.indexOf("?") + 1)); }
  function clip(t, b, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { R.flash(b, msg); }, function () { window.prompt ? say("Copying is blocked. " + t) : 0; }); }

  R.pages.decks = home; R.pages.deck = page;
  R.after = function (v) { if (v === "deck" && R.$("#dfound")) results(); };
  R.more = function () { if (!R.$("#dfound")) return false; F.shown += 48; results(); return true; };
  R.input = function (t) { if (t.id === "dq") { F.q = t.value; F.shown = 24; results(); } else if (t.id === "dname") { D.title = t.value; keepDeck(); } };
  R.change = function (t) {
    if (t.id === "dty") F.type = t.value; else if (t.id === "dco") F.cost = t.value;
    else if (t.id === "ownsel") { try { localStorage.setItem("owned", t.value); } catch (e) { /* storage blocked */ } R.route(true); return true; }
    else return /^d(q|name|paste)$/.test(t.id);
    F.shown = 24; results(); return true;
  };
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-own-dom] [data-dom]"); if (!b) return; var i = F.dom.indexOf(b.dataset.dom); if (i >= 0) F.dom.splice(i, 1); else F.dom.push(b.dataset.dom); if (b.closest("#ldom")) R.route(true); else { b.setAttribute("aria-pressed", i < 0); F.shown = 24; results(); } });
  R.acts.decks = function (a, b) {
    var id = b.dataset.id, c = id && R.BY[id];
    if (a === "legend") { var d = { title: c.base.split(",")[0] + " deck", c: {}, s: {} }; d.c[id] = 1; F.dom = []; create(d); }
    else if (a === "paste") {
      var v = R.$("#dpaste").value, cut = v.search(/^\s*side\s?board/im), m = Indexes.paste(cut < 0 ? v : v.slice(0, cut), R.CARDS.filter(function (x) { return !x.token; })), s = cut < 0 ? { found: {}, missed: [] } : Indexes.paste(v.slice(cut), R.CARDS), dk = { title: "", c: m.found, s: s.found }, l = legend(dk), miss = m.missed.concat(s.missed);
      if (!Object.keys(dk.c).length) { say("None of those cards were found. Check the names."); return; }
      dk.title = l ? l.base.split(",")[0] + " deck" : "My deck"; create(dk); if (miss.length) say("Not found: " + miss.slice(0, 12).join("; ") + ".");
    }
    else if (a === "plus" || a === "less") {
      var o = D[b.dataset.in], tile = b.classList.contains("tile"), n = byName(D)[c.base] || 0, k = kind(c);
      if (a === "less") { if (--o[id] < 1) delete o[id]; }
      else { var max = k === "rune" ? 12 : k === "main" ? 3 : 1; if (n >= max) { say(k === "main" ? "A deck can have up to 3 copies of " + c.base + "." : k === "rune" ? "A rune deck has 12 cards." : "You can have one of each battlefield."); if (tile) R.flash(b.querySelector(".nm"), "Limit reached"); return; } o[id] = (o[id] || 0) + 1; say(""); }
      var sel = '[data-rb="decks.' + a + '"][data-id="' + id + '"]' + (tile ? ".tile" : ":not(.tile)"), y = window.scrollY; refresh(); window.scrollTo(0, y); var f = R.$(sel); if (f) f.focus({ preventScroll: true });
    }
    else if (a === "cheap") { [D.c, D.s].forEach(function (o) { Object.keys(o).forEach(function (x) { var ch = cheapest(R.BY[x]); if (ch.id !== x && ch.p < R.BY[x].p) { var q = o[x]; delete o[x]; o[ch.id] = (o[ch.id] || 0) + q; } }); }); refresh(); }
    else if (a === "tab") { F.tab = b.dataset.v; R.$(".build").dataset.tab = F.tab; document.querySelectorAll(".dtabs button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); }
    else if (a === "share") clip(location.origin + R.ROOT + "#/deck?" + write(D), b, "Link copied");
    else if (a === "text") clip(asText(shown()), b, "Copied");
    else if (a === "index") { var dd = shown(), p = new URLSearchParams(); p.set("title", dd.title || "My deck"); p.set("c", Indexes.encode(everything(dd))); R.go(R.ROOT + "#/custom?" + p); }
    else if (a === "copy") create(shown());
    else if (a === "del") { if (b.dataset.sure) { save(all().filter(function (r) { return r.id !== D.id; })); D = null; R.go(R.ROOT + "#/decks"); } else { b.dataset.sure = 1; b.textContent = "Tap again to delete. This can’t be undone."; } }
  };
  R.deckTest = { read: read, write: write, check: check, cost: cost, massLink: massLink, missing: missing };
})();
