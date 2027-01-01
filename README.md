# Riftbound Price Tracker

Price charts and index funds for Riftbound cards above Uncommon, plus every card in promo sets.

## Files

| File | Job |
|---|---|
| `update.py` | Downloads prices, keeps the history, and builds the files the site reads. |
| `data/history/` | Every Riftbound price TCGCSV has, one file per month. Don't delete it: past days come from TCGCSV's archive, which asks people to download each day only once. |
| `index.html`, `style.css`, `app.js` | The website. |
| `build.js` | Builds the published site: a page for every card and set, the weekly recap with its image, the privacy notice and the sitemap. |
| `funds.js` | Fund definitions. |
| `watchlist.js` | Watchlists and sign-in. |
| `firestore.rules` | Firebase rules that keep each watchlist private to its owner. Paste into the Firebase console. |
| `core.js` | The index-fund maths. |
| `config.js` | Your TCGplayer affiliate link and the Firebase settings for sign-in. |
| `.github/workflows/update.yml` | "Update prices": runs `update.py` daily at 21:30 UTC and saves the prices here. |
| `.github/workflows/publish.yml` | "Publish site": runs `build.js` and publishes, after every price update and every edit. |

Editing any file on `main` republishes the site within a couple of minutes.
To refresh by hand: **Actions**, **Update prices**, **Run workflow**.

## Index funds

Each fund starts at 100. Holdings reset on the first day of each month, and when a release grows the pool of cards by 25%. Cards qualify by their price on that day, with a $1 minimum, starting a week after their set's release. "Same $ in each card" weights every card equally; "One copy of each" follows the total cost of the group.

## Weekly recap

A recap for each week ending Friday appears at `recap/`, with an image to download and captions to copy.

## If something breaks

- **Red at "Fetch prices":** open the log. `Riftbound category not found` means TCGCSV couldn't be reached or renamed the game (`CATEGORY_MATCH` in `update.py`).
- **"Publish site" is red at "configure-pages" or "deploy":** check that **Settings**, **Pages**, **Source** is **GitHub Actions**.
- **Daily runs stopped:** open **Actions** and choose **Enable workflow**.

Not affiliated with Riot Games or TCGplayer.
