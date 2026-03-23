import json
import os
import posixpath
import re
import shutil
import traceback
import unicodedata
from datetime import datetime, date, time
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse


ROOT_DIR = os.path.abspath(os.path.dirname(__file__))
DATA_DIR = os.path.join(ROOT_DIR, "data")
BASES_DIR = os.path.join(ROOT_DIR, "Bases")
PRESTACIONES_FILE = os.path.join(DATA_DIR, "prestaciones.json")

KIND_FILE_RULES = {
    "pacientes": {
        "required_any": ["paciente", "pacientes", "uido"],
        "bonus": ["base", "datos", "vigente", "consolidado"],
    },
    "sici": {
        "required_any": ["sici", "protocolo", "protocolos", "consulta"],
        "bonus": ["enero", "base", "datos"],
    },
    "sap": {
        "required_any": ["sap", "pedido", "pedidos", "cliente"],
        "bonus": ["orden", "clientes"],
    },
    "sae": {
        "required_any": ["sae", "saes"],
        "bonus": ["resumen", "evento", "adverso"],
    },
    "facturacion": {
        "required_any": ["facturacion", "facturacion", "fac", "export"],
        "bonus": ["prestaciones", "resumen", "base"],
    },
    "regulatorio": {
        "required_any": ["regulatorio", "reg", "regulatoria"],
        "bonus": ["base", "data", "datos"],
    },
}


def _normalize_text(value: str) -> str:
    s = unicodedata.normalize("NFD", str(value or ""))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return s.strip()


def _build_file_info(fp: str, ready_for_process: bool, detection: str) -> dict:
    import datetime
    mtime = os.path.getmtime(fp)
    dt = datetime.datetime.fromtimestamp(mtime)
    rel = os.path.relpath(fp, ROOT_DIR).replace("\\", "/")
    return {
        "file": rel,
        "name": os.path.basename(fp),
        "bytes": os.path.getsize(fp),
        "modified": dt.strftime("%d/%m/%Y %H:%M"),
        "readyForProcess": ready_for_process,
        "detection": detection,
    }


def _scan_fuzzy_kind_in_dir(kind: str, dirpath: str) -> dict | None:
    if not os.path.isdir(dirpath):
        return None
    rules = KIND_FILE_RULES.get(kind, {})
    required_any = rules.get("required_any", [])
    bonus = rules.get("bonus", [])
    candidates = []
    for name in os.listdir(dirpath):
        low = name.lower()
        if not (low.endswith(".xlsx") or low.endswith(".xls")):
            continue
        fp = os.path.join(dirpath, name)
        if not os.path.isfile(fp):
            continue
        normalized = _normalize_text(os.path.splitext(name)[0])
        if required_any and not any(tok in normalized for tok in required_any):
            continue
        score = sum(1 for tok in required_any if tok in normalized) + sum(1 for tok in bonus if tok in normalized)
        candidates.append((score, fp))

    if not candidates:
        return None

    candidates.sort(key=lambda item: (item[0], os.path.getmtime(item[1])), reverse=True)
    return _build_file_info(candidates[0][1], False, "folder-fuzzy")


def _find_kind_file(kind: str) -> dict | None:
    # 1) Preferred: canonical data/<kind>.xlsx|xls (ready to process directly)
    for ext in (".xlsx", ".xls"):
        fp = os.path.join(DATA_DIR, f"{kind}{ext}")
        if os.path.isfile(fp):
            return _build_file_info(fp, True, "data-exact")

    # 2) Fuzzy detect in Bases/ (presence only, not auto-imported)
    in_bases = _scan_fuzzy_kind_in_dir(kind, BASES_DIR)
    if in_bases:
        return in_bases

    # 3) Fuzzy detect in project root folder (fallback)
    return _scan_fuzzy_kind_in_dir(kind, ROOT_DIR)


def _prepare_detected_files_for_processing() -> dict:
    """Copy detected files (Bases/root) into data/<kind>.xlsx|xls for one-click processing."""
    os.makedirs(DATA_DIR, exist_ok=True)
    kinds = ["sap", "sici", "pacientes", "sae", "facturacion", "regulatorio"]
    prepared = []
    already_ready = []
    missing = []
    errors = []

    for kind in kinds:
        info = _find_kind_file(kind)
        if not info:
            missing.append(kind)
            continue

        if info.get("readyForProcess"):
            already_ready.append(kind)
            continue

        rel_src = info.get("file", "")
        if not rel_src:
            missing.append(kind)
            continue

        src = os.path.abspath(os.path.join(ROOT_DIR, rel_src.replace("/", os.sep)))
        if not src.startswith(ROOT_DIR) or not os.path.isfile(src):
            errors.append(f"{kind}: origen invalido ({rel_src})")
            continue

        ext = os.path.splitext(src)[1].lower()
        if ext not in {".xlsx", ".xls"}:
            errors.append(f"{kind}: extension no soportada ({ext})")
            continue

        dst = os.path.join(DATA_DIR, f"{kind}{ext}")
        try:
            shutil.copy2(src, dst)
            prepared.append(kind)
        except Exception as e:
            errors.append(f"{kind}: {type(e).__name__}: {e}")

    return {
        "ok": True,
        "preparedKinds": prepared,
        "alreadyReadyKinds": already_ready,
        "missingKinds": missing,
        "errors": errors,
    }


class _SafeEncoder(json.JSONEncoder):
    """Handle datetime/date objects that may slip into JSON responses."""
    def default(self, obj):
        if isinstance(obj, datetime):
            return obj.strftime('%Y-%m-%d %H:%M:%S')
        if isinstance(obj, date):
            return obj.isoformat()
        if isinstance(obj, time):
            return obj.strftime('%H:%M:%S')
        return super().default(obj)


# ───────────────── Prestaciones (Maestro de Costos) ─────────────────
def _load_prestaciones() -> dict:
    """Load prestaciones master data from JSON file."""
    if os.path.isfile(PRESTACIONES_FILE):
        with open(PRESTACIONES_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"prestaciones": [], "costos": [], "next_id": 1}


