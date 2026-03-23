import openpyxl
import os, re, json

# Run process_data and check what N_SCREENING values we get for MK5684-004 rows
# But that would be slow. Instead, let me check if any RUT from SICI rows for MK5684-004
# maps to screening 30300005 in pacientes

# Step 1: Get all RUTs from pacientes with their screenings
wb_pac = openpyxl.load_workbook('data/pacientes.xlsx', data_only=True, read_only=True)
ws_pac = wb_pac.active
pac_headers = [str(c.value or '').strip() for c in next(ws_pac.iter_rows(min_row=1, max_row=1))]
rut_to_scr = {}
scr_to_rut = {}
for row in ws_pac.iter_rows(min_row=2, max_row=5000, values_only=True):
    rut = str(row[3] or '').strip()
    scr = str(row[6] or '').strip()
    prot = str(row[1] or '').strip()
    if rut and scr:
        rut_norm = re.sub(r'[^0-9Kk]', '', rut).upper()
        rut_to_scr[rut_norm] = (scr, prot)
        scr_to_rut[scr.lstrip('0').upper()] = rut_norm
wb_pac.close()

print(f'Pacientes: {len(rut_to_scr)} RUT→SCR mappings')
print(f'Screening 30300005 → RUT: {scr_to_rut.get("30300005", "NOT FOUND")}')

# Step 2: Get unique RUTs from SICI for MK5684-004
wb_sici = openpyxl.load_workbook('data/sici.xlsx', data_only=True, read_only=True)
ws_sici = wb_sici.active
sici_headers = [str(c.value or '').strip() for c in next(ws_sici.iter_rows(min_row=1, max_row=1))]
conv_idx = next((i for i, h in enumerate(sici_headers) if 'CONVENIO' in h.upper()), None)
rut_idx = next((i for i, h in enumerate(sici_headers) if 'RUT' in h.upper()), None)
ficha_idx = next((i for i, h in enumerate(sici_headers) if 'FICHA' in h.upper()), None)

mk5684_ruts = set()
mk5684_fichas = set()
for row in ws_sici.iter_rows(min_row=2, values_only=True):
    conv = str(row[conv_idx] or '').strip() if conv_idx is not None and conv_idx < len(row) else ''
    if 'MK5684-004' in conv or '200593' in conv:
        rut = str(row[rut_idx] or '').strip() if rut_idx is not None and rut_idx < len(row) else ''
        ficha = str(row[ficha_idx] or '').strip() if ficha_idx is not None and ficha_idx < len(row) else ''
        if rut:
            rut_norm = re.sub(r'[^0-9Kk]', '', rut).upper()
            mk5684_ruts.add(rut_norm)
        if ficha:
            mk5684_fichas.add(ficha)
wb_sici.close()

print(f'\nMK5684-004 SICI: {len(mk5684_ruts)} unique RUTs, {len(mk5684_fichas)} unique FICHAs')
print('RUTs:', sorted(mk5684_ruts))
print('FICHAs:', sorted(mk5684_fichas))

# Check which SICI RUTs match pacientes
print('\n--- RUT → Screening mapping for MK5684-004 SICI patients ---')
for rut in sorted(mk5684_ruts):
    if rut in rut_to_scr:
        scr, prot = rut_to_scr[rut]
        print(f'  RUT {rut} → SCR={scr} PROT={prot}')
    else:
        print(f'  RUT {rut} → NOT IN PACIENTES')
