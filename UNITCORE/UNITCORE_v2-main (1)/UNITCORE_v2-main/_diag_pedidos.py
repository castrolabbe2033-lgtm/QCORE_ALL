"""Comprehensive diagnostic: list ALL pedidos for CL0040292 and CL0040607 in SICI filtrado."""
import openpyxl, os, glob, json

# Find SICI filtrado file
sici_dir = r"data\sae_ae\GCT1046-06"
sici_files = []
for root, dirs, files in os.walk(sici_dir):
    for f in files:
        if 'sici' in f.lower() and f.endswith('.xlsx') and not f.startswith('~'):
            sici_files.append(os.path.join(root, f))

print("=== SICI files found ===")
for f in sici_files:
    print(f" {f}")

if not sici_files:
    # Try broader search
    for root, dirs, files in os.walk("data"):
        for f in files:
            if 'sici' in f.lower() and 'filtrado' in f.lower() and f.endswith('.xlsx') and not f.startswith('~'):
                sici_files.append(os.path.join(root, f))
    print("Broader search:")
    for f in sici_files:
        print(f" {f}")

# Also check what auth files exist for GCT1046-06
auth_dir = r"data\auth\GCT1046-06"
if os.path.exists(auth_dir):
    print(f"\n=== Auth files in {auth_dir} ===")
    for f in os.listdir(auth_dir):
        print(f"  {f}")

# Read SICI filtrado
target_ruts = {'5493311-8', '54933118', '5.493.311-8', '17307619-3', '173076193', '17.307.619-3'}
target_screenings = {'40292', '40607', 'CL0040292', 'CL0040607', '0040292', '0040607'}

