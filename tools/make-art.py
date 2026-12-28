"""Draws the phone icon and link-preview images from the logo files. Run: python3 tools/make-art.py <folder holding @fontsource/shrikhand and outfit>"""
import base64, glob, sys
from playwright.sync_api import sync_playwright
logo, icon = open("img/logo.svg").read(), open("img/icon.svg").read()   # from img/brand: "Header for dark backgrounds" and "Icon"
def ff(n, f): return f"@font-face{{font-family:{n};src:url(data:font/woff2;base64,{base64.b64encode(open(glob.glob(sys.argv[1] + '/**/' + f, recursive=True)[0], 'rb').read()).decode()})}}"
css = ff("Shrikhand", "shrikhand-latin-400-normal.woff2") + ff("Outfit", "outfit-latin-600-normal.woff2")
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.set_content(f'<style>{css}body{{margin:0}}svg{{display:block}}</style>{open("tools/share-pick-11.svg").read()}'); pg.wait_for_timeout(400); pg.screenshot(path="img/share-pick-11.jpg", type="jpeg", quality=90)
    pg.set_viewport_size({"width": 180, "height": 180}); pg.set_content(f'<style>body{{margin:0}}svg{{display:block;width:180px}}</style>{icon.replace(' rx="130"', "")}'); pg.screenshot(path="img/icon-180.png")
    b.close()
