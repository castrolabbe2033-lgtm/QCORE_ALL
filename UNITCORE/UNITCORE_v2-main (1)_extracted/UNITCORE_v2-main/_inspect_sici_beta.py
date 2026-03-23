import openpyxl
import sys

fname = r"c:\Users\jorge.castros\Documents\Clinical_Finance_Dashboard\data\sici_filtradobeta.xlsx"
wb = openpyxl.load_workbook(fname, data_only=True, read_only=True)
print(f"Sheets: {wb.sheetnames}", flush=True)

for sn in wb.sheetnames:
    ws = wb[sn]
    print(f"\nSheet: {sn}", flush=True)
    
    # Read headers
    headers = []
    for row in ws.iter_rows(min_row=1, max_row=1, values_only=True):
        headers = list(row)
        break
    
    print(f"Num columns: {len(headers)}", flush=True)
    print(f"Headers: {headers}", flush=True)
    
    # Find RESUMEN column
    resumen_idx = None
    for i, h in enumerate(headers):
        if h and "RESUMEN" in str(h).upper():
            resumen_idx = i
            print(f"\n>>> RESUMEN at col index {i}: '{h}'", flush=True)
    
    if resumen_idx is not None:
        vals = {}
        count = 0
        for row in ws.iter_rows(min_row=2, values_only=True):
            v = row[resumen_idx] if resumen_idx < len(row) else None
            if v is not None:
                key = str(v).strip().upper()
                vals[key] = vals.get(key, 0) + 1
            count += 1
        print(f"Total data rows: {count}", flush=True)
        print(f"RESUMEN value counts: {vals}", flush=True)
    
    # Show last 5 headers
    print(f"\nLast 5 headers:", flush=True)
    for i in range(max(0, len(headers)-5), len(headers)):
        print(f"  Col {i}: {headers[i]}", flush=True)

wb.close()
print("\nDone.", flush=True)
