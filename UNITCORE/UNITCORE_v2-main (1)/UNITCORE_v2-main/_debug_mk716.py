"""Debug MK3475-716: check how many SICI rows match and why they might be filtered out."""
import sys, os
sys.path.insert(0, os.getcwd())
from process_data import (read_xlsx, _norm_study_name, _study_name_matches_for_filter,
                          ACTIVE_PROTOCOLS, pick_column, COLUMN_CANDIDATES, val_str, normalize_rut)

# Read files
sici_rows, sici_headers, sici_sheet = read_xlsx('sici')
pac_rows, pac_headers, pac_sheet = read_xlsx('pacientes')

print(f"SICI total: {len(sici_rows):,} rows")
print(f"PAC total: {len(pac_rows):,} rows")

# Find study column in SICI
study_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
rut_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientRut'])
folio_key = pick_column(sici_headers, COLUMN_CANDIDATES['folio'])
desc_key = pick_column(sici_headers, COLUMN_CANDIDATES['desc'])
amount_key = pick_column(sici_headers, COLUMN_CANDIDATES['amount'])
print(f"SICI study_key={study_key}, rut_key={rut_key}, folio_key={folio_key}")

# Build active norms
active_norms = {_norm_study_name(p) for p in ACTIVE_PROTOCOLS}

def _is_active(name):
    if not name:
        return False
    return any(_study_name_matches_for_filter(name, an) for an in active_norms)

# Count SICI rows matching MK3475-716
mk716_rows = []
mk716_study_names = set()
for row in sici_rows:
    study = val_str(row, study_key) if study_key else ''
    if not study:
        continue
    if 'mk3475' in study.lower() and '716' in study:
        mk716_rows.append(row)
        mk716_study_names.add(study)

print(f"\nSICI rows containing 'MK3475' + '716': {len(mk716_rows)}")
print(f"Study name variations: {mk716_study_names}")

# Check if _is_active matches them
for name in mk716_study_names:
    print(f"  _is_active('{name}') = {_is_active(name)}")

# Check RUTs in those rows
mk716_ruts = set()
mk716_no_rut = 0
mk716_no_folio = 0
mk716_no_desc = 0
mk716_no_amount = 0
for row in mk716_rows:
    rut = normalize_rut(val_str(row, rut_key)) if rut_key else ''
    folio = val_str(row, folio_key)
    desc = val_str(row, desc_key)
    amt = val_str(row, amount_key)
    if rut:
        mk716_ruts.add(rut)
    else:
        mk716_no_rut += 1
    if not folio:
        mk716_no_folio += 1
    if not desc:
        mk716_no_desc += 1
    if not amt or amt == '0':
        mk716_no_amount += 1

print(f"\nMK3475-716 SICI breakdown:")
print(f"  Unique RUTs: {len(mk716_ruts)}")
print(f"  Rows without RUT: {mk716_no_rut}")
print(f"  Rows without folio: {mk716_no_folio}")
print(f"  Rows without desc: {mk716_no_desc}")
print(f"  Rows without amount/zero: {mk716_no_amount}")

# Now check PAC for MK3475-716 patients
pac_study_key = pick_column(pac_headers, COLUMN_CANDIDATES['study'])
pac_rut_key = pick_column(pac_headers, COLUMN_CANDIDATES['patientRut'])
print(f"\nPAC study_key={pac_study_key}, rut_key={pac_rut_key}")

# Find PAC patients matching MK3475-716
import openpyxl
pac_path = os.path.join('data', 'pacientes.xlsx')
wb = openpyxl.load_workbook(pac_path, read_only=True, data_only=True)
# Check Consolidado sheet
consol = None
for sn in wb.sheetnames:
    if 'consolidado' in sn.lower() and 'historico' not in sn.lower():
        consol = sn
        break
if not consol:
    consol = wb.sheetnames[0]
print(f"PAC Consolidado sheet: {consol}")
ws = wb[consol]

