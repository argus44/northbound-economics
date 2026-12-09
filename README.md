# Canadian Economic Tracker · Northbound Economics

How Canada's economy is doing — jobs, spending, prices, rates, housing, credit risk and Alberta — updated on weekday mornings after Statistics Canada, Bank of Canada and OSB releases.

Live site: https://argus44.github.io/northbound-economics/

- `index.html`, `style.css`, `base.css`, `js/` — the static site (charts drawn with d3).
- `data/` — the CSV/JSON data files, the one-page briefing PDF and `manifest.json` (last update time).

The note, calls and forecasts are judgment, not official figures, and nothing here is financial advice. All other figures come from the public sources named under each chart.

## Automatic data refresh

`.github/workflows/data-refresh.yml` runs `tools/refresh_data.mjs` on weekday mornings (and on demand from the Actions tab). It reuses `tools/statcan_updater.js` to rebuild the CSVs from Statistics Canada, the Bank of Canada and the OSB, replaces a file only when it has the same header, at least as many rows and new content, then commits and redeploys the site. It doesn't touch the note, forecasts, calendar or PDF briefing.
