"""
Targeted extraction: read full row data for matched rows to find the actual
budget column (not the CPT code).  The first numeric value in many rows is the
CPT code, so we need to look at the column structure.
"""
import os, re, openpyxl, json

try:
    import xlrd
    HAS_XLRD = True
except ImportError:
    HAS_XLRD = False

CONTRACTS_DIR = r"C:\Users\jorge.castros\Downloads\v5-20260222T235010Z-1-001\v5\Clinical_Finance_Dashboard\data\contratos"

# Known CPT codes to skip
CPT_CODES = {71250, 71260, 71270, 74150, 74160, 74170, 72192, 72193, 72194,
             70450, 70460, 70551, 70553}

# Patterns to identify CT SCAN rows
CT_PATTERNS = {
    'TC Tórax': re.compile(r'(?:thorax|thoracic|chest|t[oó]rax|ct\s*scan.*chest)', re.I),
    'TC Abdomen': re.compile(r'(?:abdomen|abdominal)', re.I),
    'TC Pelvis': re.compile(r'(?:pelvis|pelvic|p[eé]lvis)', re.I),
    'Dosis Contraste': re.compile(r'(?:contrast|contraste|dosis|dye)', re.I),
    'RECIST': re.compile(r'(?:recist|tumor.*response|response.*criteria)', re.I),
}

FILES = {
    'CA209-8TT':  ('CA209-8TT.xlsx', 'USD'),
    'CA224-104':  ('CA224-104.xlsx', 'USD'),
    'CA224-1093': ('CA224-1093.xlsx', 'USD'),
    'GCT1046-06': ('GCT1046-06.xlsx', 'USD'),
    'MK2400-001': ('MK2400-001.xlsx', 'CLP'),
    'MK3475-587': ('MK3475-587.xls', 'CLP'),
    'MK3475-716': ('MK3475-716.xls', 'CLP'),
    'MK5684-004': ('MK5684-004.xlsx', 'CLP'),
}

def read_sheets(filepath):
    """Returns dict of sheet_name -> list of rows (each row is list of cell values)."""
    sheets = {}
    ext = os.path.splitext(filepath)[1].lower()
    if ext == '.xls' and HAS_XLRD:
        wb = xlrd.open_workbook(filepath)
        for sn in wb.sheet_names():
            ws = wb.sheet_by_name(sn)
            rows = []
            for r in range(ws.nrows):
                rows.append([ws.cell_value(r, c) for c in range(ws.ncols)])
            sheets[sn] = rows
    else:
        wb = openpyxl.load_workbook(filepath, read_only=True, data_only=True)
        for sn in wb.sheetnames:
            ws = wb[sn]
            rows = []
            for row in ws.iter_rows(values_only=True):
                rows.append(list(row))
            sheets[sn] = rows
        wb.close()
    return sheets


def extract_budget_for_row(cells, category):
    """
    Given a row of cells, extract the budget value.
    Strategy:
    - Collect all numeric values in the row
    - Skip values that are known CPT codes
    - For RECIST, the value is usually small (< 5000 for USD, up to ~200000 for CLP)
    - For CT scans, look for the "Budget" column value (usually 3rd or 4th numeric)
    """
    nums = []
    for i, cell in enumerate(cells):
        if cell is None:
            continue
        if isinstance(cell, (int, float)) and cell > 0:
            nums.append((i, cell))
        elif isinstance(cell, str):
            # Try to extract number from string
            cell_stripped = cell.strip().replace(',', '')
            try:
                v = float(cell_stripped)
                if v > 0:
                    nums.append((i, v))
            except (ValueError, TypeError):
                pass
    return nums


def find_budget_column(rows):
    """
    Look for a header row with 'Budget' or 'Cost' column to determine the budget column index.
    """
    for r_idx, row in enumerate(rows[:10]):  # Check first 10 rows for headers
        for c_idx, cell in enumerate(row):
            if cell and isinstance(cell, str):
                cl = cell.strip().lower()
                if cl in ('budget', 'cost', 'unit cost', 'unit_cost', 'ext fc scr', 'ext fc'):
                    return c_idx, r_idx, cell.strip()
    return None, None, None