def _save_prestaciones(data: dict) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(PRESTACIONES_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def _import_prestaciones_from_bytes(file_bytes: bytes, filename: str) -> dict:
    """Process CSV or Excel bytes and upsert prestaciones + costos.
    Expected columns: codigo, nombre, costo_consolidado, año_vigencia
    Returns {ok, created, updated, errors, total_rows}.
    """
    import io
    rows = []
    lower_name = filename.lower()

    if lower_name.endswith(".csv"):
        import csv
        text = file_bytes.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        for r in reader:
            rows.append({k.strip().lower(): v.strip() for k, v in r.items() if k})
    elif lower_name.endswith((".xlsx", ".xls")):
        try:
            from python_calamine import CalamineWorkbook
            wb = CalamineWorkbook.from_filelike(io.BytesIO(file_bytes))
            sheet = wb.sheet_names[0]
            data_rows = wb.get_sheet_by_name(sheet).to_python()
            if len(data_rows) < 2:
                return {"ok": False, "error": "El archivo no tiene filas de datos"}
            headers = [str(h).strip().lower() for h in data_rows[0]]
            for dr in data_rows[1:]:
                row = {}
                for i, h in enumerate(headers):
                    row[h] = str(dr[i]).strip() if i < len(dr) and dr[i] is not None else ""
                rows.append(row)
        except ImportError:
            import openpyxl
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
            ws = wb.active
            all_rows = list(ws.iter_rows(values_only=True))
            wb.close()
            if len(all_rows) < 2:
                return {"ok": False, "error": "El archivo no tiene filas de datos"}
            headers = [str(h).strip().lower() for h in all_rows[0] if h]
            for dr in all_rows[1:]:
                row = {}
                for i, h in enumerate(headers):
                    val = dr[i] if i < len(dr) else None
                    row[h] = str(val).strip() if val is not None else ""
                rows.append(row)
    else:
        return {"ok": False, "error": "Formato no soportado. Use CSV o Excel (.xlsx)"}

    if not rows:
        return {"ok": False, "error": "El archivo está vacío"}

    # Validate required columns
    required = {"codigo", "nombre", "costo_consolidado"}
    first_keys = set(rows[0].keys())
    # Allow some aliases
    alias_map = {
        "código": "codigo", "cod": "codigo", "code": "codigo",
        "descripcion": "nombre", "descripción": "nombre", "name": "nombre",
        "costo": "costo_consolidado", "cost": "costo_consolidado", "precio": "costo_consolidado",
        "año": "año_vigencia", "anio": "año_vigencia", "ano": "año_vigencia",
        "year": "año_vigencia", "vigencia": "año_vigencia", "anio_vigencia": "año_vigencia",
        "ano_vigencia": "año_vigencia",
        "prestacion": "prestacion", "prestación": "prestacion",
        "neto": "neto",
    }
    # Normalize column names
    for r in rows:
        new_r = {}
        for k, v in list(r.items()):
            nk = alias_map.get(k, k)
            new_r[nk] = v
        r.clear()
        r.update(new_r)

    first_keys = set(rows[0].keys())

    # --- Auto-detect SICI format: has CODIGO + PRESTACION + NETO columns ---
    is_sici = "codigo" in first_keys and "prestacion" in first_keys and "neto" in first_keys
    if is_sici:
        return _import_sici_from_rows(rows)

    missing = required - first_keys
    if missing:
        return {"ok": False, "error": f"Columnas faltantes: {', '.join(sorted(missing))}. "
                f"Se requieren: codigo, nombre, costo_consolidado. Encontradas: {', '.join(sorted(first_keys))}"}

    current_year = datetime.now().year
    db = _load_prestaciones()
    prest_map = {p["codigo"]: p for p in db["prestaciones"]}
    created = 0
    updated = 0
    errors = []
    comparisons = []  # {codigo, nombre, año, costo_anterior, costo_nuevo, cambio}

    for i, r in enumerate(rows, start=2):
        codigo = r.get("codigo", "").strip()
        nombre = r.get("nombre", "").strip()
        costo_str = r.get("costo_consolidado", "").strip().replace(",", ".")
        anio_str = r.get("año_vigencia", "").strip()

        if not codigo:
            errors.append(f"Fila {i}: código vacío, omitida")
            continue
        try:
            costo = round(float(costo_str), 2)
        except (ValueError, TypeError):
            errors.append(f"Fila {i} ({codigo}): costo inválido '{costo_str}'")
            continue
        try:
            anio = int(float(anio_str)) if anio_str else current_year
        except (ValueError, TypeError):
            anio = current_year

        # Upsert prestación
        is_new = codigo not in prest_map
        if is_new:
            prest = {"id": db["next_id"], "codigo": codigo, "nombre": nombre}
            db["next_id"] += 1
            db["prestaciones"].append(prest)
            prest_map[codigo] = prest
            created += 1
        else:
            prest = prest_map[codigo]
            if nombre:
                prest["nombre"] = nombre

        # Find existing cost for comparison
        existing_costo = None
        for c in db["costos"]:
            if c["prestacion_id"] == prest["id"] and c["año_vigencia"] == anio:
                existing_costo = c
                break

        old_cost = existing_costo["costo_consolidado"] if existing_costo else None
        ref_year = anio
        # If no cost for this exact year, find latest year as reference
        if old_cost is None and not is_new:
            best_ref = None
            for c in db["costos"]:
                if c["prestacion_id"] == prest["id"] and c["costo_consolidado"] is not None:
                    if best_ref is None or c["año_vigencia"] > best_ref["año_vigencia"]:
                        best_ref = c
            if best_ref:
                old_cost = best_ref["costo_consolidado"]
                ref_year = best_ref["año_vigencia"]

        diff_pct = None
        if old_cost and old_cost > 0:
            diff_pct = round(((costo - old_cost) / old_cost) * 100, 1)
        comparisons.append({
            "codigo": codigo,
            "nombre": nombre or (prest["nombre"] if not is_new else ""),
            "año": anio,
            "costo_anterior": old_cost,
            "año_referencia": ref_year if old_cost else None,
            "costo_nuevo": costo,
            "cambio_pct": diff_pct,
            "tipo": "nuevo" if is_new else ("actualizado" if existing_costo else "nuevo_costo"),
        })

        if existing_costo:
            existing_costo["costo_consolidado"] = costo
            existing_costo["fecha_actualizacion"] = datetime.now().strftime("%Y-%m-%d")
            updated += 1
        else:
            db["costos"].append({
                "prestacion_id": prest["id"],
                "costo_consolidado": costo,
                "año_vigencia": anio,
                "estado_activo": True,
                "fecha_creacion": datetime.now().strftime("%Y-%m-%d"),
                "fecha_actualizacion": datetime.now().strftime("%Y-%m-%d"),
            })
            if not is_new:
                updated += 1

    _save_prestaciones(db)
    return {
        "ok": True,
        "total_rows": len(rows),
        "created": created,
        "updated": updated,
        "errors": errors[:20],
        "total_errors": len(errors),
        "comparisons": comparisons,
    }


def _import_sici_from_rows(rows: list) -> dict:
    """Process rows in SICI format (CODIGO, PRESTACION, NETO, AÑO).
    Groups by CODIGO+AÑO, computes median NETO, upserts into prestaciones.
    Works for both drag-drop uploaded files and server-side sici.xlsx.
    """
    import statistics

    # Group by (codigo, año) → collect NETO values
    groups: dict[tuple, list[float]] = {}
    names: dict[str, str] = {}
    skipped = 0
    current_year = datetime.now().year

    for r in rows:
        codigo = str(r.get("codigo", "")).strip()
        if not codigo:
            skipped += 1
            continue
        try:
            neto = float(str(r.get("neto", "0")).replace(",", ".").replace(" ", ""))
        except (ValueError, TypeError):
            skipped += 1
            continue
        if neto <= 0:
            skipped += 1
            continue

        # Year: try año column, then fecha column
        anio_str = str(r.get("año_vigencia", r.get("año", r.get("ano", "")))).strip()
        try:
            anio = int(float(anio_str)) if anio_str else current_year
        except (ValueError, TypeError):
            anio = current_year

        nombre = str(r.get("prestacion", "")).strip()
        if nombre:
            names[codigo] = nombre

        key = (codigo, anio)
        groups.setdefault(key, []).append(neto)

    if not groups:
        return {"ok": False, "error": f"No se encontraron registros válidos. {skipped} filas descartadas (sin código o NETO ≤ 0)."}

    # Upsert into prestaciones.json
    db = _load_prestaciones()
    prest_map = {p["codigo"]: p for p in db["prestaciones"]}
    today = datetime.now().strftime("%Y-%m-%d")
    created = 0
    updated = 0
    years_found = set()

    for (codigo, anio), netos in groups.items():
        median_neto = round(statistics.median(netos), 2)
        years_found.add(anio)

        if codigo not in prest_map:
            prest = {"id": db["next_id"], "codigo": codigo, "nombre": names.get(codigo, codigo)}
            db["next_id"] += 1
            db["prestaciones"].append(prest)
            prest_map[codigo] = prest
            created += 1
        else:
            prest = prest_map[codigo]
            if codigo in names and names[codigo]:
                prest["nombre"] = names[codigo]

        existing_costo = None
        for c in db["costos"]:
            if c["prestacion_id"] == prest["id"] and c["año_vigencia"] == anio:
                existing_costo = c
                break
        if existing_costo:
            existing_costo["costo_consolidado"] = median_neto
            existing_costo["fecha_actualizacion"] = today
            updated += 1
        else:
            db["costos"].append({
                "prestacion_id": prest["id"],
                "costo_consolidado": median_neto,
                "año_vigencia": anio,
                "estado_activo": True,
                "fecha_creacion": today,
                "fecha_actualizacion": today,
                "transacciones": len(netos),
            })

    _save_prestaciones(db)
    years_sorted = sorted(years_found)
    total_codes = len(set(k[0] for k in groups.keys()))
    print(f"[SICI Upload] Done: {total_codes} códigos, {len(years_sorted)} años, "
          f"{created} nuevos, {updated} actualizados, {skipped} descartados")
    return {
        "ok": True,
        "message": f"Formato SICI detectado. {total_codes} códigos procesados, "
                   f"años {years_sorted[0]}-{years_sorted[-1]}, "
                   f"{created} nuevos, {updated} actualizados.",
        "total_rows": len(rows),
        "total_codes": total_codes,
        "years_found": years_sorted,
        "created": created,
        "updated": updated,
        "skipped": skipped,
        "errors": [],
        "total_errors": 0,
    }


def _import_prestaciones_from_sici() -> dict:
    """Read the SICI xlsx (Consulta1 sheet), group by CODIGO+AÑO,
    compute median NETO per unique code/year, and upsert into prestaciones.
    Returns {ok, total_codes, years_found, created, updated, errors, total_errors}.
    """
    from process_data import read_xlsx
    import statistics

    print("[SICI→Maestro] Starting SICI import...")
    rows, headers, sheet = read_xlsx('sici')
    if not rows:
        return {"ok": False, "error": "No se encontró data/sici.xlsx o la hoja está vacía"}

    # Detect column names (case-insensitive)
    h_lower = {h.strip().lower(): h for h in headers}
    col_codigo = None
    col_nombre = None
    col_neto = None
    col_anio = None
    col_fecha = None
    for alias, key in [(('codigo', 'código', 'cod'), 'codigo'),
                       (('prestacion', 'prestación', 'descripcion'), 'nombre'),
                       (('neto', 'monto', 'importe'), 'neto'),
                       (('año', 'anio', 'ano', 'year'), 'anio'),
                       (('fecha',), 'fecha')]:
        for a in alias:
            if a in h_lower:
                if key == 'codigo': col_codigo = h_lower[a]
                elif key == 'nombre': col_nombre = h_lower[a]
                elif key == 'neto': col_neto = h_lower[a]
                elif key == 'anio': col_anio = h_lower[a]
                elif key == 'fecha': col_fecha = h_lower[a]
                break

    if not col_codigo:
        return {"ok": False, "error": f"No se encontró columna CODIGO en SICI. Columnas: {headers[:15]}"}
    if not col_neto:
        return {"ok": False, "error": f"No se encontró columna NETO en SICI. Columnas: {headers[:15]}"}

    # Group by (CODIGO, AÑO) → list of NETO values
    from collections import defaultdict
    groups = defaultdict(lambda: {"netos": [], "nombre": "", "count": 0})
    skipped = 0
    current_year = datetime.now().year

    for row in rows:
        codigo_raw = row.get(col_codigo)
        if codigo_raw is None or str(codigo_raw).strip() == '':
            skipped += 1
            continue
        codigo = str(codigo_raw).strip()

        # Parse NETO
        neto_raw = row.get(col_neto)
        try:
            neto = float(neto_raw) if neto_raw is not None else 0.0
        except (ValueError, TypeError):
            try:
                neto = float(str(neto_raw).replace(',', '.').strip())
            except (ValueError, TypeError):
                skipped += 1
                continue
        if neto <= 0:
            skipped += 1
            continue

        # Parse AÑO
        anio = None
        if col_anio:
            anio_raw = row.get(col_anio)
            try:
                anio = int(float(anio_raw)) if anio_raw is not None else None
            except (ValueError, TypeError):
                anio = None
        if anio is None and col_fecha:
            fecha_raw = row.get(col_fecha)
            if fecha_raw:
                try:
                    if isinstance(fecha_raw, (datetime, date)):
                        anio = fecha_raw.year
                    else:
                        fs = str(fecha_raw).strip()
                        # Try dd-mm-yyyy or yyyy-mm-dd
                        for fmt in ('%d-%m-%Y', '%Y-%m-%d', '%d/%m/%Y'):
                            try:
                                anio = datetime.strptime(fs[:10], fmt).year
                                break
                            except ValueError:
                                continue
                except Exception:
                    pass
        if anio is None or anio < 2000 or anio > 2099:
            skipped += 1
            continue

        nombre = str(row.get(col_nombre, '')).strip() if col_nombre else ''
        key = (codigo, anio)
        groups[key]["netos"].append(neto)
        groups[key]["count"] += 1
        if nombre and (not groups[key]["nombre"] or len(nombre) > len(groups[key]["nombre"])):
            groups[key]["nombre"] = nombre

    if not groups:
        return {"ok": False, "error": f"No se encontraron datos válidos. Filas omitidas: {skipped}"}

    # Build consolidated data and upsert
    db = _load_prestaciones()
    prest_map = {p["codigo"]: p for p in db["prestaciones"]}
    created = 0
    updated = 0
    errors = []
    years_found = set()

    for (codigo, anio), info in sorted(groups.items()):
        netos = info["netos"]
        nombre = info["nombre"] or codigo
        costo = round(statistics.median(netos), 2)
        years_found.add(anio)

        # Upsert prestación
        if codigo not in prest_map:
            prest = {"id": db["next_id"], "codigo": codigo, "nombre": nombre}
            db["next_id"] += 1
            db["prestaciones"].append(prest)
            prest_map[codigo] = prest
            created += 1
        else:
            prest = prest_map[codigo]
            if nombre and len(nombre) > len(prest.get("nombre", "")):
                prest["nombre"] = nombre

        # Upsert costo for year
        existing_costo = None
        for c in db["costos"]:
            if c["prestacion_id"] == prest["id"] and c["año_vigencia"] == anio:
                existing_costo = c
                break
        today = datetime.now().strftime("%Y-%m-%d")
        if existing_costo:
            existing_costo["costo_consolidado"] = costo
            existing_costo["fecha_actualizacion"] = today
            existing_costo["transacciones"] = len(netos)
            updated += 1
        else:
            db["costos"].append({
                "prestacion_id": prest["id"],
                "costo_consolidado": costo,
                "año_vigencia": anio,
                "estado_activo": True,
                "fecha_creacion": today,
                "fecha_actualizacion": today,
                "transacciones": len(netos),
            })
            if codigo in prest_map and existing_costo is None:
                if created == 0 or prest_map[codigo] not in db["prestaciones"][-created:]:
                    updated += 1

    _save_prestaciones(db)
    years_sorted = sorted(years_found)
    total_codes = len(set(k[0] for k in groups.keys()))
    print(f"[SICI→Maestro] Done: {total_codes} códigos, {len(years_sorted)} años ({years_sorted[0]}-{years_sorted[-1]}), "
          f"{created} nuevos, {updated} actualizados, {skipped} filas descartadas")
    return {
        "ok": True,
        "total_codes": total_codes,
        "total_cost_entries": len(groups),
        "years_found": years_sorted,
        "created": created,
        "updated": updated,
        "skipped": skipped,
        "total_prestaciones": len(db["prestaciones"]),
        "total_costos": len(db["costos"]),
    }


def _get_prestaciones_consolidated(year: int | None = None) -> list:
    """Return prestaciones with their cost for the given year (or latest)."""
    db = _load_prestaciones()
    current_year = datetime.now().year
    target_year = year or current_year
    result = []
    for p in db["prestaciones"]:
        # Find cost for target year
        target_cost = None
        latest_cost = None
        latest_year = 0
        for c in db["costos"]:
            if c["prestacion_id"] == p["id"]:
                if c["año_vigencia"] == target_year:
                    target_cost = c
                if c["año_vigencia"] > latest_year:
                    latest_year = c["año_vigencia"]
                    latest_cost = c
        cost_entry = target_cost or latest_cost
        result.append({
            "id": p["id"],
            "codigo": p["codigo"],
            "nombre": p["nombre"],
            "costo_consolidado": cost_entry["costo_consolidado"] if cost_entry else None,
            "año_vigencia": cost_entry["año_vigencia"] if cost_entry else None,
            "estado_activo": cost_entry.get("estado_activo", True) if cost_entry else False,
            "fecha_actualizacion": cost_entry.get("fecha_actualizacion") if cost_entry else None,
            "es_año_solicitado": bool(target_cost),
        })
    return result


def _get_prestaciones_years() -> list:
    """Return sorted list of all years that have cost data."""
    db = _load_prestaciones()
    years = sorted(set(c["año_vigencia"] for c in db["costos"]), reverse=True)
    return years


def _json(handler: SimpleHTTPRequestHandler, status: int, payload: dict) -> None:
    body = json.dumps(payload, ensure_ascii=False, cls=_SafeEncoder).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    handler.wfile.write(body)


def _json_stream(handler, status: int, payload: dict) -> None:
    """Stream large JSON responses without building the entire string in memory."""
    body = json.dumps(payload, ensure_ascii=False, cls=_SafeEncoder).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    # Write in chunks to avoid socket issues with large payloads
    offset = 0
    chunk_size = 1024 * 512  # 512KB chunks
    while offset < len(body):
        handler.wfile.write(body[offset:offset + chunk_size])
        offset += chunk_size


def read_xlsx_file(kind: str, sheet_hint: str | None = None) -> dict:
    """Read an xlsx file from data/ and return {ok, rows, headers, sheet, totalRows}.
    Uses python-calamine (Rust) for speed."""
    filepath = None
    for ext in (".xlsx", ".xls"):
        fp = os.path.join(DATA_DIR, f"{kind}{ext}")
        if os.path.isfile(fp):
            filepath = fp
            break
    if not filepath:
        return {"ok": False, "not_found": True, "error": f"File not found: data/{kind}.xlsx"}

    try:
        from python_calamine import CalamineWorkbook
        from process_data import _pick_target_sheet

        wb = CalamineWorkbook.from_path(filepath)
        sheet_names = wb.sheet_names

        target_sheet = _pick_target_sheet(kind, sheet_names, sheet_hint)

        if not target_sheet:
            return {"ok": False, "error": f"No sheets found in {kind}"}

        raw = wb.get_sheet_by_name(target_sheet).to_python()
        if not raw:
            return {"ok": True, "rows": [], "headers": [], "sheet": target_sheet, "totalRows": 0}

        # For regulatorio, scan for real header row
        start_idx = 0
        header_raw = raw[0]
        if kind == "regulatorio":
            for i in range(min(11, len(raw))):
                cleaned = [str(h).strip().lower() for h in raw[i] if h is not None and str(h).strip()]
                if any("estudio" in c for c in cleaned) and len(cleaned) >= 5:
                    header_raw = raw[i]
                    start_idx = i
                    break

        headers = [str(h or f"col_{i}").strip() for i, h in enumerate(header_raw)]
        n_cols = len(headers)

        data_rows = []
        for vals in raw[start_idx + 1:]:
            if not any(v is not None and str(v).strip() for v in vals[:n_cols]):
                continue
            row_dict = {}
            for i in range(min(len(vals), n_cols)):
                val = vals[i]
                if isinstance(val, datetime):
                    val = val.strftime("%d-%m-%Y")
                elif isinstance(val, date):
                    val = val.strftime("%d-%m-%Y")
                row_dict[headers[i]] = val
            data_rows.append(row_dict)

        print(f"[read_xlsx] {kind} -> sheet '{target_sheet}': {len(data_rows)} rows, {len(headers)} cols")
        return {
            "ok": True,
            "rows": data_rows,
            "headers": headers,
            "sheet": target_sheet,
            "totalRows": len(data_rows),
            "allSheets": sheet_names,
        }
    except Exception as e:
        traceback.print_exc()
        return {"ok": False, "error": f"{type(e).__name__}: {e}"}


class Handler(SimpleHTTPRequestHandler):
    # Serve files from project root
    def translate_path(self, path: str) -> str:
        # Largely based on SimpleHTTPRequestHandler.translate_path
        parsed = urlparse(path)
        path = parsed.path
        path = posixpath.normpath(path)
        words = path.split("/")
        words = [w for w in words if w]
        full_path = ROOT_DIR
        for word in words:
            word = os.path.basename(word)
            full_path = os.path.join(full_path, word)
        return full_path

    def end_headers(self) -> None:
        # Useful defaults for local dev
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)

        # API: Maestro de Prestaciones (Costos Consolidados)
        if parsed.path == "/api/prestaciones":
            qs = parse_qs(parsed.query)
            year_str = (qs.get("year", [""])[0] or "").strip()
            year = int(year_str) if year_str.isdigit() else None
            data = _get_prestaciones_consolidated(year)
            years = _get_prestaciones_years()
            _json(self, HTTPStatus.OK, {"ok": True, "prestaciones": data, "years": years,
                                         "total": len(data), "year_filter": year})
            return

        # API: Process only pacientes file (moved to POST to receive study names)
        if parsed.path == "/api/process-pacientes":
            _json(self, HTTPStatus.METHOD_NOT_ALLOWED, {"ok": False, "error": "Use POST"})
            return

        # API: Process all files server-side and return aggregated results
        if parsed.path == "/api/process-all":
            _json(self, HTTPStatus.METHOD_NOT_ALLOWED, {"ok": False, "error": "Use POST"})
            return

        # API: Read xlsx file server-side (for large files like SICI)
        if parsed.path == "/api/read-xlsx":
            qs = parse_qs(parsed.query)
            kind = (qs.get("kind", [""])[0] or "").strip().lower()
            if kind not in {"sap", "sici", "pacientes", "sae", "regulatorio", "facturacion"}:
                _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid kind"})
                return
            sheet = qs.get("sheet", [None])[0]
            print(f"[API] Reading {kind}...")
            result = read_xlsx_file(kind, sheet)
            if result.get("ok"):
                _json_stream(self, HTTPStatus.OK, result)
            elif result.get("not_found"):
                # File hasn't been uploaded yet — return 404 (not a server error)
                _json(self, HTTPStatus.NOT_FOUND, result)
            else:
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, result)
            return

        if parsed.path == "/api/files":
            kinds = ["sap", "sici", "pacientes", "sae", "facturacion", "regulatorio"]
            result = {}
            for k in kinds:
                info = _find_kind_file(k)
                if info:
                    result[k] = info
            _json(self, HTTPStatus.OK, {"ok": True, "files": result})
            return

        if parsed.path == "/api/list-contracts":
            contracts_dir = os.path.join(DATA_DIR, "contratos")
            files = []
            if os.path.isdir(contracts_dir):
                files = [f for f in os.listdir(contracts_dir) if f.lower().endswith(('.xlsx', '.xls'))]
            _json(self, HTTPStatus.OK, {"ok": True, "files": files})
            return

        if parsed.path == "/api/list-auth":
            qs = parse_qs(parsed.query)
            study = (qs.get("study", [""])[0] or "").strip()
            auth_dir = os.path.join(DATA_DIR, "auth")
            result = {}
            if study:
                study_dir = os.path.join(auth_dir, study)
                if os.path.isdir(study_dir):
                    result[study] = sorted(
                        [f for f in os.listdir(study_dir) if os.path.isfile(os.path.join(study_dir, f))],
                        reverse=True
                    )
            else:
                if os.path.isdir(auth_dir):
                    for d in os.listdir(auth_dir):
                        sd = os.path.join(auth_dir, d)
                        if os.path.isdir(sd):
                            files = sorted(
                                [f for f in os.listdir(sd) if os.path.isfile(os.path.join(sd, f))],
                                reverse=True
                            )
                            if files:
                                result[d] = files
            _json(self, HTTPStatus.OK, {"ok": True, "files": result})
            return

        if parsed.path == "/api/list-budget":
            budget_dir = os.path.join(DATA_DIR, "budget")
            files = []
            if os.path.isdir(budget_dir):
                files = sorted(
                    [f for f in os.listdir(budget_dir) if os.path.isfile(os.path.join(budget_dir, f))],
                    reverse=True
                )
            _json(self, HTTPStatus.OK, {"ok": True, "files": files})
            return

        # API: List SAE/AE documents per study (or all studies)
        if parsed.path == "/api/list-sae-docs":
            qs_l = parse_qs(parsed.query)
            study = (qs_l.get("study", [""])[0] or "").strip()
            sae_dir = os.path.join(DATA_DIR, "sae_ae")
            result = {}
            if study:
                study_dir = os.path.join(sae_dir, os.path.basename(study))
                if os.path.isdir(study_dir):
                    for cat in ("SAE", "AE"):
                        cat_dir = os.path.join(study_dir, cat)
                        if os.path.isdir(cat_dir):
                            flist = sorted(
                                [f for f in os.listdir(cat_dir) if os.path.isfile(os.path.join(cat_dir, f))],
                                reverse=True
                            )
                            if flist:
                                result.setdefault(study, {})[cat] = flist
            else:
                if os.path.isdir(sae_dir):
                    for d in os.listdir(sae_dir):
                        sd = os.path.join(sae_dir, d)
                        if os.path.isdir(sd):
                            for cat in ("SAE", "AE"):
                                cat_dir = os.path.join(sd, cat)
                                if os.path.isdir(cat_dir):
                                    flist = sorted(
                                        [f for f in os.listdir(cat_dir) if os.path.isfile(os.path.join(cat_dir, f))],
                                        reverse=True
                                    )
                                    if flist:
                                        result.setdefault(d, {})[cat] = flist
            _json(self, HTTPStatus.OK, {"ok": True, "files": result})
            return

        # API: List Presupuesto documents per study (or all studies)
        if parsed.path == "/api/list-presupuesto-docs":
            qs_l = parse_qs(parsed.query)
            study = (qs_l.get("study", [""])[0] or "").strip()
            pres_dir = os.path.join(DATA_DIR, "presupuestos")
            result = {}
            if study:
                study_dir = os.path.join(pres_dir, os.path.basename(study))
                if os.path.isdir(study_dir):
                    flist = sorted(
                        [f for f in os.listdir(study_dir) if os.path.isfile(os.path.join(study_dir, f))],
                        reverse=True
                    )
                    if flist:
                        result[study] = flist
            else:
                if os.path.isdir(pres_dir):
                    for d in os.listdir(pres_dir):
                        sd = os.path.join(pres_dir, d)
                        if os.path.isdir(sd):
                            flist = sorted(
                                [f for f in os.listdir(sd) if os.path.isfile(os.path.join(sd, f))],
                                reverse=True
                            )
                            if flist:
                                result[d] = flist
            _json(self, HTTPStatus.OK, {"ok": True, "files": result})
            return

        # API: Download a SAE/AE document
        if parsed.path == "/api/download-sae-doc":
            qs_d = parse_qs(parsed.query)
            study = os.path.basename((qs_d.get("study", [""])[0] or "").strip())
            cat = os.path.basename((qs_d.get("category", [""])[0] or "").strip())
            fname = os.path.basename((qs_d.get("file", [""])[0] or "").strip())
            if not study or not cat or not fname or cat not in ("SAE", "AE"):
                _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing params"})
                return
            fp = os.path.join(DATA_DIR, "sae_ae", study, cat, fname)
            if os.path.isfile(fp):
                self.send_response(200)
                ext = os.path.splitext(fname)[1].lower()
                mime_map = {'.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                            '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.doc': 'application/msword',
                            '.xls': 'application/vnd.ms-excel', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}
                self.send_header("Content-Type", mime_map.get(ext, "application/octet-stream"))
                self.send_header("Content-Disposition", f'attachment; filename="{fname}"')
                self.end_headers()
                with open(fp, 'rb') as f:
                    self.wfile.write(f.read())
            else:
                _json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "File not found"})
            return

        # API: Download a Presupuesto document
        if parsed.path == "/api/download-presupuesto-doc":
            qs_d = parse_qs(parsed.query)
            study = os.path.basename((qs_d.get("study", [""])[0] or "").strip())
            fname = os.path.basename((qs_d.get("file", [""])[0] or "").strip())
            if not study or not fname:
                _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing params"})
                return
            fp = os.path.join(DATA_DIR, "presupuestos", study, fname)
            if os.path.isfile(fp):
                self.send_response(200)
                ext = os.path.splitext(fname)[1].lower()
                mime_map = {'.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                            '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.doc': 'application/msword',
                            '.xls': 'application/vnd.ms-excel', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}
                self.send_header("Content-Type", mime_map.get(ext, "application/octet-stream"))
                self.send_header("Content-Disposition", f'attachment; filename="{fname}"')
                self.end_headers()
                with open(fp, 'rb') as f:
                    self.wfile.write(f.read())
            else:
                _json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "File not found"})
            return

        # Default: serve static files
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)

        # API: prepare detected files (Bases/root) into data/ for one-click processing
        if parsed.path == "/api/prepare-files":
            try:
                result = _prepare_detected_files_for_processing()
                _json(self, HTTPStatus.OK, result)
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": f"{type(e).__name__}: {e}"})
            return

        # API: Process only pacientes file, filtered by studies from request body
        if parsed.path == "/api/process-pacientes":
            print("[API] Processing pacientes only (POST)...")
            try:
                content_len = int(self.headers.get('Content-Length', 0))
                body = self.rfile.read(content_len) if content_len else b'{}'
                payload = json.loads(body)
                study_names = payload.get('studyNames', [])
                print(f"[API] Received {len(study_names)} study names from client")
                import process_data, importlib; importlib.reload(process_data)
                from process_data import process_pacientes_only
                result = process_pacientes_only(active_study_names=study_names)
                _json_stream(self, HTTPStatus.OK, result)
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": f"{type(e).__name__}: {e}"})
            return

        # API: Process all files server-side, filtered by studies from request body
        if parsed.path == "/api/process-all":
            print("[API] Processing all files server-side (POST)...")
            try:
                content_len = int(self.headers.get('Content-Length', 0))
                body = self.rfile.read(content_len) if content_len else b'{}'
                payload = json.loads(body)
                study_names = payload.get('studyNames', [])
                year_from = int(payload['yearFrom']) if payload.get('yearFrom') else None
                year_to = int(payload['yearTo']) if payload.get('yearTo') else None
                include_sae_raw_rows = payload.get('includeSaeRawRows', True)
                include_sae_all_rows = payload.get('includeSaeAllRows', True)
                include_sap_all_rows = payload.get('includeSapAllRows', True)
                print(f"[API] Received {len(study_names)} study names, a\u00f1os {year_from}\u2013{year_to}")
                import process_data, importlib; importlib.reload(process_data)
                from process_data import process_all
                result = process_all(
                    active_study_names=study_names,
                    year_from=year_from,
                    year_to=year_to,
                    include_sae_raw_rows=bool(include_sae_raw_rows),
                    include_sae_all_rows=bool(include_sae_all_rows),
                    include_sap_all_rows=bool(include_sap_all_rows),
                )
                _json_stream(self, HTTPStatus.OK, result)
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": f"{type(e).__name__}: {e}"})
            return

        # API: Delete all uploaded files from data/
        if parsed.path == "/api/delete-files":
            print("[API] Deleting all data files...")
            deleted = []
            for kind in ("sap", "sici", "pacientes", "sae", "facturacion", "regulatorio"):
                for ext in (".xlsx", ".xls"):
                    fp = os.path.join(DATA_DIR, f"{kind}{ext}")
                    if os.path.isfile(fp):
                        try:
                            os.remove(fp)
                            deleted.append(f"{kind}{ext}")
                            print(f"  Deleted: {fp}")
                        except Exception as e:
                            print(f"  Error deleting {fp}: {e}")
            # Also delete contract files in data/contratos/
            contratos_dir = os.path.join(DATA_DIR, "contratos")
            if os.path.isdir(contratos_dir):
                for fname in os.listdir(contratos_dir):
                    fp = os.path.join(contratos_dir, fname)
                    if os.path.isfile(fp):
                        try:
                            os.remove(fp)
                            deleted.append(f"contratos/{fname}")
                            print(f"  Deleted: {fp}")
                        except Exception as e:
                            print(f"  Error deleting {fp}: {e}")
            _json(self, HTTPStatus.OK, {"ok": True, "deleted": deleted})
            return

        # API: Delete a specific auth file from data/auth/{study}/
        if parsed.path == "/api/delete-auth":
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = json.loads(self.rfile.read(content_length)) if content_length else {}
                study = body.get('study', '').strip()
                filename = body.get('filename', '').strip()
                if not study or not filename:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing study or filename"})
                    return
                # Sanitize to prevent path traversal
                safe_study = os.path.basename(study)
                safe_filename = os.path.basename(filename)
                fp = os.path.join(DATA_DIR, "auth", safe_study, safe_filename)
                if os.path.isfile(fp):
                    os.remove(fp)
                    print(f"  Deleted: {fp}")
                    _json(self, HTTPStatus.OK, {"ok": True, "deleted": safe_filename})
                else:
                    _json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "File not found"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Upload auth file to data/auth/{study}/ with date in filename
        if parsed.path == "/api/upload-auth":
            print("[API] Uploading auth file...")
            try:
                content_type = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in content_type:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
                    return
                import cgi
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': content_type}
                )
                file_item = form['file']
                study_field = form.getfirst('study', '')
                if not study_field:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing 'study' field"})
                    return
                if file_item.filename:
                    from datetime import datetime
                    auth_dir = os.path.join(DATA_DIR, 'auth', study_field)
                    os.makedirs(auth_dir, exist_ok=True)
                    # Build date-stamped name: Auth_{study_short}_{DD-MM-YY}.ext
                    orig = os.path.basename(file_item.filename)
                    ext = os.path.splitext(orig)[1]  # .xlsx, .csv, etc.
                    date_str = datetime.now().strftime('%d-%m-%y')
                    # Short study name: remove common prefixes like MK3475-
                    study_short = study_field.replace('MK3475-', '').replace('MK', '')
                    safe_name = f"Auth_{study_short}_{date_str}{ext}"
                    dest = os.path.join(auth_dir, safe_name)
                    # If same name already exists today, add counter
                    counter = 1
                    while os.path.exists(dest):
                        counter += 1
                        safe_name = f"Auth_{study_short}_{date_str}_{counter}{ext}"
                        dest = os.path.join(auth_dir, safe_name)
                    with open(dest, 'wb') as f:
                        f.write(file_item.file.read())
                    print(f"  Saved auth file: {dest}")
                    _json(self, HTTPStatus.OK, {"ok": True, "file": safe_name, "study": study_field})
                else:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "No file provided"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Upload budget file to data/budget/ with date in filename
        if parsed.path == "/api/upload-budget":
            print("[API] Uploading budget file...")
            try:
                content_type = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in content_type:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
                    return
                import cgi
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': content_type}
                )
                file_item = form['file']
                study_field = form.getfirst('study', '')
                if not study_field:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing 'study' field"})
                    return
                if file_item.filename:
                    from datetime import datetime
                    budget_dir = os.path.join(DATA_DIR, 'budget')
                    os.makedirs(budget_dir, exist_ok=True)
                    orig = os.path.basename(file_item.filename)
                    ext = os.path.splitext(orig)[1]
                    date_str = datetime.now().strftime('%d-%m-%y')
                    study_short = study_field.replace('MK3475-', '').replace('MK', '')
                    safe_name = f"Budget_{study_short}_{date_str}{ext}"
                    dest = os.path.join(budget_dir, safe_name)
                    counter = 1
                    while os.path.exists(dest):
                        counter += 1
                        safe_name = f"Budget_{study_short}_{date_str}_{counter}{ext}"
                        dest = os.path.join(budget_dir, safe_name)
                    with open(dest, 'wb') as f:
                        f.write(file_item.file.read())
                    print(f"  Saved budget file: {dest}")
                    _json(self, HTTPStatus.OK, {"ok": True, "file": safe_name, "study": study_field})
                else:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "No file provided"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Upload contract file to data/contratos/
        if parsed.path == "/api/upload-contract":
            print("[API] Uploading contract file...")
            try:
                content_type = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in content_type:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
                    return
                import cgi
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': content_type}
                )
                file_item = form['file']
                if file_item.filename:
                    contracts_dir = os.path.join(DATA_DIR, 'contratos')
                    os.makedirs(contracts_dir, exist_ok=True)
                    safe_name = os.path.basename(file_item.filename)
                    dest = os.path.join(contracts_dir, safe_name)
                    with open(dest, 'wb') as f:
                        f.write(file_item.file.read())
                    print(f"  Saved contract: {dest}")
                    _json(self, HTTPStatus.OK, {"ok": True, "file": safe_name})
                else:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "No file provided"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Upload SAE/AE document to data/sae_ae/{study}/{SAE|AE}/
        if parsed.path == "/api/upload-sae-doc":
            print("[API] Uploading SAE/AE document...")
            try:
                content_type = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in content_type:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
                    return
                import cgi
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': content_type}
                )
                file_item = form['file']
                study_field = form.getfirst('study', '').strip()
                category = form.getfirst('category', '').strip()
                description = form.getfirst('description', '').strip()
                if not study_field or category not in ('SAE', 'AE'):
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing study or invalid category (SAE/AE)"})
                    return
                if file_item.filename:
                    from datetime import datetime
                    safe_study = os.path.basename(study_field)
                    dest_dir = os.path.join(DATA_DIR, 'sae_ae', safe_study, category)
                    os.makedirs(dest_dir, exist_ok=True)
                    orig = os.path.basename(file_item.filename)
                    ext = os.path.splitext(orig)[1]
                    date_str = datetime.now().strftime('%d-%m-%y')
                    # Include description in filename if provided
                    desc_part = f"_{description.replace(' ', '_')}" if description else ""
                    safe_name = f"{category}{desc_part}_{date_str}{ext}"
                    dest = os.path.join(dest_dir, safe_name)
                    counter = 1
                    while os.path.exists(dest):
                        counter += 1
                        safe_name = f"{category}{desc_part}_{date_str}_{counter}{ext}"
                        dest = os.path.join(dest_dir, safe_name)
                    with open(dest, 'wb') as f:
                        f.write(file_item.file.read())
                    print(f"  Saved SAE/AE doc: {dest}")
                    _json(self, HTTPStatus.OK, {"ok": True, "file": safe_name, "study": study_field, "category": category})
                else:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "No file provided"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Delete a SAE/AE document
        if parsed.path == "/api/delete-sae-doc":
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = json.loads(self.rfile.read(content_length)) if content_length else {}
                study = body.get('study', '').strip()
                category = body.get('category', '').strip()
                filename = body.get('filename', '').strip()
                if not study or not filename or category not in ('SAE', 'AE'):
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing params"})
                    return
                safe_study = os.path.basename(study)
                safe_cat = os.path.basename(category)
                safe_fn = os.path.basename(filename)
                fp = os.path.join(DATA_DIR, "sae_ae", safe_study, safe_cat, safe_fn)
                if os.path.isfile(fp):
                    os.remove(fp)
                    print(f"  Deleted SAE/AE doc: {fp}")
                    _json(self, HTTPStatus.OK, {"ok": True, "deleted": safe_fn})
                else:
                    _json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "File not found"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Upload Presupuesto document to data/presupuestos/{study}/
        if parsed.path == "/api/upload-presupuesto-doc":
            print("[API] Uploading presupuesto document...")
            try:
                content_type = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in content_type:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
                    return
                import cgi
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': content_type}
                )
                file_item = form['file']
                study_field = form.getfirst('study', '').strip()
                procedimiento = form.getfirst('procedimiento', '').strip()
                if not study_field:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing study"})
                    return
                if file_item.filename:
                    from datetime import datetime
                    safe_study = os.path.basename(study_field)
                    dest_dir = os.path.join(DATA_DIR, 'presupuestos', safe_study)
                    os.makedirs(dest_dir, exist_ok=True)
                    orig = os.path.basename(file_item.filename)
                    ext = os.path.splitext(orig)[1]
                    date_str = datetime.now().strftime('%d-%m-%y')
                    proc_part = f"_{procedimiento.replace(' ', '_')}" if procedimiento else ""
                    safe_name = f"Presup{proc_part}_{date_str}{ext}"
                    dest = os.path.join(dest_dir, safe_name)
                    counter = 1
                    while os.path.exists(dest):
                        counter += 1
                        safe_name = f"Presup{proc_part}_{date_str}_{counter}{ext}"
                        dest = os.path.join(dest_dir, safe_name)
                    with open(dest, 'wb') as f:
                        f.write(file_item.file.read())
                    print(f"  Saved presupuesto doc: {dest}")
                    _json(self, HTTPStatus.OK, {"ok": True, "file": safe_name, "study": study_field, "procedimiento": procedimiento})
                else:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "No file provided"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Upload Prestaciones (CSV/Excel) – Maestro de Costos
        if parsed.path == "/api/upload-prestaciones":
            print("[API] Uploading prestaciones master file...")
            try:
                content_type = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in content_type:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
                    return
                import cgi
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={'REQUEST_METHOD': 'POST', 'CONTENT_TYPE': content_type}
                )
                file_item = form['file']
                if file_item.filename:
                    file_bytes = file_item.file.read()
                    filename = os.path.basename(file_item.filename)
                    result = _import_prestaciones_from_bytes(file_bytes, filename)
                    status_code = HTTPStatus.OK if result.get("ok") else HTTPStatus.BAD_REQUEST
                    _json(self, status_code, result)
                else:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "No file provided"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Import prestaciones from SICI xlsx into Maestro de Costos
        if parsed.path == "/api/import-prestaciones-sici":
            print("[API] Importing prestaciones from SICI...")
            try:
                result = _import_prestaciones_from_sici()
                status_code = HTTPStatus.OK if result.get("ok") else HTTPStatus.BAD_REQUEST
                _json(self, status_code, result)
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Delete a prestación
        if parsed.path == "/api/delete-prestacion":
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = json.loads(self.rfile.read(content_length)) if content_length else {}
                prest_id = body.get('id')
                if not prest_id:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing id"})
                    return
                db = _load_prestaciones()
                db["prestaciones"] = [p for p in db["prestaciones"] if p["id"] != prest_id]
                db["costos"] = [c for c in db["costos"] if c["prestacion_id"] != prest_id]
                _save_prestaciones(db)
                _json(self, HTTPStatus.OK, {"ok": True, "deleted_id": prest_id})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        # API: Delete a Presupuesto document
        if parsed.path == "/api/delete-presupuesto-doc":
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = json.loads(self.rfile.read(content_length)) if content_length else {}
                study = body.get('study', '').strip()
                filename = body.get('filename', '').strip()
                if not study or not filename:
                    _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing params"})
                    return
                safe_study = os.path.basename(study)
                safe_fn = os.path.basename(filename)
                fp = os.path.join(DATA_DIR, "presupuestos", safe_study, safe_fn)
                if os.path.isfile(fp):
                    os.remove(fp)
                    print(f"  Deleted presupuesto doc: {fp}")
                    _json(self, HTTPStatus.OK, {"ok": True, "deleted": safe_fn})
                else:
                    _json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "File not found"})
            except Exception as e:
                traceback.print_exc()
                _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(e)})
            return

        if parsed.path != "/api/upload":
            _json(self, HTTPStatus.NOT_FOUND, {"ok": False, "error": "Not found"})
            return

        qs = parse_qs(parsed.query)
        kind = (qs.get("kind", [""])[0] or "").strip().lower()
        if kind not in {"sap", "sici", "pacientes", "sae", "regulatorio", "facturacion"}:
            _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid kind"})
            return

        content_type = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in content_type:
            _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Expected multipart/form-data"})
            return

        try:
            # Parse multipart manually (cgi module removed in Python 3.13)
            content_len = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(content_len)

            # Extract boundary from Content-Type
            boundary = None
            for part in content_type.split(";"):
                part = part.strip()
                if part.startswith("boundary="):
                    boundary = part[len("boundary="):]
                    break
            if not boundary:
                _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing boundary"})
                return

            boundary_bytes = ("--" + boundary).encode()
            parts = body.split(boundary_bytes)
            # First part is empty (before first boundary), last is "--\r\n"

            file_data = None
            original_name = ""
            for part in parts:
                if not part or part.strip() == b"--" or part.strip() == b"--\r\n":
                    continue
                # Split headers from body at \r\n\r\n
                sep = part.find(b"\r\n\r\n")
                if sep == -1:
                    continue
                headers_section = part[:sep].decode("utf-8", errors="replace")
                payload = part[sep + 4:]
                # Remove trailing \r\n
                if payload.endswith(b"\r\n"):
                    payload = payload[:-2]

                # Check if this part has a filename (i.e., it's a file upload)
                if 'filename="' in headers_section:
                    fn_match = re.search(r'filename="([^"]*)"', headers_section)
                    if fn_match:
                        original_name = os.path.basename(fn_match.group(1))
                    file_data = payload
                    break

            if file_data is None:
                _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing file field"})
                return

            os.makedirs(DATA_DIR, exist_ok=True)

            ext = os.path.splitext(original_name)[1].lower()
            if ext not in {".xlsx", ".xls"}:
                _json(self, HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Only .xlsx/.xls allowed"})
                return

            saved_name = f"{kind}{ext}"
            saved_path = os.path.join(DATA_DIR, saved_name)

            with open(saved_path, "wb") as f:
                f.write(file_data)

            size = os.path.getsize(saved_path)
            _json(
                self,
                HTTPStatus.OK,
                {
                    "ok": True,
                    "kind": kind,
                    "originalName": original_name,
                    "savedAs": f"data/{saved_name}",
                    "bytes": size,
                },
            )
        except Exception as e:
            _json(self, HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": f"Server error: {type(e).__name__}: {e}"})
            return


def _port_in_use(host: str, port: int) -> bool:
    """Check if a port is already in use by trying to connect to it."""
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.5)
    try:
        s.connect((host, port))
        s.close()
        return True
    except (ConnectionRefusedError, OSError):
        s.close()
        return False


def main() -> None:
    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "127.0.0.1")

    # Try up to 20 ports if the preferred one is busy
    httpd = None
    for attempt in range(20):
        if _port_in_use(host, port):
            print(f"[!] Puerto {port} ya tiene un servidor activo, probando {port + 1}...")
            port += 1
            continue
        try:
            httpd = ThreadingHTTPServer((host, port), Handler)
            break
        except OSError as e:
            if e.errno in (10048, 98):  # Windows WSAEADDRINUSE / Linux EADDRINUSE
                print(f"[!] Puerto {port} ocupado, probando {port + 1}...")
                port += 1
            else:
                raise
    if httpd is None:
        print(f"[ERROR] No se encontró un puerto libre")
        return

    print(f"\n{'='*56}")
    print(f"  UNITCORE Server corriendo en: http://{host}:{port}")
    print(f"  Dashboard: http://{host}:{port}/dashboard.html")
    print(f"{'='*56}\n")
    print("- Upload endpoint: POST /api/upload?kind=sap|sici|pacientes|sae|facturacion|regulatorio")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
