"""
Server-side processing of Excel files for UNITCORE.
Handles large files (SICI ~700K+ rows) that cannot be processed in the browser.
"""

import os
import re
import unicodedata
from collections import OrderedDict
from datetime import datetime, date

DATA_DIR = os.path.join(os.path.abspath(os.path.dirname(__file__)), "data")

STUDY_COLORS = [
    '#3b82f6', '#22c55e', '#eab308', '#ef4444', '#a855f7',
    '#06b6d4', '#f97316', '#ec4899', '#14b8a6', '#8b5cf6',
    '#f43f5e', '#0ea5e9', '#84cc16', '#d946ef', '#fb923c', '#6366f1',
]

# Active protocols shown in the dashboard
ACTIVE_PROTOCOLS = [
    'CA209-8TT', 'CA224-104', 'CA224-1093', 'CA240-0030', 'GCT1046-06', 'MB11-C-01-25', 'MK2400-001',
    'MK3475-587', 'MK3475-716', 'MK5684-004', 'MK6070-002', 'MK6482-015',
    'MK7240-008', 'TCD16843 THOR-707-101', 'TCD17620', 'V940-011', 'V940-013', 'XL092-305',
]

def _norm_study_name(s):
    """Normalize study name for fuzzy matching: keep only [a-z0-9]."""
    return re.sub(r'[^a-z0-9]+', '', str(s or '').lower())


def _is_consulta_medica_basica(desc: str) -> bool:
    """Return True if desc is a generic 'Consulta Médica' that should be excluded.

    Exception: 'Consulta Médica Especialidad' and any variant containing
    'especialidad' are always kept (billable by exception).
    """
    n = unicodedata.normalize('NFD', str(desc or '')).encode('ascii', 'ignore').decode().lower()
    n = re.sub(r'[^a-z0-9 ]', ' ', n).strip()
    if 'especialidad' in n:
        return False
    return bool(re.search(r'consulta\s+med(ica?)?(\s+|$)', n))


_CT_SCAN_PATTERNS = [
    # a) Tomografía Computarizada de Tórax (excluye "angio")
    ('CT_SCAN', 'TC Tórax', re.compile(r'tomograf(?!.{0,20}angio).{0,30}torax', re.I)),
    # b) Tomografía Computarizada de abdomen
    ('CT_SCAN', 'TC Abdomen', re.compile(r'tomograf.{0,30}abdomen', re.I)),
    # c) Tomografía Computarizada de Pelvis
    ('CT_SCAN', 'TC Pelvis', re.compile(r'tomograf.{0,30}pelvis', re.I)),
    # d) DOSIS DE CONTRASTE
    ('CT_SCAN', 'Dosis Contraste', re.compile(r'dosis.{0,20}contraste|contraste.{0,20}dosis', re.I)),
    # e) RECIST IMAGENOLOGÍA
    ('CT_SCAN', 'RECIST', re.compile(r'recist', re.I)),
]

def _get_ct_scan_category(desc: str, origen: str = '') -> str:
    """Return 'CT_SCAN' if ORIGEN is CAJA and desc matches a CT SCAN pattern, else 'NA'."""
    # Requisito 1: ORIGEN debe ser CAJA
    if str(origen).strip().upper() != 'CAJA':
        return 'NA'
    # Requisito 2: la prestación debe coincidir con alguno de los patrones
    d = unicodedata.normalize('NFD', str(desc or '')).encode('ascii', 'ignore').decode().lower()
    for _lbl, _cat, rx in _CT_SCAN_PATTERNS:
        if rx.search(d):
            return 'CT_SCAN'
    return 'NA'


def _get_ct_scan_specific_category(desc: str, origen: str = '') -> str:
    """Return the specific CT SCAN category name (e.g. 'TC Tórax') or '' if not CT_SCAN."""
    if str(origen).strip().upper() != 'CAJA':
        return ''
    d = unicodedata.normalize('NFD', str(desc or '')).encode('ascii', 'ignore').decode().lower()
    for _lbl, cat_name, rx in _CT_SCAN_PATTERNS:
        if rx.search(d):
            return cat_name
    return ''


def _load_budget_ct_scan():
    """Load budget values from data/budget_ct_scan.xlsx.
    Returns tuple of two dicts:
      budget_values:  (normalized_estudio, normalized_category) -> budget_value (int/float)
      budget_currencies: (normalized_estudio, normalized_category) -> currency str ('USD'|'CLP')
    """
    budget_path = os.path.join(DATA_DIR, 'budget_ct_scan.xlsx')
    if not os.path.exists(budget_path):
        return {}, {}
    try:
        from python_calamine import CalamineWorkbook
        wb = CalamineWorkbook.from_path(budget_path)
        _sheet = wb.get_sheet_by_name(wb.sheet_names[0]).to_python()
        rows = _sheet[1:] if len(_sheet) > 1 else []  # skip header row
        budget = {}
        currencies = {}
        for row in rows:
            if not row or len(row) < 3:
                continue
            estudio = str(row[0] or '').strip()
            cat = str(row[1] or '').strip()
            val = row[2]
            moneda = str(row[3] or '').strip().upper() if len(row) > 3 and row[3] else ''
            if val is None:
                val = 0
            try:
                val = float(val)
            except (ValueError, TypeError):
                val = 0
            if estudio and cat and val:
                # Normalize estudio: keep as-is and also normalized version
                key1 = (_norm_study_name(estudio), cat.lower())
                key2 = (_norm_study_name(estudio), _norm_study_name(cat))
                budget[key1] = val
                budget[key2] = val
                if moneda:
                    currencies[key1] = moneda
                    currencies[key2] = moneda
        return budget, currencies
    except Exception as e:
        print(f'[BUDGET] Error loading budget_ct_scan.xlsx: {e}')
        return {}, {}


def _lookup_budget(budget_map: dict, estudio: str, ct_category: str) -> float:
    """Look up budget value for a study + CT SCAN category."""
    if not budget_map or not estudio or not ct_category:
        return 0
    norm_est = _norm_study_name(estudio)
    # Try exact category name first, then normalized
    val = budget_map.get((norm_est, ct_category.lower()), 0)
    if not val:
        val = budget_map.get((norm_est, _norm_study_name(ct_category)), 0)
    return val


def _lookup_budget_currency(currency_map: dict, estudio: str, ct_category: str) -> str:
    """Look up budget currency for a study + CT SCAN category."""
    if not currency_map or not estudio or not ct_category:
        return ''
    norm_est = _norm_study_name(estudio)
    val = currency_map.get((norm_est, ct_category.lower()), '')
    if not val:
        val = currency_map.get((norm_est, _norm_study_name(ct_category)), '')
    return val


def _compute_resumen(status_fac: str, origen: str, date_iso: str, sae_val: str = '') -> str:
    """Classify a prestación into Cobrado / Pendiente / Castigar.

    This is the canonical logic shared by the export RESUMEN column and the
    dashboard summary cards, so both are always in sync.

    Rules:
      - Cobrado  : status_fac == 'Cobrado' OR SAE == 'SAE'
      - Castigar : status_fac != 'Cobrado', NOT SAE, origen == 'FOLIO', date > 2 years old
      - Pendiente: everything else (including CAJA, empty origen, dates < 2 years)
    """
    if status_fac == 'Cobrado':
        return 'Cobrado'
    # SAE = Cobrado (prestación cubierta por evento adverso serio)
    if sae_val == 'SAE':
        return 'Cobrado'
    if origen == 'FOLIO' and date_iso:
        try:
            dt = datetime.strptime(date_iso[:10], '%Y-%m-%d')
            cutoff = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
            cutoff = cutoff.replace(year=cutoff.year - 2)
            if dt < cutoff:
                return 'Castigar'
        except Exception:
            pass
    return 'Pendiente'


def _compute_status_fac(status_sap: str, sae_val: str) -> str:
    """Derive STATUS_FAC from SAP status text and SAE flag.

    Rules (in priority order):
      1. SAP text contains 'concluido' or 'no relevante'  → Cobrado
      2. SAE == 'SAE'                                      → Cobrado
      3. status_sap == 'NO_SAP'                            → NO_SAP
      4. Otherwise                                         → Pendiente
    """
    n = unicodedata.normalize('NFD', str(status_sap or '')).encode('ascii', 'ignore').decode().lower()
    n = re.sub(r'[^a-z0-9 ]', ' ', n).strip()
    if any(w in n for w in ('concluido', 'concluida', 'no relevante', 'paciente')):
        return 'Cobrado'
    if sae_val == 'SAE':
        return 'Cobrado'
    if status_sap == 'NO_SAP':
        return 'NO_SAP'
    return 'Pendiente'


def _is_thor_alias(norm_name):
    """Return True when normalized study token corresponds to THOR aliases."""
    n = _norm_study_name(norm_name)
    if not n:
        return False
    if n in {'thor', 'ca2098tt', 'tcd16843', 'thor707101', 'tcd16843thor707101'}:
        return True
    # Common long forms that include one of the core THOR tokens
    return ('thor707101' in n) or ('ca2098tt' in n) or ('tcd16843' in n and 'thor' in n)


def _study_name_matches(raw_name, active_norm):
    """Robust protocol match using normalized text and numeric signatures."""
    pn = _norm_study_name(raw_name)
    active_norm = _norm_study_name(active_norm)
    if not pn:
        return False

    # Direct / substring match on normalized value
    if pn == active_norm or pn in active_norm or active_norm in pn:
        return True

    # Numeric signature fallback (e.g. 3475-716-02 -> 347571602 ~ MK3475-716 -> 3475716)
    pn_digits = ''.join(ch for ch in pn if ch.isdigit())
    an_digits = ''.join(ch for ch in active_norm if ch.isdigit())
    if len(pn_digits) >= 5 and len(an_digits) >= 5:
        if an_digits in pn_digits or pn_digits in an_digits:
            return True

    return False


