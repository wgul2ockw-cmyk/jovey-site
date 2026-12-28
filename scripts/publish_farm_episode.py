"""Deterministic public projection. Only operate on a disposable staging checkout.
Authority, approvals, version checks, transaction and deployment live upstream.
"""
from datetime import date, datetime
from html import escape as esc
from pathlib import Path
from urllib.parse import urlsplit
import hashlib
import json
import re

BASE = "https://jovey.co"
ROOT = Path(__file__).resolve().parents[1]
LANG = {
    "en": ("English", "en_US", "Watch full story on YouTube", "Load video", "Films & articles", "Research notes", "Shorts", "Related films", "Updated"),
    "th": ("ไทย", "th_TH", "ดูเรื่องเต็มบน YouTube", "โหลดวิดีโอ", "ภาพยนตร์และบทความ", "แหล่งอ้างอิง", "คลิปสั้น", "เรื่องที่เกี่ยวข้อง", "อัปเดต"),
    "es": ("Español", "es_ES", "Ver la historia completa en YouTube", "Cargar vídeo", "Películas y artículos", "Fuentes", "Cortos", "Más películas", "Actualizado"),
    "hi": ("हिन्दी", "hi_IN", "YouTube पर पूरी कहानी देखें", "वीडियो लोड करें", "फ़िल्में और लेख", "स्रोत", "शॉर्ट्स", "संबंधित फ़िल्में", "अपडेट"),
    "ru": ("Русский", "ru_RU", "Смотреть фильм на YouTube", "Загрузить видео", "Фильмы и статьи", "Источники", "Короткие видео", "Другие фильмы", "Обновлено"),
    "zh-TW": ("繁體中文", "zh_TW", "在 YouTube 觀看完整影片", "載入影片", "影片與文章", "參考資料", "短片", "相關影片", "更新"),
}
SLUG = r"[a-z0-9]+(?:-[a-z0-9]+)*"
VIDEO = r"[-_a-zA-Z0-9]{11}"
UNSAFE = re.compile(
    r"[<>\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|(?:^|\s)[~/]|(?:file|data|javascript|https?):"
    r"|(?:/Users/|/private/|/home/|/tmp/)|\.\./|@|(?:password|secret|token|api.?key|bearer|authorization)\b"
    r"|(?:sk-|gh[pousr]_|github_pat_|AIza|AKIA)[a-zA-Z0-9_-]{8,}|[a-f0-9]{48,}", re.I)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def exact(obj, keys):
    require(type(obj) is dict and set(obj) == set(keys.split()), "unexpected fields")


def plain(s, limit=240):
    require(type(s) is str and 0 < len(s.strip()) <= limit and not UNSAFE.search(s), "unsafe text")
    return esc(s, quote=True)


def stamp(s):
    d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    require(d.tzinfo is not None, "missing UTC offset")
    return d


def source_url(s):
    u = urlsplit(s)
    require(s.startswith("https://") and u.netloc == u.hostname and
            re.fullmatch(r"(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}", u.netloc) and
            not u.netloc.endswith((".local", ".internal", ".localhost", ".test", ".invalid", ".onion")) and
            not u.query and re.fullmatch(r"/(?:[\w./~-]|%20)*", u.path) and
            not re.search(r"\.\.|//|(?:token|secret|ghp_|sk-|private|api[_-]?key)", u.path, re.I) and
            re.fullmatch(r"(?:page=\d+|[\w-]{0,64})", u.fragment) and
            not re.search(r"""[\s\\<>"'@\x00-\x1f]""", s), "unsafe source")
    return esc(s, quote=True)


def route(r):
    return f'/farm/{r["locale"]}/{r["slug"]}/'


def media(key, size):
    return f"/farm/img/{key}-{size}.jpg"


def pictures(r):
    return [r["cover"]] + [b["image"] for b in r["blocks"] if b["image"] is not None]


