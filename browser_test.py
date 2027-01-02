"""Recorrido completo con datos ficticios."""
import base64, hashlib, json, os, re, struct, sys, zlib
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('NORTE_URL', 'http://127.0.0.1:8765/')
OLD, NEW = 'qa-local-test-only-password', 'qa-local-second-password'
TABS = ('hoy', 'objetivos', 'entreno', 'crecer', 'diario')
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
    unnamed = page.evaluate("[...document.querySelectorAll('main input:not([type=hidden]),main select,main textarea,#sheet input,#sheet select,#sheet textarea')].filter(e=>e.type!=='hidden'&&!e.labels.length&&!e.getAttribute('aria-label')).map(e=>e.outerHTML)")
    assert not unnamed, (where, unnamed)
    small = page.evaluate("[...document.querySelectorAll('main button,nav button,#sheet button')].filter(e=>e.offsetWidth&&(e.offsetHeight<42||e.offsetWidth<40)).map(e=>e.outerHTML.slice(0,120))")
    assert not small, (where, small)
    dup = page.evaluate("(()=>{const i=[...document.querySelectorAll('[id]')].map(e=>e.id);return i.filter((x,n)=>i.indexOf(x)!==n)})()")
    assert not dup, (where, dup)


def import_setup(page):
    page.locator('#importFile').set_input_files([dict(name='ruta.json', mimeType='application/json', buffer=json.dumps(SETUP).encode())])
    toast(page, 'Hoja de ruta incorporada')


def journey(browser, width, scheme):
    context = browser.new_context(reduced_motion='reduce', viewport=dict(width=width, height=852), color_scheme=scheme, accept_downloads=True)
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    enter(page, OLD)
    # Bienvenida
    expect(page.locator('h1')).to_have_text('¿Hacia dónde vas?'); layout(page, 'bienvenida')
    page.locator('#welcomeform button').click(); expect(page.locator('#welcomeform .error')).to_have_text('Elige al menos uno.')
    page.get_by_text('Correr', exact=True).click(); page.get_by_text('Leer más', exact=True).click()
    page.locator('#welcomeform button').click(); expect(page.locator('main [data-act=goalView]')).to_have_count(2)
    # Objetivos: editar, crear, eliminar y deshacer
    page.locator('[data-act=goalView]').first.click(); layout(page, 'etapas'); page.locator('#sheet [data-act=goal]').click(); layout(page, 'objetivo')
    page.locator('#gnext').fill('QA siguiente'); page.locator('#sheet button.primary').click(); expect(page.locator('[data-act=goalView]').first).to_contain_text('QA siguiente')
    page.locator('[data-act=newGoal]').click(); page.locator('#gtitle').fill('QA propio <b>'); page.locator('#gcat').select_option('Finanzas'); page.locator('#sheet button.primary').click()
    expect(page.locator('main [data-act=goalView]')).to_have_count(3)
    page.locator('[data-act=goalView]', has_text='QA propio <b>').click(); page.locator('#sheet [data-act=goal]').click(); page.locator('#sheet .danger').click(); expect(page.locator('main [data-act=goalView]')).to_have_count(2)
    page.locator('#toast button').click(); expect(page.locator('main [data-act=goalView]')).to_have_count(3)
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
    assert page.evaluate("$('.hero q').textContent===dailyPick(day()).quote.text && dailyPick(day()).photo!==dailyPick(Training.addDays(day(),1)).photo && dailyPick(day()).quote.id!==dailyPick(Training.addDays(day(),1)).quote.id")
    # Cita, aspecto y cierre del día
    page.locator('.hero').click(); expect(page.locator('#sheet')).to_contain_text('Para hoy'); layout(page, 'cita'); page.locator('[data-act=quoteSave]').click(); wait(page, 's.quotes.length===1 && storeOK'); page.locator('[data-act=quoteWrite]').click(); assert page.locator('#journalform textarea').input_value().startswith('«'); page.locator('#journalform textarea').fill('')
    page.locator('#m-mood').fill('8'); wait(page, 's.mood[day()]?.mood===8 && storeOK'); page.evaluate("for(let i=1;i<9;i++)s.mood[Training.addDays(day(),-i)]={mood:3+i%5,energy:4+i%4};render()"); assert page.locator('.plot').count() == 1; layout(page, 'diario con balance')
    go(page, 'hoy'); page.locator('[data-act=settings]').click()
    for font in ('clasica', 'moderna', 'mixta'):
        page.locator(f'[data-act=font][data-id={font}]').click(); page.evaluate("Look.set('size',120)"); assert page.evaluate("document.fonts.ready.then(()=>document.fonts.check('italic 20px Alegreya'))")
        for name in TABS:
            go(page, name); layout(page, f'{font} grande {name}')
        page.evaluate("goTo('ajustes')")
    page.locator('#looksize').fill('100'); page.locator('[data-act=theme][data-id=dark]').click(); assert page.evaluate("getComputedStyle(document.body).color") == 'rgb(237, 242, 246)'; page.locator('[data-act=theme][data-id=auto]').click(); go(page, 'hoy')
    # Registro rápido con errores comprensibles
    page.locator('#fab').click(); page.locator('#logtype').select_option('km'); layout(page, 'registrar')
    page.locator('#logvalue').fill('10,5'); page.locator('#logtime').fill('5:00'); page.locator('#sheet button.primary').click(); expect(page.locator('#sheet .error')).to_contain_text('ritmo')
    page.locator('#logtime').fill('52:30'); page.locator('#sheet button.primary').click(); wait(page, "s.activities[0]?.km===10.5 && s.activities[0].sec===3150")
    page.locator('#fab').click(); page.locator('#logtype').select_option('sleep'); page.locator('#logvalue').fill('25'); page.locator('#sheet button.primary').click(); expect(page.locator('#sheet .error')).to_contain_text('cantidad')
    page.locator('#logvalue').fill('7,5'); page.locator('#sheet button.primary').click(); wait(page, "s.logs.some(l=>l.type==='sleep'&&l.value===7.5)")
    # Decisión y revisión semanal
    go(page, 'diario'); page.locator('[data-id=decisiones]').click(); page.locator('#dtitle').fill('QA'); page.locator('#dreason').fill('QA'); page.locator('#decisionform button').click(); page.locator('.outcomeform textarea').fill('QA fin'); page.locator('.outcomeform button').first.click(); wait(page, "s.decisions[0].outcome==='QA fin'"); layout(page, 'decisiones')
    page.locator('[data-id=revision]').click(); expect(page.locator('main')).to_contain_text('10,5 km'); page.get_by_text('Llevarlo a una IA').click(); page.get_by_text('Incluir entrenamientos').click(); page.locator('#mentorform button').click(); assert '"km":10.5' in page.locator('#prompt').input_value(); layout(page, 'semana')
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
    context = browser.new_context(reduced_motion='reduce', viewport=dict(width=390, height=844)); page = context.new_page(); errors = []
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
    layout(page, 'panel'); page.locator('.seg [data-act=train][data-id=carreras]').click()
    expect(page.locator('main')).to_contain_text('4:00 /km'); expect(page.locator('main')).to_contain_text('Te faltan unos'); layout(page, 'entreno'); assert not page.evaluate('!!window.pwn')
    page.locator('.seg [data-act=train][data-id=panel]').click()
    assert page.locator('.carousel .plot').count() >= 5 and page.locator('.plot.calendar .cell').count() > 100
    page.locator('.carousel').evaluate('c=>c.scrollTo({left:c.firstElementChild.offsetWidth*2+30})'); wait(page, "[...document.querySelectorAll('.pages i')].findIndex(x=>x.className==='on')===2"); page.locator('.carousel').evaluate('c=>c.scrollTo({left:0})')
    page.locator('.chart summary').first.click(); expect(page.locator('.chart table').first).to_be_visible(); layout(page, 'tabla')
    page.locator('.seg [data-act=train][data-id=forma]').click(); expect(page.locator('main')).to_contain_text('Eficiencia'); assert page.locator('.plot .dot').count() >= 16; layout(page, 'forma')
    page.locator('.seg [data-act=train][data-id=cuerpo]').click(); expect(page.locator('main')).to_contain_text('Aún no hay datos'); page.locator('.seg [data-act=train][data-id=panel]').click()
    up(('activities.csv', CSV)); expect(page.locator('#sheet')).to_contain_text('16 ya estaban'); page.locator('#sheet button.primary').click(); assert page.evaluate('s.activities.length') == 18
    page.locator('.seg [data-act=train][data-id=panel]').click(); page.locator('main [data-kind=activities]').first.click(); wait(page, 's.activities.length===17'); page.locator('#toast button').click(); wait(page, 's.activities.length===18')
    page.locator('.seg [data-act=train][data-id=carreras]').click(); page.locator('main [data-act=race]').first.click(); page.locator('#rdist').select_option('otra'); page.locator('#rname').fill('QA 15'); page.locator('#rkm').fill('15,5'); page.locator('#rtime').fill('1:10:00'); page.locator('#sheet button.primary').click(); wait(page, "s.races.some(r=>r.km===15.5&&r.sec===4200)")
    assert not errors, errors
    context.close()


