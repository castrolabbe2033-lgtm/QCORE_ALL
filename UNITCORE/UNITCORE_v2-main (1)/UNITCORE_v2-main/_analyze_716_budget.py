import xlrd

wb = xlrd.open_workbook(r'data/contratos/MK3475-716.xls')
print('Sheets:', wb.sheet_names())

# Check COSTS sheet (index 1)
ws = wb.sheet_by_name('COSTS')
print(f'\nSheet: {ws.name}, rows={ws.nrows}, cols={ws.ncols}')
print()

for r in range(0, min(ws.nrows, 40)):
    vals = []
    for c in range(0, min(ws.ncols, 25)):
        v = ws.cell_value(r, c)
        if v is not None and v != '':
            vals.append(f'C{c+1}={repr(v)}')
    sep = '  |  '
    if vals:
        print(f'Row {r+1}: {sep.join(vals)}')
    else:
        print(f'Row {r+1}: (empty)')

# Also check Part 2 sheet
ws2 = wb.sheet_by_name('Part 2')
print(f'\n\nSheet: {ws2.name}, rows={ws2.nrows}, cols={ws2.ncols}')
for r in range(0, min(ws2.nrows, 40)):
    vals = []
    for c in range(0, min(ws2.ncols, 25)):
        v = ws2.cell_value(r, c)
        if v is not None and v != '':
            vals.append(f'C{c+1}={repr(v)}')
    sep = '  |  '
    if vals:
        print(f'Row {r+1}: {sep.join(vals)}')
    else:
        print(f'Row {r+1}: (empty)')

# Also check site costs from sheet 1
ws1 = wb.sheet_by_index(0)
print(f'\n\nSheet: {ws1.name} ROWS 60-141')
for r in range(59, min(ws1.nrows, 141)):
    vals = []
    for c in range(0, min(ws1.ncols, 25)):
        v = ws1.cell_value(r, c)
        if v is not None and v != '':
            vals.append(f'C{c+1}={repr(v)}')
    sep = '  |  '
    if vals:
        print(f'Row {r+1}: {sep.join(vals)}')
    else:
        print(f'Row {r+1}: (empty)')
