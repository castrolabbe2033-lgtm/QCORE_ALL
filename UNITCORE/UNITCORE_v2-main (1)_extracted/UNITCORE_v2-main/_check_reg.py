import openpyxl
wb = openpyxl.load_workbook(r'data\regulatorio.xlsx', read_only=True, data_only=True)
for n in wb.sheetnames:
    print(f'Sheet: {n}')
ws = wb[wb.sheetnames[0]]
rows = list(ws.iter_rows(values_only=True))
headers = [str(h or '') for h in rows[2]]
print(f'Headers (row 3): {headers}')
for r in rows[3:8]:
    d = dict(zip(headers, r))
    print(f"  Estudio={d.get('Estudio','')!r}  Status={d.get('Status','')!r}")
statuses = set()
estudios_by_status = {}
for r in rows[3:]:
    d = dict(zip(headers, r))
    est = str(d.get('Estudio', '') or '').strip()
    s = str(d.get('Status', '') or '').strip()
    if s:
        statuses.add(s)
    if s not in estudios_by_status:
        estudios_by_status[s] = []
    if est:
        estudios_by_status[s].append(est)
print(f'Unique statuses: {sorted(statuses)}')
for st, ests in sorted(estudios_by_status.items()):
    print(f'\nStatus "{st}": {len(ests)} estudios')
    for e in ests:
        print(f'  - {e}')
wb.close()
