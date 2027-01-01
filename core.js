/* Price series and index-fund maths. No page code here, so it can be tested alone. */
var Core = (function () {
  // [start index, first price, daily differences...] in cents -> array aligned to all dates, null before start
  function unpack(row, n) {
    var out = new Array(n).fill(null);
    if (!row) return out;
    var v = 0;
    for (var i = 1; i < row.length; i++) { v += row[i]; out[row[0] + i - 1] = v / 100; }
    return out;
  }

  /* Index fund level per day, starting at 100.
     prices: one unpacked array per candidate card.
     o.weight "value" = one copy of every card; "equal" = the same dollars in every card.
     o.min / o.max / o.top choose holdings by their price ON THE REBALANCE DAY, never by
     today's price, so winners aren't picked with hindsight.
     Holdings are reset on the first day of each month, and when a release grows the pool by 25%.
     o.qty: copies of each card, for "value". o.list: a hand-picked list, which starts with its first
     priced card and takes in each later one the day it gets a price.
     o.start: the first day, for a fund that keeps the cards it began with and is never reset.
     o.startShare: wait until this share of the pool has a price before starting. */
  function fund(prices, dates, o) {
    var n = dates.length, out = new Array(n).fill(null);
    var hold = null, level = 100, poolAt = 0;
    var need = Math.max(o.list ? 1 : 3, Math.ceil((o.startShare || 0) * prices.length));
    for (var d = 0; d < n; d++) {
      if (o.start && dates[d] < o.start) continue;
      if (hold) {
        var a = 0, b = 0;
        for (var h = 0; h < hold.length; h++) {
          var p = prices[hold[h][0]][d];
          if (o.weight === "equal") { a += p / hold[h][1]; b += 1; } else { var q = o.qty ? o.qty[hold[h][0]] : 1; a += p * q; b += hold[h][1] * q; }
        }
        out[d] = level * a / b;
      }
      if (hold && o.start) continue;
      var pool = 0;
      for (var i = 0; i < prices.length; i++) if (prices[i][d] != null) pool++;
      if (!hold && pool < need) continue;
      if (hold && dates[d].slice(0, 7) === dates[d - 1].slice(0, 7) && (o.list ? pool <= poolAt : pool < poolAt * 1.25)) continue;
      var next = holdings(prices, d, o);
      if (next.length < (hold || o.list ? 1 : 3)) continue;
      if (hold) level = out[d]; else out[d] = level;
      hold = next; poolAt = pool;
    }
    return out;
  }

  /* What funds see: a card's prices starting a week after its set's release and a week after
     its own first price. Preorder and launch-week prices are erratic and sometimes plain wrong. */
  function settled(h, dates, release) {
    var i = 0; while (i < h.length && h[i] == null) i++;
    if (i === h.length) return h;
    var from = Math.max(Date.parse(dates[i]), Date.parse(release) || 0) + 7 * 864e5;
    return h.map(function (v, k) { return Date.parse(dates[k]) >= from ? v : null; });
  }

  // [[card position, price], ...] that qualify on day d
  function holdings(prices, d, o) {
    var next = [], min = o.min == null ? 1 : o.min, max = o.max == null ? Infinity : o.max;
    for (var i = 0; i < prices.length; i++) {
      var p = prices[i][d];
      if (p != null && p >= min && p < max) next.push([i, p]);
    }
    if (o.top) next = next.sort(function (x, y) { return y[1] - x[1]; }).slice(0, o.top);
    return next;
  }

  // position of the last date on or before (last date - days); 0 for days = Infinity
  function startIndex(dates, days) {
    if (days === Infinity) return 0;
    var t = Date.parse(dates[dates.length - 1]) - days * 864e5, k = 0;
    for (var i = 0; i < dates.length; i++) if (Date.parse(dates[i]) <= t) k = i;
    return k;
  }

  // change in % from day `from`, or from the first price after it. partial = started later than `from`
  function change(s, from) {
    var i = from, last = s[s.length - 1];
    while (i < s.length && s[i] == null) i++;
    if (i >= s.length - 1 || last == null) return { pct: null, partial: i > from, at: i };
    return { pct: (last / s[i] - 1) * 100, partial: i > from, at: i };
  }

  function stats(s, from) {
    var hi = -Infinity, lo = Infinity, peak = -Infinity, dd = 0;
    for (var i = from; i < s.length; i++) {
      var v = s[i]; if (v == null) continue;
      if (v > hi) hi = v; if (v < lo) lo = v; if (v > peak) peak = v;
      dd = Math.min(dd, v / peak - 1);
    }
    return { high: hi, low: lo, drawdown: dd * 100 };
  }

  return { unpack: unpack, settled: settled, fund: fund, holdings: holdings, startIndex: startIndex, change: change, stats: stats };
})();
if (typeof module !== "undefined") module.exports = Core;
