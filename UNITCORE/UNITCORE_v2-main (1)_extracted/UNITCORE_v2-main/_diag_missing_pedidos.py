"""Diagnostic: read sici.xlsx directly via calamine and check the 27 pedidos."""
import re
from python_calamine import CalamineWorkbook

EXPECTED = {
    '613127A','616650A','615972A','618737A','619023A',
    '7332085A','7332747A','7332934A','7340265A','7347951A',
    '7348983A','7349381A','7349388A','7349555A','7355720A',
    '7356779A','7358893A','7359815A','7362284A','7363033A',
    '7365784A','7376388A','7377226A','7378973A','7380571A',
    '7381068A','7382954A'
}

def clean_ped(v):
    s = str(v or '').strip()
    s = re.sub(r'\.0(?=[A-Za-z]|$)', '', s)
    if s and not s.upper().endswith('A'):
        s += 'A'
    return s.upper()

wb = CalamineWorkbook.from_path('data/sici.xlsx')
sheet_names = wb.sheet_names
print(f'Sheets: {sheet_names}')

sheet_name = sheet_names[0]
for sn in sheet_names:
    if 'protocolo' in sn.lower() or 'sici' in sn.lower() or 'consulta' in sn.lower():
        sheet_name = sn
        break

print(f'Using sheet: {sheet_name}')
rows = wb.get_sheet_by_name(sheet_name).to_python()
headers = [str(h).strip() for h in rows[0]]
print(f'Total rows: {len(rows)-1}, Headers: {headers[:10]}...')

ped_idx = next((i for i, h in enumerate(headers) if re.search(r'pedido.*sap|^pedido$', h, re.I)), None)
conv_idx = next((i for i, h in enumerate(headers) if re.search(r'convenio', h, re.I)), None)
est_idx = next((i for i, h in enumerate(headers) if re.search(r'^estudio$', h, re.I)), None)
prev_idx = next((i for i, h in enumerate(headers) if re.search(r'previsi', h, re.I)), None)
orig_idx = next((i for i, h in enumerate(headers) if re.search(r'^origen$', h, re.I)), None)
rut_idx = next((i for i, h in enumerate(headers) if re.search(r'^rut', h, re.I)), None)
scr_idx = next((i for i, h in enumerate(headers) if re.search(r'screening', h, re.I)), None)
status_idx = next((i for i, h in enumerate(headers) if re.search(r'status.*sap', h, re.I)), None)

print(f'Indices: PED={ped_idx}, CONV={conv_idx}, EST={est_idx}, PREV={prev_idx}, ORIG={orig_idx}')

found = {}
for row in rows[1:]:
    if ped_idx is None or ped_idx >= len(row):
        continue
    ped_val = clean_ped(row[ped_idx])
    if ped_val in EXPECTED:
        conv = str(row[conv_idx]).strip() if conv_idx is not None and conv_idx < len(row) else ''
        est = str(row[est_idx]).strip() if est_idx is not None and est_idx < len(row) else ''
        prev = str(row[prev_idx]).strip() if prev_idx is not None and prev_idx < len(row) else ''
        orig = str(row[orig_idx]).strip() if orig_idx is not None and orig_idx < len(row) else ''
        rut = str(row[rut_idx]).strip() if rut_idx is not None and rut_idx < len(row) else ''
        scr = str(row[scr_idx]).strip() if scr_idx is not None and scr_idx < len(row) else ''
        status = str(row[status_idx]).strip() if status_idx is not None and status_idx < len(row) else ''
        found[ped_val] = {
            'convenio': conv[:60], 'estudio': est[:40], 'prevision': prev[:40],
            'origen': orig, 'rut': rut, 'screening': scr, 'status_sap': status
        }

print(f'\n=== RESULTS ===')
print(f'Found: {len(found)}/{len(EXPECTED)}')
not_found = EXPECTED - set(found.keys())
if not_found:
    print(f'NOT in SICI: {sorted(not_found)}')

gct_match = []
non_gct = []
for ped in sorted(found):
    info = found[ped]
    has_gct = 'GCT1046' in info['convenio'].upper() or 'GCT1046' in info['estudio'].upper()
    line = f"  {ped}: CONV={info['convenio']}, EST={info['estudio']}, PREV={info['prevision']}, ORIG={info['origen']}, SCR={info['screening']}, STATUS={info['status_sap']}, RUT={info['rut']}"
    if has_gct:
        gct_match.append(line)
    else:
        non_gct.append(line)

print(f'\n--- GCT1046-06 match ({len(gct_match)}) ---')
for l in gct_match:
    print(l)

print(f'\n--- NO GCT1046-06 match ({len(non_gct)}) ---')
for l in non_gct:
    print(l)
