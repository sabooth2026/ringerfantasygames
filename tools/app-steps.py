"""Draws the pictures on the "Get the app" page and puts them into install/index.html. Run from the repo's top folder: python3 tools/app-steps.py"""
import re
def inner(f): t=open(f).read(); t=t[t.index('>',t.index('<svg'))+1:t.rindex('</svg>')]; return re.sub(r'<title>.*?</title>','',t).strip()
IC=inner('img/icon.svg'); LG=inner('img/logo.svg')
CR='#f4ede5'; RED='#f0464a'; YEL='#ffd23f'; F='font-family="Outfit,Arial,sans-serif"'
def t(x,y,s,w,f='#fff',wt=500,a='start'): return f'<text x="{x}" y="{y}" font-size="{s}" fill="{f}" font-weight="{wt}" text-anchor="{a}" {F}>{w}</text>'
fa=lambda x,y,s:f'<svg x="{x}" y="{y}" width="{s}" height="{s}" viewBox="0 0 720 720">{IC}</svg>'
logo=lambda x,y,w:f'<svg x="{x}" y="{y}" width="{w}" height="{w*330/592:.0f}" viewBox="-10 190 592 330">{LG}</svg>'
# the pointer: the logo's red arrow, tip at (x,y), coming from angle a
def point(x,y,a,L=92): return f'<g transform="translate({x} {y}) rotate({a})"><g stroke="#fff" stroke-width="7" stroke-linejoin="round" fill="#fff"><path d="M4 0 L30 -15 L24 -5 H{L-14} L{L} -13 H{L+16} L{L+6} 0 L{L+16} 13 H{L} L{L-14} 5 H24 L30 15Z"/></g><path fill="{RED}" d="M4 0 L30 -15 L24 -5 H{L-14} L{L} -13 H{L+16} L{L+6} 0 L{L+16} 13 H{L} L{L-14} 5 H24 L30 15Z"/></g>'
ring=lambda x,y,w,h,r=12:f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="none" stroke="{YEL}" stroke-width="5"/>'
W,HH=354,236
def pic(inner,label,bg='#1b2036'): return f'<svg viewBox="0 0 {W} {HH}" role="img" aria-label="{label}"><rect width="{W}" height="{HH}" fill="{bg}"/>{inner}</svg>'
# phone cropped to its lower or upper part
CLIP=[0]
def low(inner,scr='#05070f'):
    CLIP[0]+=1; P='M37 -10 V176 Q37 215 76 215 H278 Q317 215 317 176 V-10Z'; a,b=(inner.split('<!--over-->')+[''])[:2]
    return f'<clipPath id="lo{CLIP[0]}"><path d="{P}"/></clipPath><path d="M34 -10 V176 Q34 218 76 218 H278 Q320 218 320 176 V-10" fill="{scr}" stroke="#8e96ab" stroke-width="6"/><g clip-path="url(#lo{CLIP[0]})">{a}</g>{b}'
