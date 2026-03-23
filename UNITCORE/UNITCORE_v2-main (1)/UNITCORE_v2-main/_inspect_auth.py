import openpyxl
wb = openpyxl.load_workbook(r'C:\Users\jorge.castros\Downloads\Autorización de Pago FALP MK 3475-716 19022026.xlsx', data_only=True)
print('Sheets:', wb.sheetnames)
ws = wb.active
print(f'Active sheet: {ws.title}, rows={ws.max_row}, cols={ws.max_column}')
print()
for r in range(1, min(ws.max_row+1, 30)):
    vals = []
    for c in range(1, ws.max_column+1):
        v = ws.cell(r, c).value
        if v is not None:
            vals.append(f'C{c}={repr(v)}')
    if vals:
        sep = '  |  '
        print(f'R{r}: {sep.join(vals)}')
