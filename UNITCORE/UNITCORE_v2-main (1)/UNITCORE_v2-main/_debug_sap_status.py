import openpyxl

wb = openpyxl.load_workbook('data/sap.xlsx', read_only=True, data_only=True)
ws = wb.active
headers = [c.value for c in next(ws.iter_rows(min_row=1, max_row=1))]
print('SAP Headers:', headers[:15])

ped_idx = next((i for i, h in enumerate(headers) if 'pedido' in str(h or '').lower() and 'cliente' in str(h or '').lower()), None)
est_idx = next((i for i, h in enumerate(headers) if 'estado' in str(h or '').lower()), None)
print(f'ped_idx={ped_idx}, est_idx={est_idx}')

for row in ws.iter_rows(min_row=2, values_only=True):
    ped = str(row[ped_idx] or '').strip() if ped_idx is not None else ''
    if '6596361' in ped:
        est = row[est_idx] if est_idx is not None else 'N/A'
        print(f'Found: Pedido={ped}, Estado="{est}"')
        print(f'  All cols: {list(row[:15])}')
wb.close()

# Now check what _compute_status_fac does with "Pendiente"
import unicodedata, re

def _compute_status_fac(status_sap, sae_val):
    n = unicodedata.normalize('NFD', str(status_sap or '')).encode('ascii', 'ignore').decode().lower()
    n = re.sub(r'[^a-z0-9 ]', ' ', n).strip()
    print(f'  Normalized status_sap: "{n}"')
    for w in ('concluido', 'concluida', 'no relevante', 'paciente'):
        if w in n:
            print(f'  MATCH: word "{w}" found in "{n}" -> returning Cobrado')
            return 'Cobrado'
    if sae_val == 'SAE':
        return 'Cobrado'
    if status_sap == 'NO_SAP':
        return 'NO_SAP'
    return 'Pendiente'

print('\n--- Testing _compute_status_fac ---')
print('Test "Pendiente", "NO_SAE":', _compute_status_fac('Pendiente', 'NO_SAE'))

# Also test common SAP estado values
print('\n--- Common SAP estados ---')
# Collect unique estados
wb2 = openpyxl.load_workbook('data/sap.xlsx', read_only=True, data_only=True)
ws2 = wb2.active
next(ws2.iter_rows(min_row=1, max_row=1))  # skip header
estados = set()
for row in ws2.iter_rows(min_row=2, values_only=True):
    est = str(row[est_idx] or '').strip() if est_idx is not None else ''
    if est:
        estados.add(est)
wb2.close()

print(f'Unique SAP estados ({len(estados)}):')
for e in sorted(estados):
    result = _compute_status_fac(e, 'NO_SAE')
    print(f'  "{e}" -> {result}')
