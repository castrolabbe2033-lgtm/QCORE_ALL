import openpyxl
import sys

# Check both sici.xlsx and sici_filtradobeta.xlsx
for fname in ["data/sici.xlsx", "data/sici_filtradobeta.xlsx"]:
    try:
        wb = openpyxl.load_workbook(fname, data_only=True)
    except Exception as e:
        print(f"ERROR opening {fname}: {e}")
        continue
    
    print(f"\n{'='*60}")
    print(f"FILE: {fname}")
    print(f"Sheets: {wb.sheetnames}")
    
    for sn in wb.sheetnames:
        ws = wb[sn]
        print(f"\n  Sheet: {sn} (rows={ws.max_row}, cols={ws.max_column})")
        headers = [cell.value for cell in ws[1]]
        print(f"  Headers: {headers}")
        
        # Find RESUMEN column
        for i, h in enumerate(headers):
            if h and "RESUMEN" in str(h).upper():
                col_idx = i + 1
                print(f"\n  >>> RESUMEN column found at index {col_idx}")
                vals = {}
                for row in ws.iter_rows(min_row=2, min_col=col_idx, max_col=col_idx, values_only=True):
                    v = row[0]
                    if v is not None:
                        key = str(v).strip().upper()
                        vals[key] = vals.get(key, 0) + 1
                print(f"  Unique values & counts: {vals}")
        
        # Also check last 3 columns
        if ws.max_column and ws.max_column > 0:
            print(f"\n  Last 5 column headers:")
            for ci in range(max(1, ws.max_column - 4), ws.max_column + 1):
                hval = ws.cell(row=1, column=ci).value
                print(f"    Col {ci}: {hval}")
                # Show sample values
                samples = []
                for ri in range(2, min(8, ws.max_row + 1)):
                    samples.append(ws.cell(row=ri, column=ci).value)
                print(f"      Samples: {samples}")

sys.stdout.flush()
