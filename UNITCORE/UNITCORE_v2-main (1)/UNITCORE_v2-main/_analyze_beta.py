"""Analyze sici_filtradobeta.xlsx and compare with our SICI filtering."""
import sys, os
sys.path.insert(0, os.getcwd())
import openpyxl
from process_data import (read_xlsx, pick_column, COLUMN_CANDIDATES, val_str,
                          normalize_rut, _norm_study_name, _study_name_matches_for_filter,
                          ACTIVE_PROTOCOLS, parse_money, parse_date_to_iso)

# 1) Read the user's filtered file
print("=== SICI FILTRADO BETA (user's file) ===")
wb = openpyxl.load_workbook('data/sici_filtradobeta.xlsx', read_only=True, data_only=True)
print(f"Sheets: {wb.sheetnames}")
ws = wb[wb.sheetnames[0]]
it = ws.iter_rows(values_only=True)
h = next(it, None)
headers_beta = [str(x or '').strip() for x in h]
print(f"Headers ({len(headers_beta)}): {headers_beta[:15]}")
beta_rows = list(it)
print(f"Total rows: {len(beta_rows)}")

# Find key columns
rut_idx = None
study_idx = None
date_idx = None
folio_idx = None
for i, hd in enumerate(headers_beta):
    hl = hd.lower()
    if 'rut' in hl and rut_idx is None:
        rut_idx = i
    if ('convenio' in hl or 'estudio' in hl) and study_idx is None:
        study_idx = i
    if ('fecha' in hl) and date_idx is None:
        date_idx = i
    if 'folio' in hl and folio_idx is None:
        folio_idx = i

print(f"rut_idx={rut_idx} ({headers_beta[rut_idx] if rut_idx is not None else 'N/A'})")
print(f"study_idx={study_idx} ({headers_beta[study_idx] if study_idx is not None else 'N/A'})")
print(f"date_idx={date_idx} ({headers_beta[date_idx] if date_idx is not None else 'N/A'})")
print(f"folio_idx={folio_idx} ({headers_beta[folio_idx] if folio_idx is not None else 'N/A'})")

# Collect unique study names and RUTs from beta
beta_studies = {}
beta_ruts = set()
for vals in beta_rows:
    if study_idx is not None and vals[study_idx]:
        s = str(vals[study_idx]).strip()
        beta_studies[s] = beta_studies.get(s, 0) + 1
    if rut_idx is not None and vals[rut_idx]:
        beta_ruts.add(normalize_rut(str(vals[rut_idx]).strip()))

print(f"\nUnique studies in beta: {len(beta_studies)}")
for name, cnt in sorted(beta_studies.items(), key=lambda x:-x[1]):
    print(f"  '{name}' -> {cnt} rows")
print(f"\nUnique RUTs in beta: {len(beta_ruts)}")
wb.close()

# 2) Now read our SICI processing and compare
print("\n\n=== OUR SICI PROCESSING ===")
print("Reading pacientes (Consolidado)...")

# Build active_ruts from Consolidado (same as process_all)
active_norms = {_norm_study_name(p) for p in ACTIVE_PROTOCOLS}
active_norms_map = {_norm_study_name(n): n for n in ACTIVE_PROTOCOLS}

def _is_active(name):
    if not name:
        return False
    return any(_study_name_matches_for_filter(name, an) for an in active_norms)

pac_path = os.path.join('data', 'pacientes.xlsx')
wb_pac = openpyxl.load_workbook(pac_path, read_only=True, data_only=True)
consol_sheet = next(
    (n for n in wb_pac.sheetnames
     if 'consolidado' in n.lower() and 'historico' not in n.lower() and 'antiguo' not in n.lower()),
    None
)
ws_pac = wb_pac[consol_sheet]
it_pac = ws_pac.iter_rows(values_only=True)
h_pac = next(it_pac, None)
p_headers = [str(x or '').strip() for x in h_pac]

pi = None
ri = None
for i, hd in enumerate(p_headers):
    hl = hd.lower()
    if ('protocolo' in hl or 'estudio' in hl or 'convenio' in hl) and pi is None:
        pi = i
    if 'rut' in hl and ri is None:
        ri = i

active_ruts = set()
all_pac_ruts_by_study = {}
for vals in it_pac:
    if not any(v is not None and str(v).strip() for v in vals[:len(p_headers)]):
        continue
    prot = str(vals[pi] or '').strip() if pi is not None else ''
    rut = normalize_rut(str(vals[ri] or '').strip()) if ri is not None else ''
    if rut and _is_active(prot):
        active_ruts.add(rut)
        all_pac_ruts_by_study.setdefault(prot, set()).add(rut)

print(f"Active RUTs from Consolidado: {len(active_ruts)}")
print(f"Studies with patients:")
for st, ruts in sorted(all_pac_ruts_by_study.items()):
    print(f"  {st}: {len(ruts)} RUTs")
wb_pac.close()

