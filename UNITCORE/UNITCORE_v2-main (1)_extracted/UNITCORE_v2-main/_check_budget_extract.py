import openpyxl
wb = openpyxl.load_workbook('data/budget/Budget_5684-004_10-03-26_6.xlsx', data_only=True)
print('Sheets:', wb.sheetnames)
for sn in wb.sheetnames:
    print(f'  Sheet: "{sn}" matches COSTS? {sn.strip().upper() == "COSTS"}')

ws = wb[wb.sheetnames[0]]
print(f'\nUsing sheet: "{wb.sheetnames[0]}"')
print(f'Dimensions: {ws.dimensions}')

# Print header row (row 1)
header = [ws.cell(1, c).value for c in range(1, min(ws.max_column+1, 60))]
print(f'\nHeader row ({len(header)} cols):')
for i, h in enumerate(header):
    if h is not None:
        print(f'  col {i} (0-based) / col {i+1} (1-based): "{h}"')

# Check cycle-like headers (SCR, C\d+, V\d+)
import re
def is_cycle_header(val):
    s = str(val or '').strip()
    if not s: return False
    upper = s.upper()
    if upper in ('SCR', 'SCREENING'): return True
    if re.search(r'\bSCR\b', upper): return True
    if re.match(r'^(?:EXT\s+FC\s+|CO\s+)?C\s*\d+$', s, re.I): return True
    if re.match(r'^V\s*\d+$', s, re.I) or re.match(r'^VISITA\s*\d+$', s, re.I): return True
    return False

cycle_cols = [(i, h) for i, h in enumerate(header) if is_cycle_header(h)]
print(f'\nCycle headers found: {len(cycle_cols)}')
for idx, h in cycle_cols[:5]:
    print(f'  col {idx}: "{h}"')
print(f'  ... (first: col {cycle_cols[0][0]} "{cycle_cols[0][1]}", last: col {cycle_cols[-1][0]} "{cycle_cols[-1][1]}")')

# Check for COST column
cost_pattern = re.compile(r'^(COST|COSTO|UNIT\s*COST|UNIT\s*PRICE|PRICE|PRECIO|RATE|AMOUNT)$', re.I)
cost_cols = [(i, h) for i, h in enumerate(header) if h and cost_pattern.match(str(h).strip())]
print(f'\nCost columns found: {cost_cols}')

# Print Screen Failures row
print('\n--- Screen Failures row ---')
for r in range(2, ws.max_row+1):
    type_val = str(ws.cell(r, 1).value or '').strip().upper()
    procedure = str(ws.cell(r, 4).value or '').strip()
    if 'SCREEN' in procedure.upper() and 'FAIL' in procedure.upper():
        print(f'Row {r}: type="{type_val}", procedure="{procedure}"')
        # Check cost at various positions
        for c_idx, c_name in cost_cols:
            val = ws.cell(r, c_idx+1).value  # +1 because openpyxl is 1-based
            print(f'  Cost at col {c_idx} ("{c_name}"): {val}')
        # Also check the columns around 53-55
        for c in range(50, min(ws.max_column+1, 58)):
            val = ws.cell(r, c).value
            hdr = ws.cell(1, c).value
            if val is not None:
                print(f'  col {c-1} (0-based) / col {c} (1-based) header="{hdr}": value={val}')
