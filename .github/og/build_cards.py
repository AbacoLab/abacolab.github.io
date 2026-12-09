"""The link previews of the site, img/og/<card>.png at 1200x630, drawn from the pages themselves.

    python3 .github/og/build_cards.py                 # redraw the cards whose page or picture changed
    python3 .github/og/build_cards.py --force all     # redraw every card (or --force audit,home)

Run by .github/workflows/link-previews.yml on every push to main that touches a page, and by hand when needed.
A card is the page's own <h1> (its line breaks and its serif accent), the page's og:description (without a leading
«Label:» the card already shows) and one picture the page already shows, named in cards.json: an image of the site,
«plans» for the plans of pricing.html with their prices, «live» for the audit's dashboard photographed from the page.
A card is redrawn only when what it is made of changes: state.json keeps one fingerprint per card. A redrawn card gets
a new ?v= in every page that names it, so X, Discord and Telegram fetch the new image instead of their old copy.

Why (Gio, 7 December 2026, «le anteprime delle pagine vanno fatte sempre separatamente?»): the previews were drawn by
hand from titles written into a script on the Mac, and three of them (Scripts, Phisys, Albedo) kept an old title for
days after their pages changed. The cards of the studies (hl-accounts, timeframe) are made with the study's images and
are not here.
"""
import argparse
import base64
import functools
import hashlib
import html
import http.server
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

import websocket   # websocket-client

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CARDS = json.load(open(os.path.join(HERE, "cards.json"), encoding="utf-8"))
STATE = os.path.join(HERE, "state.json")
W, H = 1200, 630
LIVE_SELECTOR = "#audit-view"      # the audit's dashboard, filled by hl_account.js once it has read the example account
LIVE_WIDTH, LIVE_RATIO = 1000, 1.45 # the top left of the dashboard: the account's tiles, the curve and the drawdown, legible at card size
LIVE_MARGIN = 12                    # the dashboard's own edge stays in the picture
BLOCKED = ["*umami*"]              # the drawing is not a visit

CSS = """
html,body{margin:0;background:#1b1d22}
.card{width:1200px;height:630px;box-sizing:border-box;padding:64px 72px;display:grid;grid-template-columns:%(cols)s;gap:56px;
  align-items:center;color:#ece8df;font-family:"Geist",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;
  position:relative;overflow:hidden}
.logo{position:absolute;left:72px;top:56px;height:38px;width:auto}
.text{align-self:end;padding-bottom:18px;min-width:0}
.lbl{font:500 20px/1.2 "Geist Mono",ui-monospace,monospace;color:#e07c4e;margin:0 0 22px}
h1{font-weight:600;font-size:64px;line-height:1.02;letter-spacing:-.035em;margin:0;text-wrap:balance;overflow-wrap:normal}
h1 .nb{white-space:nowrap}
h1 em{font-family:"Instrument Serif",serif;font-style:italic;font-weight:400;letter-spacing:-.01em;color:#e07c4e;font-size:1.06em}
.lede{font-weight:400;font-size:24px;line-height:1.4;color:#a8abb2;margin:24px 0 0;text-wrap:pretty}
.shot{align-self:center;border:1px solid #33363e;border-radius:14px;overflow:hidden;background:#22252b;box-shadow:0 24px 60px rgba(0,0,0,.35)}
.shot img{display:block;width:100%;height:auto}
.plans{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-self:center}
.plan{border:1px solid #33363e;border-radius:12px;background:#22252b;padding:18px 20px}
.plan.on{border-color:#e07c4e}
.plan b{display:block;font-weight:600;font-size:26px;letter-spacing:-.02em}
.plan span{font:500 20px/1.4 "Geist Mono",ui-monospace,monospace;color:#e07c4e}
.plan small{font-size:15px;color:#a8abb2}
.plan s{color:#a8abb2;text-decoration-thickness:1px}
.plan em{font-style:normal;font-size:17px;font-weight:500;color:#ece8df}
.plan.wide{grid-column:1/3}
"""

