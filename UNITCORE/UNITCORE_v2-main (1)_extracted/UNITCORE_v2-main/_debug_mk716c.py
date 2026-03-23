"""Quick: verify _is_active and _canonical_name for MK3475-716 variations."""
import sys, os
sys.path.insert(0, os.getcwd())
from process_data import (_norm_study_name, _study_name_matches, _study_name_matches_for_filter,
                          ACTIVE_PROTOCOLS)

active_norms_map = {_norm_study_name(n): n for n in ACTIVE_PROTOCOLS}
active_norms = set(active_norms_map.keys())

def _is_active(name):
    return any(_study_name_matches_for_filter(name, an) for an in active_norms)

def _canonical_name(name):
    pn = _norm_study_name(name)
    if pn in active_norms_map:
        return active_norms_map[pn]
    matched = [(len(an), canon) for an, canon in active_norms_map.items() if _study_name_matches(name, an)]
    if matched:
        matched.sort(key=lambda t: t[0], reverse=True)
        return matched[0][1]
    return name

names = [
    '200046 MK3475716 MELANOMA',
    'PROTOCOLO F3 LAB MERCK 3475-716-02 MELANOMA',
    'MK3475-716',
]

for n in names:
    norm = _norm_study_name(n)
    active = _is_active(n)
    canon = _canonical_name(n)
    print(f"'{n}'")
    print(f"  norm='{norm}', _is_active={active}, canonical='{canon}'")

    # Detailed: which active_norm matches?
    for an in active_norms:
        if _study_name_matches_for_filter(n, an):
            print(f"  -> matched active_norm '{an}' (='{active_norms_map[an]}')")
    print()

# Also check patients: are MK3475-716 patient RUTs in the Consolidado?
from process_data import read_xlsx, pick_column, COLUMN_CANDIDATES, val_str, normalize_rut
print("Reading Pacientes...")
pac_rows, pac_headers, pac_sheet = read_xlsx('pacientes')
print(f"Pac: {len(pac_rows)} rows, sheet={pac_sheet}")

pac_study_key = pick_column(pac_headers, COLUMN_CANDIDATES['study'])
pac_rut_key = pick_column(pac_headers, COLUMN_CANDIDATES['patientRut'])
print(f"pac_study_key={pac_study_key}, pac_rut_key={pac_rut_key}")

# Count how many pac rows are for MK3475-716
active_ruts = set()
mk716_pac_ruts = set()
for row in pac_rows:
    study = val_str(row, pac_study_key)
    rut = normalize_rut(val_str(row, pac_rut_key))
    if rut and _is_active(study):
        active_ruts.add(rut)
    if rut and study:
        sn = _norm_study_name(study)
        if 'mk3475716' in sn or '3475716' in sn:
            mk716_pac_ruts.add(rut)
            print(f"  PAC MK716 patient: study='{study}', rut='{rut}'")

print(f"\nTotal active_ruts from Pacientes: {len(active_ruts)}")
print(f"MK3475-716 patient RUTs: {len(mk716_pac_ruts)}")
print(f"Are MK716 RUTs in active_ruts? {mk716_pac_ruts.issubset(active_ruts)}")

# Now: sample SICI rows for MK3475-716 and check if their RUT is in active_ruts
print("\nReading SICI (this takes a moment)...")
sici_rows, sici_headers, sici_sheet = read_xlsx('sici')
folio_key = pick_column(sici_headers, COLUMN_CANDIDATES['folio'])
desc_key = pick_column(sici_headers, COLUMN_CANDIDATES['desc'])
amount_key = pick_column(sici_headers, COLUMN_CANDIDATES['amount'])
study_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
sici_rut_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientRut'])

from process_data import parse_money

mk716_total = 0
mk716_valid = 0
mk716_has_rut = 0
mk716_rut_in_active = 0
mk716_rut_not_in_active = 0
mk716_no_rut = 0
mk716_ruts_in_sici = set()
mk716_ruts_not_active = set()

for row in sici_rows:
    sv = val_str(row, study_key)
    if not sv:
        continue
    sn = sv.lower()
    if not ('3475' in sn and '716' in sn):
        continue
    mk716_total += 1

    folio = val_str(row, folio_key)
    desc = val_str(row, desc_key)
    amt = parse_money(row.get(amount_key))
    if not folio or not desc or amt is None:
        continue
    mk716_valid += 1

    rut = normalize_rut(val_str(row, sici_rut_key)) if sici_rut_key else ''
    if not rut:
        mk716_no_rut += 1
        continue
    mk716_has_rut += 1
    mk716_ruts_in_sici.add(rut)

    if rut in active_ruts:
        mk716_rut_in_active += 1
    else:
        mk716_rut_not_in_active += 1
        mk716_ruts_not_active.add(rut)

print(f"\nMK3475-716 SICI summary:")
print(f"  Total rows: {mk716_total}")
print(f"  Valid (folio+desc+amount): {mk716_valid}")
print(f"  With RUT: {mk716_has_rut}")
print(f"  No RUT: {mk716_no_rut}")
print(f"  RUT in active_ruts: {mk716_rut_in_active}")
print(f"  RUT NOT in active_ruts: {mk716_rut_not_in_active}")
print(f"  Unique SICI RUTs: {mk716_ruts_in_sici}")
print(f"  RUTs not active: {mk716_ruts_not_active}")
print(f"  PAC MK716 RUTs: {mk716_pac_ruts}")
