"""Mobile check: Android (Chromium engine) and iPhone (WebKit engine), portrait and landscape."""
import subprocess
import sys
import time

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:8080/"
TARGETS = (("chromium", "Pixel 7"), ("chromium", "Galaxy S9+"), ("webkit", "iPhone 13"), ("webkit", "iPhone SE"))


def check(page, offline_capable):
    def add(shop):
        page.fill("[name=merchant]", shop)
        page.fill("[name=total]", "12,50")
        page.locator("#form button").tap()

    def confirmed(n):
        expect(page.locator("#list li").filter(has_text="confirm")).to_have_count(n, timeout=15000)

    for box in [b.bounding_box() for b in page.locator("button, input").all()]:
        assert box["height"] >= 44, f"tap target of {box['height']}px"
    add("Demo Market")
    confirmed(1)
    if offline_capable:
        page.evaluate("navigator.serviceWorker.ready.then(() => true)")
        page.reload()
        page.context.set_offline(True)
        page.reload()
        add("Offline Shop")
        assert page.locator("#list li").count() == 2
        page.context.set_offline(False)
        page.locator("#retry-queue-btn").tap()
        confirmed(2)


def main(engines):
    server = subprocess.Popen(["node", "scripts/serve.mjs"])
    failures = []
    try:
        time.sleep(1.5)
        with sync_playwright() as pw:
            for engine, device in TARGETS:
                if engine not in engines:
                    continue
                browser = getattr(pw, engine).launch()
                for suffix in ("", " landscape"):
                    for locale in ("en-US", "fr-FR"):
                        name = f"{engine} {device}{suffix} {locale}"
                        context = browser.new_context(**pw.devices[device + suffix], locale=locale)
                        page = context.new_page()
                        errors = []
                        page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
                        page.on("console", lambda m, errors=errors: m.type == "error" and errors.append(m.text))
                        try:
                            page.goto(BASE)
                            page.wait_for_load_state("networkidle")
                            assert page.evaluate("document.documentElement.lang") == locale[:2], "wrong language"
                            wide = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                            assert wide <= 0, f"horizontal scroll of {wide}px"
                            assert not errors, f"page errors: {errors}"
                            check(page, engine == "chromium")
                            print("ok  ", name)
                        except Exception as error:  # report every device, then fail
                            failures.append(name)
                            print("FAIL", name, error)
                        context.close()
                browser.close()
    finally:
        server.terminate()
    print(f"failures: {len(failures)}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or ["chromium", "webkit"]))