# The title shrinks until the text fits between the logo and the bottom margin, then the lede; the page says when it is done.
FIT = """
document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.complete ? 0 :
    new Promise(r => { i.onload = i.onerror = r; })))).then(() => {
  const card = document.querySelector('.card'), text = document.querySelector('.text'),
        h1 = text.querySelector('h1'), lede = text.querySelector('.lede'), logo = document.querySelector('.logo');
  const room = card.getBoundingClientRect().bottom - 64 - (logo.getBoundingClientRect().bottom + 36);
  const fits = () => text.scrollHeight <= room && h1.scrollWidth <= h1.clientWidth + 1;
  let size = 64, small = 24;
  while (!fits() && size > 36) { size -= 2; h1.style.fontSize = size + 'px'; }
  while (!fits() && small > 18) { small -= 1; lede.style.fontSize = small + 'px'; }
  const broken = [...document.images].filter(i => !i.naturalWidth).map(i => i.src);
  document.body.dataset.ready = broken.length ? 'broken image ' + broken.join(' ') : fits() ? 'ok' : 'overflow';
});
"""


def read(path, mode="r"):
    with open(os.path.join(ROOT, path), mode, **({} if "b" in mode else {"encoding": "utf-8"})) as f:
        return f.read()


def page_parts(key):
    """The page's <h1> as HTML (only <br> and <em> kept), its og:description as the lede, its logo."""
    c = CARDS[key]
    s = read(c["page"])
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S).group(1)
    site = re.search(r'<span data-only="site">(.*?)</span>', h1, re.S)      # albedo-set.html: the site's title, not the report's
    if site:
        h1 = site.group(1)
    h1 = re.sub(r"<br\s*/?>", "<br>", h1)
    h1 = re.sub(r"<em\b[^>]*>", "<em>", h1)
    h1 = re.sub(r"<(?!/?em>|br>)[^>]+>", "", h1).strip()
    h1 = re.sub(r"(?<![<\w/-])(\w+(?:-\w+)+)", r'<span class="nb">\1</span>', h1)     # «walk-forward» never breaks at its hyphen
    desc = html.unescape(re.search(r'<meta property="og:description" content="([^"]*)"', s).group(1)).strip()
    head = re.match(r"([^:]{1,40}):\s+(.+)", desc, re.S)
    if head and head.group(1).strip().lower() == c["label"].lower():       # «Phisys: draw your trades…» under the label «Phisys»
        desc = head.group(2)[:1].upper() + head.group(2)[1:]
    logo = re.search(r'<a class="logo"[^>]*>(<svg.*?</svg>)', s, re.S).group(1).replace("<svg ", '<svg class="logo" ', 1)
    return h1, desc, logo


def plans():
    """The plans of pricing.html: name, monthly price (struck through, with its offer, when the page strikes it), the one the page marks."""
    s = read("pricing.html")
    out = []
    for m in re.finditer(r'<article id="\w+" class="tier([^"]*)">(.*?)</article>', s, re.S):
        name = re.search(r'class="tname">([^<]+)<', m.group(2)).group(1).strip()
        box = re.search(r'<div class="price"[^>]*>(.*?)</div>', m.group(2), re.S)
        if not box:
            raise SystemExit(f"pricing.html: {name} has no price")
        amount = re.split(r"<small\b", box.group(1))[0]          # «€34<small>/ month</small>» or «<s>€21</s><small>…»
        price = re.sub(r"<[^>]+>", "", amount).strip()
        offer = re.search(r'class="price-sub offer"[^>]*>\s*<b>([^<]+)</b>', m.group(2))
        out.append({"name": name, "price": price, "struck": "<s>" in amount, "offer": offer.group(1).strip() if offer else "",
                    "on": "cu" in m.group(1).split()})
    if len(out) < 2:
        raise SystemExit("pricing.html: the plans were not found")
    return out


