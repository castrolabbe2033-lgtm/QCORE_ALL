import openpyxl

# Find patients for MK5684-004 study
wb = openpyxl.load_workbook('data/pacientes.xlsx', data_only=True, read_only=True)
ws = wb.active
headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
print('Headers:', headers[:12])

prot_idx = 1  # Protocolo
rut_idx = 3   # RUT
scr_idx = 6   # N° de Screening

found = 0
for row in ws.iter_rows(min_row=2, max_row=5000, values_only=True):
    prot = str(row[prot_idx] or '').strip() if prot_idx < len(row) else ''
    if '5684' in prot:
        rut = str(row[rut_idx] or '').strip() if rut_idx < len(row) else '?'
        scr = str(row[scr_idx] or '').strip() if scr_idx < len(row) else '?'
        name = str(row[2] or '').strip() if 2 < len(row) else '?'
        found += 1
        print(f'  SCR={scr} RUT={rut} NAME={name} PROT={prot}')
print(f'Total MK5684-004 patients: {found}')
wb.close()

# Also check SICI for CONVENIO containing 5684
print('\n--- SICI CONVENIO values containing 5684 ---')
wb = openpyxl.load_workbook('data/sici.xlsx', data_only=True, read_only=True)
ws = wb.active
headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
conv_idx = next((i for i, h in enumerate(headers) if 'CONVENIO' in h.upper()), None)
rut_idx = next((i for i, h in enumerate(headers) if 'RUT' in h.upper()), None)
ficha_idx = next((i for i, h in enumerate(headers) if 'FICHA' in h.upper()), None)
origen_idx = next((i for i, h in enumerate(headers) if 'ORIGEN' in h.upper()), None)
convenios = set()
count = 0
for row in ws.iter_rows(min_row=2, values_only=True):
    conv = str(row[conv_idx] or '').strip() if conv_idx is not None and conv_idx < len(row) else ''
    if '5684' in conv:
        convenios.add(conv)
        count += 1
print(f'  Unique CONVENIO with 5684: {convenios}')
print(f'  Total SICI rows with 5684: {count}')

# Show sample SICI rows for MK5684
count2 = 0
fecha_idx = next((i for i, h in enumerate(headers) if h.upper() == 'FECHA'), None)
for row in ws.iter_rows(min_row=2, values_only=True):
    conv = str(row[conv_idx] or '').strip() if conv_idx is not None and conv_idx < len(row) else ''
    if '5684' in conv:
        count2 += 1
        if count2 <= 5:
            fecha = row[fecha_idx] if fecha_idx is not None else '?'
            rut = str(row[rut_idx] or '').strip() if rut_idx is not None and rut_idx < len(row) else '?'
            ficha = str(row[ficha_idx] or '').strip() if ficha_idx is not None and ficha_idx < len(row) else '?'
            orig = str(row[origen_idx] or '').strip() if origen_idx is not None and origen_idx < len(row) else '?'
            print(f'  FECHA={fecha} RUT={rut} FICHA={ficha} ORIGEN={orig} CONV={conv}')
wb.close()
