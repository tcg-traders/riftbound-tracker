/* Watchlist storage. Works on one device without an account; signing in keeps it in Firebase. */
var Watch = (function () {
  var MAX = 300, V = "https://www.gstatic.com/firebasejs/13.5.1/";
  var cards = {}, user = null, state = FIREBASE ? "loading" : "off", fb = null, listeners = [], queue = Promise.resolve();

  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  function clean(o) { // keep only well-formed entries
    var out = {}; Object.keys(o && typeof o === "object" ? o : {}).slice(0, MAX).forEach(function (k) {
      var e = o[k]; if (/^\d+:/.test(k) && e && typeof e.p === "number" && /^\d{4}-\d\d-\d\d$/.test(e.t)) out[k] = { t: e.t, p: e.p };
    }); return out;
  }
  function tell() { listeners.forEach(function (f) { f(); }); }
  function keep() { write("watchlist", cards); }
  cards = clean(read("watchlist"));

  function ref() { return fb.store.doc(fb.db, "watchlists", user.uid); }
  function push() { // writes go out one at a time, always with the newest list
    if (!user) return Promise.resolve();
    queue = queue.catch(function () {}).then(function () { if (user) return fb.store.setDoc(ref(), { cards: cards }); });
    return queue.then(function () { if (state === "error") { state = "in"; tell(); } }, function () { state = "error"; tell(); });
  }
  function signedIn(u) {
    user = u; state = "in"; tell();
    return fb.store.getDoc(ref()).then(function (d) {
      if (user !== u) return;
      var cloud = clean(d.exists() ? d.data().cards : {});
      if (read("watchlist-user") === u.uid) cards = cloud;      // known device: the account is the truth
      else { // first sign-in here: combine both lists, keeping the earlier saved price
        var both = Object.assign({}, cards, cloud), grew = Object.keys(both).length > Object.keys(cloud).length;
        cards = clean(both); write("watchlist-user", u.uid);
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
    if (!FIREBASE) return;
    Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore-lite.js")]).then(function (m) {
      var app = m[0].initializeApp(FIREBASE);
      fb = { auth: m[1], a: m[1].getAuth(app), store: m[2], db: m[2].getFirestore(app) };
      m[1].onAuthStateChanged(fb.a, function (u) { if (u) signedIn(u); else signedOut(); });
    }).catch(function () { state = "down"; tell(); });
  }

  var WORDS = {
    "auth/invalid-credential": "That email and password don’t match.", "auth/wrong-password": "That email and password don’t match.", "auth/user-not-found": "That email and password don’t match.",
    "auth/email-already-in-use": "That email already has an account. Try signing in.", "auth/weak-password": "Use at least 6 characters for the password.",
    "auth/invalid-email": "That doesn’t look like an email address.", "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.", "auth/network-request-failed": "Couldn’t connect. Check your internet and try again.",
    "auth/requires-recent-login": "For safety, sign out, sign back in, and then delete your account."
  };
  function say(p) { return p.catch(function (e) { if (/popup-closed|cancelled-popup/.test(e.code)) return; throw new Error(WORDS[e.code] || "That didn’t work. Please try again."); }); }

  return {
    start: start, onchange: function (f) { listeners.push(f); },
    has: function (id) { return !!cards[id]; }, all: function () { return cards; }, count: function () { return Object.keys(cards).length; },
    state: function () { return state; }, email: function () { return user && user.email; },
    toggle: function (id, price, date) {
      if (cards[id]) delete cards[id];
      else { if (Object.keys(cards).length >= MAX) return false; cards[id] = { t: date, p: price }; }
      keep(); push(); tell(); return true;
    },
    google: function () { return say(fb.auth.signInWithPopup(fb.a, new fb.auth.GoogleAuthProvider())); },
    signIn: function (e, p) { return say(fb.auth.signInWithEmailAndPassword(fb.a, e, p)); },
    signUp: function (e, p) { return say(fb.auth.createUserWithEmailAndPassword(fb.a, e, p)); },
    reset: function (e) { return say(fb.auth.sendPasswordResetEmail(fb.a, e)); },
    signOut: function () { return say(queue.catch(function () {}).then(function () { return fb.auth.signOut(fb.a); })); },
    remove: function () { // the list goes first, while this person may still touch it
      var u = user, old = cards;
      if (Date.now() - Date.parse(u.metadata.lastSignInTime) > 4 * 60e3) return Promise.reject(new Error(WORDS["auth/requires-recent-login"]));
      return say(queue.catch(function () {}).then(function () { return fb.store.deleteDoc(ref()); }).then(function () { return fb.auth.deleteUser(u); }).catch(function (e) { cards = old; push(); throw e; }));
    }
  };
})();
