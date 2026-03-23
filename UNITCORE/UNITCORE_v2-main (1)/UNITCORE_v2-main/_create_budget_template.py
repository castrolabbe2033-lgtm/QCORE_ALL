"""
Crea la plantilla data/budget_ct_scan.xlsx con los estudios CT SCAN
y las 5 categorías de prestación para que el usuario complete los valores de contrato.
"""
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Budget CT SCAN"

# Estudios CT SCAN activos
ESTUDIOS = [
    "MK3475-587",
    "CA209-8TT",
    "MK2400-001",
    "GCT1046-06",
    "CA224-1093",
    "MK3475-716",
    "CA224-104",
    "MK5684-004",
]

# Categorías CT SCAN (deben coincidir con _CT_SCAN_PATTERNS en process_data.py)
CATEGORIAS = [
    "TC Tórax",
    "TC Abdomen",
    "TC Pelvis",
    "Dosis Contraste",
    "RECIST",
]

# Header style
header_font = Font(bold=True, color="FFFFFF", size=11)
header_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
header_align = Alignment(horizontal="center", vertical="center")
thin_border = Border(
    left=Side(style='thin'),
    right=Side(style='thin'),
    top=Side(style='thin'),
    bottom=Side(style='thin'),
)

# Headers
headers = ["ESTUDIO", "CATEGORIA_CT", "BUDGET"]
for col_idx, h in enumerate(headers, 1):
    cell = ws.cell(row=1, column=col_idx, value=h)
    cell.font = header_font
    cell.fill = header_fill
    cell.alignment = header_align
    cell.border = thin_border

# Data rows
row_idx = 2
for estudio in ESTUDIOS:
    for cat in CATEGORIAS:
        ws.cell(row=row_idx, column=1, value=estudio).border = thin_border
        ws.cell(row=row_idx, column=2, value=cat).border = thin_border
        budget_cell = ws.cell(row=row_idx, column=3, value=0)
        budget_cell.border = thin_border
        budget_cell.number_format = '#,##0'
        row_idx += 1

# Column widths
ws.column_dimensions['A'].width = 18
ws.column_dimensions['B'].width = 20
ws.column_dimensions['C'].width = 15

# Freeze header
ws.freeze_panes = 'A2'

wb.save('data/budget_ct_scan.xlsx')
print(f"✅ Plantilla creada: data/budget_ct_scan.xlsx ({row_idx - 2} filas: {len(ESTUDIOS)} estudios × {len(CATEGORIAS)} categorías)")
print(f"\nCompleta la columna BUDGET con los valores del contrato para cada prestación.")
print(f"Luego ejecuta 'Procesar' en el dashboard para que se apliquen.")
