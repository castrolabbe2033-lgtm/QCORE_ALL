"""Quick check: usar sici_filtradobeta.xlsx para ver totales NETO vs TOTAL y RESUMEN."""
import openpyxl
import sys

fname = r"c:\Users\jorge.castros\Documents\Clinical_Finance_Dashboard\data\sici_filtradobeta.xlsx"
wb = openpyxl.load_workbook(fname, data_only=True, read_only=True)
ws = wb[wb.sheetnames[0]]

headers = []
for row in ws.iter_rows(min_row=1, max_row=1, values_only=True):
    headers = list(row)
    break

print(f"Headers: {headers}", flush=True)

# Find column indices
def find_col(name):
    for i, h in enumerate(headers):
        if h and str(h).upper().strip() == name.upper():
            return i
    return None

total_idx = find_col('TOTAL')
neto_idx = find_col('NETO')
origen_idx = find_col('ORIGEN')
estado_idx = find_col('estado')
estado_folio_idx = find_col('ESTADO_FOLIO')

print(f"TOTAL col: {total_idx}", flush=True)
print(f"NETO col: {neto_idx}", flush=True)
print(f"ORIGEN col: {origen_idx}", flush=True)
print(f"estado col: {estado_idx}", flush=True)
print(f"ESTADO_FOLIO col: {estado_folio_idx}", flush=True)

# Sum TOTAL and NETO by ORIGEN
by_origen_total = {}
by_origen_neto = {}
by_origen_count = {}
grand_total = 0
grand_neto = 0
row_count = 0

# Also check estado values
estados = {}

for row in ws.iter_rows(min_row=2, values_only=True):
    if not any(v is not None for v in row[:5]):
        continue
    row_count += 1
    
    total_val = 0
    neto_val = 0
    try:
        if total_idx is not None and row[total_idx] is not None:
            total_val = float(row[total_idx])
    except:
        pass
    try:
        if neto_idx is not None and row[neto_idx] is not None:
            neto_val = float(row[neto_idx])
    except:
        pass
    
    origen = str(row[origen_idx]).strip() if origen_idx is not None and row[origen_idx] else 'VACIO'
    estado = str(row[estado_idx]).strip() if estado_idx is not None and row[estado_idx] else 'VACIO'
    
    by_origen_total[origen] = by_origen_total.get(origen, 0) + total_val
    by_origen_neto[origen] = by_origen_neto.get(origen, 0) + neto_val
    by_origen_count[origen] = by_origen_count.get(origen, 0) + 1
    estados[estado] = estados.get(estado, 0) + 1
    grand_total += total_val
    grand_neto += neto_val

print(f"\nTotal rows: {row_count}", flush=True)
print(f"Grand TOTAL: ${grand_total:,.0f}", flush=True)
print(f"Grand NETO:  ${grand_neto:,.0f}", flush=True)

print(f"\nBy ORIGEN (TOTAL / NETO / count):", flush=True)
for o in sorted(by_origen_total.keys()):
    print(f"  {o}: ${by_origen_total[o]:,.0f} / ${by_origen_neto[o]:,.0f} / {by_origen_count[o]}", flush=True)

print(f"\nEstados únicos:", flush=True)
for e, c in sorted(estados.items(), key=lambda x: -x[1]):
    print(f"  {e}: {c}", flush=True)

wb.close()
print("\nDone.", flush=True)