def barcode(code):
    """PNG con un EAN-13 dibujado, sin dependencias."""
    left = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(); order = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split()[int(code[0])]
    flip = lambda s: s.translate(str.maketrans('01', '10')); bits = '101' + ''.join(left[int(d)] if p == 'L' else flip(left[int(d)])[::-1] for d, p in zip(code[1:7], order)) + '01010' + ''.join(flip(left[int(d)]) for d in code[7:]) + '101'
    row = bytes([0]) + b'\xff' * 40 + b''.join((b'\x14' if b == '1' else b'\xff') * 4 for b in bits) + b'\xff' * 40
    chunk = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d)); width = len(row) - 1
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, 200, 8, 0, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(row * 200)) + chunk(b'IEND', b'')


def grow(browser):
    """Plan, libros con portada, ahorro y consejos."""
    context = browser.new_context(reduced_motion='reduce', viewport=dict(width=390, height=844)); page = context.new_page(); errors = []; asked = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
    head = {'access-control-allow-origin': '*'}

    def library(route):
        asked.append(route.request.url)
        if 'search.json' in route.request.url:
            return route.fulfill(headers=head, content_type='application/json', body=json.dumps(dict(docs=[dict(key='/works/OL1W', title='QA', author_name=['QA <b>autor'], cover_i=5), dict(title='sin portada')])))
        if '/api/books' in route.request.url:
            return route.fulfill(headers=head, content_type='application/json', body=json.dumps({'ISBN:9788490663196': dict(title='QA PATRIA', authors=[dict(name='QA autora')])} if '9788490663196' in route.request.url else {}))
        if 'editions.json' in route.request.url:
            return route.fulfill(headers=head, content_type='application/json', body=json.dumps(dict(entries=[dict(title='QA es', covers=[7], languages=[dict(key='/languages/spa')]), dict(title='QA en', covers=[8], languages=[dict(key='/languages/eng')])])))
        route.fulfill(headers=head, content_type='image/png', body=png)
    context.route(re.compile(r'https://(covers\.)?openlibrary\.org/'), library)
    enter(page, OLD); import_setup(page); go(page, 'crecer'); layout(page, 'libros vacío')
    # Escáner: sin cámara, con foto del código y escribiendo el ISBN
    page.locator('header [data-act=scan]').click(); expect(page.locator('#scaninfo')).to_contain_text('No puedo usar la cámara'); layout(page, 'escáner'); page.locator('#isbn').fill('123'); page.locator('#isbnform button').click(); expect(page.locator('#isbnform .error')).to_contain_text('13 cifras')
    page.locator('#scanFile').set_input_files([dict(name='c.png', mimeType='image/png', buffer=barcode('9788490663196'))]); expect(page.locator('#btitle')).to_have_value('Qa patria'); expect(page.locator('#coverbox img')).to_have_count(1); layout(page, 'libro escaneado')
    page.locator('#bstatus').select_option('leido'); page.locator('#byear').select_option('2019'); page.locator('[data-act=bookNext]').click(); wait(page, "s.books[0]?.year===2019 && s.books[0].isbn==='9788490663196' && !!$('#isbn') && storeOK"); expect(page.locator('#scaninfo')).to_contain_text('No puedo')
    page.locator('#isbn').fill('978-84-9066-319-6'); page.locator('#isbnform button').click(); expect(page.locator('#coverinfo')).to_contain_text('ya estaba'); page.locator('#sheet [data-act=closeSheet]').first.click()
    page.locator('header [data-act=scan]').click(); page.locator('#isbn').fill('9780306406157'); page.locator('#isbnform button').click(); expect(page.locator('#coverinfo')).to_contain_text('no tiene este libro'); page.locator('#sheet [data-act=closeSheet]').first.click()
    expect(page.locator('main')).to_contain_text('Leídos en 2019'); layout(page, 'leído en 2019'); page.evaluate("s.books=[];render()"); asked.clear()
    # Libro con portada buscada, terminado y contado en la meta
    page.locator('header [data-act=book]').click(); layout(page, 'libro'); page.locator('[data-act=coverSearch]').click(); expect(page.locator('#coverinfo')).to_contain_text('título')
    page.locator('#btitle').fill('QA libro <i>'); page.locator('[data-act=coverSearch]').click(); expect(page.locator('#coverlist button')).to_have_count(2); page.locator('#coverlist button').first.click(); expect(page.locator('#bauthor')).to_have_value('QA <b>autor'); expect(page.locator('#coverbox img')).to_have_count(1)
    page.locator('#bookform button.primary').click(); wait(page, "s.books[0]?.cover?.startsWith('data:image/jpeg') && storeOK"); assert len(asked) == 4 and not any('/id/8-' in u for u in asked), asked
    expect(page.locator('.reading')).to_contain_text('QA libro <i>'); wait(page, "$('.reading img').complete && $('.reading img').naturalWidth===150"); layout(page, 'leyendo')
    page.locator('.reading input[type=range]').fill('45'); wait(page, 's.books[0].progress===45 && storeOK'); page.locator('[data-act=bookDone]').click(); page.locator('#brating').select_option('4'); page.locator('#bookform button.primary').click(); wait(page, "s.books[0].status==='leido' && s.books[0].end===day() && s.books[0].year===Number(day().slice(0,4)) && s.books[0].cover && total('book',day().slice(0,4))===1"); expect(page.locator('.shelf')).to_contain_text('★★★★'); layout(page, 'estantería')
    page.locator('#coverFile').evaluate('0'); page.locator('header [data-act=book]').click(); page.locator('#btitle').fill('QA foto'); page.locator('#coverFile').set_input_files([dict(name='f.png', mimeType='image/png', buffer=png)]); expect(page.locator('#coverinfo')).to_contain_text('Portada lista'); page.locator('#bookform button.primary').click(); wait(page, 's.books.length===2 && !!s.books[1].cover')
    page.locator('.reading .bare').click(); page.locator('[data-act=bookRemove]').click(); wait(page, 's.books.length===1'); page.locator('#toast button').click(); wait(page, 's.books.length===2')
    # Ahorro: aportar, retirar, saldo inicial y simulador
    page.locator('[data-act=grow][data-id=ahorro]').click(); layout(page, 'ahorro vacío')
    page.evaluate("s.targetsByYear[day().slice(0,4)]={saving:12000};0")
    for amount, kind in (('1.750,50', 'He ahorrado'), ('250', 'He retirado')):
        page.locator('header [data-act=money]').click(); page.get_by_text(kind).click(); page.locator('#mvalue').fill(amount); page.locator('#mnote').fill('QA <u>'); layout(page, 'apuntar'); page.locator('#moneyform button.primary').click()
    wait(page, "total('saving',day().slice(0,4))===1500.5 && storeOK"); page.locator('[data-act=moneyStart]').click(); page.locator('#mstart').fill('10.000'); page.locator('#moneystart button.primary').click(); expect(page.locator('.big')).to_contain_text('11.500,5')
    page.locator('#simmonth').fill('1000'); expect(page.locator('#simtext')).to_contain_text('en 11 meses'); expect(page.locator('.slider output')).to_contain_text('1000'); layout(page, 'ahorro')
    # Consejos sin registro de sesiones
    for tip in ('ingles', 'hablar'):
        page.locator(f'[data-act=grow][data-id={tip}]').click(); first = page.locator('.tip h2').inner_text(); page.locator('[data-act=tip]').click(); assert page.locator('.tip h2').inner_text() != first and len(page.locator('.try p').inner_text()) > 15; layout(page, tip)
    page.locator('details.more summary').click(); page.locator('[data-act=tipAt]').nth(3).click(); assert page.locator('.tip h2').inner_text() == page.evaluate('SPEAKING[3][0]')
    page.locator('[data-act=talk]').click(); expect(page.locator('#clock')).to_have_text('0:59'); page.locator('[data-act=talk]').click(); expect(page.locator('#clock')).to_have_text('1:00')
    go(page, 'hoy'); page.locator('.tiprow').click(); expect(page.locator('.tip')).to_have_count(1); assert not page.evaluate("[...LOGGABLE,...YEARLY].some(k=>k==='english'||k==='speech')")
    # Plan
    page.evaluate("s.races.push({id:'p',name:'QA pasada',km:21.0975,date:Training.addDays(day(),-10),result:5034});0"); go(page, 'entreno')
    page.evaluate("s.activities=Array.from({length:24},(_,i)=>({id:'q'+i,date:Training.addDays(day(),-2*i-1),sport:'run',km:10,sec:3000}));trainView='carreras';render()"); expect(page.locator('main')).to_contain_text('Carreras terminadas'); page.locator('.seg [data-id=plan]').click(); page.locator('[data-act=planSetup]').click(); assert int(page.locator('#plankm').input_value()) >= 30; page.locator('#plandays').select_option('6'); layout(page, 'crear plan'); page.locator('#planform button.primary').click()
    expect(page.locator('.session')).to_have_count(14); expect(page.locator('main')).to_contain_text('opcional'); expect(page.locator('main')).to_contain_text('Sin datos de hoy' if False else 'Hoy'); layout(page, 'plan')
    page.locator('.session').nth(1).click(); page.get_by_text('Cambiar la sesión').click(); layout(page, 'sesión'); page.locator('#skind').select_option('bike'); page.locator('#smin').fill('75'); page.locator('#sessionform button.primary').click(); wait(page, "Object.values(s.plan.custom)[0].min===75 && storeOK"); expect(page.locator('.session').nth(1)).to_contain_text('75 min'); expect(page.locator('.session').nth(1)).to_contain_text('75 min')
    page.locator('.session').nth(1).click(); page.get_by_text('Cambiar la sesión').click(); page.locator('[data-act=sessionReset]').click(); wait(page, "Object.keys(s.plan.custom).length===0")
    for d in page.locator('details.more summary').all():
        d.click()
    expect(page.locator('main')).to_contain_text('3:55'); layout(page, 'plan abierto')
    # Entrada y color por sección
    # Al abrir no hay nada que esperar: la frase está en la entrada y Hoy responde enseguida
    lock(page); expect(page.locator('#gate.photo em')).to_have_text(page.evaluate('dailyPick(day()).quote.text')); assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.locator('#gatepass').fill('no es esta clave'); page.locator('#gateForm button').click(); expect(page.locator('#gateStatus')).to_contain_text('incorrecta'); enter(page, OLD); go(page, 'hoy')
    assert page.evaluate("(()=>{const e=document.elementFromPoint(innerWidth/2,200);return !!e.closest('.hero')&&$('#gate').hidden})()"); expect(page.locator('.compass')).to_have_count(1)
    for x in ('hoy', 'objetivos', 'entreno', 'crecer', 'diario'):
        go(page, x); layout(page, x)
        assert (page.locator('.banner img').count() == 1) == (x != 'hoy')
    # Mover sesiones y Google Calendar (respuestas simuladas)
    go(page, 'entreno'); page.locator('.seg [data-id=plan]').click(); page.evaluate("window.keepRaces=s.races;window.keepPlan=s.plan;s.races=[];s.plan={days:6,km:40,start:Training.monday(day()),custom:{[Training.addDays(day(),1)]:{kind:'long',title:'QA tirada',text:'',km:14},[Training.addDays(day(),2)]:{kind:'gym',title:'QA fuerza',text:'',km:0}}};render();sheetSession(Training.addDays(day(),1))"); layout(page, 'mover')
    page.locator('.moves [data-to]').nth(1).click(); wait(page, "s.plan.custom[Training.addDays(day(),2)].title==='QA tirada' && s.plan.custom[Training.addDays(day(),1)].title==='QA fuerza' && storeOK"); page.locator('#toast button').click(); wait(page, "s.plan.custom[Training.addDays(day(),1)].title==='QA tirada' && storeOK")
    cal = dict(events=[dict(id='g1@google.com', date=page.evaluate("Training.addDays(day(),1)"), title='🏃 Plan S1 · Tirada larga 12 km', text='Suave'), dict(id='g2@google.com', date=page.evaluate("Training.addDays(day(),3)"), title='💪 Plan S1 · QA <img src=x onerror=pwn=1>', text='')], calls=[], fail=False)
    def google(route):
        body = json.loads(route.request.post_data); cal['calls'].append(body); assert 'authorization' not in route.request.headers
        if cal['fail']: return route.abort()
        if body['clave'] != page_key[0]: out = dict(ok=False, error='clave')
        elif body['accion'] == 'mover':
            for e in cal['events']: e['date'] = body['cambios'].get(e['id'], e['date'])
            out = dict(ok=True)
        else: out = dict(ok=True, eventos=cal['events'])
        route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json'}, body=json.dumps(out))
    page_key = ['otra']; page.context.route(re.compile(r'https://script\.google\.com/'), google)
    page.locator('[data-act=calSetup]').click(); layout(page, 'conectar calendario'); assert page.evaluate("$('#prompt').value.includes(s.gcal.key)"); page.locator('#calurl').fill('https://example.com/exec'); page.locator('#calform button.primary').click(); expect(page.locator('#calform .error')).to_contain_text('dirección completa')
    page.locator('#calurl').fill('https://script.google.com/macros/s/' + 'A' * 40 + '/exec'); page.locator('#calform button.primary').click(); expect(page.locator('#calform .error')).to_contain_text('clave')
    page_key[0] = page.evaluate('s.gcal.key'); page.locator('#calform button.primary').click(); wait(page, "s.gcal.last && s.plan.custom[Training.addDays(day(),1)].km===12 && s.plan.custom[Training.addDays(day(),2)].title==='Libre' && storeOK"); layout(page, 'plan con calendario'); assert not page.evaluate('!!window.pwn')
    page.evaluate("sheetSession(Training.addDays(day(),1))"); expect(page.locator('#sheet')).to_contain_text('Google Calendar'); page.locator('.moves [data-to]').nth(1).click(); wait(page, "!Object.keys(s.gcal.pending||{}).length && !Cal.busy && s.plan.custom[Training.addDays(day(),2)].km===12"); assert cal['events'][0]['date'] == page.evaluate("Training.addDays(day(),2)")
    cal['fail'] = True; page.evaluate("moveSession(Training.addDays(day(),2),Training.addDays(day(),4))"); wait(page, "!Cal.busy && s.gcal.pending['g1@google.com']===Training.addDays(day(),4) && s.plan.custom[Training.addDays(day(),4)].km===12 && storeOK"); expect(page.locator('.calline')).to_contain_text('1 cambio')
    cal['fail'] = False; page.locator('[data-act=calSync]').click(); wait(page, "!Object.keys(s.gcal.pending).length && !Cal.busy"); assert cal['events'][0]['date'] == page.evaluate("Training.addDays(day(),4)")
    cal['events'][0]['date'] = page.evaluate("Training.addDays(day(),5)"); page.locator('[data-act=calSync]').click(); wait(page, "!Cal.busy && s.plan.custom[Training.addDays(day(),5)].km===12 && s.plan.custom[Training.addDays(day(),4)]?.km!==12"); assert page.evaluate("(async()=>{const x=await Vault.open(%r,JSON.parse(await exportVault()));return x.state.gcal===undefined})()" % OLD)
    page.evaluate("delete s.gcal;s.races=keepRaces;s.plan=keepPlan;save()")
    # Etapas y semana
    go(page, 'objetivos'); page.evaluate("s.targetsByYear[String(new Date().getFullYear()+1)]={km:2000};s.goals.carrera.steps=undefined;delete s.goals.carrera.steps;render()"); page.locator('[data-act=goalView]').first.click(); page.locator('[data-act=stepIdeas]').click(); wait(page, "s.goals.carrera.steps.length>=4 && s.goals.carrera.steps.some(x=>x.auto?.value===1000) && storeOK"); layout(page, 'etapas propuestas')
    page.locator('#steptext').fill('QA <b>etapa'); page.locator('#stepform button.primary').click(); wait(page, "s.goals.carrera.steps.some(x=>x.text==='QA <b>etapa')"); page.locator('[data-act=goalView]').first.click(); page.locator('#sheet label.check', has_text='QA <b>etapa').click(); wait(page, "s.goals.carrera.steps.find(x=>x.text==='QA <b>etapa').done===true && storeOK"); expect(page.locator('#sheet .steps i.on')).to_have_count(1)
    page.locator('#sheet [data-act=stepRemove]').last.click(); wait(page, "!s.goals.carrera.steps.some(x=>x.text==='QA <b>etapa')"); page.locator('#sheet [data-act=closeSheet]').click(); layout(page, 'objetivos con etapas')
    page.evaluate("for(let i=0;i<60;i++){const d=Training.addDays(day(),-i);s.logs.push({id:'sl'+i,type:'sleep',date:d,value:6+(i*7%10)/5});s.mood[d]={mood:6,energy:7}}s.activities.forEach((a,i)=>{a.hr=140+i%5});0"); go(page, 'diario'); page.locator('[data-id=revision]').click(); expect(page.locator('.weeknav')).to_contain_text('Esta semana'); expect(page.locator('main')).to_contain_text('Sueño por noche'); layout(page, 'semana'); page.locator('.weeknav [data-n="1"]').click(); expect(page.locator('.weeknav')).to_contain_text('Semana pasada'); layout(page, 'semana pasada')
    go(page, 'entreno'); page.locator('.seg [data-id=cuerpo]').click(); expect(page.locator('.relations')).to_contain_text('metros por latido' if False else 'Sueño de esa noche'); layout(page, 'relaciones'); page.locator('#factor').select_option('energy'); wait(page, "factor==='energy'"); assert not page.evaluate('!!window.pwn')
    # Carreras
    page.locator('.seg [data-id=carreras]').click(); page.locator('[data-act=raceView]', has_text='QA media').first.click(); layout(page, 'ficha de carrera'); expect(page.locator('#splits tbody tr')).to_have_count(5); expect(page.locator('#splits tbody tr').last).to_contain_text('1:24:23')
    page.locator('#splits [data-v=progresivo]').click(); expect(page.locator('#splits [data-v=progresivo]')).to_have_attribute('aria-pressed', 'true'); expect(page.locator('#splits tbody tr').last).to_contain_text('1:24:23')
    page.locator('#sheet label.check').first.click(); wait(page, "s.races.find(r=>r.id==='r').prep?.viaje===true && storeOK"); expect(page.locator('#sheet')).to_contain_text('1 de 6 listo')
    page.locator('#sheet [data-act=race]').click(); page.locator('#rdream').fill('1:20:00'); page.locator('#sheet button.primary').click(); expect(page.locator('main')).to_contain_text('Para nota1:20:00'); assert page.evaluate("s.races.find(r=>r.id==='r').prep.viaje===true")
    page.locator('.head [data-act=raceFind]').click(); layout(page, 'buscador'); page.locator('#findwhere').select_option('es'); page.locator('#findkm').select_option('42.195'); assert page.evaluate("Racebook.search({km:42.195,where:'es',month:''},day()).every(r=>r.country==='España')")
    rows = page.locator('[data-act=raceFound]'); before = page.evaluate("JSON.stringify(Plan.week(s.plan,planRace(),planRaces(),null,Training.monday(day())))"); target = rows.last.get_attribute('data-id'); rows.last.click(); layout(page, 'carrera encontrada'); assert page.locator('#sheet a.out').get_attribute('rel') == 'noopener noreferrer'
    page.locator('#foundform button.primary').click(); wait(page, f"s.races.some(r=>r.ref==='{target}'&&r.status==='idea') && storeOK"); assert before == page.evaluate("JSON.stringify(Plan.week(s.plan,planRace(),planRaces(),null,Training.monday(day())))")
    page.locator('.head [data-act=raceFind]').click(); expect(page.locator('.pin')).to_have_count(1 if page.evaluate("s.races.filter(r=>r.date&&r.date>=day()&&daysTo(r.date)<330).length") else 0); layout(page, 'carreras')
    page.evaluate("s.races.push({id:'v',name:'QA sorteo',km:42.195,date:Training.addDays(day(),300),status:'sorteo'});render()"); expect(page.locator('main')).to_contain_text('Pendiente de sorteo'); layout(page, 'temporada')
    page.evaluate("sheetRaceView('v')"); layout(page, 'ficha maratón')
    with page.expect_download() as d:
        page.locator('[data-act=raceCal]').click()
    ics = open(d.value.path(), encoding='utf8').read(); assert 'SUMMARY:QA sorteo' in ics and 'DTSTART;VALUE=DATE:' in ics; page.locator('#sheet [data-act=closeSheet]').click()
    lock(page); enter(page, OLD); assert page.evaluate("s.books.length===2 && s.plan.days===6 && s.savingStart===10000")
    assert not page.evaluate('!!window.pwn') and not errors, errors
    context.close()


