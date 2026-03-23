"""Check Pacientes worksheets and look for MK3475-716 patients."""
import openpyxl, os
fp = os.path.join('data', 'pacientes.xlsx')
wb = openpyxl.load_workbook(fp, read_only=True, data_only=True)
print(f"Sheets: {wb.sheetnames}")

for sn in wb.sheetnames:
    ws = wb[sn]
    it = ws.iter_rows(values_only=True)
    h = next(it, None)
    if not h:
        print(f"\n[{sn}] - empty")
        continue
    headers = [str(x or '').strip() for x in h]
    rows = list(it)
    print(f"\n[{sn}] {len(rows)} data rows, headers: {headers[:12]}")
    
    # Find protocolo and rut columns
    proto_idx = None
    rut_idx = None
    for i, hdr in enumerate(headers):
        hl = hdr.lower()
        if 'protocolo' in hl or 'estudio' in hl or 'convenio' in hl:
            if proto_idx is None: proto_idx = i
        if 'rut' in hl:
            if rut_idx is None: rut_idx = i
    
    print(f"  protocolo col: {proto_idx} ({headers[proto_idx] if proto_idx is not None else 'N/A'})")
    print(f"  rut col: {rut_idx} ({headers[rut_idx] if rut_idx is not None else 'N/A'})")
    
    # Look for MK3475-716
    found = 0
    for vals in rows:
        if proto_idx is not None and vals[proto_idx]:
            p = str(vals[proto_idx]).lower()
            if '3475' in p and '716' in p:
                found += 1
                rut = str(vals[rut_idx] or '') if rut_idx is not None else ''
                nombre_idx = None
                for i, hdr in enumerate(headers):
                    if 'nombre' in hdr.lower() or 'paciente' in hdr.lower():
                        nombre_idx = i
                        break
                nombre = str(vals[nombre_idx] or '') if nombre_idx is not None else ''
                print(f"  MK716 row: proto='{vals[proto_idx]}', rut='{rut}', nombre='{nombre}'")
    if found == 0:
        print(f"  No MK3475-716 patients in this sheet")

wb.close()
