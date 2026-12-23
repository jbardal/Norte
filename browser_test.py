"""Recorrido completo con datos ficticios."""
import json, os, re, sys, tempfile
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('NORTE_URL', 'http://127.0.0.1:8765/')
OLD, NEW = 'qa-local-test-only-password', 'qa-local-second-password'
TABS = ('hoy', 'objetivos', 'entreno', 'progreso', 'diario')
TODAY = date.today()
ago = lambda n: (TODAY - timedelta(days=n)).isoformat()

SETUP = dict(kind='setup', version=1, checks={}, closed={}, logs=[], habits=['QA hábito'], deadlines=[[ago(-9), 'QA fecha']],
             goals={'carrera': dict(title='QA correr', desc='d', next='QA paso', baseline='b', status='En curso', category='Movimiento')},
             targets={'km': 2000}, tasks=[dict(id='t', text='QA tarea ruta', date=ago(0))], journal=[dict(id='j', date=ago(20), text='QA diario ruta')],
             races=[dict(id='r', name='QA media', km=21.0975, date='', sec=5063)])
CSV = 'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Moving Time,Distance\n' + ''.join(
    f'{i},"{(TODAY - timedelta(days=i * 3 + 1)).strftime("%b %-d, %Y")}, 9:00:00 AM","QA <img src=x onerror=window.pwn=1> {i}",Run,3000,10.00,{2700 + i},10000.0\n' for i in range(16))
GPX = ('<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>QA gpx</name><type>running</type><trkseg>'
       + ''.join(f'<trkpt lat="{42 + i * .0009:.6f}" lon="-5.5"><ele>800</ele><time>{ago(2)}T06:{i // 2:02d}:{i % 2 * 30:02d}Z</time></trkpt>' for i in range(61)) + '</trkseg></trk></gpx>')
TCX = (f'<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>{ago(5)}T06:00:00Z</Id><Lap><TotalTimeSeconds>1500</TotalTimeSeconds>'
       '<DistanceMeters>5000</DistanceMeters><AverageHeartRateBpm><Value>150</Value></AverageHeartRateBpm></Lap></Activity></Activities></TrainingCenterDatabase>')


def wait(page, condition):
    # La CSP bloquea eval, así que se consulta desde Python en lugar de usar wait_for_function
    for _ in range(100):
        if page.evaluate(condition):
            return
        page.wait_for_timeout(100)
    raise AssertionError((condition, page.evaluate('({unlocked,locking,storeOK,same:localStorage.getItem(VKEY)===lastCipher})')))


def enter(page, password):
    if page.url == 'about:blank':
        page.goto(URL)
    page.locator('#gatepass').fill(password)
    if page.locator('#gateconfirm').count():
        page.locator('#gateconfirm').fill(password)
    page.locator('#gateForm button').click()
    page.locator('main').wait_for(state='visible')


def go(page, tab):
    page.locator(f'nav [data-tab={tab}]').click()


def toast(page, text):
    expect(page.locator('#toast')).to_contain_text(text)


def add_task(page, text):
    go(page, 'hoy')
    page.locator('#addtask input').fill(text)
    page.locator('#addtask button').click()
    wait(page, f"s.tasks.some(t=>t.text==={json.dumps(text)}) && storeOK")


def lock(page):
    page.evaluate('lockVault()')
    page.locator('#gatepass').wait_for()
    assert not page.locator('main').is_visible() and not page.locator('nav').is_visible()
    assert page.evaluate("!unlocked && vaultKey===null && s.tasks.length===0 && !$('#view').childElementCount && !$('#sheet').childElementCount")


def layout(page, where):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), where
    unnamed = page.evaluate("[...document.querySelectorAll('main input,main select,main textarea,#sheet input,#sheet select,#sheet textarea')].filter(e=>!e.labels.length&&!e.getAttribute('aria-label')).map(e=>e.outerHTML)")
    assert not unnamed, (where, unnamed)
    small = page.evaluate("[...document.querySelectorAll('main button,nav button,#sheet button')].filter(e=>e.offsetWidth&&(e.offsetHeight<42||e.offsetWidth<40)).map(e=>e.outerHTML.slice(0,120))")
    assert not small, (where, small)
    dup = page.evaluate("(()=>{const i=[...document.querySelectorAll('[id]')].map(e=>e.id);return i.filter((x,n)=>i.indexOf(x)!==n)})()")
    assert not dup, (where, dup)


