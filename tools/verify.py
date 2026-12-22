"""Developer-only link checker for CSE Research Map.

Not loaded by the website. Run it from the project folder:

    python tools/verify.py video <youtube-url> [<youtube-url> ...]
    python tools/verify.py doi <doi-or-url> [...]
    python tools/verify.py arxiv <arxiv-id-or-url> [...]
    python tools/verify.py url <url> [...]

It prints what the official source says (title, authors, year, venue)
so the site data can be checked against it by hand.
"""
import json
import re
import ssl
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

UA = {"User-Agent": "Mozilla/5.0 (compatible; ThesisCompassLinkCheck/1.0)"}


def get(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read().decode("utf-8", "replace")
    except urllib.error.URLError as ex:
        # Some Windows machines lack the certificate chain for export.arxiv.org.
        # Retry without verification for public metadata reads only.
        if "CERTIFICATE_VERIFY_FAILED" not in str(ex):
            raise
        ctx = ssl._create_unverified_context()
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
            return r.read().decode("utf-8", "replace")


def youtube_id(url):
    m = re.search(r"(?:v=|youtu\.be/|shorts/|embed/)([A-Za-z0-9_-]{11})", url)
    return m.group(1) if m else url


def check_video(url):
    vid = youtube_id(url)
    api = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(
        f"https://www.youtube.com/watch?v={vid}", safe=""
    )
    try:
        d = json.loads(get(api))
        return {"ok": True, "id": vid, "title": d.get("title"), "channel": d.get("author_name")}
    except Exception as ex:  # noqa: BLE001
        return {"ok": False, "id": vid, "error": str(ex)}


def check_doi(doi):
    doi = re.sub(r"^https?://(dx\.)?doi\.org/", "", doi).strip()
    try:
        d = json.loads(get("https://api.crossref.org/works/" + urllib.parse.quote(doi, safe=""), timeout=40))
        m = d["message"]
        issued = m.get("issued", {}).get("date-parts", [[None]])[0]
        authors = [
            (a.get("given", "") + " " + a.get("family", "")).strip()
            for a in m.get("author", [])
        ]
        return {
            "ok": True,
            "doi": m.get("DOI"),
            "title": (m.get("title") or [""])[0],
            "authors": authors,
            "year": issued[0] if issued else None,
            "venue": (m.get("container-title") or [""])[0] or m.get("publisher"),
            "type": m.get("type"),
            "url": m.get("URL"),
        }
    except Exception as ex:  # noqa: BLE001
        return {"ok": False, "doi": doi, "error": str(ex)}


def check_arxiv(ref):
    m = re.search(r"(\d{4}\.\d{4,5}|[a-z-]+/\d{7})", ref)
    aid = m.group(1) if m else ref
    try:
        xml = get("http://export.arxiv.org/api/query?id_list=" + aid + "&max_results=1")
        ns = {"a": "http://www.w3.org/2005/Atom", "arxiv": "http://arxiv.org/schemas/atom"}
        root = ET.fromstring(xml)
        entry = root.find("a:entry", ns)
        if entry is None:
            return {"ok": False, "id": aid, "error": "no entry"}
        authors = [a.find("a:name", ns).text for a in entry.findall("a:author", ns)]
        journal_ref = entry.find("arxiv:journal_ref", ns)
        doi = entry.find("arxiv:doi", ns)
        return {
            "ok": True,
            "id": aid,
            "title": " ".join(entry.find("a:title", ns).text.split()),
            "authors": authors,
            "published": entry.find("a:published", ns).text[:10],
            "journal_ref": journal_ref.text if journal_ref is not None else None,
            "doi": doi.text if doi is not None else None,
        }
    except Exception as ex:  # noqa: BLE001
        return {"ok": False, "id": aid, "error": str(ex)}


def check_url(url):
    try:
        html = get(url, timeout=40)
        m = re.search(r"<title[^>]*>(.*?)</title>", html, re.I | re.S)
        title = re.sub(r"\s+", " ", m.group(1)).strip() if m else "(no title)"
        return {"ok": True, "url": url, "title": title[:200]}
    except Exception as ex:  # noqa: BLE001
        return {"ok": False, "url": url, "error": str(ex)}


def search_doi(query):
    """Find a DOI using Crossref's search (for papers whose DOI is not known)."""
    try:
        d = json.loads(
            get("https://api.crossref.org/works?rows=4&select=DOI,title,author,issued,container-title&query.bibliographic="
                + urllib.parse.quote(query), timeout=40)
        )
        out = []
        for m in d["message"]["items"]:
            issued = m.get("issued", {}).get("date-parts", [[None]])[0]
            out.append(
                {
                    "doi": m.get("DOI"),
                    "title": (m.get("title") or [""])[0],
                    "year": issued[0] if issued else None,
                    "venue": (m.get("container-title") or [""])[0],
                }
            )
        return {"ok": True, "query": query, "results": out}
    except Exception as ex:  # noqa: BLE001
        return {"ok": False, "query": query, "error": str(ex)}


def search_yt(query):
    """List the first YouTube results for a query (id, title, channel)."""
    try:
        html = get("https://www.youtube.com/results?search_query=" + urllib.parse.quote_plus(query) + "&hl=en")
        m = re.search(r"var ytInitialData = (\{.*?\});</script>", html, re.S)
        if not m:
            return {"ok": False, "query": query, "error": "no ytInitialData"}
        data = json.loads(m.group(1))
        found = []

        def walk(node):
            if isinstance(node, dict):
                if "videoRenderer" in node:
                    v = node["videoRenderer"]
                    title = "".join(r.get("text", "") for r in v.get("title", {}).get("runs", []))
                    channel = "".join(
                        r.get("text", "") for r in v.get("ownerText", {}).get("runs", [])
                    ) or "".join(
                        r.get("text", "") for r in v.get("longBylineText", {}).get("runs", [])
                    )
                    found.append(
                        {
                            "id": v.get("videoId"),
                            "title": title,
                            "channel": channel,
                            "length": v.get("lengthText", {}).get("simpleText"),
                        }
                    )
                for val in node.values():
                    walk(val)
            elif isinstance(node, list):
                for val in node:
                    walk(val)

        walk(data)
        return {"ok": True, "query": query, "results": found[:8]}
    except Exception as ex:  # noqa: BLE001
        return {"ok": False, "query": query, "error": str(ex)}


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    mode, refs = sys.argv[1], sys.argv[2:]
    fn = {
        "video": check_video,
        "doi": check_doi,
        "arxiv": check_arxiv,
        "url": check_url,
        "doi-search": search_doi,
        "ytsearch": search_yt,
    }[mode]
    for ref in refs:
        print(json.dumps(fn(ref), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
