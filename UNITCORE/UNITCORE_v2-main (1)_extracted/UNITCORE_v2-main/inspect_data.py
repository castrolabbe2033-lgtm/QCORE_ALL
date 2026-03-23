import openpyxl
wb = openpyxl.load_workbook('data/pacientes.xlsx', read_only=True, data_only=True)
ws = wb['Consolidado']
rows = list(ws.iter_rows(values_only=True))
headers = rows[0]
data = rows[1:]
print(f'Total data rows (excluding header): {len(data)}')
print()

for col_idx in [0, 4, 9]:
    vals = set(r[col_idx] for r in data if r[col_idx] is not None)
    print(f'Distinct values for "{headers[col_idx]}" ({len(vals)}):')
    for v in sorted(vals):
        print(f'  - {v}')
    print()

vals = set(r[1] for r in data if r[1] is not None)
print(f'Distinct Protocolos ({len(vals)}):')
for v in sorted(vals):
    print(f'  - {v}')
wb.close()
