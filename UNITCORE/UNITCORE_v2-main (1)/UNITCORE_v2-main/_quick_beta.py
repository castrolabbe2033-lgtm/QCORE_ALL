"""Quick: just read beta file stats."""
import openpyxl
wb = openpyxl.load_workbook('data/sici_filtradobeta.xlsx', read_only=True, data_only=True)
ws = wb[wb.sheetnames[0]]
it = ws.iter_rows(values_only=True)
h = next(it, None)
headers = [str(x or '').strip() for x in h]
rows = list(it)
print(f"Sheet: {wb.sheetnames[0]}")
print(f"Rows: {len(rows)}")
print(f"Headers: {headers}")

# Unique studies
study_idx = None
for i, hd in enumerate(headers):
    if 'convenio' in hd.lower() or 'estudio' in hd.lower():
        study_idx = i
        break

if study_idx is not None:
    studies = {}
    for r in rows:
        s = str(r[study_idx] or '').strip()
        if s:
            studies[s] = studies.get(s, 0) + 1
    print(f"\nStudies ({len(studies)}):")
    for name, cnt in sorted(studies.items(), key=lambda x:-x[1]):
        print(f"  {name}: {cnt}")

wb.close()
