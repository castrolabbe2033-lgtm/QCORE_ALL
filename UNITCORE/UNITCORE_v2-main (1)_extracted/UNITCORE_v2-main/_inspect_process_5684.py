from process_data import process_all

TARGET_PEDS = {
    '7304493A', '7304679A', '7304704A', '7304885A', '7305601A',
    '7305703A', '7327643A', '7327709A', '7328584A', '7358892A'
}

result = process_all(active_study_names=['MK5684-004'])
print('ok:', result.get('ok'))
print('patients:', len(result.get('patients') or []))
print('tablaPacientes:', len(result.get('tablaPacientes') or []))
print('siciFiltered:', len(result.get('siciFiltered') or []))
print('report:')
for line in (result.get('report') or [])[:40]:
    print(' ', line)

rows = result.get('siciFiltered') or []
print('\nKeys sample:', list(rows[0].keys())[:40] if rows else [])

matches = [r for r in rows if str(r.get('PEDIDO_SAP') or '').strip().upper() in TARGET_PEDS]
print('\nTarget PEDIDO matches inside siciFiltered:', len(matches))
for r in matches:
    print({
        'PEDIDO_SAP': r.get('PEDIDO_SAP'),
        'STATUS_SAP': r.get('STATUS_SAP'),
        'STATUS_FAC': r.get('STATUS_FAC'),
        'FECHA': r.get('FECHA'),
        'ORIGEN': r.get('ORIGEN'),
        'CONVENIO': r.get('CONVENIO'),
        'ESTUDIO': r.get('ESTUDIO'),
        'N_SCREENING': r.get('N_SCREENING'),
        'RUT_PACIENTE': r.get('RUT_PACIENTE'),
        'PREVISION': r.get('PREVISION'),
        'PRESTACION': r.get('PRESTACION'),
        'TOTAL': r.get('TOTAL'),
    })
