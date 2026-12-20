"""Offline game logic smoke test. Requires Python Playwright and Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':1050, 'height':640})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    # Step game time explicitly. Skip GPU draws, retaining transforms and raycasts.
    page.add_init_script("""
        window.requestAnimationFrame = fn => window.stepFrame = fn;
        for (const key of ['drawArrays','drawElements'])
            WebGL2RenderingContext.prototype[key] = () => {};
    """)
    page.goto(Path('TRIBE.html').resolve().as_uri())
    page.evaluate('window.clock = performance.now()')
    def step(n):
        page.evaluate('n=>{for(let i=0;i<n;i++)window.stepFrame(window.clock+=100)}',n)
        assert not errors, errors
    def click(name):
        page.evaluate('id=>document.getElementById(id).click()',name)
    def check(text, field='count'):
        actual = page.locator('#'+field).text_content()
        assert text in actual, (text,actual)
    for i in range(1,4):
        click('act')
        step(70)
        check(f'{i} / 3')
    click('act')
    step(60)
    check('2 people')
    click('act')
    step(25)
    check('Hauling','jobs')
    click('stop')
    step(40)
    check('2 wood')
    click('act')
    step(230)
    check('6 wood')
    page.mouse.move(270,140)
    page.mouse.down()
    page.mouse.move(740,385)
    page.mouse.up()
    step(1)
    check('2 selected','all')
    page.mouse.click(640,310,button='right')
    step(1)
    check('Moving','jobs')
    step(35)
    click('build')
    page.keyboard.press('Escape')
    step(1)
    check('Hut','build')
    for i,(x,y) in enumerate([(674,227),(623,453)],1):
        click('build')
        page.mouse.click(525,320)
        step(1)
        check('Leave space','goal')
        check(f'{9-3*i} wood')
        page.mouse.click(x,y)
        step(90)
        check(f'{i} / 2 huts')
        check(f'{6-3*i} wood')
    check('Two homes','goal')
    print('River camp passed')
    browser.close()
