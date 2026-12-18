"""Import the MIT-licensed ListBase SWIFT/BIC SQLite release by country."""
import argparse
import json
import sqlite3
from collections import defaultdict
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    args.output.mkdir(parents=True, exist_ok=True)
    grouped = defaultdict(list)
    with sqlite3.connect(args.source) as connection:
        rows = connection.execute(
            "SELECT country_code, swift_code, bank, city, branch "
            "FROM swift_codes ORDER BY country_code, bank, swift_code"
        )
        for country, swift, bank, city, branch in rows:
            country = (country or "").strip().upper()
            swift = (swift or "").strip().upper()
            bank = (bank or "").strip()
            if not country or not swift or not bank:
                continue
            grouped[country].append({
                "id": swift,
                "name": bank,
                "countryCode": country,
                "swiftBic": swift,
                "city": (city or "").strip() or None,
                "branchName": (branch or "").strip() or None,
            })

    for path in args.output.glob("*.json"):
        path.unlink()
    for country, records in grouped.items():
        (args.output / f"{country}.json").write_text(
            json.dumps(records, ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8",
        )
    manifest = {
        "source": "https://github.com/listbase-org/swift-bic-codes-databases",
        "release": "v2026.08",
        "license": "MIT",
        "recordCount": sum(len(records) for records in grouped.values()),
        "countryCount": len(grouped),
        "countries": sorted(grouped),
    }
    (args.output / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(manifest))


if __name__ == "__main__":
    main()
