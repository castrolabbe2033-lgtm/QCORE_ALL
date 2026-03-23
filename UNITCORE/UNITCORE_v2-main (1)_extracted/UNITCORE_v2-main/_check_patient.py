import openpyxl
import os

# Find SICI rows for patient 30300005 (by FICHA) or by RUT
# We need to first find the RUT for screening 30300005 from pacientes file
pac_files = [f for f in os.listdir('data') if 'paciente' in f.lower() and f.endswith('.xlsx')]
print('Pacientes files:', pac_files)

target_scr = '30300005'
target_rut = None

for fname in pac_files:
    path = os.path.join('data', fname)
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    ws = wb.active
    headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
    print(f'\n=== Pacientes: {fname} ===')
    print('Headers:', headers[:15])
    scr_idx = next((i for i, h in enumerate(headers) if 'SCREENING' in h.upper() or 'FICHA' in h.upper()), None)
    rut_idx = next((i for i, h in enumerate(headers) if 'RUT' in h.upper()), None)
    prot_idx = next((i for i, h in enumerate(headers) if 'PROTOCOLO' in h.upper() or 'ESTUDIO' in h.upper()), None)
    print(f'  SCR idx={scr_idx}, RUT idx={rut_idx}, PROT idx={prot_idx}')
    for row in ws.iter_rows(min_row=2, max_row=5000, values_only=True):
        if scr_idx is not None and scr_idx < len(row):
            sv = str(row[scr_idx] or '').strip().lstrip('0')
            if sv == target_scr or sv == target_scr.lstrip('0'):
                rv = str(row[rut_idx]).strip() if rut_idx is not None and rut_idx < len(row) else '?'
                pv = str(row[prot_idx]).strip() if prot_idx is not None and prot_idx < len(row) else '?'
                print(f'  FOUND: Screening={sv} RUT={rv} Protocol={pv}')
                target_rut = rv
    wb.close()

if not target_rut:
    print('\nRUT not found for screening 30300005. Trying FICHA search in SICI...')

# Now search SICI for this patient
print(f'\n=== Searching SICI for RUT={target_rut} or FICHA containing 30300005 ===')
wb = openpyxl.load_workbook('data/sici.xlsx', data_only=True, read_only=True)
ws = wb.active
headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
ficha_idx = next((i for i, h in enumerate(headers) if 'FICHA' in h.upper()), None)
rut_idx = next((i for i, h in enumerate(headers) if 'RUT' in h.upper()), None)
fecha_idx = next((i for i, h in enumerate(headers) if h.upper() == 'FECHA'), None)
conv_idx = next((i for i, h in enumerate(headers) if 'CONVENIO' in h.upper()), None)
origen_idx = next((i for i, h in enumerate(headers) if 'ORIGEN' in h.upper()), None)
folio_idx = next((i for i, h in enumerate(headers) if headers[i].lower() == 'folio'), None)
trans_idx = next((i for i, h in enumerate(headers) if 'TRANSACCION' in h.upper()), None)

# Normalize target RUT
import re
def norm_rut(r):
    s = str(r or '').strip().upper()
    s = re.sub(r'[^0-9K]', '', s)
    return s

target_rut_norm = norm_rut(target_rut) if target_rut else ''
found = 0
# Search for rows matching this patient in MK5684 study
for row in ws.iter_rows(min_row=2, values_only=True):
    rut_val = norm_rut(row[rut_idx]) if rut_idx is not None and rut_idx < len(row) else ''
    ficha_val = str(row[ficha_idx] or '').strip() if ficha_idx is not None and ficha_idx < len(row) else ''
    conv_val = str(row[conv_idx] or '').strip() if conv_idx is not None and conv_idx < len(row) else ''
    
    match = False
    if target_rut_norm and rut_val == target_rut_norm:
        match = True
    elif '30300005' in ficha_val:
        match = True
    
    if match and '5684' in conv_val:
        fecha = row[fecha_idx] if fecha_idx is not None and fecha_idx < len(row) else '?'
        orig = str(row[origen_idx] or '').strip() if origen_idx is not None and origen_idx < len(row) else '?'
        folio = str(row[folio_idx] or '').strip() if folio_idx is not None and folio_idx < len(row) else '?'
        trans = str(row[trans_idx] or '').strip() if trans_idx is not None and trans_idx < len(row) else '?'
        found += 1
        if found <= 15:
            print(f'  SICI: FECHA={fecha} ORIGEN={orig} FICHA={ficha_val} RUT={rut_val} folio={folio} TRANS={trans} CONV={conv_val}')
print(f'Total SICI matches for patient: {found}')
wb.close()
