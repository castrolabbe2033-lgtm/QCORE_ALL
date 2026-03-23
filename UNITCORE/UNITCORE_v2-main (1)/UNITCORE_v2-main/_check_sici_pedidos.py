import openpyxl
import os

# Check SAP data for the target PEDIDOs
sap_files = [f for f in os.listdir('data') if 'sap' in f.lower() and f.endswith('.xlsx')]
print('SAP files:', sap_files)

for fname in sap_files:
    path = os.path.join('data', fname)
    print(f'\n=== {fname} ===')
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    ws = wb.active
    headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
    print('Headers:', headers[:20])
    
    # Find pedido/order column and estado column
    ped_idx = None
    estado_idx = None
    for i, h in enumerate(headers):
        hu = h.upper()
        if 'PEDIDO' in hu or 'ORDER' in hu or 'CLIENTE' in hu:
            ped_idx = i
            print(f'  Pedido col: [{i}] {h}')
        if 'ESTADO' in hu or 'STATUS' in hu:
            if estado_idx is None:
                estado_idx = i
                print(f'  Estado col: [{i}] {h}')
    
    if ped_idx is None:
        print('  No pedido column found')
        wb.close()
        continue
    
    target_peds = {'7304493A', '7304679A', '7304704A', '7304885A', '7305601A', '7305703A',
                   '7304493', '7304679', '7304704', '7304885', '7305601', '7305703'}
    found = 0
    # Also collect unique estado values
    estados = set()
    count = 0
    for row in ws.iter_rows(min_row=2, max_row=50000, values_only=True):
        count += 1
        if ped_idx < len(row) and row[ped_idx]:
            ped_val = str(row[ped_idx]).strip()
            est_val = str(row[estado_idx]).strip() if estado_idx is not None and estado_idx < len(row) else '?'
            estados.add(est_val)
            if ped_val in target_peds:
                found += 1
                print(f'  MATCH: PED={ped_val} ESTADO={est_val}')
                if found >= 15: break
    print(f'  Total rows scanned: {count}, matches: {found}')
    print(f'  Unique estados (sample): {list(estados)[:20]}')
    wb.close()

# Also check the processed data columns
print('\n\n=== Checking if process_data was run (checking for processed output) ===')
for fname in os.listdir('data'):
    if 'process' in fname.lower() or 'output' in fname.lower() or 'export' in fname.lower():
        print(f'  {fname}')
