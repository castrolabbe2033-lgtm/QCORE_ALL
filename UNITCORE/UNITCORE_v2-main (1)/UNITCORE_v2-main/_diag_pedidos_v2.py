"""Diagnostic v5: check SAP data AND raw SICI for all 27 target pedidos"""
import sys
sys.path.insert(0, '.')
from python_calamine import CalamineWorkbook

# The 27 target pedidos
target_pedidos = [
    '7375020A','7377055A','7377056A','7377058A','7378613A','7380571A',
    '7381068A','7382954A','7384610A','7384611A','7384613A','7385939A',
    '7385940A','7385941A','7385942A','7388281A','7388282A','7392024A',
    '7392025A','7392027A','7392028A','7394175A',
    '613127A','616650A','615972A','618737A','619023A'
]
target_set = set(target_pedidos)
target_nums = {p.replace('A','') for p in target_pedidos}
target_int = {int(n) for n in target_nums}

# --- Check SAP ---
print('=== SAP DATA ===')
wb_sap = CalamineWorkbook.from_path('data/sap.xlsx')
sap_sheet = wb_sap.get_sheet_by_name('SAP Document Export')
sap_rows = sap_sheet.to_python(skip_empty_area=True)
sap_headers = sap_rows[0]
sap_data = sap_rows[1:]
print(f'SAP: {len(sap_data)} rows, headers: {[str(h) for h in sap_headers[:5]]}...')

# Find PEDIDO column in SAP
ped_idx = None
for i, h in enumerate(sap_headers):
    hs = str(h).upper()
    if 'PEDIDO' in hs and 'CLIENTE' in hs:
        ped_idx = i
        break
    if hs == 'PEDIDO_SAP':
        ped_idx = i
        break
if ped_idx is None:
    for i, h in enumerate(sap_headers):
        if 'pedido' in str(h).lower():
            ped_idx = i
            break
print(f'SAP pedido column index: {ped_idx} ({sap_headers[ped_idx] if ped_idx is not None else "NOT FOUND"})')

# Find relevant columns in SAP
sap_col_map = {}
for i, h in enumerate(sap_headers):
    hs = str(h).upper()
    if 'SOLICIT' in hs: sap_col_map['SOLICITANTE'] = i
    if 'ESTADO' in hs or 'STATUS' in hs: sap_col_map.setdefault('ESTADO', i)

found_sap = {}
for row in sap_data:
    ped_raw = row[ped_idx] if ped_idx is not None else None
    ped_str = str(ped_raw or '').strip()
    # Normalize: remove trailing 'A', compare
    ped_clean = ped_str.replace('A','').replace('a','')
    try:
        ped_int = int(float(ped_clean)) if ped_clean else None
    except:
        ped_int = None
    
    matched = ped_str in target_set or ped_clean in target_nums or (ped_int and ped_int in target_int)
    if matched:
        key = ped_str if ped_str in target_set else (ped_clean + 'A')
        if key not in found_sap:
            sol = str(row[sap_col_map.get('SOLICITANTE', 0)] or '') if 'SOLICITANTE' in sap_col_map else ''
            est = str(row[sap_col_map.get('ESTADO', 0)] or '') if 'ESTADO' in sap_col_map else ''
            found_sap[key] = {'count': 0, 'solicitante': sol[:40], 'estado': est[:20], 'raw_ped': repr(ped_raw)}
        found_sap[key]['count'] += 1

print(f'\nSAP matches: {len(found_sap)} unique pedidos')
for ped in sorted(found_sap.keys()):
    d = found_sap[ped]
    print(f'  {ped:12s} ({d["count"]:2d} rows) rawPed={d["raw_ped"]} SOL={d["solicitante"]} EST={d["estado"]}')

missing_sap = target_set - set(found_sap.keys())
print(f'\nMissing from SAP ({len(missing_sap)}): {sorted(missing_sap)}')

# --- Check SICI (search by both int and str for TRANSACCION + folio) ---
print('\n=== RAW SICI ===')
wb_sici = CalamineWorkbook.from_path('data/sici.xlsx')
sici_sheet = wb_sici.get_sheet_by_name('Consulta1')
sici_rows_raw = sici_sheet.to_python(skip_empty_area=True)
sici_headers = sici_rows_raw[0]
sici_data = sici_rows_raw[1:]

trans_idx = 17
folio_idx = 3
rut_idx = 5
conv_idx = 16
orig_idx = 23

found_sici = {}
for row in sici_data:
    tv = row[trans_idx]
    fv = row[folio_idx]
    
    matched = False
    key = None
    try:
        if tv is not None and int(float(str(tv))) in target_int:
            key = str(int(float(str(tv)))) + 'A'
            matched = True
    except:
        pass
    if not matched:
        try:
            if fv is not None and int(float(str(fv))) in target_int:
                key = str(int(float(str(fv)))) + 'A'
                matched = True
        except:
            pass
    
    if matched and key:
        if key not in found_sici:
            found_sici[key] = {
                'count': 0,
                'orig': str(row[orig_idx] or ''),
                'conv': str(row[conv_idx] or '')[:35],
                'rut': str(row[rut_idx] or ''),
            }
        found_sici[key]['count'] += 1

print(f'SICI matches: {len(found_sici)} unique pedidos')
for ped in sorted(found_sici.keys()):
    d = found_sici[ped]
    print(f'  {ped:12s} ({d["count"]:2d} rows) ORIG={d["orig"]:5s} CONV={d["conv"]:35s} RUT={d["rut"]}')

missing_sici = target_set - set(found_sici.keys())
print(f'\nMissing from SICI ({len(missing_sici)}): {sorted(missing_sici)}')

# Summary
in_sap_only = set(found_sap.keys()) - set(found_sici.keys())
in_sici_only = set(found_sici.keys()) - set(found_sap.keys())
in_both = set(found_sap.keys()) & set(found_sici.keys())
nowhere = target_set - set(found_sap.keys()) - set(found_sici.keys())
print(f'\n=== SUMMARY ===')
print(f'In SAP only (not in SICI): {sorted(in_sap_only)}')
print(f'In SICI only (not in SAP): {sorted(in_sici_only)}')
print(f'In both: {sorted(in_both)}')
print(f'In neither: {sorted(nowhere)}')