def coros(browser):
    """Permiso, vuelta, sincronización, caducidad y desconexión con un COROS simulado."""
    context = browser.new_context(reduced_motion='reduce', viewport=dict(width=390, height=844), accept_downloads=True); calls = []; state = dict(token='uno', deny=False)

    def reply(route):
        request = route.request; url = request.url; path = url.split('coros.com', 1)[1].split('?')[0]
        head = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS'}
        send = lambda body, status=200, kind='application/json': route.fulfill(status=status, headers=head, content_type=kind, body=body if isinstance(body, str) else json.dumps(body))
        if request.method == 'OPTIONS':
            return send('')
        if path.startswith('/.well-known'):
            return send(dict(issuer='https://mcpeu.coros.com'))
        if path == '/connect/register':
            data = request.post_data_json; assert data['redirect_uris'] == [URL] and data['token_endpoint_auth_method'] == 'none'
            return send(dict(client_id='qa-cliente'), 201)
        if path == '/oauth2/authorize':
            q = {k: v[0] for k, v in parse_qs(urlparse(url).query).items()}; assert q['code_challenge_method'] == 'S256' and q['redirect_uri'] == URL; state['challenge'] = q['code_challenge']
            end = 'error=access_denied' if state['deny'] else 'code=qa-codigo'
            return send(f"<a id=back href='{URL}?{end}&state={q['state']}'>volver</a>", kind='text/html')
        if path == '/oauth2/token':
            q = {k: v[0] for k, v in parse_qs(request.post_data).items()}; calls.append(q['grant_type'])
            if q['grant_type'] == 'authorization_code':
                assert base64.urlsafe_b64encode(hashlib.sha256(q['code_verifier'].encode()).digest()).rstrip(b'=').decode() == state['challenge']
            else:
                state['token'] = 'dos'
            return send(dict(access_token='qa-' + state['token'], refresh_token='qa-renovar', expires_in=2592000))
        if path == '/oauth2/revoke':
            calls.append('revoke'); return send('')
        assert path == '/mcp'
        if request.headers['authorization'] != 'Bearer qa-' + state['token']:
            return send({}, 401)
        p = request.post_data_json['params']; name, args = p['name'], p['arguments']; calls.append(name); text = 'No data'
        if name == 'querySportRecords' and args['startDate'] <= ago(3).replace('-', '') <= args['endDate']:
            text = f'Sport Records (2 records)\n\n1. Outdoor Run(100) — {ago(3)}\n   Duration: 50:00 | Distance: 10.00 km\n   labelId: 111 | sportType: 100\n\n2. <img src=x onerror=window.pwn=1>(402) — {ago(3)}\n   Duration: 40:00\n   labelId: 222 | sportType: 402\n'
        elif name == 'queryActivitySummary':
            text = 'Average Heart Rate: 151 bpm\nElevation Gain: 85 m'
        elif name == 'querySleepOverview':
            text = f'Sleep Overview\n\n{ago(0)}\nSleep Score: 88\nDaily Sleep: 7h 30min'
        elif name == 'querySleepHrv':
            text = f'Sleep HRV — {ago(6)} to {ago(0)}\n====\nNote: x\n\n{ago(0)}\nAverage HRV: 61 ms'
        elif name == 'queryEvoLab':
            text = dict(recovery='Recovery: 35%', overview='VO2max: 54\nHalf Marathon Prediction: 1:31:20', trainingLoad=f'{ago(0)}\nComment: Optimized\nLoad Ratio: 1.10')[args['section']]
        body = dict(jsonrpc='2.0', id=1, result=dict(content=[dict(type='text', text=json.dumps(text))]))
        if name == 'querySleepHrv':
            return send('event: message\ndata: ' + json.dumps(body) + '\n\n', kind='text/event-stream')
        return send(body)
    context.route(re.compile(r'https://mcp\w*\.coros\.com/'), reply)
    page = context.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))

    def authorise():
        go(page, 'entreno'); page.locator('main [data-act=corosInfo]').click(); layout(page, 'conectar'); page.locator('#sheet [data-act=corosConnect]').click(); page.locator('#back').click(); page.locator('#gatepass').wait_for(); assert page.url == URL and not page.evaluate("localStorage.getItem('norte.coros.pending')")
    enter(page, OLD); import_setup(page); add_task(page, 'QA antes de salir')
    state['deny'] = True; authorise(); enter(page, OLD); toast(page, 'cancelado'); assert not page.evaluate('!!s.coros'); state['deny'] = False
    authorise(); expect(page.locator('#gate')).to_contain_text('Ya has vuelto de COROS'); enter(page, OLD)
    wait(page, 's.coros?.last && s.activities.length===2 && storeOK'); toast(page, '2 entrenamientos nuevos')
    run = page.evaluate("s.activities.find(a=>a.id==='coros:111')"); assert (run['km'], run['sec'], run['hr'], run['elev'], run['date']) == (10, 3000, 151, 85, ago(3)), run
    assert page.evaluate("s.tasks.some(t=>t.text==='QA antes de salir') && series('sleep').at(-1).value===7.5 && s.activities.find(a=>a.id==='coros:222').sport==='gym'")
    go(page, 'hoy'); expect(page.locator('main')).not_to_contain_text('Recuperación'); go(page, 'entreno')
    page.locator('.seg [data-act=train][data-id=cuerpo]').click(); expect(page.locator('main')).to_contain_text('poco recuperado'); expect(page.locator('main')).to_contain_text('Recuperación'); expect(page.locator('main .chart')).to_have_count(3); layout(page, 'cuerpo')
    page.locator('.plot .hit').nth(12).dispatch_event('pointerdown'); page.locator('.plot').first.focus(); page.keyboard.press('ArrowRight'); expect(page.locator('.readout').first).to_contain_text('7 h 30 min')
    page.locator('.seg [data-act=train][data-id=forma]').click(); expect(page.locator('main')).to_contain_text('1:31:20'); expect(page.locator('main')).to_contain_text('Según COROS'); layout(page, 'forma')
    page.locator('.seg [data-act=train][data-id=panel]').click(); layout(page, 'entreno con COROS')
    assert 'qa-uno' not in page.evaluate("Object.values(localStorage).join('')")
    assert 'Outdoor Run' in page.evaluate("Coros.samples.find(x=>x.startsWith('querySportRecords'))")
    # Lo eliminado no vuelve y el permiso caducado se renueva solo
    page.locator('main [data-kind=activities][data-id="coros:111"]').click(); wait(page, 's.activities.length===1 && storeOK'); state['token'] = 'otro'
    page.locator('main [data-act=corosSync]').click(); wait(page, "s.coros.access==='qa-dos' && storeOK && !Coros.busy"); toast(page, 'COROS al día'); assert calls.count('refresh_token') == 1 and page.evaluate('s.activities.length') == 1
    go(page, 'hoy'); page.locator('[data-act=settings]').click(); layout(page, 'ajustes con COROS'); page.locator('[data-act=corosReport]').click(); report = page.locator('#prompt2').input_value(); assert 'querySportRecords' in report and not re.search('[1-9]', report), report; layout(page, 'informe'); page.locator('#sheet button.primary').click()
    # La copia no lleva el permiso
    exported = page.evaluate("(async()=>JSON.stringify((await Vault.open(%s,JSON.parse(await exportVault()))).state))()" % json.dumps(OLD)); assert 'coros:222' in exported and 'qa-dos' not in exported and 'qa-renovar' not in exported
    page.locator('[data-act=corosOff]').click(); toast(page, 'COROS desconectado'); assert 'revoke' in calls and page.evaluate('!s.coros && s.activities.length===1')
    # Un código que no hemos pedido se rechaza
    before = calls.count('authorization_code'); page.goto(URL + '?code=ajeno&state=ajeno'); enter(page, OLD); toast(page, 'caducado'); assert calls.count('authorization_code') == before and not page.evaluate('!!s.coros')
    assert not page.evaluate('!!window.pwn') and not errors, errors
    context.close()


