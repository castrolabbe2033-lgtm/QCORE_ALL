import openpyxl

wb = openpyxl.load_workbook('data/sici.xlsx', data_only=True)

print('=== SHEET NAMES ===')
for s in wb.sheetnames:
    print(f'  {s}')

# Find best match for 'Consulta1'
target = None
for s in wb.sheetnames:
    if 'consulta1' in s.lower().replace(' ', ''):
        target = s
        break
if not target:
    for s in wb.sheetnames:
        if 'consulta' in s.lower():
            target = s
            break
if not target:
    target = wb.sheetnames[0]

print(f'\n=== INSPECTING SHEET: "{target}" ===')
ws = wb[target]
print(f'Total rows: {ws.max_row}')
print(f'Total columns: {ws.max_column}')

headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
print('\n--- HEADERS (row 1) ---')
for i, h in enumerate(headers, 1):
    print(f'  Col {i}: {h}')

print('\n--- SAMPLE ROWS 2-4 (first 20 cols) ---')
max_col = min(20, ws.max_column)
for r in range(2, min(5, ws.max_row + 1)):
    vals = [ws.cell(row=r, column=c).value for c in range(1, max_col + 1)]
    print(f'  Row {r}: {vals}')

# Check for keyword columns
keywords = ['RUT', 'PACIENTE', 'FOLIO', 'ESTUDIO', 'ORIGEN', 'FECHA', 'PRESTACION', 'MONTO']
print('\n--- KEYWORD COLUMN MATCHES ---')
for i, h in enumerate(headers, 1):
    if h:
        h_upper = str(h).upper()
        for kw in keywords:
            if kw in h_upper:
                print(f'  Col {i}: "{h}" matches keyword "{kw}"')
                break

wb.close()
print('\nDone.')
