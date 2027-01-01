# Riftbound Price Tracker

Price charts and index funds for Riftbound cards above Uncommon, plus every card in promo sets.

## Files

| File | Job |
|---|---|
| `update.py` | Downloads prices, keeps the history, and builds the files the site reads. |
| `data/history/` | Every Riftbound price TCGCSV has, one file per month. Don't delete it: past days come from TCGCSV's archive, which asks people to download each day only once. |
| `index.html`, `app.js` | The website. |
| `core.js` | The index-fund maths. |
| `config.js` | Your TCGplayer affiliate link. |
| `.github/workflows/update.yml` | Runs `update.py` daily at 21:30 UTC, saves prices here, and publishes the site. |

Editing any file on `main` also refreshes prices and republishes the site.
To refresh by hand: **Actions**, **Update prices**, **Run workflow**.

## Index funds

Each fund starts at 100. Holdings reset on the first day of each month, and when a release grows the pool of cards by 25%. Cards qualify by their price on that day, with a $1 minimum, starting a week after their set's release. "Same $ in each card" weights every card equally; "One copy of each" follows the total cost of the group.

## If something breaks

- **Red at "Fetch prices":** open the log. `Riftbound category not found` means TCGCSV couldn't be reached or renamed the game (`CATEGORY_MATCH` in `update.py`).
- **Red at "Publish site" or "configure-pages":** check that **Settings**, **Pages**, **Source** is **GitHub Actions**.
- **Daily runs stopped:** open **Actions** and choose **Enable workflow**.

Not affiliated with Riot Games or TCGplayer.
