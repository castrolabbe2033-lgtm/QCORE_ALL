"""
Test rápido: valida todos los endpoints disponibles sin SICI.
Luego lanza process-all (puede tardar varios minutos con SICI 108MB).
"""
import urllib.request, urllib.error, json, time, sys

BASE = 'http://127.0.0.1:8000'
PASS = 0; FAIL = 0; WARN = 0

def ok(label, detail=''):
    global PASS; PASS += 1
    print(f'  [OK]   {label}' + (f'  ({detail})' if detail else ''))

def fail(label, detail=''):
    global FAIL; FAIL += 1
    print(f'  [FAIL] {label}' + (f'  ({detail})' if detail else ''))

def warn(label, detail=''):
    global WARN; WARN += 1
    print(f'  [WRN]  {label}' + (f'  ({detail})' if detail else ''))

def skip(label, detail=''):
    print(f'  [--]   {label}' + (f'  ({detail})' if detail else ''))

def get(path, timeout=30):
    return urllib.request.urlopen(f'{BASE}{path}', timeout=timeout)

def post(path, body, timeout=30):
    req = urllib.request.Request(
        f'{BASE}{path}',
        data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json'},
        method='POST'
    )
    return urllib.request.urlopen(req, timeout=timeout)

# ──────────────────────────────────────────────
print('═' * 55)
print('  UNITCORE — Test Suite')
print('═' * 55)

# 1. Static
print('\n● 1. Static file')
try:
    r = get('/dashboard.html')
    size = len(r.read())
    ok('dashboard.html', f'{size:,} bytes') if size > 10000 else fail('dashboard.html demasiado pequeño', f'{size} bytes')
except Exception as e:
    fail('dashboard.html', str(e))

# 2. /api/files
files_found = {}
print('\n● 2. GET /api/files')
try:
    d = json.loads(get('/api/files').read())
    assert d['ok']
    files_found = d['files']
    for k, v in files_found.items():
        ok(f'{k}: {v["bytes"]/1024/1024:.1f} MB  mod={v["modified"]}')
    if not files_found:
        fail('ningún archivo en data/')
    for expected in ['sici', 'pacientes', 'regulatorio']:
        if expected not in files_found:
            warn(f'{expected} no está cargado en data/')
except Exception as e:
    fail('/api/files', str(e))

# 3. /api/read-xlsx — solo archivos pequeños (SICI se prueba vía process-all)
print('\n● 3. GET /api/read-xlsx  (archivos pequeños)')
for kind in ['sap', 'pacientes', 'regulatorio', 'sae']:
    t = time.time()
    try:
        r = get(f'/api/read-xlsx?kind={kind}', timeout=60)
        d = json.loads(r.read())
        elapsed = round(time.time() - t, 1)
        if d.get('ok'):
            if kind == 'pacientes':
                sheet_ok = 'consolidado' in d['sheet'].lower()
                label = f'{kind}: {d["totalRows"]:,} filas  sheet="{d["sheet"]}"  {elapsed}s'
                (ok if sheet_ok else fail)(label, 'hoja Consolidado OK' if sheet_ok else 'ERROR: debería ser Consolidado')
                ok(f'  headers[0..4]: {d["headers"][:5]}')
            elif kind == 'regulatorio':
                has_estudio = any('estudio' in h.lower() for h in d['headers'])
                ok(f'{kind}: {d["totalRows"]:,} filas  sheet="{d["sheet"]}"  {elapsed}s')
                (ok if has_estudio else fail)(f'  columna Estudio detectada', f'headers={d["headers"][:5]}')
            else:
                ok(f'{kind}: {d["totalRows"]:,} filas  sheet="{d["sheet"]}"  {elapsed}s',
                   f'headers={d["headers"][:4]}')
        else:
            fail(f'{kind}', d.get('error'))
    except urllib.error.HTTPError as e:
        if e.code == 404:
            skip(f'{kind}', 'no cargado (404) — OK esperado')
        else:
            fail(f'{kind}', f'HTTP {e.code}')
    except Exception as e:
        fail(f'{kind}', str(e))
skip('sici  read-xlsx', '700k+ filas — se omite; se valida vía process-all (paso 5)')

# 4. /api/process-pacientes
print('\n● 4. POST /api/process-pacientes')
try:
    t = time.time()
    d = json.loads(post('/api/process-pacientes', {'studyNames': []}, timeout=60).read())
    elapsed = round(time.time() - t, 1)
    patients = d.get('patients', [])
    tabla = d.get('tablaPacientes', [])
    if d.get('ok'):
        ok(f'{len(patients)} pacientes cargados  |  {len(tabla)} en tabla  |  {elapsed}s')
        for line in d.get('report', []):
            if line: print(f'         {line}')
        if patients:
            p = patients[0]
            ok(f'  1er paciente: nombre="{p.get("nombre","")}"  protocolo="{p.get("protocolo","")}"  rut={p.get("rut","")}')
    else:
        fail('process-pacientes', d.get('error'))
except Exception as e:
    fail('process-pacientes', str(e))

# 5. /api/process-all (lee SICI 108MB — puede tardar varios minutos)
print('\n● 5. POST /api/process-all  ⚠ procesando SICI 108 MB... (5-15 min)')
try:
    t = time.time()
    d = json.loads(post('/api/process-all', {'studyNames': []}, timeout=1200).read())
    elapsed = round(time.time() - t, 1)
    if d.get('ok'):
        studies = (d.get('dashboardData') or {}).get('studies', [])
        total_p = sum(len(s.get('prestaciones', [])) for s in studies)
        tabla_pac = d.get('tablaPacientes', [])
        tabla_prot = d.get('tablaProtocolos', [])
        sici_filt = d.get('siciFiltered', [])
        ok(f'Completado en {elapsed}s')
        ok(f'Estudios: {len(studies)}  |  Prestaciones totales: {total_p:,}')
        ok(f'Tabla Pacientes: {len(tabla_pac)}  |  Tabla Protocolos: {len(tabla_prot)}')
        ok(f'SICI filtrado (descargable): {len(sici_filt):,} filas')
        if d.get('dashboardError'):
            warn(f'dashboardError: {d["dashboardError"][:100]}')
        if studies:
            print('\n  Detalle por estudio:')
            for s in studies:
                pp = s.get('prestaciones', [])
                amt = sum(p.get('amount', 0) for p in pp)
                cob = sum(1 for p in pp if p.get('status') == 'cobrado')
                pend = sum(1 for p in pp if p.get('status') == 'pendiente')
                print(f'    {s["name"]:<30} {len(pp):>4} prest  ${amt:>14,.0f}  cob={cob}  pend={pend}')
        print('\n  Report del servidor:')
        for line in d.get('report', []):
            if line: print(f'    {line}')
    else:
        fail('process-all', d.get('error', 'desconocido'))
        if d.get('dashboardError'): print(f'       dashboardError: {d["dashboardError"]}')
        for line in d.get('report', []):
            if line: print(f'    {line}')
except urllib.error.HTTPError as e:
    body = e.read().decode('utf-8', errors='replace')[:300]
    fail('process-all', f'HTTP {e.code}: {body}')
except Exception as e:
    fail('process-all', str(e))

# ─── Resultado final ─────────────────────────────────────────
print('\n' + '═' * 60)
print(f'  Resultado: {PASS} OK  |  {WARN} WRN  |  {FAIL} FAIL')
print('═' * 60)
sys.exit(0 if FAIL == 0 else 1)
