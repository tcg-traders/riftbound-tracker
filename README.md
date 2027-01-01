# Riftbound Price Tracker

Prices and collection tracking for every Riftbound card and sealed product.

## Files

| File | Job |
|---|---|
| `update.py` | Downloads prices, keeps the history, and builds the files the site reads. |
| `data/history/` | Every Riftbound price TCGCSV has, one file per month. Don't delete it: past days come from TCGCSV's archive, which asks people to download each day only once. |
| `index.html`, `style.css`, `app.js` | The website. |
| `build.js` | Builds the published site: a page for every card and set, the weekly recap with its image, the privacy notice and the sitemap. |
| `funds.js` | Fund definitions. |
| `images.js` | Riot's own card pictures for products TCGplayer has no picture of. |
| `indexes.js` | Visitors' own indexes: saving them on the device, writing them into links, and reading pasted lists. |
| `daily.js` | Price Check, the daily game. |
| `sw.js`, `icon.svg`, `fonts/` | Installing the site as an app, its icon, and its fonts (Geist and Bricolage Grotesque, SIL Open Font License). |
| `watchlist.js` | Watchlists and sign-in. |
| `supabase.sql` | Sets up the Supabase database so each watchlist is private to its owner. Run once in its SQL editor. |
| `core.js` | The index-fund maths. |
| `config.js` | Your TCGplayer affiliate link and the Supabase settings for sign-in. |
| `.github/workflows/update.yml` | "Update prices": runs `update.py` daily at 21:30 UTC and saves the prices here. |
| `.github/workflows/publish.yml` | "Publish site": runs `build.js` and publishes, after every price update and every edit. |

Editing any file on `main` republishes the site within a couple of minutes.
To refresh by hand: **Actions**, **Update prices**, **Run workflow**.

## Index funds

Each fund shows a % change: $100 put in at the start of the period becomes $100 plus that %. Holdings reset on the first day of each month, and when a release grows the pool of cards by 25%. Cards qualify by their price on that day, with a $1 minimum, starting a week after their set's release. "Typical card" weights every card equally; "One of every card" follows the total cost of the group. RB 200 <year> takes the 200 most expensive cards on the first day of a year and never changes them; a new one appears by itself each January.

## Visitors' own indexes

An index is a short query string: either rules (`champion=Irelia`) or a packed card list (`c=`). Private ones are saved in the visitor's browser. Public ones are links that hold the name and cards, so nothing is stored on a server and a sent link can't be recalled.

## Weekly recap

A recap for each week ending Friday appears at `recap/`, with an image to download and captions to copy.

## If something breaks

- **Red at "Fetch prices":** open the log. `Riftbound category not found` means TCGCSV couldn't be reached or renamed the game (`CATEGORY_MATCH` in `update.py`).
- **"Publish site" is red at "configure-pages" or "deploy":** check that **Settings**, **Pages**, **Source** is **GitHub Actions**.
- **Daily runs stopped:** open **Actions** and choose **Enable workflow**.

Not affiliated with Riot Games or TCGplayer.