def _study_name_matches_for_filter(raw_name, active_norm):
    """Match used for active-study filters (includes explicit THOR aliases)."""
    if _study_name_matches(raw_name, active_norm):
        return True

    pn = _norm_study_name(raw_name)
    an = _norm_study_name(active_norm)
    if _is_thor_alias(pn) and _is_thor_alias(an):
        return True

    return False

_ACTIVE_NORMS = {_norm_study_name(n) for n in ACTIVE_PROTOCOLS}

def is_active_protocol(name):
    """Check if a study/convenio name matches one of the 15 active protocols."""
    if not name:
        return False
    return any(_study_name_matches_for_filter(name, an) for an in _ACTIVE_NORMS)

COLUMN_CANDIDATES = {
    'folio': ['folio', 'n folio', 'n° folio', 'nro folio', 'numero folio', 'número folio',
              'id folio', 'id atención', 'id atencion', 'atencion', 'atención'],
    'study': ['convenio', 'estudio', 'study', 'protocolo', 'protocol', 'trial',
              'codigo estudio', 'código estudio', 'id estudio', 'proyecto'],
    'desc': ['prestacion', 'prestación', 'descripcion', 'descripción', 'procedimiento',
             'servicio', 'glosa', 'detalle'],
    'amount': ['monto', 'importe', 'neto', 'net', 'costo', 'coste', 'valor', 'total'],
    'date': ['fecha', 'fecha prestacion', 'fecha prestación', 'fecha atencion',
             'fecha atención', 'fecha ingreso', 'fecha egreso', 'posting date', 'document date'],
    'status': ['estado', 'status', 'situacion', 'situación', 'cobrado', 'pagado', 'facturado'],
    'patientName': ['paciente', 'nombre', 'nombre paciente', 'nombre completo', 'nombre_del_paciente'],
    'patientRut': ['rut_paciente', 'rut paciente', 'rut (sin puntos y con guion)',
                   'rut sin puntos y con guion', 'rut', 'run'],
    'origen': ['origen', 'origin', 'procedencia'],
    'ficha': ['ficha', 'ficha paciente', 'n ficha'],
    'transaccion': ['transaccion', 'transacción', 'n transaccion', 'n° transaccion',
                    'numero transaccion', 'nro transaccion', 'id transaccion', 'transaction'],
    'sap_order':   ['pedido de cliente', 'pedido cliente', 'pedido sap', 'n pedido',
                    'nro pedido', 'numero pedido', 'número pedido', 'order', 'orden'],
    'estado_global': ['estado global', 'estado', 'status', 'situacion', 'situación',
                      'cobrado', 'pagado', 'facturado'],
    'fac_pedido':  ['pedido', 'pedido de cliente', 'pedido cliente', 'pedido sap',
                    'n pedido', 'nro pedido', 'numero pedido', 'número pedido'],
    'fac_folio_dte': ['folio dte', 'folio_dte', 'folio', 'dte', 'n° dte', 'numero dte',
                      'n dte', 'nro dte', 'folio de factura'],
    'sap_neto':     ['valor neto', 'valor_neto', 'neto', 'net value', 'importe neto',
                     'monto neto', 'monto', 'importe', 'amount'],
}


def normalize_header_key(v):
    """Normalize a header key for comparison."""
    s = str(v or '').strip().lower()
    s = unicodedata.normalize('NFD', s)
    s = re.sub(r'[\u0300-\u036f]', '', s)  # remove diacritics
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    return s


def normalize_rut(v):
    """Normalize a Chilean RUT: remove dots and whitespace, uppercase check digit."""
    return str(v or '').strip().replace('.', '').replace(' ', '').upper()


# Correcciones de RUT en SICI: RUT incorrecto en SICI → RUT correcto en PAC
SICI_RUT_CORRECTIONS = {
    '6753616-9': '6753619-9',   # Luis Venegas Guzmán – MK5684-004
}


def pick_column(headers, candidates):
    """Find the best matching column header from candidates."""
    norm_headers = [(h, normalize_header_key(h)) for h in headers]

    # Exact match first
    for c in candidates:
        cn = normalize_header_key(c)
        for raw, n in norm_headers:
            if n == cn:
                return raw

    # Partial match
    for c in candidates:
        cn = normalize_header_key(c)
        for raw, n in norm_headers:
            if cn in n or n in cn:
                return raw

    return None


def parse_money(value):
    """Parse a monetary value to integer."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return round(value) if not (value != value) else None  # NaN check
    s = str(value).strip()
    if not s:
        return None
    cleaned = re.sub(r'[^0-9,.\-]', '', s)
    if not cleaned:
        return None
    last_dot = cleaned.rfind('.')
    last_comma = cleaned.rfind(',')
    if last_dot != -1 and last_comma != -1:
        normalized = cleaned.split('.' if last_dot > last_comma else ',')[0].replace('.', '').replace(',', '')
    else:
        normalized = cleaned.replace('.', '').replace(',', '')
    try:
        return int(normalized)
    except (ValueError, OverflowError):
        return None


def parse_date_to_iso(value):
    """Parse a date value to ISO format (YYYY-MM-DD)."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.strftime('%Y-%m-%d')
    if isinstance(value, date):
        return value.strftime('%Y-%m-%d')
    s = str(value).strip()
    if not s:
        return None
    # YYYY-MM-DD
    if re.match(r'^\d{4}-\d{2}-\d{2}$', s):
        return s
    # DD/MM/YYYY or DD-MM-YYYY
    m = re.match(r'^(\d{1,2})[/\-](\d{1,2})[/\-](\d{2,4})$', s)
    if m:
        dd = m.group(1).zfill(2)
        mm = m.group(2).zfill(2)
        yyyy = m.group(3)
        if len(yyyy) == 2:
            yyyy = '20' + yyyy
        return f'{yyyy}-{mm}-{dd}'
    try:
        d = datetime.fromisoformat(s)
        return d.strftime('%Y-%m-%d')
    except (ValueError, TypeError):
        pass
    return None


def val_str(row, key):
    """Get a trimmed string value from a row dict."""
    if not key:
        return ''
    v = row.get(key)
    if v is None:
        return ''
    if isinstance(v, datetime):
        return v.strftime('%d-%m-%Y')
    if isinstance(v, date):
        return v.strftime('%d-%m-%Y')
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v).strip()


def _pick_target_sheet(kind, sheet_names, sheet_hint=None):
    """Choose the target sheet name for a given data kind."""
    target = None
    if sheet_hint:
        target = next((n for n in sheet_names if sheet_hint.lower() in n.lower()), None)
    if not target:
        if kind == 'sici':
            target = next((n for n in sheet_names if 'consulta' in n.lower()), sheet_names[0] if sheet_names else None)
        elif kind == 'pacientes':
            target = next(
                (n for n in sheet_names
                 if 'consolidado' in n.lower() and 'historico' not in n.lower() and 'antiguo' not in n.lower()),
                sheet_names[0] if sheet_names else None,
            )
        elif kind == 'regulatorio':
            target = next((n for n in sheet_names if n.strip().lower() == 'regulatorio'), None)
            if not target:
                target = next((n for n in sheet_names if 'base de datos' in n.lower()), sheet_names[0] if sheet_names else None)
        else:
            target = sheet_names[0] if sheet_names else None
    return target


# Disk-based cache dir
_CACHE_DIR = os.path.join(DATA_DIR, '.cache')


def _cache_key(filepath, target_sheet):
    """Return path to pickle cache file."""
    os.makedirs(_CACHE_DIR, exist_ok=True)
    base = os.path.splitext(os.path.basename(filepath))[0]
    safe_sheet = re.sub(r'[^a-zA-Z0-9_-]', '_', target_sheet or 'default')
    return os.path.join(_CACHE_DIR, f'{base}_{safe_sheet}.pkl')


def _cache_valid(cache_path, source_path):
    """Return True if cache exists and is newer than source file."""
    if not os.path.isfile(cache_path):
        return False
    return os.path.getmtime(cache_path) > os.path.getmtime(source_path)