# 3) Check: how many beta RUTs are in our active_ruts?
overlap = beta_ruts & active_ruts
missing = beta_ruts - active_ruts
print(f"\nBeta RUTs in our active_ruts: {len(overlap)} of {len(beta_ruts)}")
print(f"Beta RUTs NOT in our active_ruts: {len(missing)}")
if missing:
    print(f"Missing RUTs (sample): {list(missing)[:20]}")

# 4) Read SICI and simulate our filter
print("\n\nReading SICI (takes ~2 min)...")
sici_rows, sici_headers, sici_sheet = read_xlsx('sici')
print(f"SICI total: {len(sici_rows):,}")

folio_key = pick_column(sici_headers, COLUMN_CANDIDATES['folio'])
desc_key = pick_column(sici_headers, COLUMN_CANDIDATES['desc'])
amount_key = pick_column(sici_headers, COLUMN_CANDIDATES['amount'])
date_key = pick_column(sici_headers, COLUMN_CANDIDATES['date'])
study_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
sici_rut_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientRut'])

print(f"Keys: folio={folio_key}, desc={desc_key}, amount={amount_key}, date={date_key}, study={study_key}, rut={sici_rut_key}")

# Simulate filter with counters per reason
skip_no_data = 0       # missing folio/desc/amount
skip_no_rut_inactive = 0  # no RUT and not active protocol
skip_rut_not_active = 0   # RUT not in active_ruts
skip_rut_protocol_inactive = 0  # RUT in active_ruts but protocol not active
skip_year = 0
passed = 0

# Also check: rows that beta has but we skip
beta_ruts_lower = {r.upper() for r in beta_ruts}

skip_but_in_beta = 0
skip_reasons_beta = {'no_data': 0, 'no_rut_inactive': 0, 'rut_not_active': 0, 'protocol_inactive': 0, 'year': 0}

for row in sici_rows:
    folio = val_str(row, folio_key)
    raw_desc = val_str(row, desc_key)
    amount = parse_money(row.get(amount_key))
    
    row_rut = normalize_rut(val_str(row, sici_rut_key)) if sici_rut_key else ''
    in_beta = row_rut in beta_ruts_lower
    
    if not folio or not raw_desc or amount is None:
        skip_no_data += 1
        if in_beta:
            skip_but_in_beta += 1
            skip_reasons_beta['no_data'] += 1
        continue
    
    raw_study_name = val_str(row, study_key) or 'Sin Estudio'
    
    if active_ruts:
        if not row_rut:
            if not _is_active(raw_study_name):
                skip_no_rut_inactive += 1
                if in_beta:
                    skip_but_in_beta += 1
                    skip_reasons_beta['no_rut_inactive'] += 1
                continue
        else:
            if row_rut not in active_ruts:
                skip_rut_not_active += 1
                if in_beta:
                    skip_but_in_beta += 1
                    skip_reasons_beta['rut_not_active'] += 1
                continue
            if not _is_active(raw_study_name):
                skip_rut_protocol_inactive += 1
                if in_beta:
                    skip_but_in_beta += 1
                    skip_reasons_beta['protocol_inactive'] += 1
                continue
    
    passed += 1

print(f"\n=== FILTER RESULTS ===")
print(f"Passed: {passed:,}")
print(f"Skipped - no data (folio/desc/amount): {skip_no_data:,}")
print(f"Skipped - no RUT + inactive protocol: {skip_no_rut_inactive:,}")
print(f"Skipped - RUT not in active_ruts: {skip_rut_not_active:,}")
print(f"Skipped - RUT active but protocol inactive: {skip_rut_protocol_inactive:,}")
print(f"Skipped - year filter: {skip_year:,}")
print(f"\nRows in beta but skipped by us: {skip_but_in_beta}")
print(f"Reasons: {skip_reasons_beta}")

# 5) Key question: rows where RUT IS in active_ruts but protocol is not _is_active
# These are rows for active patients doing non-protocol services
print(f"\n=== CRITICAL: Active RUT + inactive protocol rows ===")
print(f"These {skip_rut_protocol_inactive:,} rows are from active patients but in non-active protocols/convenios")
# Sample some
sample_count = 0
inactive_protos = {}
for row in sici_rows:
    folio = val_str(row, folio_key)
    raw_desc = val_str(row, desc_key)
    amount = parse_money(row.get(amount_key))
    if not folio or not raw_desc or amount is None:
        continue
    raw_study_name = val_str(row, study_key) or 'Sin Estudio'
    row_rut = normalize_rut(val_str(row, sici_rut_key)) if sici_rut_key else ''
    if row_rut and row_rut in active_ruts and not _is_active(raw_study_name):
        inactive_protos[raw_study_name] = inactive_protos.get(raw_study_name, 0) + 1

print("Non-active protocols/convenios for active patients (top 20):")
for name, cnt in sorted(inactive_protos.items(), key=lambda x:-x[1])[:20]:
    print(f"  '{name}' -> {cnt} rows")
