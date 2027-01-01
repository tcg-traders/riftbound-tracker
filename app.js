(function () {
"use strict";
var CARDS = [], BY = {}, SETS = [], DATES = [], FUNDS = [], FBY = {}, UPDATED = "";
var RANGES = [["1W", 7], ["1M", 30], ["3M", 91], ["6M", 182], ["1Y", 365], ["Max", Infinity]];
var st = { range: "1M", weight: "equal", q: "", set: "", rar: "", sort: "price", shown: 40, vs: false };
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
/* custom funds live in the address, so they can be bookmarked and shared */
function customFund(qs) {
  var p = new URLSearchParams(qs), sets = p.getAll("set"), rars = p.getAll("rarity"), vers = p.getAll("version");
  var words = (p.get("name") || "").toLowerCase().trim(), min = parseFloat(p.get("min")), max = parseFloat(p.get("max")), top = parseInt(p.get("top"), 10);
  var bits = [sets.join(" + "), rars.join(" + "), vers.join(" + "), words && '"' + words + '"',
    min > 0 && max > 0 ? "$" + min + "–$" + max : min > 0 ? "$" + min + "+" : max > 0 ? "under $" + max : "", top > 0 && "top " + top].filter(Boolean);
  var f = {
    id: "custom?" + qs, custom: qs, g: "Your fund", name: p.get("title") || "Custom fund", d: bits.join(" · ") || "Every tracked card",
    min: min > 0 ? min : null, max: max > 0 ? max : null, top: top > 0 ? top : null, startShare: sets.length === 1 ? 0.4 : 0
  };
  f.cards = CARDS.filter(function (c) {
    return (!sets.length || sets.indexOf(c.s) >= 0) && (!rars.length || rars.indexOf(c.r) >= 0) && (!vers.length || vers.indexOf(c.v || "Standard") >= 0) && (!words || c.n.toLowerCase().indexOf(words) >= 0);
  });
  return f;
}
function levels(f) {
  var k = f.id + "|" + st.weight;
  return cache[k] || (cache[k] = Funds.levels(f, DATES, st.weight));
}
function heldNow(f) {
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
function fundRow(f) {
  var s = levels(f), ch = Core.change(s, from);
  return '<a class="row" href="' + esc(fundHref(f)) + '"><span class="grow"><span class="nm">' + esc(f.name) + '</span><span class="meta">' + heldNow(f).length + " cards" + (ch.partial && ch.pct != null ? " · since " + day(DATES[ch.at]) : "") + "</span></span>" + spark(s) + '<span class="r">' + pct(ch.pct) + "</span></a>";
}
function movers(dir) {
  // over Max, measure each card from its first settled price, since few existed on day one
  var max = st.range === "Max", a = CARDS.map(function (c) { return { c: c, x: Core.change(max ? c.f : c.h, from) }; }).filter(function (o) { return o.x.pct != null && (max || !o.x.partial) && o.c.h[o.x.at] >= 5 && (dir > 0 ? o.x.pct > 0 : o.x.pct < 0); });
  a.sort(function (p, q) { return dir * (q.x.pct - p.x.pct); });
  return a.length ? a.slice(0, 5).map(function (o) { return cardRow(o.c, "", o.x); }).join("") : '<div class="empty">None in this range.</div>';
}
function legend(names) { return '<div class="legend">' + names.map(function (n, k) { return '<span><i class="key' + (k ? " bench" : "") + '"></i>' + esc(n) + "</span>"; }).join("") + "</div>"; }
function stat(l, v) { return "<div><dt>" + l + "</dt><dd>" + v + "</dd></div>"; }
function monthly(s, fmt) {
  var rows = [], prev = null;
  for (var i = 0; i < DATES.length; i++) if (s[i] != null && (i === DATES.length - 1 || DATES[i + 1].slice(0, 7) !== DATES[i].slice(0, 7))) { rows.push([DATES[i], s[i], prev == null ? null : (s[i] / prev - 1) * 100]); prev = s[i]; }
  return '<details><summary>Month by month</summary><table><thead><tr><th>Month end</th><th>' + (fmt === money ? "Price" : "Index") + "</th><th>Change</th></tr></thead><tbody>" + rows.reverse().map(function (r) { return "<tr><td>" + day(r[0], true) + "</td><td>" + fmt(r[1]) + "</td><td>" + pct(r[2]) + "</td></tr>"; }).join("") + "</tbody></table></details>";
}
var idx = function (v) { return v.toFixed(1); };
var RULES = '<details><summary>How the funds work</summary><p>Each fund starts at 100 and holds real cards from the tracked list. Holdings reset on the first day of every month, and when a new release adds many cards. Cards qualify by their price on that day, not today’s, so past winners aren’t picked with hindsight. Cards under $1 are left out.</p><p>A card joins a week after its set’s release, once it has a week of prices. Preorder and launch-week prices swing wildly, so the funds skip them. That also means the usual price drop right after a release isn’t counted.</p><p><b>Same $ in each card</b> shows how the typical card did. <b>One copy of each</b> follows the total cost of the group, so a few expensive cards drive it.</p><p>These are not investments you can buy. They ignore selling fees, shipping and condition, and market prices of rarely sold cards can lag or jump.</p></details>';

/* ---------- pages ---------- */
function overview() {
  var f = FBY.market, s = levels(f), ch = Core.change(s, from);
  var ranked = FUNDS.filter(function (x) { return x.id !== "market" && x.g !== "By champion"; }).map(function (x) { return [x, Core.change(levels(x), from)]; }).filter(function (x) { return x[1].pct != null && (st.range === "Max" || !x[1].partial); }).sort(function (a, b) { return b[1].pct - a[1].pct; });
  var best = ranked.slice(0, 3), worst = ranked.slice(3).slice(-3);
  return '<section class="card hero"><a class="lab" href="' + link(["fund", "market"]) + '">Total Market index ›</a><div class="big">' + idx(s[s.length - 1]) + " " + pct(ch.pct) + '</div><div class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</div>" + chart("c0", [{ name: f.name, s: s }], "pct") + seg() + "</section>" + '<a class="more" href="' + ROOT + 'recap/">See this week’s market recap</a>' + weightSeg() +
    "<h2>Strongest funds</h2><div class=\"card\">" + best.map(function (x) { return fundRow(x[0]); }).join("") + "</div>" + (worst.length ? "<h2>Weakest funds</h2><div class=\"card\">" + worst.map(function (x) { return fundRow(x[0]); }).join("") + "</div>" : "") +
    '<h2>Top gainers</h2><div class="card">' + movers(1) + '</div><h2>Top losers</h2><div class="card">' + movers(-1) + '</div><p class="meta">Gainers and losers were worth $5 or more at the start of the range.' + (st.range === "Max" ? " Max counts from a week after each card’s release." : "") + "</p>";
}
function saved() { try { return JSON.parse(localStorage.getItem("funds") || "[]"); } catch (e) { return []; } }
function fundsPage() {
  var h = seg() + '<p class="meta">Changes are for the ' + rangeText().replace(/^since/, "period since") + "</p>" + weightSeg() + '<a class="more" href="' + ROOT + '#/build">Build your own fund</a>', mine = saved().map(customFund);
  if (mine.length) h += '<h2>Your funds</h2><div class="card">' + mine.map(fundRow).join("") + "</div>";
  ["Market", "By set", "By rarity", "By version", "By price", "By champion"].forEach(function (g) {
    var a = FUNDS.filter(function (f) { return f.g === g; });
    if (g === "By champion" || g === "By rarity" || g === "By version") a.sort(function (x, y) { return (Core.change(levels(y), from).pct || -1e9) - (Core.change(levels(x), from).pct || -1e9); });
    if (a.length) h += "<h2>" + g + '</h2><div class="card">' + a.map(fundRow).join("") + "</div>";
  });
  return h + RULES;
}
function fundPage(f) {
  if (!f) return missing();
  var s = levels(f), held = heldNow(f), ch = Core.change(s, from), q = Core.stats(s, from), eq = st.weight === "equal", sum = held.reduce(function (a, c) { return a + c.p; }, 0), bench = f.id !== "market";
  var h = '<a class="back" href="' + ROOT + '#/funds">‹ Funds</a><h1 class="title">' + esc(f.name) + '</h1><p class="meta">' + esc(f.d) + "</p>";
  if (f.custom != null) h += '<div class="acts"><button class="more" data-save="' + esc(f.custom) + '">' + (saved().indexOf(f.custom) >= 0 ? "Remove from your funds" : "Save to your funds") + '</button><a class="more" href="' + ROOT + '#/build?' + esc(f.custom) + '">Edit</a></div>';
  if (ch.pct == null) return h + seg() + '<div class="card empty">Not enough priced cards match this fund. It needs at least 3 worth $1 or more.</div>';
  h += '<section class="card hero"><div class="big">' + idx(s[s.length - 1]) + " " + pct(ch.pct) + '</div><div class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</div>" + (bench ? legend([f.name, "Total Market"]) : "") +
    chart("c0", [{ name: f.name, s: s }].concat(bench ? [{ name: "Total Market", s: levels(FBY.market) }] : []), "pct") + seg() + "</section>" + weightSeg() +
    '<dl class="stats card">' + stat("Cards held", held.length) + stat("One copy of each", short(sum)) + stat("Highest", idx(q.high)) + stat("Lowest", idx(q.low)) + stat("Biggest drop from a peak", pct(q.drawdown)) + stat("Started", day(DATES[Core.change(s, 0).at], true)) + "</dl>" + monthly(s, idx);
  held.sort(function (a, b) { return b.p - a.p; });
  h += "<h2>Holdings</h2><div class=\"card\">" + held.slice(0, st.shown).map(function (c) { return cardRow(c, eq ? "" : (c.p / sum * 100).toFixed(1) + "% of fund"); }).join("") + "</div>" + moreBtn(held.length);
  return h + RULES;
}
function moreBtn(n) { return n > st.shown ? '<button class="more" id="more">Show more (' + (n - st.shown).toLocaleString("en-US") + " left)</button>" : ""; }
function rel(c) { var i = Core.change(c.h, 0).at; return c.rel && DATES[i] < c.rel ? c.rel : ""; }
function cardPage(c) {
  if (!c) return missing();
  var ch = Core.change(c.h, from), q = Core.stats(c.h, from), all = Core.stats(c.h, 0), first = Core.change(c.h, 0).at;
  var inF = FUNDS.filter(function (f) { return f.id !== "market" && heldNow(f).indexOf(c) >= 0; });
  return '<a class="back" href="' + ROOT + '#/cards">‹ Cards</a><div class="head">' + (/^https:\/\//.test(c.img) ? '<img alt="" src="' + esc(c.img) + '" onerror="this.remove()">' : "") + '<div><h1 class="title">' + esc(c.n) + '</h1><p class="meta">' + esc(c.s) + " · " + esc(c.r) + '</p><div class="big">' + money(c.p) + "</div><div>" + pct(ch.pct) + ' <span class="meta">' + (ch.partial ? "since " + day(DATES[ch.at], true) : rangeText()) + "</span></div>" + '<div class="acts">' + buy(c.u, "cta", "Buy on TCGplayer") + star(c, "starbig") + "</div></div></div>" +
    '<section class="card hero"><label class="check"><input type="checkbox" id="vs"' + (st.vs ? " checked" : "") + "> Compare with Total Market</label>" + (st.vs ? legend(["This card", "Total Market"]) : "") +
    chart("c0", [{ name: "This card", s: c.h }].concat(st.vs ? [{ name: "Total Market", s: levels(FBY.market) }] : []), st.vs ? "pct" : "money") + seg() + "</section>" +
    '<dl class="stats card">' + stat("High in range", money(q.high)) + stat("Low in range", money(q.low)) + stat("All-time high", money(all.high)) + stat("All-time low", money(all.low)) + stat("Biggest drop from a peak", pct(q.drawdown)) + stat("First price", day(DATES[first], true)) + "</dl>" + (rel(c) ? '<p class="meta">' + esc(c.s) + " released " + day(rel(c), true) + ". Earlier prices are preorders and can be unreliable.</p>" : "") + monthly(c.h, money) +
    "<h2>In these funds</h2><div class=\"card\">" + (inF.length ? inF.map(fundRow).join("") : '<div class="empty">Funds only hold cards worth $1 or more.</div>') + "</div>";
}
function account() {
  var s = Watch.state();
  if (s === "off") return '<p class="meta">Saved on this device only.</p>';
  if (s === "loading") return '<p class="meta">Checking your account…</p>';
  if (s === "down") return '<p class="meta">Sign-in isn’t reachable right now. Your list is still saved on this device.</p>';
  if (s === "out") return '<section class="card hero" id="signin"><h2>Sign in to keep your list on every device</h2><button class="more" data-auth="google">Continue with Google</button><form id="login"><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="6" required></label><div class="acts"><button class="cta" type="submit" value="in">Sign in</button><button class="more" type="submit" value="up">Create account</button></div></form><button class="plain" data-auth="reset">Forgot your password?</button><p class="meta" id="authmsg" role="status"></p><p class="meta">See what’s stored in the <a href="' + ROOT + 'privacy/">privacy notice</a>.</p></section>';
  return '<div class="who"><span class="meta">Signed in as ' + esc(Watch.email() || "your account") + (s === "error" ? ". <b>Your last change hasn’t been saved to your account yet.</b>" : "") + '</span><button class="plain" data-auth="out">Sign out</button></div>';
}
function watchPage() {
  var w = Watch.all(), list = Object.keys(w).filter(function (k) { return BY[k]; }).map(function (k) { return BY[k]; });
  list.sort(function (a, b) { return w[a.id].t === w[b.id].t ? b.p - a.p : w[a.id].t < w[b.id].t ? 1 : -1; });
  var sum = list.reduce(function (a, c) { return a + c.p; }, 0);
  return '<h1 class="title">Watchlist</h1>' + (Watch.state() === "out" ? "" : account()) + (list.length ?
    '<dl class="stats card">' + stat("Cards", list.length) + stat("One of each today", money(sum)) + stat("Since you added them", pct((sum / list.reduce(function (a, c) { return a + w[c.id].p; }, 0) - 1) * 100)) + '</dl><div class="card">' +
    list.map(function (c) { return cardRow(c, "", { pct: (c.p / w[c.id].p - 1) * 100, note: money(w[c.id].p) + " when added " + day(w[c.id].t) }); }).join("") + "</div>" :
    '<div class="card empty">Tap the star on any card to watch it here.<br><a href="' + ROOT + '#/cards">Browse cards</a></div>') +
    (Watch.state() === "out" ? account() : "") + (Watch.email() ? '<details><summary>Delete my account</summary><p>This permanently deletes your account and your saved watchlist.</p><button class="more" data-auth="delete">Delete my account</button></details>' : "") + '<p class="meta" id="authmsg2" role="status"></p>';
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
function buildPage(qs) {
  var p = new URLSearchParams(qs);
  function chips(name, vals) { var on = p.getAll(name); return "<fieldset><legend>" + { set: "Sets", rarity: "Rarities", version: "Versions" }[name] + '</legend><div class="chips">' + vals.map(function (v) { return '<label><input type="checkbox" name="' + name + '" value="' + esc(v) + '"' + (on.indexOf(v) >= 0 ? " checked" : "") + "><span>" + esc(v) + "</span></label>"; }).join("") + "</div></fieldset>"; }
  function num(name, label, ph) { return "<label>" + label + '<input name="' + name + '" type="number" min="0" step="any" inputmode="decimal" placeholder="' + ph + '" value="' + esc(p.get(name)) + '"></label>'; }
  return '<a class="back" href="' + ROOT + '#/funds">‹ Funds</a><h1 class="title">Build your own fund</h1><p class="meta">Leave a section blank to include everything.</p><form id="build"><label>Fund name<input name="title" maxlength="60" placeholder="My fund" value="' + esc(p.get("title")) + '"></label>' + chips("set", SETS) + chips("rarity", rarities()) + chips("version", ["Standard", "Signature", "Metal", "Overnumbered", "Alternate art"]) +
    '<label>Card name contains<input name="name" placeholder="e.g. Ahri" value="' + esc(p.get("name")) + '"></label><div class="tools">' + num("min", "Price from ($)", "1") + num("max", "Price below ($)", "No limit") + "</div>" + num("top", "Only the most valuable (number of cards)", "All") + '<button class="cta" type="submit">Create fund</button></form>';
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
  var v = p[0] || "overview", tab = { overview: "overview", funds: "funds", fund: "funds", set: "funds", custom: "funds", build: "funds", cards: "cards", card: "cards", watchlist: "watchlist" }[v], title = "", html;
  if (v === "overview") html = overview();
  else if (v === "funds") { html = fundsPage(); title = "Index funds"; }
  else if (v === "fund") { html = fundPage(FBY[p[1]]); title = FBY[p[1]] && FBY[p[1]].name + " fund"; }
  else if (v === "set") { var sn = SETS.filter(function (s) { return Funds.slugify(s) === p[1]; })[0]; html = sn && !FBY["set:" + sn] ? '<h1 class="title">' + esc(sn) + "</h1>" : fundPage(FBY["set:" + sn]); title = sn && sn + " card prices"; }
  else if (v === "custom") { html = fundPage(customFund(qs)); title = customFund(qs).name; }
  else if (v === "build") { html = buildPage(qs); title = "Build your own fund"; }
  else if (v === "cards") { html = cardsPage(); title = "Cards"; }
  else if (v === "card") { html = cardPage(BY[p[1]]); title = BY[p[1]] && BY[p[1]].n + " price"; }
  else if (v === "watchlist") { html = watchPage(); title = "Watchlist"; }
  else html = missing();
  document.title = title ? title + " | " + TITLE : TITLE;
  $("#app").innerHTML = html;
  if ($("#setlist") && v !== "set") $("#setlist").remove();
  if (v === "cards") list();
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
  if (st.view === "watchlist") { // don't wipe a half-typed sign-in form
    var f = $("#login"); if (f && Watch.state() === "out" && (f.email.value || f.password.value)) return;
    route(true);
  }
});
document.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b || !DATES.length) return;
  if (b.dataset.star) { var sc = BY[b.dataset.star]; if (!Watch.toggle(sc.id, sc.p, DATES[DATES.length - 1])) alertText("Your watchlist is full (300 cards)."); return; }
  if (b.dataset.auth) { auth(b.dataset.auth); return; }
  if (b.dataset.r) { st.range = b.dataset.r; route(true); }
  else if (b.dataset.weight) { st.weight = b.dataset.weight; route(true); }
  else if (b.id === "more") { st.shown += 40; if ($("#list")) list(); else route(true); }
  else if (b.dataset.save != null) {
    var a = saved(), i = a.indexOf(b.dataset.save); if (i >= 0) a.splice(i, 1); else a.push(b.dataset.save);
    try { localStorage.setItem("funds", JSON.stringify(a)); } catch (x) { /* private mode: the address still works as a bookmark */ }
    route(true);
  }
});
document.addEventListener("input", function (e) { if (e.target.id === "q") { st.q = e.target.value; st.shown = 40; list(); } });
document.addEventListener("change", function (e) {
  var t = e.target; if (t.id === "vs") { st.vs = t.checked; route(true); return; }
  if (t.id === "sf") st.set = t.value; else if (t.id === "rf") st.rar = t.value; else if (t.id === "so") st.sort = t.value; else return;
  st.shown = 40; list();
});
function alertText(t) { var m = $("#authmsg") || $("#authmsg2"); if (m) m.textContent = t; }
function busy(p, done) { alertText("One moment…"); p.then(function () { alertText(done || ""); }, function (e) { alertText(e.message); }); }
function auth(what) {
  if (what === "google") busy(Watch.google());
  else if (what === "out") busy(Watch.signOut());
  else if (what === "delete") busy(Watch.remove(), "Your account and watchlist are deleted.");
  else { var f = $("#login"); if (!f.email.value || !f.email.checkValidity()) { alertText("Type your email above first."); f.email.focus(); return; } busy(Watch.reset(f.email.value), "If that email has an account, a reset link is on its way."); }
}
document.addEventListener("submit", function (e) {
  if (e.target.id === "login") { e.preventDefault(); var f = e.target, up = e.submitter && e.submitter.value === "up"; busy(Watch[up ? "signUp" : "signIn"](f.email.value, f.password.value)); return; }
  if (e.target.id !== "build") return; e.preventDefault();
  var p = new URLSearchParams(); new FormData(e.target).forEach(function (v, k) { if (String(v).trim()) p.append(k, String(v).trim()); });
  go(ROOT + "#/custom?" + p.toString());
});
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
  route(); Watch.start();
}).catch(function (e) {
  if (window.console) console.error(e);
  $("#sub").textContent = ""; $("#app").innerHTML = '<div class="empty"><b>Prices couldn’t be loaded.</b><br>Please reload in a minute.</div>';
});
})();
