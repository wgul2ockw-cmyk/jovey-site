import unittest
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import re

import gen_sitemap
import publish_farm_episode as f


def sample(**update):
    # In-memory schema fixture, never written into the public catalog.
    art = dict(key="a"*32, alt="Sample & cover", caption="Illustration")
    row = dict(locale="en", slug="test-film", edition="Test", title="What changed?",
               description="Sample description for the rendering code.", film="A"*11, film_title="Test film",
               released="2024-02-19T14:00:00Z", published="2024-02-20", updated="2024-02-20",
               cover=art, blocks=[dict(heading="Test", body="Safe text & quotes in an explanatory paragraph.",
                                       cites=[1], image=None)] * 2,
               sources=[dict(name="Sample", url="https://example.org/reference", as_of="2024", scope="Testing")],
               shorts=[], related=[])
    return {**row, **update}


class Farm(unittest.TestCase):
    def test_invalid(self):
        for item in [dict(slug="../away"), dict(slug="a/b"), dict(locale="en-US"),
                     dict(film="x"*10+"?"), dict(sources=[]), dict(blocks=[]),
                     dict(title="<script>alert(1)</script>?"), dict(title="Read /Users/person?"),
                     dict(title="sk-xxxxxxxxx?"), dict(unknown=True),
                     dict(shorts=[dict(id="A"*11,title="x")])]:
            with self.subTest(item=item), self.assertRaises(ValueError):
                f.catalog([sample(**item)])
        for url in ("file:///foo", "http://example.com/", "https://evil.test/", "https://user@example.com/",
                    "https://127.0.0.1/", "https://x.org/../x", "https://a.org/%2e%2e/", "javascript:1",
                    "https://x.org/?token=bad", "https://x.org:8443/path"):
            with self.assertRaises(ValueError):
                f.source_url(url)

    def test_availability(self):
        en = sample()
        th = sample(locale="th", film="B"*11, title="ทำไมจึงเปลี่ยนไป?", description="คำอธิบายภาษาไทยที่มีเนื้อหาสำหรับการทดสอบ")
        self.assertNotIn("hreflang", f.article(en, [en], False))
        both = f.catalog([th, en])
        listing = f.index(both, False)
        self.assertEqual(listing.count('class="post-card featured"'), 1)
        self.assertEqual(listing.count('class="edition"'), 2)
        self.assertEqual(listing.count('aria-pressed="true"'), 1)
        self.assertNotIn("All languages", listing)
        self.assertIn("All languages", f.index(both+[sample(slug="second",film="C"*11)],False))
        for item in both:
            self.assertIn('data-language="' + item["locale"] + '"', listing)
            self.assertIn("https://www.youtube.com/watch?v=" + item["film"], listing)
            doc = f.article(item, both, False)
            for locale in ("th", "en"):
                self.assertIn('rel="alternate" hreflang="' + locale + '"', doc)
            self.assertIn('lang="' + item["locale"] + '"', doc)
        with self.assertRaises(ValueError):
            f.catalog([en, en])

    def test_shared_jovey_templates(self):
        row = sample()
        post = f.article(row, [row], False)
        for doc in (f.index([], False), f.index([row], False), post):
            for src in ("blog.css", "logo.png", "field.js"):
                self.assertIn("/assets/" + src, doc)
                self.assertTrue((f.ROOT / "assets" / src).is_file())
            self.assertEqual(doc.count('<nav>'), 1)
            self.assertEqual(doc.count('<footer>'), 1)
            self.assertEqual(doc.count('<h1'), 1)
            for ext in ("css", "js"):
                self.assertIn(f.farm_asset(ext), doc)
                self.assertRegex(f.farm_asset(ext), r"\?v=[0-9a-f]{16}$")
                self.assertEqual(f.farm_asset(ext, True), f"/farm/farm.{ext}")
            self.assertIn('href="/farm/" aria-current=', doc)
            self.assertNotIn('class="chip preview"', doc)
        self.assertIn('/assets/read-progress.js', post)
        self.assertIn('class="post-body"', post)
        self.assertIn('class="blog-head"', f.index([], False))
        self.assertIn('class="chip preview"', f.article(row, [row], True))

    def test_chapters(self):
        a = dict(id="B"*11, title="Water & wind", section=1, start=0)
        b = dict(id="C"*11, title="Steam", section=2, start=143)
        row = sample(shorts=[b, a])
        f.validate(row)
        doc = f.article(row, [row], False)
        self.assertEqual(doc.count("youtube.com/shorts/"), 2)
        self.assertIn('href="#part-2"', doc)
        self.assertIn('id="part-2"', doc)
        self.assertIn('watch?v=AAAAAAAAAAA&amp;t=143s', doc)
        self.assertIn("02:23", doc)
        self.assertIn("Water &amp; wind", doc)
        self.assertIn('/test-film/#chapters', f.index([row], False))
        self.assertEqual(doc.count('hidden data-video='), 3)
        self.assertIn('aria-controls="short-2"', doc)
        self.assertIn('id="short-2" hidden', doc)
        self.assertNotIn('<iframe', doc)
        thai = sample(locale="th", film="D"*11, shorts=[dict(a,id="E"*11)])
        both = [row, thai]
        for this, other in ((row,thai), (thai,row)):
            html = f.article(this, both, False)
            self.assertIn('href="'+f.route(other)+'#chapters"', html)
            self.assertIn('hreflang="'+other["locale"]+'" href="'+f.route(other)+'"', html)
            self.assertNotIn('data-video="'+other["film"]+'"', html)
            self.assertNotIn('/shorts/'+other["shorts"][0]["id"], html)
        for change in (dict(section=1), dict(section=3), dict(start=-1), dict(start=0),
                       dict(start=True), dict(start='3" onclick="evil')):
            with self.assertRaises(ValueError):
                f.validate(sample(shorts=[a,dict(b,**change)]))

    def test_html(self):
        r = sample(title='Water & "wind"?')
        data = f.article(r, [r], False)
        self.assertIn('Water &amp; &quot;wind&quot;?', data)
        self.assertIn("https://www.youtube.com/watch?v=" + r["film"], data)
        self.assertNotIn("<iframe", data)
        self.assertIn("Safe text &amp;", data)
        ld = json.loads(re.search(r'ld\+json">(.*?)</script>',data)[1])["@graph"]
        self.assertEqual(ld[0]["video"]["uploadDate"], r["released"])
        self.assertEqual(ld[1]["@type"], "BreadcrumbList")

    def test_noindex_or_missing(self):
        r = sample()
        with TemporaryDirectory() as work, patch.object(gen_sitemap, "ROOT", work):
            root = Path(work)/"farm"
            root.mkdir()
            (root/"catalog.json").write_text(json.dumps([r]))
            self.assertEqual(gen_sitemap.build()[1], 0)
            p = root / "en/test-film/index.html"
            p.parent.mkdir(parents=True)
            p.write_text(f.article(r,[r],True))
            self.assertEqual(gen_sitemap.build()[1], 0)
            p.write_text(f.article(r,[r],False))
            self.assertEqual(gen_sitemap.build()[1], 1)
            self.assertIn("<lastmod>2024-02-20", gen_sitemap.build()[0])


if __name__ == "__main__":
    unittest.main()
