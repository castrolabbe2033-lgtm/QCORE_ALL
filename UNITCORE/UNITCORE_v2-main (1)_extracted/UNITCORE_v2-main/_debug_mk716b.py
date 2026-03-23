"""Quick check: how SICI study column looks for MK3475-716 rows."""
import sys, os
sys.path.insert(0, os.getcwd())
from process_data import read_xlsx, pick_column, COLUMN_CANDIDATES, val_str, _norm_study_name

print("Reading SICI...")
sici_rows, sici_headers, sici_sheet = read_xlsx('sici')
print(f"SICI total: {len(sici_rows):,} rows")

study_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
print(f"Study column: {study_key}")

# Scan for anything with mk3475 or 716
count_mk3475 = 0
count_716 = 0
count_mk3475_716 = 0
study_names_716 = {}
for row in sici_rows:
    sv = val_str(row, study_key).lower() if study_key else ''
    if 'mk3475' in sv or 'mk-3475' in sv or '3475' in sv:
        count_mk3475 += 1
        if '716' in sv:
            count_mk3475_716 += 1
            orig = val_str(row, study_key)
            study_names_716[orig] = study_names_716.get(orig, 0) + 1
    elif '716' in sv:
        count_716 += 1

print(f"\nRows containing '3475': {count_mk3475}")
print(f"Rows containing '3475' + '716': {count_mk3475_716}")
print(f"Rows containing '716' but NOT '3475': {count_716}")
print(f"\nStudy name variations for MK3475-716:")
for name, cnt in sorted(study_names_716.items(), key=lambda x:-x[1]):
    print(f"  '{name}' -> {cnt} rows")

# Also check: what are ALL unique study names that contain 'mk' (top 30)?
print("\nAll unique study names containing 'mk' (sorted by count):")
mk_studies = {}
for row in sici_rows:
    sv = val_str(row, study_key) if study_key else ''
    if sv and 'mk' in sv.lower():
        mk_studies[sv] = mk_studies.get(sv, 0) + 1
for name, cnt in sorted(mk_studies.items(), key=lambda x:-x[1])[:30]:
    print(f"  '{name}' -> {cnt} rows")
