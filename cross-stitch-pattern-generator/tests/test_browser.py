"""Offline browser checks. See README.md for setup."""
import os
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.driver = sync_playwright().start()
        cls.browser = cls.driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.driver.stop()

    def setUp(self):
        self.page = self.browser.new_page(accept_downloads=True)
        self.page.set_default_timeout(7000)
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("request", lambda r: self.errors.append(r.url)
                     if r.url.startswith(("http:", "https:")) else None)
        self.page.context.set_offline(True)
        self.page.goto((Path(__file__).resolve().parents[1] / "index.html").as_uri())

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def download(self, button):
        with self.page.expect_download(timeout=20000) as event:
            self.page.click(button)
        return event.value.path()

    def test_phone_width(self):
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), 390)

    def test_chart_and_exports(self):
        import csv
        import json
        page = self.page
        page.click("#sample")
        page.wait_for_selector("#chart:visible")
        self.assertEqual(page.evaluate("DMC.length"), 454)
        self.assertEqual(page.evaluate("[pattern.w,pattern.h]"), [48, 48])
        self.assertTrue(1 < page.evaluate("pattern.palette.length") <= 5)
        page.select_option("#tool", "erase")
        before = page.evaluate("counts().reduce((a,b)=>a+b,0)")
        page.locator("#chart").click(position={"x": 240, "y": 205})
        self.assertEqual(page.evaluate("counts().reduce((a,b)=>a+b,0)"), before-1)
        page.click("#undo")
        with self.download("#csv").open(encoding="utf-8-sig") as f:
            self.assertEqual(sum(int(r["Stitches"]) for r in csv.DictReader(f)), before)
        self.assertEqual(self.download("#png").read_bytes()[:8], b"\x89PNG\r\n\x1a\n")
        for mode in ("reference", "detailed"):
            page.select_option("#pdfStyle", mode)
            data = self.download("#pdf").read_bytes()
            self.assertTrue(data.startswith(b"%PDF-") and data.rstrip().endswith(b"%%EOF"))
        data = self.download("#save").read_bytes()
        original = json.loads(data)["pattern"]["cells"]
        page.reload()
        page.set_input_files("#project", {"name": "test.stitch.json", "mimeType": "application/json", "buffer": data})
        page.wait_for_selector("#chart:visible")
        self.assertEqual(page.evaluate("pattern.cells"), original)
        self.assertEqual(page.input_value("#coverImage"), "stitched")
