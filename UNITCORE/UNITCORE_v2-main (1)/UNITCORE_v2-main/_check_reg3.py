import openpyxl, re, sys
sys.path.insert(0, '.')
from process_data import _norm_study_name, _study_name_matches, ACTIVE_PROTOCOLS, val_str

# Reproduce _is_active logic
active_norms_map = {}
for p in ACTIVE_PROTOCOLS:
    active_norms_map[_norm_study_name(p)] = p
active_norms = set(active_norms_map.keys())

def _is_active(raw):
    return any(_study_name_matches(raw, an) for an in active_norms)

wb = openpyxl.load_workbook('data/regulatorio.xlsx', read_only=True, data_only=True)
ws = wb['Base de Datos']
it = ws.iter_rows(values_only=True)
header_row = next(it, None)
for _attempt in range(10):
    cleaned = [str(h).strip().lower() for h in header_row if h is not None and str(h).strip()]
    if any('estudio' in c for c in cleaned) and len(cleaned) >= 5:
        break
    header_row = next(it, None)
headers = [str(h or f'col_{i}').strip() for i, h in enumerate(header_row)]
estudio_key = next((k for k in headers if k.strip().lower() == 'estudio'), None)

rows = [dict(zip(headers, r)) for r in it]
print(f"Total rows: {len(rows)}")

matched = []
for r in rows:
    est = val_str(r, estudio_key)
    if est and _is_active(est):
        matched.append(est)

print(f"\nMatched {len(matched)} rows:")
for m in matched:
    print(f"  - '{m}'")
wb.close()
