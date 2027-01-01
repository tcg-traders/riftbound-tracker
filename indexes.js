/* Visitors' own indexes: how they are written into a link, saved on the device, and read from a pasted list.
   An index is a short query string. "c" holds picked cards; anything else is a rule (set, rarity, champion...). */
var Indexes = (function () {
  var MAX = 30, CARDS_MAX = 2500, QTY_MAX = 999;

  /* {"664885:Foil": 2, "689170:Normal": 1} <-> "e91x_2.iob-"
     Product numbers in order, each as the step from the one before it in base 36. "-" = Normal, "_2" = two copies. */
  function encode(cards, noQty) {
    var last = 0;
    return Object.keys(cards).map(function (k) { var a = k.split(":"); return [+a[0], a[1], cards[k]]; })
      .sort(function (a, b) { return a[0] - b[0] || (a[1] < b[1] ? -1 : 1); })
      .map(function (x) { var s = (x[0] - last).toString(36) + (x[1] === "Normal" ? "-" : "") + (x[2] > 1 && !noQty ? "_" + x[2] : ""); last = x[0]; return s; }).join(".");
  }
  function decode(s) {
    var out = {}, last = 0;
    String(s || "").split(".").slice(0, CARDS_MAX).forEach(function (t) {
      var m = /^([0-9a-z]{1,8})(-?)(?:_(\d{1,3}))?$/.exec(t); if (!m) return;
      last += parseInt(m[1], 36); out[last + (m[2] ? ":Normal" : ":Foil")] = Math.max(1, +m[3] || 1);
    });
    return out;
  }

  /* ---------- saved on this device ---------- */
  function read() { try { return JSON.parse(localStorage.getItem("indexes")) || []; } catch (e) { return []; } }
  var list = null;
  function all() {
    if (list) return list;
    var a = read(); list = (Array.isArray(a) ? a : []).filter(function (r) { return r && /^[a-z0-9]{4,12}$/.test(r.id) && typeof r.q === "string"; }).slice(0, MAX);
    try { // funds saved by the first version of the builder
      var old = JSON.parse(localStorage.getItem("funds") || "[]");
      if (Array.isArray(old) && old.length) { old.forEach(function (q) { if (typeof q === "string" && list.length < MAX) list.push({ id: newId(), q: q, pub: false }); }); if (store()) localStorage.removeItem("funds"); }
    } catch (e) { /* storage blocked */ }
    return list;
  }
  function newId() { return Math.random().toString(36).slice(2, 10).padEnd(6, "0"); }
  function store() { try { localStorage.setItem("indexes", JSON.stringify(list)); return true; } catch (e) { return false; } }
  function get(id) { return all().filter(function (r) { return r.id === id; })[0]; }
  function put(r) { // returns the saved record, "full" or "blocked"
    var old = r.id && get(r.id);
    if (old) Object.assign(old, r);
    else { if (all().length >= MAX) return "full"; old = Object.assign({ pub: false }, r, { id: newId() }); list.push(old); }
    return store() ? old : "blocked";
  }
  function remove(id) { list = all().filter(function (r) { return r.id !== id; }); store(); }
  function shared(r) { // the query for a public link
    var p = new URLSearchParams(r.q); if (p.get("c") && !r.qty) p.set("c", encode(decode(p.get("c")), true));
    return p.toString();
  }

  /* ---------- "2 Irelia, Fervent" per line -> cards ---------- */
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(foil\)/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function paste(text, CARDS) {
    var by = {}, found = {}, missed = [];
    CARDS.forEach(function (c) {
      var full = norm(c.n), bare = norm(c.n.replace(/\s*\([^)]*\)/g, ""));
      (by[full] = by[full] || []).push(c); if (bare !== full) (by["~" + bare] = by["~" + bare] || []).push(c);
    });
    // without a version in the name, take the cheapest printing: that's the one most people own
    function cheapest(a) { return a && a.slice().sort(function (x, y) { return x.p - y.p; })[0]; }
    text.split(/\r?\n/).slice(0, 1000).forEach(function (line) {
      var t = line.trim(), m = /^(\d{1,3})\s*x?\s+(.+)$/i.exec(t), q = 1, name = t;
      if (!t || /^[^a-z]*$/i.test(t) || /:$/.test(t)) return;
      if (m) { q = +m[1]; name = m[2]; } else if ((m = /^(.+?)\s+x\s?(\d{1,3})$/i.exec(t))) { name = m[1]; q = +m[2]; }
      var k = norm(name), c = cheapest(by[k]) || cheapest(by["~" + k]);
      if (c) found[c.id] = Math.min(QTY_MAX, (found[c.id] || 0) + Math.max(1, q)); else missed.push(name);
    });
    return { found: found, missed: missed };
  }
  return { encode: encode, decode: decode, all: all, get: get, put: put, remove: remove, shared: shared, paste: paste, MAX: MAX, CARDS_MAX: CARDS_MAX, QTY_MAX: QTY_MAX };
})();
if (typeof module !== "undefined") module.exports = Indexes;
