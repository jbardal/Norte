import os
from playwright.sync_api import sync_playwright, expect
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
   page.locator('#focusOnly').click()
   assert page.locator('#focusOnly').get_attribute('aria-pressed')=='true'
   assert page.locator('.connections').count()==0
   page.locator('#focusOnly').click()
   assert page.locator('.connections').count()==1
   page.locator('nav [data-tab=diario]').click()
   page.locator('#decisionform [name=title]').fill('QA decision')
   page.locator('#decisionform [name=reason]').fill('QA alternatives')
   page.locator('#decisionform button').click()
   page.locator('.outcomeform').wait_for()
   page.locator('.outcomeform textarea').fill('QA outcome')
   page.locator('.outcomeform button').click()
   expect(page.locator('.outcomeform textarea')).to_have_value('QA outcome')
   for tab in ('hoy','objetivos','evolucion','diario','mentor'):
    page.locator('nav [data-tab="'+tab+'"]').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (browser_name,width,tab)
    assert page.evaluate("""[...document.querySelectorAll('main input:not([type=hidden]),main select,main textarea')].filter(e=>e.getBoundingClientRect().width>0).every(e=>{let r=e.getBoundingClientRect(),c=e.closest('.card');if(!c)return r.right<=innerWidth+1;let b=c.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1})"""),(browser_name,width,tab,'form')
   page.locator('nav [data-tab=objetivos]').click()
   selector=page.locator('#goalCategory')
   expect(selector).to_be_visible()
   expect(selector).to_have_value('Todos')
   assert selector.evaluate("e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth+1&&r.height>=44}")
   total=page.locator('.goalcard').count()
   for category in selector.locator('option').evaluate_all("opts=>opts.map(o=>o.value).filter(v=>v!=='Todos')"):
    selector.select_option(category)
    expect(selector).to_have_value(category)
    cards=page.locator('.goalcard')
    assert cards.count()>0
    assert all(c.strip().casefold()==category.casefold() for c in cards.locator('.goalmeta .eyebrow').all_text_contents())
    expect(page.locator('.goal-count')).to_have_text(f'{cards.count()} objetivos')
   selector.select_option('Todos')
   assert page.locator('.goalcard').count()==total
   page.locator('nav [data-tab=evolucion]').click()
   assert page.locator('.calendar-cell').count() in (365,366)
   date=page.locator('#logform input[type=date]')
   assert date.evaluate("(e)=>{let r=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1}")
   page.locator('#observatory').click()
   page.locator('#analysisResult p').first.wait_for(timeout=90000)
   assert 'sin datos' in page.locator('#analysisResult').inner_text()
   assert page.evaluate("!localStorage.getItem('norte.v1') && !!localStorage.getItem('norte.secure.v1')")
   page.locator('header [data-tab=ajustes]').click()
   expect(page.locator('#reminderform')).to_be_visible()
   page.locator('#dailytime').fill('20:15')
   with page.expect_download() as downloaded:
    page.locator('#reminderform button').click()
   data=downloaded.value.path().read_text()
   assert 'RRULE:FREQ=DAILY' in data and 'RRULE:FREQ=MONTHLY;BYMONTHDAY=1' in data
   assert 'T201500' in data and data.count('BEGIN:VALARM')==2
   page.locator('#lock').click()
   page.locator('#gatepass').wait_for()
   page.locator('#gatepass').fill('wrong-password')
   page.locator('#gateForm button').click()
   expect(page.locator('#gateStatus')).to_contain_text('Contraseña incorrecta')
   page.locator('#gatepass').fill('qa-local-test-only-password')
   page.locator('#gateForm button').click()
   page.locator('main').wait_for(state='visible')
   assert not errors,errors
   page.close()
  browser.close()
