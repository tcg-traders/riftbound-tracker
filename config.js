/* TCGplayer affiliate links.
   After TCGplayer approves you on Impact, create a tracking link to any TCGplayer page.
   Paste the part up to and including "u=" between the quotes, for example:
     "https://partner.tcgplayer.com/c/1234567/1234567/12345?u="
   Every TCGplayer link on the site then carries your code, and the disclosure
   that TCGplayer and the FTC require appears at the top of the page. */
var AFFILIATE_PREFIX = "";

/* Logins. Paste the firebaseConfig values from the Firebase console here to turn sign-in on.
   These values are meant to be public; firestore.rules is what protects people's data.
   While this is null, watchlists are saved only on each visitor's own device. */
var FIREBASE = null;
if (typeof module !== "undefined") module.exports = { AFFILIATE_PREFIX: AFFILIATE_PREFIX, FIREBASE: FIREBASE };