def import_setup(page):
    page.locator('#importFile').set_input_files([dict(name='ruta.json', mimeType='application/json', buffer=json.dumps(SETUP).encode())])
    toast(page, 'Hoja de ruta incorporada')


def journey(browser, width, scheme):
    context = browser.new_context(viewport=dict(width=width, height=852), color_scheme=scheme, accept_downloads=True)
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    enter(page, OLD)
    # Bienvenida
    expect(page.locator('h1')).to_have_text('¿Hacia dónde vas?'); layout(page, 'bienvenida')
    page.locator('#welcomeform button').click(); expect(page.locator('#welcomeform .error')).to_have_text('Elige al menos uno.')
    page.get_by_text('Correr', exact=True).click(); page.get_by_text('Leer más', exact=True).click()
    page.locator('#welcomeform button').click(); expect(page.locator('[data-act=goal]')).to_have_count(2)
    # Objetivos: editar, crear, eliminar y deshacer
    page.locator('[data-act=goal]').first.click(); layout(page, 'objetivo')
    page.locator('#gnext').fill('QA siguiente'); page.locator('#sheet button.primary').click(); expect(page.locator('[data-act=goal]').first).to_contain_text('QA siguiente')
    page.locator('[data-act=newGoal]').click(); page.locator('#gtitle').fill('QA propio <b>'); page.locator('#gcat').select_option('Finanzas'); page.locator('#sheet button.primary').click()
    expect(page.locator('[data-act=goal]')).to_have_count(3)
    page.locator('[data-act=goal]', has_text='QA propio <b>').click(); page.locator('#sheet .danger').click(); expect(page.locator('[data-act=goal]')).to_have_count(2)
    page.locator('#toast button').click(); expect(page.locator('[data-act=goal]')).to_have_count(3)
    # Metas de este año y del siguiente
    for year, km in ((TODAY.year, '1.000'), (TODAY.year, '1000'), (TODAY.year + 1, '2000')):
        page.locator('[data-act=targets]').click(); page.locator('#targetYear').select_option(str(year)); page.locator('#t-km').fill(km); page.locator('#t-book').fill('12,5'); page.locator('#sheet button.primary').click()
        wait(page, f"s.targetsByYear[{year}]?.km==={km.replace('.', '')} && s.targetsByYear[{year}].book===12.5")
    expect(page.locator('.rumbo').first).to_contain_text('Empieza')
    page.locator('[data-act=milestone]').click(); page.locator('#mtitle').fill('QA fecha'); page.locator('#sheet button.primary').click(); expect(page.locator('[data-close]')).to_have_count(1)
    # Hoy
    go(page, 'hoy'); page.locator('#focusform input').fill('QA prioridad'); page.locator('#focusform button').click(); expect(page.locator('#focusform h2')).to_have_text('QA prioridad')
    page.locator('[data-act=habits]').click(); page.locator('#newhabit input').fill('QA leer'); page.locator('#newhabit button').click(); expect(page.locator('.habitform')).to_have_count(1); layout(page, 'hábitos')
    page.locator('[data-act=closeSheet]').click(); page.locator('label.check', has_text='QA leer').click(); wait(page, "s.checks[day()]?.[s.habitList[0].id]===true && storeOK")
    # Foto y frase del día
    wait(page, "$('.hero img').complete && $('.hero img').naturalWidth>800")
    assert page.evaluate("$('.hero h1').textContent===dailyPick(day()).phrase && dailyPick(day()).photo!==dailyPick(Training.addDays(day(),1)).photo && dailyPick(day()).phrase!==dailyPick(Training.addDays(day(),1)).phrase")
    # Registro rápido con errores comprensibles
    page.locator('#fab').click(); page.locator('#logtype').select_option('km'); layout(page, 'registrar')
    page.locator('#logvalue').fill('10,5'); page.locator('#logtime').fill('5:00'); page.locator('#sheet button.primary').click(); expect(page.locator('#sheet .error')).to_contain_text('ritmo')
    page.locator('#logtime').fill('52:30'); page.locator('#sheet button.primary').click(); wait(page, "s.activities[0]?.km===10.5 && s.activities[0].sec===3150")
    page.locator('#fab').click(); page.locator('#logtype').select_option('sleep'); page.locator('#logvalue').fill('25'); page.locator('#sheet button.primary').click(); expect(page.locator('#sheet .error')).to_contain_text('cantidad')
    page.locator('#logvalue').fill('7,5'); page.locator('#sheet button.primary').click(); wait(page, "s.logs.some(l=>l.type==='sleep'&&l.value===7.5)")
    # Decisión y revisión semanal
    go(page, 'diario'); page.locator('[data-id=decisiones]').click(); page.locator('#dtitle').fill('QA'); page.locator('#dreason').fill('QA'); page.locator('#decisionform button').click(); page.locator('.outcomeform textarea').fill('QA fin'); page.locator('.outcomeform button').first.click(); wait(page, "s.decisions[0].outcome==='QA fin'"); layout(page, 'decisiones')
    page.locator('[data-id=revision]').click(); expect(page.locator('main')).to_contain_text('10,5 km en 1 carrera'); page.get_by_text('Incluir entrenamientos').click(); page.locator('#mentorform button').click(); assert '"km":10.5' in page.locator('#prompt').input_value(); layout(page, 'semana')
    page.locator('[data-id=diario]').click()
    for tab in TABS:
        go(page, tab); layout(page, tab)
    go(page, 'hoy'); page.locator('[data-act=settings]').click(); layout(page, 'ajustes')
    with page.expect_download() as d:
        page.locator('#reminderform button').click()
    ics = Path(d.value.path()).read_text(); assert 'RRULE:FREQ=DAILY' in ics and 'BYMONTHDAY=1' in ics and 'T200000' in ics
    assert not errors, errors
    context.close()