def card_html(key):
    c = CARDS[key]
    h1, lede, logo = page_parts(key)
    pic = c["picture"]
    if pic == "plans":
        right = '<div class="plans">' + "".join(
            f'<div class="plan{" on" if p["on"] else ""}{" wide" if i == 0 else ""}"><b>{html.escape(p["name"])}</b>'
            + (f'<span><s>{html.escape(p["price"])}</s></span> <em>{html.escape(p["offer"])}</em>' if p["struck"] and p["offer"] else
               f'<span>{html.escape(p["price"])}</span> <small>/ month</small>') + '</div>'
            for i, p in enumerate(plans())) + "</div>"
        cols = "1fr 0.9fr"
    else:
        src = "/__og/live.png" if pic == "live" else "/" + pic
        right = f'<div class="shot"><img src="{src}" alt=""></div>'
        cols = "1fr 1.05fr"
    return (f'<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/fonts.css">'
            f'<style>{CSS.replace("%(cols)s", cols)}</style></head><body><div class="card">{logo}<div class="text">'
            f'<p class="lbl">{html.escape(c["label"])}</p><h1>{h1}</h1><p class="lede">{html.escape(lede)}</p></div>{right}</div>'
            f'<script>{FIT}</script></body></html>')


def fingerprint(key, page):
    """What the card is made of: this script, its entry, the card's HTML, the fonts and the picture."""
    h = hashlib.sha1()
    h.update(read(os.path.relpath(__file__, ROOT), "rb"))
    h.update(json.dumps(CARDS[key], sort_keys=True).encode())
    h.update(page.encode())
    h.update(read("fonts.css", "rb"))
    pic = CARDS[key]["picture"]
    if pic == "live":      # the dashboard is drawn by the page and its scripts; the account's numbers move every day and do not count
        for f in (CARDS[key]["page"], "audit-frame.js", "v4.css", "site.css"):
            h.update(re.sub(rb"(img/og/[\w-]+\.png)\?v=[0-9A-Za-z]+", rb"\1", read(f, "rb")))     # not its own ?v=, or it redraws forever
    elif pic != "plans":
        h.update(read(pic, "rb"))
    return h.hexdigest()[:16]


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Site(http.server.SimpleHTTPRequestHandler):
    """The checkout as a site, plus the card being drawn (/__og/card/<key>) and the audit's photograph (/__og/live.png)."""
    live = b""

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.startswith("/__og/card/"):
            body, kind = card_html(path.rsplit("/", 1)[1]).encode(), "text/html; charset=utf-8"
        elif path == "/__og/live.png":
            body, kind = Site.live, "image/png"
        else:
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