def security(browser):
    context = browser.new_context(reduced_motion='reduce', viewport=dict(width=390, height=844), accept_downloads=True)
    a = context.new_page(); errors = []; a.on('pageerror', lambda e: errors.append(str(e))); enter(a, OLD); import_setup(a)
    # Borradores: otra pantalla, bloqueo y hoja de objetivo
    journal = a.locator('#journalform textarea'); go(a, 'diario'); journal.fill('QA borrador <b>'); go(a, 'hoy'); go(a, 'diario'); expect(journal).to_have_value('QA borrador <b>')
    journal.fill('QA borrador final'); lock(a); assert 'borrador' not in a.evaluate("Object.values(localStorage).join('')"); enter(a, OLD); go(a, 'diario'); expect(journal).to_have_value('QA borrador final')
    a.locator('#journalform button.primary').click(); expect(a.locator('article .entry').first).to_have_text('QA borrador final'); expect(journal).to_have_value('')
    go(a, 'objetivos'); a.locator('[data-act=goalView]').click(); a.locator('#sheet [data-act=goal]').click(); a.locator('#gdesc').fill('QA a medias'); lock(a); enter(a, OLD); go(a, 'objetivos'); a.locator('[data-act=goalView]').click(); a.locator('#sheet [data-act=goal]').click(); expect(a.locator('#gdesc')).to_have_value('QA a medias'); a.locator('[data-discard]').click(); wait(a, "!Object.keys(s.drafts).length")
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
    clean = browser.new_context(reduced_motion='reduce'); c = clean.new_page(); enter(c, NEW); c.locator('#importFile').set_input_files([dict(name='c.json', mimeType='application/json', buffer=backup)])
    assert c.locator('#modal-password').get_attribute('type') == 'password'
    c.locator('#modal-password').fill('mal'); c.locator('#modal button.primary').click(); expect(c.locator('#modal [role=status]')).to_contain_text('incorrecta')
    c.locator('#modal-password').fill(OLD); c.locator('#modal button.primary').click(); toast(c, 'Copia importada'); assert c.evaluate("s.tasks.some(t=>t.text==='QA conflicto') && s.goals.carrera.title==='QA correr' && s.races.length===1")
    c.locator('#importFile').set_input_files([dict(name='x.json', mimeType='application/json', buffer=b'{"a":1}')]); toast(c, 'no es compatible')
    # Datos de versiones anteriores
    old = browser.new_context(reduced_motion='reduce'); o = old.new_page(); o.goto(URL)
    o.evaluate("async ([p,d])=>{const salt=Vault.random(16),key=await Vault.derive(p,salt);localStorage.setItem('norte.secure.v1',JSON.stringify(await Vault.seal(key,salt,{version:1,checks:{[d]:{h1:true}},tasks:[{id:'v7',text:'QA 0.7',date:d}],logs:[{id:'l',type:'km',date:d,value:8}],journal:[],goals:{'uñas':{title:'QA',desc:'',next:'',baseline:'',status:'En curso'}},closed:{d0:true},focus:{},habits:['uno','dos'],deadlines:[['2026-12-06','QA']],targets:{km:77}})))}", [OLD, ago(0)])
    o.reload(); enter(o, OLD); assert o.evaluate("s.tasks[0].id==='v7' && s.targetsByYear[2027].km===77 && s.habitList[1].text==='dos' && s.milestones[0].id==='d0' && total('km',day().slice(0,4))===8")
    expect(o.locator('label.check', has_text='dos').locator('input')).to_be_checked(); go(o, 'objetivos'); expect(o.locator('[data-close=d0]')).to_be_checked(); add_task(o, 'QA migrado'); lock(o); enter(o, OLD); assert o.evaluate("s.habitList.length===2 && s.tasks.length===2")
    assert not errors, errors
    for x in (context, clean, old):
        x.close()


