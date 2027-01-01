/* Card facts and fund definitions, shared by the website (app.js) and the page builder (build.js). */
var Funds = (function () {
  var C = typeof Core !== "undefined" ? Core : require("./core.js"), P = typeof Pictures !== "undefined" ? Pictures : require("./images.js");

  var DOMAINS = ["Fury", "Calm", "Mind", "Body", "Chaos", "Order"];
  function slugify(s) { return s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function slug(c) { return slugify(c.n) + "-" + c.id.split(":")[0]; }
  function champion(n) { var i = n.indexOf(","); return i > 0 ? n.slice(0, i).replace("Rek'sai", "Rek'Sai") : ""; }
  function version(n) {
    return /Signature\)/.test(n) ? "Signature" : /\(Metal\)/.test(n) ? "Metal" : /Overnumbered\)/.test(n) ? "Overnumbered" : /\(Alternate Art\)/.test(n) ? "Alternate art" : "";
  }

  function picture(c) { var pid = c.id.split(":")[0], u = P.url(pid, 400); if (u) { c.img = u; c.large = P.url(pid, 744); c.standin = P.note(pid) !== null ? P.note(pid) : c.sealed ? "Shows the single box. This product is a case of them." : /\/\//.test(c.n) ? "Shows one side of this double-sided token." : "Shows the card’s regular printing. We don’t have a picture of this exact version."; } }

  // latest.json + series.json -> { dates, cards, sets }
  function prepare(latest, series) {
    var dates = series.dates, rel = {};
    latest.sets.forEach(function (s) { rel[s.name] = s.published; });
    var cards = latest.cards.filter(function (c) { return series.s[c.id]; }), plain = {};
    cards.forEach(function (c) { if (/:Normal$/.test(c.id)) plain[c.id.split(":")[0]] = 1; });
    cards.forEach(function (c) {
      c.h = C.unpack(series.s[c.id], dates.length); c.rel = rel[c.s]; c.f = C.settled(c.h, dates, c.rel);
      picture(c); c.slug = slug(c); c.foil = /:Foil$/.test(c.id);
      if (!plain[c.id.split(":")[0]]) c.n = c.n.replace(/ \(Foil\)$/, ""); // only say "Foil" when there is a plain one too
      c.v = version(c.n); c.ch = champion(c.n); c.d = c.d || []; c.g = c.g || []; c.t = c.t || "";
      c.base = c.n.replace(/\s*\([^)]*\)/g, "").trim(); c.token = /Token/.test(c.t) || /\/\//.test(c.n); c.soon = c.rel > dates[dates.length - 1];
    });
    var sets = latest.sets.slice().sort(function (a, b) { return a.published < b.published ? 1 : -1; })
      .map(function (s) { return s.name; }).filter(function (n) { return cards.some(function (c) { return c.s === n; }); });
    var sealed = (latest.sealed || []).filter(function (c) { return series.s[c.id]; });
    sealed.forEach(function (c) {
      c.sealed = true; picture(c); c.slug = slug(c); c.h = C.unpack(series.s[c.id], dates.length); c.f = c.h; c.r = "Sealed"; c.v = c.ch = c.t = ""; c.d = []; c.g = []; c.base = c.n;
    });
    return { dates: dates, cards: cards, sets: sets, released: rel, sealed: sealed, soon: latest.soon || [] };
  }

  // RB 200 <year>: the 200 most valuable cards on the first day of each year we have from its start, never changed afterwards
  function yearly(CARDS, dates) {
    var out = [], h = CARDS.map(function (c) { return c.f; }), last = +dates[dates.length - 1].slice(0, 4);
    for (var y = last; y >= 2026; y--) {
      var d = 0; while (d < dates.length && dates[d] < y + "-01-01") d++;
      if (d === dates.length || dates[d].slice(0, 4) !== String(y)) continue;
      var pick = C.holdings(h, d, { top: 200 }); var pool = C.holdings(h, d, {}).length;
      if (pick.length < 200) continue;
      out.push({ id: "rb200:" + y, g: "RB 200", name: "RB 200 " + y, year: y, start: dates[d], top: 200, d: "The 200 most expensive cards when " + y + " began. The list never changes." + (pool < 300 ? " Only " + pool + " cards were worth $1 or more then, so most of them made it." : ""), cards: pick.map(function (x) { return CARDS[x[0]]; }) });
    }
    return out;
  }
  function build(CARDS, SETS, dates) {
    var out = [];
    function add(f) {
      f.cards = CARDS.filter(f.test);
      var held = f.cards.filter(function (c) { return c.p >= (f.min == null ? 1 : f.min) && c.p < (f.max || Infinity); }).length;
      if (held >= (f.least || 5)) out.push(f);
    }
    var any = function () { return true; };
    add({ id: "market", g: "Market", name: "Total Market", d: "Every tracked card worth $1 or more", test: any });
    add({ id: "top50", g: "Market", name: "Rift 50", d: "The 50 most valuable cards, reselected each month", test: any, top: 50 });
    if (dates) out = out.concat(yearly(CARDS, dates));
    SETS.forEach(function (s) { add({ id: "set:" + s, set: s, g: "By set", name: s, d: "Cards from " + s, startShare: 0.4, test: function (c) { return c.s === s; } }); });
    DOMAINS.forEach(function (d) { add({ id: "domain:" + d, g: "By domain", name: d, d: "Every " + d + " card, including two-domain cards", test: function (c) { return c.d.indexOf(d) >= 0; } }); });
    var rars = []; CARDS.forEach(function (c) { if (rars.indexOf(c.r) < 0) rars.push(c.r); });
    rars.forEach(function (r) { add({ id: "rarity:" + r, g: "By rarity", name: r, d: r + " cards from every set", test: function (c) { return c.r === r; } }); });
    ["Signature", "Metal", "Overnumbered", "Alternate art"].forEach(function (v) { add({ id: "version:" + v, g: "By version", name: v, d: v + " versions from every set", test: function (c) { return c.v === v; } }); });
    [["Under $10", 1, 10], ["$10 to $50", 10, 50], ["$50 to $250", 50, 250], ["$250 and up", 250, null]].forEach(function (t) {
      add({ id: "price:" + t[0], g: "By price", name: t[0], d: "Cards in this price band when each month begins" + (t[1] === 1 ? " ($1 minimum)" : ""), test: any, min: t[1], max: t[2] });
    });
    var ch = {}; CARDS.forEach(function (c) { if (c.ch) ch[c.ch] = 1; });
    Object.keys(ch).sort().forEach(function (n) { add({ id: "champion:" + n, g: "By champion", name: n, d: "Every tracked " + n + " card", least: 4, test: function (c) { return c.ch === n; } }); });
    return out;
  }
  function levels(f, dates, weight) {
    return C.fund(f.cards.map(function (c) { return c.f; }), dates, { weight: weight, min: f.min, max: f.max, top: f.top, start: f.start, startShare: f.startShare, list: f.list, qty: f.qty });
  }
  return { DOMAINS: DOMAINS, slugify: slugify, slug: slug, prepare: prepare, build: build, levels: levels };
})();
if (typeof module !== "undefined") module.exports = Funds;