def training(browser):
    context = browser.new_context(viewport=dict(width=390, height=844)); page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    enter(page, OLD); import_setup(page)
    wait(page, "Object.keys(s.goals).length===1 && s.habitList.length===1 && s.milestones.length===1 && s.races.length===1 && s.targetsByYear[2027].km===2000 && s.journal.length===1")
    import_setup(page); wait(page, "s.habitList.length===1 && s.milestones.length===1 && s.races.length===1 && s.tasks.length===1 && s.journal.length===1")
    go(page, 'entreno'); expect(page.locator('main')).to_contain_text('Trae tus entrenamientos'); layout(page, 'entreno vacío')
    up = lambda *files: page.locator('#trainingFile').set_input_files([dict(name=n, mimeType='text/plain', buffer=b.encode()) for n, b in files])
    up(('activities.csv', CSV), ('a.gpx', GPX), ('b.tcx', TCX), ('malo.txt', 'x'))
    expect(page.locator('#sheet')).to_contain_text('18 entrenamientos añadidos'); expect(page.locator('#sheet .error')).to_contain_text('malo.txt')
    page.locator('#sheet button.primary').click()
    gpx = page.evaluate("s.activities.find(a=>a.source==='gpx')"); assert abs(gpx['km'] - 6) < .1 and gpx['sec'] == 1800, gpx
    tcx = page.evaluate("s.activities.find(a=>a.source==='tcx')"); assert (tcx['km'], tcx['sec'], tcx['hr']) == (5, 1500, 150), tcx
    expect(page.locator('main')).to_contain_text('Para lograrlo necesitas ir a 4:00 /km'); expect(page.locator('main')).to_contain_text('Te faltan unos'); layout(page, 'entreno'); assert not page.evaluate('!!window.pwn')
    up(('activities.csv', CSV)); expect(page.locator('#sheet')).to_contain_text('16 ya estaban'); page.locator('#sheet button.primary').click(); assert page.evaluate('s.activities.length') == 18
    page.locator('main [data-kind=activities]').first.click(); wait(page, 's.activities.length===17'); page.locator('#toast button').click(); wait(page, 's.activities.length===18')
    page.locator('header [data-act=importTraining]'); page.locator('.head [data-act=race]').click(); page.locator('#rdist').select_option('otra'); page.locator('#rname').fill('QA 15'); page.locator('#rkm').fill('15,5'); page.locator('#rtime').fill('1:10:00'); page.locator('#sheet button.primary').click(); wait(page, "s.races.some(r=>r.km===15.5&&r.sec===4200)")
    assert not errors, errors
    context.close()


