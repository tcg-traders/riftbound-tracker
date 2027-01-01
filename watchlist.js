/* Watchlist storage. Works on one device without an account; signing in with Google or Discord keeps it in Supabase. */
var Watch = (function () {
  var MAX = 300, LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js",
    LIB_HASH = "sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p";
  var cards = {}, user = null, state = SUPABASE ? "loading" : "off", sb = null, listeners = [], queue = Promise.resolve(), note = "";

  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  function clean(o) { // keep only well-formed entries
    var out = {}; Object.keys(o && typeof o === "object" ? o : {}).slice(0, MAX).forEach(function (k) {
      var e = o[k]; if (/^\d+:/.test(k) && e && typeof e.p === "number" && /^\d{4}-\d\d-\d\d$/.test(e.t)) { out[k] = { t: e.t, p: e.p }; if (typeof e.g === "number" && e.g > 0) out[k].g = e.g; }
    }); return out;
  }
  function tell() { listeners.forEach(function (f) { f(); }); }
  function keep() { write("watchlist", cards); }
  cards = clean(read("watchlist"));

  function ok(r) { if (r.error) throw r.error; return r.data; }
  function push() { // writes go out one at a time, always with the newest list
    if (!user) return Promise.resolve();
    queue = queue.catch(function () {}).then(function () { if (user) return sb.from("watchlists").upsert({ user_id: user.id, cards: cards }).then(ok); });
    return queue.then(function () { if (state === "error") { state = "in"; tell(); } }, function () { state = "error"; tell(); });
  }
  function signedIn(u) {
    if (user && user.id === u.id) { user = u; return; } // just a refreshed session
    user = u; state = "in"; tell();
    sb.from("watchlists").select("cards").eq("user_id", u.id).maybeSingle().then(ok).then(function (d) {
      if (user !== u) return;
      var cloud = clean(d && d.cards);
      if (read("watchlist-user") === u.id) cards = cloud;       // known device: the account is the truth
      else { // first sign-in here: combine both lists, keeping the account's saved prices
        var both = clean(Object.assign({}, cards, cloud)), grew = Object.keys(both).length > Object.keys(cloud).length;
        cards = both; write("watchlist-user", u.id);
        if (grew) push();
      }
      keep(); tell();
    }).catch(function () { if (user === u) { state = "error"; tell(); } });
  }
  function signedOut() {
    if (user || read("watchlist-user")) { cards = {}; keep(); write("watchlist-user", null); } // don't leave a list behind on a shared device
    user = null; state = "out"; tell();
  }
  function start() {
    if (!SUPABASE) return;
    var back = new URLSearchParams(location.search), failed = back.get("error");
    if (failed) { // came back from Google or Discord without signing in
      note = failed === "access_denied" ? "Sign-in was cancelled." : "Sign-in didn’t work. Please try again.";
      history.replaceState(history.state, "", location.pathname + location.hash);
    }
    var s = document.createElement("script"); s.src = LIB; s.integrity = LIB_HASH; s.crossOrigin = "anonymous";
    s.onerror = function () { state = "down"; tell(); };
    s.onload = function () {
      sb = supabase.createClient(SUPABASE.url, SUPABASE.key, { auth: { flowType: "pkce" } });
      sb.auth.onAuthStateChange(function (event, session) { // leave the library's lock before calling it again
        setTimeout(function () { if (session) signedIn(session.user); else signedOut(); }, 0);
      });
    };
    document.head.appendChild(s);
  }
  function say(p) { return p.then(ok).catch(function () { throw new Error("That didn’t work. Please try again."); }); }

  return {
    start: start, onchange: function (f) { listeners.push(f); },
    has: function (id) { return !!cards[id]; }, all: function () { return cards; }, count: function () { return Object.keys(cards).length; },
    state: function () { return state; }, note: function () { return note; },
    name: function () { if (!user) return ""; var m = user.user_metadata || {}; return user.email || m.full_name || m.name || "your account"; },
    toggle: function (id, price, date) {
      if (cards[id]) delete cards[id];
      else { if (Object.keys(cards).length >= MAX) return false; cards[id] = { t: date, p: price }; }
      keep(); push(); tell(); return true;
    },
    goal: function (id, price) { if (!cards[id]) return; if (price) cards[id].g = price; else delete cards[id].g; keep(); push(); tell(); }, // target price
    signIn: function (provider, home) { // leaves the page, then comes back to `home`
      return say(sb.auth.signInWithOAuth({ provider: provider, options: { redirectTo: location.origin + home } }));
    },
    signOut: function () { return say(queue.catch(function () {}).then(function () { return sb.auth.signOut({ scope: "local" }); })); },
    remove: function () {
      return say(queue.catch(function () {}).then(function () { return sb.rpc("delete_my_account"); })).then(function () { return sb.auth.signOut({ scope: "local" }); }).then(signedOut);
    }
  };
})();
