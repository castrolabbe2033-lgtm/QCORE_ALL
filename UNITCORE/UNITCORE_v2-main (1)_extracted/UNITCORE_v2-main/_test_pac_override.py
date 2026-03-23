import process_data
r = process_data.process_all()
for l in r['report']:
    if any(k in l for k in ['Mapeo', 'Pacientes activos', 'SICI filtradas', 'RUTs activos', 'protocolos únicos']):
        print(l)
# Show per-study counts
protos = r.get('protocolos', [])
from collections import Counter
c = Counter(p.get('Estudio','?') for p in protos)
print(f"\nTotal SICI rows: {len(protos)}")
for name, cnt in c.most_common():
    print(f"  {name}: {cnt}")
