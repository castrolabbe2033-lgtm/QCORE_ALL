"""Diagnóstico: ¿Por qué Cobrado da $417M en vez de $389M?
Analiza siciFiltered (RESUMEN + TOTAL) y busca posibles causas."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
os.chdir(os.path.dirname(__file__))

from process_data import process_all

print("Ejecutando process_all()...", flush=True)
result = process_all()
print("Done.", flush=True)

sici = result.get('siciFiltered', [])
print(f"\nTotal filas siciFiltered: {len(sici):,}", flush=True)

if not sici:
    print("No hay datos!", flush=True)
    sys.exit(1)

# Detectar claves
first = sici[0]
keys = list(first.keys())
total_key = next((k for k in keys if k.upper() == 'TOTAL'), None)
neto_key = next((k for k in keys if k.upper() == 'NETO'), None)
resumen_key = next((k for k in keys if k.upper() == 'RESUMEN'), None)
status_fac_key = next((k for k in keys if k.upper() == 'STATUS_FAC'), None)
origen_key = next((k for k in keys if k.upper() == 'ORIGEN'), None)
sae_key = next((k for k in keys if k.upper() == 'SAE'), None)

print(f"Clave TOTAL: {total_key}", flush=True)
print(f"Clave NETO: {neto_key}", flush=True)
print(f"Clave RESUMEN: {resumen_key}", flush=True)
print(f"Clave STATUS_FAC: {status_fac_key}", flush=True)
print(f"Clave ORIGEN: {origen_key}", flush=True)
print(f"Clave SAE: {sae_key}", flush=True)

def parse_num(v):
    if v is None:
        return 0
    try:
        return float(v)
    except:
        return 0

# Sumar por RESUMEN usando TOTAL
cobrado_total = 0
pendiente_total = 0
castigar_total = 0
cobrado_count = 0
pendiente_count = 0
castigar_count = 0

# También sumar por RESUMEN usando NETO
cobrado_neto = 0
pendiente_neto = 0
castigar_neto = 0

# Desglose de STATUS_FAC para las filas marcadas como "Cobrado" en RESUMEN
status_fac_in_cobrado = {}
origen_in_cobrado = {}
sae_in_cobrado = {}

for row in sici:
    resumen = str(row.get(resumen_key, '')).strip()
    total_val = parse_num(row.get(total_key))
    neto_val = parse_num(row.get(neto_key))
    status_fac = str(row.get(status_fac_key, '')).strip()
    origen = str(row.get(origen_key, '')).strip()
    sae = str(row.get(sae_key, '')).strip()
    
    if resumen == 'Cobrado':
        cobrado_total += total_val
        cobrado_neto += neto_val
        cobrado_count += 1
        status_fac_in_cobrado[status_fac] = status_fac_in_cobrado.get(status_fac, 0) + 1
        origen_in_cobrado[origen] = origen_in_cobrado.get(origen, 0) + 1
        sae_in_cobrado[sae] = sae_in_cobrado.get(sae, 0) + 1
    elif resumen == 'Pendiente':
        pendiente_total += total_val
        pendiente_neto += neto_val
        pendiente_count += 1
    elif resumen == 'Castigar':
        castigar_total += total_val
        castigar_neto += neto_val
        castigar_count += 1

print(f"\n{'='*60}", flush=True)
print(f"TARJETAS (usando columna TOTAL):", flush=True)
print(f"  Cobrado:   ${cobrado_total:,.0f}  ({cobrado_count} prestaciones)", flush=True)
print(f"  Pendiente: ${pendiente_total:,.0f}  ({pendiente_count} prestaciones)", flush=True)
print(f"  Castigar:  ${castigar_total:,.0f}  ({castigar_count} prestaciones)", flush=True)
print(f"  SUMA:      ${cobrado_total + pendiente_total + castigar_total:,.0f}", flush=True)

print(f"\nTARJETAS (usando columna NETO):", flush=True)
print(f"  Cobrado:   ${cobrado_neto:,.0f}  ({cobrado_count} prestaciones)", flush=True)
print(f"  Pendiente: ${pendiente_neto:,.0f}  ({pendiente_count} prestaciones)", flush=True)
print(f"  Castigar:  ${castigar_neto:,.0f}  ({castigar_count} prestaciones)", flush=True)
print(f"  SUMA:      ${cobrado_neto + pendiente_neto + castigar_neto:,.0f}", flush=True)

print(f"\nDesglose Cobrado por STATUS_FAC:", flush=True)
for k, v in sorted(status_fac_in_cobrado.items(), key=lambda x: -x[1]):
    print(f"  {k}: {v}", flush=True)

print(f"\nDesglose Cobrado por ORIGEN:", flush=True)
for k, v in sorted(origen_in_cobrado.items(), key=lambda x: -x[1]):
    print(f"  {k}: {v}", flush=True)

print(f"\nDesglose Cobrado por SAE:", flush=True)
for k, v in sorted(sae_in_cobrado.items(), key=lambda x: -x[1]):
    print(f"  {k}: {v}", flush=True)

# Diferencia entre TOTAL y NETO para Cobrado
diff = cobrado_total - cobrado_neto
print(f"\nDiferencia Cobrado TOTAL-NETO: ${diff:,.0f} (probablemente IVA)", flush=True)

# Check: ¿Cuánto suman las filas CAJA en Cobrado?
caja_cobrado_total = 0
caja_cobrado_neto = 0
caja_cobrado_count = 0
no_sap_cobrado_total = 0
no_sap_cobrado_count = 0
for row in sici:
    resumen = str(row.get(resumen_key, '')).strip()
    if resumen != 'Cobrado':
        continue
    origen = str(row.get(origen_key, '')).strip()
    status_fac = str(row.get(status_fac_key, '')).strip()
    total_val = parse_num(row.get(total_key))
    neto_val = parse_num(row.get(neto_key))
    if origen == 'CAJA':
        caja_cobrado_total += total_val
        caja_cobrado_neto += neto_val
        caja_cobrado_count += 1
    if status_fac == 'NO_SAP':
        no_sap_cobrado_total += total_val
        no_sap_cobrado_count += 1

print(f"\nCobrado con ORIGEN=CAJA: ${caja_cobrado_total:,.0f} TOTAL / ${caja_cobrado_neto:,.0f} NETO ({caja_cobrado_count} filas)", flush=True)
print(f"Cobrado con STATUS_FAC=NO_SAP: ${no_sap_cobrado_total:,.0f} TOTAL ({no_sap_cobrado_count} filas)", flush=True)
print(f"\nCobrado TOTAL sin CAJA: ${cobrado_total - caja_cobrado_total:,.0f}", flush=True)
print(f"Cobrado NETO sin CAJA: ${cobrado_neto - caja_cobrado_neto:,.0f}", flush=True)

# Prestaciones path (fallback)
data = result.get('dashboardData')
if data and data.get('studies'):
    prest_cobrado = 0
    prest_pendiente = 0
    prest_castigar = 0
    prest_no_sap_skip = 0
    for s in data['studies']:
        for p in s.get('prestaciones', []):
            sf = (p.get('status_fac') or '').upper()
            if sf == 'NO_SAP':
                prest_no_sap_skip += 1
                continue
            r = p.get('resumen', '')
            val = p.get('total') if p.get('total') is not None else p.get('amount', 0)
            if r == 'Cobrado':
                prest_cobrado += val
            elif r == 'Pendiente':
                prest_pendiente += val
            elif r == 'Castigar':
                prest_castigar += val
    print(f"\nFallback path (prestaciones, excluyendo NO_SAP):", flush=True)
    print(f"  Cobrado:   ${prest_cobrado:,.0f}", flush=True)
    print(f"  Pendiente: ${prest_pendiente:,.0f}", flush=True)
    print(f"  Castigar:  ${prest_castigar:,.0f}", flush=True)
    print(f"  NO_SAP excluidas: {prest_no_sap_skip}", flush=True)

print("\nDone.", flush=True)
