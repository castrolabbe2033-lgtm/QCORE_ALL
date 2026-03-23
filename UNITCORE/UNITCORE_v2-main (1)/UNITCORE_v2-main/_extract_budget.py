"""
Extract CT SCAN budget values (TC Tórax, TC Abdomen, TC Pelvis, Dosis Contraste, RECIST)
from contract Excel files for each study.

Reads all contract files, searches for relevant prestations and their prices,
and outputs the findings.
"""
import os
import re
import unicodedata
from openpyxl import load_workbook

CONTRATOS_DIR = r"C:\Users\jorge.castros\Downloads\v5-20260222T235010Z-1-001\v5\Clinical_Finance_Dashboard\data\contratos"

# Currency per study
CURRENCY = {
    'CA209-8TT': 'USD',
    'CA224-104': 'USD',
    'CA224-1093': 'USD',
    'GCT1046-06': 'USD',
    'MK2400-001': 'CLP',
    'MK3475-587': 'CLP',
    'MK3475-716': 'CLP',
    'MK5684-004': 'CLP',
}

# Patterns to match each CT SCAN category in contract text
CT_PATTERNS = {
    'TC Tórax': [
        re.compile(r'(?:tomograf[ií]a|tc|ct|cat)\s*(?:computada|computarizada)?\s*(?:de\s+)?(?:t[oó]rax|tor[aá]x|chest)', re.I),
        re.compile(r't[oó]rax\s*(?:ct|tc|tomograf)', re.I),
        re.compile(r'ct\s+(?:of\s+)?(?:the\s+)?(?:chest|thorax)', re.I),
        re.compile(r'chest\s+ct', re.I),
        re.compile(r'ct\s+scan.*(?:chest|thorax|torax|t[oó]rax)', re.I),
        re.compile(r'(?:chest|thorax|torax|t[oó]rax).*(?:ct|tc)\s*(?:scan)?', re.I),
    ],
    'TC Abdomen': [
        re.compile(r'(?:tomograf[ií]a|tc|ct|cat)\s*(?:computada|computarizada)?\s*(?:de\s+)?abdomen', re.I),
        re.compile(r'abdomen\s*(?:ct|tc|tomograf)', re.I),
        re.compile(r'ct\s+(?:of\s+)?(?:the\s+)?abdomen', re.I),
        re.compile(r'abdomen\s+ct', re.I),
        re.compile(r'ct\s+scan.*abdomen', re.I),
        re.compile(r'abdomen.*(?:ct|tc)\s*(?:scan)?', re.I),
    ],
    'TC Pelvis': [
        re.compile(r'(?:tomograf[ií]a|tc|ct|cat)\s*(?:computada|computarizada)?\s*(?:de\s+)?pelvis', re.I),
        re.compile(r'pelvis\s*(?:ct|tc|tomograf)', re.I),
        re.compile(r'ct\s+(?:of\s+)?(?:the\s+)?pelvis', re.I),
        re.compile(r'pelvis\s+ct', re.I),
        re.compile(r'ct\s+scan.*pelvis', re.I),
        re.compile(r'pelvis.*(?:ct|tc)\s*(?:scan)?', re.I),
    ],
    'Dosis Contraste': [
        re.compile(r'dosis\s*(?:de\s+)?contraste', re.I),
        re.compile(r'contraste?\s*(?:de\s+)?dosis', re.I),
        re.compile(r'contrast\s*(?:medium|dose|agent|dye)', re.I),
        re.compile(r'(?:iv|intravenous)\s+contrast', re.I),
        re.compile(r'medio\s*(?:de\s+)?contraste', re.I),
        re.compile(r'contraste\s*(?:ev|iv|endovenoso|intravenoso)', re.I),
    ],
    'RECIST': [
        re.compile(r'recist', re.I),
        re.compile(r'evaluaci[oó]n\s+(?:de\s+)?(?:respuesta\s+)?(?:tumoral|tumor)', re.I),
        re.compile(r'tumor\s+(?:response\s+)?(?:assessment|evaluation)', re.I),
        re.compile(r'imaging.*(?:assessment|review|evaluation)', re.I),
        re.compile(r'imagenolog[ií]a\s+(?:oncol[oó]gica|tumoral)', re.I),
    ],
}

