"""Publish country totals from GoatCounter without exporting individual pageviews."""

from collections import Counter
from datetime import date, datetime, timezone
import json
import os
from pathlib import Path
import re
import sys
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def country_totals(site, token, start, end):
    totals = Counter()
    offset = 0
    seen = set()
    while True:
        query = urlencode({
            "start": f"{start}T00:00:00Z",
            "end": f"{end}T23:00:00Z",
            "limit": 100,
            "offset": offset,
        })
        request = Request(
            f"https://{site}.goatcounter.com/api/v0/stats/locations?{query}",
            headers={
                "Authorization": f"Bearer {token}",
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
        )
        try:
            with urlopen(request, timeout=45) as response:
                page = json.load(response)
        except HTTPError as error:
            message = f"GoatCounter locations API returned HTTP {error.code}"
            if error.headers.get_content_type() == "application/json":
                try:
                    payload = json.loads(error.read(4096))
                except ValueError:
                    payload = {}
                detail = payload.get("error") if isinstance(payload, dict) else None
                if isinstance(detail, str):
                    message += ": " + " ".join(detail.replace(token, "[redacted]").split())[:240]
            raise RuntimeError(message) from None

        stats = page["stats"] or []
        for row in stats:
            location = row["id"]
            count = row["count"]
            if location in seen:
                raise ValueError("GoatCounter returned duplicate rows during pagination")
            seen.add(location)
            country = location.partition("-")[0]
            if re.fullmatch("[A-Z]{2}", country) and isinstance(count, int) and count > 0:
                totals[country] += count

        if not page["more"]:
            return dict(sorted(totals.items()))
        if not stats:
            raise ValueError("GoatCounter returned an empty page with more results")
        offset += len(stats)


def main():
    site = os.environ.get("GOATCOUNTER_SITE", "")
    token = os.environ.get("GOATCOUNTER_API_TOKEN", "")
    if not token or not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", site):
        raise SystemExit("Configure a GoatCounter site code and a stats-only API token.")
    start = date.fromisoformat(os.environ["GOATCOUNTER_START_DATE"])
    end = datetime.now(timezone.utc).date()
    if start > end:
        raise SystemExit("The GoatCounter start date is in the future.")

    snapshot = {
        "since": start.isoformat(),
        "updated": end.isoformat(),
        "countries": country_totals(site, token, start, end),
    }
    Path(sys.argv[1]).write_text(json.dumps(snapshot, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
