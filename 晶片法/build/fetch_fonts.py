"""Collect every unique glyph from timeline.js and film.js and download a subsetted Noto Sans TC font."""
import os
import re
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
OUT_DIR = os.path.join(PROJ, "fonts")
os.makedirs(OUT_DIR, exist_ok=True)


def collect_chars():
    chars = set()
    # Include standard printable ASCII and common CJK punctuation
    for code in range(32, 127):
        chars.add(chr(code))
    chars.update("，。、；：！？「」『』（）《》〈〉【】—…·×÷＋－＝→←↔↑↓％＊／｜　・–")
    for fname in ("timeline.js", "film.js", "index.html"):
        fpath = os.path.join(PROJ, fname)
        if not os.path.exists(fpath):
            continue
        with open(fpath, "r", encoding="utf-8") as f:
            for ch in f.read():
                if ord(ch) >= 32 and ch not in ("\r", "\n", "\t"):
                    chars.add(ch)
    return "".join(sorted(chars))


def main():
    text = collect_chars()
    print(f"Collected {len(text)} unique characters.")
    encoded = urllib.parse.quote(text, safe="")
    # Use a legacy non-woff2 user-agent so Google Fonts returns a single variable/static TTF (compatible with index.html)
    # Wait: modern Google Fonts returns variable woff2 for Chrome UA, or static TTF for curl/Python default UA.
    # Let's request woff2 with weights 400;500;700;900 OR static TTF wght 400;700;900.
    css_url = f"https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400&text={encoded}"
    req = urllib.request.Request(
        css_url,
        headers={"User-Agent": "Mozilla/5.0 (compatible; FontDownloader/1.0)"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        css = resp.read().decode("utf-8")
    m = re.search(r"url\((https://[^)]+)\)", css)
    if not m:
        raise RuntimeError(f"Could not find font URL in CSS:\n{css[:500]}")
    font_url = m.group(1)
    ext = ".woff2" if ".woff2" in font_url else ".ttf"
    out_path = os.path.join(OUT_DIR, f"noto-sans-tc-400{ext}")
    print(f"Downloading {font_url[:90]}... -> {out_path}")
    f_req = urllib.request.Request(font_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(f_req, timeout=30) as resp:
        data = resp.read()
    if len(data) < 20000:
        raise RuntimeError(f"Downloaded font unexpectedly small: {len(data)} bytes")
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Saved {out_path} ({len(data)} bytes)")


if __name__ == "__main__":
    main()
