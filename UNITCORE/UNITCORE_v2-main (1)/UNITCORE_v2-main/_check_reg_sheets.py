import openpyxl
wb = openpyxl.load_workbook('data/regulatorio.xlsx', read_only=True, data_only=True)
print("Sheets:", wb.sheetnames)
for sn in wb.sheetnames:
    ws = wb[sn]
    rows = list(ws.iter_rows(values_only=True, max_row=3))
    count = ws.max_row
    print(f"\n  '{sn}': ~{count} rows")
    for i, r in enumerate(rows):
        print(f"    row {i}: {[str(c)[:30] if c else '' for c in r[:8]]}")
wb.close()
