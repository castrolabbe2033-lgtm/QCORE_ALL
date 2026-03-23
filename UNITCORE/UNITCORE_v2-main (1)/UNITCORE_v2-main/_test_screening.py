import process_data
d = process_data.process_all()
for s in d['studies']:
    prests = [p for p in s['prestaciones'] if p.get('screening')]
    if prests:
        print(f"{s['name']}: {len(prests)} con screening. Ej: {prests[0]['screening']}")
    else:
        total = len(s['prestaciones'])
        print(f"{s['name']}: 0/{total} con screening")
