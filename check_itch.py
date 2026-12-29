#!/usr/bin/env python3
"""Fetch itch.io devlog RSS feeds and latest upload filenames into updates.json.

Uses only the Python standard library (no pip packages required).
"""

from __future__ import annotations

import email.utils
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from typing import Any
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

OUTPUT_PATH = Path(__file__).resolve().parent / "updates.json"
REQUEST_TIMEOUT_SEC = 20
MAX_TEXT_LENGTH = 4000
USER_AGENT = (
    "Mozilla/5.0 (compatible; BGT-Devlog-Tracker/1.0; "
    "+https://github.com/Noisaki/BGT)"
)

# Configured games to track from itch.io devlog RSS feeds.
GAMES: list[dict[str, str]] = [
    {
        "slug": "flaming-flagon",
        "name": "Flaming Flagon",
        "dev": "kulplant",
        "url": "https://kulplant.itch.io/flaming-flagon",
        "rss_url": "https://kulplant.itch.io/flaming-flagon/devlog.rss",
        "thread_id": "",
    },
    {
        "slug": "tavern-of-spear",
        "name": "Tavern of Spear",
        "dev": "fd-caro",
        "url": "https://fd-caro.itch.io/tavern-of-spear",
        "rss_url": "https://fd-caro.itch.io/tavern-of-spear/devlog.rss",
        "thread_id": "",
    },
    {
        "slug": "after-class",
        "name": "After Class",
        "dev": "andehp",
        "url": "https://andehp.itch.io/afterclass",
        "rss_url": "https://andehp.itch.io/afterclass/devlog.rss",
        "thread_id": "",
    },
    {
        "slug": "promises-to-keep",
        "name": "Promises to Keep",
        "dev": "promises-to-keep-vn",
        "url": "https://promises-to-keep-vn.itch.io/promises-to-keep",
        "rss_url": "https://promises-to-keep-vn.itch.io/promises-to-keep/devlog.rss",
        "thread_id": "",
    },
    {
        "slug": "temptations-ballad",
        "name": "Temptation's Ballad",
        "dev": "shirokoi",
        "url": "https://shirokoi.itch.io/temptations-ballad",
        "rss_url": "https://shirokoi.itch.io/temptations-ballad/devlog.rss",
        "thread_id": "",
    },
]

BLOCK_TAGS = {
    "p",
    "div",
    "br",
    "li",
    "ul",
    "ol",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "blockquote",
    "pre",
    "tr",
    "hr",
}
SKIP_CONTENT_TAGS = {"script", "style", "noscript", "svg"}


class _PlainTextExtractor(HTMLParser):
    """Convert HTML snippet to clean plain text with images and tags stripped."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in SKIP_CONTENT_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth > 0:
            return
        if t == "li":
            self._parts.append("\n- ")
        elif t in BLOCK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in SKIP_CONTENT_TAGS:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth > 0:
            return
        if t in BLOCK_TAGS:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0:
            return
        self._parts.append(data)

    def get_text(self) -> str:
        raw = "".join(self._parts)
        raw = html.unescape(raw).replace("\r\n", "\n").replace("\r", "\n")
        # Normalize whitespace per line while keeping intentional paragraph breaks.
        lines = [re.sub(r"[ \t\u00a0]+", " ", line).strip() for line in raw.split("\n")]
        cleaned_lines: list[str] = []
        prev_blank = True
        for line in lines:
            if not line:
                if not prev_blank:
                    cleaned_lines.append("")
                prev_blank = True
            else:
                cleaned_lines.append(line)
                prev_blank = False
        result = "\n".join(cleaned_lines).strip()
        if len(result) > MAX_TEXT_LENGTH:
            result = result[:MAX_TEXT_LENGTH].rstrip() + "..."
        return result


class _UploadFileExtractor(HTMLParser):
    """Extract downloadable filenames listed on an itch.io game page."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._in_upload_name = False
        self._upload_name_depth = 0
        self._current: list[str] = []
        self.files: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        classes = set(attr_map.get("class", "").split())

        if t == "strong" and "name" in classes:
            title_attr = attr_map.get("title", "").strip()
            if title_attr and self._looks_like_release_file(title_attr):
                self._add_file(title_attr)
                return
            self._in_upload_name = True
            self._upload_name_depth = 1
            self._current = []
        elif self._in_upload_name:
            self._upload_name_depth += 1

    def handle_endtag(self, tag: str) -> None:
        if not self._in_upload_name:
            return
        self._upload_name_depth -= 1
        if self._upload_name_depth <= 0:
            candidate = "".join(self._current).strip()
            self._in_upload_name = False
            self._upload_name_depth = 0
            self._current = []
            if candidate and self._looks_like_release_file(candidate):
                self._add_file(candidate)

    def handle_data(self, data: str) -> None:
        if self._in_upload_name:
            self._current.append(data)

    @staticmethod
    def _looks_like_release_file(name: str) -> bool:
        return bool(
            re.search(
                r"\.(zip|apk|exe|rar|7z|dmg|appimage|tar\.gz|tar\.bz2|tar\.xz|msi|deb|rpm|ipa)$",
                name.strip(),
                re.IGNORECASE,
            )
        )

    def _add_file(self, filename: str) -> None:
        clean = filename.strip()
        if clean and clean not in self.files:
            self.files.append(clean)


def html_to_plain_text(raw_html: str) -> str:
    if not raw_html:
        return ""
    parser = _PlainTextExtractor()
    parser.feed(raw_html)
    parser.close()
    return parser.get_text()


