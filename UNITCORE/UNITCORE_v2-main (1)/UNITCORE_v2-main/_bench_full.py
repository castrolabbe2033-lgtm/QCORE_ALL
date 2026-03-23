import time
t0 = time.perf_counter()
from process_data import process_all
result = process_all()
t1 = time.perf_counter()
print(f"Total process_all: {t1-t0:.1f}s")
ok = result.get("ok")
print(f"OK: {ok}")
dd = result.get("dashboardData")
if dd:
    studies = dd["studies"]
    print(f"Studies: {len(studies)}")
    total_p = sum(len(s["prestaciones"]) for s in studies)
    print(f"Total prestaciones: {total_p}")
sici_rows = result.get("siciFiltered", [])
print(f"SICI export rows: {len(sici_rows)}")
for line in result.get("report", [])[:20]:
    print(f"  {line}")
