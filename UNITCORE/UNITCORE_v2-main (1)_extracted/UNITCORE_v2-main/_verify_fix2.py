"""Check via HTTP API the processed data for pedido 6596361A."""
import urllib.request, json

url = 'http://127.0.0.1:8000/api/process-all'
req = urllib.request.Request(url, data=b'{}', method='POST',
                              headers={'Content-Type': 'application/json'})
try:
    with urllib.request.urlopen(req, timeout=300) as resp:
        raw = resp.read()
        # Save raw response for analysis
        with open('_verify_output.json', 'wb') as f:
            f.write(raw)
        data = json.loads(raw)
        sici = data.get('siciFiltered', [])
        print(f'Total siciFiltered rows: {len(sici)}')
        
        found = False
        for row in sici:
            ped = str(row.get('PEDIDO_SAP', '')).strip()
            if '6596361' in ped:
                found = True
                print(f'\nFound pedido {ped}:')
                for k in ['ORIGEN', 'STATUS_SAP', 'SAE', 'STATUS_FAC', 'RESUMEN', 'N\u00b0 FACTURA']:
                    print(f'  {k} = {row.get(k, "N/A")}')
        
        if not found:
            print('Pedido 6596361 NOT found in siciFiltered')
        
        # Also show stats
        caja_pend = [r for r in sici if str(r.get('ORIGEN','')).upper() == 'CAJA' 
                     and str(r.get('STATUS_SAP','')).strip() == 'Pendiente']
        print(f'\nCAJA + STATUS_SAP=Pendiente: {len(caja_pend)} rows')
        for r in caja_pend[:3]:
            print(f'  PEDIDO={r.get("PEDIDO_SAP")} STATUS_FAC={r.get("STATUS_FAC")} RESUMEN={r.get("RESUMEN")}')
except Exception as e:
    print(f'Error: {e}')
