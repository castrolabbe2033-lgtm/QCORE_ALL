"""Quick check: verify pedido 6596361A now has RESUMEN=Pendiente after the fix."""
import sys, json
sys.path.insert(0, '.')
from process_data import process_all

result = process_all(active_study_names=[], year_from=None, year_to=None)
sici = result.get('siciFiltered', [])
print(f'Total siciFiltered rows: {len(sici)}')

for row in sici:
    ped = str(row.get('PEDIDO_SAP', '')).strip()
    if '6596361' in ped:
        print(f'\nFound pedido {ped}:')
        for k in ['ORIGEN', 'STATUS_SAP', 'SAE', 'STATUS_FAC', 'RESUMEN', 'N° FACTURA']:
            print(f'  {k} = {row.get(k, "N/A")}')
        break
else:
    print('Pedido 6596361 NOT found in siciFiltered')
    # Check a sample of CAJA rows with Pendiente SAP
    caja_pend = [r for r in sici if r.get('ORIGEN','').upper() == 'CAJA' and r.get('STATUS_SAP','').strip() == 'Pendiente']
    print(f'\nCAJA rows with STATUS_SAP=Pendiente: {len(caja_pend)}')
    if caja_pend:
        r = caja_pend[0]
        print('Sample:')
        for k in ['PEDIDO_SAP', 'ORIGEN', 'STATUS_SAP', 'SAE', 'STATUS_FAC', 'RESUMEN']:
            print(f'  {k} = {r.get(k, "N/A")}')
