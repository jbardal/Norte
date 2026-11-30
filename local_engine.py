"""Pure Python, standard library only. Input and output are JSON-compatible."""
from datetime import date, timedelta
from math import isfinite
LABELS={'km':('Carrera','km'),'saving':('Ahorro','€'),'book':('Lectura','libros'),'sleep':('Sueño','h'),'phone':('Móvil','min'),'english':('Inglés','min'),'speech':('Oratoria','min'),'gym':('Gimnasio','sesiones'),'quiet':('Sin estímulos','min'),'ia':('IA','min')}
DAILY={'sleep','phone'}
def number(n,limit=1e9):
    if type(n) not in (int,float) or not isfinite(n) or not 0<=n<=limit: raise ValueError('Cantidad inválida')
    return n
def day(s):
    d=date.fromisoformat(s)
    if not 2000<=d.year<=2100 or d.isoformat()!=s: raise ValueError('Fecha inválida')
    return d
def analyze(p):
    end=day(p['as_of']); year=p['year']; ty=p.get('target_year',2027)
    if type(year) is not int or not 2000<=year<=2100: raise ValueError('Año inválido')
    logs=p['logs']; targets=p.get('targets',{})
    if len(logs)>15000: raise ValueError('Demasiados registros')
    for t,n in targets.items():
        if t not in LABELS: raise ValueError('Indicador inválido')
        number(n)
    rows={t:[] for t in LABELS}; daily={}; duplicates=future=0
    for l in logs:
        t=l['type']; d=day(l['date']); v=number(l['value'],{'sleep':24,'phone':1440}.get(t,1e9))
        if t not in rows: raise ValueError('Indicador inválido')
        if d>end: future+=1; continue
        if t in DAILY:
            duplicates+=(t,d) in daily; daily[t,d]=v
        else: rows[t].append((d,v))
    for (t,d),v in daily.items(): rows[t].append((d,v))
    def window(t,a,b):
        r=[v for d,v in rows[t] if a<=d<=b]; return {'value':round(sum(r)/len(r) if t in DAILY else sum(r),2) if r else None,'records':len(r),'days_recorded':len({d for d,v in rows[t] if a<=d<=b})}
    start=end-timedelta(days=6); out=[]
    for t,(label,unit) in LABELS.items():
        annual=window(t,date(year,1,1),min(end,date(year,12,31))); target=targets.get(t) if year==ty and t not in DAILY else None
        out.append(dict(type=t,label=label,unit=unit,annual=annual,last_7_days=window(t,start,end),previous_7_days=window(t,start-timedelta(days=7),start-timedelta(days=1)),progress_percent=round(100*annual['value']/target,2) if target and annual['value'] is not None else None))
    return {'metrics':out,'notes':[f'Registros futuros omitidos: {future}. Totales diarios sustituidos: {duplicates}.','Sin registros no significa cero. Las medias usan solo días registrados.']}
def plan(p):
    today=day(p['as_of']); m=p['milestones']
    if len(m)>500: raise ValueError('Demasiados hitos')
    pending=[]
    for x in m:
        i=x['index']; d=day(x['date'])
        if type(i) is not int or not 0<=i<=10000 or type(x['closed']) is not bool: raise ValueError('Hito inválido')
        if not x['closed']: pending.append((d,i))
    pending.sort()
    return {'next':[{'index':i,'days':(d-today).days} for d,i in pending if d>=today][:3],'overdue':[i for d,i in pending if d<today],'focus_prompt':'Conserva tu prioridad si sigue teniendo sentido.' if p['has_focus'] else 'Elige qué merece atención hoy.','review_prompt':'Revisa las fechas pasadas sin dar por hecho que has incumplido.','note':'No necesitas atender todas las disciplinas cada día.'}
