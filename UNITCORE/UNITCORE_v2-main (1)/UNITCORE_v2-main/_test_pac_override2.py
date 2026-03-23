import process_data
r = process_data.process_all()
print("=== REPORT ===")
for l in r['report']:
    print(l)
# Check protocolos structure
protos = r.get('protocolos', [])
print(f"\nprotocolos count: {len(protos)}")
if protos:
    p0 = protos[0]
    print(f"First proto keys: {list(p0.keys()) if isinstance(p0, dict) else type(p0)}")
    if isinstance(p0, dict) and 'prestaciones' in p0:
        total = sum(len(p.get('prestaciones',[])) for p in protos)
        print(f"Total prestaciones across protos: {total}")
        for p in protos:
            print(f"  {p.get('nombre','?')}: {len(p.get('prestaciones',[]))} prestaciones")
