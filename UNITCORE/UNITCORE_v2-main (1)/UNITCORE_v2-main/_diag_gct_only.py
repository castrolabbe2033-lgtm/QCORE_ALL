"""Filter SICI rows for GCT1046-06 only (CONVENIO 200826) and list pedidos Dec25-Feb26."""
import openpyxl
from collections import defaultdict

sici_path = r"data\sici_filtradobeta.xlsx"
wb = openpyxl.load_workbook(sici_path, read_only=True, data_only=True)
ws = wb['Hoja1']
rows = list(ws.iter_rows(values_only=True))
headers = [str(h or '').strip() for h in rows[0]]

rut_col = 6     # RUT_PACIENTE
pac_col = 7     # PACIENTE
origen_col = 24 # ORIGEN
folio_col = 4   # folio
trans_col = 18  # TRANSACCION
prev_col = 16   # PREVISION
fecha_col = 1   # FECHA
convenio_col = 17 # CONVENIO

target_ruts_norm = {'54933118', '173076193'}

def norm_rut(r):
    return str(r).replace('.','').replace('-','').strip()

# Filter: rows matching target patients AND GCT1046-06 convenio
gct_rows = []
all_convenios = set()
for row in rows[1:]:
    rut = norm_rut(row[rut_col] or '')
    if rut not in target_ruts_norm:
        continue
    conv = str(row[convenio_col] or '').strip()
    all_convenios.add(conv)
    if 'GCT1046' in conv.upper() or '200826' in conv:
        gct_rows.append(row)

print(f"ALL convenios for these patients: {sorted(all_convenios)}")
print(f"\nGCT1046-06 rows: {len(gct_rows)}")

# Break down by ORIGEN + patient
by_key = defaultdict(list)
for row in gct_rows:
    origen = str(row[origen_col] or '').strip().upper()
    rut = str(row[rut_col] or '').strip()
    by_key[f"{origen}|{rut}"].append(row)

for key, rows_list in sorted(by_key.items()):
    origen, rut = key.split('|')
    previsions = set(str(r[prev_col] or '').strip() for r in rows_list)
    pac = str(rows_list[0][pac_col] or '').strip()
    print(f"\n  {origen} | {rut} ({pac}): {len(rows_list)} rows")
    print(f"    PREVISION values: {previsions}")
    
    # Unique pedidos
    pedidos = set()
    for r in rows_list:
        if origen == 'CAJA':
            t = str(r[trans_col] or '').strip().replace('.0','')
            if t and t != 'None': pedidos.add(t + 'A')
        elif origen == 'FOLIO':
            f = str(r[folio_col] or '').strip().replace('.0','')
            if f and f != 'None': pedidos.add(f + 'A')
    print(f"    Unique pedidos: {len(pedidos)}")
    
    # Dec25-Feb26 pedidos
    dec_feb = set()
    for r in rows_list:
        fecha = str(r[fecha_col] or '')
        parts = fecha.replace('/','-').split('-')
        in_range = False
        try:
            if len(parts) >= 3:
                if len(parts[0]) == 4:  # yyyy-mm-dd
                    y, m = int(parts[0]), int(parts[1])
                else:
                    y, m = int(parts[2][:4]), int(parts[1])
                if (y == 2025 and m == 12) or (y == 2026 and m in (1, 2)):
                    in_range = True
        except:
            pass
        if in_range:
            if origen == 'CAJA':
                t = str(r[trans_col] or '').strip().replace('.0','')
                if t and t != 'None': dec_feb.add(t + 'A')
            elif origen == 'FOLIO':
                f = str(r[folio_col] or '').strip().replace('.0','')
                if f and f != 'None': dec_feb.add(f + 'A')
    
    print(f"    Dec25-Feb26 pedidos: {len(dec_feb)}")
    for p in sorted(dec_feb):
        print(f"      {p}")

print("\n\n=== TOTAL GCT1046-06 Dec25-Feb26 pedidos ===")
total = 0
for key, rows_list in sorted(by_key.items()):
    origen, rut = key.split('|')
    dec_feb = set()
    for r in rows_list:
        fecha = str(r[fecha_col] or '')
        parts = fecha.replace('/','-').split('-')
        in_range = False
        try:
            if len(parts) >= 3:
                if len(parts[0]) == 4:
                    y, m = int(parts[0]), int(parts[1])
                else:
                    y, m = int(parts[2][:4]), int(parts[1])
                if (y == 2025 and m == 12) or (y == 2026 and m in (1, 2)):
                    in_range = True
        except:
            pass
        if in_range:
            if origen == 'CAJA':
                t = str(r[trans_col] or '').strip().replace('.0','')
                if t and t != 'None': dec_feb.add(t + 'A')
            elif origen == 'FOLIO':
                f = str(r[folio_col] or '').strip().replace('.0','')
                if f and f != 'None': dec_feb.add(f + 'A')
    total += len(dec_feb)
print(f"Total: {total}")

# Now check: what does _isStudyRow actually match? Look at KEY column
print("\n\n=== Checking KEY column values for GCT1046-06 rows ===")
key_col = 0  # KEY
key_values = set(str(r[key_col] or '').strip() for r in gct_rows)
print(f"Unique KEY values: {sorted(key_values)[:10]}")

# Check what study matching logic uses
print("\n=== Checking CONVENIO matching in dashboard ===")
for row in gct_rows[:3]:
    conv = str(row[convenio_col] or '').strip()
    key_val = str(row[key_col] or '').strip()
    print(f"  KEY={key_val}, CONVENIO={conv}")

wb.close()
