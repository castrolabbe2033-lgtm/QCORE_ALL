"""Quick: count SICI MK716 rows per RUT."""
import sys, os
sys.path.insert(0, os.getcwd())
from process_data import read_xlsx, pick_column, COLUMN_CANDIDATES, val_str, normalize_rut, parse_money

sici_rows, sici_headers, _ = read_xlsx('sici')
study_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
rut_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientRut'])
folio_key = pick_column(sici_headers, COLUMN_CANDIDATES['folio'])
desc_key = pick_column(sici_headers, COLUMN_CANDIDATES['desc'])
amount_key = pick_column(sici_headers, COLUMN_CANDIDATES['amount'])

rut_counts = {}
for row in sici_rows:
    sv = val_str(row, study_key)
    if not sv or not ('3475' in sv.lower() and '716' in sv):
        continue
    folio = val_str(row, folio_key)
    desc = val_str(row, desc_key)
    amt = parse_money(row.get(amount_key))
    if not folio or not desc or amt is None:
        continue
    rut = normalize_rut(val_str(row, rut_key))
    rut_counts[rut] = rut_counts.get(rut, 0) + 1

for rut, cnt in sorted(rut_counts.items(), key=lambda x: -x[1]):
    print(f"  {rut}: {cnt} valid rows")

# Check: normalize_rut behavior
print("\nnormalize_rut tests:")
print(f"  '13.397.136-k' -> '{normalize_rut('13.397.136-k')}'")
print(f"  '13397136-K'   -> '{normalize_rut('13397136-K')}'")
print(f"  Match? {normalize_rut('13.397.136-k') == normalize_rut('13397136-K')}")
print(f"  With upper: {normalize_rut('13.397.136-k').upper() == normalize_rut('13397136-K').upper()}")
