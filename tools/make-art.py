"""Draws the phone icon and link-preview images from the logo files. Run: python3 tools/make-art.py <folder holding @fontsource/shrikhand and outfit>"""
import base64, glob, sys
from playwright.sync_api import sync_playwright
logo, icon = open("img/logo.svg").read(), open("img/icon.svg").read()   # from img/brand: "Header for dark backgrounds" and "Icon"
def ff(n, f): return f"@font-face{{font-family:{n};src:url(data:font/woff2;base64,{base64.b64encode(open(glob.glob(sys.argv[1] + '/**/' + f, recursive=True)[0], 'rb').read()).decode()})}}"
css = ff("Shrikhand", "shrikhand-latin-400-normal.woff2") + ff("Outfit", "outfit-latin-600-normal.woff2")
TARGET = open('img/target.svg').read().replace('<svg ', '<svg class="t" ', 1)
def card(h, sub): return f'''<style>{css}*{{box-sizing:border-box}}body{{margin:0;width:1200px;height:630px;background:radial-gradient(120% 130% at 78% 0%,#0a22a8 0%,#04105a 34%,#000 72%);color:#fff;font-family:Outfit;padding:36px 60px;position:relative;overflow:hidden}}.t{{position:absolute;width:640px;right:-170px;top:60px}}.n{{display:flex;align-items:center;gap:16px;font:400 34px Shrikhand}}.n svg{{width:200px;margin:-8px 0 0 -6px}}h1{{font:400 68px/1 Shrikhand;color:#f4ede5;margin:18px 0;width:600px}}p{{font:600 31px/1.35 Outfit;margin:0;width:520px}}</style>{TARGET}<div class=n>{logo}</div><h1>{h}</h1><p>{sub}</p>'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 630})
    for f, h, s in [("home", "Pick your archers. Name your captain.", "Fan-run fantasy leagues for the biggest tournaments in archery"), ("lancaster-2027", "2027 Lancaster Classic Fantasy League", "Fan-run and free to join. Pick 11 archers and a captain.")]:
        pg.set_content(card(h, s)); pg.wait_for_timeout(300); pg.screenshot(path=f"img/share-{f}.jpg", type="jpeg", quality=88)
    pg.set_viewport_size({"width": 180, "height": 180}); pg.set_content(f'<style>body{{margin:0}}svg{{display:block;width:180px}}</style>{icon.replace(' rx="130"', "")}'); pg.screenshot(path="img/icon-180.png")
    b.close()
