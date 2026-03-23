import openpyxl
wb = openpyxl.load_workbook('data/budget/Budget_5684-004_10-03-26_6.xlsx', data_only=True)
ws = wb[wb.sheetnames[0]]
print('All Site Cost rows:')
for r in range(2, ws.max_row+1):
    t = str(ws.cell(r,1).value or '').strip().upper()
    proc = str(ws.cell(r,4).value or '').strip()
    cost_val = ws.cell(r,54).value  # Cost column (1-based col 54)
    if t == 'SITE COST':
        print(f'  Row {r}: "{proc}" cost={cost_val}')
