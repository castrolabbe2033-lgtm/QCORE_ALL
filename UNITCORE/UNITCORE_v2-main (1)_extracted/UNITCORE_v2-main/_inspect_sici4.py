import os, sys

fpath = r'c:\Users\jorge.castros\Downloads\v5-20260222T235010Z-1-001\v5\Clinical_Finance_Dashboard\data\sici.xlsx'
outpath = r'c:\Users\jorge.castros\Downloads\v5-20260222T235010Z-1-001\v5\Clinical_Finance_Dashboard\_sici_result2.txt'

import openpyxl

with open(outpath, 'w', encoding='utf-8') as out:
    out.write(f"File size: {os.path.getsize(fpath)} bytes\n\n")
    out.flush()

    # Use read_only mode for large files
    wb = openpyxl.load_workbook(fpath, data_only=True, read_only=True)

    out.write("=== SHEET NAMES ===\n")
    for s in wb.sheetnames:
        out.write(f"  {s}\n")
    out.flush()

    # Find target sheet
    target = None
    for s in wb.sheetnames:
        if 'consulta1' in s.lower().replace(' ', ''):
            target = s
            break
    if not target:
        for s in wb.sheetnames:
            if 'consulta' in s.lower():
                target = s
                break
    if not target:
        target = wb.sheetnames[0]

    out.write(f'\n=== INSPECTING SHEET: "{target}" ===\n')
    ws = wb[target]
    
    # In read_only mode, max_row/max_column may not be reliable
    # We need to iterate to get headers and sample rows
    headers = []
    sample_rows = []
    row_count = 0
    
    for row in ws.iter_rows(min_row=1, max_row=5, values_only=True):
        row_count += 1
        if row_count == 1:
            headers = list(row)
        else:
            sample_rows.append(list(row))
    
    # Count total rows (read a bit more to estimate)
    # For a big file, let's just count up to a reasonable amount
    total_rows = row_count
    for row in ws.iter_rows(min_row=6, values_only=True):
        total_rows += 1
        if total_rows % 10000 == 0:
            out.write(f"  (counting... {total_rows} rows so far)\n")
            out.flush()
    
    out.write(f"Total rows: {total_rows}\n")
    out.write(f"Total columns (from header): {len(headers)}\n")
    out.flush()

    out.write("\n--- HEADERS (row 1) ---\n")
    for i, h in enumerate(headers, 1):
        out.write(f"  Col {i}: {h}\n")
    out.flush()

    out.write("\n--- SAMPLE ROWS 2-4 (first 20 cols) ---\n")
    for idx, vals in enumerate(sample_rows[:3], 2):
        out.write(f"  Row {idx}: {vals[:20]}\n")
    out.flush()

    keywords = ['RUT', 'PACIENTE', 'FOLIO', 'ESTUDIO', 'ORIGEN', 'FECHA', 'PRESTACION', 'MONTO']
    out.write("\n--- KEYWORD COLUMN MATCHES ---\n")
    for i, h in enumerate(headers, 1):
        if h:
            h_upper = str(h).upper()
            for kw in keywords:
                if kw in h_upper:
                    out.write(f'  Col {i}: "{h}" matches keyword "{kw}"\n')
                    break
    out.flush()

    wb.close()
    out.write("\nDone.\n")

print("Finished. Output in", outpath)
