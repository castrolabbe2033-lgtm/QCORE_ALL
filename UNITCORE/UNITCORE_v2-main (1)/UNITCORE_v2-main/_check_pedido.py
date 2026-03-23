from python_calamine import CalamineWorkbook
wb = CalamineWorkbook.from_path('data/sici.xlsx')
print('Sheets:', wb.sheet_names)
for sn in wb.sheet_names[:3]:
    sh = wb.get_sheet_by_name(sn)
    raw = sh.to_python()
    if raw:
        headers = [str(h).strip() for h in raw[0]]
        ped_cols = [h for h in headers if 'pedido' in h.lower() or 'sap' in h.lower() or 'transac' in h.lower()]
        print(f'  Sheet "{sn}" cols: {len(headers)}, pedido/sap/transac: {ped_cols}')
        if ped_cols:
            for col_name in ped_cols:
                ci = headers.index(col_name)
                vals = []
                for r in raw[1:200]:
                    if ci < len(r) and r[ci] is not None and str(r[ci]).strip():
                        vals.append((type(r[ci]).__name__, repr(r[ci])))
                        if len(vals) >= 5: break
                print(f'    {col_name}: samples={vals}')
