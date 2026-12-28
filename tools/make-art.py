"""Draws the logo, icons and link-preview images. Run: python3 tools/make-art.py <folder holding @fontsource/forum and pridi>"""
import base64, glob, sys
from playwright.sync_api import sync_playwright
R = "#e70000"
CUP = f'''<g fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><path d="M24 17H9.500C9.500 36 16 47 31 49"/><path d="M76 17H90.500C90.500 36 84 47 69 49"/></g>
<path fill="#fff" d="M22 7H78a2 2 0 0 1 2 2V33C80 52 67 63.500 50 63.500S20 52 20 33V9a2 2 0 0 1 2-2z"/>
<circle cx="50" cy="34" r="21" fill="{R}"/><circle cx="50" cy="34" r="14" fill="#fff"/><circle cx="50" cy="34" r="7" fill="{R}"/>
<path fill="#fff" d="M45 62H55C55 71 57 76 62 79H38C43 76 45 71 45 62zM31 79H69a2 2 0 0 1 2 2V91a2 2 0 0 1-2 2H31a2 2 0 0 1-2-2V81a2 2 0 0 1 2-2z"/>'''
logo = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 92 92">{CUP}</svg>\n'
icon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18"/><g transform="translate(11 11) scale(.78)">{CUP}</g></svg>\n'
open("img/logo.svg", "w").write(logo); open("img/icon.svg", "w").write(icon)
def ff(n, f): return f"@font-face{{font-family:{n};src:url(data:font/woff2;base64,{base64.b64encode(open(glob.glob(sys.argv[1] + '/**/' + f, recursive=True)[0], 'rb').read()).decode()})}}"
css = ff("Forum", "forum-latin-400-normal.woff2") + ff("Pridi", "pridi-latin-400-normal.woff2")
def card(h, sub): return f'''<style>{css}*{{box-sizing:border-box}}body{{margin:0;width:1200px;height:630px;background:linear-gradient(115deg,#1d0303,#000 45%,#0a1226);color:#fff;font-family:Forum;display:flex;align-items:center;gap:64px;padding:0 76px}}svg{{width:330px;flex:none}}.n{{font-size:42px}}.n b{{font-weight:400;color:#ff3b3b}}h1{{font-weight:400;font-size:82px;line-height:1.02;margin:22px 0}}p{{font:32px/1.35 Pridi;margin:0;color:#dcdce0}}</style>{logo}<div><div class=n>Ringer <b>Fantasy Games</b></div><h1>{h}</h1><p>{sub}</p></div>'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 630})
    for f, h, s in [("home", "Pick your archers. Name your captain.", "Fantasy leagues for the biggest tournaments in archery"), ("lancaster-2027", "2027 Lancaster Classic Fantasy League", "Free to join. Top 3 win SpiderSilk Bow Strings.")]:
        pg.set_content(card(h, s)); pg.wait_for_timeout(300); pg.screenshot(path=f"img/share-{f}.jpg", type="jpeg", quality=88)
    pg.set_viewport_size({"width": 180, "height": 180}); pg.set_content(f'<style>body{{margin:0}}svg{{display:block;width:180px}}</style>{icon.replace(chr(32) + "rx=" + chr(34) + "18" + chr(34), "")}'); pg.screenshot(path="img/icon-180.png")
    b.close()
