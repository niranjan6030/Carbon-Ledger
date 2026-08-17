"""
SDG 13 (Climate Action) — Global CO2 Emissions Analysis
==========================================================
Source data : Our World in Data, CO2 and Greenhouse Gas Emissions dataset
              https://github.com/owid/co2-data
Author      : [Your Name]
Purpose     : Portfolio project analyzing 270 years of emissions data to
              track progress against UN Sustainable Development Goal 13
              (Climate Action), with a focus on emissions decoupling —
              countries that grew their economies while cutting emissions.

Run:  python analysis.py
Output: writes clean JSON files into ../app/data/ for the dashboard to consume.
"""

import json
import pandas as pd
from pathlib import Path

RAW_PATH = Path(__file__).parent.parent / "data" / "owid-co2-data.csv"
OUT_DIR = Path(__file__).parent.parent / "app" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Real country/region names to exclude (OWID includes aggregates like
# "World", "Asia", "High-income countries", income groupings, etc.)
NON_COUNTRY_ENTITIES = {
    "World", "Asia", "Africa", "Europe", "North America", "South America",
    "Oceania", "European Union (27)", "European Union (28)",
    "High-income countries", "Low-income countries",
    "Lower-middle-income countries", "Upper-middle-income countries",
    "Asia (excl. China and India)", "Europe (excl. EU-27)",
    "Europe (excl. EU-28)", "North America (excl. USA)",
    "International transport", "International aviation",
    "International shipping", "Non-OECD (GCP)", "OECD (GCP)",
    "Panama Canal Zone", "French Equatorial Africa", "French West Africa",
    "Kuwaiti Oil Fires", "Ryukyu Islands", "St. Kitts-Nevis-Anguilla",
}


def load_data() -> pd.DataFrame:
    df = pd.read_csv(RAW_PATH)
    df = df[~df["country"].isin(NON_COUNTRY_ENTITIES)]
    df = df[df["iso_code"].notna()]                 # keep real ISO countries only
    df = df[~df["iso_code"].str.startswith("OWID", na=False)]
    return df


def global_trend(df: pd.DataFrame) -> list:
    """World total CO2 emissions per year (all countries summed), 1900-latest."""
    g = (
        df[df["year"] >= 1900]
        .groupby("year", as_index=False)["co2"]
        .sum()
        .dropna()
    )
    return [
        {"year": int(r.year), "co2_mt": round(float(r.co2), 1)}
        for r in g.itertuples()
    ]


def latest_year_with_data(df: pd.DataFrame, col: str) -> int:
    return int(df[df[col].notna()]["year"].max())


def top_emitters_over_time(df: pd.DataFrame, n: int = 8) -> dict:
    """Time series of annual CO2 for the current top-N emitting countries."""
    latest = latest_year_with_data(df, "co2")
    top_countries = (
        df[df["year"] == latest]
        .nlargest(n, "co2")["country"]
        .tolist()
    )
    series = {}
    for c in top_countries:
        sub = df[(df["country"] == c) & (df["year"] >= 1950)][["year", "co2"]].dropna()
        series[c] = [
            {"year": int(r.year), "co2_mt": round(float(r.co2), 1)}
            for r in sub.itertuples()
        ]
    return {"latest_year": latest, "countries": series}


def per_capita_leaders(df: pd.DataFrame, n: int = 12) -> list:
    """Highest per-capita emitters among countries with population > 1M, latest year."""
    latest = latest_year_with_data(df, "co2_per_capita")
    sub = df[
        (df["year"] == latest)
        & (df["population"] > 1_000_000)
        & (df["co2_per_capita"].notna())
    ]
    sub = sub.nlargest(n, "co2_per_capita")
    return [
        {
            "country": r.country,
            "co2_per_capita": round(float(r.co2_per_capita), 2),
            "population_m": round(float(r.population) / 1_000_000, 1),
        }
        for r in sub.itertuples()
    ]


def decoupling_analysis(df: pd.DataFrame, start_year: int = 2000) -> list:
    """
    Core SDG 13 story: which countries grew GDP per capita while REDUCING
    their per-capita CO2 emissions since `start_year`? This is the textbook
    signal of decoupling economic growth from carbon output.
    """
    end_year = latest_year_with_data(df, "gdp")
    results = []

    for country, sub in df.groupby("country"):
        start = sub[sub["year"] == start_year]
        end = sub[sub["year"] == end_year]
        if start.empty or end.empty:
            continue

        gdp0, gdp1 = start["gdp"].values[0], end["gdp"].values[0]
        pop0, pop1 = start["population"].values[0], end["population"].values[0]
        co2pc0, co2pc1 = start["co2_per_capita"].values[0], end["co2_per_capita"].values[0]

        if any(pd.isna(v) for v in [gdp0, gdp1, pop0, pop1, co2pc0, co2pc1]):
            continue
        if gdp0 <= 0 or pop0 <= 0 or co2pc0 <= 0:
            continue

        gdp_pc0 = gdp0 / pop0
        gdp_pc1 = gdp1 / pop1
        gdp_growth_pct = (gdp_pc1 - gdp_pc0) / gdp_pc0 * 100
        co2_change_pct = (co2pc1 - co2pc0) / co2pc0 * 100

        if gdp_growth_pct > 10 and co2_change_pct < 0 and pop1 > 1_000_000:
            results.append({
                "country": country,
                "gdp_per_capita_growth_pct": round(gdp_growth_pct, 1),
                "co2_per_capita_change_pct": round(co2_change_pct, 1),
                "co2_per_capita_start": round(float(co2pc0), 2),
                "co2_per_capita_end": round(float(co2pc1), 2),
            })

    results.sort(key=lambda r: r["co2_per_capita_change_pct"])
    return {"start_year": start_year, "end_year": end_year, "countries": results}


def summary_stats(df: pd.DataFrame) -> dict:
    latest = latest_year_with_data(df, "co2")
    world_latest = df[df["year"] == latest]["co2"].sum()
    world_1990 = df[df["year"] == 1990]["co2"].sum()
    top5_share = df[df["year"] == latest].nlargest(5, "co2")["co2"].sum() / world_latest * 100

    return {
        "latest_year": latest,
        "world_total_mt": round(float(world_latest), 0),
        "change_since_1990_pct": round((world_latest - world_1990) / world_1990 * 100, 1),
        "top5_share_pct": round(float(top5_share), 1),
        "countries_tracked": int(df[df["year"] == latest]["country"].nunique()),
    }


def main():
    print("Loading OWID CO2 dataset...")
    df = load_data()
    print(f"  {len(df):,} rows across {df['country'].nunique()} countries/entities")

    outputs = {
        "summary.json": summary_stats(df),
        "global_trend.json": global_trend(df),
        "top_emitters.json": top_emitters_over_time(df),
        "per_capita_leaders.json": per_capita_leaders(df),
        "decoupling.json": decoupling_analysis(df),
    }

    for filename, payload in outputs.items():
        path = OUT_DIR / filename
        with open(path, "w") as f:
            json.dump(payload, f, indent=2)
        print(f"  wrote {path}")

    # Also bundle everything into a single JS file the dashboard loads via a
    # plain <script> tag. This lets index.html be opened by double-clicking
    # the file directly — no local server needed, and no browser CORS issues
    # with fetch() against file:// URLs.
    bundle_path = OUT_DIR / "data.js"
    with open(bundle_path, "w") as f:
        f.write("// Auto-generated by analysis/analysis.py — do not edit by hand.\n")
        f.write("window.DASHBOARD_DATA = ")
        json.dump({k.replace(".json", ""): v for k, v in outputs.items()}, f, indent=2)
        f.write(";\n")
    print(f"  wrote {bundle_path}")

    print("\nDone. Key findings:")
    s = outputs["summary.json"]
    print(f"  - {s['latest_year']} global CO2: {s['world_total_mt']:,.0f} Mt "
          f"({s['change_since_1990_pct']:+.1f}% vs 1990)")
    print(f"  - Top 5 emitters produce {s['top5_share_pct']:.1f}% of global CO2")
    d = outputs["decoupling.json"]
    print(f"  - {len(d['countries'])} countries grew GDP/capita while cutting "
          f"CO2/capita since {d['start_year']}")


if __name__ == "__main__":
    main()