def top(inner,scr='#05070f'): return f'<path d="M34 246 V60 Q34 18 76 18 H278 Q320 18 320 60 V246" fill="{scr}" stroke="#8e96ab" stroke-width="6"/>{inner}'
site_low='<g opacity=".55">'+f'<rect x="52" y="0" width="250" height="46" rx="8" fill="#0a1026" stroke="#1370ad" stroke-width="2"/><rect x="52" y="0" width="52" height="46" rx="8" fill="#0a22a8"/><rect x="118" y="12" width="110" height="9" rx="4" fill="#fff"/><rect x="118" y="28" width="70" height="7" rx="3" fill="#7cc6f7"/><rect x="52" y="62" width="150" height="14" rx="6" fill="{CR}"/><rect x="52" y="88" width="250" height="26" rx="6" fill="#0a1026" stroke="#4a5a94" stroke-width="2"/></g>'
share=lambda x,y,c='#fff',s=1:f'<g transform="translate({x} {y}) scale({s})" fill="none" stroke="{c}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M-5 -3 H-9 V11 H9 V-3 H5 M0 5 V-13 M-5 -8 L0 -13 L5 -8"/></g>'
plus=lambda x,y,c='#fff':f'<g fill="none" stroke="{c}" stroke-width="2.600" stroke-linecap="round"><rect x="{x-10}" y="{y-10}" width="20" height="20" rx="5"/><path d="M{x} {y-5}V{y+5}M{x-5} {y}H{x+5}"/></g>'
lines=lambda x,y:f'<g stroke="#fff" stroke-width="2.800" stroke-linecap="round"><path d="M{x} {y-6}h18M{x} {y}h18M{x} {y+6}h12"/></g>'
bar=f'<circle cx="74" cy="176" r="17" fill="#3a3d47"/><path d="M78 168l-8 8 8 8" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/><rect x="100" y="158" width="154" height="36" rx="18" fill="#3a3d47"/>{lines(113,176)}{t(145,180,11.500,"fantasyarchery.live",wt=600)}<circle cx="280" cy="176" r="17" fill="#3a3d47"/><g fill="none" stroke="#fff" stroke-width="2.400"><rect x="272" y="168" width="11" height="11" rx="3"/><path d="M286 173h2v13h-12v-2"/></g>'
i1=pic(low(site_low+bar)+ring(103,160,37,32,14)+point(121,152,-62,84),'The lines button at the left end of the address bar')
menu=f'<rect x="86" y="8" width="182" height="146" rx="20" fill="#2b2e3a"/>{t(132,41,15,"Ask Siri")}<circle cx="110" cy="36" r="8" fill="none" stroke="#fff" stroke-width="2.400"/><path d="M100 57H254" stroke="#555b6b"/>{share(110,81)}{t(132,86,17,"Share",wt=700)}<path d="M104 113v18l6-5 6 5v-18z" fill="none" stroke="#fff" stroke-width="2.400" stroke-linejoin="round"/>{t(132,127,15,"Add to Bookmarks")}'
i2=pic(low(site_low+bar+menu)+ring(92,60,170,40)+point(266,80,-12,64),'Share in the menu')
def row(y,ic,w,b=0): return ic+t(92,y+5,15 if not b else 16,w,wt=700 if b else 500)
sheet=f'<path d="M37 40 Q37 22 55 22 H299 Q317 22 317 40 V215 H37Z" fill="#1c1d22"/><rect x="50" y="36" width="254" height="168" rx="16" fill="#3a3c44"/>'+row(60,'<path d="M62 52h7q3 0 3 3 0-3 3-3h7v15h-7q-3 0-3 2 0-2-3-2h-7z" fill="none" stroke="#fff" stroke-width="2.200"/>','Add Bookmark to…')+'<path d="M92 80H292M92 116H292M92 152H292" stroke="#565963"/>'+row(98,'<path d="M72 88l3 7 7 .6-5.300 4.600 1.700 7-6.400-3.800-6.400 3.800 1.700-7-5.300-4.600 7-.6z" fill="none" stroke="#fff" stroke-width="2.200" stroke-linejoin="round"/>','Add to Favorites')+row(134,'<g fill="none" stroke="#fff" stroke-width="2.200"><rect x="64" y="124" width="14" height="19" rx="3"/><circle cx="77" cy="140" r="5"/></g>','Find on Page')+row(178,plus(72,178),'Add to Home Screen',1)
i3=pic(low(sheet)+ring(54,158,232,40)+point(262,176,-38,62),'Add to Home Screen in the list')
add=f'<path d="M37 246 V52 Q37 34 55 34 H299 Q317 34 317 52 V246Z" fill="#1c1d22"/><circle cx="66" cy="62" r="13" fill="#3a3c44"/><path d="M61 57l10 10M71 57l-10 10" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>{t(168,67,14.5,"Add to Home Screen",wt=700,a="middle")}<rect x="256" y="46" width="50" height="32" rx="16" fill="#4d86f5"/>{t(281,67,15,"Add",wt=700,a="middle")}<rect x="37" y="96" width="280" height="62" fill="#2c2d33"/>{fa(50,104,46)}{t(108,124,15.500,"Fantasy Archery",wt=600)}<path d="M108 133H304" stroke="#50525b"/>{t(108,150,12.500,"fantasyarchery.live","#9aa0b0")}<rect x="37" y="174" width="280" height="42" fill="#2c2d33"/>{t(52,200,14.500,"Open as Web App")}<rect x="262" y="184" width="42" height="23" rx="11.500" fill="#4cc764"/><circle cx="292" cy="195.500" r="9.500" fill="#fff"/>'
i4=pic(top(add)+ring(251,41,60,42,21)+point(281,92,100,36),'The Add button at the top right')
def home(sq):
    c=['#5b8def','#e07a5f','#6fbf73','#b08be0','#e0b04f','#58b5c9','#d87fa8']; o=''
    for k in range(8):
        x,y=58+(k%4)*64,26+(k//4)*86
        if k==6: o+=fa(x,y,48)+t(x+24,y+66,11.5,'Fantasy Archery',wt=600,a='middle')
        else: o+=f'<rect x="{x}" y="{y}" width="48" height="48" rx="{sq}" fill="{c[k%7]}" opacity=".5"/><rect x="{x+6}" y="{y+58}" width="36" height="6" rx="3" fill="#fff" opacity=".35"/>'
    return o
i5=pic(low(home(12),'#26304f')+ring(180,106,60,60,16)+point(244,120,-24,50),'The FA icon on the home screen')
dots=lambda x,y,c='#fff':''.join(f'<circle cx="{x}" cy="{y+d}" r="2.600" fill="{c}"/>' for d in(-8,0,8))
abar=f'<rect x="37" y="46" width="280" height="50" fill="#23262f"/><rect x="50" y="55" width="194" height="32" rx="16" fill="#383c48"/>{t(68,76,14,"fantasyarchery.live",wt=600)}<rect x="257" y="62" width="17" height="17" rx="4" fill="none" stroke="#fff" stroke-width="2.200"/>{dots(300,71)}'
asite=f'<g opacity=".55">{logo(50,108,74)}<rect x="50" y="162" width="190" height="13" rx="6" fill="{CR}"/><rect x="50" y="184" width="130" height="13" rx="6" fill="{CR}"/><rect x="50" y="212" width="74" height="24" rx="5" fill="#1370ad"/></g>'
a1=pic(top(abar+asite)+ring(286,54,28,34,12)+point(291,94,122,72),'The three dots at the top right')
amenu=f'<rect x="130" y="40" width="182" height="196" rx="12" fill="#2f333f"/>'+t(172,69,14.500,'New tab')+t(172,103,14.500,'Bookmarks')+'<path d="M151 58v12M145 64h12M146 93v14l5-4 5 4V93z" fill="none" stroke="#fff" stroke-width="2.200"/>'+t(172,137,14.500,'Share…')+share(151,133,s=.75)+f'<g fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><rect x="144" y="158" width="14" height="22" rx="3"/><path d="M151 163v9M147.500 169l3.500 3.500 3.500-3.500"/></g>'+t(172,174,14.300,'Add to Home screen',wt=700)+t(172,210,14.500,'Settings')
a2=pic(top(abar+asite+amenu)+ring(135,150,172,38)+point(133,169,180,52),'Add to Home screen in the menu')
ash=f'<rect x="37" y="0" width="280" height="215" fill="#000" opacity=".4"/><path d="M37 60 Q37 40 57 40 H297 Q317 40 317 60 V215 H37Z" fill="#2b2f3a"/>{t(177,70,15.500,"Add to Home screen",wt=700,a="middle")}{fa(56,88,42)}{t(110,106,15.500,"Install",wt=700)}{t(110,124,12.500,"Fantasy Archery opens like an app","#b9c0d0")}<path d="M56 143H298" stroke="#4a4f5d"/><rect x="60" y="156" width="34" height="34" rx="8" fill="none" stroke="#b9c0d0" stroke-width="2.200"/><path d="M70 180l14-14M75 166h9v9" fill="none" stroke="#b9c0d0" stroke-width="2.200"/>{t(110,170,14.500,"Create shortcut")}{t(110,187,12.500,"Skip this one","#b9c0d0")}'
a3=pic(low(site_low+ash)+ring(46,80,262,58)+point(284,83,-58,38),'Install in the box that comes up')
a4=pic(low(home(24),'#26304f')+ring(180,106,60,60,16)+point(244,120,-24,50),'The FA icon on the home screen')

h=open('install/index.html').read()
for k,v in dict(i1=i1,i2=i2,i3=i3,i4=i4,i5=i5,a1=a1,a2=a2,a3=a3,a4=a4).items():
    h,n=re.subn(f'<!--{k}-->.*?<!--/-->',lambda _:f'<!--{k}-->{v}<!--/-->',h,flags=re.S); assert n==1,k
open('install/index.html','w').write(h)
