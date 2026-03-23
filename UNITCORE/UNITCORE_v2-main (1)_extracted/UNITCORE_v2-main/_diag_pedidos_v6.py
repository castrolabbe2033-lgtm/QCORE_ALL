"""Diagnostic v6: search ALL SAP columns for the 18 missing pedidos"""
import sys
sys.path.insert(0, '.')
from python_calamine import CalamineWorkbook

target_nums = {
    '7375020','7377055','7377056','7377058','7378613',
    '7384610','7384611','7384613','7385939',
    '7385940','7385941','7385942','7388281','7388282',
    '7392025','7392027','7392028','7394175'
}

# --- SAP ---
wb = CalamineWorkbook.from_path('data/sap.xlsx')
sheet = wb.get_sheet_by_name('SAP Document Export')
rows = sheet.to_python(skip_empty_area=True)
headers = rows[0]
data = rows[1:]
print(f'SAP headers ({len(headers)}):')
for i, h in enumerate(headers):
    print(f'  [{i}] {h}')

# Search ALL columns for any of the 18 missing pedidos
print(f'\nSearching {len(data)} SAP rows across ALL {len(headers)} columns...')
found = {}
for ri, row in enumerate(data):
    for ci, cell in enumerate(row):
        cs = str(cell or '').strip().replace('A','').replace('a','')
        try:
            if cs and cs in target_nums:
                key = cs + 'A'
                if key not in found:
                    found[key] = []
                found[key].append({'row': ri, 'col': ci, 'col_name': str(headers[ci]), 'cell_val': str(cell)})
        except:
            pass

print(f'Found in SAP: {len(found)} unique pedidos')
for ped in sorted(found.keys()):
    locs = found[ped][:3]
    for loc in locs:
        print(f'  {ped}: row={loc["row"]} col={loc["col"]} ({loc["col_name"]}) val="{loc["cell_val"]}"')

# --- Also check SICI with broader search ---
print(f'\n=== BROADER SICI SEARCH ===')
wb2 = CalamineWorkbook.from_path('data/sici.xlsx')
sici_sheet = wb2.get_sheet_by_name('Consulta1')
sici_rows = sici_sheet.to_python(skip_empty_area=True)
sici_headers = sici_rows[0]
sici_data = sici_rows[1:]

# Search ALL SICI columns for any target number
found_sici = {}
for ri, row in enumerate(sici_data):
    for ci, cell in enumerate(row):
        cs = str(cell or '').strip()
        try:
            cv = str(int(float(cs))) if cs else ''
        except:
            cv = cs
        if cv in target_nums:
            key = cv + 'A'
            if key not in found_sici:
                found_sici[key] = {'row': ri, 'col': ci, 'col_name': str(sici_headers[ci])}

print(f'Found in SICI (any column): {len(found_sici)} unique pedidos')
for ped in sorted(found_sici.keys()):
    d = found_sici[ped]
    print(f'  {ped}: row={d["row"]} col={d["col"]} ({d["col_name"]})')
