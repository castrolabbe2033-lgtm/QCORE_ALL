import openpyxl, os, re

bdir = 'data/budget'
files = os.listdir(bdir)

# Check all budget files for CT-related site cost items
for fname in sorted(files):
    if not fname.endswith('.xlsx'):
        continue
    try:
        wb = openpyxl.load_workbook(os.path.join(bdir, fname), data_only=True)
        ws = wb[wb.sheetnames[0]]
        ct_items = []
        for r in range(2, min(ws.max_row+1, 200)):
            t = str(ws.cell(r,1).value or '').strip().upper()
            proc = str(ws.cell(r,4).value or '').strip()
            if t == 'SITE COST' and proc:
                lower = proc.lower()
                if any(kw in lower for kw in ['ct', 'scan', 'tomog', 'image', 'recist', 'chest', 'abd', 'pelv', 'thorax', 'torax']):
                    # Find cost - check common cost column positions
                    cost = None
                    for c in range(1, min(ws.max_column+1, 80)):
                        hdr = str(ws.cell(1, c).value or '').strip().upper()
                        if hdr in ('COST', 'COSTO', 'UNIT COST', 'PRICE'):
                            cost = ws.cell(r, c).value
                            break
                    ct_items.append((r, proc, cost))
        if ct_items:
            print(f'\n=== {fname} ===')
            for row, proc, cost in ct_items:
                print(f'  Row {row}: "{proc}" cost={cost}')
    except Exception as e:
        print(f'\n=== {fname} === ERROR: {e}')
