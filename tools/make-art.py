"""Draws the logo, icons and link-preview images. Run: python3 tools/make-art.py <folder holding @fontsource/shrikhand and outfit>"""
import base64, glob, sys
from playwright.sync_api import sync_playwright
R = "#e41c34"
CUP = f'''<g fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><path d="M24 17H9.500C9.500 36 16 47 31 49"/><path d="M76 17H90.500C90.500 36 84 47 69 49"/></g>
<path fill="#fff" d="M22 7H78a2 2 0 0 1 2 2V33C80 52 67 63.500 50 63.500S20 52 20 33V9a2 2 0 0 1 2-2z"/>
<circle cx="50" cy="34" r="21" fill="{R}"/><circle cx="50" cy="34" r="14" fill="#fff"/><circle cx="50" cy="34" r="7" fill="{R}"/>
<path fill="#fff" d="M45 62H55C55 71 57 76 62 79H38C43 76 45 71 45 62zM31 79H69a2 2 0 0 1 2 2V91a2 2 0 0 1-2 2H31a2 2 0 0 1-2-2V81a2 2 0 0 1 2-2z"/>'''
logo = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 92 92">{CUP}</svg>\n'
icon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18"/><g transform="translate(11 11) scale(.78)">{CUP}</g></svg>\n'
open("img/logo.svg", "w").write(logo); open("img/icon.svg", "w").write(icon)
def ff(n, f): return f"@font-face{{font-family:{n};src:url(data:font/woff2;base64,{base64.b64encode(open(glob.glob(sys.argv[1] + '/**/' + f, recursive=True)[0], 'rb').read()).decode()})}}"
css = ff("Shrikhand", "shrikhand-latin-400-normal.woff2") + ff("Outfit", "outfit-latin-600-normal.woff2")
TARGET = '<svg class="t" viewBox="0 0 400 400"><circle cx="200" cy="200" r="200" fill="#fff"/><circle cx="200" cy="200" r="164"/><circle cx="200" cy="200" r="128" fill="#0058a8"/><circle cx="200" cy="200" r="92" fill="#e41c34"/><circle cx="200" cy="200" r="56" fill="#ffe11a"/><circle cx="200" cy="200" r="24" fill="none" stroke="#000" stroke-width="2"/></svg>'
def card(h, sub): return f'''<style>{css}*{{box-sizing:border-box}}body{{margin:0;width:1200px;height:630px;background:#000;color:#fff;font-family:Outfit;padding:36px 60px;position:relative;overflow:hidden}}.t{{position:absolute;width:640px;right:-170px;top:60px}}.n{{display:flex;align-items:center;gap:16px;font:400 34px Shrikhand}}.n svg{{width:64px}}h1{{font:400 74px/1 Shrikhand;color:#f4ede5;margin:20px 0 20px;width:600px}}p{{font:600 31px/1.35 Outfit;margin:0;width:520px}}</style>{TARGET}<div class=n>{logo}Ringer Fantasy Games</div><h1>{h}</h1><p>{sub}</p>'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 630})
    for f, h, s in [("home", "Pick your archers. Name your captain.", "Fan-run fantasy leagues for the biggest tournaments in archery"), ("lancaster-2027", "2027 Lancaster Classic Fantasy League", "Fan-run and free to join. Top 3 win SpiderSilk Bow Strings.")]:
        pg.set_content(card(h, s)); pg.wait_for_timeout(300); pg.screenshot(path=f"img/share-{f}.jpg", type="jpeg", quality=88)
    pg.set_viewport_size({"width": 180, "height": 180}); pg.set_content(f'<style>body{{margin:0}}svg{{display:block;width:180px}}</style>{icon.replace(chr(32) + "rx=" + chr(34) + "18" + chr(34), "")}'); pg.screenshot(path="img/icon-180.png")
    b.close()