def read_xlsx(kind, sheet_hint=None):
    """Read an xlsx file and return (rows, headers, sheet_name).
    Uses python-calamine (Rust) for speed, with pickle caching on disk."""
    import pickle
    from python_calamine import CalamineWorkbook

    filepath = None
    for ext in ('.xlsx', '.xls'):
        fp = os.path.join(DATA_DIR, f'{kind}{ext}')
        if os.path.isfile(fp):
            filepath = fp
            break
    if not filepath:
        return [], [], ''

    wb = CalamineWorkbook.from_path(filepath)
    sheet_names = wb.sheet_names
    target = _pick_target_sheet(kind, sheet_names, sheet_hint)
    if not target:
        return [], [], ''

    # Check disk cache
    cpk = _cache_key(filepath, target)
    if _cache_valid(cpk, filepath):
        try:
            with open(cpk, 'rb') as f:
                cached = pickle.load(f)
            print(f'[process_data] {kind} -> sheet "{target}": {len(cached[0])} rows (from cache)')
            return cached
        except Exception:
            pass  # cache corrupted, re-read

    raw = wb.get_sheet_by_name(target).to_python()
    if not raw:
        return [], [], target

    # For regulatorio, scan for real header row
    start_idx = 0
    header_raw = raw[0]
    if kind == 'regulatorio':
        for i in range(min(11, len(raw))):
            cleaned = [str(h).strip().lower() for h in raw[i] if h is not None and str(h).strip()]
            if any('estudio' in c for c in cleaned) and len(cleaned) >= 5:
                header_raw = raw[i]
                start_idx = i
                break

    headers = [str(h or f'col_{i}').strip() for i, h in enumerate(header_raw)]
    n_cols = len(headers)

    rows = []
    for vals in raw[start_idx + 1:]:
        if not any(v is not None and str(v).strip() for v in vals[:n_cols]):
            continue
        row = {}
        for i in range(min(len(vals), n_cols)):
            v = vals[i]
            if isinstance(v, datetime):
                v = v.strftime('%d-%m-%Y')
            elif isinstance(v, date):
                v = v.strftime('%d-%m-%Y')
            row[headers[i]] = v
        rows.append(row)

    result = (rows, headers, target)
    # Save to disk cache
    try:
        with open(cpk, 'wb') as f:
            pickle.dump(result, f, protocol=pickle.HIGHEST_PROTOCOL)
    except Exception as e:
        print(f'[cache] Warning: could not save cache for {kind}: {e}')

    print(f'[process_data] {kind} -> sheet "{target}": {len(rows)} rows, {len(headers)} cols')
    return result


def infer_status_from_sap_text(s):
    n = normalize_header_key(s)
    if not n:
        return None
    if any(w in n for w in ('cobrad', 'pagad', 'factur', 'concluido', 'concluida', 'paciente')):
        return 'cobrado'
    if any(w in n for w in ('pend', 'por cobrar', 'no pag')):
        return 'pendiente'
    return None


def process_pacientes_only(active_study_names=None):
    """Read pacientes file using read_xlsx (calamine) and produce patient data."""
    report = []

    pac_rows, pac_headers, pac_sheet = read_xlsx('pacientes')
    if not pac_rows:
        return {'ok': False, 'error': 'No se encontró archivo de pacientes en data/'}

    if active_study_names:
        active_study_names = set(active_study_names)
        report.append(f'Filtro: {len(active_study_names)} estudios cargados en el sistema')
    else:
        active_study_names = set()
        report.append('Sin filtro de estudios (se incluirán todos los pacientes)')

    patients = []
    tabla_pacientes = []

    find_col = lambda cands: pick_column(pac_headers, cands) if cands else None
    cm = {
        'coordinador': find_col(['coordinador', 'coordinadora']),
        'protocolo': find_col(['protocolo', 'convenio', 'estudio', 'protocol']),
        'nombre': find_col(['nombre paciente', 'nombre', 'paciente', 'nombre completo']),
        'rut': find_col(['rut', 'run']),
        'medico': find_col(['medico tratante', 'medico']),
        'fechaCI': find_col(['fecha firma ci', 'fecha ci', 'firma ci']),
        'screening': find_col(['n de screening', 'nro screening', 'screening']),
        'fechaRandom': find_col(['fecha real de randomizacion', 'fecha randomizacion']),
        'randomizacion': find_col(['n de randomizacion', 'nro randomizacion', 'randomizacion']),
        'estado': find_col(['estado paciente', 'estado', 'status']),
        'viaAdmin': find_col(['via de administracion', 'via administracion']),
    }
    # Dedup by RUT+Protocolo (keep last)
    dedup = OrderedDict()
    for r in pac_rows:
        nombre = val_str(r, cm['nombre'])
        if not nombre or nombre == 'null':
            continue
        rut = normalize_rut(val_str(r, cm['rut']))
        protocolo = val_str(r, cm['protocolo'])
        key = f'{rut}|||{protocolo}'
        dedup[key] = {
            'coordinador': val_str(r, cm['coordinador']),
            'protocolo': protocolo,
            'nombre': nombre,
            'rut': rut,
            'medico': val_str(r, cm['medico']),
            'fechaCI': val_str(r, cm['fechaCI']),
            'screening': val_str(r, cm['screening']),
            'fechaRandomizacion': val_str(r, cm['fechaRandom']),
            'randomizacion': val_str(r, cm['randomizacion']),
            'estado': val_str(r, cm['estado']),
            'viaAdmin': val_str(r, cm['viaAdmin']),
        }
    patients = list(dedup.values())

    # Enrich screening overrides
    SCREENING_OVERRIDES = {
        '7517879-4':  '275000010',
        '14647732-1': '275000009',
    }
    for pat in patients:
        scr = SCREENING_OVERRIDES.get(pat.get('rut', ''))
        if scr and not pat.get('screening'):
            pat['screening'] = scr

    # Build Tabla Pacientes
    def _norm_study(s):
        return re.sub(r'[\s\-_/]+', '', s.lower())

    active_norms = {_norm_study(n): n for n in active_study_names}

    def is_active_study(protocolo):
        if not protocolo:
            return False
        if not active_study_names:
            return True
        return any(_study_name_matches_for_filter(protocolo, an) for an in active_norms)

    for pat in patients:
        protocolo = pat.get('protocolo', '')
        if not is_active_study(protocolo):
            continue
        tabla_pacientes.append({
            'RUT': pat.get('rut', ''),
            'Paciente': pat.get('nombre', ''),
            'Protocolo': pat.get('protocolo', ''),
            'Coordinador': pat.get('coordinador', ''),
            'Médico': pat.get('medico', ''),
            'N° Screening': pat.get('screening', ''),
            'N° Randomización': pat.get('randomizacion', ''),
            'Fecha CI': pat.get('fechaCI', ''),
            'Estado': pat.get('estado', ''),
            'Vía Admin': pat.get('viaAdmin', ''),
        })

    report.append(f'Pacientes (Consolidado): {len(patients)} cargados desde hoja "{pac_sheet}"')
    report.append(f'Tabla Pacientes (estudios activos): {len(tabla_pacientes)} pacientes')

    return {
        'ok': True,
        'patients': patients,
        'tablaPacientes': tabla_pacientes,
        'report': report,
    }


