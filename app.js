(function () {
"use strict";
var CARDS = [], BY = {}, SETS = [], DATES = [], FUNDS = [], FBY = {}, UPDATED = "";
var RANGES = [["1W", 7], ["1M", 30], ["3M", 91], ["6M", 182], ["1Y", 365], ["Max", Infinity]];
var st = { range: "1M", weight: "equal", q: "", set: "", rar: "", sort: "price", shown: 40, vs: false, own: "value", bench: "market" };
var cache = {}, charts = [], from = 0, SLUG = {};
var ROOT = new URL(".", document.querySelector('script[src*="app.js"]').src).pathname, TITLE = "Riftbound Price Tracker";

/* ---------- helpers ---------- */
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function money(n) { return n.toLocaleString("en-US", { style: "currency", currency: "USD" }); }
function short(n) { return n >= 10000 ? "$" + (n / 1000).toFixed(1) + "k" : n >= 1000 ? "$" + Math.round(n).toLocaleString("en-US") : money(n); }
function day(d, y) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", y ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", day: "numeric" }); }
function pct(x) {
  if (x == null || !isFinite(x)) return '<span class="chg fl">–</span>';
  if (Math.abs(x) < 0.05) x = 0;
  var r = Math.abs(x) >= 1000 ? Math.round(x).toLocaleString("en-US") : x.toFixed(Math.abs(x) >= 100 ? 0 : 1);
  var c = +x.toFixed(1) > 0 ? "up" : +x.toFixed(1) < 0 ? "dn" : "fl";
  return '<span class="chg ' + c + '">' + (c === "up" ? "▲ +" : c === "dn" ? "▼ " : "") + r + "%</span>";
}
function link(h) { return ROOT + "#/" + h.map(encodeURIComponent).join("/"); }
function cardHref(c) { return ROOT + "card/" + c.slug + "/"; }
function buyUrl(u) {
  if (!/^https:\/\/(www\.)?tcgplayer\.com\//.test(u || "")) return "https://www.tcgplayer.com/";
  return u;
}
function buy(u, cls, text, name) {
  var raw = buyUrl(u), href = AFFILIATE_PREFIX ? AFFILIATE_PREFIX + encodeURIComponent(raw) : raw;
  return '<a class="' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener' + (AFFILIATE_PREFIX || IMPACT_TAG ? " sponsored" : "") + '"' + (name ? ' aria-label="' + esc(text + " " + name + " on TCGplayer") + '"' : "") + ">" + esc(text) + "</a>";
}

/* ---------- funds ---------- */
/* an index someone made is a query string, so it can be saved, bookmarked and shared (see indexes.js) */
var VERSIONS = ["Standard", "Signature", "Metal", "Overnumbered", "Alternate art"];
function customFund(qs) {
  var p = new URLSearchParams(qs), name = (p.get("title") || "").slice(0, 60);
  if (p.get("c")) {
    var got = Indexes.decode(p.get("c")), cs = Object.keys(got).filter(function (k) { return BY[k]; }).map(function (k) { return BY[k]; });
    return { id: "custom?" + qs, custom: qs, list: true, min: 0, name: name || "My index", d: "Hand-picked cards", cards: cs, qty: cs.map(function (c) { return got[c.id]; }) };
  }
  var sets = p.getAll("set"), rars = p.getAll("rarity"), vers = p.getAll("version"), champs = p.getAll("champion").map(function (c) { return c.toLowerCase(); });
  var words = (p.get("name") || "").toLowerCase().trim(), min = parseFloat(p.get("min")), max = parseFloat(p.get("max")), top = parseInt(p.get("top"), 10);
  var bits = [p.getAll("champion").join(" + "), sets.join(" + "), rars.join(" + "), vers.join(" + "), words && '"' + words + '"',
    min > 0 && max > 0 ? "$" + min + "–$" + max : min > 0 ? "$" + min + "+" : max > 0 ? "$1–$" + max : p.get("min") ? "" : "cards worth $1 or more", top > 0 && "top " + top].filter(Boolean);
  var f = {
    id: "custom?" + qs, custom: qs, name: name || "My index", d: bits.join(" · ") || "Every tracked card",
    min: min >= 0 ? min : null, max: max > 0 ? max : null, top: top > 0 ? top : null, startShare: sets.length === 1 ? 0.4 : 0
  };
  f.cards = CARDS.filter(function (c) {
    return (!sets.length || sets.indexOf(c.s) >= 0) && (!rars.length || rars.indexOf(c.r) >= 0) && (!vers.length || vers.indexOf(c.v || "Standard") >= 0) && (!champs.length || champs.indexOf(c.ch.toLowerCase()) >= 0) && (!words || c.n.toLowerCase().indexOf(words) >= 0);
  });
  return f;
}
function weightOf(f) { return f.list ? st.own : st.weight; }
function copies(f, c) { return f.qty ? f.qty[f.cards.indexOf(c)] : 1; }
function worth(f) { return heldNow(f).reduce(function (a, c) { return a + c.p * copies(f, c); }, 0); }
function levels(f) {
  var w = weightOf(f), k = f.id + "|" + w;
  return cache[k] || (cache[k] = Funds.levels(f, DATES, w));
}
function heldNow(f) {
  if (f.list) return f.cards;
  return Core.holdings(f.cards.map(function (c) { return c.f; }), DATES.length - 1, f).map(function (x) { return f.cards[x[0]]; });
}

/* ---------- charts ---------- */
function spark(s) {
  var a = []; for (var i = from; i < s.length; i++) if (s[i] != null) a.push([i - from, s[i]]);
  if (a.length < 2) return '<span class="spark"></span>';
  var lo = Math.min.apply(null, a.map(function (p) { return p[1]; })), hi = Math.max.apply(null, a.map(function (p) { return p[1]; })), n = s.length - 1 - from;
  if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  var step = Math.max(1, Math.floor(a.length / 60)), d = "";
  a.forEach(function (p, j) { if (j % step && j !== a.length - 1) return; d += (d ? "L" : "M") + (2 + 80 * p[0] / n).toFixed(1) + " " + (25 - 22 * (p[1] - lo) / (hi - lo)).toFixed(1); });
  return '<svg class="spark" viewBox="0 0 84 28" aria-hidden="true"><path d="' + d + '"/></svg>';
}
function ticks(lo, hi) {
  var raw = (hi - lo) / 3 || 1, m = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].map(function (k) { return k * m; }).filter(function (k) { return k >= raw; })[0], out = [];
  for (var v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}
/* series: [{name, s, main}] ; mode "money" | "pct". pct rebases every line at the first shared day */
function chart(id, series, mode) { charts.push({ id: id, series: series, mode: mode }); return '<div class="chart" id="' + id + '" tabindex="0" role="img" aria-label="Price chart. Use the left and right arrow keys to read values."></div>'; }
function draw(c) {
  var el = document.getElementById(c.id); if (!el) return;
  var W = el.clientWidth, H = 240, R = 54, T = 10, B = 24, n = DATES.length, a = from;
  c.series.forEach(function (x) { var i = 0; while (i < n && x.s[i] == null) i++; a = Math.max(a, i); });
  el.textContent = "";
  if (a >= n - 1) { el.innerHTML = '<div class="empty">Not enough price history in this range yet.</div>'; return; }
  var data = c.series.map(function (x) { return x.s.slice(a).map(function (v) { return c.mode === "pct" ? (v / x.s[a] - 1) * 100 : v; }); });
  var all = [].concat.apply([], data), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.06 || Math.abs(hi) * 0.02 || 1;
  lo -= pad; hi += pad; if (c.mode === "money" && lo < 0) lo = 0;
  var m = data[0].length, X = function (i) { return 2 + (W - R - 4) * i / (m - 1); }, Y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
  var fmt = function (v) { return c.mode === "money" ? (hi >= 100 ? "$" + Math.round(v).toLocaleString("en-US") : "$" + v.toFixed(2)) : (v > 0 ? "+" : "") + (hi - lo < 5 ? v.toFixed(1) : Math.round(v)) + "%"; };
  var h = '<svg width="' + W + '" height="' + H + '" aria-hidden="true">';
  ticks(lo, hi).forEach(function (v) { h += '<line class="' + (v === 0 && c.mode === "pct" ? "zero" : "grid") + '" x1="0" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (W - R + 6) + '" y="' + (Y(v) + 4) + '">' + esc(fmt(v)) + "</text>"; });
  var long = Date.parse(DATES[n - 1]) - Date.parse(DATES[a]) > 200 * 864e5;
  [0, Math.round((m - 1) / 2), m - 1].forEach(function (i, j) { if (m < 3 && j === 1) return; var dt = new Date(DATES[a + i] + "T12:00:00Z"); h += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="' + ["start", "middle", "end"][j] + '">' + esc(dt.toLocaleDateString("en-US", long ? { month: "short", year: "numeric" } : { month: "short", day: "numeric" })) + "</text>"; });
  for (var k = data.length - 1; k >= 0; k--) {
    var p = data[k].map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join("");
    if (!k && data.length === 1) h += '<path class="area" d="' + p + "L" + X(m - 1) + " " + (H - B) + "L" + X(0) + " " + (H - B) + 'Z"/>';
    h += '<path class="line' + (k ? " bench" : "") + '" d="' + p + '"/>';
  }
  h += '<g class="cur" style="display:none"><line y1="' + T + '" y2="' + (H - B) + '"/>' + data.map(function (_, k) { return '<circle r="4.5" class="' + (k ? "bench" : "") + '"/>'; }).join("") + "</g></svg>";
  el.innerHTML = h;
  var tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; el.appendChild(tip);
  var g = el.querySelector(".cur"), at = m - 1;
  function show(i) {
    at = Math.max(0, Math.min(m - 1, i)); g.style.display = "";
    var ln = g.querySelector("line"); ln.setAttribute("x1", X(at)); ln.setAttribute("x2", X(at));
    g.querySelectorAll("circle").forEach(function (o, k) { o.setAttribute("cx", X(at)); o.setAttribute("cy", Y(data[k][at])); });
    tip.textContent = ""; tip.hidden = false;
    var t = document.createElement("div"); t.className = "meta"; t.textContent = day(DATES[a + at], true); tip.appendChild(t);
    data.forEach(function (s, k) {
      var r = document.createElement("div"), b = document.createElement("b"), key = document.createElement("i"), v = s[at];
      key.className = "key" + (k ? " bench" : ""); b.textContent = c.mode === "money" ? money(v) : (v > 0 ? "+" : "") + v.toFixed(1) + "%";
      r.appendChild(key); r.appendChild(b);
      if (data.length > 1) r.appendChild(document.createTextNode(" " + c.series[k].name));
      else if (c.mode === "money") r.appendChild(document.createTextNode("  " + (v >= s[0] ? "+" : "") + ((v / s[0] - 1) * 100).toFixed(1) + "%"));
      tip.appendChild(r);
    });
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, X(at) + (X(at) > W / 2 ? -tip.offsetWidth - 12 : 12))) + "px";
  }
  function hide() { g.style.display = "none"; tip.hidden = true; }
  el.onpointermove = el.onpointerdown = function (e) { show(Math.round((e.clientX - el.getBoundingClientRect().left - 2) / (W - R - 4) * (m - 1))); };
  el.onpointerleave = hide; el.onblur = hide;
  el.onfocus = function () { if (el.matches(":focus-visible")) show(at); };
  el.onkeydown = function (e) { var k = e.shiftKey ? 7 : 1; if (e.key === "ArrowLeft") show(at - k); else if (e.key === "ArrowRight") show(at + k); else return; e.preventDefault(); };
}
function drawAll() { charts.forEach(draw); }

/* ---------- pieces ---------- */
function seg() {
  return '<div class="seg" role="group" aria-label="Time range">' + RANGES.map(function (r) { return '<button data-r="' + r[0] + '" aria-pressed="' + (r[0] === st.range) + '">' + r[0] + "</button>"; }).join("") + "</div>";
}
function weightSeg() {
  return '<div class="seg small" role="group" aria-label="Fund weighting">' + [["equal", "Same $ in each card"], ["value", "One copy of each"]].map(function (w) { return '<button data-weight="' + w[0] + '" aria-pressed="' + (w[0] === st.weight) + '">' + w[1] + "</button>"; }).join("") + "</div>";
}
function rangeText() {
  var days = RANGES.filter(function (r) { return r[0] === st.range; })[0][1];
  if (days !== Infinity && Date.parse(DATES[from]) > Date.parse(DATES[DATES.length - 1]) - days * 864e5) return "since " + day(DATES[from], true);
  return { "1W": "past week", "1M": "past month", "3M": "past 3 months", "6M": "past 6 months", "1Y": "past year", "Max": "since " + day(DATES[0], true) }[st.range]; }
function thumb(c) { return '<span class="thumb">' + (/^https:\/\//.test(c.img) ? '<img loading="lazy" alt="" src="' + esc(c.img) + '" onerror="this.remove()">' : "") + "</span>"; }
function cardRow(c, extra, given) {
  var ch = given || Core.change(c.h, from);
  return '<div class="row">' + star(c, "star") + '<a class="main" href="' + cardHref(c) + '">' + thumb(c) + '<span class="grow"><span class="nm">' + esc(c.n) + '</span><span class="meta">' + (given && given.note ? given.note : (extra ? extra + " · " : "") + esc(c.s) + " · " + esc(c.r)) + '</span></span><span class="r"><span class="price">' + money(c.p) + "</span>" + pct(ch.pct) + (ch.partial && ch.pct != null ? '<span class="meta">since ' + day(DATES[ch.at], st.range === "Max") + "</span>" : "") + "</span></a>" + buy(c.u, "buy", "Buy", c.n) + "</div>";
}
function star(c, cls) {
  var on = Watch.has(c.id);
  return '<button class="' + cls + '" data-star="' + esc(c.id) + '" aria-pressed="' + on + '" aria-label="' + esc((on ? "Remove " : "Add ") + c.n + (on ? " from" : " to") + " watchlist") + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"/></svg>' + (cls === "starbig" ? "<span>" + (on ? "On your watchlist" : "Add to watchlist") + "</span>" : "") + "</button>";
}
function fundHref(f) { return f.custom != null ? ROOT + "#/custom?" + f.custom : f.set ? ROOT + "set/" + Funds.slugify(f.set) + "/" : link(["fund", f.id]); }
function fundRow(f, href, note) {
  var s = levels(f), ch = Core.change(s, from);
  return '<a class="row" href="' + esc(href || fundHref(f)) + '"><span class="grow"><span class="nm">' + esc(f.name) + '</span><span class="meta">' + (note || heldNow(f).length + " cards") + (ch.partial && ch.pct != null ? " · since " + day(DATES[ch.at]) : "") + "</span></span>" + spark(s) + '<span class="r">' + pct(ch.pct) + "</span></a>";
}
function movers(dir) {
  // over Max, measure each card from its first settled price, since few existed on day one
  var max = st.range === "Max", a = CARDS.map(function (c) { return { c: c, x: Core.change(max ? c.f : c.h, from) }; }).filter(function (o) { return o.x.pct != null && (max || !o.x.partial) && o.c.h[o.x.at] >= 5 && (dir > 0 ? o.x.pct > 0 : o.x.pct < 0); });
  a.sort(function (p, q) { return dir * (q.x.pct - p.x.pct); });
  return a.length ? a.slice(0, 5).map(function (o) { return cardRow(o.c, "", o.x); }).join("") : '<div class="empty">None in this range.</div>';
}
/* an index has no price, so say what its change means in dollars */
function hundred(ch) { return ch.pct == null ? "" : '<p class="unit">$100 put in on ' + day(DATES[ch.at], true) + " would be worth <b>" + money(100 + ch.pct) + "</b> today.</p>"; }
function legend(names) { return '<div class="legend">' + names.map(function (n, k) { return '<span><i class="key' + (k ? " bench" : "") + '"></i>' + esc(n) + "</span>"; }).join("") + "</div>"; }
function stat(l, v) { return "<div><dt>" + l + "</dt><dd>" + v + "</dd></div>"; }
function monthly(s, head) {
  var rows = [], prev = null;
  for (var i = 0; i < DATES.length; i++) if (s[i] != null && (i === DATES.length - 1 || DATES[i + 1].slice(0, 7) !== DATES[i].slice(0, 7))) { rows.push([DATES[i], s[i], prev == null ? null : (s[i] / prev - 1) * 100]); prev = s[i]; }
  return '<details><summary>Month by month</summary><table><thead><tr><th>Month end</th><th>' + head + "</th><th>Change</th></tr></thead><tbody>" + rows.reverse().map(function (r) { return "<tr><td>" + day(r[0], true) + "</td><td>" + money(r[1]) + "</td><td>" + pct(r[2]) + "</td></tr>"; }).join("") + "</tbody></table></details>";
}
var RULES = '<details><summary>How the funds work</summary><p><b>What the number means.</b> An index has no price of its own. It shows how a group of cards moved together, as a % change, like the S&amp;P 500 does for stocks. “+27%” means $100 spread over those cards would have become $127.</p><p>Each fund holds real cards from the tracked list. Holdings reset on the first day of every month, and when a new release adds many cards. Cards qualify by their price on that day, not today’s, so past winners aren’t picked with hindsight. Cards under $1 are left out.</p><p>A card joins a week after its set’s release, once it has a week of prices. Preorder and launch-week prices swing wildly, so the funds skip them. That also means the usual price drop right after a release isn’t counted.</p><p><b>Same $ in each card</b> shows how the typical card did. <b>One copy of each</b> follows the total cost of the group, so a few expensive cards drive it.</p><p>These are not investments you can buy. They ignore selling fees, shipping and condition, and market prices of rarely sold cards can lag or jump.</p></details>';

/* ---------- pages ---------- */
function overview() {
  var f = FBY.market, s = levels(f), ch = Core.change(s, from);
  var ranked = FUNDS.filter(function (x) { return x.id !== "market" && x.g !== "By champion"; }).map(function (x) { return [x, Core.change(levels(x), from)]; }).filter(function (x) { return x[1].pct != null && (st.range === "Max" || !x[1].partial); }).sort(function (a, b) { return b[1].pct - a[1].pct; });
  var best = ranked.slice(0, 3), worst = ranked.slice(3).slice(-3);
  return (Indexes.all().length ? "" : nudge("Build your own index", "Chart your collection, your deck or every Irelia, like a stock.", "#/my")) + '<section class="card hero"><a class="lab" href="' + link(["fund", "market"]) + '">Total Market index ›</a><div class="big">' + pct(ch.pct) + '</div><div class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</div>" + hundred(ch) + chart("c0", [{ name: f.name, s: s }], "pct") + seg() + "</section>" + promo() + '<a class="more" href="' + ROOT + 'recap/">See this week’s market recap</a>' + weightSeg() +
    "<h2>Strongest funds</h2><div class=\"card\">" + best.map(function (x) { return fundRow(x[0]); }).join("") + "</div>" + (worst.length ? "<h2>Weakest funds</h2><div class=\"card\">" + worst.map(function (x) { return fundRow(x[0]); }).join("") + "</div>" : "") +
    '<h2>Top gainers</h2><div class="card">' + movers(1) + '</div><h2>Top losers</h2><div class="card">' + movers(-1) + '</div><p class="meta">Gainers and losers were worth $5 or more at the start of the range.' + (st.range === "Max" ? " Max counts from a week after each card’s release." : "") + "</p>";
}
function fundsPage() {
  var h = seg() + '<p class="meta">Changes are for the ' + rangeText().replace(/^since/, "period since") + "</p>" + weightSeg() + (Indexes.all().length ? "<h2>Your indexes</h2>" + myRows() + '<a class="more" href="' + ROOT + '#/new">Build another index</a>' : promo());
  ["Market", "By set", "By rarity", "By version", "By price", "By champion"].forEach(function (g) {
    var a = FUNDS.filter(function (f) { return f.g === g; });
    if (g === "By champion" || g === "By rarity" || g === "By version") a.sort(function (x, y) { return (Core.change(levels(y), from).pct || -1e9) - (Core.change(levels(x), from).pct || -1e9); });
    if (a.length) h += "<h2>" + g + '</h2><div class="card">' + a.map(function (x) { return fundRow(x); }).join("") + "</div>";
  });
  return h + RULES;
}
function fundPage(f) {
  if (!f) return missing();
  var s = levels(f), held = heldNow(f), ch = Core.change(s, from), q = Core.stats(s, from), eq = st.weight === "equal", sum = held.reduce(function (a, c) { return a + c.p; }, 0), bench = f.id !== "market";
  var h = '<a class="back" href="' + ROOT + '#/funds">‹ Funds</a><h1 class="title">' + esc(f.name) + '</h1><p class="meta">' + esc(f.d) + "</p>";
  if (ch.pct == null) return h + seg() + '<div class="card empty">Not enough priced cards match this fund. It needs at least 3 worth $1 or more.</div>';
  h += '<section class="card hero"><div class="big">' + pct(ch.pct) + '</div><div class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</div>" + hundred(ch) + (bench ? legend([f.name, "Total Market"]) : "") +
    chart("c0", [{ name: f.name, s: s }].concat(bench ? [{ name: "Total Market", s: levels(FBY.market) }] : []), "pct") + seg() + "</section>" + weightSeg() +
    '<dl class="stats card">' + stat("Cards held", held.length) + stat("One copy of each", short(sum)) + stat("Highest point", pct((q.high / s[ch.at] - 1) * 100)) + stat("Lowest point", pct((q.low / s[ch.at] - 1) * 100)) + stat("Biggest drop from a peak", pct(q.drawdown)) + stat("Started", day(DATES[Core.change(s, 0).at], true)) + "</dl>" + monthly(s, "$100 became");
  held.sort(function (a, b) { return b.p - a.p; });
  h += "<h2>Holdings</h2><div class=\"card\">" + held.slice(0, st.shown).map(function (c) { return cardRow(c, eq ? "" : (c.p / sum * 100).toFixed(1) + "% of fund"); }).join("") + "</div>" + moreBtn(held.length);
  return h + nudge("Want a different mix?", "Build your own index from any cards, champions or sets.", "#/my") + RULES;
}
function moreBtn(n) { return n > st.shown ? '<button class="more" id="more">Show more (' + (n - st.shown).toLocaleString("en-US") + " left)</button>" : ""; }
function rel(c) { var i = Core.change(c.h, 0).at; return c.rel && DATES[i] < c.rel ? c.rel : ""; }
function cardPage(c) {
  if (!c) return missing();
  var ch = Core.change(c.h, from), q = Core.stats(c.h, from), all = Core.stats(c.h, 0), first = Core.change(c.h, 0).at;
  var inF = FUNDS.filter(function (f) { return f.id !== "market" && heldNow(f).indexOf(c) >= 0; });
  return '<a class="back" href="' + ROOT + '#/cards">‹ Cards</a><div class="head">' + (/^https:\/\//.test(c.img) ? '<img alt="" src="' + esc(c.img) + '" onerror="this.remove()">' : "") + '<div><h1 class="title">' + esc(c.n) + '</h1><p class="meta">' + esc(c.s) + " · " + esc(c.r) + '</p><div class="big">' + money(c.p) + "</div><div>" + pct(ch.pct) + ' <span class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</span></div>" + '<div class="acts">' + buy(c.u, "cta", "Buy on TCGplayer") + star(c, "starbig") + '<a class="starbig" href="' + ROOT + "#/add/" + encodeURIComponent(c.id) + '">Add to an index</a>' + "</div></div></div>" +
    '<section class="card hero"><label class="check"><input type="checkbox" id="vs"' + (st.vs ? " checked" : "") + "> Compare with Total Market</label>" + (st.vs ? legend(["This card", "Total Market"]) : "") +
    chart("c0", [{ name: "This card", s: c.h }].concat(st.vs ? [{ name: "Total Market", s: levels(FBY.market) }] : []), st.vs ? "pct" : "money") + seg() + "</section>" +
    '<dl class="stats card">' + stat("High in range", money(q.high)) + stat("Low in range", money(q.low)) + stat("All-time high", money(all.high)) + stat("All-time low", money(all.low)) + stat("Biggest drop from a peak", pct(q.drawdown)) + stat("First price", day(DATES[first], true)) + "</dl>" + (rel(c) ? '<p class="meta">' + esc(c.s) + " released " + day(rel(c), true) + ". Earlier prices are preorders and can be unreliable.</p>" : "") + monthly(c.h, "Price") +
    (c.ch && CARDS.filter(function (x) { return x.ch === c.ch; }).length > 1 ? nudge("Collect " + c.ch + "?", "See every " + c.ch + " card as one index, and make it yours.", "#/custom?" + champQuery(c.ch)) : "") + "<h2>In these funds</h2><div class=\"card\">" + (inF.length ? inF.map(function (x) { return fundRow(x); }).join("") : '<div class="empty">Funds only hold cards worth $1 or more.</div>') + "</div>";
}
function account() {
  var s = Watch.state();
  if (s === "off") return '<p class="meta">Saved on this device only.</p>';
  if (s === "loading") return '<p class="meta">Checking your account…</p>';
  if (s === "down") return '<p class="meta">Sign-in isn’t reachable right now. Your list is still saved on this device.</p>';
  if (s === "out") return '<section class="card hero" id="signin"><h2>Sign in to keep your list on every device</h2><button class="more" data-auth="google">Continue with Google</button><button class="more" data-auth="discord">Continue with Discord</button><p class="meta" id="authmsg" role="status">' + esc(Watch.note()) + '</p><p class="meta">We store your email, name and watchlist. See the <a href="' + ROOT + 'privacy/">privacy notice</a>.</p></section>';
  return '<div class="who"><span class="meta">Signed in as ' + esc(Watch.name()) + (s === "error" ? ". <b>Your last change hasn’t been saved to your account yet.</b>" : "") + '</span><button class="plain" data-auth="out">Sign out</button></div>';
}
function watchPage() {
  var w = Watch.all(), list = Object.keys(w).filter(function (k) { return BY[k]; }).map(function (k) { return BY[k]; });
  list.sort(function (a, b) { return w[a.id].t === w[b.id].t ? b.p - a.p : w[a.id].t < w[b.id].t ? 1 : -1; });
  var sum = list.reduce(function (a, c) { return a + c.p; }, 0);
  return '<h1 class="title">Watchlist</h1>' + (Watch.state() === "out" ? "" : account()) + (list.length ?
    '<dl class="stats card">' + stat("Cards", list.length) + stat("One of each today", money(sum)) + stat("Since you added them", pct((sum / list.reduce(function (a, c) { return a + w[c.id].p; }, 0) - 1) * 100)) + '</dl><div class="card">' +
    list.map(function (c) { return cardRow(c, "", { pct: (c.p / w[c.id].p - 1) * 100, note: money(w[c.id].p) + " when added " + day(w[c.id].t) }); }).join("") + "</div>" + nudge("Chart this list as one index", "See how everything on your watchlist has moved together.", "#/new?from=watchlist") :
    '<div class="card empty">Tap the star on any card to watch it here.<br><a href="' + ROOT + '#/cards">Browse cards</a></div>') +
    (Watch.state() === "out" ? account() : "") + (Watch.name() ? '<details><summary>Delete my account</summary><p>This permanently deletes your account and your saved watchlist.</p><button class="more" data-auth="delete">Delete my account</button></details>' : "") + '<p class="meta" id="authmsg2" role="status"></p>';
}
function opts(list, cur, all) { return '<option value="">' + all + "</option>" + list.map(function (n) { return "<option" + (n === cur ? " selected" : "") + ">" + esc(n) + "</option>"; }).join(""); }
function rarities() { var r = []; CARDS.forEach(function (c) { if (r.indexOf(c.r) < 0) r.push(c.r); }); return r; }
function cardsPage() {
  return '<div class="tools"><input class="full" id="q" type="search" placeholder="Search cards" value="' + esc(st.q) + '" aria-label="Search cards"><select id="sf" aria-label="Set">' + opts(SETS, st.set, "All sets") + '</select><select id="rf" aria-label="Rarity">' + opts(rarities(), st.rar, "All rarities") + '</select><select class="full" id="so" aria-label="Sort">' + [["price", "Highest price"], ["up", "Top gainers"], ["dn", "Top losers"], ["name", "Name"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === st.sort ? " selected" : "") + ">Sort: " + o[1] + "</option>"; }).join("") + "</select></div>" + seg() + '<div id="list"></div>';
}
function list() {
  var ql = st.q.toLowerCase(), a = CARDS.filter(function (c) { return (!st.set || c.s === st.set) && (!st.rar || c.r === st.rar) && (!ql || c.n.toLowerCase().indexOf(ql) >= 0); });
  if (st.sort === "name") a.sort(function (x, y) { return x.n.localeCompare(y.n); });
  if (st.sort === "up" || st.sort === "dn") { var k = st.sort === "up" ? -1 : 1; a = a.map(function (c) { var p = Core.change(c.h, from).pct; return [c, p == null ? Infinity : k * p]; }).sort(function (x, y) { return x[1] === y[1] ? 0 : x[1] - y[1]; }).map(function (x) { return x[0]; }); }
  $("#list").innerHTML = '<p class="meta">' + a.length.toLocaleString("en-US") + ' cards</p><div class="card">' + (a.length ? a.slice(0, st.shown).map(function (c) { return cardRow(c); }).join("") : '<div class="empty">No cards match.</div>') + "</div>" + moreBtn(a.length);
}
/* ---------- build your own index ---------- */
var IDEAS = [
  ["Yordle power", "Every Teemo, Poppy, Lulu and friends", ["Teemo", "Poppy", "Lulu", "Rumble", "Kennen", "Ziggs", "Heimerdinger", "Vex", "Fizz"]],
  ["Team Ionia", "Ahri, Irelia, Yasuo and the rest of Ionia", ["Ahri", "Irelia", "Yasuo", "Yone", "Akali", "Shen", "Kennen", "Master Yi", "Lee Sin", "Karma", "Sett", "Jhin", "Zed", "Kayn", "Lillia", "Ivern"]],
  ["Team Noxus", "Darius, Draven, LeBlanc and company", ["Darius", "Draven", "LeBlanc", "Swain", "Katarina", "Riven", "Mordekaiser", "Ambessa", "Mel"]],
  ["Piltover & Zaun", "Jinx, Vi, Jayce, Ekko, Viktor and more", ["Jinx", "Vi", "Jayce", "Ekko", "Viktor", "Caitlyn", "Heimerdinger", "Orianna", "Ezreal", "Seraphine", "Warwick", "Blitzcrank", "Ziggs", "Renata Glasc"]],
  ["Signature chase", "The 25 most valuable Signature cards", "version=Signature&top=25"],
  ["Metal club", "Every metal card", "version=Metal"],
  ["Poro parade", "Every card with Poro in its name", "name=poro"],
  ["Budget picks", "Cards from $1 to $5", "min=1&max=5"]
];
function champQuery(ch) { var p = new URLSearchParams({ title: "All " + ch + " cards" }); CARDS.forEach(function (c) { if (c.ch.toLowerCase() === ch.toLowerCase() && p.getAll("champion").indexOf(c.ch) < 0) p.append("champion", c.ch); }); return p.toString(); }
function ideaQuery(x) {
  var p = new URLSearchParams(typeof x[2] === "string" ? x[2] : ""), q = new URLSearchParams({ title: x[0] });
  if (typeof x[2] !== "string") x[2].forEach(function (c) { q.append("champion", c); });
  p.forEach(function (v, k) { q.append(k, v); }); return q.toString();
}
function ideaRows(list) { return '<div class="card">' + list.map(function (x) { return fundRow(customFund(ideaQuery(x)), null, x[1]); }).join("") + "</div>"; }
function nudge(head, text, to) { return '<a class="nudge" href="' + ROOT + esc(to) + '"><span class="grow"><b>' + esc(head) + "</b><span>" + esc(text) + '</span></span><span aria-hidden="true">›</span></a>'; }
function myRows() {
  return '<div class="card">' + Indexes.all().map(function (r) { var f = customFund(r.q); return fundRow(f, ROOT + "#/my/" + r.id, (r.pub ? "Public" : "Private") + " · " + (f.list ? money(worth(f)) : heldNow(f).length + " cards")); }).join("") + "</div>";
}
function promo() {
  if (Indexes.all().length) return "<h2>Your indexes</h2>" + myRows() + '<a class="more" href="' + ROOT + '#/new">Build another index</a>';
  return '<section class="promo"><h2>Chart your collection like a stock</h2><p>Turn any cards into your own index: everything you own, every Irelia, or the deck you’re building. Free, no account needed.</p>' +
    '<div class="card">' + fundRow(customFund(champQuery("Irelia")), null, "Example") + fundRow(customFund(ideaQuery(IDEAS[0])), null, "Example") + '</div><div class="acts"><a class="cta" href="' + ROOT + '#/new">Build my index</a><a class="plain" href="' + ROOT + '#/my">See more ideas</a></div></section>';
}
function myPage() {
  var mine = Indexes.all(), champs = []; CARDS.forEach(function (c) { var n = c.ch.replace("Rek'sai", "Rek'Sai"); if (n && champs.indexOf(n) < 0) champs.push(n); });
  var way = function (to, a, b) { return '<a class="way" href="' + ROOT + to + '"><b>' + a + "</b><span>" + b + "</span></a>"; };
  return '<h1 class="title">' + (mine.length ? "Your indexes" : "Build your own index") + "</h1>" + (mine.length ? seg() + myRows() + '<p class="meta">Saved on this device only. Clearing your browser data deletes them.</p><h2>Build another</h2>' : '<p>Pick any cards and follow them as one chart. Keep it private, or make it public and share it.</p>') +
    '<div class="ways">' + way("#/new?title=My+collection", "Track my collection", "Add what you own, with quantities. See its value and your profit.") + way("#/new?title=My+deck&paste=1", "Track a deck", "Paste your decklist to follow what it costs.") + way("#/new?rules=1", "Set rules", "Choose champions, sets or prices. New cards join by themselves.") + (Watch.count() ? way("#/new?from=watchlist", "Use my watchlist", "Turn your starred cards into one chart.") : "") + "</div>" +
    '<h2>Follow a champion</h2><select id="champ" aria-label="Champion"><option value="">Choose a champion</option>' + champs.sort().map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("") + "</select>" +
    "<h2>Ideas to try</h2>" + (mine.length ? "" : seg()) + ideaRows(IDEAS) + '<p class="meta">Changes are for the ' + rangeText().replace(/^since/, "period since") + ". Open one to save your own copy or change it.</p>";
}
function goneIndex() { return '<div class="empty">This index isn’t saved on this device.<br>Private indexes only open in the browser where they were made.<br><a href="' + ROOT + '#/my">Build your own index</a></div>'; }

/* one index, either saved here (rec) or opened from a link or an idea */
function benchFund(f) {
  if (st.bench.indexOf("my:") === 0) { var r = Indexes.get(st.bench.slice(3)), g = r && customFund(r.q); return g && g.id !== f.id ? g : FBY.market; }
  return FBY[st.bench] || FBY.market;
}
function shareUrl(rec) { return location.origin + ROOT + "#/custom?" + Indexes.shared(rec); }
function indexPage(f, rec) {
  var s = levels(f), ch = Core.change(s, from), held = heldNow(f).slice(), value = worth(f), eq = weightOf(f) === "equal", b = benchFund(f), many = f.list && f.qty.some(function (q) { return q > 1; });
  var h = '<a class="back" href="' + ROOT + '#/my">‹ My indexes</a><h1 class="title">' + esc(f.name) + '</h1><p class="meta">' + (rec ? '<span class="tag">' + (rec.pub ? "Public" : "Private") + "</span> " : "") + esc(f.d) + "</p>";
  var mineAlready = !rec && Indexes.all().filter(function (r) { return r.q === f.custom; })[0];
  h += '<div class="acts wrapacts">' + (rec ? '<a class="starbig" href="' + ROOT + "#/new?edit=" + rec.id + '">Edit</a>' : mineAlready ? '<a class="starbig" href="' + ROOT + "#/my/" + mineAlready.id + '">Open your saved copy</a>' : '<button class="cta" data-act="keep">Save to my indexes</button><a class="starbig" href="' + ROOT + "#/new?" + esc(f.custom) + '">Change it</a>') + "</div>";
  if (!held.length) return h + '<div class="card empty">No tracked cards match this index.</div>' + (rec ? delBtn(rec) : "");
  if (ch.pct == null) h += seg() + '<div class="card empty">These cards don’t have enough price history for a chart yet. New cards join a week after release.</div>';
  else {
    var bs = levels(b), a = ch.at; while (a < bs.length && bs[a] == null) a++;
    var mineP = Core.change(s, a).pct, gap = mineP == null || Core.change(bs, a).pct == null ? null : mineP - Core.change(bs, a).pct;
    var word = gap == null ? "" : Math.abs(gap) < 0.05 ? "Level with " + b.name : (gap > 0 ? "Beating " : "Behind ") + b.name + " by " + Math.abs(gap).toFixed(1) + " points";
    h += '<section class="card hero"><div class="big">' + (f.list ? money(value) + " " : "") + pct(ch.pct) + '</div><div class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</div>" + hundred(ch) + (word ? '<p class="verdict">' + esc(word) + "</p>" : "") +
      '<label class="vsl">Compare with <select id="bench">' + [FBY.market, FBY.top50].concat(FUNDS.filter(function (x) { return x.g === "By set" || x.g === "By rarity"; })).filter(Boolean).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x === b ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") +
      Indexes.all().map(function (r) { var g = customFund(r.q); return g.id === f.id ? "" : '<option value="my:' + r.id + '"' + (g.id === b.id ? " selected" : "") + ">" + esc(g.name) + " (yours)</option>"; }).join("") + "</select></label>" +
      legend([f.name, b.name]) + chart("c0", [{ name: f.name, s: s }, { name: b.name, s: bs }], "pct") + seg() + "</section>" + (f.list ? ownSeg() : weightSeg());
    var q = Core.stats(s, from), n = f.list ? f.qty.reduce(function (x, y) { return x + y; }, 0) : 0, paid = rec && rec.paid > 0 && f.list ? rec.paid : 0;
    h += '<dl class="stats card">' + stat("Cards", held.length + (many ? " (" + n + " copies)" : "")) + stat(f.list ? "Value today" : "One copy of each", money(value)) + (paid ? stat("You paid", money(paid)) + stat(value >= paid ? "Profit" : "Loss", money(Math.abs(value - paid)) + " " + pct((value / paid - 1) * 100)) : "") +
      stat("Highest point", pct((q.high / s[ch.at] - 1) * 100)) + stat("Lowest point", pct((q.low / s[ch.at] - 1) * 100)) + stat("Biggest drop from a peak", pct(q.drawdown)) + "</dl>";
  }
  if (rec) h += shareBox(rec, many); else if (!mineAlready) h += nudge("Make one of your own", "Chart your collection, a deck or your favorite champion. It’s free.", "#/my");
  if (ch.pct != null) h += '<button class="more" data-act="picture">Download as an image</button>';
  var mv = held.map(function (c) { return { c: c, x: Core.change(c.f, from) }; }).filter(function (o) { return o.x.pct != null && o.c.p >= 1; }).sort(function (x, y) { return y.x.pct - x.x.pct; });
  if (mv.length > 5) h += '<h2>Best in this index</h2><div class="card">' + mv.slice(0, 3).map(function (o) { return cardRow(o.c, "", o.x); }).join("") + '</div><h2>Worst in this index</h2><div class="card">' + mv.slice(-3).reverse().map(function (o) { return cardRow(o.c, "", o.x); }).join("") + "</div>";
  held.sort(function (x, y) { return y.p * copies(f, y) - x.p * copies(f, x); });
  h += '<h2>All cards</h2><div class="card">' + held.slice(0, st.shown).map(function (c) { var k = copies(f, c); return cardRow(c, (k > 1 ? k + " copies, " + money(c.p * k) + " · " : "") + (eq || !value ? "" : (c.p * k / value * 100).toFixed(1) + "% of index")); }).join("") + "</div>" + moreBtn(held.length) + monthly(s, "$100 became");
  h += '<details><summary>How your index works</summary><p>The % shows how the cards moved together. It is worked out as if you had held today’s cards for the whole period, so adding a card never looks like a gain.</p><p>' + (f.list ? "<b>As I own it</b> counts every copy at its price, so expensive cards matter most. <b>Same $ in each card</b> gives each card equal weight." : "Rules are checked on the first day of each month. New cards that match join by themselves, a week after release. Cards under $1 are left out unless you set a lower price.") + "</p><p>Prices are TCGplayer market prices. They don’t include selling fees, shipping or your cards’ condition.</p></details>";
  return h + (rec ? delBtn(rec) : "");
}
function delBtn(rec) { return '<button class="plain danger" data-act="delete" data-id="' + rec.id + '">Delete this index</button>'; }
function ownSeg() { return '<div class="seg small" role="group" aria-label="Index weighting">' + [["value", "As I own it"], ["equal", "Same $ in each card"]].map(function (w) { return '<button data-own="' + w[0] + '" aria-pressed="' + (w[0] === st.own) + '">' + w[1] + "</button>"; }).join("") + "</div>"; }
function shareBox(rec, many) {
  return '<section class="card hero" id="share"><h2>Who can see it</h2><div class="seg small" role="group" aria-label="Who can see it"><button data-act="private" aria-pressed="' + !rec.pub + '">Private</button><button data-act="public" aria-pressed="' + !!rec.pub + '">Public</button></div>' + (rec.pub ?
    '<p class="meta">Anyone with this link can see the name and the cards' + (many ? (rec.qty ? ", and how many copies you own" : ", but not how many copies you own") : "") + ". What you paid is never shared.</p>" + '<input id="url" readonly aria-label="Link to your index" value="' + esc(shareUrl(rec)) + '">' + (many ? '<label class="check"><input type="checkbox" id="shareqty"' + (rec.qty ? " checked" : "") + "> Include how many copies I own</label>" : "") +
    '<button class="more" data-act="copy">Copy link</button><p class="meta">If you edit your index, share the link again. Switching to private removes the link from here, but links you already sent keep working.</p>' :
    '<p class="meta">Only you can see this, in this browser.</p>') + "</section>";
}

/* ---------- the builder ---------- */
var dr = null; // the index being built: { id, mode, cards, title, paid, qs, find, missed }
function startDraft(qs) {
  var p = new URLSearchParams(qs), rec = p.get("edit") && Indexes.get(p.get("edit")), d = new URLSearchParams(rec ? rec.q : qs);
  dr = { id: rec ? rec.id : "", paid: rec && rec.paid || "", title: d.get("title") || "", cards: {}, find: "", missed: null, paste: !!p.get("paste"), qs: d.toString() };
  ["edit", "from", "add", "rules", "paste"].forEach(function (k) { d.delete(k); });
  var hasRules = ["set", "rarity", "version", "champion", "name", "min", "max", "top"].some(function (k) { return d.get(k); });
  dr.mode = p.get("rules") || hasRules ? "rules" : "cards";
  var got = Indexes.decode(d.get("c")); Object.keys(got).forEach(function (k) { if (BY[k]) dr.cards[k] = got[k]; });
  if (p.get("from") === "watchlist") { Object.keys(Watch.all()).forEach(function (k) { if (BY[k]) dr.cards[k] = 1; }); dr.title = dr.title || "My watchlist"; }
  if (BY[p.get("add")]) dr.cards[p.get("add")] = 1;
}
function chipset(p, name, label, vals) { var on = p.getAll(name).map(function (x) { return x.toLowerCase(); }); return "<legend>" + label + '</legend><div class="chips">' + vals.map(function (v) { return '<label><input type="checkbox" name="' + name + '" value="' + esc(v) + '"' + (on.indexOf(v.toLowerCase()) >= 0 ? " checked" : "") + "><span>" + esc(v) + "</span></label>"; }).join("") + "</div>"; }
function builder() {
  var p = new URLSearchParams(dr.qs), rules = dr.mode === "rules", champs = [];
  CARDS.forEach(function (c) { var n = c.ch.replace("Rek'sai", "Rek'Sai"); if (n && champs.indexOf(n) < 0) champs.push(n); }); champs.sort();
  function num(name, label, ph) { return "<label>" + label + '<input name="' + name + '" type="number" min="0" step="any" inputmode="decimal" placeholder="' + ph + '" value="' + esc(p.get(name)) + '"></label>'; }
  return '<a class="back" href="' + ROOT + '#/my">‹ My indexes</a><h1 class="title">' + (dr.id ? "Edit your index" : "Build your own index") + '</h1><form id="build" autocomplete="off"><label>Name<input id="dtitle" name="title" maxlength="60" placeholder="My collection" value="' + esc(dr.title) + '"></label>' +
    '<div class="seg" role="group" aria-label="How to choose cards"><button type="button" data-act="mode" data-v="cards" aria-pressed="' + !rules + '">Pick cards</button><button type="button" data-act="mode" data-v="rules" aria-pressed="' + rules + '">Set rules</button></div>' +
    (rules ? '<p class="meta">New cards that match join by themselves. Leave a section blank to include everything.</p><fieldset>' + chipset(p, "set", "Sets", SETS) + "</fieldset><fieldset>" + chipset(p, "rarity", "Rarities", rarities()) + "</fieldset><fieldset>" + chipset(p, "version", "Versions", VERSIONS) + "</fieldset><details" + (p.get("champion") ? " open" : "") + "><summary>Champions</summary><fieldset>" + chipset(p, "champion", "Pick one or more", champs) + "</fieldset></details>" +
      '<label>Card name contains<input name="name" placeholder="e.g. Poro" value="' + esc(p.get("name")) + '"></label><div class="tools">' + num("min", "Price from ($)", "1") + num("max", "Price below ($)", "No limit") + "</div>" + num("top", "Only the most valuable (number of cards)", "All") :
      '<label>Add cards<input id="find" type="search" placeholder="Search by name, e.g. Irelia" value="' + esc(dr.find) + '"></label><div id="found"></div><details id="pastebox"' + (dr.paste ? " open" : "") + '><summary>Paste a list or decklist</summary><p class="meta">One card per line, like “2 Irelia, Fervent”. If you don’t name a version, we use the cheapest printing. Most Commons and Uncommons aren’t tracked yet.</p><textarea id="pastein" aria-label="Your list"></textarea><button type="button" class="more" data-act="paste">Add these cards</button></details><p class="meta" id="pastemsg" role="status"></p><div id="picked"></div>' +
      '<label>What you paid in total (optional, never shared)<input id="dpaid" type="number" min="0" step="any" inputmode="decimal" placeholder="$" value="' + esc(dr.paid) + '"></label>') +
    '<div class="savebar"><span id="sum" class="meta" role="status"></span><button class="cta" type="submit">' + (dr.id ? "Save changes" : "Create index") + "</button></div></form>";
}
function draftQuery() {
  var p = new URLSearchParams(), title = ($("#dtitle") ? $("#dtitle").value : dr.title).trim(); if (title) p.set("title", title);
  if (dr.mode === "cards") { if (Object.keys(dr.cards).length) p.set("c", Indexes.encode(dr.cards)); return p.toString(); }
  new FormData($("#build")).forEach(function (v, k) { if (k !== "title" && String(v).trim()) p.append(k, String(v).trim()); });
  return p.toString();
}
function matches() {
  var words = dr.find.toLowerCase().split(/\s+/).filter(Boolean); if (dr.find.trim().length < 2) return [];
  return CARDS.filter(function (c) { var t = (c.n + " " + c.s + " " + c.r).toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); });
}
function stepper(c) { var q = dr.cards[c.id] || 0; return q ? '<span class="qty"><button type="button" data-act="less" data-id="' + esc(c.id) + '" aria-label="' + esc("One fewer " + c.n) + '">−</button><b>' + q + '</b><button type="button" data-act="plus" data-id="' + esc(c.id) + '" aria-label="' + esc("One more " + c.n) + '">+</button></span>' : '<button type="button" class="buy" data-act="plus" data-id="' + esc(c.id) + '" aria-label="' + esc("Add " + c.n) + '">Add</button>'; }
function pickRow(c) { return '<div class="row">' + thumb(c) + '<span class="grow"><span class="nm">' + esc(c.n) + '</span><span class="meta">' + esc(c.s) + " · " + money(c.p) + "</span></span>" + stepper(c) + "</div>"; }
function builderParts() {
  if (dr.mode === "cards" && $("#found")) {
    var m = matches(), fresh = m.filter(function (c) { return !dr.cards[c.id]; });
    $("#found").innerHTML = dr.find.trim().length < 2 ? "" : m.length ? (fresh.length > 1 ? '<button type="button" class="more" data-act="all">Add all ' + fresh.length + " matching cards</button>" : "") + '<div class="card scroll">' + m.slice(0, 30).map(pickRow).join("") + "</div>" + (m.length > 30 ? '<p class="meta">Showing 30 of ' + m.length + ". Keep typing to narrow it down.</p>" : "") : '<p class="meta">No tracked cards match.</p>';
    var ids = Object.keys(dr.cards).sort(function (a, b) { return BY[b].p * dr.cards[b] - BY[a].p * dr.cards[a]; });
    $("#picked").innerHTML = ids.length ? '<h2>In your index</h2><div class="card scroll tall">' + ids.map(function (k) { return pickRow(BY[k]); }).join("") + "</div>" : "";
  }
  var f = customFund(draftQuery()), empty = dr.mode === "cards" && !f.list, held = empty ? [] : heldNow(f), ch = held.length ? Core.change(levels(f), from) : { pct: null };
  $("#sum").innerHTML = held.length ? "<b>" + held.length + (held.length === 1 ? " card" : " cards") + "</b> · " + money(worth(f)) + (ch.pct == null ? "" : "<br>" + pct(ch.pct) + " " + (ch.partial ? "since " + day(DATES[ch.at]) : rangeText())) : dr.mode === "cards" ? "Add at least one card" : "No cards match";
}
function draftInput(t) {
  if (!dr || !t.closest || !t.closest("#build")) return;
  if (t.id === "find") dr.find = t.value; else if (t.id === "dtitle") { dr.title = t.value; return; } else if (t.id === "dpaid") { dr.paid = t.value; return; } else if (t.id === "pastein") return;
  builderParts();
}
function addPicked(got) { // {id: copies}; returns how many didn't fit
  var left = 0; Object.keys(got).forEach(function (k) { if (!dr.cards[k] && Object.keys(dr.cards).length >= Indexes.CARDS_MAX) left++; else dr.cards[k] = Math.min(Indexes.QTY_MAX, (dr.cards[k] || 0) + got[k]); });
  if (left) $("#pastemsg").textContent = "An index can hold " + Indexes.CARDS_MAX + " different cards, so " + left + " were left out.";
  return left;
}
var FULL = "You can save up to " + Indexes.MAX + " indexes. Delete one to make room.", BLOCKED = "Your browser is blocking storage, so this can’t be saved. Try outside private browsing.";
function saveDraft() {
  var q = draftQuery(), f = customFund(q), msg = $("#sum");
  if (dr.mode === "cards" ? !f.list : !heldNow(f).length) { msg.textContent = dr.mode === "cards" ? "Add at least one card first." : "No cards match these rules."; return; }
  if (!new URLSearchParams(q).get("title")) { var p = new URLSearchParams(q); p.set("title", "My index"); q = p.toString(); }
  var paid = parseFloat(dr.paid), r = Indexes.put({ id: dr.id, q: q, paid: paid > 0 ? paid : null });
  if (typeof r === "string") { msg.textContent = r === "full" ? FULL : BLOCKED; return; }
  go(ROOT + "#/my/" + r.id);
}
function addPage(c) {
  if (!c) return missing();
  var mine = Indexes.all().filter(function (r) { return new URLSearchParams(r.q).get("c"); });
  return '<a class="back" href="' + cardHref(c) + '">‹ ' + esc(c.n) + '</a><h1 class="title">Add to an index</h1>' + (mine.length ? '<div class="ways">' + mine.map(function (r) { var f = customFund(r.q), has = f.cards.indexOf(c) >= 0; return '<button class="way" data-act="addto" data-id="' + r.id + '" data-card="' + esc(c.id) + '"><b>' + esc(f.name) + "</b><span>" + (has ? "You have " + copies(f, c) + ". Tap to add another." : f.cards.length + " cards. Tap to add.") + "</span></button>"; }).join("") + "</div>" : "") +
    '<a class="more" href="' + ROOT + "#/new?add=" + encodeURIComponent(c.id) + '">Start a new index with this card</a><p class="meta" id="authmsg" role="status"></p>';
}
function current() { var m = /^#\/my\/([a-z0-9]+)/.exec(location.hash); return m ? Indexes.get(m[1]) : null; }
function flash(b, t) { var o = b.textContent; b.textContent = t; setTimeout(function () { b.textContent = o; }, 1800); }
function act(b) {
  var a = b.dataset.act, id = b.dataset.id, rec = current();
  if (a === "mode") { dr.title = $("#dtitle").value; if (dr.mode === "rules") dr.qs = draftQuery(); dr.mode = b.dataset.v; route(true); }
  else if (a === "plus" || a === "less") {
    if (a === "plus") { var one = {}; one[id] = 1; addPicked(one); } else if (--dr.cards[id] < 1) delete dr.cards[id];
    var box = b.closest("#found") ? "#found" : "#picked", sc = [$("#found .scroll"), $("#picked .scroll")].map(function (x) { return x ? x.scrollTop : 0; }); builderParts();
    [$("#found .scroll"), $("#picked .scroll")].forEach(function (x, i) { if (x) x.scrollTop = sc[i]; });
    var again = $(box + ' [data-act="' + a + '"][data-id="' + id + '"]') || $(box + ' [data-id="' + id + '"]'); if (again) again.focus({ preventScroll: true });
  }
  else if (a === "all") { var got = {}; matches().forEach(function (c) { if (!dr.cards[c.id]) got[c.id] = 1; }); addPicked(got); builderParts(); }
  else if (a === "paste") {
    var r = Indexes.paste($("#pastein").value, CARDS), n = Object.keys(r.found).length, left = addPicked(r.found);
    if (!left) $("#pastemsg").textContent = n + (n === 1 ? " card added." : " cards added.") + (r.missed.length ? " Not found: " + r.missed.slice(0, 12).join("; ") + (r.missed.length > 12 ? " and " + (r.missed.length - 12) + " more" : "") + "." : "");
    $("#pastein").value = r.missed.join("\n"); builderParts();
  }
  else if (a === "keep") {
    var k = Indexes.put({ q: location.hash.slice(location.hash.indexOf("?") + 1) }); if (typeof k === "string") { b.insertAdjacentHTML("afterend", '<span class="meta" role="status">' + (k === "full" ? FULL : BLOCKED) + "</span>"); b.disabled = true; } else go(ROOT + "#/my/" + k.id);
  }
  else if (a === "private" || a === "public") { Indexes.put({ id: rec.id, pub: a === "public" }); route(true); }
  else if (a === "copy") {
    var u = $("#url"); u.select();
    (navigator.clipboard ? navigator.clipboard.writeText(u.value) : Promise.reject()).then(function () { flash(b, "Copied"); }, function () { flash(b, document.execCommand("copy") ? "Copied" : "Press and hold the link to copy it"); });
  }
  else if (a === "delete") { if (b.dataset.sure) { Indexes.remove(id); go(ROOT + "#/my"); } else { b.dataset.sure = 1; b.textContent = "Tap again to delete. This can’t be undone."; } }
  else if (a === "addto") {
    var t = Indexes.get(id), q = new URLSearchParams(t.q), cards = Indexes.decode(q.get("c"));
    if (!cards[b.dataset.card] && Object.keys(cards).length >= Indexes.CARDS_MAX) { alertText("That index is full."); return; }
    cards[b.dataset.card] = Math.min(Indexes.QTY_MAX, (cards[b.dataset.card] || 0) + 1); q.set("c", Indexes.encode(cards)); Indexes.put({ id: id, q: q.toString() }); go(ROOT + "#/my/" + id);
  }
  else if (a === "picture") picture(rec ? customFund(rec.q) : customFund(location.hash.slice(location.hash.indexOf("?") + 1)), b);
}
function ownChange(t) {
  if (t.id === "champ") { if (t.value) go(ROOT + "#/custom?" + champQuery(t.value)); return true; }
  if (t.id === "bench") { st.bench = t.value; route(true); return true; }
  if (t.id === "shareqty") { Indexes.put({ id: current().id, qty: t.checked }); route(true); return true; }
  return !!(t.closest && t.closest("#build"));
}
/* a share picture with the % only, never the dollar value */
function picture(f, b) {
  var c = document.createElement("canvas"), x = c.getContext("2d"), W = c.width = 1200, H = c.height = 675, bf = benchFund(f), s = levels(f), bs = levels(bf), a = from, font = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  while (a < s.length && (s[a] == null || bs[a] == null)) a++; if (a >= s.length - 1) { flash(b, "Not enough history yet"); return; }
  var up = function (q) { return q.slice(a).map(function (v) { return (v / q[a] - 1) * 100; }); }, L = [up(s), up(bs)], all = L[0].concat(L[1]), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), last = L[0][L[0].length - 1], m = L[0].length - 1;
  var txt = function (t, px, py, size, col, w, al) { x.font = (w || 400) + " " + size + "px " + font; x.fillStyle = col; x.textAlign = al || "left"; x.fillText(t, px, py); };
  var fit = function (t, size, max) { x.font = "700 " + size + "px " + font; while (t.length > 1 && x.measureText(t).width > max) t = t.slice(0, -2) + "…"; return t; }, sgn = function (v) { return (v > 0 ? "+" : "") + v.toFixed(1) + "%"; };
  x.fillStyle = "#0a171c"; x.fillRect(0, 0, W, H);
  txt(fit(f.name, 54, 1080), 60, 96, 54, "#e6efee", 700); txt(sgn(last), 60, 196, 80, last >= 0 ? "#4cd68a" : "#ff7a7a", 700);
  txt(day(DATES[a], true) + " to " + day(DATES[DATES.length - 1], true), 1140, 160, 26, "#93a8ac", 400, "right"); txt(bf.name + " " + sgn(L[1][m]), 1140, 196, 26, "#e0b255", 600, "right");
  [1, 0].forEach(function (k) { x.beginPath(); L[k].forEach(function (v, i) { var px = 60 + 1080 * i / m, py = 560 - 300 * (v - lo) / (hi - lo || 1); if (i) x.lineTo(px, py); else x.moveTo(px, py); }); x.strokeStyle = k ? "#e0b255" : "#3fd0c9"; x.lineWidth = k ? 3 : 6; x.setLineDash(k ? [10, 8] : []); x.lineJoin = "round"; x.stroke(); });
  txt("Build your own at " + location.host + ROOT.replace(/\/$/, ""), 60, 636, 26, "#3fd0c9", 600); txt("Unofficial Riftbound fan project", 1140, 636, 20, "#93a8ac", 400, "right");
  c.toBlob(function (blob) { var l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = Funds.slugify(f.name || "index") + "-index.png"; l.target = "_blank"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 10000); flash(b, "Image saved"); });
}
function missing() { return '<div class="empty">That page doesn’t exist. <a href="' + ROOT + '#/">Go to the overview</a></div>'; }

/* ---------- routing ---------- */
/* Cards and sets have real addresses (card/…/, set/…/); everything else is #/… on the home page. */
function route(keep) {
  var h = /^#\//.test(location.hash) ? location.hash.slice(2) : "", path = location.pathname.slice(ROOT.length), y = window.scrollY, p, m;
  var cut = h.indexOf("?"), qs = cut < 0 ? "" : h.slice(cut + 1);
  try { p = (cut < 0 ? h : h.slice(0, cut)).split("/").map(decodeURIComponent); } catch (e) { p = ["?"]; }
  if (!h && (m = /^card\/([^/]+)/.exec(path))) { // fall back to the product number, so renamed cards still resolve
    var pid = m[1].split("-").pop(), hit = SLUG[m[1]] || CARDS.filter(function (c) { return c.id.split(":")[0] === pid; })[0]; p = ["card", hit ? hit.id : ""];
  } else if (!h && (m = /^set\/([^/]+)/.exec(path))) p = ["set", m[1]];
  else if (!h && path && path !== "index.html") p = ["?"];
  charts = []; from = Core.startIndex(DATES, RANGES.filter(function (r) { return r[0] === st.range; })[0][1]);
  if (!keep) st.shown = 40;
  var v = p[0] || "overview", tab = { overview: "overview", funds: "funds", fund: "funds", set: "funds", custom: "my", build: "my", my: "my", "new": "my", add: "my", cards: "cards", card: "cards", watchlist: "watchlist" }[v], title = "", html;
  if (v === "overview") html = overview();
  else if (v === "funds") { html = fundsPage(); title = "Index funds"; }
  else if (v === "fund") { html = fundPage(FBY[p[1]]); title = FBY[p[1]] && FBY[p[1]].name + " fund"; }
  else if (v === "set") { var sn = SETS.filter(function (s) { return Funds.slugify(s) === p[1]; })[0]; html = sn && !FBY["set:" + sn] ? '<h1 class="title">' + esc(sn) + "</h1>" : fundPage(FBY["set:" + sn]); title = sn && sn + " card prices"; }
  else if (v === "custom") { html = indexPage(customFund(qs), null); title = customFund(qs).name; }
  else if (v === "my" && p[1]) { var rec = Indexes.get(p[1]); html = rec ? indexPage(customFund(rec.q), rec) : goneIndex(); title = rec && customFund(rec.q).name; }
  else if (v === "my") { html = myPage(); title = "Build your own index"; }
  else if (v === "new" || v === "build") { if (!keep) startDraft(qs); html = builder(); title = "Build your own index"; }
  else if (v === "add") { html = addPage(BY[p[1]]); title = "Add to an index"; }
  else if (v === "cards") { html = cardsPage(); title = "Cards"; }
  else if (v === "card") { html = cardPage(BY[p[1]]); title = BY[p[1]] && BY[p[1]].n + " price"; }
  else if (v === "watchlist") { html = watchPage(); title = "Watchlist"; }
  else html = missing();
  document.title = title ? title + " | " + TITLE : TITLE;
  $("#app").innerHTML = html;
  if ($("#setlist") && v !== "set") $("#setlist").remove();
  if (v === "cards") list();
  if (v === "new" || v === "build") builderParts();
  document.querySelectorAll("nav a").forEach(function (b) { if (b.dataset.t === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  drawAll(); window.scrollTo(0, keep ? y : 0); st.view = v;
}
function go(url) { history.replaceState({ y: window.scrollY }, ""); history.pushState({}, "", url); route(); }
document.addEventListener("click", function (e) {
  var a = e.target.closest("a[href]"); if (!a || !DATES.length || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  if (a.origin !== location.origin || a.pathname.indexOf(ROOT) !== 0 || !/^(card\/.*|set\/.*)?$/.test(a.pathname.slice(ROOT.length))) return;
  if (/^set\//.test(a.pathname.slice(ROOT.length)) && a.closest("footer")) return; // full set page, with its complete card list
  e.preventDefault(); go(a.href);
});
window.addEventListener("popstate", function (e) { if (DATES.length) { route(); window.scrollTo(0, (e.state && e.state.y) || 0); } });
Watch.onchange(function () {
  if (!DATES.length) return;
  document.querySelectorAll("[data-star]").forEach(function (b) { var c = BY[b.dataset.star], big = b.className === "starbig", t = document.createElement("div"); t.innerHTML = star(c, big ? "starbig" : "star"); b.setAttribute("aria-pressed", t.firstChild.getAttribute("aria-pressed")); b.setAttribute("aria-label", t.firstChild.getAttribute("aria-label")); if (big) b.querySelector("span").textContent = t.querySelector("span").textContent; });
  if (st.view === "watchlist") route(true);
});
document.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b || !DATES.length) return;
  if (b.dataset.star) { var sc = BY[b.dataset.star]; if (!Watch.toggle(sc.id, sc.p, DATES[DATES.length - 1])) alertText("Your watchlist is full (300 cards)."); return; }
  if (b.dataset.auth) { auth(b.dataset.auth); return; }
  if (b.dataset.r) { st.range = b.dataset.r; route(true); }
  else if (b.dataset.weight) { st.weight = b.dataset.weight; route(true); }
  else if (b.dataset.own) { st.own = b.dataset.own; route(true); }
  else if (b.id === "more") { st.shown += 40; if ($("#list")) list(); else route(true); }
  else if (b.dataset.act) act(b);
});
document.addEventListener("input", function (e) { if (e.target.id === "q") { st.q = e.target.value; st.shown = 40; list(); } else draftInput(e.target); });
document.addEventListener("change", function (e) {
  var t = e.target; if (t.id === "vs") { st.vs = t.checked; route(true); return; }
  if (ownChange(t)) return;
  if (t.id === "sf") st.set = t.value; else if (t.id === "rf") st.rar = t.value; else if (t.id === "so") st.sort = t.value; else return;
  st.shown = 40; list();
});
function alertText(t) { var m = $("#authmsg") || $("#authmsg2"); if (m) m.textContent = t; }
function busy(p, done) { alertText("One moment…"); p.then(function () { alertText(done || ""); }, function (e) { alertText(e.message); }); }
function auth(what) {
  if (what === "out") busy(Watch.signOut());
  else if (what === "delete") busy(Watch.remove(), "Your account and watchlist are deleted.");
  else { try { sessionStorage.setItem("signing-in", "1"); } catch (e) { /* they land on the overview instead */ } busy(Watch.signIn(what, ROOT), "Taking you to sign in…"); }
}
document.addEventListener("submit", function (e) { if (e.target.id === "build") { e.preventDefault(); saveDraft(); } });
var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(drawAll, 120); });

/* ---------- start ---------- */
// the address bar changes as people move around, so pin the page's relative links first
document.querySelectorAll("nav a, footer a, .brand").forEach(function (x) { x.href = x.href; });
if (AFFILIATE_PREFIX || IMPACT_TAG) $("#ad").innerHTML = '<div class="banner">Affiliate links: this site may earn a commission when you buy through its TCGplayer links.</div>';
function get(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
Promise.all([get(ROOT + "data/latest.json"), get(ROOT + "data/series.json")]).then(function (r) {
  var d = Funds.prepare(r[0], r[1]);
  UPDATED = r[0].updated; DATES = d.dates; CARDS = d.cards; SETS = d.sets;
  CARDS.forEach(function (c) { BY[c.id] = c; SLUG[c.slug] = c; });
  FUNDS = Funds.build(CARDS, SETS); FUNDS.forEach(function (f) { FBY[f.id] = f; });
  var u = new Date(UPDATED);
  $("#sub").textContent = CARDS.length.toLocaleString("en-US") + " cards · updated " + u.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + u.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  try { // back from Google or Discord: return to the watchlist, keeping the one-time code for Supabase to read
    if (sessionStorage.getItem("signing-in") && /[?&](code|error)=/.test(location.search)) history.replaceState({}, "", ROOT + location.search + "#/watchlist");
    sessionStorage.removeItem("signing-in");
  } catch (e) { /* storage blocked */ }
  route(); Watch.start();
}).catch(function (e) {
  if (window.console) console.error(e);
  $("#sub").textContent = ""; $("#app").innerHTML = '<div class="empty"><b>Prices couldn’t be loaded.</b><br>Please reload in a minute.</div>';
});
})();
