import sys
import os

outpath = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_sici_result.txt')

try:
    import openpyxl
    
    fpath = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'sici.xlsx')
    
    with open(outpath, 'w', encoding='utf-8') as out:
        out.write(f"File exists: {os.path.exists(fpath)}\n")
        out.write(f"File size: {os.path.getsize(fpath)} bytes\n\n")
        
        wb = openpyxl.load_workbook(fpath, data_only=True)
        
        out.write(f"=== SHEET NAMES ===\n")
        for s in wb.sheetnames:
            out.write(f"  {s}\n")
        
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
        out.write(f'Total rows: {ws.max_row}\n')
        out.write(f'Total columns: {ws.max_column}\n')
        
        headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
        out.write('\n--- HEADERS (row 1) ---\n')
        for i, h in enumerate(headers, 1):
            out.write(f'  Col {i}: {h}\n')
        
        out.write('\n--- SAMPLE ROWS 2-4 (first 20 cols) ---\n')
        max_col = min(20, ws.max_column)
        for r in range(2, min(5, ws.max_row + 1)):
            vals = [ws.cell(row=r, column=c).value for c in range(1, max_col + 1)]
            out.write(f'  Row {r}: {vals}\n')
        
        keywords = ['RUT', 'PACIENTE', 'FOLIO', 'ESTUDIO', 'ORIGEN', 'FECHA', 'PRESTACION', 'MONTO']
        out.write('\n--- KEYWORD COLUMN MATCHES ---\n')
        for i, h in enumerate(headers, 1):
            if h:
                h_upper = str(h).upper()
                for kw in keywords:
                    if kw in h_upper:
                        out.write(f'  Col {i}: "{h}" matches keyword "{kw}"\n')
                        break
        
        wb.close()
        out.write('\nDone.\n')
    
    print(f"Output written to {outpath}")

except Exception as e:
    with open(outpath, 'w', encoding='utf-8') as out:
        out.write(f"ERROR: {type(e).__name__}: {e}\n")
    print(f"Error: {e}")
