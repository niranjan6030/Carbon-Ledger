# The Carbon Ledger
### A data analysis of global CO2 emissions in support of UN SDG 13 (Climate Action)

An interactive dashboard analyzing 270 years of global CO2 emissions data, built to answer
four questions:

1. **How fast are global emissions actually growing?**
2. **Which countries are responsible for the most emissions — and how has that ranking shifted?**
3. **How does the picture change when you divide by population instead of by country?**
4. **Which countries have proven that economic growth doesn't require rising emissions?**
   (the "decoupling" story — the core evidence that SDG 13 is achievable)

**[Open the live dashboard →](app/index.html)** (just open the file in any browser, no
install needed)

![Dashboard preview](preview.png)

---

## Why this project

Companies and recruiters ask for "a data project" a lot, and most portfolios answer with
a Kaggle CSV and a bar chart. This one instead:

- Uses a **real, messy, 50,000-row public dataset** (not pre-cleaned)
- Does **actual analytical work** — filtering out regional aggregates, computing a
  custom "decoupling" metric from raw GDP and population figures, not just `.describe()`
- Ships as a **real interactive product**, not a static notebook — something you can
  actually hand someone and say "click around"
- Is **fully reproducible**: the same script that generated the dashboard's data is
  included and documented

## What's inside

```
carbon-ledger/
├── README.md                  ← you are here
├── data/
│   └── owid-co2-data.csv      ← raw source data (Our World in Data)
├── analysis/
│   ├── analysis.py            ← cleaning + analysis script (run this)
│   └── requirements.txt
└── app/
    ├── index.html              ← the dashboard — open this in a browser
    ├── css/style.css
    ├── js/
    │   ├── app.js               ← chart rendering logic
    │   └── chart.umd.min.js     ← bundled Chart.js (no CDN dependency)
    └── data/
        ├── data.js               ← analysis output, embedded for the dashboard
        └── *.json                ← same output, as plain JSON (for reuse elsewhere)
```

## How to reproduce the analysis

```bash
cd analysis
pip install -r requirements.txt
python analysis.py
```

This reads `data/owid-co2-data.csv`, cleans it, computes the four datasets behind the
dashboard, and writes them to `app/data/`. Re-run it any time OWID publishes an update —
the dashboard will pick up the new numbers automatically.

## Data source & methodology

- **Source**: [Our World in Data — CO2 and Greenhouse Gas Emissions](https://github.com/owid/co2-data),
  compiled from the Global Carbon Project. 218 countries, 1750–2024.
- **Cleaning**: dropped regional/income-group aggregates (e.g. "World", "Asia",
  "High-income countries") so every row is a real, individual country, verified against
  ISO-3166 codes.
- **Decoupling metric**: a country counts as "decoupling" if its GDP per capita grew by
  more than 10% *and* its CO2 per capita fell, between 2000 and the latest available year,
  restricted to countries with population over 1 million (to avoid small-country noise).

## Key findings (as of the latest data pull)

- Global CO2 emissions reached **~37.4 billion tonnes** in the most recent year, up
  **~69%** since 1990.
- Just **5 countries produce over 60%** of global emissions.
- **52 countries** have grown GDP per capita while cutting per-capita emissions since
  2000 — led by the UK (-53% per-capita emissions, +20% GDP per capita) and Denmark.

## Stack

Python (pandas) for data cleaning and analysis · vanilla HTML/CSS/JS + Chart.js for the
interface. No frameworks, no build step — deliberately, so anyone can open `index.html`
and see exactly how it works.

## Possible extensions

- Add a country search/filter to the per-capita and decoupling views
- Pull in temperature-attribution columns (already in the raw dataset) for a
  "who's driving warming" view
- Automate a scheduled re-run of `analysis.py` against OWID's latest CSV
