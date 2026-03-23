import time
from python_calamine import CalamineWorkbook

t0 = time.perf_counter()
wb = CalamineWorkbook.from_path('data/sici.xlsx')
sheets = wb.sheet_names
print(f'Open: {time.perf_counter()-t0:.1f}s, sheets: {sheets[:3]}')

target = next((n for n in sheets if 'consulta' in n.lower()), sheets[0])
print(f'Target sheet: {target}')

t1 = time.perf_counter()
data = wb.get_sheet_by_name(target).to_python()
t2 = time.perf_counter()
print(f'Read {len(data)} rows in {t2-t1:.1f}s')
print(f'Total calamine: {t2-t0:.1f}s')
if data:
    print(f'Headers (first 5): {data[0][:5]}')
    print(f'Sample row: {data[1][:5]}')
