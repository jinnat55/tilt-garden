import asyncio, sys
from playwright.async_api import async_playwright
async def solve(pg, tries=20):
    for _ in range(tries):
        if (await pg.evaluate('__game.state().screen'))!='hud': return True
        await pg.click('#hintBtn'); await pg.wait_for_timeout(900)
        h=await pg.query_selector('.tilt.hint')
        if not h: await pg.wait_for_timeout(1500); h=await pg.query_selector('.tilt.hint')
        if not h: return False
        await h.click(); await pg.wait_for_timeout(2600)
    return (await pg.evaluate('__game.state().screen'))!='hud'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx=await b.new_context(viewport={'width':390,'height':780},device_scale_factor=1,permissions=['clipboard-read','clipboard-write'])
        pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/tg/www/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("__game.save.quality='high'; __game.world.setAutoQuality(false); __game.world.setQuality(2,false)")
        await pg.wait_for_timeout(1500); await pg.screenshot(path='t_title.png')
        res={}
        for name,i in (('portal',31),('crack',46),('twin',61),('grand',80)):
            await pg.evaluate(f'__game.load({i})'); await pg.wait_for_timeout(2200); await pg.screenshot(path=f't_lvl{i+1}.png')
        # solve a portal level and a crack level through the real UI
        for i in (30,31,45,46):
            await pg.evaluate(f'__game.load({i})'); await pg.wait_for_timeout(1200)
            ok=await solve(pg); res[f'solve{i+1}']=ok
            if i==31: await pg.wait_for_timeout(1500); await pg.screenshot(path='t_win.png')
        # daily + share fallback
        await pg.evaluate('__game.daily()'); await pg.wait_for_timeout(1500); await pg.screenshot(path='t_daily.png')
        res['daily']=await solve(pg,30); await pg.wait_for_timeout(1600)
        await pg.screenshot(path='t_dailywin.png')
        await pg.click('#shareBtn'); await pg.wait_for_timeout(1500)
        res['clip']=(await pg.evaluate('navigator.clipboard.readText()'))[:80]
        res['streak']=await pg.evaluate('__game.save.daily.streak')
        # settings
        await pg.evaluate("__game.home()"); await pg.click('#setBtn'); await pg.wait_for_timeout(600); await pg.screenshot(path='t_settings.png')
        for sid in ('sSound','sMusic','sHap','sQual'): await pg.click('#'+sid)
        await pg.click('#sLang'); await pg.wait_for_timeout(300); await pg.screenshot(path='t_settings_bn.png'); await pg.click('#sLang')
        await pg.click('#setBack'); await pg.wait_for_timeout(500)
        # studio: build a tiny island on a 3x3x3 grid
        await pg.click('#studioBtn'); await pg.wait_for_timeout(800)
        await pg.click('[data-n="3"]'); await pg.wait_for_timeout(400)
        async def cell(x,z): await pg.click(f'#eGrid [data-x="{x}"][data-z="{z}"]')
        async def tool(k): await pg.click(f'#eTools [data-k="{k}"]')
        await tool('#'); await cell(1,0)
        await tool('s'); await cell(0,1)
        await tool('w'); await cell(2,1)
        await pg.wait_for_timeout(1200); res['status_ok']=await pg.inner_text('#eStatus')
        await pg.screenshot(path='t_studio.png')
        # incomplete: remove the drop -> should error
        await cell(2,1); await pg.wait_for_timeout(800); res['status_err']=await pg.inner_text('#eStatus')
        await tool('w'); await cell(2,1); await pg.wait_for_timeout(1200)
        await pg.fill('#eName','Test one'); await pg.click('#eSave'); await pg.wait_for_timeout(300)
        await pg.click('#eCode'); await pg.wait_for_timeout(400); code=await pg.input_value('#codeBox'); res['code']=code; await pg.screenshot(path='t_code.png')
        await pg.click('#codeClose'); await pg.click('#eImport'); await pg.fill('#impBox','bad code'); await pg.click('#impAdd'); res['bad']=await pg.inner_text('#impMsg')
        await pg.fill('#impBox','  '+code+'  '); await pg.click('#impAdd'); await pg.wait_for_timeout(1500)
        res['islands']=await pg.inner_text('#isList'); await pg.screenshot(path='t_islands.png')
        await pg.click('#isList .item button[data-a="play"]'); await pg.wait_for_timeout(1500)
        res['island_solved']=await solve(pg,8); res['mode']=(await pg.evaluate('__game.state().mode'))
        print(res); print('errors',errs[:10]); await b.close()
asyncio.run(main())
