import os
import openpyxl

fpath = r'c:\Users\jorge.castros\Downloads\v5-20260222T235010Z-1-001\v5\Clinical_Finance_Dashboard\data\sici.xlsx'
outpath = r'c:\Users\jorge.castros\Downloads\v5-20260222T235010Z-1-001\v5\Clinical_Finance_Dashboard\_sici_fast_result.txt'

with open(outpath, 'w', encoding='utf-8') as out:
    out.write(f"File size: {os.path.getsize(fpath)} bytes\n\n")
    
    wb = openpyxl.load_workbook(fpath, data_only=True, read_only=True)
    
    out.write("=== SHEET NAMES ===\n")
    for s in wb.sheetnames:
        out.write(f"  {s}\n")
    
    # Inspect all sheets briefly
    for sn in wb.sheetnames:
        ws = wb[sn]
        out.write(f'\n=== SHEET: "{sn}" ===\n')
        out.write(f'max_row (reported): {ws.max_row}\n')
        out.write(f'max_column (reported): {ws.max_column}\n')
        
        rows_collected = []
        for i, row in enumerate(ws.iter_rows(min_row=1, max_row=5, values_only=True)):
            rows_collected.append(list(row))
        
        if rows_collected:
            headers = rows_collected[0]
            out.write(f'\n--- HEADERS (row 1, {len(headers)} cols) ---\n')
            for j, h in enumerate(headers, 1):
                out.write(f'  Col {j}: {h}\n')
            
            out.write(f'\n--- SAMPLE ROWS 2-4 (first 20 cols) ---\n')
            for idx, vals in enumerate(rows_collected[1:4], 2):
                out.write(f'  Row {idx}: {vals[:20]}\n')
            
            keywords = ['RUT', 'PACIENTE', 'FOLIO', 'ESTUDIO', 'ORIGEN', 'FECHA', 'PRESTACION', 'MONTO']
            out.write(f'\n--- KEYWORD COLUMN MATCHES ---\n')
            for j, h in enumerate(headers, 1):
                if h:
                    h_upper = str(h).upper()
                    for kw in keywords:
                        if kw in h_upper:
                            out.write(f'  Col {j}: "{h}" matches keyword "{kw}"\n')
                            break
        out.flush()
    
    wb.close()
    out.write("\nDone.\n")

print("FINISHED")