def process_all(active_study_names=None, year_from=None, year_to=None,
                include_sae_raw_rows=True, include_sae_all_rows=True, include_sap_all_rows=True):
    """
    Read all 5 files and produce:
    - dashboardData: {studies: [...]}
    - tablaPacientes: [...]
    - tablaProtocolos: [...]
    - patients: [...]  (from Consolidado sheet)
    - report: [str, ...]

    Flow:
    1. Protocolos (active_study_names) define which studies matter
    2. Pacientes file → filter patients by active protocols → collect RUTs
    3. SICI file → filter ONLY rows whose RUT belongs to those patients
    """
    report = []

    # --- Determine active protocols ---
    if active_study_names:
        active_protos = list(active_study_names)
    else:
        active_protos = list(ACTIVE_PROTOCOLS)
    report.append(f'Protocolos activos: {len(active_protos)}')

    # Build normalized map for protocol matching: norm -> canonical name
    active_norms_map = {_norm_study_name(n): n for n in active_protos}
    active_norms = set(active_norms_map.keys())

    def _is_active(name):
        if not name:
            return False
        return any(_study_name_matches_for_filter(name, an) for an in active_norms)

    def _canonical_name(name):
        """Resolve a raw study name (e.g. '200101 CA224104 CA PULMON') to its canonical protocol name (e.g. 'CA224-104')."""
        if not name:
            return name
        pn = _norm_study_name(name)
        if pn in active_norms_map:
            return active_norms_map[pn]
        matched = [(len(an), canon) for an, canon in active_norms_map.items() if _study_name_matches(name, an)]
        if matched:
            matched.sort(key=lambda t: t[0], reverse=True)
            return matched[0][1]
        return name

    # =====================================================
    # Load Budget CT SCAN values
    # =====================================================
    budget_ct_map, budget_currency_map = _load_budget_ct_scan()
    if budget_ct_map:
        report.append(f'Budget CT SCAN: {len(budget_ct_map) // 2} valores cargados desde budget_ct_scan.xlsx')
    else:
        report.append('Budget CT SCAN: sin archivo budget_ct_scan.xlsx o vacío')

    # =====================================================
    # Read all data files (in parallel for speed)
    # =====================================================
    import time as _time
    from concurrent.futures import ThreadPoolExecutor
    _t0 = _time.perf_counter()

    with ThreadPoolExecutor(max_workers=6) as _pool:
        _f_pac = _pool.submit(read_xlsx, 'pacientes')
        _f_sici = _pool.submit(read_xlsx, 'sici')
        _f_sap = _pool.submit(read_xlsx, 'sap')
        _f_sae = _pool.submit(read_xlsx, 'sae', 'planilla')
        _f_reg = _pool.submit(read_xlsx, 'regulatorio')
        _f_fac = _pool.submit(read_xlsx, 'facturacion')

    pac_rows, pac_headers, pac_sheet = _f_pac.result()
    sici_rows, sici_headers, sici_sheet = _f_sici.result()
    sap_rows, sap_headers, sap_sheet = _f_sap.result()
    sae_rows, sae_headers, sae_sheet = _f_sae.result()
    reg_rows, reg_headers, reg_sheet = _f_reg.result()
    fac_rows, fac_headers, fac_sheet = _f_fac.result()

    _t1 = _time.perf_counter()
    report.append(f'Lectura de archivos: {_t1 - _t0:.1f}s (paralelo)')
    report.append(f'Pacientes: {len(pac_rows):,} filas ({len(pac_headers)} columnas) [hoja: {pac_sheet}]')
    report.append(f'SICI: {len(sici_rows):,} filas ({len(sici_headers)} columnas) [hoja: {sici_sheet}]')
    report.append(f'SAP: {len(sap_rows):,} filas ({len(sap_headers)} columnas) [hoja: {sap_sheet}]')
    report.append(f'SAE: {len(sae_rows):,} filas ({len(sae_headers)} columnas) [hoja: {sae_sheet}]')
    report.append(f'Regulatorio: {len(reg_rows):,} filas ({len(reg_headers)} columnas) [hoja: {reg_sheet}]')
    report.append(f'Facturación: {len(fac_rows):,} filas ({len(fac_headers)} columnas) [hoja: {fac_sheet}]')

    report.append('')

    # =====================================================
    # PASO 2: Cargar Pacientes desde hoja Consolidado,
    #          filtrar por protocolos activos, recolectar RUTs
    # =====================================================
    all_patients = []
    patients = []         # patients in active protocols
    active_ruts = set()   # RUTs of patients in active protocols
    rut_to_screening = {} # RUT -> screening number (initialized here as fallback)

    try:
        if pac_rows and pac_headers:
            p_rows = pac_rows  # already loaded from Consolidado sheet via read_xlsx
            p_headers = pac_headers

            find_col = lambda cands: pick_column(p_headers, cands) if cands else None
            cm = {
                'coordinador': find_col(['coordinador', 'coordinadora']),
                'protocolo': find_col(['protocolo', 'convenio', 'estudio', 'protocol']),
                'nombre': find_col(['nombre paciente', 'nombre', 'paciente', 'nombre completo']),
                'rut': find_col(['rut', 'run']),
                'medico': find_col(['medico tratante', 'medico']),
                'fechaCI': find_col(['fecha firma ci', 'fecha ci', 'firma ci']),
                'screening': find_col(['n de screening', 'nro screening', 'screening']),
                'fechaRandom': find_col(['fecha real de randomizacion', 'fecha randomizacion']),
                'randomizacion': find_col(['n de randomizacion', 'nro randomizacion', 'randomizacion']),
                'estado': find_col(['estado paciente', 'estado', 'status']),
                'viaAdmin': find_col(['via de administracion', 'via administracion']),
            }

            # Dedup by RUT+Protocolo (keep last)
            dedup = OrderedDict()
            for r in p_rows:
                nombre = val_str(r, cm['nombre'])
                if not nombre or nombre == 'null':
                    continue
                rut = normalize_rut(val_str(r, cm['rut']))
                protocolo = val_str(r, cm['protocolo'])
                key = f'{rut}|||{protocolo}'
                dedup[key] = {
                    'coordinador': val_str(r, cm['coordinador']),
                    'protocolo': protocolo,
                    'nombre': nombre,
                    'rut': rut,
                    'medico': val_str(r, cm['medico']),
                    'fechaCI': val_str(r, cm['fechaCI']),
                    'screening': val_str(r, cm['screening']),
                    'fechaRandomizacion': val_str(r, cm['fechaRandom']),
                    'randomizacion': val_str(r, cm['randomizacion']),
                    'estado': val_str(r, cm['estado']),
                    'viaAdmin': val_str(r, cm['viaAdmin']),
                }
            all_patients = list(dedup.values())

            # Screening overrides
            SCREENING_OVERRIDES = {
                '7517879-4':  '275000010',
                '14647732-1': '275000009',
            }
            enriched = 0
            for pat in all_patients:
                scr = SCREENING_OVERRIDES.get(pat.get('rut', ''))
                if scr and not pat.get('screening'):
                    pat['screening'] = scr
                    enriched += 1
            if enriched:
                report.append(f'  - Screening enriquecido para {enriched} paciente(s)')

            report.append(f'Pacientes (Consolidado): {len(all_patients)} cargados desde hoja "{pac_sheet}"')
            report.append(f'Pacientes-Consolidado: {len(p_rows):,} filas ({len(p_headers)} columnas) [hoja: {pac_sheet}]')

            # --- Filter to active studies & collect RUTs ---
            rut_to_protocol = {}   # rut -> canonical protocol name
            rut_to_protocolo_pac = {}  # rut -> raw protocolo string from Pacientes
            rut_to_screening = {}  # rut -> screening number
            for pat in all_patients:
                protocolo = pat.get('protocolo', '')
                if not _is_active(protocolo):
                    continue
                patients.append(pat)
                rut = pat.get('rut', '')
                if rut:
                    active_ruts.add(rut)
                    rut_to_protocol[rut] = _canonical_name(protocolo)
                    rut_to_protocolo_pac[rut] = protocolo
                    scr = pat.get('screening', '')
                    if scr:
                        rut_to_screening[rut] = scr

            # RUT aliases: SICI RUT → Pacientes RUT
            RUT_ALIASES = {
                '6753616-9': '6753619-9',   # MK5684-004 – same person, typo in PAC
            }
            for sici_rut, pac_rut in RUT_ALIASES.items():
                if pac_rut in rut_to_protocol:
                    rut_to_protocol[sici_rut] = rut_to_protocol[pac_rut]
                if pac_rut in rut_to_protocolo_pac:
                    rut_to_protocolo_pac[sici_rut] = rut_to_protocolo_pac[pac_rut]
                if pac_rut in rut_to_screening:
                    rut_to_screening[sici_rut] = rut_to_screening[pac_rut]
                if pac_rut in active_ruts:
                    active_ruts.add(sici_rut)

            report.append(f'Pacientes activos: {len(patients)} (de {len(all_patients)} totales)')
            report.append(f'RUTs activos recolectados: {len(active_ruts)}')
            report.append(f'Mapeo RUT→Protocolo (PAC): {len(rut_to_protocol)} entradas')
    except Exception as e:
        report.append(f'Nota: No se pudo cargar Consolidado: {e}')

    # =====================================================
    # PASO 3: Build Dashboard Data (SICI + SAP)
    #   Filter SICI ONLY by patient RUTs from active protocols
    # =====================================================
    report.append(f'SICI columnas: {" | ".join(sici_headers[:12])}{"..." if len(sici_headers) > 12 else ""}')

    folio_key = pick_column(sici_headers, COLUMN_CANDIDATES['folio'])
    desc_key = pick_column(sici_headers, COLUMN_CANDIDATES['desc'])
    amount_key = pick_column(sici_headers, COLUMN_CANDIDATES['amount'])
    total_key  = pick_column(sici_headers, ['total'])  # columna TOTAL (con IVA) p/tarjetas resumen
    date_key = pick_column(sici_headers, COLUMN_CANDIDATES['date'])
    study_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
    sici_rut_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientRut'])

    report.append(f'SICI columna RUT: {sici_rut_key or "NO ENCONTRADA"}')
    report.append(f'SICI columna AMOUNT (neto): {amount_key or "NO ENCONTRADA"}')
    report.append(f'SICI columna TOTAL: {total_key or "NO ENCONTRADA"}')

    missing = []
    if not folio_key:
        missing.append('Folio')
    if not desc_key:
        missing.append('Descripcion/Prestacion')
    if not amount_key:
        missing.append('Monto/Importe')

    dashboard_data = None
    dashboard_error = None
    sici_filtered_rows = []  # always available for downstream cross-filters

    if missing:
        dashboard_error = f'No pude detectar columnas minimas en SICI: {", ".join(missing)}.\nColumnas disponibles: {" | ".join(sici_headers)}'
    else:
        # Patient index by folio (from PAC for name enrichment)
        pac_folio_key = pick_column(pac_headers, COLUMN_CANDIDATES['folio'])
        pac_name_key = pick_column(pac_headers, COLUMN_CANDIDATES['patientName'])
        patient_by_folio = {}
        if pac_folio_key and pac_name_key:
            for r in pac_rows:
                f = val_str(r, pac_folio_key)
                n = val_str(r, pac_name_key)
                if f and n:
                    patient_by_folio[f] = n

        # SICI columns used for SAP status linkage
        sici_origen_key = pick_column(sici_headers, COLUMN_CANDIDATES['origen'])
        sici_trans_key = pick_column(sici_headers, COLUMN_CANDIDATES['transaccion'])

        # SAP indexes for status
        # 1) by folio (legacy fallback)
        sap_folio_key = pick_column(sap_headers, COLUMN_CANDIDATES['folio'])
        sap_status_key = pick_column(sap_headers, COLUMN_CANDIDATES['status'])
        sap_status_by_folio = {}
        if sap_folio_key and sap_status_key:
            for r in sap_rows:
                f = val_str(r, sap_folio_key)
                st = val_str(r, sap_status_key)
                if f and st:
                    sap_status_by_folio[f] = st

        # 2) by SAP order / pedido (preferred when available)
        sap_order_key = pick_column(sap_headers, COLUMN_CANDIDATES['sap_order'])
        sap_status_by_order = {}
        if sap_order_key and sap_status_key:
            for r in sap_rows:
                order = val_str(r, sap_order_key)
                st = val_str(r, sap_status_key)
                if order and st:
                    sap_status_by_order[order] = st

        # Flag: SAP file was loaded and has entries → used to mark NO_SAP prestaciones
        sap_loaded = bool(sap_status_by_order) or bool(sap_status_by_folio)

        study_map = OrderedDict()
        next_id = 1
        today_iso = datetime.now().strftime('%Y-%m-%d')
        sici_filtered = 0
        sici_skipped_no_id = 0
        sici_skipped_no_rut = 0
        sici_skipped_rut = 0
        sici_included_no_rut_active = 0
        sici_status_from_order = 0
        sici_status_from_folio = 0
        sici_caja_rows = 0
        # Collect filtered SICI rows for downstream cross-filters/download
        sici_filtered_rows = []

        for row in sici_rows:
            # --- Early RUT filter (cheapest check → skip 90%+ of rows fast) ---
            row_rut = ''
            if active_ruts:
                row_rut = normalize_rut(val_str(row, sici_rut_key)) if sici_rut_key else ''
                row_rut = SICI_RUT_CORRECTIONS.get(row_rut, row_rut)
                if row_rut and row_rut not in active_ruts:
                    sici_skipped_rut += 1
                    continue

            folio = val_str(row, folio_key)
            raw_desc = val_str(row, desc_key)
            amount = parse_money(row.get(amount_key))
            total_amount = parse_money(row.get(total_key)) if total_key else None

            # Accept rows with folio OR transaccion (CAJA rows have no folio)
            trans_val = val_str(row, sici_trans_key) if sici_trans_key else ''
            row_id = folio or trans_val  # primary identifier for this row
            if not row_id or not raw_desc or amount is None:
                if not row_id:
                    sici_skipped_no_id += 1
                continue

            # --- PASO 3: Filter by patient RUT (rows without RUT) ---
            raw_study_name = val_str(row, study_key) or 'Sin Estudio'
            if active_ruts:
                if not row_rut:
                    # If RUT is missing but protocol is active, keep the row.
                    if not _is_active(raw_study_name):
                        sici_skipped_no_rut += 1
                        continue
                    sici_included_no_rut_active += 1
                else:
                    # RUT belongs to an active patient — include ALL their
                    # prestaciones regardless of convenio/protocol name.
                    # PAC is source of truth for study assignment:
                    if row_rut in rut_to_protocol:
                        raw_study_name = rut_to_protocol[row_rut]
            else:
                # Fallback when no patients loaded: filter by protocol name only
                if not _is_active(raw_study_name):
                    continue
            # Use canonical protocol name for display
            study_name = _canonical_name(raw_study_name)

            # Year range filter (optional, based on SICI entry date)
            if (year_from or year_to) and date_key:
                _row_dt = parse_date_to_iso(row.get(date_key))
                if _row_dt:
                    _row_yr = int(_row_dt[:4])
                    if year_from and _row_yr < year_from:
                        continue
                    if year_to and _row_yr > year_to:
                        continue

            # Exclude: prestaciones with total $0 or generic Consulta Médica
            if amount == 0:
                continue
            if _is_consulta_medica_basica(raw_desc):
                continue

            sici_filtered += 1

            # Collect original SICI row for filtered download
            sici_filtered_rows.append(row)

            if study_name not in study_map:
                study_map[study_name] = {
                    'id': next_id,
                    'name': study_name,
                    'type': 'Importado',
                    'sponsor': 'SAP / SICI',
                    'color': STUDY_COLORS[(next_id - 1) % len(STUDY_COLORS)],
                    'prestaciones': [],
                }
                next_id += 1

            study = study_map[study_name]
            patient_name = patient_by_folio.get(folio) if folio else None
            desc = f'{raw_desc} ({patient_name})' if patient_name else raw_desc
            dt = parse_date_to_iso(row.get(date_key)) or today_iso

            if not folio:
                sici_caja_rows += 1

            status = 'pendiente'

            # Prefer SAP lookup by order/pedido derived from SICI origen
            sap_text = None
            origen = val_str(row, sici_origen_key).upper() if sici_origen_key else ''
            pedido = ''
            if origen == 'FOLIO' and folio:
                pedido = folio + 'A'
            elif origen == 'CAJA' and sici_trans_key:
                trans = val_str(row, sici_trans_key)
                if trans:
                    pedido = trans + 'A'
            elif not origen and folio:
                # Fallback: assume FOLIO-based when no ORIGEN column value
                pedido = folio + 'A'

            if pedido:
                sap_text = sap_status_by_order.get(pedido)
                if sap_text:
                    sici_status_from_order += 1

            # Fallback: legacy lookup by folio
            if not sap_text:
                sap_text = sap_status_by_folio.get(folio)
                if sap_text:
                    sici_status_from_folio += 1

            if sap_text:
                inferred = infer_status_from_sap_text(sap_text)
                if inferred:
                    status = inferred

            prest_id = max((p['id'] for p in study['prestaciones']), default=0) + 1
            # ORIGEN=CAJA: solo Cobrado si SAP no indica explícitamente Pendiente
            is_caja = (origen == 'CAJA')
            sap_says_pendiente = (sap_text or '').strip().lower() == 'pendiente'
            if status == 'cobrado' or (is_caja and not sap_says_pendiente):
                status_fac_val = 'Cobrado'
            elif sap_loaded and not sap_text:
                # SAP file is loaded but this folio/pedido has no SAP entry → NO_SAP
                status_fac_val = 'NO_SAP'
            else:
                status_fac_val = 'Pendiente'
            study['prestaciones'].append({
                'id': prest_id,
                'desc': desc,
                'amount': amount,
                'total': total_amount if total_amount is not None else amount,
                'status': 'cobrado' if (is_caja and not sap_says_pendiente) else status,
                'status_fac': status_fac_val,  # updated again after SAE pass
                'resumen': _compute_resumen(status_fac_val, origen, dt),  # updated after SAE pass
                'folio': folio or '',
                'pedido_sap': pedido or '',
                'origen': origen,  # 'FOLIO' | 'CAJA' | ''
                'date': dt,
                'screening': rut_to_screening.get(row_rut, '') if row_rut else '',
                'budget': _lookup_budget(budget_ct_map, study['name'], _get_ct_scan_specific_category(desc, origen)),
                'budget_currency': _lookup_budget_currency(budget_currency_map, study['name'], _get_ct_scan_specific_category(desc, origen)),
            })

        report.append(f'SICI filas filtradas (por RUT de pacientes activos): {sici_filtered:,}')
        report.append(f'  - Con folio: {sici_filtered - sici_caja_rows:,}')
        report.append(f'  - Sin folio / CAJA (por transacción): {sici_caja_rows:,}')
        if sici_skipped_no_id:
            report.append(f'  - Sin folio NI transacción (excluidas): {sici_skipped_no_id:,}')
        if sici_skipped_no_rut:
            report.append(f'  - Sin RUT (excluidas): {sici_skipped_no_rut:,}')
        if sici_included_no_rut_active:
            report.append(f'  - Sin RUT pero protocolo activo (incluidas): {sici_included_no_rut_active:,}')
        if sici_skipped_rut:
            report.append(f'  - RUT no activo (excluidas): {sici_skipped_rut:,}')
        report.append(f'  - Estado SAP por pedido: {sici_status_from_order:,}')
        report.append(f'  - Estado SAP por folio (fallback): {sici_status_from_folio:,}')

        studies = [s for s in study_map.values() if s['prestaciones']]
        if not studies:
            dashboard_error = 'No se generaron prestaciones (revisa que SICI tenga folio/descripcion/monto con datos).'
        else:
            dashboard_data = {'studies': studies}

    # =====================================================
    # Build SICI index by RUT (for patient cross-reference)
    #   — filter by active patient RUTs —
    # =====================================================
    sici_pac_key = pick_column(sici_headers, COLUMN_CANDIDATES['patientName'])
    sici_conv_key = pick_column(sici_headers, COLUMN_CANDIDATES['study'])
    sici_origen_key = pick_column(sici_headers, COLUMN_CANDIDATES['origen'])
    sici_fecha_key = pick_column(sici_headers, COLUMN_CANDIDATES['date'])
    sici_ficha_key = pick_column(sici_headers, COLUMN_CANDIDATES['ficha'])
    sici_amount_key = pick_column(sici_headers, COLUMN_CANDIDATES['amount'])

    sici_by_rut = {}
    for row in sici_filtered_rows:  # use pre-filtered rows (much smaller)
        rut = normalize_rut(val_str(row, sici_rut_key)) if sici_rut_key else ''
        if not rut:
            continue
        convenio = val_str(row, sici_conv_key) if sici_conv_key else ''
        origen = val_str(row, sici_origen_key) if sici_origen_key else ''
        fecha = val_str(row, sici_fecha_key) if sici_fecha_key else ''
        ficha = val_str(row, sici_ficha_key) if sici_ficha_key else ''
        monto = parse_money(row.get(sici_amount_key)) if sici_amount_key else 0

        if rut not in sici_by_rut:
            sici_by_rut[rut] = {
                'convenios': set(),
                'origenes': set(),
                'fecha_min': fecha,
                'fecha_max': fecha,
                'ficha': ficha,
                'total_prestaciones': 0,
                'monto_total': 0,
            }
        s = sici_by_rut[rut]
        if convenio:
            s['convenios'].add(convenio)
        if origen:
            s['origenes'].add(origen)
        if fecha:
            if not s['fecha_min'] or fecha < s['fecha_min']:
                s['fecha_min'] = fecha
            if not s['fecha_max'] or fecha > s['fecha_max']:
                s['fecha_max'] = fecha
        s['total_prestaciones'] += 1
        s['monto_total'] += monto or 0

    report.append(f'SICI RUTs unicos (pacientes activos): {len(sici_by_rut)}')

    # =====================================================
    # Build Tabla Protocolos (REG <-> SICI cross)
    # =====================================================
    tabla_protocolos = []
    if reg_rows:
        reg_h = list(reg_rows[0].keys()) if reg_rows else []
        tip_key = next((k for k in reg_h if 'tipificaci' in k.lower()), None)
        co_key = next((k for k in reg_h if 'orden' in k.lower() and 'co' in k.lower()), None)
        sponsor_key = next((k for k in reg_h if k.strip().lower() == 'sponsor'), None)
        estudio_key = next((k for k in reg_h if k.strip().lower() == 'estudio'), None)
        fase_key = next((k for k in reg_h if k.strip().lower() == 'fase'), None)
        patologia_key = next((k for k in reg_h if 'patolog' in k.lower()), None)
        pi_key = next((k for k in reg_h if k.strip().lower() == 'pi'), None)
        coord_key = next((k for k in reg_h if 'coordinador' in k.lower() and ('cl' in k.lower() or 'clin' in k.lower())), None)
        if not coord_key:
            coord_key = next((k for k in reg_h if 'coordinador' in k.lower() and 'bot' in k.lower()), None)
        analista_key = next((k for k in reg_h if 'analista' in k.lower()), None)
        reg_key = next((k for k in reg_h if k.strip().lower() == 'regulatorio'), None)
        status_key = next((k for k in reg_h if k.strip().lower() == 'status'), None)

        report.append(f'Regulatorio columnas detectadas: Estudio={estudio_key}, Fase={fase_key}, Patologia={patologia_key}, PI={pi_key}, Sponsor={sponsor_key}, Status={status_key}')

        # Filtrado por defecto: usar estudios asignados a Jorge Castro en columna Analista.
        # Si no hay coincidencias, mantener fallback por protocolos activos configurados.
        reg_rows_active = []
        if analista_key and estudio_key:
            for reg in reg_rows:
                estudio_val = val_str(reg, estudio_key)
                analista_val = val_str(reg, analista_key).lower()
                if not estudio_val:
                    continue
                if 'jorge' in analista_val and 'castro' in analista_val:
                    reg_rows_active.append(reg)

        if reg_rows_active:
            report.append(f'Regulatorio filtrado por analista Jorge Castro: {len(reg_rows_active)} de {len(reg_rows)} filas')
        else:
            for reg in reg_rows:
                estudio_val = val_str(reg, estudio_key) if estudio_key else ''
                if not estudio_val:
                    continue
                if _is_active(estudio_val):
                    reg_rows_active.append(reg)
            report.append(f'Regulatorio filtrado por estudios activos (fallback): {len(reg_rows_active)} de {len(reg_rows)} filas')

        # Pre-normalize SICI convenios for matching (solo SICI filtrado por activos)
        sici_conv_list = []
        sici_source_rows = sici_filtered_rows if sici_filtered_rows else sici_rows
        if sici_conv_key:
            for row in sici_source_rows:
                conv = val_str(row, sici_conv_key).lower()
                conv_norm = re.sub(r'[\s\-_]+', '', conv)
                sici_conv_list.append(conv_norm)

        for reg in reg_rows_active:
            estudio = val_str(reg, estudio_key) if estudio_key else ''
            if not estudio:
                continue
            norm_est = re.sub(r'[\s\-_]+', '', estudio.lower())
            sici_count = sum(1 for c in sici_conv_list if norm_est in c or c in norm_est)

            tabla_protocolos.append({
                'Protocolo': estudio,
                'Fase': val_str(reg, fase_key) if fase_key else '',
                'Patologia': val_str(reg, patologia_key) if patologia_key else '',
                'Tipificacion': val_str(reg, tip_key) if tip_key else '',
                'PI': val_str(reg, pi_key) if pi_key else '',
                'Coordinador': val_str(reg, coord_key) if coord_key else '',
                'Regulatorio': val_str(reg, reg_key) if reg_key else '',
                'Sponsor': val_str(reg, sponsor_key) if sponsor_key else '',
                'CO (Finanzas)': val_str(reg, co_key) if co_key else '',
                'Status': val_str(reg, status_key) if status_key else '',
                'Prestaciones SICI': sici_count,
            })

    report.append(f'Tabla Protocolos: {len(tabla_protocolos)} protocolos')

    # =====================================================
    # Enrich patients with SICI data -> tabla_pacientes
    # =====================================================
    tabla_pacientes = []
    matched_ruts = 0
    for pat in patients:
        rut = pat.get('rut', '')
        sici_info = sici_by_rut.get(rut)

        if sici_info:
            matched_ruts += 1

        tabla_pacientes.append({
            'RUT': rut,
            'Paciente': pat.get('nombre', ''),
            'Protocolo': pat.get('protocolo', ''),
            'Coordinador': pat.get('coordinador', ''),
            'Medico': pat.get('medico', ''),
            'Estado': pat.get('estado', ''),
            'N Screening': pat.get('screening', ''),
            'N Randomizacion': pat.get('randomizacion', ''),
            'Fecha CI': pat.get('fechaCI', ''),
            'Via Admin': pat.get('viaAdmin', ''),
            'Ficha SICI': sici_info['ficha'] if sici_info else '',
            'Prestaciones SICI': sici_info['total_prestaciones'] if sici_info else 0,
            'Monto Total SICI': sici_info['monto_total'] if sici_info else 0,
            'Primera Fecha SICI': sici_info['fecha_min'] if sici_info else '',
            'Ultima Fecha SICI': sici_info['fecha_max'] if sici_info else '',
            'En SICI': 'Si' if sici_info else 'No',
        })

    report.append(f'Pacientes con datos SICI: {matched_ruts} de {len(patients)}')
    report.append(f'Tabla Pacientes: {len(tabla_pacientes)} filas')

    report.append('')
    if dashboard_data:
        report.append(f'Dashboard: {len(dashboard_data["studies"])} estudios importados.')
    elif dashboard_error:
        report.append(f'Dashboard: {dashboard_error}')

    # Build siciFiltered export (original columns, JSON-safe values)
    sici_export = []
    sae_raw_export = []    # filas SAE filtradas (folio válido + estudio activo)
    sae_all_export = []    # TODAS las filas de la planilla SAE (sin filtro)
    sae_by_study = {}      # canonical study → set of unique SAE folios
    sae_cost_by_study = {} # canonical study → sum of financial cost (NETO/TOTAL) for SAE rows
    sae_stats = {}         # SAE statistics summary (populated below)
    if dashboard_data and not missing:
        export_keys = [k for k in sici_headers if k]
        # Claves para calcular PEDIDO_SAP
        exp_origen_key = pick_column(sici_headers, COLUMN_CANDIDATES['origen'])
        exp_folio_key  = pick_column(sici_headers, COLUMN_CANDIDATES['folio'])
        exp_trans_key  = pick_column(sici_headers, COLUMN_CANDIDATES['transaccion'])
        # Índice SAP: Pedido de cliente → Estado global + Valor neto
        sap_order_key  = pick_column(sap_headers, COLUMN_CANDIDATES['sap_order'])
        sap_estado_key = pick_column(sap_headers, COLUMN_CANDIDATES['estado_global'])
        sap_neto_key   = pick_column(sap_headers, COLUMN_CANDIDATES['sap_neto'])
        sap_estado_by_pedido = {}
        sap_neto_by_pedido = {}  # pedido → valor neto (float)
        sap_estado_by_folio_exp = {}  # folio directo → estado (fallback, igual que el build)

        # Llaves activas desde SICI filtrado para acotar SAP/FAC/SAE
        active_sici_folios = set()
        active_sap_orders = set()
        if exp_folio_key:
            for r in sici_filtered_rows:
                _f = val_str(r, exp_folio_key)
                if _f:
                    active_sici_folios.add(_f)
        if exp_origen_key:
            for r in sici_filtered_rows:
                _or = str(r.get(exp_origen_key) or '').strip().upper()
                if _or == 'FOLIO' and exp_folio_key:
                    _ord = val_str(r, exp_folio_key)
                    if _ord:
                        active_sap_orders.add(_ord + 'A')
                elif _or == 'CAJA' and exp_trans_key:
                    _ord = val_str(r, exp_trans_key)
                    if _ord:
                        active_sap_orders.add(_ord + 'A')

        if sap_order_key and sap_estado_key:
            sap_rows_active_count = 0
            sap_folio_key_exp = pick_column(sap_headers, COLUMN_CANDIDATES['folio'])
            sap_estado_by_folio_exp = {}  # folio (sin 'A') → estado (fallback igual que el build)
            for r in sap_rows:
                pedido_raw = str(r.get(sap_order_key) or '').strip()
                estado_raw = str(r.get(sap_estado_key) or '').strip()
                # Índice Neto: SIN filtro (se usa para SAE cuyo folio puede no estar en SICI)
                if pedido_raw and sap_neto_key:
                    _neto_val = parse_money(r.get(sap_neto_key)) or 0
                    sap_neto_by_pedido[pedido_raw] = sap_neto_by_pedido.get(pedido_raw, 0) + _neto_val
                # Índice Estado por folio directo (fallback)
                if sap_folio_key_exp and estado_raw:
                    _fol = str(r.get(sap_folio_key_exp) or '').strip()
                    if _fol:
                        sap_estado_by_folio_exp[_fol] = estado_raw
                # Índice Estado: filtrado a estudios activos
                if active_sap_orders and pedido_raw and pedido_raw not in active_sap_orders:
                    continue
                if pedido_raw:
                    sap_estado_by_pedido[pedido_raw] = estado_raw
                    sap_rows_active_count += 1
            report.append(f'SAP índice Pedido→Estado: {len(sap_estado_by_pedido):,} entradas '
                          f'(col pedido="{sap_order_key}", col estado="{sap_estado_key}")')
            report.append(f'SAP índice Pedido→Neto (sin filtro): {len(sap_neto_by_pedido):,} entradas (col neto="{sap_neto_key}")')
            report.append(f'SAP filtrado por estudios activos: {sap_rows_active_count:,} filas útiles')
        else:
            report.append(f'SAP índice Pedido→Estado: no se detectaron columnas '
                          f'(pedido={sap_order_key}, estado={sap_estado_key})')

        def _normalize_sae_folio(raw_val):
            """Return SAE folio as digits-only string, or '' when invalid."""
            s = str(raw_val or '').strip()
            if not s:
                return ''
            su = s.upper()
            if su in {'N/A', 'NA', 'NULL', 'NONE', '-'}:
                return ''
            # Accept integer-like values (e.g. 438276 or 438276.0)
            m = re.match(r'^\s*(\d+)(?:\.0+)?\s*$', s)
            if m:
                return m.group(1)
            return ''

        # Índice SAE: set de folios presentes en hoja 'planilla'
        sae_folio_key = pick_column(sae_headers, COLUMN_CANDIDATES['folio'])
        sae_folios = set()
        sae_rows_invalid_folio = 0
        if sae_folio_key:
            for r in sae_rows:
                f = _normalize_sae_folio(r.get(sae_folio_key))
                if not f:
                    sae_rows_invalid_folio += 1
                    continue
                if active_sici_folios and f not in active_sici_folios:
                    continue
                sae_folios.add(f)
            report.append(f'SAE índice Folios: {len(sae_folios):,} folios únicos (col="{sae_folio_key}")')
            report.append(f'SAE filas omitidas por Folio inválido/vacío: {sae_rows_invalid_folio:,}')
            # Second pass: update status_fac and resumen for prestaciones cuyo folio está en SAE
            sae_upgraded = 0
            for s in study_map.values():
                for p in s['prestaciones']:
                    if p.get('folio'):
                        norm_f = _normalize_sae_folio(p['folio'])
                        if norm_f and norm_f in sae_folios:
                            p['sae'] = 'SAE'
                            if p['status_fac'] != 'Cobrado':
                                p['status_fac'] = 'Cobrado'
                                p['resumen'] = 'Cobrado'
                                sae_upgraded += 1
            if sae_upgraded:
                report.append(f'STATUS_FAC: {sae_upgraded:,} prestaciones actualizadas a Cobrado por SAE')
        else:
            report.append(f'SAE índice Folios: columna folio no detectada en hoja "{sae_sheet}"')
        # Índice FAC: Pedido → Folio DTE
        fac_pedido_key  = pick_column(fac_headers, COLUMN_CANDIDATES['fac_pedido'])
        fac_folio_key   = pick_column(fac_headers, COLUMN_CANDIDATES['fac_folio_dte'])
        fac_by_pedido = {}
        if fac_pedido_key and fac_folio_key:
            fac_rows_active_count = 0
            for r in fac_rows:
                pedido_raw = str(r.get(fac_pedido_key) or '').strip()
                factura_raw = str(r.get(fac_folio_key) or '').strip()
                if active_sap_orders and pedido_raw and pedido_raw not in active_sap_orders:
                    continue
                if pedido_raw:
                    fac_by_pedido[pedido_raw] = factura_raw
                    fac_rows_active_count += 1
            report.append(f'FAC índice Pedido→Folio DTE: {len(fac_by_pedido):,} entradas '
                          f'(col pedido="{fac_pedido_key}", col folio DTE="{fac_folio_key}")')
            report.append(f'Facturación filtrada por estudios activos: {fac_rows_active_count:,} filas útiles')
        else:
            report.append(f'FAC índice Pedido→Folio DTE: columnas no detectadas '
                          f'(pedido={fac_pedido_key}, folio DTE={fac_folio_key})')
        # Detect financial columns to filter zero-only rows
        _fin_names = {'exento', 'afecto', 'iva', 'neto', 'total'}
        fin_col_keys = [k for k in export_keys if k.strip().lower() in _fin_names]
        report.append(f'Columnas financieras detectadas para filtro ceros: {fin_col_keys}')
        # Mapa folio→estudio desde SICI (para enriquecer filas del archivo SAE)
        folio_to_study_map = {}
        if exp_folio_key and study_key:
            for _r in sici_filtered_rows:
                _f = str(_r.get(exp_folio_key) or '').strip()
                _s = str(_r.get(study_key) or '').strip()
                if _f and _s:
                    folio_to_study_map[_f] = _s
        report.append(f'Mapa folio→estudio SICI: {len(folio_to_study_map):,} entradas')

        def _is_zero_val(v):
            if v is None:
                return True
            s = str(v).strip()
            if s in ('', 'None', 'none', 'null', 'NULL'):
                return True
            try:
                return float(s.replace(',', '.').replace(' ', '')) == 0
            except Exception:
                return False

        sici_dropped_zeros = 0
        for row in sici_filtered_rows:
            export_row = OrderedDict()
            for k in export_keys:
                v = row.get(k)
                # Convert datetime/date to ISO string for JSON serialization
                if isinstance(v, datetime):
                    v = v.strftime('%Y-%m-%d %H:%M:%S')
                elif isinstance(v, date):
                    v = v.isoformat()
                elif hasattr(v, 'isoformat'):
                    v = v.isoformat()
                export_row[k] = v
            # Skip rows where ALL financial columns (EXENTO, AFECTO, IVA, NETO, TOTAL) are zero
            if fin_col_keys and all(_is_zero_val(export_row.get(c)) for c in fin_col_keys):
                sici_dropped_zeros += 1
                continue
            # Calcular PEDIDO_SAP según ORIGEN
            origen_val = str(row.get(exp_origen_key) or '').strip().upper()
            if origen_val == 'FOLIO' and exp_folio_key:
                pedido_sap = val_str(row, exp_folio_key) + 'A'
            elif origen_val == 'CAJA' and exp_trans_key:
                pedido_sap = val_str(row, exp_trans_key) + 'A'
            else:
                pedido_sap = ''
            # Buscar STATUS_SAP en el índice SAP por Pedido de cliente
            if pedido_sap:
                status_sap = sap_estado_by_pedido.get(pedido_sap, '')
            else:
                status_sap = ''
            # Fallback: buscar por folio directo (igual que el build de prestaciones)
            if not status_sap and exp_folio_key:
                _exp_folio_raw = str(row.get(exp_folio_key) or '').strip()
                status_sap = sap_estado_by_folio_exp.get(_exp_folio_raw, '')
            if not status_sap:
                status_sap = 'NO_SAP' if pedido_sap else ''
            # Columnas adicionales para gestión financiera
            sici_folio_val = str(row.get(exp_folio_key) or '').strip() if exp_folio_key else ''
            sae_val = 'SAE' if sici_folio_val and sici_folio_val in sae_folios else 'NO_SAE'
            export_row['PEDIDO_SAP'] = pedido_sap
            export_row['STATUS_SAP'] = status_sap
            export_row['N° FACTURA'] = fac_by_pedido.get(pedido_sap, 'Pendiente') if pedido_sap else ''
            export_row['SAE'] = sae_val
            _status_fac_val = _compute_status_fac(status_sap, sae_val)
            # CAJA = pagado en caja → Cobrado SOLO si SAP no dice explícitamente Pendiente
            if origen_val == 'CAJA' and _status_fac_val not in ('Pendiente',):
                _status_fac_val = 'Cobrado'
            elif origen_val == 'CAJA' and _status_fac_val == 'Pendiente' and (not status_sap or status_sap == 'NO_SAP'):
                # CAJA sin pedido SAP o sin estado → Cobrado (pagado en caja)
                _status_fac_val = 'Cobrado'
            export_row['STATUS_FAC'] = _status_fac_val
            # Leer descripción del row actual (raw_desc es del loop anterior y no es válido aquí)
            _exp_desc = str(row.get(desc_key) or '').strip() if desc_key else ''
            export_row['CT_SCAN'] = _get_ct_scan_category(_exp_desc, origen_val)
            # ESTUDIO: Protocolo del paciente desde archivo Pacientes (cruce por RUT)
            _sici_rut_val = normalize_rut(str(row.get(sici_rut_key) or '').strip()) if sici_rut_key else ''
            export_row['ESTUDIO'] = rut_to_protocolo_pac.get(_sici_rut_val, '') if _sici_rut_val else ''
            export_row['N_SCREENING'] = rut_to_screening.get(_sici_rut_val, '') if _sici_rut_val else ''
            # BUDGET: valor de contrato según estudio + categoría CT SCAN específica
            _ct_specific_cat = _get_ct_scan_specific_category(_exp_desc, origen_val)
            _budget_estudio = export_row['ESTUDIO'] or (_canonical_name(str(row.get(study_key) or '').strip()) if study_key else '')
            export_row['BUDGET'] = _lookup_budget(budget_ct_map, _budget_estudio, _ct_specific_cat) if _ct_specific_cat else ''
            export_row['MONEDA_BUDGET'] = _lookup_budget_currency(budget_currency_map, _budget_estudio, _ct_specific_cat) if _ct_specific_cat else ''
            # RESUMEN: Cobrado / Pendiente / Castigar según STATUS_FAC, SAE, antigüedad y ORIGEN
            # SAE = Cobrado. Castigar: solo FOLIO + Pendiente + > 2 años.
            _exp_date_iso = parse_date_to_iso(row.get(date_key)) if date_key else None
            export_row['RESUMEN'] = _compute_resumen(_status_fac_val, origen_val, _exp_date_iso or '', sae_val)
            # Conteo SAE por estudio: folios ÚNICOS en SAE (no prestaciones)
            if study_key and sae_val == 'SAE' and sici_folio_val:
                raw_study = str(row.get(study_key) or '').strip()
                if raw_study:
                    canonical = _canonical_name(raw_study)
                    if canonical not in sae_by_study:
                        sae_by_study[canonical] = set()
                    sae_by_study[canonical].add(sici_folio_val)
            sici_export.append(export_row)
        # Convert sets to counts (preliminary – will be rebuilt after SAE raw export)
        sae_total_folios = sum(len(v) for v in sae_by_study.values())
        sae_by_study = {k: len(v) for k, v in sae_by_study.items()}
        report.append(f'SAE Stats (SICI cross): {sae_total_folios} folios por cruce SICI')

        # ---- Build sae_stats from SICI export (source of truth for card and modal) ----
        _sae_sici_by_study = {}  # study → { folios: set, total: float, cobrado: float, pendiente: float }
        _total_key_exp = pick_column(export_keys, ['TOTAL', 'total']) or 'TOTAL'
        _folio_key_exp = pick_column(export_keys, COLUMN_CANDIDATES['folio'])
        _estudio_key_exp = 'ESTUDIO'
        for _er in sici_export:
            if str(_er.get('SAE', '')).strip().upper() != 'SAE':
                continue
            _est = str(_er.get(_estudio_key_exp, '') or '').strip()
            if not _est:
                # Fallback: convenio
                _ck = pick_column(export_keys, COLUMN_CANDIDATES.get('study', []))
                _est = _canonical_name(str(_er.get(_ck, '') or '').strip()) if _ck else ''
            if not _est:
                _est = 'Sin Estudio'
            if _est not in _sae_sici_by_study:
                _sae_sici_by_study[_est] = {'folios': set(), 'total': 0, 'cobrado': 0, 'pendiente': 0}
            _fol = str(_er.get(_folio_key_exp, '') or '').strip() if _folio_key_exp else ''
            _tot = parse_money(_er.get(_total_key_exp)) or 0
            _ssap = unicodedata.normalize('NFD', str(_er.get('STATUS_SAP', '') or '')).encode('ascii', 'ignore').decode().lower().strip()
            if _fol:
                _sae_sici_by_study[_est]['folios'].add(_fol)
            _sae_sici_by_study[_est]['total'] += _tot
            if 'concluid' in _ssap:
                _sae_sici_by_study[_est]['cobrado'] += _tot
            else:
                _sae_sici_by_study[_est]['pendiente'] += _tot
        _sae_sici_total_folios = sum(len(v['folios']) for v in _sae_sici_by_study.values())
        _sae_sici_total_cost = int(sum(v['total'] for v in _sae_sici_by_study.values()))
        _sae_sici_list = []
        for _st3, _v3 in sorted(_sae_sici_by_study.items(), key=lambda x: -x[1]['total']):
            _nf3 = len(_v3['folios'])
            _ct3 = int(_v3['total'])
            _co3 = int(_v3['cobrado'])
            _pe3 = int(_v3['pendiente'])
            _sae_sici_list.append({
                'study': _st3, 'folios': _nf3, 'cost': _ct3,
                'cobrado': _co3, 'pendiente': _pe3,
                'pctFolios': round(_nf3 / _sae_sici_total_folios * 100, 1) if _sae_sici_total_folios else 0,
                'pctCost': round(_ct3 / _sae_sici_total_cost * 100, 1) if _sae_sici_total_cost else 0,
            })
        sae_stats = {'totalFolios': _sae_sici_total_folios, 'totalCost': _sae_sici_total_cost, 'byStudy': _sae_sici_list}
        report.append(f'SAE Stats (desde SICI filtrado): {_sae_sici_total_folios} folios únicos, ${_sae_sici_total_cost:,} costo TOTAL')

        # ---- Serializar TODAS las filas del ARCHIVO SAE (planilla completa) ----
        sae_study_key_file = pick_column(sae_headers, COLUMN_CANDIDATES['study'])
        report.append(f'SAE columna Estudio propia: "{sae_study_key_file}"')
        for _sr_all in sae_rows:
            er_all = OrderedDict()
            for _k in sae_headers:
                if not _k:
                    continue
                _v = _sr_all.get(_k)
                if isinstance(_v, datetime):
                    _v = _v.strftime('%Y-%m-%d %H:%M:%S')
                elif isinstance(_v, date):
                    _v = _v.isoformat()
                elif hasattr(_v, 'isoformat'):
                    _v = _v.isoformat()
                er_all[_k] = _v
            # Enriquecer con pedido SAP y valor neto si tiene folio
            _sf_all = _normalize_sae_folio(_sr_all.get(sae_folio_key)) if sae_folio_key else ''
            if _sf_all:
                _ped_all = _sf_all + 'A'
                er_all['PEDIDO_SAP'] = _ped_all
                er_all['VALOR_NETO_SAP'] = sap_neto_by_pedido.get(_ped_all, 0)
            else:
                er_all['PEDIDO_SAP'] = ''
                er_all['VALOR_NETO_SAP'] = ''
            # Estudio
            _sst_all = ''
            if sae_study_key_file:
                _sst_all = str(_sr_all.get(sae_study_key_file) or '').strip()
            if not _sst_all and _sf_all:
                _sst_all = folio_to_study_map.get(_sf_all, '')
            if _sst_all:
                _sst_all = _canonical_name(_sst_all)
            er_all['ESTUDIO_SICI'] = _sst_all
            sae_all_export.append(er_all)
        report.append(f'SAE planilla completa: {len(sae_all_export):,} filas')

        # ---- Serializar filas SAE filtradas (folio válido + estudio activo) ----
        _sae_by_study_file = {}  # canonical study → count of events
        _sae_cost_folios_seen = {}  # canonical study → set of folios already counted for cost
        for _sr in sae_rows:
            # Regla solicitada: incluir solo SAE con número de folio válido
            _sf = _normalize_sae_folio(_sr.get(sae_folio_key)) if sae_folio_key else ''
            if not _sf:
                continue

            er = OrderedDict()
            for _k in sae_headers:
                if not _k:
                    continue
                _v = _sr.get(_k)
                if isinstance(_v, datetime):
                    _v = _v.strftime('%Y-%m-%d %H:%M:%S')
                elif isinstance(_v, date):
                    _v = _v.isoformat()
                elif hasattr(_v, 'isoformat'):
                    _v = _v.isoformat()
                er[_k] = _v
            # Primero usar columna Estudio del propio archivo SAE
            _sst = ''
            if sae_study_key_file:
                _sst = str(_sr.get(sae_study_key_file) or '').strip()
            # Fallback: cruzar vía folio→estudio desde SICI
            if not _sst:
                _sst = folio_to_study_map.get(_sf, '')
            # Normalizar nombre con mapa canónico
            if _sst:
                _sst = _canonical_name(_sst)
            # Mantener solo estudios activos configurados en el dashboard
            if _sst and not _is_active(_sst):
                continue
            # Costo SAE desde SAP: folio + "A" → pedido SAP → valor neto
            _pedido_sae = _sf + 'A'
            _sap_cost = sap_neto_by_pedido.get(_pedido_sae, 0)
            er['PEDIDO_SAP'] = _pedido_sae
            er['VALOR_NETO_SAP'] = _sap_cost
            er['ESTUDIO_SICI'] = _sst
            if _sst:
                _sae_by_study_file[_sst] = _sae_by_study_file.get(_sst, 0) + 1
                # Acumular costo SAP por estudio (una sola vez por folio único)
                if _sst not in _sae_cost_folios_seen:
                    _sae_cost_folios_seen[_sst] = set()
                if _sf not in _sae_cost_folios_seen[_sst]:
                    _sae_cost_folios_seen[_sst].add(_sf)
                    sae_cost_by_study[_sst] = sae_cost_by_study.get(_sst, 0) + _sap_cost
            sae_raw_export.append(er)
        # SAE file stats (informational only, sae_stats comes from SICI)
        _sae_total_events = sum(_sae_by_study_file.values())
        _sae_total_cost_sap = int(sum(sae_cost_by_study.values()))
        _unique_folios_total = sum(len(v) for v in _sae_cost_folios_seen.values())
        report.append(f'SAE archivo: {len(sae_raw_export):,} filas / {len(_sae_by_study_file):,} estudios / {_sae_total_events:,} eventos (col="{sae_study_key_file}")')
        report.append(f'SAE costo desde SAP (valor neto): ${_sae_total_cost_sap:,} ({_unique_folios_total} folios únicos)')

        if sici_dropped_zeros:
            report.append(f'SICI filas eliminadas (todos financieros en cero): {sici_dropped_zeros:,}')
        report.append(f'SICI filtrado para descarga: {len(sici_export):,} filas')

    report.append(f'Tablas generadas: {len(tabla_pacientes)} pacientes, {len(sici_export)} filas SICI filtrado.')

    return {
        'ok': True,
        'dashboardData': dashboard_data,
        'dashboardError': dashboard_error,
        'tablaPacientes': tabla_pacientes,
        'tablaProtocolos': tabla_protocolos,
        'siciFiltered': sici_export,
        'saeByStudy': sae_by_study,
        'saeStats': sae_stats,
        'saeRawRows': sae_raw_export if include_sae_raw_rows else [],
        'saeAllRows': sae_all_export if include_sae_all_rows else [],
        'patients': patients,
        'sapAllRows': [dict(r) for r in sap_rows] if include_sap_all_rows else [],
        'report': report,
        'columnInfo': {
            'sici': sici_headers,
            'sap': sap_headers,
            'pac': pac_headers,
            'sae': sae_headers,
            'reg': reg_headers if reg_rows else [],
        },
    }