# Find header row
it = ws.iter_rows(values_only=True)
header = next(it, None)
if header:
    headers_pac = [str(h or '').strip() for h in header]
    prot_idx = None
    rut_idx = None
    for i, h in enumerate(headers_pac):
        hl = h.lower()
        if 'protocolo' in hl or 'estudio' in hl or 'convenio' in hl:
            if prot_idx is None:
                prot_idx = i
        if 'rut' in hl:
            if rut_idx is None:
                rut_idx = i
    print(f"PAC header protocolo_idx={prot_idx} ({headers_pac[prot_idx] if prot_idx is not None else 'N/A'})")
    print(f"PAC header rut_idx={rut_idx} ({headers_pac[rut_idx] if rut_idx is not None else 'N/A'})")

    pac_716_ruts = set()
    pac_716_count = 0
    for vals in it:
        if prot_idx is not None and vals[prot_idx]:
            prot = str(vals[prot_idx]).strip()
            if 'mk3475' in prot.lower() and '716' in prot:
                pac_716_count += 1
                if rut_idx is not None and vals[rut_idx]:
                    r = normalize_rut(str(vals[rut_idx]).strip())
                    if r:
                        pac_716_ruts.add(r)

    print(f"\nPAC MK3475-716 patients: {pac_716_count}")
    print(f"PAC MK3475-716 unique RUTs: {len(pac_716_ruts)}")
    if pac_716_ruts:
        print(f"Sample RUTs: {list(pac_716_ruts)[:5]}")

    # Cross-check: how many of these RUTs appear in MK3475-716 SICI rows?
    overlap = mk716_ruts & pac_716_ruts
    print(f"\nOverlapping RUTs (PAC ∩ SICI for MK3475-716): {len(overlap)}")
    in_sici_not_pac = mk716_ruts - pac_716_ruts
    in_pac_not_sici = pac_716_ruts - mk716_ruts
    print(f"In SICI but not PAC: {len(in_sici_not_pac)}")
    print(f"In PAC but not SICI: {len(in_pac_not_sici)}")

wb.close()

# Check the actual active_ruts that would be built in process_all
# (only patients whose protocol is active)
print(f"\n--- Simulating active_ruts from Consolidado ---")
wb2 = openpyxl.load_workbook(pac_path, read_only=True, data_only=True)
ws2 = wb2[consol]
it2 = ws2.iter_rows(values_only=True)
h2 = next(it2, None)
if h2:
    hdr2 = [str(x or '').strip() for x in h2]
    pi = None
    ri = None
    for i, h in enumerate(hdr2):
        hl = h.lower()
        if 'protocolo' in hl or 'estudio' in hl:
            if pi is None: pi = i
        if 'rut' in hl:
            if ri is None: ri = i

    all_active_ruts = set()
    total_pats = 0
    active_pats = 0
    for vals in it2:
        if not any(v is not None and str(v).strip() for v in vals[:len(hdr2)]):
            continue
        total_pats += 1
        prot = str(vals[pi] or '').strip() if pi is not None else ''
        rut = normalize_rut(str(vals[ri] or '').strip()) if ri is not None else ''
        if _is_active(prot) and rut:
            active_pats += 1
            all_active_ruts.add(rut)

    print(f"Total patients: {total_pats}, active: {active_pats}, active RUTs: {len(all_active_ruts)}")

    # How many MK716 SICI rows have a RUT in active_ruts?
    mk716_in_active = 0
    mk716_has_data = 0
    from process_data import parse_money
    for row in mk716_rows:
        rut = normalize_rut(val_str(row, rut_key)) if rut_key else ''
        folio = val_str(row, folio_key)
        desc = val_str(row, desc_key)
        amt = parse_money(row.get(amount_key))
        if not folio or not desc or amt is None:
            continue
        mk716_has_data += 1
        if rut and rut in all_active_ruts:
            mk716_in_active += 1

    print(f"\nMK716 SICI rows with valid data (folio+desc+amount): {mk716_has_data}")
    print(f"MK716 SICI rows whose RUT is in active_ruts: {mk716_in_active}")
    print(f"=> These {mk716_in_active} rows should become prestaciones in the dashboard")

wb2.close()