def validate(r, preview=False):
    exact(r, "locale slug edition title description film film_title released published updated cover blocks sources shorts related")
    require(r["locale"] in LANG and len(r["slug"]) <= 90 and re.fullmatch(SLUG, r["slug"]), "route")
    for k in ("edition", "title", "description", "film_title"):
        plain(r[k], 320)
    require(r["title"].endswith(("?", "？")) and len(r["description"]) >= 24, "missing question or summary")
    require(re.fullmatch(VIDEO, r["film"]), "invalid film ID")
    if not preview or r["released"]:
        stamp(r["released"])
    if not preview:
        require(stamp(r["released"]).date() <= date.fromisoformat(r["published"]) <=
                date.fromisoformat(r["updated"]) <= date.today(), "invalid dates")
    else:
        require(r["published"] is None and r["updated"] is None, "preview dates")
    for k in ("blocks", "sources", "shorts", "related"):
        require(type(r[k]) is list, "expected list")
    require(2 <= len(r["blocks"]) <= 60 and 1 <= len(r["sources"]) <= 80, "missing article or sources")
    used = set()
    for s in r["sources"]:
        exact(s, "name url as_of scope")
        for k in ("name", "as_of", "scope"):
            plain(s[k], 360)
        source_url(s["url"])
    for b in r["blocks"]:
        exact(b, "heading body cites image")
        plain(b["heading"])
        plain(b["body"], 2200)
        require(len(b["body"]) >= 40 and type(b["cites"]) is list and b["cites"] and all(
            type(i) is int and 1 <= i <= len(r["sources"]) for i in b["cites"]), "unsupported block")
        used.update(b["cites"])
    require(len(used) == len(r["sources"]), "unused sources")
    for im in pictures(r):
        exact(im, "key alt caption")
        require(re.fullmatch("[a-f0-9]{32}", im["key"]), "asset key")
        plain(im["alt"])
        plain(im["caption"], 420)
    ids = {r["film"]}
    chapters = {}
    for s in r["shorts"]:
        if "section" in s:
            exact(s, "id title section start")
            section, seconds = s["section"], s["start"]
            require(type(section) is int and 1 <= section <= len(r["blocks"]) and section not in chapters
                    and type(seconds) is int and 0 <= seconds < 86400, "invalid chapter")
            chapters[section] = seconds
        else:
            exact(s, "id title")
        require(re.fullmatch(VIDEO, s["id"]) and s["id"] not in ids, "duplicate or invalid Short")
        plain(s["title"])
        ids.add(s["id"])
    require([chapters[i] for i in sorted(chapters)] == sorted(set(chapters.values())), "chapter order")
    require(all(re.fullmatch(SLUG, s) and s != r["slug"] for s in r["related"]), "related path")


def catalog(rows, preview=False):
    seen, ids = set(), set()
    for r in rows:
        validate(r, preview)
        require(route(r) not in seen and r["film"] not in ids, "duplicate film or route")
        seen.add(route(r))
        ids.add(r["film"])
    require(not ids.intersection(s["id"] for r in rows for s in r["shorts"]), "format collision")
    return sorted(rows, key=lambda r: (-stamp(r["released"]).timestamp() if r["released"] else 0,
                                      r["slug"], list(LANG).index(r["locale"])))


# Reuse the deployed Blog shell. Only repository-owned fragments can supply markup.
def site_chrome(preview, post):
    blog = (ROOT / "blog/index.html").read_text(encoding="utf-8")

    def fragment(start, end):
        return blog[blog.index(start):blog.index(end, blog.index(start)) + len(end)]

    assets = fragment('<link rel="preconnect" href="https://fonts.googleapis.com">',
                      '<link rel="stylesheet" href="/assets/blog.css">')
    nav = fragment("<nav>", "</nav>").replace('class="plain active"', 'class="plain"')
    footer = fragment("<footer>", "</footer>")
    anchor = '<a class="plain" href="/projects/">Projects</a>'
    require(anchor in nav and '<a href="/projects/">Projects</a>' in footer, "review Jovey navigation")
    nav = nav.replace(anchor, anchor + '\n      <a class="plain active" href="/farm/" aria-current="' +
                      ("location" if post else "page") + '">Farm</a>')
    if preview:
        nav = nav.replace('<div class="links">', '<span class="chip preview" lang="en">Private <span>preview</span></span>\n    <div class="links">')
    footer = footer.replace('<a href="/projects/">Projects</a>',
                            '<a href="/projects/">Projects</a>\n      <a href="/farm/">Farm</a>')
    scripts = '<script src="/assets/field.js"></script>'
    if post:
        scripts += '\n<script src="/assets/read-progress.js"></script>'
    return assets, nav, footer, scripts


