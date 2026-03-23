"""Debug: trace the exact logic for a specific folio/pedido through the SICI export pipeline."""
import openpyxl
import os
import sys

# Find the SICI filtered output in data/
# First let's check what the export generates
sys.path.insert(0, '.')
from process_data import process_all

# Instead, let's just directly check the SICI filtered Excel output
sici_beta_path = 'data/sici_filtradobeta.xlsx'
if not os.path.exists(sici_beta_path):
    print(f'{sici_beta_path} not found')
    sys.exit(1)

wb = openpyxl.load_workbook(sici_beta_path, read_only=True, data_only=True)
ws = wb.active
headers = [c.value for c in next(ws.iter_rows(min_row=1, max_row=1))]
print('SICI Filtrado Headers:')
for i, h in enumerate(headers):
    print(f'  [{i}] {h}')

# Find key columns
def find_col(name):
    for i, h in enumerate(headers):
        if str(h or '').strip().upper() == name.upper():
            return i
    return None

pedido_idx = find_col('PEDIDO_SAP')
status_sap_idx = find_col('STATUS_SAP')
status_fac_idx = find_col('STATUS_FAC')
resumen_idx = find_col('RESUMEN')
origen_idx = find_col('ORIGEN')
sae_idx = find_col('SAE')
nfac_idx = find_col('N° FACTURA')

print(f'\nKey column indices:')
print(f'  PEDIDO_SAP={pedido_idx}, STATUS_SAP={status_sap_idx}, STATUS_FAC={status_fac_idx}')
print(f'  RESUMEN={resumen_idx}, ORIGEN={origen_idx}, SAE={sae_idx}, N_FACTURA={nfac_idx}')

# Search for pedido 6596361A
print(f'\n--- Searching for 6596361 ---')
for row_num, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
    ped = str(row[pedido_idx] or '').strip() if pedido_idx is not None else ''
    if '6596361' in ped:
        print(f'Row {row_num}:')
        print(f'  PEDIDO_SAP = {ped}')
        print(f'  ORIGEN     = {row[origen_idx] if origen_idx is not None else "N/A"}')
        print(f'  STATUS_SAP = {row[status_sap_idx] if status_sap_idx is not None else "N/A"}')
        print(f'  SAE        = {row[sae_idx] if sae_idx is not None else "N/A"}')
        print(f'  STATUS_FAC = {row[status_fac_idx] if status_fac_idx is not None else "N/A"}')
        print(f'  N_FACTURA  = {row[nfac_idx] if nfac_idx is not None else "N/A"}')
        print(f'  RESUMEN    = {row[resumen_idx] if resumen_idx is not None else "N/A"}')
        # Print all columns for this row
        print(f'  ALL VALUES:')
        for i, h in enumerate(headers):
            print(f'    {h} = {row[i]}')
        print()

wb.close()
