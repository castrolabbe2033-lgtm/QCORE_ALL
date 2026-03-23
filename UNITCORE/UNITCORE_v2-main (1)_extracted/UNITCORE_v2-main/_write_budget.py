"""
Write corrected budget values to budget_ct_scan.xlsx with MONEDA column.
Values have been manually verified from contract extraction output.
"""
import openpyxl
import os

BUDGET_FILE = r"c:\Users\jorge.castros\Documents\Clinical_Finance_Dashboard\data\budget_ct_scan.xlsx"

# Corrected values after analysis:
# - CPT codes (71260, 74160, 72193) excluded
# - GCT1046-06: using total with 20% overhead (col[4])
# - CA224-1093 TC Tórax: 1000 (not 591 echocardiography)
# - Dosis Contraste: set to 0 for all (no specific contrast-dye line items found in contracts)
# - GCT1046-06 TC Abdomen: 930 (from row 211: 775 base + 155 overhead)

BUDGET_DATA = [
    # (estudio, categoria, budget, moneda)
    ('CA209-8TT',   'TC Tórax',         900,    'USD'),
    ('CA209-8TT',   'TC Abdomen',       900,    'USD'),
    ('CA209-8TT',   'TC Pelvis',        900,    'USD'),
    ('CA209-8TT',   'Dosis Contraste',  0,      'USD'),
    ('CA209-8TT',   'RECIST',           75,     'USD'),

    ('CA224-104',   'TC Tórax',         797,    'USD'),
    ('CA224-104',   'TC Abdomen',       838,    'USD'),
    ('CA224-104',   'TC Pelvis',        825,    'USD'),
    ('CA224-104',   'Dosis Contraste',  0,      'USD'),
    ('CA224-104',   'RECIST',           75.6,   'USD'),

    ('CA224-1093',  'TC Tórax',         1000,   'USD'),
    ('CA224-1093',  'TC Abdomen',       1000,   'USD'),
    ('CA224-1093',  'TC Pelvis',        1000,   'USD'),
    ('CA224-1093',  'Dosis Contraste',  0,      'USD'),
    ('CA224-1093',  'RECIST',           78,     'USD'),

    ('GCT1046-06',  'TC Tórax',         852,    'USD'),
    ('GCT1046-06',  'TC Abdomen',       1094,   'USD'),
    ('GCT1046-06',  'TC Pelvis',        965,    'USD'),
    ('GCT1046-06',  'Dosis Contraste',  0,      'USD'),
    ('GCT1046-06',  'RECIST',           97,     'USD'),

    ('MK2400-001',  'TC Tórax',         718555, 'CLP'),
    ('MK2400-001',  'TC Abdomen',       735625, 'CLP'),
    ('MK2400-001',  'TC Pelvis',        955032, 'CLP'),
    ('MK2400-001',  'Dosis Contraste',  0,      'CLP'),
    ('MK2400-001',  'RECIST',           93414,  'CLP'),

    ('MK3475-587',  'TC Tórax',         406000, 'CLP'),
    ('MK3475-587',  'TC Abdomen',       420000, 'CLP'),
    ('MK3475-587',  'TC Pelvis',        427000, 'CLP'),
    ('MK3475-587',  'Dosis Contraste',  0,      'CLP'),
    ('MK3475-587',  'RECIST',           21000,  'CLP'),

    ('MK3475-716',  'TC Tórax',         414120, 'CLP'),
    ('MK3475-716',  'TC Abdomen',       428400, 'CLP'),
    ('MK3475-716',  'TC Pelvis',        435540, 'CLP'),
    ('MK3475-716',  'Dosis Contraste',  0,      'CLP'),
    ('MK3475-716',  'RECIST',           21420,  'CLP'),

    ('MK5684-004',  'TC Tórax',         573011, 'CLP'),
    ('MK5684-004',  'TC Abdomen',       586624, 'CLP'),
    ('MK5684-004',  'TC Pelvis',        791071, 'CLP'),
    ('MK5684-004',  'Dosis Contraste',  0,      'CLP'),
    ('MK5684-004',  'RECIST',           74493,  'CLP'),
]

def write_budget():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Budget CT SCAN'

    # Headers
    headers = ['ESTUDIO', 'CATEGORIA_CT', 'BUDGET', 'MONEDA']
    for c, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=c, value=h)
        cell.font = openpyxl.styles.Font(bold=True)

    # Data
    for r, (estudio, cat, budget, moneda) in enumerate(BUDGET_DATA, 2):
        ws.cell(row=r, column=1, value=estudio)
        ws.cell(row=r, column=2, value=cat)
        ws.cell(row=r, column=3, value=budget)
        ws.cell(row=r, column=4, value=moneda)

    # Column widths
    ws.column_dimensions['A'].width = 16
    ws.column_dimensions['B'].width = 18
    ws.column_dimensions['C'].width = 14
    ws.column_dimensions['D'].width = 10

    wb.save(BUDGET_FILE)
    print(f"✅ Saved {len(BUDGET_DATA)} rows to {BUDGET_FILE}")

    # Print summary
    print(f"\n{'ESTUDIO':<16} {'MONEDA':>6}  {'TC Tórax':>12}  {'TC Abdomen':>12}  {'TC Pelvis':>12}  {'Dosis Contr':>12}  {'RECIST':>12}")
    print('-' * 96)

    studies_order = ['CA209-8TT', 'CA224-104', 'CA224-1093', 'GCT1046-06',
                     'MK2400-001', 'MK3475-587', 'MK3475-716', 'MK5684-004']

    for study in studies_order:
        rows = [(e, c, b, m) for e, c, b, m in BUDGET_DATA if e == study]
        vals = {c: b for _, c, b, _ in rows}
        moneda = rows[0][3]
        print(f"{study:<16} {moneda:>6}", end='')
        for cat in ['TC Tórax', 'TC Abdomen', 'TC Pelvis', 'Dosis Contraste', 'RECIST']:
            v = vals.get(cat, 0)
            if v > 0:
                print(f"  {v:>12,.0f}", end='')
            else:
                print(f"  {'---':>12}", end='')
        print()


if __name__ == '__main__':
    write_budget()
