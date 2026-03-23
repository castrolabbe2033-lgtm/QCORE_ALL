from openpyxl import load_workbook
wb = load_workbook('data/contratos/GCT1046-06_CTTO.xlsx', data_only=True)
ws = wb[wb.sheetnames[0]]

proc_total = 0
np_total = 0
for r in range(2, ws.max_row+1):
    code = str(ws.cell(r,2).value or '').strip()
    row_sum = sum(
        ws.cell(r,c).value
        for c in range(4, ws.max_column+1)
        if isinstance(ws.cell(r,c).value, (int,float)) and ws.cell(r,c).value > 0
    )
    if code.startswith('NP'):
        np_total += row_sum
    else:
        proc_total += row_sum

grand = proc_total + np_total
print(f'Procedures total: {proc_total:,.2f}')
print(f'Non-Procedures (NP) total: {np_total:,.2f}')
print(f'Grand total: {grand:,.2f}')
print(f'Proc*1.2 + NP: {proc_total * 1.2 + np_total:,.2f}')
print(f'All * 1.2: {grand * 1.2:,.2f}')
print(f'Required OH% for 57928: {(57928 - grand)/grand*100:.2f}%')

# Try per-column overhead calculation
hdr = [ws.cell(1,c).value for c in range(1, ws.max_column+1)]
col_proc_sums = {}
col_np_sums = {}
for c in range(4, ws.max_column+1):
    h = hdr[c-1]
    if h is None: continue
    ps = ns = 0
    for r in range(2, ws.max_row+1):
        v = ws.cell(r,c).value
        if not isinstance(v, (int,float)) or v <= 0: continue
        code = str(ws.cell(r,2).value or '').strip()
        if code.startswith('NP'):
            ns += v
        else:
            ps += v
    if ps or ns:
        col_proc_sums[c] = ps
        col_np_sums[c] = ns

# Per-column: procedures*1.2 + NP (no OH on NP)
total_proc_oh_np_raw = sum(p * 1.2 + col_np_sums.get(c,0) for c, p in col_proc_sums.items())
print(f'\nPer-column Proc*1.2 + NP raw: {total_proc_oh_np_raw:,.2f}')

# Rounding per column
total_rounded = sum(round(p * 1.2) + col_np_sums.get(c,0) for c, p in col_proc_sums.items())
print(f'Per-column rounded: {total_rounded:,.2f}')

# SCR verification
scr_proc = col_proc_sums.get(4, 0)
scr_np = col_np_sums.get(4, 0)
print(f'\nSCR: proc={scr_proc}, np={scr_np}, total={scr_proc+scr_np}')
print(f'SCR Non-Proc Sub Total (screenshot=966): {scr_np}')
print(f'SCR OH 20% (screenshot=522): {(scr_proc+scr_np)*0.2:.0f}')
print(f'SCR Total w/ OH (screenshot=3134): {(scr_proc+scr_np)*1.2:.0f}')
