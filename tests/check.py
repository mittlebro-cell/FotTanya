"""Run from the repo root with Python, Playwright, Pillow and zxing-cpp."""
import io
import shutil
import threading
from datetime import datetime, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import zxingcpp
from PIL import Image
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
site = f"http://127.0.0.1:{server.server_port}/"
errors = []


def check_page(page, screen):
    page.wait_for_selector("#" + screen)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), screen
    assert not errors, errors


def wipe(page, mobile):
    rect = page.locator("canvas").bounding_box()
    y = rect["y"] + rect["height"]/2
    xs = [rect["x"] + rect["width"]*i/10 for i in range(1, 10)]
    if mobile:
        cdp = page.context.new_cdp_session(page)
        for i, x in enumerate(xs):
            cdp.send("Input.dispatchTouchEvent", {
                "type": "touchMove" if i else "touchStart", "touchPoints": [{"x": x, "y": y}]
            })
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    else:
        page.mouse.move(xs[0], y)
        page.mouse.down()
        page.mouse.move(xs[-1], y, steps=9)
        page.mouse.up()
    page.wait_for_selector(".clear")


def invite(browser, w, h):
    mobile = w < 600
    page = browser.new_page(viewport={"width": w, "height": h}, has_touch=mobile,
                            is_mobile=mobile, permissions=["clipboard-read", "clipboard-write"])
    page.set_default_timeout(4000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    click = page.tap if mobile else page.click
    page.goto(site)
    check_page(page, "intro")
    wipe(page, mobile)
    click("#next")
    check_page(page, "invite")
    if mobile:
        click("#no")
        check_page(page, "invite")
    else:
        page.hover("#no")
    page.wait_for_selector("#no.moved")
    click("#no")
    check_page(page, "decline")
    click("#decline button")
    click("#yes")
    tomorrow = (datetime.now()+timedelta(days=2)).date().isoformat()
    for i, activity in enumerate(["кино", "кафе", "прогулка", "боулинг"], 1):
        check_page(page, "activity")
        click(f".choices button:nth-child({i})")
        check_page(page, "when")
        if i == 1:
            click("form button")
            assert page.locator("form:invalid").count()
            page.fill("#date", "2000-01-01")
            page.fill("#time", "18:30")
            click("form button")
            assert page.locator("#date:invalid").count()
        page.fill("#date", tomorrow)
        page.fill("#time", "18:30")
        click("form button")
        check_page(page, "final")
        message = page.inner_text("#message")
        assert activity in message and "18:30" in message and tomorrow[:4] in message
        link = urlsplit(page.get_attribute("#send", "href"))
        assert (link.scheme, link.netloc, link.path) == ("https", "t.me", "/pash1ik")
        assert parse_qs(link.query)["text"] == [message]
        click("#copy")
        page.wait_for_selector('[role=status]:not(:empty)')
        assert page.evaluate("navigator.clipboard.readText()") == message
        click("#final button.link")
        click("#when button.link")
    click("#activity button.link")
    check_page(page, "invite")
    page.reload()
    click("#skip")
    click("#next")
    click("#yes")
    check_page(page, "activity")
    page.close()
    print("OK", w, h)


def test_qr(browser):
    page = browser.new_page(viewport={"width": 320, "height": 568}, has_touch=True, is_mobile=True)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(site + "qr.html")
    for url in ["https://mittlebro-cell.github.io/FotTanya/", "https://example.org/for-tanya/"]:
        page.fill("#url", url)
        page.tap("button")
        check_page(page, "result")
        with page.expect_download() as downloaded:
            page.tap("a")
        image = Image.open(io.BytesIO(downloaded.value.path().read_bytes()))
        for size in [image.width, 240, 150]:
            decoded = zxingcpp.read_barcode(image.resize((size, size)))
            assert decoded and decoded.text == url, size
    print("OK QR")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for size in [(320, 568), (390, 844), (430, 932), (1280, 800)]:
        invite(browser, *size)
    test_qr(browser)
    browser.close()
server.shutdown()
