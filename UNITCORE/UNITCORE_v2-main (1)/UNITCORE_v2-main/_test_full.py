"""Quick integration test for UNITCORE."""
import urllib.request, json, time, sys

BASE = 'http://127.0.0.1:8000'

def test_static():
    print('=== 1. Static file serving ===')
    r = urllib.request.urlopen(f'{BASE}/dashboard.html', timeout=10)
    size = len(r.read())
    print(f'  dashboard.html: HTTP {r.status}, {size:,} bytes  {"OK" if r.status == 200 and size > 10000 else "FAIL"}')

def test_files_api():
    print('\n=== 2. GET /api/files ===')
    r = urllib.request.urlopen(f'{BASE}/api/files', timeout=10)
    d = json.loads(r.read())
    if d.get('ok') and d.get('files'):
        for kind, info in d['files'].items():
            mb = info['bytes'] / 1024 / 1024
            print(f'  {kind}: {mb:.1f} MB  (modified: {info["modified"]})')
        print(f'  Total files: {len(d["files"])}  OK')
    else:
        print(f'  FAIL: {d}')

def test_read_xlsx():
    print('\n=== 3. GET /api/read-xlsx (archivos disponibles) ===')
    for kind in ['sap', 'sici', 'pacientes', 'regulatorio', 'sae']:
        t = time.time()
        try:
            r = urllib.request.urlopen(f'{BASE}/api/read-xlsx?kind={kind}', timeout=120)
            raw = r.read()
            d = json.loads(raw)
            elapsed = time.time() - t
            if d.get('ok'):
                print(f'  {kind}: {d["totalRows"]:,} rows, {len(d["headers"])} cols, sheet="{d["sheet"]}" ({elapsed:.1f}s)  OK')
                if d.get('headers'):
                    print(f'    headers: {d["headers"][:6]}')
            else:
                print(f'  {kind}: FAIL - {d.get("error")}')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                print(f'  {kind}: no cargado aún (404) — omitido')
            else:
                print(f'  {kind}: HTTP {e.code} - {e.reason}')

def test_process_all():
    print('\n=== 4. POST /api/process-all ===')
    t = time.time()
    req = urllib.request.Request(
        f'{BASE}/api/process-all',
        data=json.dumps({'studyNames': []}).encode(),
        headers={'Content-Type': 'application/json'},
        method='POST'
    )
    r = urllib.request.urlopen(req, timeout=600)
    raw = r.read()
    d = json.loads(raw)
    elapsed = time.time() - t
    print(f'  Time: {elapsed:.1f}s')
    print(f'  OK: {d.get("ok")}')

    if d.get('dashboardData'):
        studies = d['dashboardData'].get('studies', [])
        total_prest = sum(len(s.get('prestaciones', [])) for s in studies)
        print(f'  Studies: {len(studies)}')
        print(f'  Total prestaciones: {total_prest:,}')
        for s in studies:
            n_prest = len(s.get('prestaciones', []))
            total_amount = sum(p.get('amount', 0) for p in s['prestaciones'])
            cobrado = sum(1 for p in s['prestaciones'] if p.get('status') == 'cobrado')
            pendiente = sum(1 for p in s['prestaciones'] if p.get('status') == 'pendiente')
            print(f'    {s["name"]}: {n_prest} prest, ${total_amount:,.0f}, cobrado={cobrado}, pendiente={pendiente}')
    elif d.get('dashboardError'):
        print(f'  Dashboard Error: {d["dashboardError"]}')

    print(f'  Tabla Pacientes: {len(d.get("tablaPacientes", []))} filas')
    print(f'  Tabla Protocolos: {len(d.get("tablaProtocolos", []))} filas')
    print(f'  Patients loaded: {len(d.get("patients", []))}')

    print('\n  Report:')
    for line in d.get('report', []):
        print(f'    {line}')

def test_process_pacientes():
    print('\n=== 5. POST /api/process-pacientes ===')
    t = time.time()
    req = urllib.request.Request(
        f'{BASE}/api/process-pacientes',
        data=json.dumps({'studyNames': ['CA209-8TT', 'MK3475-587']}).encode(),
        headers={'Content-Type': 'application/json'},
        method='POST'
    )
    r = urllib.request.urlopen(req, timeout=120)
    d = json.loads(r.read())
    elapsed = time.time() - t
    print(f'  Time: {elapsed:.1f}s')
    print(f'  OK: {d.get("ok")}')
    print(f'  Patients: {len(d.get("patients", []))}')
    print(f'  Tabla Pacientes: {len(d.get("tablaPacientes", []))}')
    for line in d.get('report', []):
        print(f'    {line}')

if __name__ == '__main__':
    print('SCAN - Integration Test')
    print('=' * 55)
    try:
        test_static()
        test_files_api()
        test_read_xlsx()
        test_process_all()
        test_process_pacientes()
        print('\n' + '=' * 55)
        print('All tests completed.')
    except Exception as e:
        print(f'\nFATAL ERROR: {type(e).__name__}: {e}')
        sys.exit(1)