def feel(browser):
    """Estados y movimiento, con las animaciones activas."""
    context = browser.new_context(viewport=dict(width=390, height=844)); page = context.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); enter(page, OLD)
    page.evaluate("onboarding=true;s.goals.a={title:'QA meta',status:'En curso',category:'Personal'};s.milestones=[{id:'e1',goal:'a',text:'QA etapa',done:false}];render()")
    # Error: se marca el campo, se enfoca y se limpia al escribir
    page.evaluate("sheetLog('km')"); page.locator('#logvalue').fill('900000'); page.locator('#logform button.primary').click()
    expect(page.locator('#logvalue')).to_have_attribute('aria-invalid', 'true'); expect(page.locator('#logvalue')).to_be_focused(); expect(page.locator('#logform .error')).to_contain_text('demasiado grande')
    page.locator('#logvalue').fill('9'); expect(page.locator('#logvalue')).not_to_have_attribute('aria-invalid', 'true')
    # El aviso se ve y se puede tocar aunque haya una hoja abierta
    page.evaluate("toast('QA aviso',false,'good')")
    assert page.evaluate("(()=>{const r=$('#toast').getBoundingClientRect();return $('#toast').contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"), 'aviso tapado'
    # Cerrar arrastrando; un gesto corto no cierra
    page.wait_for_timeout(500); box = page.locator('.grab h2').bounding_box(); x, y = box['x'] + 20, box['y'] + 10
    page.mouse.move(x, y); page.mouse.down(); page.mouse.move(x, y + 25, steps=3); page.wait_for_timeout(200); page.mouse.up(); page.wait_for_timeout(450); assert page.evaluate("$('#sheet').open&&!$('#sheet').style.transform")
    page.mouse.move(x, y); page.mouse.down(); page.mouse.move(x, y + 220, steps=6); page.mouse.up(); assert not page.evaluate("$('#sheet').open")
    page.wait_for_timeout(500); assert page.evaluate("document.querySelectorAll('.ghost').length===0&&$('#toast').parentNode===document.body&&!$('#sheet').childNodes.length")
    # La copia que se despide no conserva identidad ni sobrevive al bloqueo
    page.evaluate("sheetGoalView('a')"); page.wait_for_timeout(450); page.evaluate("closeSheet()"); assert page.evaluate("[...document.querySelectorAll('.ghost,.ghost *')].every(x=>!x.id&&!x.dataset.act)")
    page.evaluate("sheetGoalView('a');lockVault()"); page.locator('#gateForm').wait_for(); page.wait_for_timeout(400); assert not page.evaluate("document.body.innerText.includes('QA meta')||!!document.querySelector('.ghost')"), 'restos tras bloquear'
    page.locator('#gatepass').fill('no-es-esta'); page.locator('#gateForm button.primary').click(); expect(page.locator('#gatepass')).to_have_attribute('aria-invalid', 'true'); expect(page.locator('#gateForm button.primary')).to_be_enabled()
    # Escritorio: barra lateral sin tapar la columna
    page.set_viewport_size(dict(width=1280, height=800)); page.locator('#gatepass').fill(OLD); page.locator('#gateForm button.primary').click(); page.locator('main').wait_for()
    assert page.evaluate("document.querySelector('nav').getBoundingClientRect().right<=document.querySelector('main').getBoundingClientRect().left+20"); assert errors == [], errors; context.close()


