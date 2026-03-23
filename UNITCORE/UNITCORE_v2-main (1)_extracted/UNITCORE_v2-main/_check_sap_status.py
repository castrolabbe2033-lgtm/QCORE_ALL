import openpyxl
import os, re

# Find SAP file
sap_files = [f for f in os.listdir('data') if re.search(r'sap', f, re.I) and f.endswith('.xlsx')]
print('SAP files:', sap_files)

for fname in sap_files:
    path = os.path.join('data', fname)
    print(f'\n=== {fname} ===')
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    ws = wb.active
    headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
    print('Headers:', headers[:15])
    ped_idx = None
    estado_idx = None
    for i, h in enumerate(headers):
        hu = h.upper()
        if any(w in hu for w in ('PEDIDO', 'ORDER', 'CLIENTE')):
            if ped_idx is None:
                ped_idx = i
                print(f'  Pedido col: [{i}] {h}')
        if any(w in hu for w in ('ESTADO', 'STATUS')):
            if estado_idx is None:
                estado_idx = i
                print(f'  Estado col: [{i}] {h}')
    if ped_idx is None:
        print('  No pedido column found')
        wb.close()
        continue
    target = {'7304493A', '7304679A', '7304704A', '7304885A', '7305601A', '7305703A',
              '7304493', '7304679', '7304704', '7304885', '7305601', '7305703'}
    found = 0
    estados = set()
    for row in ws.iter_rows(min_row=2, max_row=100000, values_only=True):
        if ped_idx < len(row) and row[ped_idx]:
            pv = str(row[ped_idx]).strip()
            ev = str(row[estado_idx]).strip() if estado_idx is not None and estado_idx < len(row) else '?'
            estados.add(ev)
            if pv in target:
                found += 1
                print(f'  MATCH: PED={pv} ESTADO={ev}')
    print(f'  Matches: {found}, Unique estados: {sorted(estados)[:15]}')
    wb.close()
