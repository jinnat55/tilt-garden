import asyncio, glob
from playwright.async_api import async_playwright
from PIL import Image
# icon art: a glass cube holding a water drop above a sprout
def art(bg=True, scale=1.0):
    back='<rect width="512" height="512" fill="url(#bg)"/>' if bg else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1048"/><stop offset=".6" stop-color="#4a2f8c"/><stop offset="1" stop-color="#e0768f"/></linearGradient>
<radialGradient id="w" cx=".35" cy=".35" r=".75"><stop offset="0" stop-color="#d9f8ff"/><stop offset=".35" stop-color="#43c6ff"/><stop offset="1" stop-color="#0859c9"/></radialGradient></defs>{back}
<g transform="translate(256 256) scale({scale}) translate(-256 -256)">
<path d="M256 62 438 160 256 258 74 160Z" fill="#bfe8ff" fill-opacity=".14"/><path d="M74 160 256 258V458L74 356Z" fill="#8fc8ff" fill-opacity=".12"/><path d="M438 160 256 258V458L438 356Z" fill="#bfe8ff" fill-opacity=".2"/>
<path d="M256 362 372 420 256 478 140 420Z" fill="#54467a" opacity=".0"/>
<path d="M256 318 372 378 256 438 140 378Z" fill="#35c98a"/><path d="M140 378 256 438V458L140 398Z" fill="#54467a"/><path d="M372 378 256 438V458L372 398Z" fill="#6a5a92"/>
<path d="M256 380C254 345 256 330 256 312" stroke="#1f8c5c" stroke-width="14" stroke-linecap="round" fill="none"/>
<path d="M255 332C222 338 196 318 194 292C229 284 254 303 255 332Z" fill="#7ee8a8"/><path d="M257 318C288 322 318 302 320 272C285 266 258 288 257 318Z" fill="#4fd491"/>
<path d="M256 92C282 140 320 172 320 212A64 64 0 1 1 192 212C192 172 230 140 256 92Z" fill="url(#w)"/><circle cx="232" cy="200" r="13" fill="#fff" opacity=".85"/>
<path d="M256 62 438 160V356L256 458 74 356V160ZM74 160 256 258 438 160M256 258V290" fill="none" stroke="#ffd98a" stroke-width="12" stroke-linejoin="round"/></g></svg>'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        async def render(html,w,h,path,transparent=False):
            pg=await b.new_page(viewport={'width':w,'height':h}); await pg.set_content(f'<body style="margin:0;width:{w}px;height:{h}px;overflow:hidden">{html}</body>'); await pg.screenshot(path=path,omit_background=transparent); await pg.close()
        await render(art(True,.92),512,512,'store/icon-512.png')
        res='android/app/src/main/res'
        for d,s in {'mdpi':1,'hdpi':1.5,'xhdpi':2,'xxhdpi':3,'xxxhdpi':4}.items():
            a=int(48*s); f=int(108*s)
            await render(art(True,.92),a,a,f'{res}/mipmap-{d}/ic_launcher.png')
            await render(f'<div style="border-radius:50%;overflow:hidden;width:{a}px;height:{a}px">{art(True,.8)}</div>',a,a,f'{res}/mipmap-{d}/ic_launcher_round.png',True)
            await render(art(False,.66),f,f,f'{res}/mipmap-{d}/ic_launcher_foreground.png',True)
        for path in glob.glob(f'{res}/drawable*/splash.png'):
            w,h=Image.open(path).size; m=min(w,h)//2
            await render(f'<div style="background:#241650;width:{w}px;height:{h}px;display:grid;place-items:center"><div style="width:{m}px;height:{m}px">{art(False,1)}</div></div>',w,h,path)
        # Play screenshots 1080x1920 from the real game
        pg=await b.new_page(viewport={'width':360,'height':640},device_scale_factor=3)
        await pg.goto('file:///home/claude/tg/www/index.html'); await pg.wait_for_timeout(2500)
        async def shot(n): await pg.screenshot(path=f'store/screenshots/{n}.png')
        await pg.evaluate("__game.save.quality='high'; __game.world.setAutoQuality(false); __game.world.setQuality(2,false)"); await pg.wait_for_timeout(1000)
        await shot('1-title')
        for n,i in (('2-wormholes',31),('3-cracked',46),('4-grates',14),('5-twins',61),('6-grand',80)):
            await pg.evaluate(f'__game.load({i})'); await pg.wait_for_timeout(2500); await shot(n)
        await pg.evaluate('__game.openStudio()'); await pg.wait_for_timeout(600)
        await pg.click('[data-n="3"]'); await pg.click('#eTools [data-k="#"]')
        for x,z in ((1,0),(1,2)): await pg.click(f'#eGrid [data-x="{x}"][data-z="{z}"]')
        await pg.click('#eTools [data-k="s"]'); await pg.click('#eGrid [data-x="0"][data-z="1"]')
        await pg.click('#eTools [data-k="w"]'); await pg.click('#eGrid [data-x="2"][data-z="1"]')
        await pg.wait_for_timeout(2200); await shot('7-studio')
        await pg.evaluate('__game.load(2)'); await pg.wait_for_timeout(2500)
        for _ in range(6):
            if await pg.evaluate('__game.state().screen')!='hud': break
            await pg.click('#hintBtn'); await pg.wait_for_timeout(1500); await pg.click('.tilt.hint'); await pg.wait_for_timeout(4000)
        await pg.wait_for_timeout(2000); await shot('8-bloom')
        hero=await pg.screenshot()
        await pg.evaluate('__game.load(14)'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.getElementById('hud').hidden=true"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='shot_hero.png'); await pg.close()
        import base64
        h=base64.b64encode(open('shot_hero.png','rb').read()).decode()
        font=base64.b64encode(open('node_modules/@fontsource/baloo-da-2/files/baloo-da-2-latin-800-normal.woff2','rb').read()).decode()
        await render(f'''<style>@font-face{{font-family:B;src:url(data:font/woff2;base64,{font})}}</style><div style="position:relative;width:1024px;height:500px;background:linear-gradient(#1a0f42,#4a2f8c 65%,#d4708f);font-family:B;color:#fff8ec">
<div style="position:absolute;left:64px;top:128px;width:520px"><div style="font-size:92px;line-height:1.1">Tilt Garden</div><div style="font-size:31px;line-height:1.35;color:#ffe2b8">Turn the island.<br>Make it bloom.</div></div>
<div style="position:absolute;right:44px;top:20px;width:430px;height:460px;background:url(data:image/png;base64,{h}) center 47%/150% no-repeat;-webkit-mask-image:radial-gradient(closest-side,#000 75%,transparent)"></div></div>''',1024,500,'store/feature-graphic-1024x500.png')
        await b.close()
asyncio.run(main())
