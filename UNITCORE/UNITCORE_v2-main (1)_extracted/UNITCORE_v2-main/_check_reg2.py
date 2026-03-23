import openpyxl
wb = openpyxl.load_workbook('data/regulatorio.xlsx', read_only=True, data_only=True)
print("Sheets:", wb.sheetnames)
# Check if "Regulatorio" sheet exists now
for sn in wb.sheetnames:
    if 'regulat' in sn.lower():
        ws = wb[sn]
        rows = list(ws.iter_rows(values_only=True))
        print(f"\nSheet '{sn}': {len(rows)} total rows")
        for i, r in enumerate(rows[:20]):
            vals = [str(c)[:40] if c else '' for c in (r[:4] if r else [])]
            print(f"  {i}: {vals}")
wb.close()
