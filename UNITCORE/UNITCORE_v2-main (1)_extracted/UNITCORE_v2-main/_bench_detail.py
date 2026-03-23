import time
t0 = time.perf_counter()

# Simulate what process_all does, with timing per section
from process_data import read_xlsx, process_all, pick_column, COLUMN_CANDIDATES, val_str, normalize_rut, SICI_RUT_CORRECTIONS

# Time file reading
t_read0 = time.perf_counter()
pac_rows, pac_headers, pac_sheet = read_xlsx('pacientes')
sici_rows, sici_headers, sici_sheet = read_xlsx('sici')
sap_rows, sap_headers, sap_sheet = read_xlsx('sap')
t_read1 = time.perf_counter()
print(f"File reading: {t_read1-t_read0:.1f}s")

# Time RUT filtering
sici_rut_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientRut'])
active_ruts = set()  # simulate with empty for timing the loop itself
t_loop0 = time.perf_counter()
count = 0
for row in sici_rows:
    rut = normalize_rut(val_str(row, sici_rut_key)) if sici_rut_key else ''
    rut = SICI_RUT_CORRECTIONS.get(rut, rut)
    count += 1
t_loop1 = time.perf_counter()
print(f"RUT extraction loop (723K rows): {t_loop1-t_loop0:.1f}s, checked {count}")

# Now time full process_all with cache
t_full0 = time.perf_counter()
result = process_all()
t_full1 = time.perf_counter()
print(f"Full process_all: {t_full1-t_full0:.1f}s")
