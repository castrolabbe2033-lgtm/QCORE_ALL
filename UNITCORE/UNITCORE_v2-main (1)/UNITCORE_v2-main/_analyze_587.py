import openpyxl

wb = openpyxl.load_workbook(r'data/budget/MK3475-587.xlsx', data_only=True)
print('Sheets:', wb.sheetnames)
ws = wb[wb.sheetnames[0]]
print(f'Sheet: {ws.title}, rows={ws.max_row}, cols={ws.max_column}')
print()

for r in range(1, min(ws.max_row + 1, 80)):
    vals = []
    for c in range(1, min(ws.max_column + 1, 25)):
        v = ws.cell(r, c).value
        if v is not None:
            vals.append(f'C{c}={repr(v)}')
    if vals:
        sep = '  |  '
        print(f'Row {r}: {sep.join(vals)}')
    else:
        print(f'Row {r}: (empty)')
