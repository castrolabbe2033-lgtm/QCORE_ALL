"""Check what protocol the backend assigns to our two patients."""
import openpyxl, os, glob

# Find pacientes/consolidado files
pac_files = []
for root, dirs, files in os.walk("data"):
    for f in files:
        fl = f.lower()
        if ('consolid' in fl or 'paciente' in fl or 'registro' in fl) and fl.endswith('.xlsx') and not f.startswith('~'):
            pac_files.append(os.path.join(root, f))

print("=== Pacientes/Consolidado files ===")
for f in pac_files:
    print(f"  {f}")

target_ruts_norm = {'54933118', '173076193'}

def norm_rut(r):
    return str(r).replace('.','').replace('-','').strip()

for path in pac_files:
    print(f"\n=== {path} ===")
    try:
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        for sn in wb.sheetnames:
            ws = wb[sn]
            rows = list(ws.iter_rows(values_only=True))
            if not rows:
                continue
            headers = [str(h or '').strip() for h in rows[0]]
            
            rut_col = next((i for i, h in enumerate(headers) if 'rut' in h.lower() or 'run' in h.lower()), None)
            proto_col = next((i for i, h in enumerate(headers) if any(x in h.lower() for x in ['protocolo', 'convenio', 'estudio', 'protocol'])), None)
            name_col = next((i for i, h in enumerate(headers) if any(x in h.lower() for x in ['nombre', 'paciente'])), None)
            scr_col = next((i for i, h in enumerate(headers) if 'screening' in h.lower()), None)
            
            if rut_col is None:
                continue
                
            found = 0
            for row in rows[1:]:
                rut = norm_rut(row[rut_col] or '')
                if rut in target_ruts_norm:
                    found += 1
                    proto = str(row[proto_col] if proto_col is not None else 'N/A').strip()
                    name = str(row[name_col] if name_col is not None else 'N/A').strip()
                    scr = str(row[scr_col] if scr_col is not None else 'N/A').strip()
                    print(f"  Sheet {sn}: RUT={str(row[rut_col] or '').strip()}, Proto={proto}, Name={name}, Screening={scr}")
            
            if found == 0 and 'pac' in sn.lower():
                print(f"  Sheet {sn}: No matches (headers: {headers[:5]})")
        wb.close()
    except Exception as e:
        print(f"  Error: {e}")

# Also check what _canonical_name does with these
print("\n\n=== Checking SICI CONVENIO values for these patients ===")
sici_path = r"data\sici_filtradobeta.xlsx"
wb = openpyxl.load_workbook(sici_path, read_only=True, data_only=True)
ws = wb['Hoja1']
rows = list(ws.iter_rows(values_only=True))
headers = [str(h or '').strip() for h in rows[0]]

conv_col = 17  # CONVENIO
rut_col = 6

convs = set()
for row in rows[1:]:
    rut = norm_rut(row[rut_col] or '')
    if rut in target_ruts_norm:
        conv = str(row[conv_col] or '').strip()
        convs.add(conv)

print(f"All CONVENIO values for these patients in SICI: {sorted(convs)}")

# Also check: user's 27 pedidos vs what's in SICI
user_pedidos = ['613127A','616650A','615972A','618737A','619023A','7332085A','7332747A','7332934A',
    '7340265A','7347951A','7348983A','7349381A','7349388A','7349555A','7355720A','7356779A',
    '7358893A','7359815A','7362284A','7363033A','7365784A','7376388A','7377226A','7378973A',
    '7380571A','7381068A','7382954A']

# Strip A suffix for matching against SICI
user_pedidos_base = set(p.rstrip('A') for p in user_pedidos)

folio_col_idx = 4   # folio
trans_col_idx = 18  # TRANSACCION
origen_col_idx = 24 # ORIGEN

found_pedidos = set()
not_found = set(user_pedidos_base)
for row in rows[1:]:
    rut = norm_rut(row[rut_col] or '')
    if rut not in target_ruts_norm:
        continue
    origen = str(row[origen_col_idx] or '').strip().upper()
    if origen == 'CAJA':
        trans = str(row[trans_col_idx] or '').strip().replace('.0','')
        if trans in user_pedidos_base:
            found_pedidos.add(trans + 'A')
            not_found.discard(trans)
    elif origen == 'FOLIO':
        folio = str(row[folio_col_idx] or '').strip().replace('.0','')
        if folio in user_pedidos_base:
            found_pedidos.add(folio + 'A')
            not_found.discard(folio)

print(f"\nUser's 27 pedidos found in SICI: {len(found_pedidos)}")
print(f"NOT found in SICI: {sorted(not_found)}")
if not_found:
    print("\nSearching for NOT FOUND pedidos across ALL patients and ALL convenios...")
    for ped_base in sorted(not_found):
        for row in rows[1:]:
            origen = str(row[origen_col_idx] or '').strip().upper()
            if origen == 'CAJA':
                trans = str(row[trans_col_idx] or '').strip().replace('.0','')
                if trans == ped_base:
                    rut = str(row[rut_col] or '').strip()
                    conv = str(row[conv_col] or '').strip()
                    pac = str(row[7] or '').strip()
                    print(f"  {ped_base}A: RUT={rut}, PAC={pac}, CONV={conv}, ORIGEN={origen}")
                    break
            elif origen == 'FOLIO':
                folio = str(row[folio_col_idx] or '').strip().replace('.0','')
                if folio == ped_base:
                    rut = str(row[rut_col] or '').strip()
                    conv = str(row[conv_col] or '').strip()
                    pac = str(row[7] or '').strip()
                    print(f"  {ped_base}A: RUT={rut}, PAC={pac}, CONV={conv}, ORIGEN={origen}")
                    break
        else:
            print(f"  {ped_base}A: NOT FOUND ANYWHERE IN SICI")

wb.close()