def chrome_path():
    for c in (os.environ.get("CHROME"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              shutil.which("google-chrome"), shutil.which("google-chrome-stable"), shutil.which("chromium")):
        if c and os.path.exists(c):
            return c
    raise SystemExit("no Chrome found: set CHROME")


class Chrome:
    """One headless Chrome, driven through the DevTools protocol."""

    def __init__(self):
        port = free_port()
        self.profile = tempfile.mkdtemp(prefix="og-chrome-")
        args = [chrome_path(), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
                "--force-device-scale-factor=1", f"--remote-debugging-port={port}", "--remote-allow-origins=*",
                f"--user-data-dir={self.profile}", "about:blank"]
        if sys.platform.startswith("linux"):
            args.insert(1, "--no-sandbox")     # the CI runner forbids Chrome's sandbox; it opens only this site and Hyperliquid
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=2))
                break
            except Exception:
                time.sleep(0.2)
        else:
            raise SystemExit("Chrome did not open its DevTools port")
        self.ws = websocket.create_connection([t for t in tabs if t["type"] == "page"][0]["webSocketDebuggerUrl"],
                                              timeout=120, suppress_origin=True)
        self.n = 0
        self.call("Network.enable")
        self.call("Network.setBlockedURLs", {"urls": BLOCKED})

    def call(self, method, params=None):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get("id") == self.n:
                if "error" in r:
                    raise RuntimeError(f"{method}: {r['error']}")
                return r.get("result", {})

    def value(self, expression):
        return self.call("Runtime.evaluate", {"expression": expression, "returnByValue": True})["result"].get("value")

    def open(self, url, width, height):
        self.call("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})
        self.call("Page.navigate", {"url": url})

    def wait(self, expression, seconds):
        end = time.time() + seconds
        while time.time() < end:
            try:
                v = self.value(expression)
            except RuntimeError:
                v = None       # the page is still being replaced
            if v:
                return v
            time.sleep(0.5)
        return None

    def shot(self, clip):
        clip = dict(clip, scale=1)
        return base64.b64decode(self.call("Page.captureScreenshot", {"format": "png", "clip": clip, "captureBeyondViewport": True})["data"])

    def close(self):
        try:
            self.ws.close()
        finally:
            self.proc.terminate()
            self.proc.wait(timeout=20)
            shutil.rmtree(self.profile, ignore_errors=True)


def live_audit(ch, base):
    """The audit's dashboard as a visitor sees it once the example account is read: the top of #audit-view."""
    ch.open(f"{base}/{CARDS['audit']['page']}", 1440, 2400)
    probe = ("(() => { const v = document.querySelector('%s'); if (!v) return null; const r = v.getBoundingClientRect();"
             " const t = v.innerText; if (r.height < 300 || !t.includes('$') || /in progress/.test(t)) return null;"
             " const m = %d, w = Math.min(r.width, %d) + 2 * m;"
             " return {x: r.left + scrollX - m, y: r.top + scrollY - m, width: w, height: Math.min(r.height + 2 * m, w / %s)}; })()"
             % (LIVE_SELECTOR, LIVE_MARGIN, LIVE_WIDTH, LIVE_RATIO))
    for attempt in range(3):
        clip = ch.wait(probe, 120)
        if clip:
            time.sleep(2)          # the curves draw on the next frames
            return ch.shot(clip)
        ch.call("Page.reload")
    raise SystemExit(f"audit: {LIVE_SELECTOR} never showed a read account")


def draw(ch, base, key):
    ch.open(f"{base}/__og/card/{key}", W, H)
    ready = ch.wait(f"location.pathname === '/__og/card/{key}' && document.body && document.body.dataset.ready", 60)
    if ready != "ok":
        raise SystemExit(f"{key}: the card did not come out ({ready or 'timeout'})")
    return ch.shot({"x": 0, "y": 0, "width": W, "height": H})


def bump(key, version):
    """Every page that names img/og/<key>.png asks for this version."""
    pat = re.compile(r"(img/og/%s\.png)(\?v=[0-9A-Za-z]+)?(?=[\"'])" % re.escape(key))
    changed = []
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if not x.startswith(".")]
        for f in files:
            if f.endswith(".html"):
                p = os.path.join(d, f)
                s = open(p, encoding="utf-8").read()
                t = pat.sub(lambda m: f"{m.group(1)}?v={version}", s)
                if t != s:
                    open(p, "w", encoding="utf-8").write(t)
                    changed.append(os.path.relpath(p, ROOT))
    return changed


def main():
    ap = argparse.ArgumentParser(description="Draw the site's link previews, img/og/*.png, from the pages.")
    ap.add_argument("--force", default="", help="«all» or cards separated by commas, redrawn even if unchanged")
    ap.add_argument("--only", default="", help="cards separated by commas; the default is every card of cards.json")
    a = ap.parse_args()
    keys = [k for k in a.only.split(",") if k] or list(CARDS)
    force = set(keys) if a.force.strip() == "all" else {k for k in a.force.split(",") if k}
    unknown = (set(keys) | force) - set(CARDS)
    if unknown:
        raise SystemExit(f"not in cards.json: {', '.join(sorted(unknown))}")
    keys += sorted(force - set(keys))
    state = json.load(open(STATE)) if os.path.exists(STATE) else {}
    todo = []
    for k in keys:
        fp = fingerprint(k, card_html(k))
        if k in force or state.get(k) != fp or not os.path.exists(os.path.join(ROOT, "img", "og", f"{k}.png")):
            todo.append((k, fp))
    if not todo:
        print("every card is current")
        return
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Site, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    ch = Chrome()
    try:
        for k, fp in todo:
            if CARDS[k]["picture"] == "live":
                Site.live = live_audit(ch, base)
            png = draw(ch, base, k)
            open(os.path.join(ROOT, "img", "og", f"{k}.png"), "wb").write(png)
            state[k] = fp
            pages = bump(k, hashlib.sha1(png).hexdigest()[:8])
            print(f"{k}: drawn; ?v= in {', '.join(pages) or 'no page'}")
    finally:
        ch.close()
        server.shutdown()
    with open(STATE, "w") as f:
        json.dump(dict(sorted(state.items())), f, indent=1)
        f.write("\n")


if __name__ == "__main__":
    main()