def languages(group, current=None):
    if len(group) < 2:
        return ""
    links = []
    for r in group:
        lang = r["locale"]
        active = ' aria-current="page"' if current == r else ''
        links.append(f'<a class="chip" lang="{lang}" hreflang="{lang}" href="{route(r)}"{active}>{LANG[lang][0]}</a>')
    return '<span class="chips languages" role="group" aria-label="Languages">' + "".join(links) + '</span>'


def farm_asset(ext, preview=False):
    path = f"/farm/farm.{ext}"
    if preview:
        return path
    revision = hashlib.sha256((ROOT / path[1:]).read_bytes()).hexdigest()[:16]
    return f"{path}?v={revision}"


def shell(url, lang, title, desc, graph, content, image, preview, alternates=()):
    title, desc = plain(title, 320), plain(desc, 360)
    img = BASE + image
    assets, nav, footer, scripts = site_chrome(preview, url != "/farm/")
    data = json.dumps({"@context": "https://schema.org", "@graph": graph},
                      ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    links = "".join(f'<link rel="alternate" hreflang="{r["locale"]}" href="{BASE}{route(r)}">'
                    for r in alternates) if len(alternates) > 1 else ""
    return f"""<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title}</title><meta name="description" content="{desc}">
<meta name="robots" content="{'noindex,nofollow' if preview else 'index,follow,max-image-preview:large'}">
<link rel="canonical" href="{BASE}{url}">{links}
<link rel="icon" href="/assets/logo.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/logo.png">
<meta property="og:type" content="{'website' if url == '/farm/' else 'article'}">
<meta property="og:site_name" content="Jovey"><meta property="og:locale" content="{LANG[lang][1]}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:image" content="{img}"><meta property="og:url" content="{BASE}{url}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}"><meta name="twitter:image" content="{img}">
{assets}
<link rel="stylesheet" href="{farm_asset('css', preview)}">
<script type="application/ld+json">{data}</script>
</head>
<body>
<canvas id="field" aria-hidden="true"></canvas>
<main>
  {nav}
  {content}
  {footer}
</main>
{scripts}
<script src="{farm_asset('js', preview)}"></script>
</body>
</html>
"""


def picture(im, lazy=False, card=False):
    key = im["key"]
    cls = ' class="post-card__cover"' if card else ""
    return (f'<img{cls} src="{media(key,1280)}" srcset="{media(key,640)} 640w, {media(key,1280)} 1280w" '
            f'sizes="(max-width: 740px) 100vw, 800px" width="1280" height="720" alt="{plain(im["alt"])}" '
            + ('loading="lazy"' if lazy else 'fetchpriority="high"') + '>')


READ = {"en":"Read article", "th":"อ่านต่อ", "es":"Leer artículo", "hi":"लेख पढ़ें",
        "ru":"Читать статью", "zh-TW":"閱讀文章"}


def watch(r, placement):
    lang = r["locale"]
    return (f'<a class="pill small watch" data-placement="{placement}" data-episode="{r["slug"]}" lang="{lang}" '
            f'href="https://www.youtube.com/watch?v={r["film"]}">'
            '<svg class="link-arrow" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">'
            f'<path d="M3 1.8v12.4L14 8z"/></svg>{LANG[lang][2]}</a>')


def catalog_card(group, featured):
    # Keep one card per film. Each available translation uses only its own art and watch ID.
    search = " ".join(" ".join([r["title"], r["description"], r["edition"], LANG[r["locale"]][0]]
             + [b["heading"] + " " + b["body"] for b in r["blocks"]]
             + [s["name"] for s in r["sources"]]) for r in group)
    variants = []
    for i, r in enumerate(group):
        lang = r["locale"]
        url = route(r)
        active = "" if i == 0 else " hidden"
        label = f'<span class="chip">{plain(r["edition"])}</span>'
        read = f'<a class="post-card__read read" href="{url}">{READ[lang]} →</a>'
        count = sum("section" in s for s in r["shorts"])
        if count:
            read += f'<a class="post-card__read" href="{url}#chapters">{count} {LANG[lang][6]} ↓</a>'
        foot = watch(r, "feature") if featured else (f'<time>{r["published"]}</time>' if r["published"] else "")
        variants.append(f"""<div class="edition" lang="{lang}"{active}>
  <a class="film-art" href="{url}">{picture(r["cover"], not featured or i > 0, True)}</a>
  <div class="post-card__body">
    <div class="post-card__cats">{label}</div>
    <h2><a href="{url}">{plain(r["title"])}</a></h2>
    <p class="post-card__excerpt">{plain(r["description"],320)}</p>
    <div class="post-card__foot">{foot}{read}</div>
  </div>
</div>""")
    return (f'<article class="post-card{" featured" if featured else ""}" data-search="{esc(search)}">'
            + "".join(variants) + languages(group) + '</article>')


def index(rows, preview):
    groups = {}
    for r in rows:
        groups.setdefault(r["slug"], []).append(r)
    title = "JoVEY Farm | How farming works"
    desc = "Explore the engineering behind everyday food through animated films, illustrated articles and the research behind each story."
    graph = [{"@type": "CollectionPage", "name": "JoVEY Farm", "url": BASE + "/farm/", "description": desc,
              "isPartOf": {"@id": BASE + "/#website"}}]
    content = """<header class="blog-head" id="films">
    <div class="orb"><img src="/assets/orb-rainbow.png" alt=""></div>
    <span class="sec-label">Films &amp; articles</span>
    <h1>JoVEY Farm</h1>
    <p>How does your food get from the farm to the table?</p>
  </header>"""
    if not rows:
        content += """<section class="wrap"><div class="blog-empty">
          <p>Our first film and illustrated article will appear here when they’re ready.</p>
          <a class="pill small ghost" href="/blog/">Explore the Jovey journal →</a>
        </div></section>"""
        return shell("/farm/", "en", title, desc, graph, content, "/assets/orb-rainbow.png", preview)
    langs = [lang for lang in LANG if any(r["locale"] == lang for r in rows)]
    buttons = ""
    if len(langs) > 1:
        options = [(lang, LANG[lang][0]) for lang in langs]
        initial = rows[0]["locale"]
        if len(groups) > 1:
            options.insert(0, ("", "All languages"))
            initial = ""
        buttons = "".join(f'<button class="filter-pill{" active" if lang == initial else ""}" '
                          f'data-language="{lang}" aria-pressed="{str(lang == initial).lower()}">{label}</button>'
                          for lang, label in options)
    content += f"""<div id="finder" class="filters wrap" hidden>
    <label class="filter-pill lookup">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" aria-label="Search articles and sources" placeholder="Search articles and sources">
    </label>
    <div class="locale-options" role="group" aria-label="Film language">{buttons}</div>
  </div>
  <section class="wrap" aria-label="Films and articles">
    <div class="post-grid">"""
    content += "\n".join(catalog_card(group, i == 0) for i, group in enumerate(groups.values()))
    content += '</div><p class="blog-empty" role="status" hidden>No matches. Try another word or language.</p></section>'
    return shell("/farm/", "en", title, desc, graph, content, media(rows[0]["cover"]["key"],1280), preview)


CHAPTERS = {
    "en": ("Jump to a chapter", "Watch the Short", "Full film at"),
    "th": ("เลือกอ่านหรือดูเป็นตอน", "ดูคลิปสั้น", "ดูช่วงนี้ในเรื่องเต็ม"),
    "es": ("Ir a un capítulo", "Ver el Short", "Película completa desde"),
    "hi": ("अध्याय चुनें", "शॉर्ट देखें", "पूरी फ़िल्म यहाँ से देखें"),
    "ru": ("Выберите главу", "Смотреть Shorts", "Фильм с отметки"),
    "zh-TW": ("選擇章節", "觀看短片", "從這裡看完整版"),
}


def chapter_time(short):
    minutes, seconds = divmod(short["start"], 60)
    return f"{minutes:02}:{seconds:02}"


PLAYER = {
    "en": ("Watch here", "Close player"), "th": ("ดูในหน้านี้", "ปิดวิดีโอ"),
    "es": ("Ver aquí", "Cerrar reproductor"), "hi": ("यहाँ देखें", "प्लेयर बंद करें"),
    "ru": ("Смотреть здесь", "Закрыть плеер"), "zh-TW": ("在此觀看", "關閉播放器"),
}


def reading_sheet(r, closing="", group=()):
    lang = r["locale"]
    jump, watch_short, at = CHAPTERS[lang]
    here, close = PLAYER[lang]
    linked = {s["section"]:s for s in r.get("shorts", []) if "section" in s}
    body = f'<div class="post-body"><div class="prose"><p class="lead">{plain(r["description"],320)}</p>'
    if linked:
        body += f'<section id="chapters" class="chapter-list"><div class="chapter-heading"><h2>{jump}</h2>'
        for alt in group:
            other = alt["locale"]
            if other != lang and any("section" in s for s in alt["shorts"]):
                body += (f'<a class="chapter-alt" lang="{other}" hreflang="{other}" '
                         f'href="{route(alt)}#chapters">{LANG[other][0]} →</a>')
        body += '</div>'
        for i, short in sorted(linked.items()):
            body += (f'<a href="#part-{i}"><span>{chapter_time(short)}</span>'
                     f'{plain(r["blocks"][i-1]["heading"])}</a>')
        body += '</section>'
    for i, b in enumerate(r["blocks"], 1):
        refs = " ".join(f'<a href="{source_url(r["sources"][n-1]["url"])}" aria-label="{plain(r["sources"][n-1]["name"])}">[{n}]</a>' for n in b["cites"])
        body += f'<section id="part-{i}"><h2 id="part-title-{i}">{plain(b["heading"])}</h2><p>{plain(b["body"],2200)} <sup>{refs}</sup></p>'
        if b["image"]:
            body += f'<figure>{picture(b["image"],True)}<figcaption>{plain(b["image"]["caption"],420)}</figcaption></figure>'
        if i in linked:
            short = linked[i]
            body += (f'<div class="chapter-watch"><div class="short-card">'
                     f'<a class="short" href="https://www.youtube.com/shorts/{short["id"]}">'
                     f'<b>{watch_short} ↗</b> {plain(short["title"])}</a>'
                     f'<button class="pill small" hidden data-video="{short["id"]}" data-close="{close}" '
                     f'aria-controls="short-{i}" aria-expanded="false" aria-describedby="part-title-{i}">▶ {here}</button>'
                     f'<div class="short-screen" id="short-{i}" hidden></div></div>'
                     f'<a data-placement="chapter-{i}" href="https://www.youtube.com/watch?v={r["film"]}&amp;t={short["start"]}s">'
                     f'▶ {at} · {chapter_time(short)}</a><a href="#chapters">↑ {jump}</a></div>')
        body += '</section>'
    body += '</div>' + closing + f'<section class="prose"><h2>{LANG[lang][5]}</h2><ol class="refs">'
    for s in r["sources"]:
        body += f'<li><a href="{source_url(s["url"])}">{plain(s["name"],360)}</a> · {plain(s["as_of"])}<br>{plain(s["scope"],360)}</li>'
    return body + '</ol></section>'


def article(r, rows, preview):
    url = route(r)
    lang = r["locale"]
    t = LANG[lang]
    group = [a for a in rows if a["slug"] == r["slug"]]
    hero = media(r["cover"]["key"],1280)
    hit = {"@type": "Article", "headline": r["title"], "inLanguage": lang, "description": r["description"],
           "mainEntityOfPage": BASE + url, "image": [BASE + hero], "isPartOf": {"@id": BASE + "/#website"},
           "author": {"@type": "Organization", "name": "JoVEY Farm", "url": BASE + "/farm/"}}
    graph = [hit, {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "item": BASE + "/farm/", "name": "JoVEY Farm"},
        {"@type": "ListItem", "position": 2, "name": r["title"], "item": BASE + url}]}]
    dates = ""
    if not preview:
        hit.update(datePublished=r["published"], dateModified=r["updated"])
        dates = f'<span class="dot">·</span><time>{r["published"]}</time>'
        if r["published"] != r["updated"]:
            dates += f'<span>{t[8]} <time>{r["updated"]}</time></span>'
        hit["video"] = {"@type": "VideoObject", "name": r["film_title"], "description": r["description"],
                        "uploadDate": r["released"], "thumbnailUrl": [BASE + hero],
                        "embedUrl": "https://www.youtube-nocookie.com/embed/" + r["film"]}
    back = f'<a class="back" href="/farm/#films">← {t[4]}</a>'
    body = f"""<article class="post" data-episode="{r['slug']}">
    {back}
    <header class="post-hero">
      <span class="post-eyebrow">{plain(r['edition'])}</span>
      <h1 class="post-title">{plain(r['title'])}</h1>
      <div class="post-meta"><span class="by">JoVEY Farm</span>{dates}{languages(group,r)}</div>
      <div class="post-meta">{watch(r,'opening')}</div>
    </header>
    <figure class="post-cover">
      <div class="screen">{picture(r['cover'])}
        <button class="pill small" hidden data-video="{r['film']}">▶ &nbsp;{PLAYER[lang][0]}</button>
      </div>
      <figcaption>{plain(r['cover']['caption'],420)}</figcaption>
    </figure>"""
    closing = (f'<div class="callout"><div class="callout__txt"><b>{plain(r["film_title"],320)}</b>'
               f'<span>JoVEY Farm</span></div>{watch(r,"closing")}</div>')
    body += reading_sheet(r, closing, group)
    unlinked = [s for s in r["shorts"] if "section" not in s]
    if unlinked:
        body += f'<section class="prose"><h2>{t[6]}</h2><ul>' + "".join(
            f'<li><a href="https://www.youtube.com/shorts/{s["id"]}">{plain(s["title"])}</a></li>'
            for s in unlinked) + "</ul></section>"
    more = [a for a in rows if a["slug"] in r["related"] and a["locale"] == lang]
    if more:
        body += f'<section class="prose"><h2>{t[7]}</h2>' + "".join(
            f'<p><a href="{route(a)}">{plain(a["title"])}</a></p>' for a in more) + "</section>"
    body += f'<p class="post-sign">Jovey <span>|</span> Ultimate from within</p></div><div class="post-foot">{back}</div></article>'
    return shell(url, lang, r["title"] + " | JoVEY Farm", r["description"], graph, body, hero, preview, group)


