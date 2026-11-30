import os
from playwright.sync_api import sync_playwright
URL=os.environ.get('NORTE_URL','http://127.0.0.1:8765/')
with sync_playwright() as p:
 for browser_name in ('chromium','webkit'):
  browser=getattr(p,browser_name).launch()
  for width in (320,375,402,430):
   page=browser.new_page(viewport={'width':width,'height':852})
   errors=[]
   page.on('pageerror',lambda e: errors.append(str(e)))
   page.goto(URL)
   page.locator('#gatepass').fill('qa-local-test-only-password')
   page.locator('#gateconfirm').fill('qa-local-test-only-password')
   page.locator('#gateForm button').click()
   page.locator('main').wait_for(state='visible')
   for tab in ('hoy','objetivos','evolucion','diario','mentor'):
    page.locator('nav [data-tab="'+tab+'"]').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (browser_name,width,tab)
    assert page.evaluate("""[...document.querySelectorAll('main input:not([type=hidden]),main select,main textarea')].filter(e=>e.getBoundingClientRect().width>0).every(e=>{let r=e.getBoundingClientRect(),c=e.closest('.card');if(!c)return r.right<=innerWidth+1;let b=c.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1})"""),(browser_name,width,tab,'form')
   page.locator('nav [data-tab=evolucion]').click()
   page.locator('#observatory').click()
   page.locator('#analysisResult p').first.wait_for(timeout=90000)
   assert 'sin datos' in page.locator('#analysisResult').inner_text()
   assert page.evaluate("!localStorage.getItem('norte.v1') && !!localStorage.getItem('norte.secure.v1')")
   page.locator('header [data-tab=ajustes]').click()
   page.locator('#lock').click()
   page.locator('#gatepass').wait_for()
   page.locator('#gatepass').fill('wrong-password')
   page.locator('#gateForm button').click()
   page.locator('#gateStatus').get_by_text('Contraseña incorrecta',exact=False).wait_for() if False else page.wait_for_function("document.querySelector('#gateStatus').textContent.includes('incorrecta')")
   page.locator('#gatepass').fill('qa-local-test-only-password')
   page.locator('#gateForm button').click()
   page.locator('main').wait_for(state='visible')
   assert not errors,errors
   page.close()
  browser.close()