def normalize_text(text):
    """Normalize text for matching: remove accents, lowercase."""
    if not text:
        return ''
    text = str(text)
    text = unicodedata.normalize('NFD', text).encode('ascii', 'ignore').decode()
    return text.lower().strip()

def is_numeric_like(val):
    """Check if a value looks like a monetary amount."""
    if val is None:
        return False
    if isinstance(val, (int, float)):
        return val > 0
    s = str(val).strip().replace('$', '').replace(',', '').replace('.', '').replace(' ', '')
    if not s:
        return False
    try:
        n = float(s)
        return n > 0
    except:
        return False

def parse_number(val):
    """Parse a number from various formats."""
    if val is None:
        return 0
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip()
    # Remove currency symbols
    s = re.sub(r'[$€£¥]', '', s).strip()
    # Handle thousands separator
    # If format is like "1,234.56" or "1.234,56"
    if ',' in s and '.' in s:
        if s.rindex(',') > s.rindex('.'):
            # European: 1.234,56
            s = s.replace('.', '').replace(',', '.')
        else:
            # US: 1,234.56
            s = s.replace(',', '')
    elif ',' in s and '.' not in s:
        # Could be "1,234" (thousands) or "1,5" (decimal)
        parts = s.split(',')
        if len(parts) == 2 and len(parts[1]) == 3:
            # Likely thousands separator
            s = s.replace(',', '')
        else:
            s = s.replace(',', '.')
    elif '.' in s:
        # Check if it's thousands: "1.234.567"
        dots = s.count('.')
        if dots > 1:
            s = s.replace('.', '')
    try:
        return float(s)
    except:
        return 0

def read_xlsx_all_sheets(filepath):
    """Read all sheets from an xlsx/xls file, return list of (sheet_name, rows_as_list_of_lists)."""
    sheets = []
    try:
        wb = load_workbook(filepath, read_only=True, data_only=True)
        for ws_name in wb.sheetnames:
            ws = wb[ws_name]
            rows = []
            for row in ws.iter_rows(values_only=True):
                rows.append(list(row))
            sheets.append((ws_name, rows))
        wb.close()
    except Exception as e:
        print(f"  [ERROR openpyxl] {e}")
        # Try with xlrd for .xls files
        try:
            import xlrd
            wb = xlrd.open_workbook(filepath)
            for sheet_idx in range(wb.nsheets):
                ws = wb.sheet_by_index(sheet_idx)
                rows = []
                for r in range(ws.nrows):
                    rows.append([ws.cell_value(r, c) for c in range(ws.ncols)])
                sheets.append((ws.name, rows))
        except Exception as e2:
            print(f"  [ERROR xlrd] {e2}")
    return sheets

def find_values_in_sheet(sheet_name, rows, study_name):
    """Search for CT SCAN categories and their associated prices in a sheet."""
    results = {}
    
    # Strategy 1: Look for table-like structures (description in one column, price in adjacent)
    for row_idx, row in enumerate(rows):
        row_text = ' '.join(str(c or '') for c in row)
        row_text_norm = normalize_text(row_text)
        
        for cat_name, patterns in CT_PATTERNS.items():
            if cat_name in results:
                continue
            
            for pattern in patterns:
                if pattern.search(row_text) or pattern.search(row_text_norm):
                    # Found a match — look for a numeric value in this row or nearby rows
                    # First check this row
                    for col_idx, cell in enumerate(row):
                        if is_numeric_like(cell):
                            val = parse_number(cell)
                            if val > 0:
                                # Check if this is a reasonable price (not just an ID number)
                                results[cat_name] = {
                                    'value': val,
                                    'source_row': row_idx + 1,
                                    'source_sheet': sheet_name,
                                    'context': row_text[:200],
                                }
                                break
                    
                    if cat_name not in results:
                        # Check next row (sometimes price is below description)
                        for delta in [1, 2, -1]:
                            nr = row_idx + delta
                            if 0 <= nr < len(rows):
                                next_row = rows[nr]
                                for cell in next_row:
                                    if is_numeric_like(cell):
                                        val = parse_number(cell)
                                        if val > 0:
                                            results[cat_name] = {
                                                'value': val,
                                                'source_row': nr + 1,
                                                'source_sheet': sheet_name,
                                                'context': ' '.join(str(c or '') for c in next_row)[:200],
                                            }
                                            break
                                if cat_name in results:
                                    break
                    
                    if cat_name in results:
                        break  # Stop trying other patterns for this category
    
    return results

