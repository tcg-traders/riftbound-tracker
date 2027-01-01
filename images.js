/* Pictures for products TCGplayer has none for: product number -> Riot's own image of the card, from the official gallery at
   playriftbound.com. Some show the regular printing rather than the exact version, and the card page says so. */
var Pictures = (function () {
  var M = {
    "662891": "56457c7986d3f140b7123a988149cc30a83493a7",
    "662892": "ffe064e002d3b9a366748eb85102a769b2545835",
    "662894": "f57c14381b126e9f5a7b5bc4913151cb24c14fc3",
    "662895": "5b9a904048b7fb936377844ec2d31564b7fedf81",
    "663004": "64b9df938587aa93a3d0769a349d9b0cc6942dc2",
    "678181": "34661f9fff9e12addbfa320a88b794fcffd6652f",
    "678182": "f420625850dc43c96e29b6d85b6581c7ccb6126c",
    "678183": "e0337944fa56c357ab3b9a822064a8f58ead8315",
    "678184": "402fa10965dbee64aa1ddef654e4b9d9a5ccd28e",
    "678185": "10804d84483e8813a6b5277e4527ac148bbabdd0",
    "678186": "64b9df938587aa93a3d0769a349d9b0cc6942dc2",
    "678187": "64b9df938587aa93a3d0769a349d9b0cc6942dc2",
    "678188": "e878c39b562a4e870e93b819c6d85cdf3fdc5238",
    "680260": "18c0818cbbfdf26a1237b4f7703b1f035f47b014",
    "680286": "9f487e8a76e6e6b9f2e32de0c9c147be42f49e59",
    "680411": "f50d32a202375bf09781ae578db107abe84937e0",
    "685261": "d09a797345659a1853d6d12910cf3c634990ea0c",
    "689168": "f57c14381b126e9f5a7b5bc4913151cb24c14fc3",
    "689169": "5b9a904048b7fb936377844ec2d31564b7fedf81",
    "689171": "ffe064e002d3b9a366748eb85102a769b2545835",
    "689188": "c6ddf49d7249bc8ac194fd9b194bfcb8857a4466",
    "694609": "c14db2ae064ccee80d8ec373f9fe9b4f44776e3e",
    "694610": "3f314cea0c05d2ea274a81d723299e4e20b2ebde",
    "696614": "e0337944fa56c357ab3b9a822064a8f58ead8315",
    "696615": "6d78f8e8cf237cc19a8546184501d4be97df29fd",
    "696616": "34661f9fff9e12addbfa320a88b794fcffd6652f",
    "696617": "f420625850dc43c96e29b6d85b6581c7ccb6126c",
    "696618": "10804d84483e8813a6b5277e4527ac148bbabdd0",
    "696619": "402fa10965dbee64aa1ddef654e4b9d9a5ccd28e",
    "696689": "b00d922d62daca19190e13149fe3cf725c900330",
    "696700": "653e9b8fc4989bba59aa7ade4e0c33ffd5596e5a",
    "701526": "949a2e43263a9fe0d957595325c7e2ebe06bf85f",
    "702608": "949a2e43263a9fe0d957595325c7e2ebe06bf85f",
    "709734": "2f7f3759c59746486a5f91b8452302fa59eddde6",
    "709741": "93a194c0c1f055c0b3bc3c0717cbe488749fed92",
    "709742": "a7b3cb9f4175e71bc8fb60e69c55a0ea3f26fe8f",
    "709744": "464b4e2edfd526a3b72a80ab05bc9630b7057c22",
    "709917": "08b9ccf225fc2ae9eb9b5668e5361b09789210ee",
    "709918": "e566605fa989e12e91cd3d3e0b7985f7a8be8e74",
    "713483": "86fccf469e67fb89312e0c860842e2801a8b12e7",
    "713484": "86fccf469e67fb89312e0c860842e2801a8b12e7",
    "723243": "08b9ccf225fc2ae9eb9b5668e5361b09789210ee",
    "724638": "0a921eca1acad149fd4bcb13244e3af25feac488",
    "724641": "5eb1418a7485194f5249c4f4a5a247b21b7daf5b",
    "724642": "37ac535445b224fa28f6e27b0d733474a38e369c",
    "724650": "9d0d05c7427684aae952f5b66d7e724374c14ccc",
    "724651": "57ad15a4a09ffc2038e1b8548d861eb74d46d4f7",
    "724654": "8cec0480427b3646cb48cb2e3fe3a02b629f7aeb",
    "724655": "88f6970ac5639bdd47552befcb575a6f73c6dcdb",
    "724657": "299741933964a0953312d7c2cc0919501d28bc98",
    "724659": "df2fbb56c0d56c6c4e310edb17f0c2ae7a9d9e97",
    "724662": "1b40d15346ef3770703148402e875d24f5feef5b",
    "724663": "fbc2c6a0a0ea33b58c9cfbdc91c6c229b02a90da",
    "724664": "d1ffd27d5777e08178ab9a9aad0943b8d72af98b",
    "726160": "3adae96f4731752074cf2145507a175dee800411",
    "726161": "02ef2a5c93cf60048bb932a709d3a5b17b93bb1d",
    "726162": "922ef5a266378fa8ebd7e75bf83435bacd1a75d8",
    "726163": "73fde9189b222313dcf8c2abe79b38082c76961e",
    "726165": "5081f81341bb02dfd26c970c09651fcf64a18a04",
    "726167": "afba3669ea1063dafb0e4c2c766694e00540eb13",
    "726169": "78106b7cea441b13d108e532adc5ce063f448165",
    "726179": "5d4c22ef863e041887a00d34b2dae1f3ce658326",
    "726180": "7a1f527e5910fbc18f7cb3cddf2aa59b483393f4",
    "726181": "0d9af22d38d32b0ec2a6584d25abe201730f9e11",
    "726183": "c04963c90ab2b338883c980ac947b8c9d80a7427",
    "726184": "bff85727b58017cbd3921fd73e9b363f5a0205e4",
    "726186": "dba5c879aae5c614198eb8408e0104a1b0618102",
    "726187": "f2590617229f3efc078aa2429f65b85101303200",
    "726188": "b07c26438f600b87c92e4ed778a1c8b073b47f5c",
    "726189": "b7ff5684309bcd346e6b3534e0d1f38ec1a38726",
    "726190": "d112a706fe957e5cea58ea1e4366ac02e3ba292b",
    "726191": "cefd575150527670879748a7212f80a1f4c1c4fc",
    "726192": "3413fc46086d559c2a60657e4729f22475bbdec0",
    "726193": "18aa7cab082fd0e293260bcf480a1a76d12b64d9",
    "726194": "eb04c39763de8fb8e56153d1f0e4f799e15dced9"
  };
  // from Riot's Vendetta overview article, since the gallery doesn't list this token
  var NEWS = { "723244": "d8f215ab4333ecef02a472d817beada5f20d0e4f" };
  // a case of several boxes -> the single box inside it, which TCGplayer does have a picture of
  var BOX = { "663920": "635460", "678131": "678130" };
  // special-art runes whose artwork is the same as another set's printing
  var SAME = { "694650": "680331", "694651": "680432", "697496": "737990", "697492": "737992" };
  // Vendetta promo runes, cut out of Riot's picture of all six
  var CUT = { "709745": "0,554,388,542", "709747": "406,553,388,543" };
  function url(pid, w) {
    if (CUT[pid]) return "https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/175b5d32ed9d011639985afeb49b02a24bc5b561-1200x1096.jpg?rect=" + CUT[pid] + "&auto=format&q=85&w=" + Math.min(w, 388);
    if (SAME[pid]) return "https://tcgplayer-cdn.tcgplayer.com/product/" + SAME[pid] + (w > 400 ? "_in_1000x1000.jpg" : "_200w.jpg");
    if (BOX[pid]) return "https://tcgplayer-cdn.tcgplayer.com/product/" + BOX[pid] + (w > 400 ? "_in_1000x1000.jpg" : "_200w.jpg");
    var h = M[pid] || NEWS[pid]; return h ? "https://cmsassets.rgpub.io/sanity/images/dsfx7636/" + (M[pid] ? "game_data_live/" : "news_live/") + h + "-744x1039.png?accountingTag=RB&auto=format&q=80&w=" + w : "";
  }
  function note(pid) { return CUT[pid] ? "" : SAME[pid] ? "Same artwork, pictured from another set’s printing." : null; }
  return { url: url, note: note };
})();
if (typeof module !== "undefined") module.exports = Pictures;
