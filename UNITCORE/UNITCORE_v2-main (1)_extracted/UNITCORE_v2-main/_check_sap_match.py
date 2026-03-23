from python_calamine import CalamineWorkbook
import glob

sici_files = glob.glob('data/sici.xlsx')
wb2 = CalamineWorkbook.from_path(sici_files[0])
sh2 = wb2.get_sheet_by_name('Consulta1')
raw2 = sh2.to_python()
hdr = [str(h).strip() for h in raw2[0]]
trans_idx = next((i for i, h in enumerate(hdr) if h.upper() == 'TRANSACCION'), None)
folio_idx = next((i for i, h in enumerate(hdr) if h.lower() == 'folio'), None)
origen_idx = next((i for i, h in enumerate(hdr) if h.upper() == 'ORIGEN'), None)

print(f'trans_idx={trans_idx}, folio_idx={folio_idx}, origen_idx={origen_idx}')
caja_trans = set()
folio_vals = set()
for r in raw2[1:]:
    origen = str(r[origen_idx]).strip().upper() if origen_idx < len(r) else ''
    if origen == 'CAJA' and trans_idx < len(r) and r[trans_idx] is not None:
        v = r[trans_idx]
        caja_trans.add((type(v).__name__, repr(v)))
    if origen == 'FOLIO' and folio_idx < len(r) and r[folio_idx] is not None:
        v = r[folio_idx]
        folio_vals.add((type(v).__name__, repr(v)))

print(f'\nCAJA TRANSACCION unique: {len(caja_trans)}')
for t, v in sorted(caja_trans)[:10]:
    print(f'  type={t}  val={v}')

print(f'\nFOLIO folio unique: {len(folio_vals)}')
for t, v in sorted(folio_vals)[:10]:
    print(f'  type={t}  val={v}')
