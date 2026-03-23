import openpyxl, re

wb = openpyxl.load_workbook('data/sici_filtradobeta.xlsx', read_only=True, data_only=True)
ws = wb.active
headers = [c.value for c in next(ws.iter_rows(min_row=1, max_row=1))]
rut_idx = next((i for i,h in enumerate(headers) if h and 'RUT' in str(h).upper()), None)
origen_idx = next((i for i,h in enumerate(headers) if h and str(h).upper().strip() == 'ORIGEN'), None)
conv_idx = next((i for i,h in enumerate(headers) if h and 'CONVENIO' in str(h).upper()), None)
folio_idx = next((i for i,h in enumerate(headers) if h and str(h).strip().lower() == 'folio'), None)
trans_idx = next((i for i,h in enumerate(headers) if h and 'TRANSACCI' in str(h).upper()), None)
prev_idx = next((i for i,h in enumerate(headers) if h and 'PREVISI' in str(h).upper()), None)
estado_idx = next((i for i,h in enumerate(headers) if h and str(h).strip().lower() == 'estado'), None)

# Also check all headers for any 'status' related
status_headers = [(i, h) for i,h in enumerate(headers) if h and ('STATUS' in str(h).upper() or 'ESTADO' in str(h).upper())]
print('Status/Estado headers:', status_headers)
print('All headers:', [(i, h) for i, h in enumerate(headers)])

target_ruts = {'54933118', '173076193'}
def norm_rut(v):
    return str(v or '').strip().replace('.','').replace('-','').replace('.0','')

estado_counts = {}
prevision_counts = {}
for row in ws.iter_rows(min_row=2, values_only=True):
    rut = norm_rut(row[rut_idx])
    if rut not in target_ruts:
        continue
    conv = str(row[conv_idx] or '')
    if 'GCT1046' not in conv:
        continue
    origen = str(row[origen_idx] or '').strip().upper()
    estado = str(row[estado_idx] or '').strip() if estado_idx is not None else 'N/A'
    prev = str(row[prev_idx] or '').strip() if prev_idx is not None else 'N/A'
    key = (origen, estado)
    estado_counts[key] = estado_counts.get(key, 0) + 1
    prev_key = (origen, prev)
    prevision_counts[prev_key] = prevision_counts.get(prev_key, 0) + 1

print('\n=== ESTADO by ORIGEN ===')
for (o, e), cnt in sorted(estado_counts.items()):
    print(f'  {o} | estado="{e}" -> {cnt} rows')

print('\n=== PREVISION by ORIGEN ===')
for (o, p), cnt in sorted(prevision_counts.items()):
    print(f'  {o} | prev="{p}" -> {cnt} rows')
wb.close()