def fetch_url_text(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SEC) as resp:
        raw = resp.read()
        charset = resp.headers.get_content_charset() or "utf-8"
        return raw.decode(charset, errors="replace")


def parse_pub_date_ts(date_str: str) -> float | None:
    if not date_str:
        return None
    try:
        dt = email.utils.parsedate_to_datetime(date_str)
        return dt.timestamp()
    except (TypeError, ValueError, IndexError):
        return None


def safe_http_url(url: str) -> str:
    cleaned = (url or "").strip()
    if cleaned.startswith("https://") or cleaned.startswith("http://"):
        return cleaned
    return ""


def parse_rss_devlogs(xml_text: str) -> list[dict[str, str]]:
    root = ET.fromstring(xml_text)
    items: list[dict[str, str]] = []

    for item in root.findall(".//item"):
        title = html.unescape((item.findtext("title") or "").strip())
        link = safe_http_url(item.findtext("link") or "")
        date = (item.findtext("pubDate") or "").strip()
        guid = (item.findtext("guid") or "").strip()

        desc = item.findtext("description") or ""
        content_encoded = ""
        for child in item:
            if child.tag.lower().endswith("encoded") and child.text:
                content_encoded = child.text
                break
        body_html = content_encoded if len(content_encoded) > len(desc) else desc
        text = html_to_plain_text(body_html)

        entry_id = guid or link or f"{title}|{date}"
        if not title and not text:
            continue

        items.append(
            {
                "id": entry_id,
                "title": title or "Devlog Update",
                "date": date,
                "link": link,
                "text": text,
            }
        )

    return items


def fetch_latest_files(game_url: str) -> list[str]:
    html_text = fetch_url_text(game_url)
    parser = _UploadFileExtractor()
    parser.feed(html_text)
    parser.close()
    return parser.files[:30]


def merge_and_sort_devlogs(
    existing: list[dict[str, Any]], incoming: list[dict[str, str]]
) -> list[dict[str, str]]:
    by_key: dict[str, dict[str, str]] = {}

    for entry in existing:
        if not isinstance(entry, dict):
            continue
        eid = str(entry.get("id") or entry.get("link") or "").strip()
        if not eid:
            continue
        by_key[eid] = {
            "id": eid,
            "title": str(entry.get("title") or "").strip(),
            "date": str(entry.get("date") or "").strip(),
            "link": safe_http_url(str(entry.get("link") or "")),
            "text": str(entry.get("text") or "").strip(),
        }

    for entry in incoming:
        eid = entry["id"]
        by_key[eid] = entry

    entries = list(by_key.values())
    entries.sort(
        key=lambda e: (
            parse_pub_date_ts(e["date"]) is not None,
            parse_pub_date_ts(e["date"]) or 0.0,
        ),
        reverse=True,
    )
    return entries


def load_existing_updates() -> dict[str, Any]:
    if not OUTPUT_PATH.exists():
        return {}
    try:
        data = json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError) as exc:
        print(f"[warn] Could not read existing updates.json: {exc}", file=sys.stderr)
        return {}


def main() -> int:
    existing_all = load_existing_updates()
    updated_all: dict[str, Any] = dict(existing_all)
    rss_success_count = 0

    for game in GAMES:
        slug = game["slug"]
        prev = existing_all.get(slug) if isinstance(existing_all.get(slug), dict) else {}
        prev_files = prev.get("files") if isinstance(prev.get("files"), list) else []
        prev_devlogs = prev.get("devlogs") if isinstance(prev.get("devlogs"), list) else []

        # 1. Fetch RSS devlogs
        try:
            rss_xml = fetch_url_text(game["rss_url"])
            incoming_devlogs = parse_rss_devlogs(rss_xml)
            devlogs = merge_and_sort_devlogs(prev_devlogs, incoming_devlogs)
            rss_success_count += 1
            print(
                f"[ok] {slug}: fetched {len(incoming_devlogs)} RSS post(s) "
                f"(total stored: {len(devlogs)})"
            )
        except (urllib.error.URLError, TimeoutError, ET.ParseError, OSError) as exc:
            print(f"[warn] {slug}: failed to fetch RSS ({exc})", file=sys.stderr)
            devlogs = merge_and_sort_devlogs(prev_devlogs, [])

        # 2. Fetch latest release filenames from game page (best-effort)
        files: list[str] = [str(f).strip() for f in prev_files if str(f).strip()]
        try:
            found_files = fetch_latest_files(game["url"])
            if found_files:
                files = found_files
                print(f"[ok] {slug}: detected {len(files)} file(s): {', '.join(files)}")
            else:
                print(f"[info] {slug}: no release filenames detected on page; keeping previous list")
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            print(f"[warn] {slug}: failed to fetch game page files ({exc})", file=sys.stderr)

        updated_all[slug] = {
            "name": game["name"],
            "dev": game["dev"],
            "url": game["url"],
            "files": files,
            "devlogs": devlogs,
        }

    if rss_success_count == 0 and not OUTPUT_PATH.exists():
        print("[error] All RSS feeds failed and no existing updates.json exists.", file=sys.stderr)
        return 1

    new_json = json.dumps(updated_all, ensure_ascii=False, indent=2) + "\n"
    old_json = OUTPUT_PATH.read_text(encoding="utf-8") if OUTPUT_PATH.exists() else ""

    if new_json != old_json:
        OUTPUT_PATH.write_text(new_json, encoding="utf-8")
        print(f"[updated] Wrote {OUTPUT_PATH.name}")
    else:
        print(f"[unchanged] No changes for {OUTPUT_PATH.name}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
