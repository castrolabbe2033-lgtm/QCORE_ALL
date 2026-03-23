"""Quick verification of SAE cost from SAP."""
import urllib.request, json

# Step 1: Prepare files
print('=== Preparing files...')
req = urllib.request.Request('http://127.0.0.1:8000/api/prepare-files', data=b'{}', headers={'Content-Type':'application/json'})
resp = urllib.request.urlopen(req, timeout=60)
prep = json.loads(resp.read())
print(f'  prepared: {prep.get("preparedKinds")}, already: {prep.get("alreadyReadyKinds")}')

# Step 2: Process all
print('=== Processing all (this takes a while)...')
body = json.dumps({
    'files': {
        'pacientes': 'data/pacientes.xlsx',
        'sici': 'data/sici.xlsx',
        'sap': 'data/sap.xlsx',
        'sae': 'data/sae.xlsx',
        'facturacion': 'data/facturacion.xlsx',
        'regulatorio': 'data/regulatorio.xlsx',
    }
}).encode()
req2 = urllib.request.Request('http://127.0.0.1:8000/api/process-all', data=body, headers={'Content-Type':'application/json'})
resp2 = urllib.request.urlopen(req2, timeout=600)
d = json.loads(resp2.read())

print(f'=== OK: {d.get("ok")}')
print('=== SAE/Neto lines from report:')
for l in d.get('report', []):
    if 'SAE' in l or 'Neto' in l or 'neto' in l:
        print(f'  {l}')

ss = d.get('saeStats', {})
print(f'\ntotalFolios = {ss.get("totalFolios")}')
print(f'totalCost   = {ss.get("totalCost")}')
if ss.get('byStudy'):
    for s in ss['byStudy']:
        print(f'  {s["study"]}: {s["folios"]} folios, cost={s["cost"]}')
