from process_data import process_all

def to_num(v):
    try:
        if v is None:
            return 0.0
        s = str(v).strip().replace('.', '').replace(',', '.')
        return float(s)
    except Exception:
        try:
            return float(v or 0)
        except Exception:
            return 0.0

res = process_all()
print('ok=', res.get('ok'))

cards = {'Cobrado':0.0,'Pendiente':0.0,'Castigar':0.0}
counts = {'Cobrado':0,'Pendiente':0,'Castigar':0}
for s in (res.get('dashboardData') or {}).get('studies', []):
    for p in s.get('prestaciones', []):
        if str(p.get('status_fac','')).upper() == 'NO_SAP':
            continue
        r = p.get('resumen')
        if r in cards:
            cards[r] += float(p.get('total') or p.get('amount') or 0)
            counts[r] += 1

print('dashboard resumen totals:', {k:int(v) for k,v in cards.items()}, counts)

exp = {'Cobrado':0.0,'Pendiente':0.0,'Castigar':0.0}
ec = {'Cobrado':0,'Pendiente':0,'Castigar':0}
for row in res.get('siciFiltered', []):
    r = row.get('RESUMEN')
    if r in exp:
        exp[r] += to_num(row.get('TOTAL'))
        ec[r] += 1

print('export RESUMEN/TOTAL:', {k:int(v) for k,v in exp.items()}, ec)

for line in (res.get('report') or []):
    if 'SICI columna AMOUNT' in line or 'SICI columna TOTAL' in line or 'SICI filtrado para descarga' in line:
        print(line)