def security(browser):
    context = browser.new_context(viewport=dict(width=390, height=844), accept_downloads=True)
    a = context.new_page(); errors = []; a.on('pageerror', lambda e: errors.append(str(e))); enter(a, OLD); import_setup(a)
    # Borradores: otra pantalla, bloqueo y hoja de objetivo
    journal = a.locator('#journalform textarea'); go(a, 'diario'); journal.fill('QA borrador <b>'); go(a, 'hoy'); go(a, 'diario'); expect(journal).to_have_value('QA borrador <b>')
    journal.fill('QA borrador final'); lock(a); assert 'borrador' not in a.evaluate("Object.values(localStorage).join('')"); enter(a, OLD); go(a, 'diario'); expect(journal).to_have_value('QA borrador final')
    a.locator('#journalform button.primary').click(); expect(a.locator('article .entry').first).to_have_text('QA borrador final'); expect(journal).to_have_value('')
    go(a, 'objetivos'); a.locator('[data-act=goal]').click(); a.locator('#gdesc').fill('QA a medias'); lock(a); enter(a, OLD); go(a, 'objetivos'); a.locator('[data-act=goal]').click(); expect(a.locator('#gdesc')).to_have_value('QA a medias'); a.locator('[data-discard]').click(); wait(a, "!Object.keys(s.drafts).length")
    # Dos pestañas
    b = context.new_page(); enter(b, OLD); add_task(b, 'QA desde B'); wait(a, "s.tasks.some(t=>t.text==='QA desde B')"); add_task(a, 'QA desde A'); wait(b, "s.tasks.some(t=>t.text==='QA desde A')")
    go(a, 'diario'); journal.fill('QA compartido'); wait(b, "s.drafts.journalform?.text==='QA compartido'"); a.locator('#journalform button.primary').click(); wait(b, "!s.drafts.journalform"); add_task(b, 'QA posterior'); wait(a, "s.tasks.some(t=>t.text==='QA posterior') && !s.drafts.journalform")
    # Sin espacio: se bloquea igualmente y recupera los cambios
    a.evaluate("window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};0")
    go(a, 'hoy'); a.locator('#addtask input').fill('QA rescate'); a.locator('#addtask button').click(); wait(a, '!storeOK'); lock(a); a.evaluate('Storage.prototype.setItem=window.realSet;0')
    enter(a, OLD); a.locator('#modal button.primary').click(); toast(a, 'Cambios recuperados'); assert a.evaluate("s.tasks.filter(t=>['QA rescate','QA desde A','QA desde B'].includes(t.text)).length") == 3
    wait(b, "s.tasks.some(t=>t.text==='QA rescate')")
    b.evaluate("s.tasks.push({id:'qa-conflict',text:'QA conflicto',date:day()})"); add_task(a, 'QA simultánea'); wait(b, '!storeOK'); lock(b); enter(b, OLD); b.locator('#modal button.primary').click(); toast(b, 'Cambios recuperados')
    assert b.evaluate("['QA conflicto','QA simultánea'].every(x=>s.tasks.some(t=>t.text===x)) && !Object.keys(localStorage).some(k=>k.startsWith('norte.rescue'))")
    wait(a, "s.tasks.some(t=>t.text==='QA conflicto')")
    # Copia, contraseña y restauración
    go(a, 'hoy'); a.locator('[data-act=settings]').click()
    with a.expect_download() as d:
        a.locator('main [data-act=export]').click()
    backup = Path(d.value.path()).read_bytes(); assert b'conflicto' not in backup and b'norte-encrypted' in backup

    def change(current, new, repeat):
        a.locator('[data-act=password]').click()
        for k, v in (('current', current), ('next', new), ('repeat', repeat)):
            a.locator('#modal-' + k).fill(v)
        a.locator('#modal button.primary').click()
    status = a.locator('#modal [role=status]')
    change('incorrecta', NEW, NEW); expect(status).to_contain_text('no es correcta'); a.keyboard.press('Escape'); expect(a.locator('#modal')).not_to_be_visible()
    change(OLD, NEW, 'otra'); expect(status).to_contain_text('no coinciden'); a.locator('#modal button').first.click()
    change(OLD, NEW, NEW); expect(a.locator('#modal')).not_to_be_visible(); b.locator('#gatepass').wait_for()
    lock(a); a.locator('#gatepass').fill(OLD); a.locator('#gateForm button').click(); expect(a.locator('#gateStatus')).to_contain_text('Contraseña incorrecta'); enter(a, NEW); assert a.evaluate("s.tasks.some(t=>t.text==='QA conflicto')")
    clean = browser.new_context(); c = clean.new_page(); enter(c, NEW); c.locator('#importFile').set_input_files([dict(name='c.json', mimeType='application/json', buffer=backup)])
    assert c.locator('#modal-password').get_attribute('type') == 'password'
    c.locator('#modal-password').fill('mal'); c.locator('#modal button.primary').click(); expect(c.locator('#modal [role=status]')).to_contain_text('incorrecta')
    c.locator('#modal-password').fill(OLD); c.locator('#modal button.primary').click(); toast(c, 'Copia importada'); assert c.evaluate("s.tasks.some(t=>t.text==='QA conflicto') && s.goals.carrera.title==='QA correr' && s.races.length===1")
    c.locator('#importFile').set_input_files([dict(name='x.json', mimeType='application/json', buffer=b'{"a":1}')]); toast(c, 'no es compatible')
    # Datos de versiones anteriores
    old = browser.new_context(); o = old.new_page(); o.goto(URL)
    o.evaluate("async ([p,d])=>{const salt=Vault.random(16),key=await Vault.derive(p,salt);localStorage.setItem('norte.secure.v1',JSON.stringify(await Vault.seal(key,salt,{version:1,checks:{[d]:{h1:true}},tasks:[{id:'v7',text:'QA 0.7',date:d}],logs:[{id:'l',type:'km',date:d,value:8}],journal:[],goals:{'uñas':{title:'QA',desc:'',next:'',baseline:'',status:'En curso'}},closed:{d0:true},focus:{},habits:['uno','dos'],deadlines:[['2026-12-06','QA']],targets:{km:77}})))}", [OLD, ago(0)])
    o.reload(); enter(o, OLD); assert o.evaluate("s.tasks[0].id==='v7' && s.targetsByYear[2027].km===77 && s.habitList[1].text==='dos' && s.milestones[0].id==='d0' && total('km',day().slice(0,4))===8")
    expect(o.locator('label.check', has_text='dos').locator('input')).to_be_checked(); go(o, 'objetivos'); expect(o.locator('[data-close=d0]')).to_be_checked(); add_task(o, 'QA migrado'); lock(o); enter(o, OLD); assert o.evaluate("s.habitList.length===2 && s.tasks.length===2")
    assert not errors, errors
    for x in (context, clean, old):
        x.close()


with sync_playwright() as p:
    for name in sys.argv[1:] or ('chromium', 'webkit'):
        browser = getattr(p, name).launch(executable_path=os.environ.get('NORTE_CHROME') if name == 'chromium' else None)
        for width, scheme in ((320, 'light'), (390, 'dark'), (430, 'light')):
            print(name, width, scheme, flush=True); journey(browser, width, scheme)
        print(name, 'training', flush=True); training(browser)
        print(name, 'security', flush=True); security(browser)
        browser.close()