def metas(browser):
    """Gimnasio, páginas, ahorro y pantalla, con el reloj en un domingo por la tarde."""
    context = browser.new_context(reduced_motion='reduce', viewport=dict(width=390, height=844)); page = context.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.clock.set_fixed_time('2027-01-10T20:30:00'); enter(page, OLD)
    page.evaluate("onboarding=true;s.habitList=[{id:'h1',text:'Leer 10 minutos'},{id:'h2',text:'QA otro'}];s.checks['2027-01-09']={h1:true};s.targetsByYear[2027]={gym:150,saving:12000,book:12,quiet:600};s.logs=[{id:'q',type:'quiet',date:'2027-01-02',value:30}];s.activities=[{id:'c1',date:'2027-01-07',sport:'gym',km:0,sec:3000}];save()")
    lock(page); enter(page, OLD); assert page.evaluate("s.habitList.map(h=>[h.text,!!h.archived]).join()==='Leer 25 páginas,false,Leer 10 minutos,true,QA otro,false' && s.checks['2027-01-09'].h1")
    # Gimnasio: con y sin abdominales, importado, quitar y deshacer
    go(page, 'objetivos'); layout(page, 'metas 2027'); expect(page.locator('main')).not_to_contain_text('Tiempo sin pantallas')
    page.locator('[data-act=gymDay][data-id="2027-01-04"]').click(); layout(page, 'abdominales'); page.locator('[data-abs="1"]').click(); wait(page, "total('gym','2027')===1.8 && storeOK")
    page.locator('[data-act=gymDay][data-id="2027-01-05"]').click(); page.locator('[data-abs="0"]').click(); wait(page, "Math.abs(total('gym','2027')-2.6)<1e-9")
    page.locator('[data-act=gymDay][data-id="2027-01-07"]').click(); page.locator('[data-abs="1"]').click(); wait(page, "Math.abs(total('gym','2027')-2.8)<1e-9"); expect(page.locator('main')).to_contain_text('3 días en enero')
    page.locator('[data-act=gymDay][data-id="2027-01-05"]').click(); page.locator('[data-act=gymClear]').click(); wait(page, "total('gym','2027')===2"); page.locator('#toast [data-act=undo]').click(); wait(page, "Math.abs(total('gym','2027')-2.8)<1e-9")
    page.locator('[aria-label="Semana anterior"]').click(); expect(page.locator('[data-act=gymDay][data-id="2027-01-03"]')).to_be_visible()
    # Páginas: se marca en Objetivos y queda marcado en Hoy
    page.locator('.readline').click(); expect(page.locator('main')).to_contain_text('25 páginas en 2027'); go(page, 'hoy'); expect(page.locator('label.check', has_text='Leer 25 páginas').locator('input')).to_be_checked()
    page.evaluate("sheetHabits()"); page.locator('.habitform input').first.fill('Leer 30 páginas'); page.locator('.habitform button').first.click(); wait(page, "readHabit().text==='Leer 30 páginas' && Metas.reading(s.habitList,s.checks,day()).year===25"); page.evaluate("closeSheet()")
    # Ahorro desde la propia meta
    go(page, 'objetivos'); page.locator('main [data-act=money]').click(); page.locator('#mvalue').fill('350,50'); page.locator('#moneyform button.primary').click(); expect(page.locator('main')).to_contain_text('En enero llevas 350,5 €')
    # Pantalla: aviso en Hoy el domingo, consejos solo si se pasa
    go(page, 'hoy'); page.locator('main [data-act=screen]').click(); layout(page, 'pantalla'); page.locator('#sh').fill('4'); page.locator('#sm').fill('75'); page.locator('#screenform button.primary').click(); expect(page.locator('#sm')).to_have_attribute('aria-invalid', 'true')
    page.locator('#sm').fill('35'); page.locator('#screenform button.primary').click(); expect(page.locator('#sheet')).to_contain_text('35 min por encima de tus 4 horas'); expect(page.locator('#sheet')).to_contain_text('Para bajar esta semana'); layout(page, 'consejos'); page.evaluate("closeSheet()"); expect(page.locator('main [data-act=screen]')).to_have_count(0)
    go(page, 'objetivos'); page.locator('main [data-act=screen]').click(); page.locator('#sh').fill('3'); page.locator('#sm').fill(''); page.locator('#screenform button.primary').click(); expect(page.locator('#sheet')).to_contain_text('Dentro de tu objetivo'); expect(page.locator('#sheet')).not_to_contain_text('Para bajar'); assert page.evaluate("s.logs.filter(l=>l.type==='phone').length===1 && s.logs.some(l=>l.type==='quiet') && s.targetsByYear[2027].quiet===600")
    assert errors == [], errors; context.close()


with sync_playwright() as p:
    for name in sys.argv[1:] or ('chromium', 'webkit'):
        browser = getattr(p, name).launch(executable_path=os.environ.get('NORTE_CHROME') if name == 'chromium' else None)
        for width, scheme in ((320, 'light'), (390, 'dark'), (430, 'light')):
            print(name, width, scheme, flush=True); journey(browser, width, scheme)
        print(name, 'metas', flush=True); metas(browser)
        print(name, 'feel', flush=True); feel(browser)
        print(name, 'training', flush=True); training(browser)
        print(name, 'crecer', flush=True); grow(browser)
        print(name, 'coros', flush=True); coros(browser)
        print(name, 'security', flush=True); security(browser)
        browser.close()
