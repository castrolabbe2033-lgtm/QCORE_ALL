import json
d = json.load(open('data/result.json', 'r', encoding='utf-8'))
s = d.get('saeStats', {})
print('totalFolios:', s.get('totalFolios'))
print('totalCost:', s.get('totalCost'))
print('studies:', len(s.get('byStudy', [])))
for r in s.get('byStudy', []):
    print(f"  {r['study']}: folios={r['folios']}, cost={r['cost']}, cobrado={r.get('cobrado',0)}, pendiente={r.get('pendiente',0)}")