for sici_path in sici_files:
    print(f"\n=== Reading {sici_path} ===")
    wb = openpyxl.load_workbook(sici_path, read_only=True, data_only=True)
    for sn in wb.sheetnames:
        ws = wb[sn]
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            continue
        headers = [str(h or '').strip() for h in rows[0]]
        print(f"\nSheet: {sn}, {len(rows)-1} data rows")
        print(f"Headers: {headers}")
        
        # Find key columns
        rut_col = next((i for i, h in enumerate(headers) if 'rut' in h.lower()), None)
        pac_col = next((i for i, h in enumerate(headers) if 'paciente' in h.lower() and 'rut' not in h.lower()), None)
        origen_col = next((i for i, h in enumerate(headers) if h.upper() == 'ORIGEN'), None)
        folio_col = next((i for i, h in enumerate(headers) if h.lower() == 'folio'), None)
        trans_col = next((i for i, h in enumerate(headers) if 'transac' in h.lower()), None)
        prev_col = next((i for i, h in enumerate(headers) if 'previsi' in h.lower()), None)
        fecha_col = next((i for i, h in enumerate(headers) if h.lower() == 'fecha'), None)
        estado_col = next((i for i, h in enumerate(headers) if h.lower() == 'estado'), None)
        status_sap_col = next((i for i, h in enumerate(headers) if 'status' in h.lower() and 'sap' in h.lower()), None)
        pedido_sap_col = next((i for i, h in enumerate(headers) if 'pedido' in h.lower() and 'sap' in h.lower()), None)
        screening_col = next((i for i, h in enumerate(headers) if 'screening' in h.lower() or headers[i].upper() == 'KEY'), None)
        convenio_col = next((i for i, h in enumerate(headers) if 'convenio' in h.lower()), None)
        
        print(f"Columns: rut={rut_col}, pac={pac_col}, origen={origen_col}, folio={folio_col}, trans={trans_col}, prev={prev_col}, fecha={fecha_col}, estado={estado_col}, status_sap={status_sap_col}, pedido_sap={pedido_sap_col}, screening={screening_col}, convenio={convenio_col}")
        
        # Find patient rows
        patient_rows = []
        for idx, row in enumerate(rows[1:], 2):
            rut_val = str(row[rut_col] if rut_col is not None else '').strip()
            rut_norm = rut_val.replace('.', '').replace('-', '').strip()
            match = False
            if any(r.replace('.', '').replace('-', '') in rut_norm or rut_norm in r.replace('.', '').replace('-', '') for r in target_ruts if len(r) > 3):
                match = True
            if not match and screening_col is not None:
                scr_val = str(row[screening_col] if screening_col is not None else '').strip()
                if any(s in scr_val for s in target_screenings):
                    match = True
            if match:
                patient_rows.append(row)
        
        print(f"\nMatched {len(patient_rows)} rows for target patients")
        
        if not patient_rows:
            continue
        
        # Group by ORIGEN and patient
        from collections import defaultdict
        by_origen_patient = defaultdict(list)
        unique_pedidos = defaultdict(set)
        
        for row in patient_rows:
            origen = str(row[origen_col] if origen_col is not None else 'N/A').strip().upper()
            pac = str(row[pac_col] if pac_col is not None else 'N/A').strip()
            rut = str(row[rut_col] if rut_col is not None else 'N/A').strip()
            folio = str(row[folio_col] if folio_col is not None else '').strip()
            trans = str(row[trans_col] if trans_col is not None else '').strip()
            prev = str(row[prev_col] if prev_col is not None else '').strip()
            fecha = str(row[fecha_col] if fecha_col is not None else '').strip()
            estado = str(row[estado_col] if estado_col is not None else '').strip()
            status_sap = str(row[status_sap_col] if status_sap_col is not None else 'N/A').strip()
            pedido_sap = str(row[pedido_sap_col] if pedido_sap_col is not None else 'N/A').strip()
            convenio = str(row[convenio_col] if convenio_col is not None else '').strip()
            
            key = f"{origen}|{rut}"
            by_origen_patient[key].append({
                'fecha': fecha, 'pac': pac, 'rut': rut, 'origen': origen,
                'folio': folio, 'trans': trans, 'prev': prev, 'estado': estado,
                'status_sap': status_sap, 'pedido_sap': pedido_sap, 'convenio': convenio
            })
            
            # Track unique pedidos
            if origen == 'CAJA' and trans and trans != 'None':
                pedido = trans.replace('.0', '') + 'A'
                unique_pedidos[f"CAJA|{rut}"].add(pedido)
            elif origen == 'FOLIO' and folio and folio != 'None':
                pedido = str(folio).replace('.0', '') + 'A'
                unique_pedidos[f"FOLIO|{rut}"].add(pedido)
        
        # Print summary per group
        print("\n--- BY ORIGEN + PATIENT ---")
        for key, rows_list in sorted(by_origen_patient.items()):
            origen, rut = key.split('|')
            previsions = set(r['prev'] for r in rows_list)
            estados = set(r['estado'] for r in rows_list)
            status_saps = set(r['status_sap'] for r in rows_list)
            convenios = set(r['convenio'] for r in rows_list)
            dates = sorted(set(r['fecha'] for r in rows_list))
            pac = rows_list[0]['pac']
            print(f"\n  {origen} | {rut} ({pac}): {len(rows_list)} rows")
            print(f"    PREVISION: {previsions}")
            print(f"    estado: {estados}")
            print(f"    STATUS_SAP: {status_saps}")
            print(f"    CONVENIO: {convenios}")
            print(f"    Dates: {dates[:5]}...{dates[-2:] if len(dates)>5 else ''}")
        
        print("\n--- UNIQUE PEDIDOS ---")
        total_pedidos = 0
        for key, peds in sorted(unique_pedidos.items()):
            print(f"  {key}: {len(peds)} pedidos")
            for p in sorted(peds):
                print(f"    {p}")
            total_pedidos += len(peds)
        print(f"\n  TOTAL unique pedidos: {total_pedidos}")
        
        # Also check Dec25-Feb26 range
        print("\n--- PEDIDOS Dec2025-Feb2026 ---")
        dec_feb_pedidos = defaultdict(set)
        for row in patient_rows:
            fecha = str(row[fecha_col] if fecha_col is not None else '').strip()
            origen = str(row[origen_col] if origen_col is not None else '').strip().upper()
            rut = str(row[rut_col] if rut_col is not None else '').strip()
            trans = str(row[trans_col] if trans_col is not None else '').strip()
            folio_val = str(row[folio_col] if folio_col is not None else '').strip()
            
            # Check if date is in Dec2025-Feb2026
            in_range = False
            if '2025-12' in fecha or '2025-11' in fecha or '2026-01' in fecha or '2026-02' in fecha:
                in_range = True
            elif 'dec' in fecha.lower() or 'dic' in fecha.lower():
                in_range = True
            # Also handle dd-mm-yyyy format
            parts = fecha.replace('/', '-').split('-')
            if len(parts) == 3:
                try:
                    if len(parts[2]) == 4:  # dd-mm-yyyy
                        m, y = int(parts[1]), int(parts[2])
                    elif len(parts[0]) == 4:  # yyyy-mm-dd
                        m, y = int(parts[1]), int(parts[0])
                    else:
                        m, y = 0, 0
                    if (y == 2025 and m == 12) or (y == 2026 and m in (1, 2)):
                        in_range = True
                except:
                    pass
            
            if in_range:
                if origen == 'CAJA' and trans and trans != 'None':
                    pedido = trans.replace('.0', '') + 'A'
                    dec_feb_pedidos[f"CAJA|{rut}"].add(pedido)
                elif origen == 'FOLIO' and folio_val and folio_val != 'None':
                    pedido = str(folio_val).replace('.0', '') + 'A'
                    dec_feb_pedidos[f"FOLIO|{rut}"].add(pedido)
        
        total_range = 0
        for key, peds in sorted(dec_feb_pedidos.items()):
            print(f"  {key}: {len(peds)} pedidos")
            for p in sorted(peds):
                print(f"    {p}")
            total_range += len(peds)
        print(f"  TOTAL Dec25-Feb26 pedidos: {total_range}")
    
    wb.close()

# Also check how the backend processes this file
print("\n\n=== Checking process_data.py for SICI processing ===")
