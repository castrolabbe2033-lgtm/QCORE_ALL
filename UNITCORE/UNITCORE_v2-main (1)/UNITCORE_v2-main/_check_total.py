"""Quick check: count total prestaciones after RUT correction."""
from process_data import process_all
r = process_all()
dd = r.get('dashboardData') or {}
studies = dd.get('studies', [])
total = sum(len(s.get('prestaciones', [])) for s in studies)
print(f"Estudios: {len(studies)}")
print(f"Total prestaciones: {total}")
# Check MK5684-004 specifically
for s in studies:
    if 'MK5684' in s.get('name',''):
        pcount = len(s.get('prestaciones', []))
        print(f"  {s['name']}: {pcount} prestaciones")