def render(root, records, preview=False, check=False):
    rows = catalog(records, preview)
    files = {"farm/index.html": index(rows, preview)}
    expected = set()
    for r in rows:
        files[route(r).strip("/") + "/index.html"] = article(r, rows, preview)
        for im in pictures(r):
            parts = [root / media(im["key"], w)[1:] for w in (640,1280)]
            expected.update(parts)
            require(all(p.is_file() and not p.is_symlink() and p.stat().st_size < 1300000 for p in parts), "missing web image")
            payloads = [p.read_bytes() for p in parts]
            require(all(a.startswith(b"\xff\xd8\xff") and a.endswith(b"\xff\xd9") for a in payloads) and
                    hashlib.sha256(b"".join(payloads)).hexdigest()[:32] == im["key"], "changed web image")
    if not preview:
        files["farm/catalog.json"] = json.dumps(rows, ensure_ascii=False, indent=2) + "\n"
    for path, text in files.items():
        f = root / path
        require(f.resolve() == f.absolute(), "unsafe output path")
        if check:
            require(f.is_file() and f.read_text(encoding="utf-8") == text, "regenerate " + path)
        elif not f.exists() or f.read_text(encoding="utf-8") != text:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(text, encoding="utf-8")
    return {root / p for p in files} | expected


def check_tree():
    rows = json.loads((ROOT/"farm/catalog.json").read_text())
    expected = render(ROOT, rows, check=True) | {ROOT/"farm/farm.css", ROOT/"farm/farm.js"}
    actual = {p for p in (ROOT/"farm").rglob("*") if p.is_file() or p.is_symlink()}
    require(actual == expected and not any(p.is_symlink() for p in actual), "unexpected Farm files")
    return rows


if __name__ == "__main__":
    print(f"Farm validated · {len(check_tree())} articles")
