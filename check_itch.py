#!/usr/bin/env python3
"""Fetch itch.io devlog RSS feeds and latest upload filenames into updates.json.

Uses only the Python standard library (no pip packages required).
"""

from __future__ import annotations

from datetime import datetime, timezone
import email.utils
import html
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
import time
from typing import Any
import urllib.error
import urllib.parse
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
        "thread_id": "1587507283523543204",
    },
    {
        "slug": "tavern-of-spear",
        "name": "Tavern of Spear",
        "dev": "fd-caro",
        "url": "https://fd-caro.itch.io/tavern-of-spear",
        "rss_url": "https://fd-caro.itch.io/tavern-of-spear/devlog.rss",
        "thread_id": "1587509596120027248",
    },
    {
        "slug": "after-class",
        "name": "After Class",
        "dev": "andehp",
        "url": "https://andehp.itch.io/afterclass",
        "rss_url": "https://andehp.itch.io/afterclass/devlog.rss",
        "thread_id": "1587507635241095378",
    },
    {
        "slug": "promises-to-keep",
        "name": "Promises to Keep",
        "dev": "promises-to-keep-vn",
        "url": "https://promises-to-keep-vn.itch.io/promises-to-keep",
        "rss_url": "https://promises-to-keep-vn.itch.io/promises-to-keep/devlog.rss",
        "thread_id": "1587507804275736606",
    },
    {
        "slug": "temptations-ballad",
        "name": "Temptation's Ballad",
        "dev": "shirokoi",
        "url": "https://shirokoi.itch.io/temptations-ballad",
        "rss_url": "https://shirokoi.itch.io/temptations-ballad/devlog.rss",
        "thread_id": "1587508086544015642",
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


class _FirstImageExtractor(HTMLParser):
    """Extract the first http(s) image src URL from an HTML fragment."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.image_url = ""

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if self.image_url or tag.lower() != "img":
            return
        for key, value in attrs:
            if key.lower() == "src" and value:
                candidate = safe_http_url(html.unescape(value))
                if candidate:
                    self.image_url = candidate
                    return


def extract_first_image_url(raw_html: str) -> str:
    if not raw_html:
        return ""
    parser = _FirstImageExtractor()
    parser.feed(raw_html)
    parser.close()
    return parser.image_url


def extract_rss_item_image(item: ET.Element, body_html: str) -> str:
    # 1. Prefer the first <img src="http(s)://..."> inside description/content HTML.
    from_html = extract_first_image_url(body_html)
    if from_html:
        return from_html

    # 2. Fallback to media tags / image enclosure on the RSS item.
    for child in item.iter():
        tag_name = child.tag.rsplit("}", 1)[-1].lower()
        if tag_name in {"content", "thumbnail"}:
            medium = (child.attrib.get("medium") or "").strip().lower()
            mime_type = (child.attrib.get("type") or "").strip().lower()
            if tag_name == "content" and medium and medium != "image" and not mime_type.startswith("image/"):
                continue
            if tag_name == "content" and mime_type and not mime_type.startswith("image/") and medium != "image":
                continue
            candidate = safe_http_url(child.attrib.get("url") or "")
            if candidate:
                return candidate
        elif tag_name == "enclosure":
            mime_type = (child.attrib.get("type") or "").strip().lower()
            if mime_type.startswith("image/"):
                candidate = safe_http_url(child.attrib.get("url") or "")
                if candidate:
                    return candidate

    return ""


def parse_rss_devlog_images(xml_text: str) -> dict[str, str]:
    root = ET.fromstring(xml_text)
    images: dict[str, str] = {}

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
        entry_id = guid or link or f"{title}|{date}"
        if not entry_id:
            continue

        image_url = extract_rss_item_image(item, body_html)
        if not image_url and content_encoded and desc:
            # Also check the shorter HTML field if the longer one had no image tag.
            other_html = desc if body_html == content_encoded else content_encoded
            image_url = extract_first_image_url(other_html)

        if image_url:
            images[entry_id] = image_url

    return images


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

        image_url = extract_rss_item_image(item, body_html)
        if not image_url and content_encoded and desc:
            other_html = desc if body_html == content_encoded else content_encoded
            image_url = extract_first_image_url(other_html)

        entry_dict: dict[str, str] = {
            "id": entry_id,
            "title": title or "Devlog Update",
            "date": date,
            "link": link,
            "text": text,
        }
        if image_url:
            entry_dict["image"] = image_url

        items.append(entry_dict)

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
        normalized: dict[str, str] = {
            "id": eid,
            "title": str(entry.get("title") or "").strip(),
            "date": str(entry.get("date") or "").strip(),
            "link": safe_http_url(str(entry.get("link") or "")),
            "text": str(entry.get("text") or "").strip(),
        }
        existing_img = safe_http_url(str(entry.get("image") or ""))
        if existing_img:
            normalized["image"] = existing_img
        by_key[eid] = normalized

    for entry in incoming:
        eid = entry["id"]
        prev_entry = by_key.get(eid)
        merged = dict(entry)
        incoming_img = safe_http_url(str(merged.get("image") or ""))
        if incoming_img:
            merged["image"] = incoming_img
        elif prev_entry and prev_entry.get("image"):
            merged["image"] = prev_entry["image"]
        else:
            merged.pop("image", None)
        by_key[eid] = merged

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


def devlog_entry_key(entry: dict[str, Any]) -> str:
    return str(entry.get("id") or entry.get("link") or "").strip()


def find_new_devlogs(
    existing: list[dict[str, Any]], incoming: list[dict[str, str]]
) -> list[dict[str, str]]:
    existing_keys = {
        devlog_entry_key(entry)
        for entry in existing
        if isinstance(entry, dict) and devlog_entry_key(entry)
    }
    seen_new: set[str] = set()
    new_entries: list[dict[str, str]] = []
    for entry in incoming:
        key = devlog_entry_key(entry)
        if not key or key in existing_keys or key in seen_new:
            continue
        seen_new.add(key)
        new_entries.append(entry)

    # Notify oldest new entry first so Discord thread reads chronologically.
    new_entries.sort(
        key=lambda e: (
            parse_pub_date_ts(e["date"]) is None,
            parse_pub_date_ts(e["date"]) or 0.0,
        )
    )
    return new_entries


def build_discord_thread_url(webhook_url: str, thread_id: str) -> str:
    base = safe_http_url(webhook_url)
    tid = (thread_id or "").strip()
    if not base or not tid:
        return ""
    parsed = urllib.parse.urlsplit(base)
    query_items = [
        (k, v)
        for k, v in urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
        if k != "thread_id"
    ]
    query_items.append(("thread_id", tid))
    new_query = urllib.parse.urlencode(query_items)
    return urllib.parse.urlunsplit(
        (parsed.scheme, parsed.netloc, parsed.path, new_query, parsed.fragment)
    )


def send_discord_devlog_notification(
    webhook_url: str,
    game: dict[str, str],
    entry: dict[str, str],
    files: list[str],
    image_url: str = "",
) -> bool:
    target_url = build_discord_thread_url(webhook_url, game.get("thread_id", ""))
    if not target_url:
        return False

    title = (entry.get("title") or "Devlog Update").strip()[:256]
    raw_text = (entry.get("text") or "").strip()
    if len(raw_text) > 1000:
        description = raw_text[:997].rstrip() + "..."
    else:
        description = raw_text

    embed: dict[str, Any] = {
        "title": f"📣 {title}"[:256],
        "color": 0x10B981,
        "footer": {"text": f"{game['name']} • {game['dev']}"[:2048]},
    }
    if description:
        embed["description"] = description

    post_url = safe_http_url(entry.get("link", "")) or safe_http_url(game.get("url", ""))
    if post_url:
        embed["url"] = post_url

    ts = parse_pub_date_ts(entry.get("date", ""))
    if ts is not None:
        embed["timestamp"] = datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()

    safe_image = safe_http_url(image_url)
    if safe_image:
        embed["image"] = {"url": safe_image}

    if files:
        file_lines = "\n".join(f"• `{name}`" for name in files[:5])
        if len(file_lines) > 1024:
            file_lines = file_lines[:1021] + "..."
        embed["fields"] = [{"name": "ไฟล์ล่าสุด", "value": file_lines, "inline": False}]

    payload = {
        "allowed_mentions": {"parse": []},
        "embeds": [embed],
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

    for attempt in range(2):
        req = urllib.request.Request(
            target_url,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SEC) as resp:
                status = getattr(resp, "status", 200)
                return 200 <= status < 300
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt == 0:
                retry_after = 2.0
                try:
                    data = json.loads(exc.read().decode("utf-8", errors="replace"))
                    retry_after = min(float(data.get("retry_after", 2.0)), 10.0)
                except (ValueError, TypeError, json.JSONDecodeError):
                    pass
                time.sleep(max(retry_after, 0.5))
                continue
            print(
                f"[warn] {game['slug']}: Discord webhook failed (HTTP {exc.code})",
                file=sys.stderr,
            )
            return False
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            print(
                f"[warn] {game['slug']}: Discord webhook error ({type(exc).__name__})",
                file=sys.stderr,
            )
            return False
    return False


def parse_backfill_count(raw: str | None) -> int:
    cleaned = (raw or "").strip()
    if not cleaned:
        return 0
    try:
        return max(0, int(cleaned))
    except ValueError:
        return 0


def main() -> int:
    existing_all = load_existing_updates()
    updated_all: dict[str, Any] = dict(existing_all)
    rss_success_count = 0
    discord_webhook_url = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()
    backfill_count = parse_backfill_count(os.environ.get("BACKFILL_COUNT"))

    if backfill_count > 0:
        print(f"[info] Backfill mode enabled: sending up to {backfill_count} latest post(s) per game")

    for game in GAMES:
        slug = game["slug"]
        prev = existing_all.get(slug) if isinstance(existing_all.get(slug), dict) else {}
        prev_files = prev.get("files") if isinstance(prev.get("files"), list) else []
        prev_devlogs = prev.get("devlogs") if isinstance(prev.get("devlogs"), list) else []
        incoming_devlogs: list[dict[str, str]] = []
        new_devlogs: list[dict[str, str]] = []
        image_by_key: dict[str, str] = {}

        # 1. Fetch RSS devlogs
        try:
            rss_xml = fetch_url_text(game["rss_url"])
            incoming_devlogs = parse_rss_devlogs(rss_xml)
            image_by_key = parse_rss_devlog_images(rss_xml)
            new_devlogs = find_new_devlogs(prev_devlogs, incoming_devlogs)
            devlogs = merge_and_sort_devlogs(prev_devlogs, incoming_devlogs)
            rss_success_count += 1
            print(
                f"[ok] {slug}: fetched {len(incoming_devlogs)} RSS post(s) "
                f"(new: {len(new_devlogs)}, total stored: {len(devlogs)})"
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

        # 3. Notify Discord Forum thread (backfill mode OR new devlogs only)
        thread_id = game.get("thread_id", "").strip()
        if discord_webhook_url and thread_id:
            if backfill_count > 0:
                posts_to_send = list(reversed(devlogs[:backfill_count]))
                if posts_to_send:
                    sent_count = 0
                    for idx, entry in enumerate(posts_to_send):
                        entry_image = image_by_key.get(devlog_entry_key(entry), "")
                        if send_discord_devlog_notification(
                            discord_webhook_url, game, entry, files, image_url=entry_image
                        ):
                            sent_count += 1
                        if idx + 1 < len(posts_to_send):
                            time.sleep(0.75)
                    print(
                        f"[ok] {slug}: backfill sent {sent_count}/{len(posts_to_send)} "
                        "Discord notification(s)"
                    )
            elif new_devlogs:
                if not prev_devlogs:
                    print(
                        f"[info] {slug}: initial baseline stored ({len(new_devlogs)} post(s)); "
                        "skipping Discord backfill"
                    )
                else:
                    sent_count = 0
                    for idx, entry in enumerate(new_devlogs):
                        entry_image = image_by_key.get(devlog_entry_key(entry), "")
                        if send_discord_devlog_notification(
                            discord_webhook_url, game, entry, files, image_url=entry_image
                        ):
                            sent_count += 1
                        if idx + 1 < len(new_devlogs):
                            time.sleep(0.75)
                    print(f"[ok] {slug}: sent {sent_count}/{len(new_devlogs)} Discord notification(s)")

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
