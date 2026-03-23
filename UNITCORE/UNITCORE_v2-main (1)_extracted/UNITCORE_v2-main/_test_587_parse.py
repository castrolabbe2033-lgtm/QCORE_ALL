"""Quick test: simulate what the JS parser would do with MK3475-587"""
import openpyxl
import re

wb = openpyxl.load_workbook(r'data/budget/MK3475-587.xlsx', data_only=True)
print('Sheets:', wb.sheetnames)

# Prefer COSTS sheet
sheet_idx = next((i for i, n in enumerate(wb.sheetnames) if n.strip().upper() == 'COSTS'), 0)
ws = wb[wb.sheetnames[sheet_idx]]
print(f'Using sheet: {ws.title} (index {sheet_idx})')

# Build grid
grid = []
for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column):
    grid.append([c.value for c in row])

print(f'Grid: {len(grid)} rows x {len(grid[0]) if grid else 0} cols')

# Header detection
def is_cycle_header(val):
    s = str(val).strip() if val else ''
    if not s: return False
    upper = s.upper()
    if upper in ('SCR', 'SCREENING'): return True
    if re.search(r'\bSCR\b', upper): return True
    if re.match(r'^(?:EXT\s+FC\s+|CO\s+)?C\s*\d+$', s, re.I): return True
    if re.match(r'^V\s*\d+$', s, re.I): return True
    if re.match(r'^VISITA\s*\d+$', s, re.I): return True
    return False

header_row = -1
for r in range(min(len(grid), 20)):
    count = sum(1 for v in grid[r] if is_cycle_header(v))
    if count >= 2:
        header_row = r
        break

print(f'Header row: {header_row}')
if header_row >= 0:
    cycle_cells = [(i, str(v).strip()) for i, v in enumerate(grid[header_row]) if is_cycle_header(v)]
    print(f'Cycle columns: {cycle_cells}')
    
    # Find cycle start
    cycle_start = cycle_cells[0][0]
    raw_cycles = []
    for c in range(cycle_start, len(grid[header_row])):
        val = str(grid[header_row][c] or '').strip()
        if not val: break
        raw_cycles.append(val)
    
    # Clean
    cycles = [re.sub(r'^EXT\s+FC\s+', '', c, flags=re.I).strip() for c in raw_cycles]
    cycles = [re.sub(r'^CO\s+', '', c, flags=re.I).strip() for c in cycles]
    print(f'Cycles ({len(cycles)}): {cycles}')
    
    # Column detection
    code_col = proc_col = qty_col = -1
    for sr in range(max(0, header_row-1), header_row+1):
        for c in range(len(grid[sr])):
            hv = str(grid[sr][c] or '').strip().upper()
            if hv == 'CODE' and code_col < 0: code_col = c
            elif re.match(r'^(PROCEDURE|NON\s*PROCEDURE|SITE\s*COST)$', hv) and proc_col < 0: proc_col = c
            elif hv == 'QTY' and qty_col < 0: qty_col = c
    print(f'Columns: code={code_col}, procedure={proc_col}, qty={qty_col}')
    
    role_col = code_col + 1 if code_col >= 0 else 2
    cat_col = proc_col if proc_col >= 0 else max(0, cycle_start - 2)
    
    # Parse rows
    ciclo_count = 0
    site_count = 0
    for r in range(header_row + 1, len(grid)):
        type_val = str(grid[r][0] or '').strip().upper()
        code = str(grid[r][code_col] or '').strip() if code_col >= 0 else ''
        role = str(grid[r][role_col] or '').strip() if role_col >= 0 and role_col < len(grid[r]) else ''
        proc = str(grid[r][cat_col] or '').strip() if cat_col >= 0 and cat_col < len(grid[r]) else ''
        
        if not code and not proc and not role and not type_val:
            continue
        
        if type_val == 'SITE COST':
            site_count += 1
            if site_count <= 3:
                qty = grid[r][qty_col] if qty_col >= 0 else None
                print(f'  Site Cost: code={code}, role={role}, proc={proc[:50]}..., qty={qty}')
        elif type_val == 'CICLO':
            ciclo_count += 1
            if ciclo_count <= 3:
                vals = [grid[r][cycle_start + ci] for ci in range(min(3, len(cycles)))]
                print(f'  Ciclo: code={code}, role={role}, proc={proc[:50]}..., first3_vals={vals}')
    
    print(f'\nTotal: {ciclo_count} Ciclo rows, {site_count} Site Cost rows')
    print('SUCCESS - parser would work!')
else:
    print('FAILED - no header found')
