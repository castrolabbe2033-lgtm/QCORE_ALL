import pandas as pd
import unicodedata
import re

def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9 ]", " ", s).strip()

print("Cargando sici.xlsx (solo folio, PRESTACION, TOTAL) ...")
df = pd.read_excel(
    "data/sici.xlsx",
    sheet_name="Consulta1",
    usecols=["folio", "PRESTACION", "TOTAL"],
    engine="openpyxl",
    dtype=str
)
print(f"Total filas: {len(df)}")

excluded = []
for i, row in df.iterrows():
    folio  = str(row.get("folio",      "") or "").strip()
    desc   = str(row.get("PRESTACION", "") or "").strip()
    raw_am = str(row.get("TOTAL",      "") or "").strip()

    if folio.lower()  in ("nan", "none", ""): folio  = ""
    if desc.lower()   in ("nan", "none", ""): desc   = ""
    if raw_am.lower() in ("nan", "none", ""): raw_am = ""

    try:
        amount = int(float(raw_am.replace(".", "").replace(",", "."))) if raw_am else None
    except Exception:
        amount = None

    reasons = []
    if not folio:      reasons.append("sin_folio")
    if not desc:       reasons.append("sin_desc")
    if amount is None: reasons.append("sin_monto")
    if not reasons and amount == 0:
        reasons.append("total_0")
    if not reasons:
        n = norm(desc)
        if "especialidad" not in n and re.search(r"consulta\s+med(ica?)?(\s+|$)", n):
            reasons.append("consulta_medica_basica")

    if reasons:
        excluded.append({
            "fila":   i + 2,
            "folio":  folio,
            "desc":   desc,
            "amount": amount,
            "razones": reasons,
        })

print(f"\n{'='*60}")
print(f"Filas excluidas: {len(excluded)}")
print(f"{'='*60}")
for e in excluded:
    print(
        f"  Fila {e['fila']:>6} | folio={e['folio']!r:20} | "
        f"amount={str(e['amount']):>10} | razones={e['razones']} | "
        f"desc={e['desc'][:80]!r}"
    )