def extract_all():
    """Main extraction: read all contracts and find CT SCAN values."""
    all_results = {}
    
    files = sorted(os.listdir(CONTRATOS_DIR))
    for fname in files:
        fpath = os.path.join(CONTRATOS_DIR, fname)
        if not os.path.isfile(fpath):
            continue
        
        study_name = os.path.splitext(fname)[0]
        currency = CURRENCY.get(study_name, '?')
        print(f"\n{'='*60}")
        print(f"📋 {study_name} ({currency}) — {fname}")
        print(f"{'='*60}")
        
        all_results[study_name] = {'currency': currency, 'categories': {}}
        
        if fname.endswith(('.xlsx', '.xls')):
            sheets = read_xlsx_all_sheets(fpath)
            print(f"  Hojas encontradas: {[s[0] for s in sheets]}")
            
            for sheet_name, rows in sheets:
                if not rows:
                    continue
                print(f"\n  📄 Hoja: '{sheet_name}' ({len(rows)} filas)")
                
                # Print first few rows for context
                for i, row in enumerate(rows[:5]):
                    print(f"    Row {i+1}: {[str(c)[:50] if c else '' for c in row[:8]]}")
                
                found = find_values_in_sheet(sheet_name, rows, study_name)
                if found:
                    for cat, info in found.items():
                        if cat not in all_results[study_name]['categories']:
                            all_results[study_name]['categories'][cat] = info
                            print(f"    ✅ {cat}: {info['value']:,.0f} {currency} (fila {info['source_row']})")
                            print(f"       Contexto: {info['context'][:120]}")
        
        # Summary for this study
        found_cats = all_results[study_name]['categories']
        missing = [c for c in CT_PATTERNS.keys() if c not in found_cats]
        if found_cats:
            print(f"\n  Resumen {study_name}:")
            for cat, info in found_cats.items():
                print(f"    {cat}: {info['value']:,.0f} {currency}")
        if missing:
            print(f"  ⚠️  No encontrados: {', '.join(missing)}")
    
    return all_results

def dump_all_cells(study_name):
    """Debug: dump all cells containing keywords for a specific study."""
    fname = None
    for f in os.listdir(CONTRATOS_DIR):
        if f.startswith(study_name):
            fname = f
            break
    if not fname:
        print(f"No file found for {study_name}")
        return
    
    fpath = os.path.join(CONTRATOS_DIR, fname)
    sheets = read_xlsx_all_sheets(fpath)
    
    keywords = ['torax', 'tórax', 'thorax', 'chest', 'abdomen', 'pelvis', 
                'contraste', 'contrast', 'dosis', 'dose', 'recist',
                'tomograf', 'ct scan', 'ct ', 'tc ', 'imagen', 'radio']
    
    print(f"\n{'='*60}")
    print(f"DUMP: {study_name} — buscando celdas relevantes")
    print(f"{'='*60}")
    
    for sheet_name, rows in sheets:
        print(f"\n  📄 Hoja: '{sheet_name}'")
        for row_idx, row in enumerate(rows):
            for col_idx, cell in enumerate(row):
                if cell is None:
                    continue
                cell_text = normalize_text(str(cell))
                if any(kw in cell_text for kw in keywords):
                    # Print the full row for context
                    row_str = ' | '.join(str(c)[:60] if c is not None else '' for c in row)
                    print(f"    Fila {row_idx+1}, Col {col_idx+1}: «{str(cell)[:80]}»")
                    print(f"      Full row: {row_str[:250]}")
                    break  # Only print row once

if __name__ == '__main__':
    results = extract_all()
    
    print(f"\n\n{'='*60}")
    print(f"RESUMEN GENERAL")
    print(f"{'='*60}")
    
    for study, data in results.items():
        currency = data['currency']
        cats = data['categories']
        print(f"\n{study} ({currency}):")
        for cat_name in CT_PATTERNS.keys():
            if cat_name in cats:
                print(f"  {cat_name:20s}: {cats[cat_name]['value']:>12,.0f} {currency}")
            else:
                print(f"  {cat_name:20s}: ❌ NO ENCONTRADO")
