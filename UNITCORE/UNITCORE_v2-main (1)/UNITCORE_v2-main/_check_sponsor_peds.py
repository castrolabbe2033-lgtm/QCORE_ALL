import openpyxl, re
TARGET = ['7304493A','7304679A','7304704A','7304885A','7305601A','7305703A','7327643A','7327709A','7328584A','7358892A']
wb = openpyxl.load_workbook('data/sap.xlsx', data_only=True, read_only=True)
ws = wb.active
headers = [str(c.value or '').strip() for c in next(ws.iter_rows(min_row=1, max_row=1))]
ped_idx = headers.index('Pedido de cliente')
sol_idx = headers.index('Solicitante')
est_idx = headers.index('Estado global')
for row in ws.iter_rows(min_row=2, values_only=True):
    ped = str(row[ped_idx] or '').strip()
    if ped in TARGET:
        print({'PEDIDO': ped, 'SOLICITANTE': row[sol_idx], 'ESTADO': row[est_idx]})
wb.close()
