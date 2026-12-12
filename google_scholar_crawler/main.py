"""Refresh a citation snapshot from one public Google Scholar profile page."""

import argparse
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
from urllib.parse import parse_qs, urlsplit


def citation_number(value):
    normalized = re.sub(r"[\s,*]", "", value)
    return int(normalized) if re.fullmatch(r"[0-9]+", normalized) else None


class ScholarProfile(HTMLParser):
    def __init__(self, scholar_id):
        super().__init__()
        self.scholar_id = scholar_id
        self.metrics = []
        self.publications = {}
        self.summary_table = False
        self.row = None
        self.capture = None
        self.text = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        classes = attributes.get("class", "").split()
        if tag == "table" and attributes.get("id") == "gsc_rsb_st":
            self.summary_table = True
        if tag == "tr" and "gsc_a_tr" in classes:
            self.row = {}
        if tag == "td" and self.summary_table and "gsc_rsb_std" in classes:
            self.start_capture(tag, "metric")
        if self.row is None:
            return
        if tag == "a" and "gsc_a_at" in classes:
            query = parse_qs(urlsplit(attributes.get("href", "")).query)
            citation_id = query.get("citation_for_view", [""])[0]
            if citation_id.startswith(f"{self.scholar_id}:"):
                self.row["id"] = citation_id
                self.start_capture(tag, "title")
        if tag == "td" and "gsc_a_c" in classes:
            self.start_capture(tag, "count")

    def start_capture(self, tag, field):
        self.capture = (tag, field)
        self.text = []

    def handle_data(self, data):
        if self.capture:
            self.text.append(data)

    def handle_endtag(self, tag):
        if self.capture and tag == self.capture[0]:
            field = self.capture[1]
            value = "".join(self.text).strip()
            if field == "metric":
                self.metrics.append(citation_number(value))
            else:
                self.row[field] = value
            self.capture = None
        if tag == "table" and self.summary_table:
            self.summary_table = False
        if tag == "tr" and self.row is not None:
            self.finish_publication()

    def finish_publication(self):
        row = self.row
        self.row = None
        if not row.get("id") or not row.get("title") or "count" not in row:
            return
        count = citation_number(row["count"]) if row["count"] else 0
        if count is not None:
            self.publications[row["id"]] = (row["title"], count)


def refresh_snapshot(html, previous, scholar_id, updated):
    profile = ScholarProfile(scholar_id)
    profile.feed(html)
    profile.close()
    if not profile.metrics or profile.metrics[0] is None or not profile.publications:
        raise ValueError("The public Google Scholar page did not contain recognizable profile statistics.")

    if previous.get("scholar_id") != scholar_id:
        previous = {}
    snapshot = dict(previous)
    snapshot.update(scholar_id=scholar_id, updated=updated)
    metric_names = ("citedby", "citedby5y", "hindex", "hindex5y", "i10index", "i10index5y")
    snapshot.update((name, value) for name, value in zip(metric_names, profile.metrics) if value is not None)

    publications = dict(previous.get("publications", {}))
    for citation_id, (title, count) in profile.publications.items():
        publication = dict(publications.get(citation_id, {}))
        publication.update(author_pub_id=citation_id, num_citations=count)
        publication["bib"] = {**publication.get("bib", {}), "title": title}
        publications[citation_id] = publication
    snapshot["publications"] = publications
    return snapshot


def main():
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument("profile", type=Path)
    options.add_argument("previous", type=Path)
    options.add_argument("output", type=Path)
    args = options.parse_args()

    scholar_id = os.environ.get("GOOGLE_SCHOLAR_ID", "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{12}", scholar_id):
        raise SystemExit("Set GOOGLE_SCHOLAR_ID to the ID in the public profile URL.")
    previous = json.loads(args.previous.read_text(encoding="utf-8")) if args.previous.is_file() else {}
    updated = datetime.now(timezone.utc).isoformat(timespec="seconds")
    snapshot = refresh_snapshot(args.profile.read_text(encoding="utf-8"), previous, scholar_id, updated)

    args.output.mkdir(parents=True, exist_ok=True)
    for filename, data in (
        ("gs_data.json", snapshot),
        ("gs_data_shieldsio.json", {"schemaVersion": 1, "label": "citations", "message": str(snapshot["citedby"])}),
    ):
        (args.output / filename).write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated Google Scholar citation total: {snapshot['citedby']}.")


if __name__ == "__main__":
    main()
