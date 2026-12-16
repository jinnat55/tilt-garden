import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':390,'height':780},device_scale_factor=1)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type in('error','warning') else None)
        await pg.goto('file:///home/claude/tg/www/index.html'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='shot_title.png')
        await pg.click('#langBtn'); await pg.screenshot(path='shot_bn.png')
        for i in (12,29):
            await pg.evaluate(f'__game.load({i})'); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'shot_{i}.png')
        await pg.evaluate('__game.tilt("left")'); await pg.wait_for_timeout(3000); await pg.screenshot(path='shot_tilt.png')
        await pg.evaluate('__game.load(0)'); await pg.wait_for_timeout(3000)
        # solve level 1 through the real buttons, following the in-game hint
        for _ in range(4):
            if (await pg.evaluate('__game.state().screen'))!='hud': break
            await pg.click('#hintBtn'); await pg.click('.tilt.hint'); await pg.wait_for_timeout(3500)
        print(await pg.evaluate('__game.state()')); await pg.screenshot(path='shot_win.png')
        print('errors',errs[:8]); await b.close()
asyncio.run(main())