def process_file(study, filename, currency):
    filepath = os.path.join(CONTRACTS_DIR, filename)
    if not os.path.exists(filepath):
        print(f"  ❌ File not found: {filepath}")
        return {}

    sheets = read_sheets(filepath)
    results = {}
    
    print(f"\n{'='*70}")
    print(f"📋 {study} ({currency}) — {filename}")
    print(f"{'='*70}")

    for sname, rows in sheets.items():
        # Find budget column
        budget_col, header_row, header_name = find_budget_column(rows)
        if budget_col is not None:
            print(f"\n  📄 Hoja: '{sname}' — Budget column: [{budget_col}] '{header_name}' (header row {header_row+1})")
        else:
            print(f"\n  📄 Hoja: '{sname}' — No budget column header found, using heuristic")

        for r_idx, row in enumerate(rows):
            # Build text from all cells in row
            text = ' '.join(str(c) for c in row if c is not None)
            
            for cat_name, cat_pat in CT_PATTERNS.items():
                if cat_name in results:
                    continue  # Already found
                if not cat_pat.search(text):
                    continue
                    
                # Check it's not just a header/summary row
                # Get all numbers
                all_nums = extract_budget_for_row(row, cat_name)
                
                if not all_nums:
                    continue
                
                print(f"\n    🔍 Row {r_idx+1} matches [{cat_name}]:")
                print(f"       Full row: {row}")
                print(f"       Numbers found: {[(f'col[{i}]={v}' ) for i, v in all_nums]}")
                
                # Strategy to pick the budget value:
                if budget_col is not None:
                    # Use the budget column directly
                    for ci, cv in all_nums:
                        if ci == budget_col:
                            results[cat_name] = cv
                            print(f"       ✅ Using budget column value: {cv}")
                            break
                    if cat_name in results:
                        continue
                
                # Heuristic: skip CPT codes, pick the right value
                non_cpt = [(i, v) for i, v in all_nums if int(v) not in CPT_CODES]
                
                if non_cpt:
                    # For "Payment Grid" style sheets (summary), the value after description is the cost
                    # For procedure-list sheets, we need the Budget column
                    # If there's a budget column header, check which numeric column aligns
                    
                    # Simple heuristic: first non-CPT number that isn't a qty (>= some threshold)
                    # For CLP, values are much larger
                    if currency == 'CLP':
                        # Filter out small qty numbers (< 1000)
                        candidates = [(i, v) for i, v in non_cpt if v >= 1000]
                        if candidates:
                            # Pick the first one (usually unit cost)
                            results[cat_name] = candidates[0][1]
                            print(f"       ✅ Heuristic (CLP, first >= 1000): {candidates[0][1]}")
                        elif non_cpt:
                            results[cat_name] = non_cpt[0][1]
                            print(f"       ✅ Heuristic (CLP, first non-CPT): {non_cpt[0][1]}")
                    else:  # USD
                        # For USD, skip very small numbers that might be qty
                        # But RECIST can be small (75-808)
                        candidates = [(i, v) for i, v in non_cpt if v >= 10]
                        if candidates:
                            results[cat_name] = candidates[0][1]
                            print(f"       ✅ Heuristic (USD, first non-CPT >= 10): {candidates[0][1]}")
                        elif non_cpt:
                            results[cat_name] = non_cpt[0][1]
                            print(f"       ✅ Heuristic (USD, first non-CPT): {non_cpt[0][1]}")
                else:
                    # All numbers are CPT codes? Take the last number as budget
                    if all_nums:
                        results[cat_name] = all_nums[-1][1]
                        print(f"       ⚠️ All nums are CPT codes, using last: {all_nums[-1][1]}")

    print(f"\n  📊 Resumen {study}:")
    for cat in ['TC Tórax', 'TC Abdomen', 'TC Pelvis', 'Dosis Contraste', 'RECIST']:
        if cat in results:
            v = results[cat]
            print(f"    {cat:20s}: {v:>15,.0f} {currency}")
        else:
            print(f"    {cat:20s}: ❌ NO ENCONTRADO")
    
    return results


def main():
    all_results = {}
    for study, (fname, curr) in FILES.items():
        results = process_file(study, fname, curr)
        all_results[study] = {'values': results, 'currency': curr}
    
    # Final summary
    print(f"\n\n{'='*70}")
    print("RESUMEN FINAL — Valores para budget_ct_scan.xlsx")
    print(f"{'='*70}\n")
    
    categories = ['TC Tórax', 'TC Abdomen', 'TC Pelvis', 'Dosis Contraste', 'RECIST']
    
    print(f"{'ESTUDIO':<16} {'MONEDA':>6}", end='')
    for cat in categories:
        print(f"  {cat:>16}", end='')
    print()
    print('-' * 100)
    
    for study in FILES:
        curr = all_results[study]['currency']
        vals = all_results[study]['values']
        print(f"{study:<16} {curr:>6}", end='')
        for cat in categories:
            v = vals.get(cat)
            if v is not None:
                print(f"  {v:>16,.0f}", end='')
            else:
                print(f"  {'---':>16}", end='')
        print()


if __name__ == '__main__':
    main()
