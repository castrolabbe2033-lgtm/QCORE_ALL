"""
Analyze SICI prestaciones for MK3475-716 and contract items,
then cross-reference them.
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))

# --- 1. Get SICI prestaciones for 716 ---
import process_data
result = process_data.process_all()
sici_rows = result.get('siciFiltered', [])

# Filter for 716
rows_716 = []
for row in sici_rows:
    estudio = str(row.get('ESTUDIO', '')).strip()
    if '716' in estudio:
        rows_716.append(row)

print(f"=== SICI rows for 716: {len(rows_716)} ===")
if rows_716:
    print(f"Sample keys: {list(rows_716[0].keys())[:20]}")

# Find description column
desc_key = None
if rows_716:
    for k in rows_716[0].keys():
        kl = k.lower()
        if 'prestaci' in kl or 'descripci' in kl:
            desc_key = k
            break
    if not desc_key:
        for k in rows_716[0].keys():
            if 'desc' in k.lower():
                desc_key = k
                break
    print(f"Description key: {desc_key}")

# Get unique prestaciones with counts and totals
from collections import Counter, defaultdict
prest_count = Counter()
prest_total = defaultdict(float)
prest_resumen = defaultdict(lambda: defaultdict(int))

for row in rows_716:
    desc = str(row.get(desc_key, '')).strip() if desc_key else 'N/A'
    # Remove patient name in parentheses if present
    if '(' in desc:
        desc = desc[:desc.rfind('(')].strip()
    total = 0
    for tk in ['TOTAL', 'Total', 'total']:
        if tk in row:
            try:
                total = float(row[tk])
            except:
                pass
            break
    resumen = str(row.get('RESUMEN', '')).strip()
    prest_count[desc] += 1
    prest_total[desc] += total
    prest_resumen[desc][resumen] += 1

print(f"\n=== Unique SICI prestaciones for 716: {len(prest_count)} ===")
print(f"{'Prestación':<60} {'Qty':>5} {'Total':>15} {'Resumen'}")
print("-" * 120)
for desc, count in sorted(prest_count.items(), key=lambda x: -x[1]):
    total = prest_total[desc]
    res_str = ', '.join(f"{k}:{v}" for k, v in sorted(prest_resumen[desc].items()))
    print(f"{desc[:60]:<60} {count:>5} {total:>15,.0f} {res_str}")

# --- 2. Get contract items ---
print(f"\n\n{'='*120}")
print("=== CONTRACT ITEMS (MK3475-716 COSTS sheet) ===")
import xlrd
wb = xlrd.open_workbook(r'data\contratos\MK3475-716.xls')
sh = wb.sheet_by_name('COSTS')

contract_items = []
for r in range(1, sh.nrows):
    cat = str(sh.cell_value(r, 0)).strip()
    code = str(sh.cell_value(r, 1)).strip()
    desc = str(sh.cell_value(r, 3)).strip()
    cost = sh.cell_value(r, 30)
    total = sh.cell_value(r, 31)
    if not cat or cat.lower() not in ('ciclo', 'site costs'):
        continue
    if not desc or (not cost and not total):
        continue
    try:
        cost = float(cost)
    except:
        cost = 0
    try:
        total = float(total)
    except:
        total = 0
    if total == 0:
        continue
    contract_items.append({'cat': cat, 'code': code, 'desc': desc, 'cost': cost, 'total': total})

print(f"\n{'Cat':<12} {'Code':<8} {'Procedure':<55} {'Unit Cost':>12} {'Total':>15}")
print("-" * 120)
for item in contract_items:
    print(f"{item['cat']:<12} {item['code']:<8} {item['desc'][:55]:<55} {item['cost']:>12,.0f} {item['total']:>15,.0f}")

print(f"\nTotal Ciclo items: {sum(1 for i in contract_items if i['cat'] == 'Ciclo')}")
print(f"Total Site Costs items: {sum(1 for i in contract_items if i['cat'] == 'Site Costs')}")
print(f"Total contract value: {sum(i['total'] for i in contract_items):,.0f}")
