
// ---- Boot diagnostic ----
console.log('%c[BOOT] Script parse started', 'color:lime;font-weight:bold');
window.__BOOT_DIAG = { parseStart: Date.now(), errors: [] };
// ---- end boot diagnostic ----

// =========================================================
// DATA LAYER - LocalStorage persistence
// =========================================================

const STORAGE_KEY = 'clinical_studies_dashboard_v2';
const THEME_KEY = 'clinical_studies_theme_v1';

const DEFAULT_FACTURACION_MODE = 'Neto';

function _normalizeFacturacionMode(mode) {
    const m = String(mode || '').trim().toLowerCase();
    if (m === 'neto') return 'Neto';
    if (m === 'bruto') return 'Bruto';
    return DEFAULT_FACTURACION_MODE;
}

function _getStudyByName(studyName) {
    const n = typeof _normStudy === 'function' ? _normStudy(studyName) : String(studyName || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!n) return null;
    return DATA?.studies?.find(s => {
        const sn = (typeof _normStudy === 'function' ? _normStudy(s?.name) : String(s?.name || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase());
        return sn === n || sn.includes(n) || n.includes(sn);
    }) || null;
}

function _getStudyFacturacionMode(studyName) {
    const s = _getStudyByName(studyName);
    return _normalizeFacturacionMode(s?.facturacion);
}

const STUDY_COLORS = [
    '#3b82f6','#22c55e','#eab308','#ef4444','#a855f7',
    '#06b6d4','#f97316','#ec4899','#14b8a6','#8b5cf6',
    '#f43f5e','#0ea5e9','#84cc16','#d946ef','#fb923c','#6366f1'
];

function getDefaultData() {
    return {
        studies: [
            { id: 1,  name: 'CA209-8TT',                        type: 'Oncología',    sponsor: 'Bristol-Myers Squibb', facturacion: 'Bruto', color: STUDY_COLORS[0],  prestaciones: [
                { id: 1, desc: 'Consulta screening',     amount: 180000, status: 'cobrado',   date: '2025-11-10' },
                { id: 2, desc: 'TAC tórax-abdomen',      amount: 320000, status: 'cobrado',   date: '2025-11-15' },
                { id: 3, desc: 'Laboratorio ciclo 2',    amount: 95000,  status: 'pendiente', date: '2026-01-22' },
                { id: 4, desc: 'Consulta seguimiento',   amount: 180000, status: 'pendiente', date: '2026-02-10' },
            ]},
            { id: 3,  name: 'CA224-104',                         type: 'Neumología',   sponsor: 'Bristol-Myers Squibb', facturacion: 'Bruto', color: STUDY_COLORS[2],  prestaciones: [
                { id: 1, desc: 'Broncoscopía',           amount: 380000, status: 'cobrado',   date: '2025-10-20' },
                { id: 2, desc: 'TAC alta resolución',    amount: 350000, status: 'pendiente', date: '2026-02-05' },
                { id: 3, desc: 'Consulta ciclo 3',       amount: 180000, status: 'pendiente', date: '2026-02-18' },
            ]},
            { id: 4,  name: 'CA224-1093',                        type: 'Oncología',    sponsor: 'Bristol-Myers Squibb', facturacion: 'Bruto', color: STUDY_COLORS[3],  prestaciones: [
                { id: 1, desc: 'Screening completo',     amount: 420000, status: 'cobrado',   date: '2025-08-14' },
                { id: 2, desc: 'Infusión ciclo 1',       amount: 310000, status: 'cobrado',   date: '2025-09-20' },
                { id: 3, desc: 'Ecocardiograma',         amount: 150000, status: 'pendiente', date: '2025-11-28' },
            ]},
            { id: 5,  name: 'GCT1046-06',                        type: 'Neumología',   sponsor: 'Gilead/Genmab',        facturacion: 'Bruto', color: STUDY_COLORS[4],  prestaciones: [
                { id: 1, desc: 'PET-CT basal',           amount: 520000, status: 'cobrado',   date: '2025-10-01' },
                { id: 2, desc: 'Laboratorio screening',  amount: 110000, status: 'cobrado',   date: '2025-10-05' },
                { id: 3, desc: 'Infusión ciclo 2',       amount: 290000, status: 'pendiente', date: '2026-01-15' },
                { id: 4, desc: 'TAC control',            amount: 320000, status: 'pendiente', date: '2026-02-20' },
            ]},
            { id: 6,  name: 'MK2400-001',                        type: 'Oncología',    sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[5],  prestaciones: [
                { id: 1, desc: 'Consulta enrolamiento',  amount: 200000, status: 'cobrado',   date: '2025-12-01' },
                { id: 2, desc: 'Laboratorio basal',      amount: 105000, status: 'pendiente', date: '2026-01-10' },
            ]},
            { id: 7,  name: 'MK3475-587',                        type: 'Oncología',    sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[6],  prestaciones: [
                { id: 1, desc: 'TAC seguimiento',        amount: 320000, status: 'cobrado',   date: '2025-07-22' },
                { id: 2, desc: 'Consulta seguimiento Q3', amount: 180000, status: 'cobrado',  date: '2025-10-18' },
                { id: 3, desc: 'Laboratorio Q4',         amount: 95000,  status: 'pendiente', date: '2025-12-20' },
                { id: 4, desc: 'Consulta seguimiento Q1', amount: 180000, status: 'pendiente', date: '2026-01-28' },
            ]},
            { id: 8,  name: 'MK3475-716',                        type: 'Dermatología', sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[7],  prestaciones: [
                { id: 1, desc: 'Dermatoscopía digital',  amount: 220000, status: 'cobrado',   date: '2025-09-10' },
                { id: 2, desc: 'Biopsia punch',          amount: 280000, status: 'cobrado',   date: '2025-09-15' },
                { id: 3, desc: 'Infusión ciclo 3',       amount: 310000, status: 'pendiente', date: '2026-02-01' },
                { id: 4, desc: 'PET-CT intermedio',      amount: 520000, status: 'pendiente', date: '2026-02-15' },
            ]},
            { id: 9,  name: 'MK5684-004',                        type: 'Oncología',    sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[8],  prestaciones: [
                { id: 1, desc: 'Screening + labs',       amount: 350000, status: 'cobrado',   date: '2025-11-05' },
                { id: 2, desc: 'Consulta ciclo 1',       amount: 180000, status: 'pendiente', date: '2026-01-20' },
            ]},
            { id: 10, name: 'MK6070-002',                        type: 'Oncología',    sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[9],  prestaciones: [
                { id: 1, desc: 'TAC basal',              amount: 320000, status: 'cobrado',   date: '2025-08-30' },
                { id: 2, desc: 'Infusión ciclo 2',       amount: 290000, status: 'cobrado',   date: '2025-10-15' },
                { id: 3, desc: 'Laboratorio ciclo 3',    amount: 95000,  status: 'pendiente', date: '2025-12-10' },
                { id: 4, desc: 'Ecografía abdominal',    amount: 160000, status: 'pendiente', date: '2026-02-08' },
            ]},
            { id: 11, name: 'MK6482-015',                        type: 'Oncología',    sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[10], prestaciones: [
                { id: 1, desc: 'RNM cerebral',           amount: 420000, status: 'cobrado',   date: '2025-10-25' },
                { id: 2, desc: 'Consulta ciclo 2',       amount: 180000, status: 'pendiente', date: '2026-01-25' },
                { id: 3, desc: 'Laboratorio ciclo 2',    amount: 95000,  status: 'pendiente', date: '2026-01-25' },
            ]},
            { id: 12, name: 'MK7240-008',                        type: 'Inmunología',  sponsor: 'Merck',                facturacion: 'Bruto', color: STUDY_COLORS[11], prestaciones: [
                { id: 1, desc: 'Infusión ciclo 1',       amount: 310000, status: 'cobrado',   date: '2025-12-10' },
                { id: 2, desc: 'Laboratorio ciclo 1',    amount: 95000,  status: 'cobrado',   date: '2025-12-10' },
                { id: 3, desc: 'TAC control',            amount: 320000, status: 'pendiente', date: '2026-02-12' },
            ]},
            { id: 13, name: 'TCD16843 THOR-707-101',             type: 'Oncología',    sponsor: 'Takeda',               facturacion: 'Bruto', color: STUDY_COLORS[12], prestaciones: [
                { id: 1, desc: 'PET-CT screening',       amount: 520000, status: 'cobrado',   date: '2025-06-18' },
                { id: 2, desc: 'Infusión ciclo 4',       amount: 310000, status: 'cobrado',   date: '2025-11-22' },
                { id: 3, desc: 'Laboratorio ciclo 5',    amount: 95000,  status: 'pendiente', date: '2026-01-18' },
                { id: 4, desc: 'TAC intermedio',         amount: 320000, status: 'pendiente', date: '2026-02-22' },
            ]},
            { id: 14, name: 'TCD17620',                          type: 'Oncología',    sponsor: 'Takeda',               facturacion: 'Bruto', color: STUDY_COLORS[13], prestaciones: [
                { id: 1, desc: 'Consulta screening',     amount: 200000, status: 'cobrado',   date: '2025-11-30' },
                { id: 2, desc: 'Ecocardiograma',         amount: 150000, status: 'pendiente', date: '2026-01-15' },
                { id: 3, desc: 'Infusión ciclo 1',       amount: 290000, status: 'pendiente', date: '2026-02-05' },
            ]},
            { id: 15, name: 'V940-011',                          type: 'Inmunología',  sponsor: 'Moderna / Merck',      facturacion: 'Bruto', color: STUDY_COLORS[14], prestaciones: [
                { id: 1, desc: 'Vacunación dosis 1',     amount: 250000, status: 'cobrado',   date: '2025-10-08' },
                { id: 2, desc: 'Vacunación dosis 2',     amount: 250000, status: 'cobrado',   date: '2025-11-08' },
                { id: 3, desc: 'Laboratorio post-vac',   amount: 110000, status: 'pendiente', date: '2026-01-08' },
                { id: 4, desc: 'Consulta seguimiento',   amount: 180000, status: 'pendiente', date: '2026-02-08' },
            ]},
            { id: 16, name: 'XL092-305',                         type: 'Oncología',    sponsor: 'Exelixis',             facturacion: 'Bruto', color: STUDY_COLORS[15], prestaciones: [
                { id: 1, desc: 'TAC basal',              amount: 320000, status: 'cobrado',   date: '2025-09-25' },
                { id: 2, desc: 'Laboratorio ciclo 1',    amount: 95000,  status: 'cobrado',   date: '2025-10-10' },
                { id: 3, desc: 'Infusión ciclo 2',       amount: 290000, status: 'pendiente', date: '2025-12-05' },
                { id: 4, desc: 'PET-CT control',         amount: 520000, status: 'pendiente', date: '2026-02-18' },
            ]},
            { id: 17, name: 'CA240-0030',                        type: 'Oncología',    sponsor: 'Bristol-Myers Squibb', facturacion: 'Bruto', color: STUDY_COLORS[0],  prestaciones: [] },
            { id: 18, name: 'MB11-C-01-25',                      type: 'Oncología',    sponsor: 'Sin asignar',          facturacion: 'Bruto', color: STUDY_COLORS[1],  prestaciones: [] },
            { id: 19, name: 'V940-013',                          type: 'Inmunología',  sponsor: 'Moderna / Merck',      facturacion: 'Bruto', color: STUDY_COLORS[2],  prestaciones: [] },
        ]
    };
}

function migrateStudyFacturacion(data) {
    if (!data?.studies?.length) return data;
    let changed = false;
    data.studies.forEach(study => {
        if (!study.facturacion) {
            study.facturacion = DEFAULT_FACTURACION_MODE;
            changed = true;
        }
    });
    if (changed) saveData(data, false);
    return data;
}

function loadData() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        try { return JSON.parse(saved); } catch (e) {}
    }
    const defaults = getDefaultData();
    saveData(defaults, false);
    return defaults;
}

let _storageWarningShown = false;

function _isQuotaExceededError(error) {
    if (!error) return false;
    return error.name === 'QuotaExceededError'
        || error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
        || String(error.message || '').toLowerCase().includes('quota');
}

function _warnStoragePersistence(context, error) {
    console.warn(`[storage] No se pudo persistir ${context}:`, error);
    if (_storageWarningShown) return;
    _storageWarningShown = true;
    if (typeof showUpdateMessage === 'function') {
        showUpdateMessage('Datos cargados en memoria; el navegador no pudo persistir todo el volumen importado');
    }
}

function _safeLocalStorageSet(key, value, context) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        try { localStorage.removeItem(key); } catch (_) {}
        if (_isQuotaExceededError(error)) {
            _warnStoragePersistence(context, error);
            return false;
        }
        throw error;
    }
}

function saveData(data, notify = true) {
    _safeLocalStorageSet(STORAGE_KEY, data, 'los datos principales del dashboard');
    if (notify) {
        showUpdateMessage('Datos actualizados correctamente');
        updateLastUpdatedChip();
    }
}

const REMOVED_STUDY_NAMES = ['CA 209-274 UROTELIAL'];

// These base studies are always present and cannot be deleted
const DEFAULT_STUDY_NAMES = [
    'CA209-8TT', 'CA224-104', 'CA224-1093', 'CA240-0030', 'GCT1046-06', 'MB11-C-01-25', 'MK2400-001',
    'MK3475-587', 'MK3475-716', 'MK5684-004', 'MK6070-002', 'MK6482-015',
    'MK7240-008', 'TCD16843 THOR-707-101', 'TCD17620', 'V940-011', 'V940-013', 'XL092-305'
];

function isDefaultStudy(name) {
    const n = _normStudy(name);
    return DEFAULT_STUDY_NAMES.some(d => _normStudy(d) === n);
}

function ensureDefaultStudiesActive(data) {
    if (!data || !Array.isArray(data.studies)) {
        data = { studies: [] };
    }

    const defaults = (getDefaultData()?.studies || []).filter(s => isDefaultStudy(s.name));
    const existingNames = new Set((data.studies || []).map(s => _normStudy(s?.name)));
    let maxId = data.studies.reduce((m, s) => Math.max(m, Number(s?.id) || 0), 0);

    defaults.forEach(def => {
        const key = _normStudy(def.name);
        if (existingNames.has(key)) return;
        maxId += 1;
        data.studies.push({
            id: maxId,
            name: def.name,
            type: def.type || 'Base',
            sponsor: def.sponsor || 'Base',
            facturacion: def.facturacion || DEFAULT_FACTURACION_MODE,
            color: def.color || STUDY_COLORS[(maxId - 1) % STUDY_COLORS.length],
            prestaciones: [],
        });
        existingNames.add(key);
    });

    return data;
}

const STUDY_NAME_RENAMES = {
    'CA 209 8TT': 'CA209-8TT',
    'CA 224-104 PULMON': 'CA224-104',
    'CA 224-1093': 'CA224-1093',
    'GCT1046-06 CA PULMON': 'GCT1046-06',
    'MK-3475-587': 'MK3475-587',
    'MK-3475-587 SEGUIMIENTO': 'MK3475-587',
    'MK-3475-716': 'MK3475-716',
    'MK-3475-716 Melanoma II': 'MK3475-716',
    'MK-5684-004': 'MK5684-004',
    'MK-7240-008': 'MK7240-008',
    'V-940-011': 'V940-011',
};

function migrateStudyNames(data) {
    if (!data?.studies?.length) return data;
    let changed = false;
    data.studies.forEach(study => {
        if (STUDY_NAME_RENAMES[study.name]) {
            study.name = STUDY_NAME_RENAMES[study.name];
            changed = true;
        }
    });
    if (changed) saveData(data, false);
    return data;
}

function migrateLegacyStatuses(data) {
    // Old versions used 'vencido'. New rule: X Castigar is derived from date (>2 years) for non-cobrado.
    // We store only 'pendiente' | 'cobrado' and compute X Castigar on the fly.
    if (!data?.studies?.length) return data;
    data.studies.forEach(study => {
        if (!study?.prestaciones?.length) return;
        study.prestaciones.forEach(p => {
            if (p.status === 'vencido') p.status = 'pendiente';
        });
    });
    return data;
}

function pruneRemovedStudies(data) {
    const previousCount = data.studies.length;
    data.studies = data.studies.filter(study => !REMOVED_STUDY_NAMES.includes(study.name));
    if (data.studies.length !== previousCount) {
        saveData(data, false);
    }
    return data;
}

let DATA = ensureDefaultStudiesActive(pruneRemovedStudies(migrateStudyNames(migrateStudyFacturacion(migrateLegacyStatuses(loadData())))));
let currentStudyId = null;
let currentFilter = 'all';
let barChart, doughnutChart;
let chartType = 'line';
let costChartMode = 'estudio'; // 'estudio' | 'origen'
let estudioSubFilter = 'global'; // 'global' | 'pendiente' | 'castigar'
let origenSubFilter = 'global'; // 'global' | 'folio' | 'caja'
let doughnutMode = 'sponsor'; // 'estados' | 'sponsor'
let updateToastTimeout;
let chartsStudyFilterId = null;

function setDoughnutMode(mode) {
    doughnutMode = mode;
    const btnE = document.getElementById('donut-tab-estados');
    const btnS = document.getElementById('donut-tab-sponsor');
    if (btnE) {
        btnE.style.background = mode === 'estados' ? 'var(--accent-blue)' : 'transparent';
        btnE.style.color = mode === 'estados' ? '#fff' : 'var(--text-muted)';
        btnE.style.borderColor = mode === 'estados' ? 'var(--accent-blue)' : 'rgba(99,102,241,0.4)';
    }
    if (btnS) {
        btnS.style.background = mode === 'sponsor' ? 'var(--accent-blue)' : 'transparent';
        btnS.style.color = mode === 'sponsor' ? '#fff' : 'var(--text-muted)';
        btnS.style.borderColor = mode === 'sponsor' ? 'var(--accent-blue)' : 'rgba(99,102,241,0.4)';
    }
    renderCharts();
}

// Regulatorio data (from Base de Datos sheet)
let REGULATORIO_DATA = [];

// Patient data
const PATIENTS_KEY = 'clinical_patients_v1';
let PATIENTS = loadPatients();
let currentPatientFilter = 'all';
let currentPatientSearch = '';

function loadPatients() {
    const saved = localStorage.getItem(PATIENTS_KEY);
    if (saved) {
        try { return JSON.parse(saved); } catch(e) {}
    }
    return [];
}

function savePatients(patients) {
    _safeLocalStorageSet(PATIENTS_KEY, patients, 'la base de pacientes');
}

function normalizeProtocolo(name) {
    return String(name || '').replace(/[-\s]/g, '').toUpperCase();
}

function studyMatchesProtocolo(studyName, protocolo) {
    const sn = normalizeProtocolo(studyName);
    const pn = normalizeProtocolo(protocolo);
    if (!sn || !pn) return false;
    return sn.startsWith(pn) || pn.startsWith(sn) || sn.includes(pn) || pn.includes(sn);
}

function getPatientStatusColor(estado) {
    const e = (estado || '').toLowerCase();
    if (e.includes('tratamiento')) return 'var(--accent-green)';
    if (e.includes('seguimiento') && !e.includes('finalizado') && !e.includes('sobrevida')) return 'var(--accent-blue)';
    if (e.includes('screening') && !e.includes('failure')) return 'var(--accent-cyan)';
    if (e.includes('failure') || e.includes('fallecido') || e.includes('descontinua')) return 'var(--accent-red)';
    if (e.includes('finalizado') || e.includes('sobrevida')) return 'var(--accent-yellow)';
    return 'var(--text-muted)';
}

function getPatientStatusBg(estado) {
    const e = (estado || '').toLowerCase();
    if (e.includes('tratamiento')) return 'rgba(34,197,94,0.12)';
    if (e.includes('seguimiento') && !e.includes('finalizado') && !e.includes('sobrevida')) return 'rgba(59,130,246,0.12)';
    if (e.includes('screening') && !e.includes('failure')) return 'rgba(6,182,212,0.12)';
    if (e.includes('failure') || e.includes('fallecido') || e.includes('descontinua')) return 'rgba(239,68,68,0.12)';
    if (e.includes('finalizado') || e.includes('sobrevida')) return 'rgba(234,179,8,0.12)';
    return 'rgba(100,116,139,0.12)';
}

function getActivePatients() {
    if (!DATA.studies || !DATA.studies.length) return PATIENTS;
    return PATIENTS.filter(p =>
        DATA.studies.some(s => studyMatchesProtocolo(s.name, p.protocolo))
    );
}

function getStudyPatients(studyName) {
    return PATIENTS.filter(p => studyMatchesProtocolo(studyName, p.protocolo));
}

function _buildPrimaryPatientMap(patients) {
    const _stateRank = (raw) => {
        const s = String(raw || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        if (!s) return 0;
        if (s.includes('EN TRATAMIENTO')) return 700;
        if (s.includes('EN SEGUIMIENTO')) return 650;
        if (s.includes('RANDOM')) return 600;
        if (s.includes('SCREEN')) return 550;
        if (s.includes('SEGUIMIENTO DE SOBREVIDA')) return 300;
        if (s.includes('SEGUIMIENTO FINALIZADO')) return 200;
        if (s.includes('SEGUIMIENTO')) return 150;
        if (s.includes('FINALIZ')) return 100;
        if (s.includes('DESCONTINU')) return 50;
        return 120;
    };
    const best = new Map();
    patients.forEach(p => {
        const rut = (p.rut || '').trim();
        if (!rut) return;
        const iso = (typeof parseDateToISO === 'function' ? parseDateToISO(p.fechaCI) : null) || '';
        const stateRank = _stateRank(p.estado);
        const prev = best.get(rut);
        if (!prev || iso > prev.dateISO || (iso === prev.dateISO && stateRank > prev.stateRank)) {
            best.set(rut, { ...p, dateISO: iso, stateRank });
        }
    });
    const result = new Map();
    best.forEach((value, rut) => {
        const { dateISO, stateRank, ...patient } = value;
        result.set(rut, patient);
    });
    return result;
}

// Returns Map<rut, protocolo> where each RUT maps to the study with the most recent fechaCI.
// Used to determine the "active" study for patients enrolled in multiple protocols.
function _buildPrimaryStudyMap(patients) {
    const result = new Map();
    _buildPrimaryPatientMap(patients).forEach((patient, rut) => result.set(rut, patient.protocolo || ''));
    return result;
}

function parsePatientsFromRows(rows) {
    if (!rows || !rows.length) return [];
    const headers = Object.keys(rows[0]);
    const findCol = (candidates) => {
        for (const c of candidates) {
            const cn = normalizeHeaderKey(c);
            const found = headers.find(h => normalizeHeaderKey(h) === cn);
            if (found) return found;
        }
        for (const c of candidates) {
            const cn = normalizeHeaderKey(c);
            const found = headers.find(h => normalizeHeaderKey(h).includes(cn) || cn.includes(normalizeHeaderKey(h)));
            if (found) return found;
        }
        return null;
    };
    const colMap = {
        coordinador: findCol(['coordinador', 'coordinadora']),
        protocolo: findCol(['protocolo', 'convenio', 'estudio', 'protocol']),
        nombre: findCol(['nombre paciente', 'nombre', 'paciente', 'nombre completo']),
        rut: findCol(['rut', 'run']),
        medico: findCol(['medico tratante', 'medico', 'medico tratante']),
        fechaCI: findCol(['fecha firma ci', 'fecha ci', 'firma ci']),
        screening: findCol(['n de screening', 'nro screening', 'screening']),
        fechaRandom: findCol(['fecha real de randomizacion', 'fecha randomizacion']),
        randomizacion: findCol(['n de randomizacion', 'nro randomizacion', 'randomizacion']),
        estado: findCol(['estado paciente', 'estado', 'status']),
        viaAdmin: findCol(['via de administracion', 'via administracion'])
    };
    const allPatients = rows.map(r => ({
        coordinador: String(r[colMap.coordinador] ?? '').trim(),
        protocolo: String(r[colMap.protocolo] ?? '').trim(),
        nombre: String(r[colMap.nombre] ?? '').trim(),
        rut: normalizeRut(r[colMap.rut]),
        medico: String(r[colMap.medico] ?? '').trim(),
        fechaCI: String(r[colMap.fechaCI] ?? '').trim(),
        screening: String(r[colMap.screening] ?? '').trim(),
        fechaRandomizacion: String(r[colMap.fechaRandom] ?? '').trim(),
        randomizacion: String(r[colMap.randomizacion] ?? '').trim(),
        estado: String(r[colMap.estado] ?? '').trim(),
        viaAdmin: String(r[colMap.viaAdmin] ?? '').trim()
    })).filter(p => p.nombre && p.nombre !== 'null');

    // Dedup: si un mismo RUT aparece más de una vez en el mismo protocolo, quedarse con el último registro
    const dedupMap = new Map();
    allPatients.forEach(p => {
        const key = `${p.rut}|||${p.protocolo}`;
        dedupMap.set(key, p); // el último sobrescribe
    });
    const result = Array.from(dedupMap.values());

    // Enrich: screening numbers missing from source file
    const SCREENING_OVERRIDES = {
        '7517879-4':  '275000010',
        '14647732-1': '275000009',
    };
    result.forEach(p => {
        const scr = SCREENING_OVERRIDES[p.rut];
        if (scr && !p.screening) p.screening = scr;
    });

    return result;
}

function isMoreThanTwoYearsOld(dateStr) {
    if (!dateStr) return false;
    const d = new Date(dateStr + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setFullYear(cutoff.getFullYear() - 2);
    return d < cutoff;
}

function getEffectiveStatus(prestacion) {
    if (!prestacion) return 'pendiente';
    // NO_SAP: excluded from all summary buckets
    if ((prestacion.status_fac || '').toUpperCase() === 'NO_SAP') return 'no_sap';
    // Use status_fac (Cobrado | Pendiente) as primary source of truth
    if ((prestacion.status_fac || '').toLowerCase() === 'cobrado') return 'cobrado';
    // SAE = Cobrado (cubierto por evento adverso serio)
    if (prestacion.sae === 'SAE') return 'cobrado';
    // X Castigar: ONLY FOLIO origin + pending + older than 2 years
    if (prestacion.origen === 'FOLIO' && isMoreThanTwoYearsOld(prestacion.date)) return 'x_castigar';
    return 'pendiente';
}

// Fallback for prestaciones loaded before the server added the 'resumen' field.
// Returns same categories as the Python _compute_resumen ('Cobrado'|'Pendiente'|'Castigar').
function getEffectiveStatusLegacy(p) {
    if ((p.status_fac || '').toLowerCase() === 'cobrado') return 'Cobrado';
    if (p.sae === 'SAE') return 'Cobrado';
    if (p.origen === 'FOLIO' && isMoreThanTwoYearsOld(p.date)) return 'Castigar';
    return 'Pendiente';
}

function getStatusLabel(status) {
    if (status === 'cobrado') return 'Cobrado';
    if (status === 'x_castigar') return 'Castigar';
    return 'Pendiente';
}

function setChartsFilter(studyId) {
    chartsStudyFilterId = studyId;
    updateChartsFilterPill();
    renderCharts();
}

function clearChartsFilter() {
    chartsStudyFilterId = null;
    updateChartsFilterPill();
    renderCharts();
}

function getChartStudies() {
    if (!chartsStudyFilterId) return DATA.studies;
    const s = DATA.studies.find(x => x.id === chartsStudyFilterId);
    return s ? [s] : DATA.studies;
}

function updateChartsFilterPill() {
    const pill = document.getElementById('charts-filter-pill');
    if (!pill) return;
    if (!chartsStudyFilterId) {
        pill.style.display = 'none';
        pill.innerHTML = '<i class="fas fa-filter"></i> Filtro';
        return;
    }
    const s = DATA.studies.find(x => x.id === chartsStudyFilterId);
    if (!s) {
        pill.style.display = 'none';
        pill.innerHTML = '<i class="fas fa-filter"></i> Filtro';
        return;
    }
    pill.style.display = '';
    pill.innerHTML = `<i class="fas fa-filter"></i> ${s.name} <i class="fas fa-times" style="margin-left:6px;"></i>`;
}

function showUpdateMessage(message) {
    const toast = document.getElementById('update-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(updateToastTimeout);
    updateToastTimeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 2200);
}

function updateLastUpdatedChip() {
    const el = document.getElementById('last-updated');
    if (!el) return;
    const now = new Date();
    const dateStr = now.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
    const time = now.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    window._lastUpdateTime = now;
    el.title = `Última actualización: ${dateStr} ${time}`;
    // Green if updated today, yellow if outdated
    el.style.background = '#22c55e';
    el.style.boxShadow = '0 0 0 2px rgba(34,197,94,0.2)';
}
function _checkUpdateFreshness() {
    const el = document.getElementById('last-updated');
    if (!el || !window._lastUpdateTime) return;
    const now = new Date();
    const last = window._lastUpdateTime;
    const sameDay = now.getFullYear() === last.getFullYear() && now.getMonth() === last.getMonth() && now.getDate() === last.getDate();
    if (sameDay) {
        el.style.background = '#22c55e';
        el.style.boxShadow = '0 0 0 2px rgba(34,197,94,0.2)';
    } else {
        el.style.background = '#eab308';
        el.style.boxShadow = '0 0 0 2px rgba(234,179,8,0.2)';
    }
}
setInterval(_checkUpdateFreshness, 60000);

function applyTheme(theme) {
    const isLight = theme === 'light';
    document.body.classList.toggle('light-theme', isLight);
    localStorage.setItem(THEME_KEY, theme);

    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
        toggle.innerHTML = isLight
            ? '<i class="fas fa-sun"></i>'
            : '<i class="fas fa-moon"></i>';
    }
}

function toggleTheme() {
    const isLight = document.body.classList.contains('light-theme');
    applyTheme(isLight ? 'dark' : 'light');
    renderCharts();
    showUpdateMessage('Tema actualizado');
}

function initTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
    applyTheme(savedTheme);
}

function initYearSelects() {
    const currentYear = new Date().getFullYear();
    const startYear = 2021;
    const endYear = currentYear;
    const defaultFrom = startYear;
    const defaultTo = currentYear;
    const sliderFrom = document.getElementById('year-from');
    const sliderTo = document.getElementById('year-to');
    const label = document.getElementById('year-range-label');
    const activeBar = document.getElementById('year-range-active');
    const ticksEl = document.getElementById('year-range-ticks');
    if (!sliderFrom || !sliderTo) return;

    sliderFrom.min = startYear; sliderFrom.max = endYear; sliderFrom.value = defaultFrom;
    sliderTo.min = startYear;   sliderTo.max = endYear;   sliderTo.value = defaultTo;

    // Build tick marks
    ticksEl.innerHTML = '';
    for (let y = startYear; y <= endYear; y++) {
        const sp = document.createElement('span');
        sp.textContent = y;
        sp.dataset.year = y;
        ticksEl.appendChild(sp);
    }

    function updateSlider() {
        let vFrom = parseInt(sliderFrom.value);
        let vTo = parseInt(sliderTo.value);
        // Guard: ensure from <= to
        if (vFrom > vTo) {
            const tmp = vFrom; vFrom = vTo; vTo = tmp;
            sliderFrom.value = vFrom;
            sliderTo.value = vTo;
        }
        label.textContent = vFrom + ' – ' + vTo;
        // Position the active bar
        const range = Math.max(1, endYear - startYear);
        const leftPct = ((vFrom - startYear) / range) * 100;
        const rightPct = ((endYear - vTo) / range) * 100;
        activeBar.style.left = leftPct + '%';
        activeBar.style.right = rightPct + '%';
        // Highlight active ticks
        ticksEl.querySelectorAll('span').forEach(sp => {
            const y = parseInt(sp.dataset.year);
            sp.classList.toggle('active', y >= vFrom && y <= vTo);
        });
    }

    sliderFrom.addEventListener('input', () => {
        if (parseInt(sliderFrom.value) > parseInt(sliderTo.value)) sliderFrom.value = sliderTo.value;
        updateSlider();
    });
    sliderTo.addEventListener('input', () => {
        if (parseInt(sliderTo.value) < parseInt(sliderFrom.value)) sliderTo.value = sliderFrom.value;
        updateSlider();
    });
    // On change (mouse up) re-render everything
    sliderFrom.addEventListener('change', () => { updateSlider(); _handleYearRangeChange(); });
    sliderTo.addEventListener('change', () => { updateSlider(); _handleYearRangeChange(); });

    // Fix z-index: bring the correct slider on top based on click position
    const track = document.querySelector('.year-range-track');
    track.addEventListener('pointerdown', (e) => {
        const rect = track.getBoundingClientRect();
        const pct = (e.clientX - rect.left) / rect.width;
        const range = endYear - startYear;
        const clickYear = startYear + pct * range;
        const fromDist = Math.abs(parseInt(sliderFrom.value) - clickYear);
        const toDist = Math.abs(parseInt(sliderTo.value) - clickYear);
        sliderFrom.classList.toggle('on-top', fromDist <= toDist);
        sliderTo.classList.toggle('on-top', toDist < fromDist);
    });

    updateSlider();
}

/** Get current year range from the slider */
function getYearRange() {
    const f = document.getElementById('year-from');
    const t = document.getElementById('year-to');
    const currentYear = new Date().getFullYear();
    return {
        from: f ? parseInt(f.value) : 2021,
        to:   t ? parseInt(t.value) : currentYear
    };
}

function extractYearValue(value) {
    if (value == null || value === '') return null;
    if (typeof value === 'number' && value > 1900 && value < 2200) return value;
    const text = String(value).trim();
    const isoMatch = text.match(/^(\d{4})[-/]/);
    if (isoMatch) return parseInt(isoMatch[1]);
    const dayFirstMatch = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dayFirstMatch) return parseInt(dayFirstMatch[3]);
    const trailingYear = text.match(/(\d{4})$/);
    if (trailingYear) return parseInt(trailingYear[1]);
    const anyYear = text.match(/\b(20\d{2})\b/);
    if (anyYear) return parseInt(anyYear[1]);
    return null;
}

function getPrestacionYear(prestacion) {
    if (!prestacion) return null;
    const explicitYear = extractYearValue(prestacion.year);
    if (explicitYear != null) return explicitYear;
    return extractYearValue(prestacion.date);
}

/** Check if a prestacion date falls within the selected year range */
function isInYearRange(prestacion) {
    if (!prestacion) return true;
    const yr = getPrestacionYear(prestacion);
    if (yr == null) return true; // include if date not parseable
    const range = getYearRange();
    return yr >= range.from && yr <= range.to;
}

function _handleYearRangeChange() {
    _invalidateGeneratedTablesForYearRange();
    refreshAll();
    updateTablasUI();
}

// =========================================================
// RENDER FUNCTIONS
// =========================================================

function formatMoney(n) {
    return '$' + Number(n).toLocaleString('es-CL');
}

function formatDashMoney(n) {
    return Number(n) === 0 ? '—' : formatMoney(n);
}

function renderChartEmptyState(containerId, title, message, icon = 'fa-chart-line', accent = 'var(--accent-blue)') {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
        <div style="height:100%;display:flex;align-items:center;justify-content:center;padding:18px;">
            <div style="width:min(360px,100%);background:linear-gradient(135deg, rgba(59,130,246,0.10), rgba(99,102,241,0.06));border:1px solid rgba(99,102,241,0.35);border-radius:14px;padding:18px 16px;text-align:center;box-shadow:0 10px 24px rgba(2,6,23,0.18);">
                <div style="width:38px;height:38px;margin:0 auto 10px auto;border-radius:10px;background:rgba(59,130,246,0.18);display:flex;align-items:center;justify-content:center;color:${accent};font-size:16px;">
                    <i class="fas ${icon}"></i>
                </div>
                <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">${title}</div>
                <div style="font-size:11px;color:var(--text-muted);">${message}</div>
            </div>
        </div>`;
}

// ─── Custom styled confirm popup ───
function _customConfirm(message, { title = 'Confirmar', confirmText = 'Aceptar', cancelText = 'Cancelar', accent = '#ef4444' } = {}) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);animation:fadeIn 0.15s ease;';
        const modal = document.createElement('div');
        modal.style.cssText = 'background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:28px 32px;min-width:340px;max-width:460px;box-shadow:0 12px 48px rgba(0,0,0,0.45);color:var(--text-primary);font-family:var(--font);animation:scaleIn 0.18s ease;';
        modal.innerHTML = `
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">
                <div style="width:40px;height:40px;border-radius:10px;background:${accent}18;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <i class="fas fa-exclamation-triangle" style="color:${accent};font-size:16px;"></i>
                </div>
                <h3 style="margin:0;font-size:15px;font-weight:700;">${title}</h3>
            </div>
            <p style="margin:0 0 24px 0;font-size:13px;color:var(--text-secondary);line-height:1.6;">${message}</p>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
                <button id="_cc_cancel" style="padding:8px 20px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-muted);cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font);transition:all 0.2s;">${cancelText}</button>
                <button id="_cc_confirm" style="padding:8px 20px;border-radius:8px;border:none;background:${accent};color:#fff;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font);transition:all 0.2s;box-shadow:0 2px 8px ${accent}44;">${confirmText}</button>
            </div>`;
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        const close = (val) => { overlay.remove(); resolve(val); };
        modal.querySelector('#_cc_cancel').onclick = () => close(false);
        modal.querySelector('#_cc_confirm').onclick = () => close(true);
        overlay.addEventListener('click', e => { if (e.target === overlay) close(false); });
        document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(false); document.removeEventListener('keydown', esc); } });
        modal.querySelector('#_cc_confirm').focus();
    });
}

const _UPLOAD_CURRENCIES = ['CLP', 'USD', 'EUR'];
const _BUDGET_PRICING_MODES = ['auto', 'direct', 'sumproduct'];

function _normalizeCurrency(value, fallback = '') {
    const cur = String(value || '').trim().toUpperCase();
    return _UPLOAD_CURRENCIES.includes(cur) ? cur : fallback;
}

function _normalizeBudgetPricingMode(value, fallback = '') {
    const raw = String(value || '').trim().toLowerCase();
    if (!raw) return fallback;
    if (raw === 'sumaproducto' || raw === 'occurrence' || raw === 'occurrencemode') return 'sumproduct';
    if (raw === 'directo' || raw === 'directamount' || raw === 'amount') return 'direct';
    if (_BUDGET_PRICING_MODES.includes(raw)) return raw;
    return fallback;
}

function _describeBudgetPricingMode(mode) {
    const normalized = _normalizeBudgetPricingMode(mode, 'auto');
    if (normalized === 'sumproduct') return 'SUMAPRODUCTO';
    if (normalized === 'direct') return 'SUMA DIRECTA';
    return 'AUTO';
}

function _openUploadOptionsModal({
    title = 'Opciones de carga',
    fileLabel = '',
    defaultCurrency = 'CLP',
    defaultPricingMode = 'auto',
    includePricingMode = false,
    includeOverhead = false,
    defaultOverhead = 0,
    includeRetencion = false,
    defaultRetencion = 0,
} = {}) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.62);z-index:10020;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);';
        const modal = document.createElement('div');
        modal.style.cssText = 'width:min(460px,92vw);background:linear-gradient(180deg,rgba(15,23,42,0.98),rgba(17,24,39,0.98));border:1px solid rgba(148,163,184,0.22);border-radius:18px;padding:24px;box-shadow:0 18px 56px rgba(0,0,0,0.42);color:var(--text-primary);font-family:var(--font);';
        const currency = _normalizeCurrency(defaultCurrency, 'CLP') || 'CLP';
        const pricingMode = _normalizeBudgetPricingMode(defaultPricingMode, 'auto') || 'auto';
        modal.innerHTML = `
            <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:18px;">
                <div style="width:42px;height:42px;border-radius:12px;background:rgba(59,130,246,0.18);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <i class="fas fa-sliders-h" style="color:#60a5fa;font-size:16px;"></i>
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:15px;font-weight:700;line-height:1.3;">${title}</div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:4px;line-height:1.5;">${fileLabel || 'Define la moneda y, si corresponde, cómo se calculan los valores del archivo.'}</div>
                </div>
            </div>
            <div style="display:grid;gap:14px;">
                <label style="display:grid;gap:6px;">
                    <span style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Moneda</span>
                    <select id="_upload_options_currency" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.22);background:rgba(15,23,42,0.9);color:var(--text-primary);font-size:12px;outline:none;">
                        ${_UPLOAD_CURRENCIES.map(cur => `<option value="${cur}" ${cur === currency ? 'selected' : ''}>${cur}</option>`).join('')}
                    </select>
                </label>
                ${includeOverhead ? `
                <label style="display:grid;gap:6px;">
                    <span style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Overhead (%)</span>
                    <input type="number" id="_upload_options_overhead" min="0" max="100" step="1" value="${Math.round(Number(defaultOverhead)||0)}" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.22);background:rgba(15,23,42,0.9);color:var(--text-primary);font-size:12px;outline:none;" />
                    <span style="font-size:10px;color:var(--text-muted);">Porcentaje de overhead institucional a aplicar sobre el total del contrato.</span>
                </label>` : ''}
                ${includeRetencion ? `
                <label style="display:grid;gap:6px;">
                    <span style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Retenci\u00f3n Contrato (%)</span>
                    <input type="number" id="_upload_options_retencion" min="0" max="100" step="0.01" value="${Number(defaultRetencion)||0}" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.22);background:rgba(15,23,42,0.9);color:var(--text-primary);font-size:12px;outline:none;" />
                    <span style="font-size:10px;color:var(--text-muted);">Porcentaje de retenci\u00f3n del sponsor sobre el subtotal de la autorizaci\u00f3n de pago (ej: 15%).</span>
                </label>` : ''}
                ${includePricingMode ? `
                <label style="display:grid;gap:6px;">
                    <span style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;">Modo de cálculo</span>
                    <select id="_upload_options_pricing" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.22);background:rgba(15,23,42,0.9);color:var(--text-primary);font-size:12px;outline:none;">
                        <option value="auto" ${pricingMode === 'auto' ? 'selected' : ''}>Auto detectar</option>
                        <option value="direct" ${pricingMode === 'direct' ? 'selected' : ''}>Suma directa por ciclo</option>
                        <option value="sumproduct" ${pricingMode === 'sumproduct' ? 'selected' : ''}>SUMAPRODUCTO (ocurrencia x costo)</option>
                    </select>
                </label>
                <div style="font-size:11px;color:var(--text-muted);line-height:1.5;padding:10px 12px;border-radius:10px;background:rgba(59,130,246,0.08);border:1px solid rgba(59,130,246,0.16);">
                    Usa <b>Suma directa por ciclo</b> cuando cada celda del ciclo ya trae el monto final. Usa <b>SUMAPRODUCTO</b> cuando la celda trae la ocurrencia y existe una columna con costo unitario.
                </div>` : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;">
                <button type="button" id="_upload_options_cancel" style="padding:9px 18px;border-radius:10px;border:1px solid rgba(148,163,184,0.22);background:transparent;color:var(--text-muted);cursor:pointer;font-size:12px;font-weight:600;">Cancelar</button>
                <button type="button" id="_upload_options_ok" style="padding:9px 18px;border-radius:10px;border:none;background:#2563eb;color:#fff;cursor:pointer;font-size:12px;font-weight:700;box-shadow:0 8px 20px rgba(37,99,235,0.28);">Continuar</button>
            </div>`;
        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        let resolved = false;
        const cleanup = (result) => {
            if (resolved) return;
            resolved = true;
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
            resolve(result);
        };
        const submit = () => {
            const currencyEl = modal.querySelector('#_upload_options_currency');
            const pricingEl = modal.querySelector('#_upload_options_pricing');
            const overheadEl = modal.querySelector('#_upload_options_overhead');
            const retencionEl = modal.querySelector('#_upload_options_retencion');
            cleanup({
                currency: _normalizeCurrency(currencyEl ? currencyEl.value : currency, 'CLP') || 'CLP',
                pricingMode: includePricingMode
                    ? (_normalizeBudgetPricingMode(pricingEl ? pricingEl.value : pricingMode, 'auto') || 'auto')
                    : null,
                overheadPct: includeOverhead ? (parseFloat(overheadEl ? overheadEl.value : 0) || 0) : 0,
                retencionPct: includeRetencion ? (parseFloat(retencionEl ? retencionEl.value : 0) || 0) : 0,
            });
        };
        const onKeyDown = (ev) => {
            if (ev.key === 'Escape') cleanup(null);
            if (ev.key === 'Enter') {
                ev.preventDefault();
                submit();
            }
        };
        modal.querySelector('#_upload_options_cancel').onclick = () => cleanup(null);
        modal.querySelector('#_upload_options_ok').onclick = submit;
        overlay.addEventListener('click', ev => { if (ev.target === overlay) cleanup(null); });
        document.addEventListener('keydown', onKeyDown);
        const initialFocus = includePricingMode ? modal.querySelector('#_upload_options_pricing') : modal.querySelector('#_upload_options_currency');
        if (initialFocus) initialFocus.focus();
    });
}

function toggleSidebarCollapse() {
    const sb = document.getElementById('sidebar');
    sb.classList.toggle('collapsed');
    document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('sidebarCollapsed', sb.classList.contains('collapsed') ? '1' : '0');
    // After transition ends, trigger resize so charts recalculate
    setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        if (typeof barChart !== 'undefined' && barChart && barChart.reflow) barChart.reflow();
        if (typeof doughnutChart !== 'undefined' && doughnutChart && doughnutChart.reflow) doughnutChart.reflow();
    }, 350);
}
(function() {
    if (localStorage.getItem('sidebarCollapsed') === '1') {
        document.getElementById('sidebar')?.classList.add('collapsed');
        document.body.classList.add('sidebar-collapsed');
    }
})();

function toggleFinanzasSection() {
    const title = document.querySelector('#finanzas-section > .sidebar-section-title');
    const body = document.getElementById('finanzas-section-body');
    title.classList.toggle('collapsed');
    body.classList.toggle('collapsed');
}

function toggleCoordinacionSection() {
    const title = document.querySelector('#coordinacion-section > .sidebar-section-title');
    const body = document.getElementById('coordinacion-section-body');
    title.classList.toggle('collapsed');
    body.classList.toggle('collapsed');
}

function toggleRegulatorioSection() {
    const title = document.querySelector('#regulatorio-section > .sidebar-section-title');
    const body = document.getElementById('regulatorio-section-body');
    title.classList.toggle('collapsed');
    body.classList.toggle('collapsed');
}

function toggleStudiesSection() {
    const title = document.querySelector('#studies-section .sidebar-section-title');
    const body = document.getElementById('studies-section-body');
    title.classList.toggle('collapsed');
    body.classList.toggle('collapsed');
}

let _importSectionOpen = false;
function toggleImportSection(ev) {
    _importSectionOpen = !_importSectionOpen;
    const contentEl = document.getElementById('import-content');
    const chevron = document.getElementById('import-chevron');
    if (_importSectionOpen) {
        contentEl.style.display = '';
        chevron.style.transform = 'rotate(0deg)';
    } else {
        contentEl.style.display = 'none';
        chevron.style.transform = 'rotate(-90deg)';
    }
}

function _updateImportReadyLight() {
    const light = document.getElementById('import-ready-light');
    if (!light) return;
    const kinds = ['pacientes', 'sici', 'sap', 'sae', 'facturacion', 'regulatorio'];
    const lights = kinds.map(k => document.getElementById(`import-light-${k}`));
    const allChecked = lights.every(el => el && !el.classList.contains('pending'));
    if (!allChecked) {
        // Still scanning
        light.style.background = 'var(--text-muted)';
        light.style.boxShadow = '0 0 0 2px rgba(100,116,139,0.15)';
        light.title = 'Buscando archivos...';
        return;
    }
    const allOn = lights.every(el => el && el.classList.contains('on'));
    if (allOn) {
        light.style.background = 'var(--accent-green)';
        light.style.boxShadow = '0 0 0 2px rgba(34,197,94,0.20)';
        light.title = 'Todos los archivos detectados – listo para procesar';
    } else {
        light.style.background = 'var(--accent-red)';
        light.style.boxShadow = '0 0 0 2px rgba(239,68,68,0.16)';
        const missing = kinds.filter((k, i) => lights[i] && !lights[i].classList.contains('on'));
        light.title = 'Falta(n): ' + missing.map(k => k.toUpperCase()).join(', ');
    }
}

let _pendingSectionOpen = false;
function togglePendingSection(ev) {
    _pendingSectionOpen = !_pendingSectionOpen;
    const listEl = document.getElementById('pending-list');
    const chevron = document.getElementById('pending-chevron');
    if (_pendingSectionOpen) {
        listEl.style.display = '';
        chevron.style.transform = 'rotate(0deg)';
    } else {
        listEl.style.display = 'none';
        chevron.style.transform = 'rotate(-90deg)';
    }
}

let _tablasSectionOpen = false;
function toggleTablasSection() {
    _tablasSectionOpen = !_tablasSectionOpen;
    const listEl = document.getElementById('tablas-list');
    const chevron = document.getElementById('tablas-chevron');
    if (_tablasSectionOpen) {
        listEl.style.display = '';
        chevron.style.transform = 'rotate(0deg)';
    } else {
        listEl.style.display = 'none';
        chevron.style.transform = 'rotate(-90deg)';
    }
}

let _solicitudesSectionOpen = false;
function toggleSolicitudesSection() {
    _solicitudesSectionOpen = !_solicitudesSectionOpen;
    const listEl = document.getElementById('solicitudes-list');
    const chevron = document.getElementById('solicitudes-chevron');
    if (!listEl || !chevron) return;
    if (_solicitudesSectionOpen) {
        listEl.style.display = '';
        chevron.style.transform = 'rotate(0deg)';
    } else {
        listEl.style.display = 'none';
        chevron.style.transform = 'rotate(-90deg)';
    }
}

// --- Configuración section ---
const _CONFIG_KEY = 'clinical_config';
function _getConfigSetting(key, defaultVal) {
    try {
        const raw = localStorage.getItem(_CONFIG_KEY);
        const cfg = raw ? JSON.parse(raw) : {};
        return key in cfg ? cfg[key] : defaultVal;
    } catch(e) { return defaultVal; }
}
function _saveConfigSetting(key, value) {
    try {
        const raw = localStorage.getItem(_CONFIG_KEY);
        const cfg = raw ? JSON.parse(raw) : {};
        cfg[key] = value;
        localStorage.setItem(_CONFIG_KEY, JSON.stringify(cfg));
    } catch(e) {}
}
function _initConfigUI() {
    const ar = _getConfigSetting('autoRefresh', true);
    const cb = document.getElementById('cfg-autorefresh');
    if (cb) cb.checked = ar;
}
function toggleConfigSection() {
    const listEl = document.getElementById('config-list');
    const chevron = document.getElementById('config-chevron');
    if (!listEl || !chevron) return;
    const open = listEl.style.display !== 'none';
    listEl.style.display = open ? 'none' : '';
    chevron.style.transform = open ? 'rotate(-90deg)' : 'rotate(0deg)';
    if (!open) _syncConfigTcLabel();
}
function _syncConfigTcLabel() {
    const el = document.getElementById('cfg-tc-value');
    if (el) el.textContent = '$' + USD_TO_CLP.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2});
}

function _normalizePedidoForSolicitud(v) {
    return String(v ?? '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '');
}

function _normalizeSolicitanteForSolicitud(v) {
    return String(v ?? '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ');
}

function _dateSortKeyForSolicitud(v) {
    const s = String(v || '').trim();
    if (!s) return '9999-99-99';
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const dmy = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (dmy) return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
    return '9999-99-99';
}

function _numForSolicitud(v) {
    if (v == null || v === '') return 0;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
    const s = String(v).trim().replace(/[^0-9,.-]/g, '');
    if (!s) return 0;
    const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
}

function _normalizeOrigenForSolicitud(v) {
    const s = String(v ?? '').trim().toUpperCase();
    if (s.includes('FOLIO')) return 'FOLIO';
    if (s.includes('CAJA')) return 'CAJA';
    return '';
}

function _canonicalizeSolicitudStudyName(rawStudy) {
    const raw = String(rawStudy ?? '').trim();
    if (!raw) return '';
    if (STUDY_NAME_RENAMES[raw]) return STUDY_NAME_RENAMES[raw];

    const normalized = _normStudy(raw);
    if (!normalized) return raw;

    const exactMatch = SOLICITUDES_CAMBIO_BP_STUDIES.find(study => _normStudy(study) === normalized);
    if (exactMatch) return exactMatch;

    const renamedMatch = Object.entries(STUDY_NAME_RENAMES).find(([source]) => _normStudy(source) === normalized);
    if (renamedMatch?.[1]) return renamedMatch[1];

    const fuzzyMatch = SOLICITUDES_CAMBIO_BP_STUDIES.find(study => {
        const studyNorm = _normStudy(study);
        return normalized.includes(studyNorm) || studyNorm.includes(normalized);
    });
    return fuzzyMatch || raw;
}

const SOLICITUDES_CAMBIO_BP_STUDIES = [
    'MK3475-587',
    'MK5684-004',
    'MK2400-001',
    'MK3475-716',
    'MK6070-002',
    'MK6482-015',
    'MK7240-008',
    'GCT1046-06'
];

const SOLICITUDES_CAMBIO_BP_TARGET = 'MERCK SHARP AND DOHME I A LLC AGENCIA CHILE (59043540)';

// Per-study BP target override & expected keyword for solicitante check
const SOLICITUDES_CAMBIO_BP_TARGET_BY_STUDY = {
    'GCT1046-06': { target: 'IQVIA RDS INC E144444448', keyword: 'IQVIA' }
};
function _getBpTargetForStudy(study) {
    return SOLICITUDES_CAMBIO_BP_TARGET_BY_STUDY[study]?.target || SOLICITUDES_CAMBIO_BP_TARGET;
}
function _getBpKeywordForStudy(study) {
    return SOLICITUDES_CAMBIO_BP_TARGET_BY_STUDY[study]?.keyword || 'MERCK';
}

function _buildSolicitudByStudy(details, mapEntry) {
    const byStudyMap = new Map();
    details.forEach(item => {
        if (!byStudyMap.has(item.estudio)) {
            byStudyMap.set(item.estudio, mapEntry(item));
        }
        const entry = byStudyMap.get(item.estudio);
        entry.totalCasos += 1;
        if (entry.onItem) entry.onItem(item, entry);
    });
    return Array.from(byStudyMap.values())
        .map(entry => {
            if (entry.finalize) return entry.finalize(entry);
            return entry;
        })
        .sort((a, b) => b.totalCasos - a.totalCasos || a.estudio.localeCompare(b.estudio, 'es', { numeric: true }));
}

function _buildSolicitudesPedidoBase() {
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (!siciRows.length || !SAP_ALL_ROWS?.length) {
        return { details: [] };
    }

    const allKeys = Object.keys(siciRows[0] || {});
    const pedidoKey = _getPedidoSapKey(allKeys);
    const studyKey = allKeys.find(k => /^ESTUDIO$/i.test(k)) || 'ESTUDIO';
    const convenioKey = allKeys.find(k => /^convenio/i.test(k)) || '';
    const previsionKey = allKeys.find(k => /^previsi[oó]n$/i.test(k)) || 'PREVISION';
    const netoKey = allKeys.find(k => /^NETO$/i.test(k)) || 'NETO';
    const fechaKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
        || allKeys.find(k => /^fecha$/i.test(k))
        || allKeys.find(k => /^fecha/i.test(k))
        || 'FECHA';
    const origenKey = allKeys.find(k => String(k).trim().toLowerCase() === 'origen' || String(k).trim().toLowerCase() === 'origin')
        || allKeys.find(k => /origen|origin/i.test(String(k)));
    const patientKey = allKeys.find(k => /paciente|nombre/i.test(k)) || 'PACIENTE';
    const rutKey = allKeys.find(k => /rut/i.test(k)) || 'RUT_PACIENTE';
    const statusKey = allKeys.find(k => /^STATUS_SAP$/i.test(k)) || 'STATUS_SAP';

    const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
    const sapOrderCol = sapHdr.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
    const sapSolCol = sapHdr.find(h => /solicitante/i.test(h)) || '';
    const sapNetoCol = sapHdr.find(h => /^valor\s*neto$/i.test(h))
        || sapHdr.find(h => /valor\s*neto|neto/i.test(h))
        || '';
    const sapEstadoCol = sapHdr.find(h => /estado\s*global/i.test(h)) || '';
    if (!sapOrderCol || !sapSolCol) {
        return { details: [] };
    }

    const sapMap = new Map();
    SAP_ALL_ROWS.forEach(row => {
        const pedido = _normalizePedidoForSolicitud(row[sapOrderCol]);
        if (!pedido) return;
        const solicitante = String(row[sapSolCol] || '').trim();
        if (!sapMap.has(pedido)) {
            sapMap.set(pedido, {
                solicitante,
                estadoSap: sapEstadoCol ? String(row[sapEstadoCol] || '').trim() : '',
                totalNetoSap: sapNetoCol ? _numForSolicitud(row[sapNetoCol]) : 0,
                row
            });
            return;
        }
        const current = sapMap.get(pedido);
        if (!current.solicitante && solicitante) {
            sapMap.set(pedido, {
                solicitante,
                estadoSap: sapEstadoCol ? String(row[sapEstadoCol] || '').trim() : '',
                totalNetoSap: sapNetoCol ? _numForSolicitud(row[sapNetoCol]) : 0,
                row
            });
        }
    });

    const detailMap = new Map();
    siciRows.forEach(row => {
        const studyName = [row[studyKey], convenioKey ? row[convenioKey] : '']
            .map(_canonicalizeSolicitudStudyName)
            .find(name => SOLICITUDES_CAMBIO_BP_STUDIES.includes(name)) || '';
        if (!SOLICITUDES_CAMBIO_BP_STUDIES.includes(studyName)) return;

        const previsionRaw = String(row[previsionKey] || '').trim();
        const statusSap = String(row[statusKey] || '').trim();
        if (!/^pendiente$/i.test(statusSap)) return;

        const pedido = _normalizePedidoForSolicitud(row[pedidoKey]);
        if (!pedido) return;

        const sap = sapMap.get(pedido);
        const key = `${studyName}|||${pedido}`;
        const rowFecha = String(row[fechaKey] || '').trim();
        const rowTotal = _numForSolicitud(row.TOTAL);
        const rowNeto = _numForSolicitud(row[netoKey]);
        const rowOrigen = _normalizeOrigenForSolicitud(origenKey ? row[origenKey] : '');
        if (!detailMap.has(key)) {
            detailMap.set(key, {
                estudio: studyName,
                estudioSici: studyName,
                pedidoSap: pedido,
                fecha: rowFecha,
                totalSici: rowTotal,
                netoSici: rowNeto,
                paciente: String(row[patientKey] || '').trim(),
                rut: String(row[rutKey] || '').trim(),
                statusSap: statusSap,
                prevision: previsionRaw,
                existeEnSap: !!sap,
                totalNetoSap: sap ? sap.totalNetoSap : 0,
                estadoSap: sap ? sap.estadoSap : '',
                solicitanteActual: sap ? (sap.solicitante || '(Vacío)') : '(Vacío)',
                solicitanteDebeSer: _getBpTargetForStudy(studyName),
                origenFlags: {
                    folio: rowOrigen === 'FOLIO',
                    caja: rowOrigen === 'CAJA'
                }
            });
            return;
        }

        const current = detailMap.get(key);
        current.totalSici = _numForSolicitud(current.totalSici) + rowTotal;
        current.netoSici = _numForSolicitud(current.netoSici) + rowNeto;
        if (_dateSortKeyForSolicitud(rowFecha) < _dateSortKeyForSolicitud(current.fecha)) {
            current.fecha = rowFecha;
        }
        if (!current.paciente) current.paciente = String(row[patientKey] || '').trim();
        if (!current.rut) current.rut = String(row[rutKey] || '').trim();
        if (rowOrigen === 'FOLIO') current.origenFlags.folio = true;
        if (rowOrigen === 'CAJA') current.origenFlags.caja = true;
    });

    const details = Array.from(detailMap.values()).map(item => ({
        ...item,
        diferenciaNeto: _numForSolicitud(item.netoSici) - _numForSolicitud(item.totalNetoSap),
        origenTipo: item.origenFlags.folio && item.origenFlags.caja
            ? 'mixto'
            : item.origenFlags.folio
                ? 'folio'
                : item.origenFlags.caja
                    ? 'caja'
                    : 'desconocido'
    })).sort((a, b) => {
        const byDate = _dateSortKeyForSolicitud(a.fecha).localeCompare(_dateSortKeyForSolicitud(b.fecha));
        if (byDate !== 0) return byDate;
        const byStudy = a.estudio.localeCompare(b.estudio, 'es', { numeric: true });
        if (byStudy !== 0) return byStudy;
        return a.pedidoSap.localeCompare(b.pedidoSap, 'es', { numeric: true });
    });

    return { details };
}

function _computeCambioBpRequests() {
    const base = _buildSolicitudesPedidoBase();
    const details = base.details.filter(item => {
        const actualNorm = _normalizeSolicitanteForSolicitud(item.solicitanteActual);
        const expectedKeyword = _getBpKeywordForStudy(item.estudio);
        const isExpectedSolicitante = !!actualNorm && actualNorm.includes(expectedKeyword);
        return /^pendiente$/i.test(item.statusSap) && !isExpectedSolicitante;
    });

    const byStudy = _buildSolicitudByStudy(details, item => ({
        estudio: item.estudio,
        totalCasos: 0,
        actuales: new Set(),
        origenFlags: { folio: false, caja: false, desconocido: false },
        pedidosFolio: 0,
        pedidosCaja: 0,
        pedidosMixtos: 0,
        solicitanteDebeSer: _getBpTargetForStudy(item.estudio),
        onItem(detail, entry) {
            if (detail.solicitanteActual) entry.actuales.add(detail.solicitanteActual);
            if (detail.origenTipo === 'folio') {
                entry.origenFlags.folio = true;
                entry.pedidosFolio += 1;
            } else if (detail.origenTipo === 'caja') {
                entry.origenFlags.caja = true;
                entry.pedidosCaja += 1;
            } else if (detail.origenTipo === 'mixto') {
                entry.origenFlags.folio = true;
                entry.origenFlags.caja = true;
                entry.pedidosMixtos += 1;
            } else {
                entry.origenFlags.desconocido = true;
            }
        },
        finalize(entry) {
            const hasFolio = entry.origenFlags.folio || entry.origenFlags.desconocido;
            const hasCaja = entry.origenFlags.caja;
            const origenTipo = hasFolio && hasCaja
                ? 'mixto'
                : hasFolio
                    ? 'folio'
                    : hasCaja
                        ? 'caja'
                        : 'desconocido';
            const origenDetalle = [
                entry.pedidosFolio ? `${entry.pedidosFolio} folio${entry.pedidosFolio !== 1 ? 's' : ''}` : '',
                entry.pedidosCaja ? `${entry.pedidosCaja} caja${entry.pedidosCaja !== 1 ? 's' : ''}` : '',
                entry.pedidosMixtos ? `${entry.pedidosMixtos} mixto${entry.pedidosMixtos !== 1 ? 's' : 's'}` : ''
            ].filter(Boolean).join(' · ');
            return {
                estudio: entry.estudio,
                totalCasos: entry.totalCasos,
                solicitanteActual: Array.from(entry.actuales).join(' | ') || '(Vacío)',
                solicitanteDebeSer: entry.solicitanteDebeSer,
                origenTipo,
                origenDetalle,
                hasFolio
            };
        }
    }));

    const pendingCases = details.filter(item => _bpLoad(item.estudio).status !== 'terminado').length;
    return { details, byStudy, totalCases: details.length, pendingCases };
}

function _computeNoSapRequests() {
    const base = _buildSolicitudesPedidoBase();
    const details = base.details.filter(item => /^no_sap$/i.test(item.statusSap) || !item.existeEnSap);
    const byStudy = _buildSolicitudByStudy(details, item => ({
        estudio: item.estudio,
        totalCasos: 0,
        meta: 'Sin migrar a SAP'
    }));
    return { details, byStudy, totalCases: details.length };
}

function _computeCuadraturaSapSiciRequests() {
    const base = _buildSolicitudesPedidoBase();
    const details = base.details.filter(item => item.existeEnSap && Math.abs(_numForSolicitud(item.diferenciaNeto)) > 0.5);
    const byStudy = _buildSolicitudByStudy(details, item => ({
        estudio: item.estudio,
        totalCasos: 0,
        totalDiferencia: 0,
        onItem(detail, entry) {
            entry.totalDiferencia += _numForSolicitud(detail.diferenciaNeto);
        },
        finalize(entry) {
            return {
                estudio: entry.estudio,
                totalCasos: entry.totalCasos,
                totalDiferencia: entry.totalDiferencia
            };
        }
    }));
    return { details, byStudy, totalCases: details.length };
}

function _updateSolicitudesCountBadge(enabledCount) {
    const badge = document.getElementById('solicitudes-count-badge');
    if (badge) badge.textContent = enabledCount > 0 ? `(${enabledCount})` : '';
}

function updateSolicitudesUI() {
    const itemEl = document.getElementById('solicitud-cambio-bp');
    const nameEl = document.getElementById('solicitud-cambio-bp-name');
    const noSapEl = document.getElementById('solicitud-no-sap');
    const noSapNameEl = document.getElementById('solicitud-no-sap-name');
    const cuadEl = document.getElementById('solicitud-cuadratura');
    const cuadNameEl = document.getElementById('solicitud-cuadratura-name');
    const totalEl = document.getElementById('solicitudes-summary-total');
    const listEl = document.getElementById('solicitudes-summary-list');
    if (!itemEl || !nameEl || !noSapEl || !noSapNameEl || !cuadEl || !cuadNameEl || !totalEl || !listEl) return;

    const cambioBp = _computeCambioBpRequests();
    const noSap = _computeNoSapRequests();
    const cuadratura = _computeCuadraturaSapSiciRequests();

    const cards = [
        {
            itemEl,
            nameEl,
            title: 'Cambio BP',
            summary: cambioBp,
            sidebarCount: cambioBp.pendingCases,
            tooltip: 'Descargar Excel con solicitudes de cambio de BP para pedidos MERCK cuyo solicitante SAP debe ser MERCK SHARP AND DOHME I A LLC AGENCIA CHILE (59043540).'
        },
        {
            itemEl: noSapEl,
            nameEl: noSapNameEl,
            title: 'No SAP',
            summary: noSap,
            tooltip: 'Descargar Excel con pedidos SICI que todavía no existen en SAP.'
        },
        {
            itemEl: cuadEl,
            nameEl: cuadNameEl,
            title: 'Cuadratura SAP - SICI',
            summary: cuadratura,
            tooltip: 'Descargar Excel con diferencias de montos netos entre SAP y SICI por PEDIDO_SAP.'
        }
    ];

    cards.forEach(card => {
        const displayCount = card.sidebarCount !== undefined ? card.sidebarCount : card.summary.totalCases;
        if (!displayCount) {
            card.itemEl.classList.add('disabled');
            card.nameEl.textContent = card.title;
            card.itemEl.title = `No hay solicitudes pendientes para ${card.title}.`;
            return;
        }
        card.itemEl.classList.remove('disabled');
        card.nameEl.textContent = `${card.title} (${displayCount.toLocaleString('es-CL')})`;
        card.itemEl.title = card.tooltip;
    });

    const activeCards = cards.filter(card => (card.sidebarCount !== undefined ? card.sidebarCount : card.summary.totalCases) > 0);
    if (!activeCards.length) {
        totalEl.textContent = 'Sin solicitudes pendientes';
        listEl.innerHTML = '';
        _updateSolicitudesCountBadge(0);
        return;
    }

    totalEl.textContent = `Solicitudes activas: ${activeCards.length} tipo(s)`;
    listEl.innerHTML = activeCards.map(card => {
        let meta = `${card.summary.totalCases.toLocaleString('es-CL')} caso(s)`;
        if (card.title === 'Cambio BP') {
            const top = card.summary.byStudy[0];
            if (top) meta += ` · mayor: ${top.estudio} (${top.totalCasos})`;
        } else if (card.title === 'No SAP') {
            const top = card.summary.byStudy[0];
            if (top) meta += ` · sin migrar: ${top.estudio} (${top.totalCasos})`;
        } else if (card.title === 'Cuadratura SAP - SICI') {
            const top = card.summary.byStudy[0];
            if (top) meta += ` · mayor: ${top.estudio} (${formatMoney(top.totalDiferencia || 0)})`;
        }
        return `
        <div class="solicitud-study-line" title="${card.title}">
            <span class="solicitud-study-name">${card.title}</span>
            <span class="solicitud-study-meta">${meta}</span>
        </div>`;
    }).join('');
    _updateSolicitudesCountBadge(activeCards.length);
}

function _updatePendingBadges() {
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    let allTotal = 0, total = 0, pend = 0, cast = 0;
    if (siciRows.length > 0) {
        allTotal = siciRows.length;
        const firstRow = siciRows[0] || {};
        const allKeys = Object.keys(firstRow);
        const resumenKey = allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN';
        siciRows.forEach(row => {
            const r = (row[resumenKey] || '').toString().trim();
            if (r === 'Pendiente') { total++; pend++; }
            else if (r === 'Castigar') { total++; cast++; }
        });
    } else {
        DATA.studies.forEach(s => {
            s.prestaciones.filter(isInYearRange).forEach(p => {
                allTotal++;
                const st = getEffectiveStatus(p);
                if (st === 'pendiente') { total++; pend++; }
                else if (st === 'x_castigar') { total++; cast++; }
            });
        });
    }
    // Sidebar nav badge: total pendiente + castigar
    const navBadge = document.getElementById('pending-count-badge');
    if (navBadge) navBadge.textContent = total || 0;

    const badge = document.getElementById('pending-badge');
    if (!badge) return;
    // Show only the count for the active filter
    const colorMap = {
        all:        { count: total, color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
        pendiente:  { count: pend,     color: '#eab308', bg: 'rgba(234,179,8,0.12)' },
        x_castigar: { count: cast,     color: '#ef4444', bg: 'rgba(239,68,68,0.12)' }
    };
    const cfg = colorMap[currentFilter] || colorMap.all;
    badge.textContent = cfg.count > 0 ? cfg.count : '';
    badge.style.color = cfg.color;
    badge.style.background = cfg.bg;
    badge.style.display = cfg.count > 0 ? '' : 'none';
}

function _updateTablasCountBadge() {
    const items = document.querySelectorAll('#tablas-list .tabla-item:not(.disabled)');
    const badge = document.getElementById('tablas-count-badge');
    if (badge) badge.textContent = items.length > 0 ? `(${items.length})` : '';
}

function setDate() {
    const d = new Date();
    const opts = { year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date').textContent = d.toLocaleDateString('es-CL', opts);
}

function renderSidebar() {
    const list = document.getElementById('study-list');
    let pendingTotal = 0;
    // Sort studies by prestaciones count descending (most prestaciones first)
    const sortedStudies = [...DATA.studies].sort((a, b) => {
        const aCount = a.prestaciones.filter(isInYearRange).length;
        const bCount = b.prestaciones.filter(isInYearRange).length;
        return bCount - aCount;
    });
    list.innerHTML = sortedStudies.map(s => {
        const pend = s.prestaciones.filter(p => {
            if (!isInYearRange(p)) return false;
            if ((p.amount || 0) === 0) return false;
            if (_isConsultaMedicaBasica(p.desc)) return false;
            const st = getEffectiveStatus(p);
            return st === 'pendiente' || st === 'x_castigar';
        }).length;
        pendingTotal += pend;
        const studyPats = getStudyPatients(s.name);
        return `
            <div class="study-item" onclick="openStudyDetail(${s.id})" title="${s.type} - ${s.sponsor}${studyPats.length ? ' | ' + studyPats.length + ' pacientes' : ''}">
                <span class="dot" style="background:${s.color};"></span>
                ${s.name}
                ${pend > 0 ? `<span class="badge">${pend}</span>` : '<span class="badge ok">✓</span>'}
            </div>
        `;
    }).join('');
    // pending-count-badge is updated by _updatePendingBadges()
    const _navPats = getActivePatients();
    const _navUniqueRuts = new Set(_navPats.map(p => (p.rut || p.RUT || '')).filter(Boolean));
    document.getElementById('patients-count-badge').textContent = _navUniqueRuts.size || _navPats.length;

    // Update Estudios Activos section counter (active / total catalog)
    const activeStudyCount = DATA.studies.length;
    const totalCatalog = getProtocolCatalog().length;
    const countEl = document.getElementById('studies-section-count');
    if (countEl) countEl.textContent = `(${activeStudyCount}/${totalCatalog})`;
}

function renderSummary() {
    let totalCobrado = 0, totalPendiente = 0, totalCastigar = 0;
    let cCobrado = 0, cPendiente = 0, cCastigar = 0;
    let studiesWithPrestaciones = 0;
    const yearRange = getYearRange();

    // Helper: extract year from a value (ISO string, Date, or numeric)
    function _extractYear(v) {
        if (v == null) return null;
        if (typeof v === 'number' && v > 1900 && v < 2200) return v;
        const s = String(v).trim();
        // Try ISO-like: "2025-01-15..." or "15-01-2025" or "15/01/2025"
        const isoMatch = s.match(/^(\d{4})-/);
        if (isoMatch) return parseInt(isoMatch[1]);
        const revMatch = s.match(/(\d{4})$/);
        if (revMatch) return parseInt(revMatch[1]);
        const anyYear = s.match(/\b(20\d{2})\b/);
        if (anyYear) return parseInt(anyYear[1]);
        return null;
    }

    // Source of truth for cards: same dataset used for downloadable SICI table
    // (GENERATED_TABLES.protocolos == result.siciFiltered from backend).
    // This guarantees card totals match Excel filters on RESUMEN + TOTAL.
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (siciRows.length > 0) {
        const parseTotal = (v) => {
            if (v == null) return 0;
            const n = Number(v);
            if (Number.isFinite(n)) return n;
            const s = String(v).trim();
            if (!s) return 0;
            const normalized = s.includes(',')
                ? s.replace(/\./g, '').replace(',', '.')
                : s;
            const m = Number(normalized.replace(/[^0-9.-]/g, ''));
            return Number.isFinite(m) ? m : 0;
        };

        // Detectar la clave exacta de TOTAL, RESUMEN y FECHA (case-insensitive)
        const firstRow = siciRows[0] || {};
        const allKeys = Object.keys(firstRow);
        const totalKey = allKeys.find(k => k.toUpperCase() === 'TOTAL') || 'TOTAL';
        const resumenKey = allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN';
        // Detectar columna de fecha: "Fecha Prestación", "Fecha Prestacion", "Fecha", etc.
        const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                     || allKeys.find(k => /^fecha/i.test(k))
                     || null;

        // Track estudios (convenios) con prestaciones en el rango
        const estudiosInRange = new Set();
        const estudioKey = allKeys.find(k => /^convenio/i.test(k))
                        || allKeys.find(k => /^estudio/i.test(k))
                        || null;

        siciRows.forEach(row => {
            // Filtrar por rango de años
            if (dateKey) {
                const yr = _extractYear(row[dateKey]);
                if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
            }
            const resumen = (row?.[resumenKey] || '').toString().trim();
            const val = parseTotal(row?.[totalKey]);
            if (resumen === 'Cobrado')   { totalCobrado += val; cCobrado++; }
            if (resumen === 'Pendiente') { totalPendiente += val; cPendiente++; }
            if (resumen === 'Castigar')  { totalCastigar += val; cCastigar++; }
            // SAE: no se cuenta en Cobrado/Pendiente/Castigar (categoría separada)
            if (estudioKey && row[estudioKey]) estudiosInRange.add(String(row[estudioKey]).trim());
        });

        // Estudios con prestaciones en rango
        studiesWithPrestaciones = DATA.studies.filter(s => {
            const prestInRange = (s?.prestaciones || []).filter(isInYearRange);
            return prestInRange.length > 0;
        }).length;
        // Total de estudios activos
        var totalStudiesInRange = DATA.studies.length;
    } else {

        DATA.studies.forEach(s => {
            const prestInRange = s.prestaciones.filter(isInYearRange);
            if (prestInRange.length > 0) studiesWithPrestaciones++;

            prestInRange.forEach(p => {
                // Usar el campo resumen del servidor (misma lógica que columna RESUMEN del export)
                const resumen = p.resumen || getEffectiveStatusLegacy(p);
                const val = (p.total != null ? p.total : p.amount) || 0;  // columna TOTAL del SICI
                if (resumen === 'Cobrado')   { totalCobrado   += val; cCobrado++; }
                if (resumen === 'Pendiente') { totalPendiente += val; cPendiente++; }
                if (resumen === 'Castigar')  { totalCastigar  += val; cCastigar++;  }
                // SAE: no se cuenta en Cobrado/Pendiente/Castigar
            });
        });
        var totalStudiesInRange = DATA.studies.length;
    }

    const studiesEl = document.getElementById('total-studies');
    const cobradoEl = document.getElementById('total-cobrado');
    const pendienteEl = document.getElementById('total-pendiente');
    const castigarEl = document.getElementById('total-castigar');
    const totalFacturable = totalCobrado + totalPendiente + totalCastigar;
    const formatPct = (value) => totalFacturable > 0
        ? ` <span style="font-size:10px;opacity:.62;font-weight:600;vertical-align:baseline;white-space:nowrap;display:inline;">(${((value / totalFacturable) * 100).toFixed(1)}%)</span>`
        : '';

    const setDashOrValue = (el, numericValue, textValue, accentColor, suffixHtml = '') => {
        if (!el) return;
        if (Number(numericValue) === 0) {
            el.textContent = '—';
        } else {
            el.innerHTML = `${textValue}${suffixHtml}`;
        }
        el.style.color = accentColor;
    };

    setDashOrValue(studiesEl, totalStudiesInRange, String(totalStudiesInRange), 'var(--accent-blue)');
    setDashOrValue(cobradoEl, totalCobrado, formatMoney(totalCobrado), 'var(--accent-green)', formatPct(totalCobrado));
    setDashOrValue(pendienteEl, totalPendiente, formatMoney(totalPendiente), 'var(--accent-yellow)', formatPct(totalPendiente));
    setDashOrValue(castigarEl, totalCastigar, formatMoney(totalCastigar), 'var(--accent-red)', formatPct(totalCastigar));
    const studiesDetailEl = document.getElementById('total-studies-detail');
    if (studiesDetailEl) studiesDetailEl.textContent = `(${studiesWithPrestaciones} con prestaciones)`;

    document.getElementById('total-cobrado-count').textContent  = `${cCobrado} prestaciones cobradas`;
    document.getElementById('total-pendiente-count').textContent = `${cPendiente} prestaciones pendientes`;
    document.getElementById('total-castigar-count').textContent   = `${cCastigar} prestaciones Castigar`;

    // Update SAE card filtered by year range
    _updateSaeCardByYearRange(yearRange);

    // Update pending section badges
    _updatePendingBadges();
}

function renderCharts() {
    if (typeof Highcharts === 'undefined') {
        return;
    }

    updateChartsFilterPill();

    const studies = getChartStudies();

    const styles = getComputedStyle(document.body);
    const textPrimary = styles.getPropertyValue('--text-primary').trim() || '#f1f5f9';
    const textSecondary = styles.getPropertyValue('--text-secondary').trim() || '#94a3b8';
    const textMuted = styles.getPropertyValue('--text-muted').trim() || '#64748b';
    const gridColor = document.body.classList.contains('light-theme') ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.04)';
    const borderColor = styles.getPropertyValue('--border').trim() || '#334155';
    const cGreen = styles.getPropertyValue('--accent-green').trim() || '#22c55e';
    const cYellow = styles.getPropertyValue('--accent-yellow').trim() || '#eab308';
    const cRed = styles.getPropertyValue('--accent-red').trim() || '#ef4444';
    const yearRange = getYearRange();

    if (barChart) {
        try { barChart.destroy(); } catch (e) {}
        barChart = null;
    }

    if (costChartMode === 'origen') {
        // ---- ORIGEN: Líneas por año, desglosado por estudio y origen (Folio / Caja) ----
        const rows = GENERATED_TABLES.protocolos;
        if (!rows || !rows.length) {
            renderChartEmptyState('barChart', 'Costo por Origen', 'Sin datos SICI para graficar', 'fa-chart-line', 'var(--accent-blue)');
        } else {
            const allKeys = Object.keys(rows[0] || {});
            const origenKey = allKeys.find(k => k.trim().toLowerCase() === 'origen' || k.trim().toLowerCase() === 'origin');
            const dateKeyOr = allKeys.find(k => {
                const lk = k.trim().toLowerCase();
                return lk === 'fecha' || lk === 'fecha emision' || lk === 'fecha emisión' || lk === 'fecha_emision' || lk === 'date';
            });
            const moneyKeyOr = ['total','neto','exento','afecto'].map(n => allKeys.find(k => k.trim().toLowerCase() === n)).find(Boolean);
            const studyKeyOr = allKeys.find(k => {
                const lk = k.trim().toLowerCase();
                return ['convenio','estudio','study','protocolo','protocol'].includes(lk);
            });

            if (!moneyKeyOr) {
                renderChartEmptyState('barChart', 'Costo por Origen', 'Columna de monto no encontrada', 'fa-chart-line', 'var(--accent-blue)');
            } else {
                // Aggregate by year, study (canonical), and origen
                const yearStudyOrigenMap = {}; // { year: { study: { FOLIO: amt, CAJA: amt } } }
                const allYearsSet = new Set();
                const allStudiesSet = new Set();

                // Get active study names for canonical matching
                const _activeNames = DATA.studies.map(s => s.name);
                function _canonOrigen(raw) {
                    const n = (raw || '').toUpperCase().replace(/[-\s]/g,'');
                    for (const a of _activeNames) {
                        const an = a.toUpperCase().replace(/[-\s]/g,'');
                        if (n === an || n.includes(an) || an.includes(n)) return a;
                    }
                    return raw || 'Sin Estudio';
                }

                rows.forEach(r => {
                    let rawOrigen = origenKey ? (r[origenKey] || '').toString().trim().toUpperCase() : '';
                    if (!rawOrigen || (rawOrigen !== 'FOLIO' && rawOrigen !== 'CAJA')) {
                        rawOrigen = 'FOLIO';
                    }
                    // Apply sub-filter
                    if (origenSubFilter === 'folio' && rawOrigen !== 'FOLIO') return;
                    if (origenSubFilter === 'caja' && rawOrigen !== 'CAJA') return;
                    let year = null;
                    if (dateKeyOr) {
                        const dv = r[dateKeyOr];
                        if (dv) {
                            const ds = String(dv).trim();
                            const m1 = ds.match(/^(\d{4})/);
                            const m2 = ds.match(/(\d{2})[-\/](\d{2})[-\/](\d{4})/);
                            if (m1) year = parseInt(m1[1]);
                            else if (m2) year = parseInt(m2[3]);
                        }
                    }
                    if (!year) return;
                    const val = parseFloat((r[moneyKeyOr] || '0').toString().replace(/[^0-9.\-]/g,'')) || 0;
                    const studyRaw = studyKeyOr ? (r[studyKeyOr] || '').toString().trim() : 'Total';
                    const studyName = _canonOrigen(studyRaw);

                    allYearsSet.add(year);
                    allStudiesSet.add(studyName);
                    if (!yearStudyOrigenMap[year]) yearStudyOrigenMap[year] = {};
                    if (!yearStudyOrigenMap[year][studyName]) yearStudyOrigenMap[year][studyName] = { FOLIO: 0, CAJA: 0 };
                    yearStudyOrigenMap[year][studyName][rawOrigen] += val;
                });

                const years = [...allYearsSet].sort((a,b) => a - b);
                if (!years.length) {
                    renderChartEmptyState('barChart', 'Costo por Origen', 'Sin datos con fecha para graficar', 'fa-chart-line', 'var(--accent-blue)');
                } else {
                    // Sort studies by total descending, keep top ones visible
                    const studyTotals = {};
                    allStudiesSet.forEach(st => {
                        studyTotals[st] = years.reduce((sum, y) => {
                            const d = yearStudyOrigenMap[y]?.[st];
                            return sum + (d ? d.FOLIO + d.CAJA : 0);
                        }, 0);
                    });
                    const sortedStudies = [...allStudiesSet].sort((a,b) => studyTotals[b] - studyTotals[a]);

                    // Palette for studies
                    const STUDY_PALETTE = ['#3b82f6','#f59e0b','#10b981','#ef4444','#8b5cf6','#06b6d4','#f97316','#ec4899','#14b8a6','#84cc16','#6366f1','#a855f7','#64748b','#e11d48','#0ea5e9'];
                    const series = [];
                    let visibleIdx = 0;
                    sortedStudies.forEach((st, idx) => {
                        const baseColor = STUDY_PALETTE[idx % STUDY_PALETTE.length];
                        const folioData = years.map(y => yearStudyOrigenMap[y]?.[st]?.FOLIO || 0);
                        const cajaData = years.map(y => yearStudyOrigenMap[y]?.[st]?.CAJA || 0);
                        const hasFolio = folioData.some(v => v > 0);
                        const hasCaja = cajaData.some(v => v > 0);
                        // Skip studies with no data for the active sub-filter
                        if (origenSubFilter === 'folio' && !hasFolio) return;
                        if (origenSubFilter === 'caja' && !hasCaja) return;
                        if (origenSubFilter === 'global' && !hasFolio && !hasCaja) return;
                        const shortName = st.length > 14 ? st.substring(0,14)+'…' : st;
                        const isVisible = visibleIdx < 5;
                        if (origenSubFilter === 'global') {
                            const sumData = years.map((y, i) => folioData[i] + cajaData[i]);
                            series.push({
                                name: shortName,
                                data: sumData,
                                color: baseColor,
                                visible: isVisible,
                                showInLegend: isVisible
                            });
                        } else if (origenSubFilter === 'folio') {
                            series.push({
                                name: shortName,
                                data: folioData,
                                color: baseColor,
                                visible: isVisible,
                                showInLegend: isVisible
                            });
                        } else {
                            series.push({
                                name: shortName,
                                data: cajaData,
                                color: baseColor,
                                visible: isVisible,
                                showInLegend: isVisible
                            });
                        }
                        visibleIdx++;
                    });

                    barChart = Highcharts.chart('barChart', {
                        chart: { backgroundColor: 'transparent', type: 'column', animation: true, style: { fontFamily: 'Inter, sans-serif' } },
                        title: { text: null }, credits: { enabled: false }, exporting: { enabled: false },
                        legend: {
                            itemStyle: { color: textSecondary, fontSize: '10px', fontWeight: '500' },
                            itemHoverStyle: { color: textPrimary },
                            itemHiddenStyle: { color: textMuted },
                            maxHeight: 80
                        },
                        xAxis: {
                            categories: years.map(String),
                            lineColor: borderColor, tickColor: borderColor,
                            labels: { style: { color: textMuted, fontSize: '10px' } },
                            gridLineColor: gridColor
                        },
                        yAxis: {
                            min: 0,
                            gridLineColor: gridColor, title: { text: null },
                            labels: { style: { color: textMuted, fontSize: '10px' }, formatter: function() { return '$' + (this.value / 1000000).toFixed(1) + 'M'; } },
                            stackLabels: { enabled: true, style: { color: textSecondary, fontSize: '10px', fontWeight: '600', textOutline: 'none' }, formatter: function() { return formatMoney(this.total); } }
                        },
                        tooltip: {
                            backgroundColor: document.body.classList.contains('light-theme') ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.95)',
                            borderColor: borderColor, style: { color: textPrimary, fontSize: '12px' },
                            pointFormatter: function() { return '<span style="color:' + this.color + '">●</span> ' + this.series.name + ': <b>' + formatMoney(this.y) + '</b><br/>'; },
                            shared: true
                        },
                        plotOptions: {
                            column: { stacking: 'normal', borderRadius: 3, borderWidth: 0 },
                            series: { animation: { duration: 650 } }
                        },
                        series: series
                    });
                }
            }
        }
    } else {
        // ---- ESTUDIO: Línea por estudio, eje X = años, sub-filtro por estado ----
        // Aggregate by year and study
        const yearStudyMap = {}; // { year: { studyName: { cobrado, pendiente, castigar } } }
        const allYearsEstudio = new Set();
        studies.forEach(s => {
            s.prestaciones.filter(p => isInYearRange(p)).forEach(p => {
                const y = getPrestacionYear(p);
                if (!y) return;
                allYearsEstudio.add(y);
                if (!yearStudyMap[y]) yearStudyMap[y] = {};
                if (!yearStudyMap[y][s.name]) yearStudyMap[y][s.name] = { cobrado: 0, pendiente: 0, castigar: 0 };
                const eff = getEffectiveStatus(p);
                const _val = (p.total != null ? p.total : p.amount) || 0;
                if (eff === 'cobrado') yearStudyMap[y][s.name].cobrado += _val;
                else if (eff === 'x_castigar') yearStudyMap[y][s.name].castigar += _val;
                else yearStudyMap[y][s.name].pendiente += _val;
            });
        });
        const yearsEstAll = [...allYearsEstudio].sort((a,b) => a - b);
        // Filter out years with zero total cost for the active sub-filter
        const yearsEst = yearsEstAll.filter(y => {
            const studiesInYear = yearStudyMap[y];
            if (!studiesInYear) return false;
            let total = 0;
            for (const stName of Object.keys(studiesInYear)) {
                const d = studiesInYear[stName];
                if (estudioSubFilter === 'global') total += d.cobrado + d.pendiente + d.castigar;
                else if (estudioSubFilter === 'pendiente') total += d.pendiente;
                else total += d.castigar;
            }
            return total > 0;
        });

        if (!yearsEst.length) {
            renderChartEmptyState('barChart', 'Costo por Estudio', 'Sin datos para graficar en esta vista', 'fa-chart-column', 'var(--accent-blue)');
        } else {
            // Compute totals per study for sorting
            const studyTotalsEst = {};
            studies.forEach(s => {
                studyTotalsEst[s.name] = yearsEst.reduce((sum, y) => {
                    const d = yearStudyMap[y]?.[s.name];
                    if (!d) return sum;
                    if (estudioSubFilter === 'global') return sum + d.cobrado + d.pendiente + d.castigar;
                    if (estudioSubFilter === 'pendiente') return sum + d.pendiente;
                    return sum + d.castigar;
                }, 0);
            });
            // Filter out studies with zero total cost for the active sub-filter
            const sortedStudiesEst = studies.map(s => s.name).filter(n => studyTotalsEst[n] > 0).sort((a,b) => studyTotalsEst[b] - studyTotalsEst[a]);

            const STUDY_PALETTE_EST = ['#3b82f6','#f59e0b','#10b981','#ef4444','#8b5cf6','#06b6d4','#f97316','#ec4899','#14b8a6','#84cc16','#6366f1','#a855f7','#64748b','#e11d48','#0ea5e9'];
            const seriesEst = [];
            let visibleIdxEst = 0;
            sortedStudiesEst.forEach((stName, idx) => {
                const lineData = yearsEst.map(y => {
                    const d = yearStudyMap[y]?.[stName];
                    if (!d) return 0;
                    if (estudioSubFilter === 'global') return d.cobrado + d.pendiente + d.castigar;
                    if (estudioSubFilter === 'pendiente') return d.pendiente;
                    return d.castigar;
                });
                const hasAny = lineData.some(v => v > 0);
                if (!hasAny) return;
                const shortName = stName.length > 14 ? stName.substring(0,14)+'…' : stName;
                const isVis = visibleIdxEst < 5;
                seriesEst.push({
                    name: shortName,
                    data: lineData,
                    color: STUDY_PALETTE_EST[idx % STUDY_PALETTE_EST.length],
                    visible: isVis,
                    showInLegend: isVis
                });
                visibleIdxEst++;
            });

            if (!seriesEst.length) {
                renderChartEmptyState('barChart', 'Costo por Estudio', 'Sin datos para graficar en esta vista', 'fa-chart-column', 'var(--accent-blue)');
            } else {
                barChart = Highcharts.chart('barChart', {
                    chart: { backgroundColor: 'transparent', type: 'column', animation: true, style: { fontFamily: 'Inter, sans-serif' } },
                    title: { text: null }, credits: { enabled: false }, exporting: { enabled: false },
                    legend: {
                        itemStyle: { color: textSecondary, fontSize: '10px', fontWeight: '500' },
                        itemHoverStyle: { color: textPrimary },
                        itemHiddenStyle: { color: textMuted },
                        maxHeight: 80
                    },
                    xAxis: {
                        categories: yearsEst.map(String),
                        lineColor: borderColor, tickColor: borderColor,
                        labels: { style: { color: textMuted, fontSize: '10px' } },
                        gridLineColor: gridColor
                    },
                    yAxis: {
                        min: 0,
                        gridLineColor: gridColor, title: { text: null },
                        labels: { style: { color: textMuted, fontSize: '10px' }, formatter: function() { return '$' + (this.value / 1000000).toFixed(1) + 'M'; } },
                        stackLabels: { enabled: true, style: { color: textSecondary, fontSize: '10px', fontWeight: '600', textOutline: 'none' }, formatter: function() { return formatMoney(this.total); } }
                    },
                    tooltip: {
                        backgroundColor: document.body.classList.contains('light-theme') ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.95)',
                        borderColor: borderColor, style: { color: textPrimary, fontSize: '12px' },
                        pointFormatter: function() {
                            if (!this.y || this.y === 0) return '';
                            return '<span style="color:' + this.color + '">●</span> ' + this.series.name + ': <b>' + formatMoney(this.y) + '</b><br/>';
                        },
                        shared: true
                    },
                    plotOptions: {
                        column: { stacking: 'normal', borderRadius: 3, borderWidth: 0 },
                        series: { animation: { duration: 650 } }
                    },
                    series: seriesEst
                });
            }
        }
    }

    // Doughnut
    if (doughnutChart) {
        try { doughnutChart.destroy(); } catch (e) {}
        doughnutChart = null;
    }

    if (doughnutMode === 'sponsor') {
        // ---- Por Sponsor (desde SICI filtrado, columna PREVISION) ----
        const rows = GENERATED_TABLES.protocolos;
        if (!rows || !rows.length) {
            renderChartEmptyState('doughnutChart', 'Estado General · Sponsor', 'Sin datos para graficar en esta vista', 'fa-chart-pie', 'var(--accent-blue)');
            document.getElementById('doughnut-legend').innerHTML = '';
            return;
        }
        // Detect column names case-insensitively
        const allKeys = Object.keys(rows[0] || {});
        const prevKey = allKeys.find(k => k.trim().toLowerCase() === 'prevision' || k.trim().toLowerCase() === 'previsión');
        const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                    || allKeys.find(k => /^fecha/i.test(k))
                    || null;
        // Money: prefer TOTAL, then NETO, then EXENTO
        const moneyKey = ['total','neto','exento','afecto'].map(n => allKeys.find(k => k.trim().toLowerCase() === n)).find(Boolean);
        if (!prevKey || !moneyKey) {
            document.getElementById('doughnut-legend').innerHTML =
                `<p style="color:var(--text-muted);font-size:12px;text-align:center;">Columna Prevision o monto no encontrada<br><small>${allKeys.slice(0,10).join(', ')}</small></p>`;
            return;
        }
        // Normalize/consolidate sponsor names
        function normalizeSponsor(raw) {
            const s = raw.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
            if (s.includes('SYNEOS'))                                    return 'SYNEOS CHILE';
            if (s.includes('MERCK'))                                     return 'MERCK';
            if (s.includes('GENMAB'))                                    return 'GENMAB';
            if (s.includes('BRISTOL') || s.includes('MYERS') || s.includes('BMS')) return 'BRISTOL';
            if (s.includes('ROCHE') || s.includes('HOFFMANN'))          return 'ROCHE';
            if (s.includes('NOVARTIS'))                                  return 'NOVARTIS';
            if (s.includes('PFIZER'))                                    return 'PFIZER';
            if (s.includes('ASTRAZENECA') || s.includes('ASTRA ZENECA'))return 'ASTRAZENECA';
            if (s.includes('JANSSEN') || s.includes('JOHNSON'))         return 'JANSSEN / J&J';
            if (s.includes('ABBVIE'))                                    return 'ABBVIE';
            if (s.includes('LILLY') || s.includes('ELI LILLY'))         return 'LILLY';
            if (s.includes('SANOFI'))                                    return 'SANOFI';
            if (s.includes('GILEAD'))                                    return 'GILEAD';
            if (s.includes('AMGEN'))                                     return 'AMGEN';
            if (s.includes('BOEHRINGER'))                               return 'BOEHRINGER';
            if (s.includes('NEKTAR'))                                    return 'NEKTAR';
            if (!raw.trim())                                              return '(Sin previsión)';
            return raw.trim();
        }
        // Aggregate by sponsor
        const sponsorMap = {};
        rows.forEach(r => {
            if (dateKey) {
                const yr = extractYearValue(r[dateKey]);
                if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
            }
            const rawSp = (r[prevKey] || '').toString().trim();
            const sp = normalizeSponsor(rawSp || '(Sin previsión)');
            const val = parseFloat((r[moneyKey] || '0').toString().replace(/[^0-9.\-]/g,'')) || 0;
            sponsorMap[sp] = (sponsorMap[sp] || 0) + val;
        });
        // Sort desc, take top 10 + group rest
        const entries = Object.entries(sponsorMap).sort((a,b) => b[1]-a[1]);
        const TOP = 10;
        let chartEntries = entries.slice(0, TOP);
        if (entries.length > TOP) {
            const othersVal = entries.slice(TOP).reduce((s,[,v]) => s+v, 0);
            if (othersVal > 0) chartEntries.push(['Otros', othersVal]);
        }
        const SPONSOR_COLORS = ['#3b82f6','#8b5cf6','#06b6d4','#f59e0b','#10b981','#f97316','#ec4899','#6366f1','#14b8a6','#84cc16','#64748b'];
        const sponsorData = chartEntries.map(([name, y], i) => ({ name, y, color: SPONSOR_COLORS[i % SPONSOR_COLORS.length] }));
        const totalSponsor = sponsorData.reduce((s,d) => s + d.y, 0);
        if (!sponsorData.length || totalSponsor === 0) {
            renderChartEmptyState('doughnutChart', 'Estado General · Sponsor', 'Sin datos para graficar en esta vista', 'fa-chart-pie', 'var(--accent-blue)');
            document.getElementById('doughnut-legend').innerHTML = '';
            return;
        }

        doughnutChart = Highcharts.chart('doughnutChart', {
            chart: { backgroundColor: 'transparent', type: 'pie', options3d: { enabled: true, alpha: 45, beta: 0 }, style: { fontFamily: 'Inter, sans-serif' } },
            title: { text: null }, credits: { enabled: false }, exporting: { enabled: false },
            tooltip: {
                backgroundColor: document.body.classList.contains('light-theme') ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.95)',
                borderColor: borderColor, style: { color: textPrimary, fontSize: '12px' },
                pointFormatter: function() { return '<span style="color:'+this.color+'">●</span> <b>'+this.name+'</b>: '+formatMoney(this.y)+'<br/>'; }
            },
            legend: { enabled: false },
            plotOptions: { pie: { innerSize: '70%', depth: 35, dataLabels: { enabled: false }, borderWidth: 0, states: { hover: { enabled: true, brightness: 0.05 } } } },
            series: [{ name: 'Monto', data: sponsorData }]
        });

        document.getElementById('doughnut-legend').innerHTML = `
            <div style="display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto;padding-right:4px;">
                ${sponsorData.map(d => `
                <div style="display:flex;align-items:center;gap:8px;font-size:12px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:${d.color};flex-shrink:0;"></span>
                    <span style="color:var(--text-secondary);flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${d.name}">${d.name}</span>
                    <span style="font-weight:600;color:${d.color};white-space:nowrap;">${formatMoney(d.y)}</span>
                    <span style="font-size:10px;color:var(--text-muted);white-space:nowrap;">${totalSponsor ? Math.round(d.y/totalSponsor*100) : 0}%</span>
                </div>`).join('')}
            </div>`;
    } else {
        // ---- Por Estado (misma lógica que tarjetas KPI) ----
        let tCobrado = 0, tPendiente = 0, tCastigar = 0;
        const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
        if (siciRows.length > 0) {
            const parseTotal = (v) => {
                if (v == null) return 0;
                const n = Number(v);
                if (Number.isFinite(n)) return n;
                const s = String(v).trim();
                if (!s) return 0;
                const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
                const m = Number(normalized.replace(/[^0-9.-]/g, ''));
                return Number.isFinite(m) ? m : 0;
            };
            const firstRow = siciRows[0] || {};
            const allKeys = Object.keys(firstRow);
            const totalKey = allKeys.find(k => k.toUpperCase() === 'TOTAL') || 'TOTAL';
            const resumenKey = allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN';
            const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                         || allKeys.find(k => /^fecha/i.test(k))
                         || null;
            siciRows.forEach(row => {
                if (dateKey) {
                    const yr = extractYearValue(row[dateKey]);
                    if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
                }
                const resumen = (row?.[resumenKey] || '').toString().trim();
                const val = parseTotal(row?.[totalKey]);
                if (resumen === 'Cobrado')   tCobrado += val;
                if (resumen === 'Pendiente') tPendiente += val;
                if (resumen === 'Castigar')  tCastigar += val;
            });
        } else {
            studies.forEach(s => s.prestaciones.filter(isInYearRange).forEach(p => {
                if ((p.status_fac || '').toUpperCase() === 'NO_SAP') return;
                const resumen = p.resumen || getEffectiveStatusLegacy(p);
                const val = (p.total != null ? p.total : p.amount) || 0;
                if (resumen === 'Cobrado')   tCobrado += val;
                if (resumen === 'Pendiente') tPendiente += val;
                if (resumen === 'Castigar')  tCastigar += val;
            }));
        }

        const total = tCobrado + tPendiente + tCastigar;
        if (total === 0) {
            renderChartEmptyState('doughnutChart', 'Estado General · Estado', 'Sin datos para graficar en esta vista', 'fa-chart-pie', 'var(--accent-blue)');
            document.getElementById('doughnut-legend').innerHTML = '';
            return;
        }

        doughnutChart = Highcharts.chart('doughnutChart', {
            chart: { backgroundColor: 'transparent', type: 'pie', options3d: { enabled: true, alpha: 45, beta: 0 }, style: { fontFamily: 'Inter, sans-serif' } },
            title: { text: null }, credits: { enabled: false }, exporting: { enabled: false },
            tooltip: {
                backgroundColor: document.body.classList.contains('light-theme') ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.95)',
                borderColor: borderColor, style: { color: textPrimary, fontSize: '12px' },
                pointFormatter: function() { return '<span style="color:'+this.color+'">●</span> <b>'+this.name+'</b>: '+formatMoney(this.y)+'<br/>'; }
            },
            legend: { enabled: false },
            plotOptions: { pie: { innerSize: '70%', depth: 35, dataLabels: { enabled: false }, borderWidth: 0, states: { hover: { enabled: true, brightness: 0.05 } } } },
            series: [{ name: 'Monto', data: [
                { name: 'Cobrado', y: tCobrado, color: cGreen },
                { name: 'Pendiente', y: tPendiente, color: cYellow },
                { name: 'Castigar', y: tCastigar, color: cRed }
            ]}]
        });

        document.getElementById('doughnut-legend').innerHTML = `
            <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;align-items:center;gap:8px;font-size:13px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:#22c55e;"></span>
                    <span style="color:var(--text-secondary);flex:1;">Cobrado</span>
                    <span style="font-weight:600;color:#22c55e;">${formatDashMoney(tCobrado)}</span>
                    <span style="font-size:11px;color:var(--text-muted);">${total ? Math.round(tCobrado/total*100) : 0}%</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;font-size:13px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:#eab308;"></span>
                    <span style="color:var(--text-secondary);flex:1;">Pendiente</span>
                    <span style="font-weight:600;color:#eab308;">${formatDashMoney(tPendiente)}</span>
                    <span style="font-size:11px;color:var(--text-muted);">${total ? Math.round(tPendiente/total*100) : 0}%</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;font-size:13px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:#ef4444;"></span>
                    <span style="color:var(--text-secondary);flex:1;">Castigar</span>
                    <span style="font-weight:600;color:#ef4444;">${formatDashMoney(tCastigar)}</span>
                    <span style="font-size:11px;color:var(--text-muted);">${total ? Math.round(tCastigar/total*100) : 0}%</span>
                </div>
            </div>`;
    }
}

function _isConsultaMedicaBasica(desc) {
    // Normalize: lowercase, remove accents, keep only letters/numbers/spaces
    const n = (desc || '').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    // Exception: "consulta medica especialidad" → siempre cobrable
    if (n.includes('especialidad')) return false;
    // Exclude generic "consulta medica" (and short variants like "consulta med")
    return /consulta\s+med(ica?)?(\s|$)/.test(n);
}

function renderPendingList() {
    const list = document.getElementById('pending-list');
    let items = [];

    // --- Source of truth: GENERATED_TABLES.protocolos (= siciFiltered) when available ---
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (siciRows.length > 0) {
        const firstRow = siciRows[0] || {};
        const allKeys = Object.keys(firstRow);
        const resumenKey = allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN';
        const totalKey = allKeys.find(k => k.toUpperCase() === 'TOTAL') || 'TOTAL';
        const netoKey = allKeys.find(k => k.toUpperCase() === 'NETO') || 'NETO';
        const descKey = allKeys.find(k => /^prestaci[oó]n$/i.test(k) || /^descripci[oó]n$/i.test(k))
                     || allKeys.find(k => /^glosa/i.test(k)) || allKeys.find(k => /^desc/i.test(k)) || null;
        const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                     || allKeys.find(k => /^fecha/i.test(k)) || null;
        const estudioKey = allKeys.find(k => k.toUpperCase() === 'ESTUDIO')
                        || allKeys.find(k => /^convenio/i.test(k)) || null;
        const origenKey = allKeys.find(k => k.toUpperCase() === 'ORIGEN') || null;
        const folioKey = allKeys.find(k => /^folio$/i.test(k) || /n[°º]?\s*folio/i.test(k)) || null;
        const pedidoKey = allKeys.find(k => k.toUpperCase() === 'PEDIDO_SAP') || null;
        const statusFacKey = allKeys.find(k => k.toUpperCase() === 'STATUS_FAC') || null;

        const yearRange = getYearRange();
        function _extYr(v) {
            if (v == null) return null;
            if (typeof v === 'number' && v > 1900 && v < 2200) return v;
            const s = String(v).trim();
            const m = s.match(/^(\d{4})-/);
            if (m) return parseInt(m[1]);
            const m2 = s.match(/\b(20\d{2})\b/);
            return m2 ? parseInt(m2[1]) : null;
        }

        // Build study color map from DATA.studies
        const studyColorMap = {};
        const studyIdMap = {};
        (DATA.studies || []).forEach(s => {
            const sn = _normStudy(s.name);
            studyColorMap[sn] = s.color;
            studyIdMap[sn] = s.id;
        });
        function _getStudyColor(name) {
            const n = _normStudy(name);
            if (studyColorMap[n]) return studyColorMap[n];
            for (const [k,v] of Object.entries(studyColorMap)) {
                if (n.includes(k) || k.includes(n)) return v;
            }
            return '#6366f1';
        }
        function _getStudyId(name) {
            const n = _normStudy(name);
            if (studyIdMap[n]) return studyIdMap[n];
            for (const [k,v] of Object.entries(studyIdMap)) {
                if (n.includes(k) || k.includes(n)) return v;
            }
            return 0;
        }

        const parseNum = (v) => { if (v == null) return 0; const n = Number(v); return Number.isFinite(n) ? n : 0; };

        siciRows.forEach(row => {
            const resumen = (row[resumenKey] || '').toString().trim();
            if (resumen !== 'Pendiente' && resumen !== 'Castigar') return;
            // Year filter
            if (dateKey) {
                const yr = _extYr(row[dateKey]);
                if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
            }
            const total = parseNum(row[totalKey]);
            if (total === 0) return;  // skip $0
            const desc = descKey ? String(row[descKey] || '').trim() : '';
            if (_isConsultaMedicaBasica(desc)) return;
            const estudio = estudioKey ? String(row[estudioKey] || '').trim() : '';
            const dateVal = dateKey ? String(row[dateKey] || '').trim() : '';
            const dateISO = dateVal.length >= 10 ? dateVal.substring(0, 10) : dateVal;
            const effStatus = resumen === 'Castigar' ? 'x_castigar' : 'pendiente';
            items.push({
                desc: desc,
                total: total,
                neto: parseNum(row[netoKey]),
                date: dateISO,
                effectiveStatus: effStatus,
                studyName: estudio,
                studyId: _getStudyId(estudio),
                studyColor: _getStudyColor(estudio),
                origen: origenKey ? String(row[origenKey] || '').trim() : '',
                folio: folioKey ? String(row[folioKey] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
                pedido_sap: pedidoKey ? String(row[pedidoKey] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
                status_fac: statusFacKey ? String(row[statusFacKey] || '').trim() : '',
            });
        });
    } else {
        // Fallback: old source
        DATA.studies.forEach(s => {
            s.prestaciones.filter(isInYearRange).forEach(p => {
                const st = getEffectiveStatus(p);
                if (st === 'pendiente' || st === 'x_castigar') {
                    items.push({ ...p, total: (p.total != null ? p.total : p.amount) || 0,
                        effectiveStatus: st, studyName: s.name, studyId: s.id, studyColor: s.color });
                }
            });
        });
        items = items.filter(i => (i.total || 0) !== 0);
        items = items.filter(i => !_isConsultaMedicaBasica(i.desc));
    }

    if (currentFilter !== 'all') {
        items = items.filter(i => i.effectiveStatus === currentFilter);
    }

    items.sort((a,b) => new Date(a.date) - new Date(b.date));

    if (items.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:40px;">No hay prestaciones en esta categoría 🎉</p>';
        return;
    }

    list.innerHTML = items.map(i => `
        <div class="pending-item"${i.studyId ? ` onclick="openStudyDetail(${i.studyId})"` : ''}>
            <div class="p-icon" style="background:${i.effectiveStatus === 'x_castigar' ? 'rgba(239,68,68,0.15)' : 'rgba(234,179,8,0.15)'}; color:${i.effectiveStatus === 'x_castigar' ? 'var(--accent-red)' : 'var(--accent-yellow)'};">
                <i class="fas fa-${i.effectiveStatus === 'x_castigar' ? 'ban' : 'clock'}"></i>
            </div>
            <div class="p-info">
                <div class="p-title">${i.desc}</div>
                <div class="p-sub"><span style="color:${i.studyColor};">●</span> ${i.studyName} · ${i.date} · ${getStatusLabel(i.effectiveStatus)}</div>
            </div>
            <div class="p-amount">${formatMoney(i.total)}</div>
        </div>
    `).join('');
}

function filterPending(filter, el) {
    currentFilter = filter;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    renderPendingList();
    _updatePendingBadges();
}

function downloadPendingCSV() {
    let items = [];

    // --- Source of truth: GENERATED_TABLES.protocolos (= siciFiltered) ---
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (siciRows.length > 0) {
        const firstRow = siciRows[0] || {};
        const allKeys = Object.keys(firstRow);
        const resumenKey = allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN';
        const totalKey = allKeys.find(k => k.toUpperCase() === 'TOTAL') || 'TOTAL';
        const netoKey = allKeys.find(k => k.toUpperCase() === 'NETO') || 'NETO';
        const descKey = allKeys.find(k => /^prestaci[oó]n$/i.test(k) || /^descripci[oó]n$/i.test(k))
                     || allKeys.find(k => /^glosa/i.test(k)) || allKeys.find(k => /^desc/i.test(k)) || null;
        const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                     || allKeys.find(k => /^fecha/i.test(k)) || null;
        const estudioKey = allKeys.find(k => k.toUpperCase() === 'ESTUDIO')
                        || allKeys.find(k => /^convenio/i.test(k)) || null;
        const origenKey = allKeys.find(k => k.toUpperCase() === 'ORIGEN') || null;
        const folioKey = allKeys.find(k => /^folio$/i.test(k) || /n[°º]?\s*folio/i.test(k)) || null;
        const pedidoKey = allKeys.find(k => k.toUpperCase() === 'PEDIDO_SAP') || null;
        const statusFacKey = allKeys.find(k => k.toUpperCase() === 'STATUS_FAC') || null;

        const yearRange = getYearRange();
        function _extYr(v) {
            if (v == null) return null;
            if (typeof v === 'number' && v > 1900 && v < 2200) return v;
            const s = String(v).trim();
            const m = s.match(/^(\d{4})-/);
            if (m) return parseInt(m[1]);
            const m2 = s.match(/\b(20\d{2})\b/);
            return m2 ? parseInt(m2[1]) : null;
        }
        const parseNum = (v) => { if (v == null) return 0; const n = Number(v); return Number.isFinite(n) ? n : 0; };

        siciRows.forEach(row => {
            const resumen = (row[resumenKey] || '').toString().trim();
            if (resumen !== 'Pendiente' && resumen !== 'Castigar') return;
            if (dateKey) {
                const yr = _extYr(row[dateKey]);
                if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
            }
            const effStatus = resumen === 'Castigar' ? 'x_castigar' : 'pendiente';
            items.push({
                desc: descKey ? String(row[descKey] || '').trim() : '',
                total: parseNum(row[totalKey]),
                neto: parseNum(row[netoKey]),
                date: dateKey ? String(row[dateKey] || '').trim() : '',
                effectiveStatus: effStatus,
                studyName: estudioKey ? String(row[estudioKey] || '').trim() : '',
                origen: origenKey ? String(row[origenKey] || '').trim() : '',
                folio: folioKey ? String(row[folioKey] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
                pedido_sap: pedidoKey ? String(row[pedidoKey] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
                status_fac: statusFacKey ? String(row[statusFacKey] || '').trim() : '',
            });
        });
    } else {
        DATA.studies.forEach(s => {
            s.prestaciones.filter(isInYearRange).forEach(p => {
                const st = getEffectiveStatus(p);
                if (st === 'pendiente' || st === 'x_castigar') {
                    items.push({ ...p, total: (p.total != null ? p.total : p.amount) || 0,
                        neto: p.amount || 0, effectiveStatus: st, studyName: s.name });
                }
            });
        });
        items = items.filter(i => (i.total || 0) !== 0);
        items = items.filter(i => !_isConsultaMedicaBasica(i.desc));
    }

    if (currentFilter !== 'all') {
        items = items.filter(i => i.effectiveStatus === currentFilter);
    }
    items.sort((a, b) => new Date(a.date) - new Date(b.date));
    if (!items.length) { alert('No hay datos para descargar.'); return; }
    const rows = items.map(i => ({
        Estudio: i.studyName,
        Descripcion: (i.desc || '').replace(/[\r\n]+/g, ' '),
        Fecha: i.date || '',
        Estado: i.effectiveStatus === 'x_castigar' ? 'Castigar' : 'Pendiente',
        Origen: i.origen || '',
        Folio: i.folio || '',
        Neto: i.neto || 0,
        Total: i.total || 0,
        PEDIDO_SAP: i.pedido_sap || '',
        Status_Fac: i.status_fac || '',
    }));
    const headers = Object.keys(rows[0]);
    const csvContent = '\uFEFF' + headers.join(';') + '\n' +
        rows.map(r => headers.map(h => {
            let v = r[h];
            if (typeof v === 'number') return v;
            v = String(v).replace(/"/g, '""');
            return '"' + v + '"';
        }).join(';')).join('\n');
    const filterLabel = currentFilter === 'all' ? 'Todas' : currentFilter === 'pendiente' ? 'Pendientes' : 'Castigar';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Prestaciones_${filterLabel}_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function toggleChartType() {
    chartType = chartType === 'bar' ? 'line' : 'bar';
    renderCharts();
}

function setCostChartMode(mode) {
    costChartMode = mode;
    origenSubFilter = 'global';
    estudioSubFilter = 'global';
    const btnE = document.getElementById('cost-tab-estudio');
    const btnO = document.getElementById('cost-tab-origen');
    if (btnE) {
        btnE.style.background = mode === 'estudio' ? 'var(--accent-blue)' : 'transparent';
        btnE.style.color = mode === 'estudio' ? '#fff' : 'var(--text-muted)';
        btnE.style.borderColor = mode === 'estudio' ? 'var(--accent-blue)' : 'rgba(99,102,241,0.4)';
    }
    if (btnO) {
        btnO.style.background = mode === 'origen' ? 'var(--accent-blue)' : 'transparent';
        btnO.style.color = mode === 'origen' ? '#fff' : 'var(--text-muted)';
        btnO.style.borderColor = mode === 'origen' ? 'var(--accent-blue)' : 'rgba(99,102,241,0.4)';
    }
    // Show/hide sub-filters
    const origenSub = document.getElementById('origen-subfilter');
    const estudioSub = document.getElementById('estudio-subfilter');
    if (origenSub) origenSub.style.display = mode === 'origen' ? '' : 'none';
    if (estudioSub) estudioSub.style.display = mode === 'estudio' ? '' : 'none';
    _updateOrigenSubButtons();
    _updateEstudioSubButtons();
    renderCharts();
}

function setOrigenSubFilter(sub) {
    origenSubFilter = sub;
    _updateOrigenSubButtons();
    renderCharts();
}

function _updateOrigenSubButtons() {
    ['global','folio','caja'].forEach(k => {
        const btn = document.getElementById('origen-sub-' + k);
        if (btn) {
            const active = origenSubFilter === k;
            btn.style.background = active ? 'var(--accent-blue)' : 'transparent';
            btn.style.color = active ? '#fff' : 'var(--text-muted)';
            btn.style.borderColor = active ? 'var(--accent-blue)' : 'rgba(99,102,241,0.4)';
        }
    });
}

function setEstudioSubFilter(sub) {
    estudioSubFilter = sub;
    _updateEstudioSubButtons();
    renderCharts();
}

function _updateEstudioSubButtons() {
    ['global','pendiente','castigar'].forEach(k => {
        const btn = document.getElementById('estudio-sub-' + k);
        if (btn) {
            const active = estudioSubFilter === k;
            btn.style.background = active ? 'var(--accent-blue)' : 'transparent';
            btn.style.color = active ? '#fff' : 'var(--text-muted)';
            btn.style.borderColor = active ? 'var(--accent-blue)' : 'rgba(99,102,241,0.4)';
        }
    });
}

// =========================================================
// CT SCAN CARD
// =========================================================
const CT_SCAN_CATEGORIES = [
    { label: 'TC T\u00f3rax',   color: '#3b82f6', rx: /tomograf(?!.{0,20}angio).{0,25}t[o\u00f3]rax/i },
    { label: 'TC Abdomen',      color: '#f59e0b', rx: /tomograf.{0,25}abdomen/i },
    { label: 'TC Pelvis',       color: '#22c55e', rx: /tomograf.{0,25}pelvis/i },
    { label: 'Dosis Contraste', color: '#06b6d4', rx: /dosis.{0,15}contraste|contraste.{0,15}dosis/i },
    { label: 'Recist',          color: '#8b5cf6', rx: /recist/i },
];

function _normCtScan(desc) {
    return (desc || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function _getCtCategory(desc, origen) {
    // Requisito 1: ORIGEN debe ser CAJA
    if ((origen || '').toUpperCase() !== 'CAJA') return null;
    // Requisito 2: la prestación debe coincidir
    const d = _normCtScan(desc);
    for (const cat of CT_SCAN_CATEGORIES) if (cat.rx.test(d)) return cat.label;
    return null;
}

let _ctScanFilter = 'pendiente';  // default: solo pendientes
let _ctScanViewMode = 'budget';  // 'costo' | 'budget'
let _folioFilter = 'pendiente';
let _cajaFilter  = 'pendiente';
let _consolidadoFilter = 'pendiente';
let _origenStudyFilter = null;   // null = show all, string = selected study name
let USD_TO_CLP = parseFloat(localStorage.getItem('USD_TO_CLP')) || 858.45;
let _fxAutoFetched = false;
let _fxManualOverride = false;

async function _fetchLiveExchangeRate() {
    if (_fxAutoFetched || _fxManualOverride) return;
    try {
        const resp = await fetch('https://mindicador.cl/api/dolar');
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const json = await resp.json();
        const serie = json.serie;
        if (Array.isArray(serie) && serie.length) {
            const latest = serie[0].valor;
            if (latest && latest > 0) {
                USD_TO_CLP = latest;
                localStorage.setItem('USD_TO_CLP', latest.toString());
                _fxAutoFetched = true;
                const el = document.getElementById('exchange-rate');
                if (el) el.innerHTML = '<i class="fas fa-dollar-sign" style="margin-right:4px"></i>TC: $' + latest.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2});
                _syncConfigTcLabel();
                console.log('[FX] Tipo de cambio del día:', latest);
                if (typeof renderPagoSponsorView === 'function' && document.getElementById('pago-sponsor-section')?.style.display !== 'none') renderPagoSponsorView();
            }
        }
    } catch(e) {
        console.warn('[FX] No se pudo obtener tipo de cambio en línea:', e.message);
    }
}

function _getPagoSponsorAuthCurrency() {
    return String(PAGO_SPONSOR_AUTH?.pdfMeta?.currency || 'USD').trim().toUpperCase() || 'USD';
}

function _formatPagoSponsorFilenameAmount(amount, currency) {
    const numeric = Math.abs(Number(amount) || 0);
    const formatted = numeric.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const code = String(currency || 'CLP').trim().toUpperCase();
    if (code === 'USD' || code === 'EUR') return `${code}${formatted}`;
    return `$${formatted}`;
}

function _shouldConvertPagoSponsorToClp() {
    return _getPagoSponsorAuthCurrency() === 'USD';
}

function _convertPagoSponsorAmountToClp(amount) {
    const numeric = Number(amount || 0);
    if (!_shouldConvertPagoSponsorToClp()) return Math.round(numeric);
    return Math.round(numeric * USD_TO_CLP);
}

function _getPagoSponsorFxLabel() {
    return '$' + USD_TO_CLP.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function _toggleOrigenStudyFilter(studyName) {
    _origenStudyFilter = (_origenStudyFilter === studyName) ? null : studyName;
    renderFolioCajaCards();
    renderCtScanCard();
    _renderOrigenStudyFilterBadge();
}

function _renderOrigenStudyFilterBadge() {
    let badge = document.getElementById('origen-study-filter-badge');
    if (!_origenStudyFilter) {
        if (badge) badge.style.display = 'none';
        return;
    }
    if (!badge) {
        badge = document.createElement('div');
        badge.id = 'origen-study-filter-badge';
        badge.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 16px;margin-bottom:12px;border-radius:10px;background:rgba(59,130,246,0.12);border:1px solid rgba(59,130,246,0.3);font-size:12px;color:#93c5fd;';
        const section = document.getElementById('folio-caja-section');
        if (section) section.insertBefore(badge, section.firstChild);
    }
    badge.style.display = 'flex';
    badge.innerHTML = `<i class="fas fa-filter" style="color:#3b82f6;"></i>
        <span>Filtrando por: <strong>${_origenStudyFilter}</strong></span>
        <button onclick="_toggleOrigenStudyFilter(null)" style="margin-left:auto;background:rgba(239,68,68,0.15);border:none;border-radius:6px;color:#fca5a5;cursor:pointer;padding:3px 8px;font-size:10px;font-weight:600;">
            <i class="fas fa-times"></i> Quitar filtro
        </button>`;
}

// Update exchange rate chip on load
(function() {
    const el = document.getElementById('exchange-rate');
    if (el) el.innerHTML = '<i class="fas fa-dollar-sign" style="margin-right:4px"></i>TC: $' + USD_TO_CLP.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2});
    _syncConfigTcLabel();
})();

function editExchangeRate() {
    // Remove existing modal if any
    let old = document.getElementById('tc-modal-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.id = 'tc-modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;animation:fadeIn .2s ease;';

    const modal = document.createElement('div');
    modal.style.cssText = 'background:linear-gradient(135deg,#0f172a,#1e293b);border:1px solid rgba(6,182,212,.3);border-radius:16px;padding:28px 32px;min-width:340px;box-shadow:0 12px 48px rgba(0,0,0,.5);color:#e2e8f0;font-family:var(--font);';

    modal.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px;">
            <div style="width:36px;height:36px;border-radius:10px;background:rgba(251,191,36,.15);display:flex;align-items:center;justify-content:center;">
                <i class="fas fa-dollar-sign" style="color:#fbbf24;font-size:16px;"></i>
            </div>
            <div>
                <div style="font-size:15px;font-weight:700;color:#f1f5f9;">Tipo de Cambio</div>
                <div style="font-size:11px;color:#94a3b8;">USD &rarr; CLP</div>
            </div>
        </div>
        <div style="margin-bottom:18px;">
            <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:6px;">Valor actual</label>
            <input id="tc-input" type="text" value="${USD_TO_CLP.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2})}"
                style="width:100%;box-sizing:border-box;padding:10px 14px;font-size:18px;font-weight:700;color:#fbbf24;background:rgba(251,191,36,.08);
                border:1px solid rgba(251,191,36,.35);border-radius:10px;outline:none;font-family:var(--font);text-align:right;"
                onfocus="this.select()" />
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button id="tc-cancel" style="padding:8px 20px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:transparent;color:#94a3b8;cursor:pointer;font-size:12px;font-weight:600;transition:all .2s;"
                onmouseover="this.style.background='rgba(148,163,184,.1)'" onmouseout="this.style.background='transparent'">Cancelar</button>
            <button id="tc-save" style="padding:8px 24px;border-radius:8px;border:none;background:#fbbf24;color:#000;cursor:pointer;font-size:12px;font-weight:700;transition:all .2s;"
                onmouseover="this.style.background='#f59e0b'" onmouseout="this.style.background='#fbbf24'">Guardar</button>
        </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const inp = document.getElementById('tc-input');
    inp.focus();
    inp.select();

    function close() { overlay.remove(); }

    function save() {
        const raw = inp.value.trim();
        const val = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
        if (!val || val <= 0 || isNaN(val)) {
            inp.style.borderColor = '#ef4444';
            inp.style.background = 'rgba(239,68,68,.1)';
            setTimeout(() => { inp.style.borderColor = 'rgba(251,191,36,.35)'; inp.style.background = 'rgba(251,191,36,.08)'; }, 800);
            return;
        }
        USD_TO_CLP = val;
        localStorage.setItem('USD_TO_CLP', val.toString());
        _fxManualOverride = true;
        _fxAutoFetched = true;
        const el = document.getElementById('exchange-rate');
        if (el) el.innerHTML = '<i class="fas fa-dollar-sign" style="margin-right:4px"></i>TC: $' + val.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2});
        // Count how many USD-budget prestaciones exist so user gets feedback
        let usdCount = 0;
        if (DATA && DATA.studies) {
            DATA.studies.forEach(s => {
                (s.prestaciones || []).forEach(p => {
                    if (p.budget && (p.budget_currency || '').toUpperCase() === 'USD') usdCount++;
                });
            });
        }
        if (typeof renderCtScanCard === 'function') renderCtScanCard();
        if (typeof renderCharts === 'function') renderCharts();
        if (typeof renderPagoSponsorView === 'function' && document.getElementById('pago-sponsor-section')?.style.display !== 'none') renderPagoSponsorView();
        _syncConfigTcLabel();
        close();
        const msg = usdCount
            ? `TC actualizado a $${val.toLocaleString('es-CL',{minimumFractionDigits:2})} — ${usdCount} prestaciones USD recalculadas`
            : `TC actualizado a $${val.toLocaleString('es-CL',{minimumFractionDigits:2})} (sin prestaciones USD en los datos)`;
        if (typeof showUpdateMessage === 'function') showUpdateMessage(msg);
    }

    document.getElementById('tc-cancel').addEventListener('click', close);
    document.getElementById('tc-save').addEventListener('click', save);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') close(); });
}

function showPagoSponsorFxInfo() {
    _showInfoModal(
        'Tipo de Cambio y Envío',
        'Para Pago vs Contrato se usa el tipo de cambio diario <strong>USD a CLP</strong>.<br><br>'
        + 'La documentación debe enviarse <strong>antes de las 13:00 hrs</strong> a <strong>Soporte Facturación</strong>.<br><br>'
        + '<span style="font-size:11px;color:var(--text-secondary);">TC actual: ' + _getPagoSponsorFxLabel() + ' CLP por USD</span>',
        'fa-exchange-alt', '#f59e0b'
    );
}

function setCtScanFilter(mode, btn) {
    _ctScanFilter = mode;
    const cfgs = {
        pendiente: { id: 'ct-filter-pendiente', activeBg: 'var(--accent-yellow)',  activeBorder: 'var(--accent-yellow)',  activeColor: '#000' },
        cobrado:   { id: 'ct-filter-cobrado',   activeBg: 'var(--accent-green)',   activeBorder: 'var(--accent-green)',   activeColor: '#000' },
    };
    Object.entries(cfgs).forEach(([key, cfg]) => {
        const el = document.getElementById(cfg.id);
        if (!el) return;
        if (key === mode) {
            el.style.background   = cfg.activeBg;
            el.style.borderColor  = cfg.activeBorder;
            el.style.color        = cfg.activeColor;
            el.style.fontWeight   = '700';
        } else {
            el.style.background   = 'transparent';
            el.style.borderColor  = 'rgba(148,163,184,0.3)';
            el.style.color        = 'var(--text-muted)';
            el.style.fontWeight   = '600';
        }
    });
    renderCtScanCard();
}

function setCtScanViewMode(mode) {
    _ctScanViewMode = mode;
    ['costo','budget'].forEach(m => {
        const el = document.getElementById('ct-view-' + m);
        if (!el) return;
        if (m === mode) {
            el.style.background   = '#06b6d4';
            el.style.borderColor  = '#06b6d4';
            el.style.color        = '#000';
            el.style.fontWeight   = '700';
        } else {
            el.style.background   = 'transparent';
            el.style.borderColor  = 'rgba(148,163,184,0.3)';
            el.style.color        = 'var(--text-muted)';
            el.style.fontWeight   = '600';
        }
    });
    // Update title
    const titleEl = document.querySelector('#ct-scan-card .card-header h3');
    if (titleEl) {
        titleEl.innerHTML = '<i class="fas fa-x-ray" style="margin-right:8px;color:#06b6d4;"></i>CT SCAN';
    }
    renderCtScanCard();
}

let _ctScanChart = null;   // unused but kept for safety

// ---- FOLIO / CAJA filter helpers ----
function _setOrigenFilterButtons(prefix, mode) {
    const cfgs = {
        pendiente: { id: prefix + '-filter-pendiente', activeBg: 'var(--accent-yellow)',  activeBorder: 'var(--accent-yellow)',  activeColor: '#000' },
        cobrado:   { id: prefix + '-filter-cobrado',   activeBg: 'var(--accent-green)',   activeBorder: 'var(--accent-green)',   activeColor: '#000' },
    };
    Object.entries(cfgs).forEach(([key, cfg]) => {
        const el = document.getElementById(cfg.id);
        if (!el) return;
        if (key === mode) {
            el.style.background   = cfg.activeBg;
            el.style.borderColor  = cfg.activeBorder;
            el.style.color        = cfg.activeColor;
            el.style.fontWeight   = '700';
        } else {
            el.style.background   = 'transparent';
            el.style.borderColor  = 'rgba(148,163,184,0.3)';
            el.style.color        = 'var(--text-muted)';
            el.style.fontWeight   = '600';
        }
    });
}
function setFolioFilter(mode) { _folioFilter = mode; _setOrigenFilterButtons('folio', mode); renderFolioCajaCards(); }
function setCajaFilter(mode)  { _cajaFilter  = mode; _setOrigenFilterButtons('caja',  mode); renderFolioCajaCards(); }
function setConsolidadoFilter(mode) { _consolidadoFilter = mode; _setOrigenFilterButtons('consolidado', mode); renderFolioCajaCards(); }

// ---- Styled XLSX helper ----
function _styleWorksheet(ws, numColIndices, totalRowIdx) {
    const range = XLSX.utils.decode_range(ws['!ref']);
    const noBorder = {};
    const hdrStyle = {
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E3A5F' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: false },
        border: noBorder,
    };
    const evenStyle = {
        font: { name: 'Calibri', sz: 10, color: { rgb: '1A1A2E' } },
        fill: { fgColor: { rgb: 'FFFFFF' } },
        alignment: { vertical: 'center' },
        border: noBorder,
    };
    const oddStyle = {
        font: { name: 'Calibri', sz: 10, color: { rgb: '1A1A2E' } },
        fill: { fgColor: { rgb: 'EDF2F7' } },
        alignment: { vertical: 'center' },
        border: noBorder,
    };
    const totalStyleBlue = {
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E3A5F' } },
        alignment: { vertical: 'center' },
        border: noBorder,
    };
    const totalStyleWhite = {
        font: { name: 'Calibri', sz: 11, bold: false, color: { rgb: '1A1A2E' } },
        fill: { fgColor: { rgb: 'FFFFFF' } },
        alignment: { vertical: 'center' },
        border: noBorder,
    };
    const numFmt = '#,##0';
    // Determine which columns in the total row should be blue (label + value cols)
    // We find last non-numeric col before the first numeric col as the "label" col
    const totalLabelCols = new Set();
    const totalValueCols = new Set(numColIndices || []);
    // Find the column that contains "TOTAL" or "Total general" text in that row
    if (totalRowIdx != null) {
        for (let C = range.s.c; C <= range.e.c; C++) {
            const addr = XLSX.utils.encode_cell({ r: totalRowIdx, c: C });
            const cell = ws[addr];
            if (cell && cell.v && /total/i.test(String(cell.v))) {
                totalLabelCols.add(C);
            }
        }
    }
    for (let C = range.s.c; C <= range.e.c; C++) {
        for (let R = range.s.r; R <= range.e.r; R++) {
            const addr = XLSX.utils.encode_cell({ r: R, c: C });
            const cell = ws[addr];
            if (!cell) continue;
            const isNum = numColIndices && numColIndices.includes(C);
            if (R === 0) {
                cell.s = { ...hdrStyle };
            } else if (totalRowIdx != null && R === totalRowIdx) {
                const isBlue = totalLabelCols.has(C) || totalValueCols.has(C);
                if (isBlue) {
                    cell.s = { ...totalStyleBlue, alignment: { ...totalStyleBlue.alignment, horizontal: isNum ? 'right' : 'left' } };
                } else {
                    cell.s = { ...totalStyleWhite, alignment: { ...totalStyleWhite.alignment, horizontal: 'left' } };
                }
                if (isNum) cell.z = numFmt;
            } else {
                const base = (R % 2 === 0) ? oddStyle : evenStyle;
                cell.s = { ...base, alignment: { ...base.alignment, horizontal: isNum ? 'right' : 'left' } };
                if (isNum) cell.z = numFmt;
            }
        }
    }
    // Autofilter on header row (except if there's a total row that's the last)
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 0, c: range.e.c } }) };
}

function _applyProfessionalInvoiceSummary(ws, summaryRows) {
    if (!ws || !Array.isArray(summaryRows) || !summaryRows.length) return;
    const WHITE = 'FFFFFF';
    const NAVY = '1E3A5F';
    const GREEN = '166534';
    const RED = 'B91C1C';
    const numFmt = '#,##0.00';
    summaryRows.forEach(cfg => {
        const labelRef = XLSX.utils.encode_cell({ r: cfg.rowIdx, c: cfg.labelCol });
        const valueRef = XLSX.utils.encode_cell({ r: cfg.rowIdx, c: cfg.valueCol });
        if (!ws[labelRef]) ws[labelRef] = { v: '', t: 's' };
        if (!ws[valueRef]) ws[valueRef] = { v: '', t: 's' };
        if (cfg.kind === 'total') {
            const totalStyle = {
                font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: WHITE } },
                fill: { fgColor: { rgb: NAVY } },
                alignment: { vertical: 'center' },
            };
            ws[labelRef].s = { ...totalStyle, alignment: { ...totalStyle.alignment, horizontal: 'right' } };
            ws[valueRef].s = { ...totalStyle, alignment: { ...totalStyle.alignment, horizontal: 'right' } };
            ws[valueRef].z = numFmt;
            return;
        }
        if (cfg.kind === 'retention') {
            const retStyle = {
                font: { name: 'Calibri', sz: 10, italic: true, color: { rgb: RED } },
                fill: { fgColor: { rgb: WHITE } },
                alignment: { horizontal: 'right', vertical: 'center' },
            };
            ws[labelRef].s = retStyle;
            ws[valueRef].s = retStyle;
            ws[valueRef].z = numFmt;
            return;
        }
        if (cfg.kind === 'invoice-total') {
            const invoiceStyle = {
                font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: WHITE } },
                fill: { fgColor: { rgb: GREEN } },
                alignment: { vertical: 'center' },
                border: { top: { style: 'double', color: { rgb: '000000' } } },
            };
            ws[labelRef].s = { ...invoiceStyle, alignment: { ...invoiceStyle.alignment, horizontal: 'right' } };
            ws[valueRef].s = { ...invoiceStyle, alignment: { ...invoiceStyle.alignment, horizontal: 'right' } };
            ws[valueRef].z = numFmt;
        }
    });
}

function downloadCtScanCSV() {
    // Collect raw CT SCAN prestaciones matching current filter
    function passesFilter(p) {
        const resumen = (p.resumen || 'Pendiente').toLowerCase();
        if (_ctScanFilter === 'cobrado') return resumen === 'cobrado';
        return resumen === 'pendiente';
    }
    const rows = [];
    DATA.studies.forEach(s => {
        s.prestaciones.filter(p => isInYearRange(p) && passesFilter(p)).forEach(p => {
            const cat = _getCtCategory(p.desc, p.origen);
            if (!cat) return;
            const y = getPrestacionYear(p);
            rows.push({
                Estudio: s.name,
                Fecha: p.date || '',
                '#SCREENING': p.screening || '',
                PEDIDO_SAP: p.pedido_sap || '',
                Descripcion: (p.desc || '').replace(/[\r\n]+/g, ' '),
                CT_SCAN: cat,
                Año: y || '',
                Origen: p.origen || '',
                Status_Fac: p.status_fac || '',
                Resumen: p.resumen || '',
                Neto: p.amount || 0,
                Total: (p.total != null ? p.total : p.amount) || 0,
                BUDGET: p.budget || '',
                MONEDA_BUDGET: p.budget_currency || '',
                BUDGET_CLP: p.budget ? ((p.budget_currency || '').toUpperCase() === 'USD' ? Math.round(p.budget * USD_TO_CLP) : p.budget) : '',
            });
        });
    });
    if (!rows.length) { alert('No hay datos para descargar.'); return; }

    const wb = XLSX.utils.book_new();

    // Sheet 1: Detalle CT SCAN
    const ws1 = XLSX.utils.json_to_sheet(rows);
    ws1['!cols'] = [
        { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 30 },
        { wch: 18 }, { wch: 6 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
        { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 14 },
    ];
    _styleWorksheet(ws1, [10, 11, 12, 14], null); // Neto=10, Total=11, BUDGET=12, BUDGET_CLP=14
    XLSX.utils.book_append_sheet(wb, ws1, 'CT SCAN');

    // Sheet 2: Tabla dinámica Screening / Budget
    const pivotMap = {};
    rows.forEach(r => {
        const scr = r['#SCREENING'];
        if (!scr) return;
        const bv = typeof r.BUDGET_CLP === 'number' ? r.BUDGET_CLP : (typeof r.BUDGET === 'number' ? r.BUDGET : 0);
        pivotMap[scr] = (pivotMap[scr] || 0) + bv;
    });
    const pivotRows = Object.entries(pivotMap).map(([k, v]) => ({ SCREENING: k, BUDGET: v }));
    pivotRows.sort((a, b) => String(a.SCREENING).localeCompare(String(b.SCREENING)));
    const pivotTotal = pivotRows.reduce((s, r) => s + r.BUDGET, 0);
    pivotRows.push({ SCREENING: 'Total general', BUDGET: pivotTotal });
    const ws2 = XLSX.utils.json_to_sheet(pivotRows);
    ws2['!cols'] = [{ wch: 18 }, { wch: 20 }];
    _styleWorksheet(ws2, [1], pivotRows.length); // BUDGET col=1, total is last data row
    XLSX.utils.book_append_sheet(wb, ws2, 'Resumen Screening');

    const fileName = `CT_SCAN_${_ctScanFilter}_${new Date().toISOString().slice(0,10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

// =========================================================
// FOLIO / CAJA CARDS
// =========================================================
function renderFolioCajaCards() {
    _renderConsolidadoTable(_consolidadoFilter, 'consolidadoTableChart', 'consolidado-subtitle');
    _renderOrigenTable('FOLIO', _folioFilter, 'folioTableChart', 'folio-subtitle', '#a78bfa', 'fa-file-invoice');
    _renderOrigenTable('CAJA',  _cajaFilter,  'cajaTableChart',  'caja-subtitle',  '#f472b6', 'fa-cash-register');
}

// =========================================================
// CONSOLIDADO TABLE  (FOLIO + CAJA fusionados)
// =========================================================
function _renderConsolidadoTable(filterMode, containerId, subtitleId) {
    const ACCENT = '#f59e0b';
    const FOLIO_COLOR = '#a78bfa';
    const CAJA_COLOR  = '#f472b6';
    const el = document.getElementById(containerId);
    if (!el) return;

    // Collect rows for both orígenes
    const folioRows = _collectOrigenSourceRows('FOLIO', filterMode);
    const cajaRows  = _collectOrigenSourceRows('CAJA',  filterMode);
    const totalRows = folioRows.length + cajaRows.length;

    const subtitleEl = document.getElementById(subtitleId);
    if (subtitleEl) {
        const fCount = folioRows.length, cCount = cajaRows.length;
        subtitleEl.innerHTML = totalRows
            ? `${totalRows.toLocaleString('es-CL')} prestaciones `
              + `<span style="color:${FOLIO_COLOR};font-weight:600;">(${fCount.toLocaleString('es-CL')} Folio</span>`
              + ` + <span style="color:${CAJA_COLOR};font-weight:600;">${cCount.toLocaleString('es-CL')} Caja)</span>`
            : '';
    }

    if (!totalRows) {
        el.innerHTML = `<div style="text-align:center;padding:40px 20px;color:var(--text-muted);">
            <i class="fas fa-layer-group" style="font-size:28px;color:${ACCENT};opacity:.3;margin-bottom:12px;display:block;"></i>
            <span style="font-size:12px;">Sin prestaciones consolidadas en el rango seleccionado</span></div>`;
        return;
    }

    // Build combined maps: studyName → year → { folio, caja, total }
    const studyYearFolio = {};
    const studyYearCaja  = {};
    const allYears = new Set();

    function _addRows(rows, map) {
        rows.forEach(item => {
            const y = item.year;
            if (!y) return;
            allYears.add(y);
            if (!map[item.studyName]) map[item.studyName] = {};
            map[item.studyName][y] = (map[item.studyName][y] || 0) + (item.total || 0);
        });
    }
    _addRows(folioRows, studyYearFolio);
    _addRows(cajaRows,  studyYearCaja);

    const range = getYearRange();
    for (let y = range.from; y <= range.to; y++) allYears.add(y);
    const years = [...allYears].sort((a, b) => a - b);

    const allStudies = new Set([...Object.keys(studyYearFolio), ...Object.keys(studyYearCaja)]);
    const studyTotal = {};
    allStudies.forEach(name => {
        const sumF = Object.values(studyYearFolio[name] || {}).reduce((s, v) => s + v, 0);
        const sumC = Object.values(studyYearCaja[name]  || {}).reduce((s, v) => s + v, 0);
        studyTotal[name] = sumF + sumC;
    });
    let studyNames = [...allStudies].sort((a, b) => (studyTotal[b] || 0) - (studyTotal[a] || 0));
    if (_origenStudyFilter) studyNames = studyNames.filter(n => n === _origenStudyFilter);

    const yearGrand = {};
    years.forEach(y => {
        yearGrand[y] = studyNames.reduce((s, n) => s + (studyYearFolio[n]?.[y] || 0) + (studyYearCaja[n]?.[y] || 0), 0);
    });
    const grandTotal = Object.values(yearGrand).reduce((a, b) => a + b, 0);

    const allCellTotals = studyNames.map(n =>
        years.map(y => (studyYearFolio[n]?.[y] || 0) + (studyYearCaja[n]?.[y] || 0)));
    const maxCell = Math.max(1, ...allCellTotals.flat());
    const isLight = document.body.classList.contains('light-theme');

    function heatBg(val) {
        if (!val) return 'transparent';
        const t = Math.pow(val / maxCell, 0.5);
        return `rgba(${_hexToRgb(ACCENT)},${((isLight ? 0.28 : 0.38) * t).toFixed(2)})`;
    }

    // Tooltip: breakdown FOLIO vs CAJA for a cell
    function cellTooltipHTML(name, y) {
        const fVal = studyYearFolio[name]?.[y] || 0;
        const cVal = studyYearCaja[name]?.[y]  || 0;
        const total = fVal + cVal;
        if (!total) return '';
        const fPct = Math.round((fVal / total) * 100);
        const cPct = 100 - fPct;
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">
            <i class="fas fa-layer-group" style="color:${ACCENT};"></i> ${name} &middot; ${y}</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:6px;">`;
        // FOLIO row
        html += `<div>`
            + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
            + `<span style="display:flex;align-items:center;gap:5px;">`
            + `<span style="width:8px;height:8px;border-radius:50%;background:${FOLIO_COLOR};display:inline-block;"></span>`
            + `<span style="font-size:10px;color:rgba(255,255,255,.8);">FOLIO</span></span>`
            + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(fVal)}</span></div>`
            + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
            + `<div style="height:100%;width:${fPct}%;background:${FOLIO_COLOR};border-radius:2px;"></div></div>`
            + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${fPct}% del total</div></div>`;
        // CAJA row
        html += `<div>`
            + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
            + `<span style="display:flex;align-items:center;gap:5px;">`
            + `<span style="width:8px;height:8px;border-radius:50%;background:${CAJA_COLOR};display:inline-block;"></span>`
            + `<span style="font-size:10px;color:rgba(255,255,255,.8);">CAJA</span></span>`
            + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(cVal)}</span></div>`
            + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
            + `<div style="height:100%;width:${cPct}%;background:${CAJA_COLOR};border-radius:2px;"></div></div>`
            + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cPct}% del total</div></div>`;
        html += `</div>`;
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
            + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total</span>`
            + `<span style="font-size:12px;font-weight:700;color:${ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function rowTotalTooltipHTML(name) {
        const fVal = Object.values(studyYearFolio[name] || {}).reduce((s, v) => s + v, 0);
        const cVal = Object.values(studyYearCaja[name]  || {}).reduce((s, v) => s + v, 0);
        const total = fVal + cVal;
        if (!total) return '';
        const fPct = Math.round((fVal / total) * 100);
        const cPct = 100 - fPct;
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">
            <i class="fas fa-layer-group" style="color:${ACCENT};"></i> ${name} &middot; Total</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:6px;">`;
        [['FOLIO', FOLIO_COLOR, fVal, fPct], ['CAJA', CAJA_COLOR, cVal, cPct]].forEach(([lbl, col, val, pct]) => {
            html += `<div>`
                + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${col};display:inline-block;"></span>`
                + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${lbl}</span></span>`
                + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(val)}</span></div>`
                + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                + `<div style="height:100%;width:${pct}%;background:${col};border-radius:2px;"></div></div>`
                + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${pct}% del total</div></div>`;
        });
        html += `</div><div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
            + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total</span>`
            + `<span style="font-size:12px;font-weight:700;color:${ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function yearTotalTooltipHTML(y) {
        const fVal = studyNames.reduce((s, n) => s + (studyYearFolio[n]?.[y] || 0), 0);
        const cVal = studyNames.reduce((s, n) => s + (studyYearCaja[n]?.[y]  || 0), 0);
        const total = fVal + cVal;
        if (!total) return '';
        const fPct = Math.round((fVal / total) * 100);
        const cPct = 100 - fPct;
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;">Año ${y} — Todos los estudios</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:6px;">`;
        [['FOLIO', FOLIO_COLOR, fVal, fPct], ['CAJA', CAJA_COLOR, cVal, cPct]].forEach(([lbl, col, val, pct]) => {
            html += `<div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${col};display:inline-block;"></span>`
                + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${lbl}</span></span>`
                + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(val)}</span></div>`
                + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                + `<div style="height:100%;width:${pct}%;background:${col};border-radius:2px;"></div></div></div>`;
        });
        html += `</div><div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
            + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total ${y}</span>`
            + `<span style="font-size:12px;font-weight:700;color:${ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function grandTotalTooltipHTML() {
        const fVal = folioRows.reduce((s, r) => s + r.total, 0);
        const cVal = cajaRows.reduce((s, r) => s + r.total, 0);
        const total = fVal + cVal;
        if (!total) return '';
        const fPct = Math.round((fVal / total) * 100);
        const cPct = 100 - fPct;
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;">TOTAL CONSOLIDADO</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:6px;">`;
        [['FOLIO', FOLIO_COLOR, fVal, fPct], ['CAJA', CAJA_COLOR, cVal, cPct]].forEach(([lbl, col, val, pct]) => {
            html += `<div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${col};display:inline-block;"></span>`
                + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${lbl}</span></span>`
                + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(val)}</span></div>`
                + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                + `<div style="height:100%;width:${pct}%;background:${col};border-radius:2px;"></div></div></div>`;
        });
        html += `</div><div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
            + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Grand Total</span>`
            + `<span style="font-size:12px;font-weight:700;color:${ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    // Build the table
    const thBase  = `padding:8px 12px;border-right:1px solid var(--border);border-bottom:2px solid var(--border);
        font-size:11px;font-weight:600;color:var(--text-muted);text-align:right;white-space:nowrap;background:var(--card-bg);`;
    const tdBase  = `padding:7px 12px;border-right:1px solid var(--border);border-bottom:1px solid rgba(255,255,255,.04);
        text-align:right;font-size:11px;transition:background .15s;`;
    const footTd  = `padding:8px 12px;border-top:2px solid var(--border);border-right:1px solid var(--border);
        font-weight:700;font-size:11px;text-align:right;background:var(--card-bg);color:${ACCENT};`;

    let html = `<table style="width:100%;border-collapse:collapse;min-width:600px;"><thead><tr>`;
    html += `<th style="${thBase}text-align:left;position:sticky;left:0;background:var(--card-bg);z-index:2;">ESTUDIO / PROTOCOLO</th>`;
    years.forEach(y => { html += `<th style="${thBase}">${y}</th>`; });
    html += `<th style="${thBase}color:${ACCENT};">TOTAL</th>`;
    html += `</tr></thead><tbody>`;

    studyNames.forEach((name, ni) => {
        const rowBg = ni % 2 === 0 ? 'transparent' : 'rgba(255,255,255,.015)';
        const tdNameStyle = `padding:7px 12px;
            border-bottom:1px solid rgba(255,255,255,.04);
            border-right:1px solid var(--border);white-space:nowrap;font-weight:500;
            color:var(--text-primary);font-size:11px;background:${rowBg};
            position:sticky;left:0;cursor:pointer;`;
        html += `<tr>`;
        html += `<td style="${tdNameStyle}" onclick="_toggleOrigenStudyFilter('${name.replace(/'/g, "\\'")}')" title="Clic para filtrar por ${name}">${name}</td>`;
        years.forEach(y => {
            const val = (studyYearFolio[name]?.[y] || 0) + (studyYearCaja[name]?.[y] || 0);
            const bg = heatBg(val);
            const color = val ? 'var(--text-primary)' : 'var(--text-muted)';
            const dataAttr = val ? `data-con-study="${name}" data-con-year="${y}" class="con-clickable"` : '';
            html += `<td ${dataAttr} style="${tdBase}color:${color};background:${bg};cursor:${val ? 'pointer' : 'default'};">`
                + (val ? formatMoney(val) : '—') + `</td>`;
        });
        const rt = studyTotal[name] || 0;
        html += `<td data-con-study="${name}" data-con-rowtotal="1" class="con-clickable" style="${tdBase}font-weight:700;color:${ACCENT};background:${rowBg};cursor:pointer;">${formatMoney(rt)}</td>`;
        html += `</tr>`;
    });

    // Footer
    html += `<tr>`;
    html += `<td style="${footTd}text-align:left;position:sticky;left:0;">TOTAL</td>`;
    years.forEach(y => {
        html += `<td data-con-yeartotal="${y}" class="con-clickable" style="${footTd}cursor:pointer;" title="Clic: exportar año ${y}">${formatMoney(yearGrand[y])}</td>`;
    });
    html += `<td data-con-grandtotal="1" class="con-clickable" style="${footTd}font-size:13px;cursor:pointer;" title="Clic: exportar todo">${formatMoney(grandTotal)}</td>`;
    html += `</tr></tbody></table>`;

    el.innerHTML = html;

    // Tooltip
    const tipId = 'oc-tooltip-consolidado';
    let _tip = document.getElementById(tipId);
    if (!_tip) {
        _tip = document.createElement('div');
        _tip.id = tipId;
        _tip.style.cssText = `position:fixed;z-index:9999;pointer-events:none;opacity:0;
            transition:opacity .18s ease,transform .18s ease;transform:translateY(6px);
            background:linear-gradient(135deg,rgba(15,23,42,.97),rgba(30,41,59,.97));
            backdrop-filter:blur(12px);border:1px solid ${ACCENT}40;
            border-radius:12px;padding:14px 16px;min-width:220px;max-width:320px;
            box-shadow:0 8px 32px rgba(0,0,0,.45),0 0 0 1px ${ACCENT}20;`;
        document.body.appendChild(_tip);
    }
    function _showTip(content, td) {
        if (!content) return;
        _tip.innerHTML = content;
        _tip.style.opacity = '1'; _tip.style.transform = 'translateY(0)';
        const r = td.getBoundingClientRect();
        let l = r.left + r.width / 2 - 150, t = r.top - _tip.offsetHeight - 10;
        if (t < 8) t = r.bottom + 10;
        if (l < 8) l = 8;
        if (l + 320 > window.innerWidth) l = window.innerWidth - 330;
        _tip.style.left = l + 'px'; _tip.style.top = t + 'px';
    }
    function _hideTip() { _tip.style.opacity = '0'; _tip.style.transform = 'translateY(6px)'; }

    el.querySelectorAll('td[data-con-study][data-con-year]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showTip(cellTooltipHTML(this.dataset.conStudy, parseInt(this.dataset.conYear)), this); });
        td.addEventListener('mouseleave', _hideTip);
        td.addEventListener('click', function() {
            const study = this.dataset.conStudy, year = parseInt(this.dataset.conYear);
            _consolidadoExport(study, year);
        });
    });
    el.querySelectorAll('td[data-con-rowtotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showTip(rowTotalTooltipHTML(this.dataset.conStudy), this); });
        td.addEventListener('mouseleave', _hideTip);
        td.addEventListener('click', function() { _consolidadoExport(this.dataset.conStudy, null); });
    });
    el.querySelectorAll('td[data-con-yeartotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showTip(yearTotalTooltipHTML(parseInt(this.dataset.conYeartotal)), this); });
        td.addEventListener('mouseleave', _hideTip);
        td.addEventListener('click', function() { _consolidadoExportYear(parseInt(this.dataset.conYeartotal)); });
    });
    el.querySelectorAll('td[data-con-grandtotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showTip(grandTotalTooltipHTML(), this); });
        td.addEventListener('mouseleave', _hideTip);
        td.addEventListener('click', downloadConsolidadoXLSX);
    });
    el.querySelectorAll('.con-clickable').forEach(td => {
        td.addEventListener('mouseenter', function() { this.style.textDecoration = 'underline'; });
        td.addEventListener('mouseleave', function() { this.style.textDecoration = 'none'; });
    });
}

function _consolidadoExport(studyName, yearFilter) {
    const fRows = _collectOrigenSourceRows('FOLIO', _consolidadoFilter, { studyName, year: yearFilter });
    const cRows = _collectOrigenSourceRows('CAJA',  _consolidadoFilter, { studyName, year: yearFilter });
    const allRows = [...fRows, ...cRows];
    if (!allRows.length) { alert('No hay datos para exportar.'); return; }
    const rows = _buildOrigenDownloadRows(allRows);
    const total = allRows.reduce((s, r) => s + r.total, 0);
    const yearTag = yearFilter != null ? `_${yearFilter}` : '';
    const summary = [{ Estudio: studyName || 'TODOS', FOLIO: fRows.reduce((s, r) => s + r.total, 0),
        CAJA: cRows.reduce((s, r) => s + r.total, 0), Total: total, Estado: _consolidadoFilter }];
    _downloadOrigenWorkbook(`CONSOLIDADO_${studyName || 'TODOS'}${yearTag}_${_consolidadoFilter}.xlsx`,
        rows, summary, 'SICI', 'Resumen');
}

function _consolidadoExportYear(year) {
    const fRows = _collectOrigenSourceRows('FOLIO', _consolidadoFilter, { year });
    const cRows = _collectOrigenSourceRows('CAJA',  _consolidadoFilter, { year });
    const allRows = [...fRows, ...cRows];
    if (!allRows.length) { alert('No hay datos para exportar.'); return; }
    const rows = _buildOrigenDownloadRows(allRows);
    const total = allRows.reduce((s, r) => s + r.total, 0);
    const summary = [{ Año: year, FOLIO: fRows.reduce((s, r) => s + r.total, 0),
        CAJA: cRows.reduce((s, r) => s + r.total, 0), Total: total, Estado: _consolidadoFilter }];
    _downloadOrigenWorkbook(`CONSOLIDADO_${year}_${_consolidadoFilter}.xlsx`, rows, summary, 'SICI', 'Resumen');
}

function downloadConsolidadoXLSX() {
    const fRows = _collectOrigenSourceRows('FOLIO', _consolidadoFilter);
    const cRows = _collectOrigenSourceRows('CAJA',  _consolidadoFilter);
    const allRows = [...fRows, ...cRows];
    if (!allRows.length) { alert('No hay datos para descargar.'); return; }
    const rows = _buildOrigenDownloadRows(allRows);

    // Build pivot by study + origin
    const studyMap = {};
    const allY = new Set();
    allRows.forEach(r => {
        if (!studyMap[r.studyName]) studyMap[r.studyName] = { FOLIO: {}, CAJA: {} };
        const bucket = r.origen === 'CAJA' ? studyMap[r.studyName].CAJA : studyMap[r.studyName].FOLIO;
        bucket[r.year] = (bucket[r.year] || 0) + r.total;
        if (r.year) allY.add(r.year);
    });
    const yrs = [...allY].sort();
    const pivotRows = Object.keys(studyMap).sort().flatMap(name => {
        const fRow = { Estudio: name, Origen: 'FOLIO' };
        const cRow = { Estudio: name, Origen: 'CAJA'  };
        let fT = 0, cT = 0;
        yrs.forEach(y => {
            fRow[String(y)] = studyMap[name].FOLIO[y] || 0; fT += fRow[String(y)];
            cRow[String(y)] = studyMap[name].CAJA[y]  || 0; cT += cRow[String(y)];
        });
        fRow.Total = fT; cRow.Total = cT;
        return [fRow, cRow];
    });
    const grandRow = { Estudio: 'TOTAL', Origen: '' };
    let gt = 0;
    yrs.forEach(y => {
        const v = pivotRows.reduce((s, r) => s + (r[String(y)] || 0), 0);
        grandRow[String(y)] = v; gt += v;
    });
    grandRow.Total = gt;
    pivotRows.push(grandRow);

    _downloadOrigenWorkbook(`CONSOLIDADO_${_consolidadoFilter}_${new Date().toISOString().slice(0,10)}.xlsx`,
        rows, pivotRows, 'SICI', 'Resumen');
}

function _detectOrigenSiciKeys(rows) {
    const firstRow = rows[0] || {};
    const allKeys = Object.keys(firstRow);
    return {
        resumen: allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN',
        total: allKeys.find(k => k.toUpperCase() === 'TOTAL') || 'TOTAL',
        neto: allKeys.find(k => k.toUpperCase() === 'NETO') || 'NETO',
        desc: allKeys.find(k => /^prestaci[oó]n$/i.test(k) || /^descripci[oó]n$/i.test(k))
            || allKeys.find(k => /^glosa/i.test(k)) || allKeys.find(k => /^desc/i.test(k)) || null,
        date: allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k)) || allKeys.find(k => /^fecha/i.test(k)) || null,
        year: allKeys.find(k => /^a[nñ]o$/i.test(k) || /^year$/i.test(k)) || null,
        estudio: allKeys.find(k => k.toUpperCase() === 'ESTUDIO') || allKeys.find(k => /^convenio/i.test(k)) || null,
        convenio: allKeys.find(k => /^convenio/i.test(k)) || null,
        origen: allKeys.find(k => k.toUpperCase() === 'ORIGEN') || null,
        folio: allKeys.find(k => /^folio$/i.test(k) || /n[°º]?\s*folio/i.test(k)) || null,
        pedido: allKeys.find(k => k.toUpperCase() === 'PEDIDO_SAP') || null,
        statusFac: allKeys.find(k => k.toUpperCase() === 'STATUS_FAC') || null,
        screening: allKeys.find(k => /screening/i.test(k)) || null,
        rut: allKeys.find(k => /^rut[_\s]?paciente$/i.test(k)) || allKeys.find(k => /^rut$/i.test(k)) || null,
        paciente: allKeys.find(k => /^paciente$/i.test(k) || /^nombre.*paciente$/i.test(k) || /^nombre$/i.test(k)) || null,
        tipoPrestacion: allKeys.find(k => /^tipo[_\s]?prestaci[oó]n$/i.test(k) || /^tipo[_\s]?prestacion$/i.test(k)) || null,
        transaccion: allKeys.find(k => /^transacci[oó]n$/i.test(k) || /^transaccion$/i.test(k)) || null,
    };
}

function _extractOrigenYear(row, keys) {
    const raw = keys.year ? row[keys.year] : (keys.date ? row[keys.date] : null);
    if (raw == null || raw === '') return null;
    if (typeof raw === 'number' && raw > 1900 && raw < 2200) return Math.trunc(raw);
    const s = String(raw).trim();
    const m1 = s.match(/^(\d{4})-/);
    if (m1) return parseInt(m1[1], 10);
    const m2 = s.match(/\b(20\d{2})\b/);
    return m2 ? parseInt(m2[1], 10) : null;
}

function _parseOrigenAmount(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (value == null) return 0;
    const raw = String(value).trim();
    if (!raw) return 0;
    const direct = Number(raw);
    if (Number.isFinite(direct)) return direct;
    const cleaned = raw
        .replace(/\s+/g, '')
        .replace(/[^\d,.-]/g, '')
        .replace(/\.(?=\d{3}(\D|$))/g, '')
        .replace(',', '.');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
}

function _matchOrigenStudyName(rawStudy) {
    const source = String(rawStudy || '').trim();
    if (!source) return 'Sin Estudio';
    const norm = _normStudy(source);
    const studies = Array.isArray(DATA?.studies) ? DATA.studies : [];
    const exact = studies.find(s => _normStudy(s.name) === norm);
    if (exact) return exact.name;
    const fuzzy = studies.find(s => {
        const sn = _normStudy(s.name);
        return norm.includes(sn) || sn.includes(norm);
    });
    return fuzzy ? fuzzy.name : source;
}

function _collectOrigenSourceRows(origenLabel, filterMode, options = {}) {
    const exactStudy = options.studyName ? _matchOrigenStudyName(options.studyName) : null;
    const exactYear = Number.isFinite(options.year) ? options.year : null;
    const yearRange = getYearRange();
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    const primaryPatientMap = (typeof _buildPrimaryPatientMap === 'function' && PATIENTS?.length)
        ? _buildPrimaryPatientMap(PATIENTS) : new Map();
    const studyRutCache = new Map();
    const _getActiveStudyRuts = (studyName) => {
        const key = _normStudy(studyName);
        if (!key) return new Set();
        if (!studyRutCache.has(key)) {
            const ruts = new Set();
            getStudyPatients(studyName).forEach(p => {
                const rut = (p.rut || '').trim();
                if (!rut) return;
                const primary = primaryPatientMap.get(rut);
                const primaryStudy = primary?.protocolo || '';
                if (primaryStudy && studyMatchesProtocolo(studyName, primaryStudy)) ruts.add(rut);
            });
            studyRutCache.set(key, ruts);
        }
        return studyRutCache.get(key);
    };

    if (siciRows.length) {
        const keys = _detectOrigenSiciKeys(siciRows);
        const filtered = [];
        siciRows.forEach(row => {
            const resumen = String(row[keys.resumen] || '').trim();
            if (filterMode === 'cobrado') {
                if (resumen !== 'Cobrado') return;
            } else {
                if (resumen !== 'Pendiente') return;
            }
            const origen = String(keys.origen ? row[keys.origen] : 'FOLIO').trim().toUpperCase() || 'FOLIO';
            if (origen !== origenLabel) return;
            const year = _extractOrigenYear(row, keys);
            if (year != null && (year < yearRange.from || year > yearRange.to)) return;
            if (exactYear != null && year !== exactYear) return;
            const rut = keys.rut ? normalizeRut(row[keys.rut]) : '';
            const primaryPatient = rut ? (primaryPatientMap.get(rut) || null) : null;
            const studyName = _matchOrigenStudyName(primaryPatient?.protocolo || (keys.estudio ? row[keys.estudio] : ''));
            if (exactStudy && _normStudy(studyName) !== _normStudy(exactStudy)) return;
            const activeStudyRuts = _getActiveStudyRuts(studyName);
            if (activeStudyRuts.size && (!rut || !activeStudyRuts.has(rut))) return;
            const total = _parseOrigenAmount(row[keys.total]);
            const normalizedRaw = { ...row };
            if (primaryPatient?.protocolo) {
                if (keys.estudio) normalizedRaw[keys.estudio] = studyName;
                if (keys.convenio) normalizedRaw[keys.convenio] = studyName;
            }
            if (primaryPatient?.screening && keys.screening) normalizedRaw[keys.screening] = primaryPatient.screening;
            if (primaryPatient?.nombre && keys.paciente) normalizedRaw[keys.paciente] = primaryPatient.nombre;
            filtered.push({
                raw: normalizedRaw,
                studyName,
                year,
                total,
                neto: _parseOrigenAmount(row[keys.neto]),
                origen,
                resumen,
                desc: keys.desc ? String(row[keys.desc] || '').trim() : '',
                date: keys.date ? String(row[keys.date] || '').trim() : '',
                screening: primaryPatient?.screening || (keys.screening ? String(row[keys.screening] || '').trim() : ''),
                rut,
                paciente: primaryPatient?.nombre || (keys.paciente ? String(row[keys.paciente] || '').trim() : ''),
                tipo_prestacion: keys.tipoPrestacion ? String(row[keys.tipoPrestacion] || '').trim() : '',
                pedido_sap: keys.pedido ? String(row[keys.pedido] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
                status_fac: keys.statusFac ? String(row[keys.statusFac] || '').trim() : '',
                folio: keys.folio ? String(row[keys.folio] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
                transaccion: keys.transaccion ? String(row[keys.transaccion] || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '') : '',
            });
        });
        return filtered;
    }

    const filtered = [];
    DATA.studies.forEach(s => {
        if (exactStudy && _normStudy(s.name) !== _normStudy(exactStudy)) return;
        s.prestaciones.filter(p => {
            if (!isInYearRange(p)) return false;
            const origen = (p.origen || 'FOLIO').toUpperCase();
            if (origen !== origenLabel) return false;
            const resumen = (p.resumen || 'Pendiente').toLowerCase();
            if (filterMode === 'cobrado') return resumen === 'cobrado';
            return resumen === 'pendiente';
        }).forEach(p => {
            const year = getPrestacionYear(p);
            if (exactYear != null && year !== exactYear) return;
            filtered.push({
                raw: {
                    ESTUDIO: s.name,
                    ORIGEN: (p.origen || 'FOLIO').toUpperCase(),
                    RESUMEN: p.resumen || '',
                    TOTAL: (p.total != null ? p.total : p.amount) || 0,
                    NETO: p.amount || 0,
                    FECHA: p.date || '',
                    PRESTACION: p.desc || '',
                    TIPO_PRESTACION: p.tipo_prestacion || '',
                    PEDIDO_SAP: p.pedido_sap || '',
                    STATUS_FAC: p.status_fac || '',
                    SCREENING: p.screening || '',
                },
                studyName: s.name,
                year,
                total: (p.total != null ? p.total : p.amount) || 0,
                neto: p.amount || 0,
                origen: (p.origen || 'FOLIO').toUpperCase(),
                resumen: p.resumen || '',
                desc: p.desc || '',
                date: p.date || '',
                screening: p.screening || '',
                tipo_prestacion: p.tipo_prestacion || '',
                pedido_sap: p.pedido_sap || '',
                status_fac: p.status_fac || '',
                folio: p.folio || '',
                transaccion: p.transaccion || '',
            });
        });
    });
    return filtered;
}

function _buildOrigenDownloadRows(sourceRows) {
    const headers = [];
    sourceRows.forEach(item => {
        Object.keys(item.raw || {}).forEach(key => {
            if (!headers.includes(key)) headers.push(key);
        });
    });
    if (!headers.includes('TIPO_PRESTACION')) headers.push('TIPO_PRESTACION');

    return sourceRows.map(item => {
        const row = {};
        headers.forEach(key => {
            if (key === 'TIPO_PRESTACION') {
                const sourceKey = Object.keys(item.raw || {}).find(k => /^tipo[_\s]?prestaci[oó]n$/i.test(k) || /^tipo[_\s]?prestacion$/i.test(k));
                row[key] = sourceKey ? (item.raw[sourceKey] ?? '') : (item.tipo_prestacion || '');
            } else {
                row[key] = item.raw?.[key] ?? '';
            }
        });
        return row;
    });
}

function _downloadOrigenWorkbook(fileName, detailRows, summaryRows, detailSheetName = 'Detalle', summarySheetName = 'Resumen') {
    if (!detailRows.length) { alert('No hay datos para descargar.'); return; }
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(detailRows);
    const ws2 = XLSX.utils.json_to_sheet(summaryRows);
    _styleWorksheet(ws1, null, null);
    _styleWorksheet(ws2, null, summaryRows.length);
    XLSX.utils.book_append_sheet(wb, ws1, detailSheetName);
    XLSX.utils.book_append_sheet(wb, ws2, summarySheetName);
    XLSX.writeFile(wb, fileName);
}

function _renderOrigenTable(origenLabel, filterMode, containerId, subtitleId, accentColor, iconClass) {
    const el = document.getElementById(containerId);
    if (!el) return;

    const studyYearMap = {};   // { studyName: { year: amount } }
    const studyYearCount = {};
    const studyYearDescs = {}; // { studyName: { year: [{desc, amount, date, screening}] } }
    const allYears = new Set();
    const sourceRows = _collectOrigenSourceRows(origenLabel, filterMode);
    let totalRows = sourceRows.length;

    sourceRows.forEach(item => {
        const y = item.year;
        if (!y) return;
        allYears.add(y);
        const val = item.total || 0;
        if (!studyYearMap[item.studyName]) studyYearMap[item.studyName] = {};
        studyYearMap[item.studyName][y] = (studyYearMap[item.studyName][y] || 0) + val;
        if (!studyYearCount[item.studyName]) studyYearCount[item.studyName] = {};
        studyYearCount[item.studyName][y] = (studyYearCount[item.studyName][y] || 0) + 1;
        if (!studyYearDescs[item.studyName]) studyYearDescs[item.studyName] = {};
        if (!studyYearDescs[item.studyName][y]) studyYearDescs[item.studyName][y] = [];
        studyYearDescs[item.studyName][y].push({
            desc: (item.desc || '').replace(/[\r\n]+/g, ' ').substring(0, 80),
            tipo_prestacion: item.tipo_prestacion || '',
            amount: val,
            date: item.date || '',
            screening: item.screening || '',
            pedido_sap: item.pedido_sap || '',
            status_fac: item.status_fac || '',
        });
    });

    const subtitleEl = document.getElementById(subtitleId);
    if (subtitleEl) subtitleEl.textContent = totalRows ? `${totalRows.toLocaleString('es-CL')} prestaciones` : '';

    if (!totalRows) {
        el.innerHTML = `<div style="text-align:center;padding:40px 20px;color:var(--text-muted);">
            <i class="fas ${iconClass}" style="font-size:28px;color:${accentColor};opacity:.3;margin-bottom:12px;display:block;"></i>
            <span style="font-size:12px;">Sin prestaciones ${origenLabel} ${filterMode} en el rango seleccionado</span></div>`;
        return;
    }

    const range = getYearRange();
    for (let y = range.from; y <= range.to; y++) allYears.add(y);
    const years = [...allYears].sort((a, b) => a - b);

    const studyTotal = {};
    Object.entries(studyYearMap).forEach(([name, ymap]) => {
        studyTotal[name] = Object.values(ymap).reduce((a, b) => a + b, 0);
    });
    let studyNames = Object.keys(studyYearMap).sort((a, b) => (studyTotal[b] || 0) - (studyTotal[a] || 0));
    if (_origenStudyFilter) studyNames = studyNames.filter(n => n === _origenStudyFilter);

    const yearGrand = {};
    years.forEach(y => {
        yearGrand[y] = studyNames.reduce((s, n) => s + (studyYearMap[n][y] || 0), 0);
    });
    const grandTotal = Object.values(yearGrand).reduce((a, b) => a + b, 0);

    const cellTotals = studyNames.map(n => years.map(y => studyYearMap[n][y] || 0));
    const maxCell = Math.max(1, ...cellTotals.flat());
    const isLight = document.body.classList.contains('light-theme');

    function heatBg(val) {
        if (!val) return 'transparent';
        const t = Math.pow(val / maxCell, 0.5);
        if (isLight) return `rgba(${_hexToRgb(accentColor)},${(t * 0.30).toFixed(2)})`;
        return `rgba(${_hexToRgb(accentColor)},${(t * 0.40).toFixed(2)})`;
    }

    // Rich tooltip builder
    function cellTooltipHTML(name, y) {
        const items = studyYearDescs[name]?.[y];
        if (!items || !items.length) return '';
        const total = studyYearMap[name][y] || 0;
        const cnt = items.length;
        const grouped = {};
        items.forEach(it => {
            const key = (it.tipo_prestacion || 'Sin Tipo').trim() || 'Sin Tipo';
            if (!grouped[key]) grouped[key] = { amount: 0, count: 0 };
            grouped[key].amount += it.amount || 0;
            grouped[key].count += 1;
        });
        const activeTypes = Object.entries(grouped).sort((a, b) => b[1].amount - a[1].amount);
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas ${iconClass}" style="color:${accentColor};"></i> ${name} &middot; ${y}</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        activeTypes.forEach(([typeName, data]) => {
            const pct = total ? Math.round((data.amount / total) * 100) : 0;
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;">`
                  + `<span style="width:8px;height:8px;border-radius:50%;background:${accentColor};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${typeName}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(data.amount)}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${accentColor};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${data.count} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${cnt} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${accentColor};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function rowTotalTooltipFn(name) {
        const allDescs = studyYearDescs[name];
        if (!allDescs) return '';
        const grouped = {};
        Object.values(allDescs).forEach(items => {
            items.forEach(it => {
                const key = (it.tipo_prestacion || 'Sin Tipo').trim() || 'Sin Tipo';
                if (!grouped[key]) grouped[key] = { amount: 0, count: 0 };
                grouped[key].amount += it.amount || 0;
                grouped[key].count += 1;
            });
        });
        const total = studyTotal[name] || 0;
        if (!total) return '';
        const cnt = Object.values(grouped).reduce((s, g) => s + g.count, 0);
        const activeTypes = Object.entries(grouped).sort((a, b) => b[1].amount - a[1].amount);
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas ${iconClass}" style="color:${accentColor};"></i> ${name} &middot; Total</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        activeTypes.forEach(([typeName, data]) => {
            const pct = total ? Math.round((data.amount / total) * 100) : 0;
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;">`
                  + `<span style="width:8px;height:8px;border-radius:50%;background:${accentColor};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${typeName}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(data.amount)}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${accentColor};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${data.count} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${cnt} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${accentColor};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function yearTotalTooltipFn(y) {
        const studiesForYear = studyNames.filter(n => (studyYearMap[n][y] || 0) > 0);
        if (!studiesForYear.length) return '';
        const total = yearGrand[y] || 0;
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas ${iconClass}" style="color:${accentColor};"></i> ${y} &middot; Todos los estudios</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        studiesForYear.forEach(name => {
            const val = studyYearMap[name][y] || 0;
            const cnt = studyYearCount[name]?.[y] || 0;
            const pct = Math.round((val / total) * 100);
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;">`
                  + `<span style="width:8px;height:8px;border-radius:50%;background:${accentColor};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${name}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(val)}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${accentColor};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cnt} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        const totalN = studiesForYear.reduce((s, n) => s + (studyYearCount[n]?.[y] || 0), 0);
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${totalN} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${accentColor};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function grandTotalTooltipFn() {
        if (!studyNames.length) return '';
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas ${iconClass}" style="color:${accentColor};"></i> ${origenLabel} &middot; Total General</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        studyNames.forEach(name => {
            const val = studyTotal[name] || 0;
            if (!val) return;
            const pct = Math.round((val / grandTotal) * 100);
            const cnt = Object.values(studyYearCount[name] || {}).reduce((s, c) => s + c, 0);
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;">`
                  + `<span style="width:8px;height:8px;border-radius:50%;background:${accentColor};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${name}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:#fff;">${formatMoney(val)}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${accentColor};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cnt} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        const totalN = studyNames.reduce((s, n) => s + Object.values(studyYearCount[n] || {}).reduce((ss, c) => ss + c, 0), 0);
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${totalN} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${accentColor};">${formatMoney(grandTotal)}</span></div>`;
        return html;
    }

    const thStyle = `style="padding:8px 12px;font-size:10px;font-weight:600;text-transform:uppercase;
        letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border);
        border-right:1px solid var(--border);white-space:nowrap;background:var(--card-bg);
        position:sticky;top:0;z-index:2;"`;
    const thFirstStyle = `style="padding:8px 12px;font-size:10px;font-weight:600;text-transform:uppercase;
        letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border);
        border-right:1px solid var(--border);white-space:nowrap;background:var(--card-bg);
        position:sticky;top:0;left:0;z-index:3;"`;

    let html = `<table style="width:100%;border-collapse:collapse;font-size:12px;">`;
    html += `<thead><tr>`;
    html += `<th ${thFirstStyle}>Estudio / Protocolo</th>`;
    years.forEach(y => { html += `<th ${thStyle}>${y}</th>`; });
    html += `<th ${thStyle}>Total</th>`;
    html += `</tr></thead><tbody>`;

    studyNames.forEach((name, ri) => {
        const rowCells = cellTotals[ri];
        const oddBg = isLight ? 'rgba(15,23,42,0.02)' : 'rgba(255,255,255,0.015)';
        const rowBg = ri % 2 === 1 ? oddBg : 'transparent';
        const tdBase = `padding:7px 12px;border-bottom:1px solid var(--border);border-right:1px solid var(--border);text-align:right;`;
        const tdNameStyle = `style="padding:7px 12px;border-bottom:1px solid var(--border);
            border-right:1px solid var(--border);white-space:nowrap;font-weight:500;
            color:var(--text-primary);font-size:11px;background:${rowBg};
            position:sticky;left:0;cursor:pointer;" onclick="_toggleOrigenStudyFilter('${name.replace(/'/g, "\\'")}')" title="Clic para filtrar por ${name}"`;

        html += `<tr>`;
        html += `<td ${tdNameStyle}>${name}</td>`;
        years.forEach((y, yi) => {
            const val = rowCells[yi];
            const bg = heatBg(val);
            const color = val ? 'var(--text-primary)' : 'var(--text-muted)';
            const dataAttr = val ? `data-oc-study="${name}" data-oc-year="${y}" data-oc-origen="${origenLabel}" class="oc-clickable"` : '';
            html += `<td ${dataAttr} style="${tdBase}color:${color};background:${bg};cursor:${val?'pointer':'default'};position:relative;" ${val ? 'title="Clic: exportar '+name+' '+y+'"' : ''}>`
                  + (val ? formatMoney(val) : '—') + `</td>`;
        });
        // row total
        const rt = studyTotal[name];
        html += `<td data-oc-study="${name}" data-oc-total="1" data-oc-origen="${origenLabel}" class="oc-clickable" style="${tdBase}font-weight:700;color:${accentColor};background:${rowBg};cursor:pointer;" title="Clic: exportar ${name}">${formatMoney(rt)}</td>`;
        html += `</tr>`;
    });

    // Footer totals
    const footTd = `padding:8px 12px;border-top:2px solid var(--border);border-right:1px solid var(--border);
        font-weight:700;font-size:11px;text-align:right;background:var(--card-bg);
        color:${accentColor};`;
    html += `<tr>`;
    html += `<td style="${footTd}text-align:left;position:sticky;left:0;">TOTAL</td>`;
    years.forEach(y => {
        html += `<td data-oc-yeartotal="${y}" data-oc-origen="${origenLabel}" class="oc-clickable" style="${footTd}cursor:pointer;" title="Clic: exportar año ${y}">${formatMoney(yearGrand[y])}</td>`;
    });
    html += `<td data-oc-grandtotal="1" data-oc-origen="${origenLabel}" class="oc-clickable" style="${footTd}font-size:13px;cursor:pointer;" title="Clic: exportar todo">${formatMoney(grandTotal)}</td>`;
    html += `</tr></tbody></table>`;

    el.innerHTML = html;

    // ---- Rich tooltip on hover ----
    const tipId = 'oc-tooltip-' + origenLabel.toLowerCase();
    let _ocTip = document.getElementById(tipId);
    if (!_ocTip) {
        _ocTip = document.createElement('div');
        _ocTip.id = tipId;
        _ocTip.style.cssText = `position:fixed;z-index:9999;pointer-events:none;opacity:0;
            transition:opacity .18s ease,transform .18s ease;transform:translateY(6px);
            background:linear-gradient(135deg,rgba(15,23,42,.97),rgba(30,41,59,.97));
            backdrop-filter:blur(12px);border:1px solid ${accentColor}40;
            border-radius:12px;padding:14px 16px;min-width:220px;max-width:340px;
            box-shadow:0 8px 32px rgba(0,0,0,.45),0 0 0 1px ${accentColor}20;`;
        document.body.appendChild(_ocTip);
    }

    function _showOcTip(content, td) {
        if (!content) return;
        _ocTip.innerHTML = content;
        _ocTip.style.opacity = '1';
        _ocTip.style.transform = 'translateY(0)';
        const rect = td.getBoundingClientRect();
        let left = rect.left + rect.width / 2 - 150;
        let top = rect.top - _ocTip.offsetHeight - 10;
        if (top < 8) top = rect.bottom + 10;
        if (left < 8) left = 8;
        if (left + 340 > window.innerWidth) left = window.innerWidth - 350;
        _ocTip.style.left = left + 'px';
        _ocTip.style.top = top + 'px';
    }
    function _hideOcTip() { _ocTip.style.opacity = '0'; _ocTip.style.transform = 'translateY(6px)'; }

    el.querySelectorAll('td[data-oc-study][data-oc-year]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showOcTip(cellTooltipHTML(this.dataset.ocStudy, parseInt(this.dataset.ocYear)), this); });
        td.addEventListener('mouseleave', _hideOcTip);
    });
    el.querySelectorAll('td[data-oc-total]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showOcTip(rowTotalTooltipFn(this.dataset.ocStudy), this); });
        td.addEventListener('mouseleave', _hideOcTip);
    });
    el.querySelectorAll('td[data-oc-yeartotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showOcTip(yearTotalTooltipFn(parseInt(this.dataset.ocYeartotal)), this); });
        td.addEventListener('mouseleave', _hideOcTip);
    });
    el.querySelectorAll('td[data-oc-grandtotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showOcTip(grandTotalTooltipFn(), this); });
        td.addEventListener('mouseleave', _hideOcTip);
    });

    // ---- Click on individual year cells: export study+year ----
    el.querySelectorAll('td[data-oc-study][data-oc-year]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const study = this.dataset.ocStudy;
            const year = parseInt(this.dataset.ocYear);
            const origen = this.dataset.ocOrigen;
            if (!study || !origen) return;
            _origenExportAndMail(study, year, origen);
        });
    });

    // ---- Click on row TOTAL cells: export study ----
    el.querySelectorAll('td[data-oc-total]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const study = this.dataset.ocStudy;
            const origen = this.dataset.ocOrigen;
            if (!study || !origen) return;
            _origenExportAndMail(study, null, origen);
        });
    });

    // ---- Click on footer YEAR totals: export all studies for that year ----
    el.querySelectorAll('td[data-oc-yeartotal]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const year = parseInt(this.dataset.ocYeartotal);
            const origen = this.dataset.ocOrigen;
            if (!year || !origen) return;
            _origenExportByYear(year, origen);
        });
    });

    // ---- Click on footer GRAND total: download full table ----
    el.querySelectorAll('td[data-oc-grandtotal]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const origen = this.dataset.ocOrigen;
            if (origen) downloadOrigenXLSX(origen);
        });
    });

    // ---- Hover underline effect on clickable totals ----
    el.querySelectorAll('.oc-clickable').forEach(td => {
        td.addEventListener('mouseenter', function() { this.style.textDecoration = 'underline'; });
        td.addEventListener('mouseleave', function() { this.style.textDecoration = 'none'; });
    });
}

/* ── Download full FOLIO or CAJA table as XLSX ── */
function downloadOrigenXLSX(origenLabel) {
    const filterVar = origenLabel === 'FOLIO' ? _folioFilter : _cajaFilter;
    const sourceRows = _collectOrigenSourceRows(origenLabel, filterVar);
    if (!sourceRows.length) { alert('No hay datos para descargar.'); return; }
    const rows = _buildOrigenDownloadRows(sourceRows);

    const studyYears = {};
    const allY = new Set();
    sourceRows.forEach(r => {
        if (!studyYears[r.studyName]) studyYears[r.studyName] = {};
        studyYears[r.studyName][r.year] = (studyYears[r.studyName][r.year] || 0) + r.total;
        if (r.year) allY.add(r.year);
    });
    const yrs = [...allY].sort();
    const pivotRows = Object.keys(studyYears).sort().map(name => {
        const row = { Estudio: name };
        let t = 0;
        yrs.forEach(y => { const v = studyYears[name][y] || 0; row[String(y)] = v; t += v; });
        row.Total = t;
        return row;
    });
    // Grand total row
    const grandRow = { Estudio: 'TOTAL' };
    let gt = 0;
    yrs.forEach(y => { const v = pivotRows.reduce((s, r) => s + (r[String(y)] || 0), 0); grandRow[String(y)] = v; gt += v; });
    grandRow.Total = gt;
    pivotRows.push(grandRow);
    _downloadOrigenWorkbook(`${origenLabel}_${filterVar}_${new Date().toISOString().slice(0,10)}.xlsx`, rows, pivotRows, 'SICI');
}

/* ── Per-study (optionally per-year) export from FOLIO/CAJA ── */
function _origenExportAndMail(studyName, yearFilter, origenLabel) {
    const filterVar = origenLabel === 'FOLIO' ? _folioFilter : _cajaFilter;
    const sourceRows = _collectOrigenSourceRows(origenLabel, filterVar, { studyName, year: yearFilter });
    if (!sourceRows.length) { alert('No hay filas SICI para esta selección.'); return; }
    const rows = _buildOrigenDownloadRows(sourceRows);
    const totalCLP = sourceRows.reduce((s, r) => s + r.total, 0);
    const yearTag = yearFilter != null ? `_${yearFilter}` : '';
    const summaryRows = [{ Estudio: studyName, Origen: origenLabel, Estado: filterVar,
        Año: yearFilter != null ? yearFilter : '', Prestaciones: rows.length, 'Total CLP': totalCLP }];
    const fname = `${origenLabel}_${studyName}${yearTag}_${filterVar}.xlsx`;
    _downloadOrigenWorkbook(fname, rows, summaryRows, 'SICI', 'Resumen');
}

/* ── Per-year export (all studies for one year) from FOLIO/CAJA footer ── */
function _origenExportByYear(yearFilter, origenLabel) {
    const filterVar = origenLabel === 'FOLIO' ? _folioFilter : _cajaFilter;
    const sourceRows = _collectOrigenSourceRows(origenLabel, filterVar, { year: yearFilter });
    if (!sourceRows.length) { alert('No hay filas SICI para esta selección.'); return; }
    const rows = _buildOrigenDownloadRows(sourceRows);
    const totalCLP = sourceRows.reduce((s, r) => s + r.total, 0);
    const summaryRows = [{ Año: yearFilter, Origen: origenLabel, Estado: filterVar,
        Estudios: [...new Set(sourceRows.map(r => r.studyName))].length,
        Prestaciones: rows.length, 'Total CLP': totalCLP }];
    const fname = `${origenLabel}_${yearFilter}_${filterVar}.xlsx`;
    _downloadOrigenWorkbook(fname, rows, summaryRows, 'SICI', 'Resumen');
}

// Utility: hex (#a78bfa) -> "167,139,250"
function _hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.substring(0,2),16), parseInt(h.substring(2,4),16), parseInt(h.substring(4,6),16)].join(',');
}

function renderCtScanCard() {
    const el = document.getElementById('ctScanChart');
    if (!el) return;

    // RESUMEN filter: usa p.resumen ('Cobrado'/'Pendiente'/'Castigar') para cuadrar con SICI_Filtrado
    function passesFilter(p) {
        const resumen = (p.resumen || 'Pendiente').toLowerCase();
        if (_ctScanFilter === 'cobrado')  return resumen === 'cobrado';
        // Pendiente = solo RESUMEN Pendiente (excluye Castigar para cuadrar con SICI)
        return resumen === 'pendiente';
    }
    const isBudgetMode = _ctScanViewMode === 'budget';
    const studyYearMap = {};   // { studyName: { year: { cat: amount } } }
    const studyYearCount = {};  // { studyName: { year: { cat: count } } }
    const allYears = new Set();
    let totalRows = 0;

    DATA.studies.forEach(s => {
        s.prestaciones.filter(p => isInYearRange(p) && passesFilter(p)).forEach(p => {
            const cat = _getCtCategory(p.desc, p.origen);
            if (!cat) return;
            const y = getPrestacionYear(p);
            if (!y) return;
            allYears.add(y);
            if (!studyYearMap[s.name]) studyYearMap[s.name] = {};
            if (!studyYearMap[s.name][y]) studyYearMap[s.name][y] = {};
            let cellVal;
            if (isBudgetMode) {
                const bv = p.budget || 0;
                const curr = (p.budget_currency || '').toUpperCase();
                cellVal = curr === 'USD' ? Math.round(bv * USD_TO_CLP) : bv;
            } else {
                cellVal = (p.total != null ? p.total : p.amount) || 0;
            }
            studyYearMap[s.name][y][cat] = (studyYearMap[s.name][y][cat] || 0) + cellVal;
            if (!studyYearCount[s.name]) studyYearCount[s.name] = {};
            if (!studyYearCount[s.name][y]) studyYearCount[s.name][y] = {};
            studyYearCount[s.name][y][cat] = (studyYearCount[s.name][y][cat] || 0) + 1;
            totalRows++;
        });
    });

    const subtitleEl = document.getElementById('ct-scan-subtitle');
    if (subtitleEl) subtitleEl.textContent = totalRows ? `${totalRows.toLocaleString('es-CL')} prestaciones` : '';

    if (!totalRows) {
        renderChartEmptyState('ctScanChart', 'FOLIO / CAJA', 'Sin prestaciones FOLIO / CAJA en el rango seleccionado', 'fa-x-ray', '#06b6d4');
        return;
    }

    // Include all years in the selected range so empty years still show as columns
    const range = getYearRange();
    for (let y = range.from; y <= range.to; y++) allYears.add(y);
    const years = [...allYears].sort((a, b) => a - b);
    const cats  = CT_SCAN_CATEGORIES.map(c => c.label);

    // studyTotal: { studyName: total }
    const studyTotal = {};
    Object.entries(studyYearMap).forEach(([name, ymap]) => {
        studyTotal[name] = Object.values(ymap).flatMap(cm => Object.values(cm)).reduce((a,b)=>a+b,0);
    });
    let studyNames = Object.keys(studyYearMap).sort((a,b) => a.localeCompare(b));
    if (_origenStudyFilter) studyNames = studyNames.filter(n => n === _origenStudyFilter);

    // yearTotal per (study,year) already in map; also compute per-year grand total
    const yearGrand = {};  // { year: total }
    years.forEach(y => {
        yearGrand[y] = studyNames.reduce((s, n) => {
            const cm = studyYearMap[n][y] || {};
            return s + Object.values(cm).reduce((a,b)=>a+b,0);
        }, 0);
    });
    const grandTotal = Object.values(yearGrand).reduce((a,b)=>a+b,0);

    // Per-study-year total for heatmap
    const cellTotals = studyNames.map(n => years.map(y => {
        const cm = studyYearMap[n][y] || {};
        return Object.values(cm).reduce((a,b)=>a+b,0);
    }));
    const maxCell = Math.max(1, ...cellTotals.flat());

    const isLight = document.body.classList.contains('light-theme');

    function heatBg(val) {
        if (!val) return 'transparent';
        const t = Math.pow(val / maxCell, 0.5);  // sqrt for better spread
        if (isLight) return `rgba(6,182,212,${(t * 0.35).toFixed(2)})`;
        return `rgba(6,182,212,${(t * 0.45).toFixed(2)})`;
    }

    // Build tooltip content per cell
    function cellTitle(n, y) {
        const cm = studyYearMap[n][y];
        if (!cm) return '';
        return cats.filter(c => cm[c]).map(c => `${c}: ${formatMoney(cm[c])}`).join('\n');
    }

    // Build rich tooltip HTML per cell
    const CT_ACCENT = '#06b6d4';
    function cellTooltipHTML(n, y) {
        const cm = studyYearMap[n]?.[y];
        const cn = studyYearCount[n]?.[y];
        if (!cm) return '';
        const total = Object.values(cm).reduce((a,b) => a+b, 0);
        const totalN = cn ? Object.values(cn).reduce((a,b) => a+b, 0) : 0;
        const activeCats = cats.filter(c => cm[c]);
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas fa-x-ray" style="color:${CT_ACCENT};"></i> ${n} &middot; ${y}</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        activeCats.forEach(c => {
            const pct = Math.round((cm[c] / total) * 100);
            const cnt = cn?.[c] || 0;
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${CT_ACCENT};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${c}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:${CT_ACCENT};">${formatMoney(cm[c])}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${CT_ACCENT};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cnt} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${totalN} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${CT_ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function rowTotalTooltipHTML(name) {
        const yearMap = studyYearMap[name];
        if (!yearMap) return '';
        const merged = {}, mergedCnt = {};
        Object.values(yearMap).forEach(catMap => {
            Object.entries(catMap).forEach(([cat, val]) => { merged[cat] = (merged[cat] || 0) + val; });
        });
        (studyYearCount[name] ? Object.values(studyYearCount[name]) : []).forEach(cntMap => {
            Object.entries(cntMap).forEach(([cat, cnt]) => { mergedCnt[cat] = (mergedCnt[cat] || 0) + cnt; });
        });
        const total = Object.values(merged).reduce((a,b)=>a+b,0);
        const totalN = Object.values(mergedCnt).reduce((a,b)=>a+b,0);
        if (!total) return '';
        const activeCats = cats.filter(c => merged[c]);
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas fa-x-ray" style="color:${CT_ACCENT};"></i> ${name} &middot; Total</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        activeCats.forEach(c => {
            const pct = Math.round((merged[c] / total) * 100);
            const cnt = mergedCnt[c] || 0;
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${CT_ACCENT};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${c}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:${CT_ACCENT};">${formatMoney(merged[c])}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${CT_ACCENT};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cnt} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${totalN} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${CT_ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function yearTotalTooltipHTML(y) {
        const studiesForYear = studyNames.filter(n => { const cm = studyYearMap[n]?.[y]; return cm && Object.values(cm).some(v => v > 0); });
        if (!studiesForYear.length) return '';
        const total = yearGrand[y] || 0;
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas fa-x-ray" style="color:${CT_ACCENT};"></i> ${y} &middot; Todos los estudios</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        studiesForYear.forEach(name => {
            const val = Object.values(studyYearMap[name][y]).reduce((a,b)=>a+b,0);
            const cnt = studyYearCount[name]?.[y] ? Object.values(studyYearCount[name][y]).reduce((a,b)=>a+b,0) : 0;
            const pct = Math.round((val / total) * 100);
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${CT_ACCENT};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${name}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:${CT_ACCENT};">${formatMoney(val)}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${CT_ACCENT};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cnt} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        const totalN = studiesForYear.reduce((s, n) => s + (studyYearCount[n]?.[y] ? Object.values(studyYearCount[n][y]).reduce((a,b)=>a+b,0) : 0), 0);
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${totalN} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${CT_ACCENT};">${formatMoney(total)}</span></div>`;
        return html;
    }

    function grandTotalTooltipHTML() {
        if (!studyNames.length) return '';
        let html = `<div style="font-size:11px;font-weight:700;color:#fff;margin-bottom:8px;display:flex;align-items:center;gap:6px;">`
                 + `<i class="fas fa-x-ray" style="color:${CT_ACCENT};"></i> CT SCAN &middot; Total General</div>`;
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        studyNames.forEach(name => {
            const val = studyTotal[name] || 0;
            if (!val) return;
            const pct = Math.round((val / grandTotal) * 100);
            const cnt = studyYearCount[name] ? Object.values(studyYearCount[name]).reduce((s, yc) => s + Object.values(yc).reduce((a,b)=>a+b,0), 0) : 0;
            html += `<div>`
                  + `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">`
                  + `<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:50%;background:${CT_ACCENT};display:inline-block;"></span>`
                  + `<span style="font-size:10px;color:rgba(255,255,255,.8);">${name}</span></span>`
                  + `<span style="font-size:10px;font-weight:600;color:${CT_ACCENT};">${formatMoney(val)}</span></div>`
                  + `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;">`
                  + `<div style="height:100%;width:${pct}%;background:${CT_ACCENT};border-radius:2px;"></div></div>`
                  + `<div style="font-size:9px;color:rgba(255,255,255,.45);margin-top:1px;">${cnt} prest. &middot; ${pct}%</div>`
                  + `</div>`;
        });
        html += `</div>`;
        const totalN = studyNames.reduce((s, name) => s + (studyYearCount[name] ? Object.values(studyYearCount[name]).reduce((ss, yc) => ss + Object.values(yc).reduce((a,b)=>a+b,0), 0) : 0), 0);
        html += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;">`
              + `<span style="font-size:10px;color:rgba(255,255,255,.5);">Total (${totalN} prest.)</span>`
              + `<span style="font-size:12px;font-weight:700;color:${CT_ACCENT};">${formatMoney(grandTotal)}</span></div>`;
        return html;
    }

    const thStyle = `style="padding:8px 12px;font-size:10px;font-weight:600;text-transform:uppercase;
        letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border);
        border-right:1px solid var(--border);white-space:nowrap;background:var(--card-bg);
        position:sticky;top:0;z-index:2;"`;
    const thFirstStyle = `style="padding:8px 12px;font-size:10px;font-weight:600;text-transform:uppercase;
        letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border);
        border-right:1px solid var(--border);white-space:nowrap;background:var(--card-bg);
        position:sticky;top:0;left:0;z-index:3;"`;

    let html = `<table style="width:100%;border-collapse:collapse;font-size:12px;">`;

    // Header
    html += `<thead><tr>`;
    html += `<th ${thFirstStyle}>Estudio / Protocolo</th>`;
    years.forEach(y => { html += `<th ${thStyle}>${y}</th>`; });
    html += `<th ${thStyle}>Total</th>`;
    html += `</tr></thead><tbody>`;

    // Rows
    studyNames.forEach((name, ri) => {
        const rowCells = cellTotals[ri];
        const oddBg = isLight ? 'rgba(15,23,42,0.02)' : 'rgba(255,255,255,0.015)';
        const rowBg = ri % 2 === 1 ? oddBg : 'transparent';
        const tdBase = `padding:7px 12px;border-bottom:1px solid var(--border);border-right:1px solid var(--border);text-align:right;`;
        const tdNameStyle = `style="padding:7px 12px;border-bottom:1px solid var(--border);
            border-right:1px solid var(--border);white-space:nowrap;font-weight:500;
            color:var(--text-primary);font-size:11px;background:${rowBg};
            position:sticky;left:0;cursor:pointer;" onclick="_toggleOrigenStudyFilter('${name.replace(/'/g, "\\'")}')" title="Clic para filtrar por ${name}"`;

        html += `<tr>`;
        html += `<td ${tdNameStyle}>${name}</td>`;
        years.forEach((y, yi) => {
            const val = rowCells[yi];
            const bg = heatBg(val);
            const color = val ? 'var(--text-primary)' : 'var(--text-muted)';
            const dataAttr = val ? `data-ct-study="${name}" data-ct-year="${y}" class="ct-clickable"` : '';
            html += `<td ${dataAttr} style="${tdBase}color:${color};background:${bg};cursor:${val?'pointer':'default'};position:relative;" ${val ? 'title="Clic: exportar '+name+' '+y+'"' : ''}>`
                  + (val ? formatMoney(val) : '—') + `</td>`;
        });
        // row total
        const rt = studyTotal[name];
        html += `<td data-ct-study="${name}" data-ct-total="1" class="ct-clickable" style="${tdBase}font-weight:700;color:${CT_ACCENT};background:${rowBg};cursor:pointer;" title="Clic: exportar ${name}">${formatMoney(rt)}</td>`;
        html += `</tr>`;
    });

    // Footer totals
    const footTd = `padding:8px 12px;border-top:2px solid var(--border);border-right:1px solid var(--border);
        font-weight:700;font-size:11px;text-align:right;background:var(--card-bg);
        color:${CT_ACCENT};`;
    html += `<tr>`;
    html += `<td style="${footTd}text-align:left;position:sticky;left:0;">TOTAL</td>`;
    years.forEach(y => {
        html += `<td data-ct-yeartotal="${y}" class="ct-clickable" style="${footTd}cursor:pointer;" title="Clic: exportar año ${y}">${formatMoney(yearGrand[y])}</td>`;
    });
    html += `<td data-ct-grandtotal="1" class="ct-clickable" style="${footTd}font-size:13px;cursor:pointer;" title="Clic: exportar todo CT SCAN">${formatMoney(grandTotal)}</td>`;
    html += `</tr></tbody></table>`;


    el.innerHTML = html;

    // ---- Rich tooltip on hover ----
    let _ctTip = document.getElementById('ct-scan-tooltip');
    if (!_ctTip) {
        _ctTip = document.createElement('div');
        _ctTip.id = 'ct-scan-tooltip';
        _ctTip.style.cssText = `position:fixed;z-index:9999;pointer-events:none;opacity:0;
            transition:opacity .18s ease,transform .18s ease;transform:translateY(6px);
            background:linear-gradient(135deg,rgba(15,23,42,.97),rgba(30,41,59,.97));
            backdrop-filter:blur(12px);border:1px solid rgba(6,182,212,.25);
            border-radius:12px;padding:14px 16px;min-width:220px;max-width:300px;
            box-shadow:0 8px 32px rgba(0,0,0,.45),0 0 0 1px rgba(6,182,212,.1);`;
        document.body.appendChild(_ctTip);
    }

    function _showCtTip(content, td) {
        if (!content) return;
        _ctTip.innerHTML = content;
        _ctTip.style.opacity = '1';
        _ctTip.style.transform = 'translateY(0)';
        const rect = td.getBoundingClientRect();
        let left = rect.left + rect.width / 2 - 130;
        let top = rect.top - _ctTip.offsetHeight - 10;
        if (top < 8) top = rect.bottom + 10;
        if (left < 8) left = 8;
        if (left + 280 > window.innerWidth) left = window.innerWidth - 290;
        _ctTip.style.left = left + 'px';
        _ctTip.style.top = top + 'px';
    }
    function _hideCtTip() { _ctTip.style.opacity = '0'; _ctTip.style.transform = 'translateY(6px)'; }

    el.querySelectorAll('td[data-ct-study][data-ct-year]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showCtTip(cellTooltipHTML(this.dataset.ctStudy, parseInt(this.dataset.ctYear)), this); });
        td.addEventListener('mouseleave', _hideCtTip);
    });
    el.querySelectorAll('td[data-ct-total]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showCtTip(rowTotalTooltipHTML(this.dataset.ctStudy), this); });
        td.addEventListener('mouseleave', _hideCtTip);
    });
    el.querySelectorAll('td[data-ct-yeartotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showCtTip(yearTotalTooltipHTML(parseInt(this.dataset.ctYeartotal)), this); });
        td.addEventListener('mouseleave', _hideCtTip);
    });
    el.querySelectorAll('td[data-ct-grandtotal]').forEach(td => {
        td.addEventListener('mouseenter', function() { _showCtTip(grandTotalTooltipHTML(), this); });
        td.addEventListener('mouseleave', _hideCtTip);
    });

    el.querySelectorAll('td[data-ct-study][data-ct-year]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const study = this.dataset.ctStudy;
            const year = parseInt(this.dataset.ctYear);
            if (!study || !year) return;
            _ctScanExportAndMail(study, year);
        });
    });

    el.querySelectorAll('td[data-ct-total]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const study = this.dataset.ctStudy;
            if (!study) return;
            _ctScanExportAndMail(study, null);
        });
    });

    el.querySelectorAll('td[data-ct-yeartotal]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            const year = parseInt(this.dataset.ctYeartotal);
            if (!year) return;
            _ctScanExportByYear(year);
        });
    });

    el.querySelectorAll('td[data-ct-grandtotal]').forEach(td => {
        td.addEventListener('click', function(e) {
            e.preventDefault();
            downloadCtScanCSV();
        });
    });

    el.querySelectorAll('.ct-clickable').forEach(td => {
        td.addEventListener('mouseenter', function() { this.style.textDecoration = 'underline'; });
        td.addEventListener('mouseleave', function() { this.style.textDecoration = 'none'; });
    });
}

// =========================================================

function _ctScanExportByYear(year) {
    function passesFilter(p) {
        const resumen = (p.resumen || 'Pendiente').toLowerCase();
        if (_ctScanFilter === 'cobrado') return resumen === 'cobrado';
        return resumen === 'pendiente';
    }
    const rows = [];
    DATA.studies.forEach(s => {
        s.prestaciones.filter(p => {
            const py = getPrestacionYear(p);
            return py === year && passesFilter(p);
        }).forEach(p => {
            const cat = _getCtCategory(p.desc, p.origen);
            if (!cat) return;
            const budgetVal = p.budget || 0;
            const curr = (p.budget_currency || '').toUpperCase();
            const budgetCLP = budgetVal ? (curr === 'USD' ? Math.round(budgetVal * USD_TO_CLP) : budgetVal) : 0;
            rows.push({
                Estudio: s.name,
                Fecha: p.date || '',
                '#SCREENING': p.screening || '',
                PEDIDO_SAP: p.pedido_sap || '',
                Categoria_CT: cat,
                Resumen: p.resumen || '',
                BUDGET: budgetCLP,
            });
        });
    });
    if (!rows.length) { alert(`Sin prestaciones CT SCAN para ${year}.`); return; }
    const totalBudget = rows.reduce((s, r) => s + (typeof r.BUDGET === 'number' ? r.BUDGET : 0), 0);
    rows.push({ Estudio: '', Fecha: '', '#SCREENING': '', PEDIDO_SAP: '', Categoria_CT: '', Resumen: 'TOTAL', BUDGET: totalBudget });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 14 }];
    _styleWorksheet(ws, [6], rows.length);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'CT SCAN');
    XLSX.writeFile(wb, `CT_SCAN_${year}_${_ctScanFilter}.xlsx`);
}

function _ctScanExportAndMail(studyName, year) {
    // Collect all CT SCAN prestaciones for this study + year matching current filter
    function passesFilter(p) {
        const resumen = (p.resumen || 'Pendiente').toLowerCase();
        if (_ctScanFilter === 'cobrado') return resumen === 'cobrado';
        return resumen === 'pendiente';
    }
    const rows = [];
    const studyObj = DATA.studies.find(s => s.name === studyName);
    if (!studyObj) return;

    studyObj.prestaciones.filter(p => {
        const py = getPrestacionYear(p);
        return (!year || py === year) && passesFilter(p);
    }).forEach(p => {
        const py = getPrestacionYear(p);
        const cat = _getCtCategory(p.desc, p.origen);
        if (!cat) return;
        const budgetVal = p.budget || 0;
        const curr = (p.budget_currency || '').toUpperCase();
        const budgetCLP = budgetVal ? (curr === 'USD' ? Math.round(budgetVal * USD_TO_CLP) : budgetVal) : 0;
        rows.push({
            Estudio: studyName,
            Fecha: p.date || '',
            '#SCREENING': p.screening || '',
            PEDIDO_SAP: p.pedido_sap || '',
            Categoria_CT: cat,
            Resumen: p.resumen || '',
            BUDGET: budgetCLP,
        });
    });

    if (!rows.length) { alert(`Sin prestaciones CT SCAN para ${studyName}${year ? ' en ' + year : ' (todos los años)'}.`); return; }

    // Add BUDGET total row at end
    const totalBudget = rows.reduce((s, r) => s + (typeof r.BUDGET === 'number' ? r.BUDGET : 0), 0);
    rows.push({
        Estudio: '',
        Fecha: '',
        '#SCREENING': '',
        PEDIDO_SAP: '',
        Categoria_CT: '',
        Resumen: 'TOTAL',
        BUDGET: totalBudget,
    });

    // --- Build styled XLSX ---
    const wb = XLSX.utils.book_new();

    // Sheet 1: CT SCAN data
    const ws1 = XLSX.utils.json_to_sheet(rows);
    ws1['!cols'] = [
        { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 14 },
        { wch: 18 }, { wch: 12 }, { wch: 16 },
    ];
    _styleWorksheet(ws1, [6], rows.length); // BUDGET col=6, total is last row
    XLSX.utils.book_append_sheet(wb, ws1, 'CT SCAN');

    // Sheet 2: Tabla dinámica Screening / Budget
    const pivotMap = {};
    rows.forEach(r => {
        if (r.Resumen === 'TOTAL') return;
        const scr = r['#SCREENING'];
        if (!scr) return;
        pivotMap[scr] = (pivotMap[scr] || 0) + (typeof r.BUDGET === 'number' ? r.BUDGET : 0);
    });
    const pivotRows = Object.entries(pivotMap).map(([k, v]) => ({ SCREENING: k, BUDGET: v }));
    pivotRows.sort((a, b) => String(a.SCREENING).localeCompare(String(b.SCREENING)));
    const pivotTotal = pivotRows.reduce((s, r) => s + r.BUDGET, 0);
    pivotRows.push({ SCREENING: 'Total general', BUDGET: pivotTotal });
    const ws2 = XLSX.utils.json_to_sheet(pivotRows);
    ws2['!cols'] = [{ wch: 18 }, { wch: 20 }];
    _styleWorksheet(ws2, [1], pivotRows.length); // BUDGET col=1, total is last row
    XLSX.utils.book_append_sheet(wb, ws2, 'Resumen Screening');

    // Download file
    const fileName = `CT_SCAN_${studyName}_${year || 'TOTAL'}_${_ctScanFilter}.xlsx`;
    XLSX.writeFile(wb, fileName);

    // Summary for email body
    const nPrest = rows.length - 1; // exclude total row

    const yearLabel = year || 'Todos los años';
    const subject = encodeURIComponent(`CT SCAN – ${studyName} – ${yearLabel} – ${_ctScanFilter.charAt(0).toUpperCase() + _ctScanFilter.slice(1)}`);
    const body = encodeURIComponent(
        `Estimado/a,\r\n\r\n`
        + `Adjunto detalle de prestaciones CT SCAN del estudio ${studyName}${year ? ', año ' + year : ' (todos los años)'}.\r\n\r\n`
        + `Resumen:\r\n`
        + `  • Estado: ${_ctScanFilter.charAt(0).toUpperCase() + _ctScanFilter.slice(1)}\r\n`
        + `  • Prestaciones: ${nPrest}\r\n`
        + `  • Total Budget: $${totalBudget.toLocaleString('es-CL')}\r\n`
        + `\r\nArchivo adjunto: ${fileName}\r\n`
        + `\r\nSaludos cordiales.`
    );

    // Open mail client
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
}

// =========================================================

function downloadPacientesCSV() {
    const table = document.getElementById('patients-table');
    if (!table) return;
    const rows = [];
    table.querySelectorAll('tr').forEach(tr => {
        const cells = [];
        tr.querySelectorAll('th, td').forEach(td => {
            let v = td.textContent.trim().replace(/"/g, '""');
            cells.push('"' + v + '"');
        });
        if (cells.length) rows.push(cells.join(';'));
    });
    if (rows.length < 2) { alert('No hay datos para descargar.'); return; }
    const csvContent = '\uFEFF' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Pacientes_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function renderPatientsSummary() {
    const el = document.getElementById('patients-summary-row');
    if (!el) return;
    const activePats = getActivePatients();
    const uniqueRuts = new Set(activePats.map(p => (p.rut || p.RUT || '')).filter(Boolean));
    const total = uniqueRuts.size || activePats.length;
    // For status counts: deduplicate by RUT (keep most recent study per patient)
    const primaryMap = _buildPrimaryStudyMap(activePats);
    const seenForCount = new Set();
    const counts = {};
    activePats.forEach(p => {
        const rut = (p.rut || '').trim();
        const primaryProto = rut ? primaryMap.get(rut) : null;
        if (rut && primaryProto && p.protocolo !== primaryProto) return; // skip older enrollment
        if (rut && seenForCount.has(rut)) return;
        if (rut) seenForCount.add(rut);
        const e = p.estado || 'Sin estado';
        counts[e] = (counts[e] || 0) + 1;
    });
    // Get unique protocolos
    const protocolos = new Set(activePats.map(p => p.protocolo).filter(Boolean));
    const cards = [
        { value: total, label: 'Total Pacientes', color: 'var(--accent-blue)' },
        { value: protocolos.size, label: 'Protocolos', color: 'var(--accent-purple)' },
    ];
    // Add top statuses
    const sortedStatuses = Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 4);
    sortedStatuses.forEach(([status, count]) => {
        cards.push({ value: count, label: status, color: getPatientStatusColor(status) });
    });
    el.innerHTML = cards.map(c => `
        <div class="patients-summary-card">
            <div class="ps-value" style="color:${c.color};">${c.value}</div>
            <div class="ps-label">${c.label}</div>
        </div>
    `).join('');
}

function renderPacientesView() {
    renderPatientsSummary();
    const search = currentPatientSearch.toLowerCase().trim();
    let filtered = getActivePatients();

    // Deduplicate by RUT: keep only the most recent study per patient (by fechaCI)
    {
        const _primMap = _buildPrimaryStudyMap(filtered);
        const _seen = new Set();
        filtered = filtered.filter(p => {
            const rut = (p.rut || '').trim();
            if (!rut) return true;
            const best = _primMap.get(rut);
            if (best && p.protocolo !== best) return false; // not the primary study
            if (_seen.has(rut)) return false;
            _seen.add(rut);
            return true;
        });
    }

    if (currentPatientFilter !== 'all') {
        if (currentPatientFilter === 'otros') {
            const mainStatuses = ['en tratamiento', 'en seguimiento', 'en screening'];
            filtered = filtered.filter(p => {
                const e = (p.estado || '').toLowerCase();
                return !mainStatuses.some(s => e.includes(s));
            });
        } else {
            filtered = filtered.filter(p =>
                (p.estado || '').toLowerCase().includes(currentPatientFilter.toLowerCase())
            );
        }
    }

    if (search) {
        filtered = filtered.filter(p =>
            (p.nombre || '').toLowerCase().includes(search) ||
            (p.rut || '').toLowerCase().includes(search) ||
            (p.protocolo || '').toLowerCase().includes(search) ||
            (p.medico || '').toLowerCase().includes(search) ||
            (p.coordinador || '').toLowerCase().includes(search)
        );
    }

    // Count by unique RUTs to match summary cards
    const uniqueFilteredRuts = new Set(filtered.map(p => (p.rut || '')).filter(Boolean));
    const displayCount = uniqueFilteredRuts.size || filtered.length;
    document.getElementById('patient-count-pill').textContent = `${displayCount} paciente${displayCount !== 1 ? 's' : ''}`;

    const tbody = document.getElementById('patients-tbody');
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:40px;">
            ${getActivePatients().length === 0 ? 'No hay pacientes cargados. Importa el archivo de pacientes o espera la carga automática.' : 'No se encontraron pacientes con ese filtro.'}
        </td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const safeProto = (p.protocolo || '').replace(/'/g, "\\'");
        return `
        <tr onclick="navigateToStudyFromPatient('${safeProto}')">
            <td style="font-weight:500;color:var(--text-primary);">
                <i class="fas fa-user" style="margin-right:4px;color:var(--text-muted);font-size:9px;"></i>${p.nombre || '-'}
            </td>
            <td style="font-family:monospace;">${p.rut || '-'}</td>
            <td><span style="color:var(--accent-blue);font-weight:500;">${p.protocolo || '-'}</span></td>
            <td>${p.medico || '-'}</td>
            <td>${p.coordinador || '-'}</td>
            <td>
                <span class="patient-estado-chip" style="font-size:9px;padding:2px 7px;color:${getPatientStatusColor(p.estado)};background:${getPatientStatusBg(p.estado)};">
                    ${p.estado || '-'}
                </span>
            </td>
            <td style="font-family:monospace;">${p.screening || '-'}</td>
        </tr>`;
    }).join('');
}

function renderDetailPatients(studyName) {
    const patients = getStudyPatients(studyName);
    const countEl = document.getElementById('detail-patient-count');
    const tbody = document.getElementById('detail-patients-tbody');

    countEl.textContent = `${patients.length} paciente${patients.length !== 1 ? 's' : ''}`;

    if (!patients.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:20px;font-size:12px;">Sin pacientes registrados para este estudio</td></tr>';
        return;
    }

    tbody.innerHTML = patients.map(p => `
        <tr>
            <td style="font-weight:500;color:var(--text-primary);">
                <i class="fas fa-user" style="margin-right:6px;color:var(--text-muted);font-size:10px;"></i>${p.nombre || '-'}
            </td>
            <td style="font-family:monospace;font-size:11px;">${p.rut || '-'}</td>
            <td style="font-size:12px;">${p.medico || '-'}</td>
            <td style="font-family:monospace;font-size:11px;text-align:center;">${p.screening || '-'}</td>
            <td style="font-size:11px;white-space:nowrap;">${p.fechaCI || '-'}</td>
            <td>
                <span class="patient-estado-chip" style="color:${getPatientStatusColor(p.estado)};background:${getPatientStatusBg(p.estado)};">
                    ${p.estado || '-'}
                </span>
            </td>
        </tr>
    `).join('');
}

function filterPatients(filter, el) {
    currentPatientFilter = filter;
    document.querySelectorAll('#patient-status-filters .filter-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    renderPacientesView();
}

function navigateToStudyFromPatient(protocolo) {
    const study = DATA.studies.find(s => studyMatchesProtocolo(s.name, protocolo));
    if (study) {
        openStudyDetail(study.id);
    }
}

async function autoLoadRegulatorio() {
    try {
        // Primary: use server API (no CDN/XLSX.js dependency)
        const resp = await fetch('/api/read-xlsx?kind=regulatorio');
        if (resp.ok) {
            const data = await resp.json();
            if (data.ok && data.rows && data.rows.length) {
                const sampleKeys = Object.keys(data.rows[0] || {});
                const estKey = sampleKeys.find(k => k.toLowerCase().trim() === 'estudio') || 'Estudio';
                REGULATORIO_DATA = data.rows.filter(r => r[estKey] && String(r[estKey]).trim());
                console.log(`Regulatorio: ${REGULATORIO_DATA.length} registros [hoja: ${data.sheet}]`);
                updateTablasUI();
                // Re-render if a study detail panel is already open
                if (currentStudyId) {
                    const study = DATA.studies.find(s => s.id === currentStudyId);
                    if (study) renderProtocolInfo(study.name);
                }
                return;
            }
        }
    } catch(e) { console.log('Auto-load regulatorio API:', e.message); }
    // Fallback: XLSX.js client-side (requires CDN)
    try {
        const resp2 = await fetch('data/regulatorio.xlsx');
        if (!resp2.ok) return;
        const ab = await resp2.arrayBuffer();
        if (typeof XLSX === 'undefined') return;
        const wb = XLSX.read(ab, { type: 'array', cellDates: true });
        const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('base de datos')) || wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        const allRows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false, range: 2 });
        REGULATORIO_DATA = allRows.filter(r => r['Estudio']);
        console.log(`Regulatorio (XLSX): ${REGULATORIO_DATA.length} registros [hoja: ${sheetName}]`);
        updateTablasUI();
        if (currentStudyId) {
            const study = DATA.studies.find(s => s.id === currentStudyId);
            if (study) renderProtocolInfo(study.name);
        }
    } catch(e2) { console.log('Regulatorio fallback XLSX:', e2.message); }
}

function findRegulatorioForStudy(studyName) {
    if (!REGULATORIO_DATA.length || !studyName) return null;
    // Resolve the actual 'Estudio' column key (case/whitespace insensitive)
    const estKey = Object.keys(REGULATORIO_DATA[0] || {}).find(k => k.toLowerCase().trim() === 'estudio') || 'Estudio';
    const norm = _normStudy(studyName);

    // Pass 1: exact normalized match
    for (const row of REGULATORIO_DATA) {
        const est = _normStudy(row[estKey]);
        if (!est) continue;
        if (norm === est) return row;
    }

    // Pass 2: one contains the other entirely
    for (const row of REGULATORIO_DATA) {
        const est = _normStudy(row[estKey]);
        if (!est) continue;
        if (norm.includes(est) || est.includes(norm)) return row;
    }

    // Pass 3: match by significant alphanumeric tokens (length >= 4)
    const tokens = studyName.split(/[\s\-_]+/).filter(p => p.length >= 4).map(p => p.toLowerCase());
    if (tokens.length) {
        let best = null;
        let bestCount = 0;
        for (const row of REGULATORIO_DATA) {
            const est = (row[estKey] || '').toLowerCase();
            const matchCount = tokens.filter(t => est.includes(t)).length;
            if (matchCount > bestCount) {
                bestCount = matchCount;
                best = row;
            }
        }
        if (best && bestCount >= 1) return best;
    }

    return null;
}

function renderProtocolInfo(studyName) {
    const container = document.getElementById('detail-protocol-info');
    const fields = document.getElementById('detail-protocol-fields');
    if (!container || !fields) return;

    // If regulatorio data not yet loaded, show loading state and trigger fetch
    if (!REGULATORIO_DATA.length) {
        container.style.display = '';
        fields.innerHTML = `<div style="color:var(--text-muted);font-size:12px;padding:4px 0;"><i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Cargando datos regulatorios…</div>`;
        autoLoadRegulatorio(); // will re-render via currentStudyId when done
        return;
    }

    const reg = findRegulatorioForStudy(studyName);
    if (!reg) {
        container.style.display = 'none';
        return;
    }
    container.style.display = '';

    // Dynamic column key resolver
    const fk = (...terms) => Object.keys(reg).find(k =>
        terms.some(t => k.toLowerCase().replace(/\s+/g,'').includes(t.toLowerCase().replace(/\s+/g,''))));

    const estKey   = fk('estudio')   || 'Estudio';
    const faseKey  = fk('fase')      || 'Fase';
    const patolKey = fk('patolog');
    const tipKey   = fk('tipificaci');
    const coordKey = fk('coordinadorcl','coordinadorcl','coordinadorbot') ||
                     Object.keys(reg).find(k => k.toLowerCase().startsWith('coordinador'));
    const piKey    = Object.keys(reg).find(k => k.trim() === 'PI') || fk('investigadorprincipal','pi');
    const regKey   = fk('regulatorio') || 'Regulatorio';
    const coKey    = Object.keys(reg).find(k => k.toLowerCase().includes('orden') && k.toLowerCase().includes('co'));
    const statusKey= fk('status','estado') || 'Status';
    const sponKey  = fk('sponsor','patrocinador');

    // SAE count from last process-all (keyed by canonical study name)
    const saeCount = (SAE_BY_STUDY && SAE_BY_STUDY[studyName] != null) ? SAE_BY_STUDY[studyName] : null;

    // Facturación mode from study data
    const _studyFact = _getStudyFacturacionMode(studyName);

    const items = [
        { label: 'Protocolo',    value: reg[estKey],                icon: 'fa-flask',                color: null },
        { label: 'Facturación',  value: _studyFact,                 icon: 'fa-file-invoice-dollar',  color: null, editable: 'facturacion' },
        { label: 'Fase',         value: reg[faseKey],               icon: 'fa-layer-group',           color: null },
        { label: 'Patología',    value: patolKey ? reg[patolKey] : null, icon: 'fa-disease',          color: null },
        { label: 'Tipificación', value: tipKey   ? reg[tipKey]   : null, icon: 'fa-map-marker-alt',  color: null },
        { label: 'Coordinador',  value: coordKey ? reg[coordKey] : null, icon: 'fa-user',             color: null },
        { label: 'Doctor (PI)',  value: piKey    ? reg[piKey]    : null, icon: 'fa-user-md',          color: null },
        { label: 'Sponsor',      value: sponKey  ? reg[sponKey]  : null, icon: 'fa-building',         color: null },
        { label: 'Regulatorio',  value: reg[regKey],                icon: 'fa-gavel',                 color: null },
        { label: 'CO (Finanzas)',value: coKey    ? reg[coKey]    : null, icon: 'fa-file-invoice-dollar', color: null },
        { label: 'Estado',       value: reg[statusKey],             icon: 'fa-info-circle',           color: null },
        { label: 'N° SAE',       value: saeCount != null ? String(saeCount) : null,
          icon: 'fa-exclamation-triangle', color: saeCount > 0 ? '#f59e0b' : '#22c55e' },
    ];
    const rendered = items
        .filter(it => it.value != null && String(it.value).trim() && String(it.value).trim().toLowerCase() !== 'none')
        .map(it => {
            const val = String(it.value).trim();
            const iconColor = it.color || 'var(--accent-blue)';
            const valColor  = it.color ? it.color : 'var(--text-primary)';
            const dblClick  = it.editable ? ` ondblclick="_toggleProtocolField('${it.editable}', this)" style="color:${valColor};font-weight:600;cursor:pointer;" title="Doble click para cambiar"` : ` style="color:${valColor};font-weight:600;"`;
            return `<div style="display:flex;align-items:center;gap:6px;padding:3px 0;">
                <i class="fas ${it.icon}" style="color:${iconColor};width:14px;text-align:center;font-size:11px;"></i>
                <span style="color:var(--text-muted);min-width:90px;">${it.label}:</span>
                <span${dblClick}>${val}</span>
            </div>`;
        }).join('');
    fields.innerHTML = rendered || '<div style="color:var(--text-muted);font-size:12px;">Sin datos de protocolo disponibles</div>';
}

async function autoLoadSAP() {
    if (SAP_ALL_ROWS && SAP_ALL_ROWS.length > 0) {
        SAP_ROW_COUNT = SAP_ALL_ROWS.length;
        updateTablasUI();
        return;
    }
    try {
        const resp = await fetch('/api/row-count?kind=sap');
        if (resp.ok) {
            const data = await resp.json();
            if (data.ok && data.count > 0) {
                SAP_ROW_COUNT = data.count;
                console.log(`SAP detected: ${SAP_ROW_COUNT} rows`);
                updateTablasUI();
            }
        }
    } catch(e) { console.log('Auto-load SAP count:', e.message); }
}

async function autoLoadPatients() {
    if (PATIENTS.length > 0) return; // Already loaded from localStorage
    // Primary: use server API (no CDN/XLSX.js dependency)
    try {
        const resp = await fetch('/api/read-xlsx?kind=pacientes');
        if (resp.ok) {
            const data = await resp.json();
            if (data.ok && data.rows && data.rows.length) {
                PATIENTS = parsePatientsFromRows(data.rows);
                savePatients(PATIENTS);
                _syncGeneratedSiciWithPatients(true);
                renderSidebar();
                console.log(`Pacientes (API): ${PATIENTS.length} [hoja: ${data.sheet}]`);
                // If a study detail is open, refresh patient list
                if (currentStudyId) {
                    const study = DATA.studies.find(s => s.id === currentStudyId);
                    if (study) renderDetailPatients(study.name);
                }
                return;
            }
        }
    } catch(e) { console.log('Auto-load patients API:', e.message); }
    // Fallback: XLSX.js client-side (requires CDN)
    try {
        const resp2 = await fetch('data/pacientes.xlsx');
        if (!resp2.ok) return;
        const ab = await resp2.arrayBuffer();
        if (typeof XLSX === 'undefined') return;
        const wb = XLSX.read(ab, { type: 'array', cellDates: true });
        const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('consolidado') && !n.toLowerCase().includes('historico') && !n.toLowerCase().includes('antiguo')) || wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });
        if (!rows || !rows.length) return;
        PATIENTS = parsePatientsFromRows(rows);
        savePatients(PATIENTS);
        _syncGeneratedSiciWithPatients(true);
        renderSidebar();
        console.log(`Pacientes (XLSX): ${PATIENTS.length} [hoja: ${sheetName}]`);
        if (currentStudyId) {
            const study = DATA.studies.find(s => s.id === currentStudyId);
            if (study) renderDetailPatients(study.name);
        }
    } catch(e2) { console.log('Pacientes fallback XLSX:', e2.message); }
}

async function autoLoadContracts() {
    // Load any existing contract files from data/contratos/ on server
    try {
        const resp = await fetch('/api/list-contracts');
        if (!resp.ok) return;
        const data = await resp.json();
        if (!data.ok || !data.files || !data.files.length) return;
        console.log(`Contratos: ${data.files.length} archivos encontrados.`);
        for (const fname of data.files) {
            try {
                const fileResp = await fetch(`data/contratos/${encodeURIComponent(fname)}`);
                if (!fileResp.ok) continue;
                const ab = await fileResp.arrayBuffer();
                if (typeof XLSX === 'undefined') continue;
                const wb = XLSX.read(new Uint8Array(ab), { type: 'array' });
                _parseContractWorkbook(wb, fname);
            } catch(e) { console.log(`Error loading contract ${fname}:`, e.message); }
        }
        if (SITE_COST_CONTRACTS.length) {
            document.getElementById('site-cost-file-status').textContent = `${SITE_COST_CONTRACTS.length} protocolo(s) con contrato cargados`;
            document.getElementById('site-cost-contracts-count').textContent = SITE_COST_CONTRACTS.length;
            // If Site Cost view is visible, refresh it
            if (document.getElementById('site-cost-section').style.display !== 'none') {
                renderSiteCostView();
            }
        }
    } catch(e) { console.log('Auto-load contracts:', e.message); }
}

// =========================================================
// DETAIL PANEL
// =========================================================

function openStudyDetail(studyId) {
    const study = DATA.studies.find(s => s.id === studyId);
    if (!study) return;

    currentStudyId = studyId;
    setChartsFilter(studyId);

    document.getElementById('detail-title').textContent = study.name;
    document.getElementById('detail-subtitle').textContent = `${study.type} · ${study.sponsor}`;

    // Progress (filtered by year range)
    const filteredPrest = study.prestaciones.filter(isInYearRange);
    const cobrado   = filteredPrest.filter(p => getEffectiveStatus(p) === 'cobrado').reduce((a,p) => a + ((p.total != null ? p.total : p.amount) || 0), 0);
    const pendiente = filteredPrest.filter(p => { const e = getEffectiveStatus(p); return e === 'pendiente' || e === 'no_sap'; }).reduce((a,p) => a + ((p.total != null ? p.total : p.amount) || 0), 0);
    const castigar  = filteredPrest.filter(p => getEffectiveStatus(p) === 'x_castigar').reduce((a,p) => a + ((p.total != null ? p.total : p.amount) || 0), 0);
    const total     = cobrado + pendiente + castigar;

    document.getElementById('detail-progress').innerHTML = `
        <div class="progress-bar-container">
            <div class="progress-label">
                <span style="color:#22c55e;">Cobrado ${formatDashMoney(cobrado)}</span>
                <span style="color:var(--text-muted);">${total ? Math.round(cobrado/total*100) : 0}%</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width:${total ? cobrado/total*100 : 0}%;background:linear-gradient(90deg,#22c55e,#16a34a);"></div>
            </div>
        </div>
        <div class="progress-bar-container" style="margin-top:10px;">
            <div class="progress-label">
                <span style="color:#eab308;">Pendiente ${formatDashMoney(pendiente)}</span>
                <span style="color:var(--text-muted);">${total ? Math.round(pendiente/total*100) : 0}%</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width:${total ? pendiente/total*100 : 0}%;background:linear-gradient(90deg,#eab308,#ca8a04);"></div>
            </div>
        </div>
        ${castigar > 0 ? `
        <div class="progress-bar-container" style="margin-top:10px;">
            <div class="progress-label">
                <span style="color:#ef4444;">Castigar ${formatDashMoney(castigar)}</span>
                <span style="color:var(--text-muted);">${total ? Math.round(castigar/total*100) : 0}%</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width:${total ? castigar/total*100 : 0}%;background:linear-gradient(90deg,#ef4444,#dc2626);"></div>
            </div>
        </div>` : ''}
    `;

    // Prestaciones table (filtered by year range)
    const tbody = document.getElementById('prestacion-tbody');
    tbody.innerHTML = filteredPrest.map(p => `
        <tr>
            <td style="font-weight:500;color:var(--text-primary);">${p.desc}</td>
            <td style="font-weight:600;">${formatMoney((p.total != null ? p.total : p.amount) || 0)}</td>
            <td>
                <span class="status-dot ${getEffectiveStatus(p)}">${getStatusLabel(getEffectiveStatus(p))}</span>
            </td>
            <td>${p.date}</td>
            <td style="white-space:nowrap;">
                <button class="edit-btn" onclick="cyclePrestacionStatus(${study.id}, ${p.id})" title="Cambiar estado">
                    <i class="fas fa-sync-alt"></i>
                </button>
                <button class="delete-btn" onclick="deletePrestacion(${study.id}, ${p.id})" title="Eliminar">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');

    document.getElementById('detail-cobrado').textContent = formatMoney(cobrado);
    document.getElementById('detail-pendiente').textContent = formatMoney(pendiente + castigar);

    // Prestaciones count badge
    const prestCountEl = document.getElementById('detail-prest-count');
    if (prestCountEl) prestCountEl.textContent = `(${filteredPrest.length})`;

    // Render protocol info from regulatorio
    renderProtocolInfo(study.name);

    // Render patients for this study
    renderDetailPatients(study.name);

    // Reset Prestaciones to collapsed state
    _detailPrestOpen = false;
    const _prestWrap = document.getElementById('detail-prest-collapsible');
    const _prestChev = document.getElementById('detail-prest-chevron');
    if (_prestWrap) _prestWrap.style.display = 'none';
    if (_prestChev) _prestChev.style.transform = 'rotate(-90deg)';

    document.getElementById('detail-panel').classList.add('open');
    document.getElementById('overlay').classList.add('open');
}

function closeDetail() {
    document.getElementById('detail-panel').classList.remove('open');
    document.getElementById('overlay').classList.remove('open');
    currentStudyId = null;
    clearChartsFilter();
}

let _detailPrestOpen = false;
function _toggleDetailPrestaciones() {
    _detailPrestOpen = !_detailPrestOpen;
    const wrap = document.getElementById('detail-prest-collapsible');
    const chev = document.getElementById('detail-prest-chevron');
    if (wrap) wrap.style.display = _detailPrestOpen ? '' : 'none';
    if (chev) chev.style.transform = _detailPrestOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
}

function _onDetailFacturacionChange(mode) {
    if (!currentStudyId) return;
    const study = DATA.studies.find(s => s.id === currentStudyId);
    if (!study) return;
    study.facturacion = _normalizeFacturacionMode(mode);
    saveData(DATA);
}

function _toggleProtocolField(field, spanEl) {
    if (field !== 'facturacion' || !currentStudyId) return;
    const study = DATA.studies.find(s => s.id === currentStudyId);
    if (!study) return;
    const cur = _normalizeFacturacionMode(study.facturacion);
    const next = cur === 'Bruto' ? 'Neto' : 'Bruto';
    study.facturacion = next;
    saveData(DATA);
    spanEl.textContent = next;
    showUpdateMessage(`Facturación: ${next}`);
}

function cyclePrestacionStatus(studyId, prestId) {
    const study = DATA.studies.find(s => s.id === studyId);
    if (!study) return;
    const p = study.prestaciones.find(p => p.id === prestId);
    if (!p) return;

    p.status = p.status === 'cobrado' ? 'pendiente' : 'cobrado';
    saveData(DATA);
    refreshAll();
    openStudyDetail(studyId);
}

async function deletePrestacion(studyId, prestId) {
    const ok = await _customConfirm('¿Eliminar esta prestación?', { title: 'Eliminar Prestación', accent: '#ef4444' });
    if (!ok) return;
    const study = DATA.studies.find(s => s.id === studyId);
    if (!study) return;
    study.prestaciones = study.prestaciones.filter(p => p.id !== prestId);
    saveData(DATA);
    refreshAll();
    openStudyDetail(studyId);
}

// =========================================================
// MODALS
// =========================================================

function openAddStudyModal() {
    document.getElementById('add-study-modal').classList.add('open');
}
function closeAddStudyModal() {
    document.getElementById('add-study-modal').classList.remove('open');
}

function addStudy() {
    const name = document.getElementById('new-study-name').value.trim();
    if (!name) { alert('Ingresa el nombre del estudio'); return; }

    const maxId = DATA.studies.reduce((m, s) => Math.max(m, s.id), 0);
    DATA.studies.push({
        id: maxId + 1,
        name: name,
        type: document.getElementById('new-study-type').value,
        facturacion: _normalizeFacturacionMode(document.getElementById('new-study-facturacion')?.value),
        sponsor: document.getElementById('new-study-sponsor').value.trim() || 'Sin asignar',
        color: STUDY_COLORS[DATA.studies.length % STUDY_COLORS.length],
        prestaciones: []
    });

    saveData(DATA);
    closeAddStudyModal();
    refreshAll();

    // Clear form
    document.getElementById('new-study-name').value = '';
    document.getElementById('new-study-sponsor').value = '';
    if (document.getElementById('new-study-facturacion')) document.getElementById('new-study-facturacion').value = DEFAULT_FACTURACION_MODE;
}

function openAddPrestacionModal() {
    document.getElementById('new-p-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('add-prestacion-modal').classList.add('open');
}

function closeAddPrestacionModal() {
    document.getElementById('add-prestacion-modal').classList.remove('open');
}

function addPrestacion() {
    if (!currentStudyId) return;
    const study = DATA.studies.find(s => s.id === currentStudyId);
    if (!study) return;

    const desc = document.getElementById('new-p-desc').value.trim();
    const amount = parseInt(document.getElementById('new-p-amount').value);
    if (!desc || !amount) { alert('Completa descripción y monto'); return; }

    const maxId = study.prestaciones.reduce((m, p) => Math.max(m, p.id), 0);
    study.prestaciones.push({
        id: maxId + 1,
        desc: desc,
        amount: amount,
        status: document.getElementById('new-p-status').value,
        date: document.getElementById('new-p-date').value
    });

    saveData(DATA);
    closeAddPrestacionModal();
    refreshAll();
    openStudyDetail(currentStudyId);

    // Clear
    document.getElementById('new-p-desc').value = '';
    document.getElementById('new-p-amount').value = '';
}

// =========================================================
// NAV
// =========================================================

function showOverview() {
    document.getElementById('page-title').textContent = 'Resumen General';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[0].classList.add('active');
    document.getElementById('summary-cards').style.display = '';
    document.querySelector('.charts-row').style.display = '';
    document.getElementById('pending-section').style.display = '';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showPending() {
    document.getElementById('page-title').textContent = 'Pendientes de Cobro';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[1].classList.add('active');
    document.getElementById('summary-cards').style.display = '';
    document.querySelector('.charts-row').style.display = '';
    document.getElementById('pending-section').style.display = '';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    // Auto-expand the pending list
    if (!_pendingSectionOpen) {
        _pendingSectionOpen = true;
        document.getElementById('pending-list').style.display = '';
        document.getElementById('pending-chevron').style.transform = 'rotate(0deg)';
    }
    document.getElementById('pending-section').scrollIntoView({ behavior: 'smooth' });
    clearChartsFilter();
}

function showPacientes() {
    document.getElementById('page-title').textContent = 'Pacientes';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[2].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'block';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    renderPacientesView();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showSiteCost() {
    document.getElementById('page-title').textContent = 'Contrato';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[6].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'block';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    renderSiteCostView();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showPagoSponsor() {
    document.getElementById('page-title').textContent = 'Pago vs Contrato';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[8].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'block';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    renderPagoSponsorView();
    _renderAuthHistory();
    _renderPagoStudyCards();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showBudget() {
    document.getElementById('page-title').textContent = 'Budget';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[7].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'block';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    _populateBudgetStudySelector();
    renderBudgetView();
    clearChartsFilter();
        const diff = Math.ceil((event.date - todayDate) / 86400000);

function showCtScan() {
    document.getElementById('page-title').textContent = 'FOLIO / CAJA';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[3].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'block';
    document.getElementById('ct-scan-section').style.display = 'block';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    renderFolioCajaCards();
    renderCtScanCard();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showSaeAe() {
    document.getElementById('page-title').textContent = 'SAE / AE';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[4].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'block';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    _renderSaeAeView();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showPresupuestos() {
    document.getElementById('page-title').textContent = 'PRESUPUESTO';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[5].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'block';
    _renderPresupuestosView();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCambioBP() {
    document.getElementById('page-title').textContent = 'Cambio BP';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.getElementById('solicitud-cambio-bp')?.classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'block';
    document.getElementById('diccionario-section').style.display = 'none';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    renderCambioBPSection();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showDiccionarioCode() {
    document.getElementById('page-title').textContent = 'Diccionario CODE';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.sidebar .study-item')[9].classList.add('active');
    document.getElementById('summary-cards').style.display = 'none';
    document.querySelector('.charts-row').style.display = 'none';
    document.getElementById('pending-section').style.display = 'none';
    document.getElementById('patients-section').style.display = 'none';
    document.getElementById('site-cost-section').style.display = 'none';
    document.getElementById('budget-section').style.display = 'none';
    document.getElementById('pago-sponsor-section').style.display = 'none';
    document.getElementById('folio-caja-section').style.display = 'none';
    document.getElementById('ct-scan-section').style.display = 'none';
    document.getElementById('sae-ae-section').style.display = 'none';
    document.getElementById('presupuestos-section').style.display = 'none';
    document.getElementById('cambio-bp-section').style.display = 'none';
    document.getElementById('diccionario-section').style.display = 'block';
    document.getElementById('coord-panel-section').style.display = 'none';
    document.getElementById('coord-pacientes-section').style.display = 'none';
    document.getElementById('coord-reclutamiento-section').style.display = 'none';
    document.getElementById('reg-panel-section').style.display = 'none';
    document.getElementById('reg-protocolos-section').style.display = 'none';
    _renderDiccionarioTable();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================
// HELPER: hide all content sections
// =========================================================
function _hideAllContentSections() {
    const ids = ['summary-cards','pending-section','patients-section','site-cost-section',
        'budget-section','pago-sponsor-section','folio-caja-section','ct-scan-section',
        'sae-ae-section','presupuestos-section','cambio-bp-section','diccionario-section',
        'coord-panel-section','coord-planificacion-section','coord-pacientes-section','coord-reclutamiento-section',
        'reg-panel-section','reg-protocolos-section'];
    ids.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
    const cr = document.querySelector('.charts-row'); if (cr) cr.style.display = 'none';
}

// =========================================================
// COORDINACIÓN – show functions
// =========================================================
function showCoordPanel() {
    document.getElementById('page-title').textContent = 'Panel de Coordinación';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    _hideAllContentSections();
    document.getElementById('coord-panel-section').style.display = 'block';
    _renderCoordPanel();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCoordPlanificacion() {
    document.getElementById('page-title').textContent = 'Planificación de Visitas';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    _hideAllContentSections();
    document.getElementById('coord-planificacion-section').style.display = 'block';
    _populateCoordCalendarFilters();
    _renderCoordPlanificacion();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCoordPacientes() {
    document.getElementById('page-title').textContent = 'Gestión de Pacientes';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    _hideAllContentSections();
    document.getElementById('coord-pacientes-section').style.display = 'block';
    _populateCoordFilters();
    _renderCoordPacientes();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCoordReclutamiento() {
    document.getElementById('page-title').textContent = 'Reclutamiento';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    _hideAllContentSections();
    document.getElementById('coord-reclutamiento-section').style.display = 'block';
    _renderCoordReclutamiento();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================
// REGULATORIO – show functions
// =========================================================
function showRegPanel() {
    document.getElementById('page-title').textContent = 'Panel Regulatorio';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    _hideAllContentSections();
    document.getElementById('reg-panel-section').style.display = 'block';
    _renderRegPanel();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showRegProtocolos() {
    document.getElementById('page-title').textContent = 'Protocolos';
    document.querySelectorAll('.sidebar .study-item').forEach(i => i.classList.remove('active'));
    _hideAllContentSections();
    document.getElementById('reg-protocolos-section').style.display = 'block';
    _populateRegFilters();
    _renderRegProtocolos();
    clearChartsFilter();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

(function _patchLegacyViewsForCoordCalendar() {
    const names = ['showOverview', 'showPending', 'showPacientes', 'showSiteCost', 'showPagoSponsor', 'showBudget', 'showCtScan', 'showSaeAe', 'showPresupuestos', 'showCambioBP', 'showDiccionarioCode'];
    names.forEach(name => {
        const original = window[name];
        if (typeof original !== 'function') return;
        window[name] = function patchedLegacyView(...args) {
            const plan = document.getElementById('coord-planificacion-section');
            if (plan) plan.style.display = 'none';
            return original.apply(this, args);
        };
    });
})();

// =========================================================
// COORDINACIÓN – render functions
// =========================================================
function _getCoordPatients() {
    return (PATIENTS || []).filter(p => p.nombre || p.rut);
}

let COORD_CALENDAR_STATE = { month: new Date(new Date().getFullYear(), new Date().getMonth(), 1) };

function _coordStartOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function _coordParseDate(value) {
    if (!value) return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
    const raw = String(value).trim();
    if (!raw) return null;
    const match = raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})$/);
    if (match) {
        const day = Number(match[1]);
        const month = Number(match[2]) - 1;
        let year = Number(match[3]);
        if (year < 100) year += 2000;
        const parsed = new Date(year, month, day);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

function _coordFmtDate(date) {
    return date.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

function _coordFmtMonth(date) {
    return date.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
}

function _coordAddDays(date, days) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
}

function _coordAddMonths(date, months) {
    return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function _getCoordVisitEvents() {
    const patients = _getCoordPatients();
    const events = [];
    patients.forEach(patient => {
        const patientName = patient.nombre || 'Paciente sin nombre';
        const study = patient.protocolo || 'Sin Protocolo';
        const status = String(patient.estado || '').trim();
        const ciDate = _coordParseDate(patient.fechaCI);
        const randomDate = _coordParseDate(patient.fechaRandomizacion);

        if (ciDate) {
            events.push({
                date: ciDate,
                type: 'ci',
                title: 'Consentimiento informado',
                patient: patientName,
                rut: patient.rut || '',
                study,
                coordinator: patient.coordinador || '',
                status,
                detail: 'Firma CI registrada'
            });
        }

        if (randomDate) {
            events.push({
                date: randomDate,
                type: 'random',
                title: 'Randomización',
                patient: patientName,
                rut: patient.rut || '',
                study,
                coordinator: patient.coordinador || '',
                status,
                detail: patient.randomizacion ? `N° ${patient.randomizacion}` : 'Visita de randomización'
            });

            if (status.toLowerCase().includes('tratamiento')) {
                for (let visitIndex = 1; visitIndex <= 6; visitIndex += 1) {
                    events.push({
                        date: _coordAddDays(randomDate, visitIndex * 28),
                        type: 'visit',
                        title: `Visita ${visitIndex}`,
                        patient: patientName,
                        rut: patient.rut || '',
                        study,
                        coordinator: patient.coordinador || '',
                        status,
                        detail: 'Control proyectado cada 28 días'
                    });
                }
            }
        } else if (ciDate && status.toLowerCase().includes('screening')) {
            events.push({
                date: _coordAddDays(ciDate, 7),
                type: 'screening',
                title: 'Seguimiento screening',
                patient: patientName,
                rut: patient.rut || '',
                study,
                coordinator: patient.coordinador || '',
                status,
                detail: 'Revisión proyectada a 7 días desde CI'
            });
        }
    });
    return events.sort((a, b) => a.date - b.date || a.patient.localeCompare(b.patient));
}

function _populateCoordCalendarFilters() {
    const patients = _getCoordPatients();
    const studies = [...new Set(patients.map(p => p.protocolo).filter(Boolean))].sort();
    const patientOptions = [...new Map(patients.filter(p => p.nombre).map(p => [`${p.nombre}|||${p.rut || ''}`, p])).values()]
        .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || '')));
    const studySelect = document.getElementById('coord-calendar-study-filter');
    const patientSelect = document.getElementById('coord-calendar-patient-filter');
    const currentStudy = studySelect.value;
    const currentPatient = patientSelect.value;
    studySelect.innerHTML = '<option value="">Todos los estudios</option>' + studies.map(study => `<option value="${study}">${study}</option>`).join('');
    patientSelect.innerHTML = '<option value="">Todos los pacientes</option>' + patientOptions.map(patient => {
        const val = `${patient.nombre || ''}|||${patient.rut || ''}`;
        const label = patient.rut ? `${patient.nombre} · ${patient.rut}` : patient.nombre;
        return `<option value="${val}">${label}</option>`;
    }).join('');
    studySelect.value = currentStudy;
    patientSelect.value = currentPatient;
}

function _resetCoordCalendarMonth() {
    COORD_CALENDAR_STATE.month = _coordStartOfMonth(new Date());
    _renderCoordPlanificacion();
}

function _changeCoordCalendarMonth(delta) {
    COORD_CALENDAR_STATE.month = _coordAddMonths(COORD_CALENDAR_STATE.month, delta);
    _renderCoordPlanificacion();
}

function _renderCoordPlanificacion() {
    const monthStart = _coordStartOfMonth(COORD_CALENDAR_STATE.month || new Date());
    COORD_CALENDAR_STATE.month = monthStart;
    const studyFilter = document.getElementById('coord-calendar-study-filter')?.value || '';
    const patientFilter = document.getElementById('coord-calendar-patient-filter')?.value || '';
    const typeFilter = document.getElementById('coord-calendar-type-filter')?.value || '';
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
    const allEvents = _getCoordVisitEvents();
    const filteredEvents = allEvents.filter(event => {
        if (studyFilter && event.study !== studyFilter) return false;
        if (patientFilter) {
            const [patientName, rut] = patientFilter.split('|||');
            if (event.patient !== patientName) return false;
            if ((rut || '') !== (event.rut || '')) return false;
        }
        if (typeFilter && event.type !== typeFilter) return false;
        return true;
    });
    const monthEvents = filteredEvents.filter(event => event.date >= monthStart && event.date <= monthEnd);
    const today = new Date();
    const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const upcomingWeekCount = filteredEvents.filter(event => {
        const diff = Math.ceil((event.date - todayDate) / 86400000);
        return diff >= 0 && diff <= 7;
    }).length;

    document.getElementById('coord-calendar-month-label').textContent = _coordFmtMonth(monthStart);
    document.getElementById('coord-calendar-summary').innerHTML = [
        { label: 'Eventos del Mes', value: monthEvents.length, icon: 'fa-calendar-check', color: '#60a5fa' },
        { label: 'Pacientes con Agenda', value: new Set(monthEvents.map(event => `${event.patient}|||${event.rut || ''}`)).size, icon: 'fa-users', color: '#22c55e' },
        { label: 'Estudios del Mes', value: new Set(monthEvents.map(event => event.study)).size, icon: 'fa-flask', color: '#a78bfa' },
        { label: 'Próximos 7 días', value: upcomingWeekCount, icon: 'fa-bell', color: '#f59e0b' },
    ].map(card => `
        <div class="card" style="padding:16px 18px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                <div style="width:36px;height:36px;border-radius:10px;background:${card.color}20;display:flex;align-items:center;justify-content:center;">
                    <i class="fas ${card.icon}" style="color:${card.color};font-size:14px;"></i>
                </div>
                <span style="font-size:11px;color:var(--text-muted);font-weight:500;">${card.label}</span>
            </div>
            <div style="font-size:28px;font-weight:700;color:var(--text-primary);">${card.value}</div>
        </div>`).join('');

    document.getElementById('coord-calendar-legend').innerHTML = [
        ['ci', 'CI'], ['random', 'Randomización'], ['visit', 'Visita'], ['screening', 'Screening']
    ].map(([type, label]) => `<span class="coord-event-chip ${type}" style="padding:4px 8px;">${label}</span>`).join('');

    const weekdayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const firstGridDate = new Date(monthStart);
    const offset = (monthStart.getDay() + 6) % 7;
    firstGridDate.setDate(monthStart.getDate() - offset);
    const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
    const eventsByDay = new Map();
    monthEvents.forEach(event => {
        const key = `${event.date.getFullYear()}-${event.date.getMonth()}-${event.date.getDate()}`;
        const items = eventsByDay.get(key) || [];
        items.push(event);
        eventsByDay.set(key, items);
    });
    const gridParts = [];
    weekdayNames.forEach(name => {
        gridParts.push(`<div class="coord-calendar-weekday">${name}</div>`);
    });
    for (let index = 0; index < 42; index += 1) {
        const cellDate = new Date(firstGridDate);
        cellDate.setDate(firstGridDate.getDate() + index);
        const key = `${cellDate.getFullYear()}-${cellDate.getMonth()}-${cellDate.getDate()}`;
        const dayEvents = (eventsByDay.get(key) || []).slice(0, 3);
        const extraCount = (eventsByDay.get(key) || []).length - dayEvents.length;
        const classes = ['coord-calendar-day'];
        if (cellDate.getMonth() !== monthStart.getMonth()) classes.push('outside');
        if (key === todayKey) classes.push('today');
        gridParts.push(`
            <div class="${classes.join(' ')}">
                <div class="coord-calendar-date">
                    <span>${cellDate.getDate()}</span>
                    ${eventsByDay.has(key) ? `<span style="font-size:9px;color:var(--text-muted);">${(eventsByDay.get(key) || []).length}</span>` : ''}
                </div>
                <div class="coord-calendar-events">
                    ${dayEvents.map(event => `<div class="coord-event-chip ${event.type}"><strong>${event.title}</strong><span class="meta">${event.patient} · ${event.study}</span></div>`).join('')}
                    ${extraCount > 0 ? `<div style="font-size:10px;color:var(--text-muted);padding:0 2px;">+${extraCount} más</div>` : ''}
                </div>
            </div>`);
    }
    document.getElementById('coord-calendar-grid').innerHTML = gridParts.join('');

    const agenda = monthEvents.slice().sort((a, b) => a.date - b.date || a.patient.localeCompare(b.patient));
    document.getElementById('coord-agenda-count-pill').textContent = `${agenda.length} evento${agenda.length !== 1 ? 's' : ''}`;
    document.getElementById('coord-agenda-list').innerHTML = agenda.length ? agenda.map(event => `
        <div class="coord-agenda-item">
            <div class="top">
                <span class="title">${event.title}</span>
                <span class="coord-event-chip ${event.type}" style="padding:4px 8px;white-space:nowrap;">${_coordFmtDate(event.date)}</span>
            </div>
            <div class="sub"><strong style="color:var(--text-primary);">${event.patient}</strong> · ${event.study}</div>
            <div class="sub">${event.detail}${event.coordinator ? ` · Coord. ${event.coordinator}` : ''}${event.status ? ` · ${event.status}` : ''}</div>
        </div>`).join('') : '<div style="padding:26px 12px;text-align:center;color:var(--text-muted);font-size:12px;">No hay visitas en este mes con los filtros seleccionados.</div>';
}

function _renderCoordPanel() {
    const pts = _getCoordPatients();
    const total = pts.length;
    const enTrat = pts.filter(p => (p.estado||'').toLowerCase().includes('tratamiento')).length;
    const enScr  = pts.filter(p => (p.estado||'').toLowerCase().includes('screening')).length;
    const enSeg  = pts.filter(p => (p.estado||'').toLowerCase().includes('seguimiento')).length;
    const sf     = pts.filter(p => (p.estado||'').toLowerCase().includes('screen failure')).length;

    // Summary cards
    const cardsEl = document.getElementById('coord-summary-cards');
    cardsEl.innerHTML = [
        { label: 'Total Pacientes', value: total, icon: 'fa-users', color: 'var(--accent-blue)' },
        { label: 'En Tratamiento',  value: enTrat, icon: 'fa-heartbeat', color: '#22c55e' },
        { label: 'En Screening',    value: enScr,  icon: 'fa-search', color: '#eab308' },
        { label: 'En Seguimiento',  value: enSeg,  icon: 'fa-eye', color: 'var(--accent-cyan)' },
        { label: 'Screen Failure',  value: sf,      icon: 'fa-times-circle', color: '#ef4444' },
    ].map(c => `
        <div class="card" style="padding:16px 20px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                <div style="width:36px;height:36px;border-radius:10px;background:${c.color}20;display:flex;align-items:center;justify-content:center;">
                    <i class="fas ${c.icon}" style="color:${c.color};font-size:14px;"></i>
                </div>
                <span style="font-size:11px;color:var(--text-muted);font-weight:500;">${c.label}</span>
            </div>
            <div style="font-size:28px;font-weight:700;color:var(--text-primary);">${c.value}</div>
        </div>
    `).join('');

    // Chart: patients by study
    const byStudy = {};
    pts.forEach(p => { const s = p.protocolo || 'Sin Protocolo'; byStudy[s] = (byStudy[s]||0)+1; });
    const studyEntries = Object.entries(byStudy).sort((a,b) => b[1]-a[1]);
    const colors = ['#6366f1','#22c55e','#eab308','#ef4444','#06b6d4','#a855f7','#f97316','#ec4899','#14b8a6','#8b5cf6'];
    document.getElementById('coord-chart-by-study').innerHTML = studyEntries.length ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
            ${studyEntries.map((e,i) => {
                const pct = total ? Math.round(e[1]/total*100) : 0;
                const col = colors[i % colors.length];
                return `<div style="display:flex;align-items:center;gap:8px;">
                    <span style="min-width:120px;font-size:11px;color:var(--text-muted);text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${e[0]}">${e[0]}</span>
                    <div style="flex:1;height:22px;background:var(--bg-primary);border-radius:6px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:${col};border-radius:6px;min-width:2px;"></div>
                    </div>
                    <span style="min-width:40px;font-size:11px;font-weight:600;color:var(--text-primary);">${e[1]}</span>
                </div>`;
            }).join('')}
        </div>
    ` : '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:40px;">Sin datos de pacientes</div>';

    // Chart: patients by status
    const byStatus = {};
    pts.forEach(p => { const s = p.estado || 'Sin Estado'; byStatus[s] = (byStatus[s]||0)+1; });
    const statusEntries = Object.entries(byStatus).sort((a,b) => b[1]-a[1]);
    const statusColors = { 'en tratamiento':'#22c55e', 'en screening':'#eab308', 'en seguimiento':'#06b6d4', 'screen failure':'#ef4444' };
    document.getElementById('coord-chart-by-status').innerHTML = statusEntries.length ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
            ${statusEntries.map(e => {
                const pct = total ? Math.round(e[1]/total*100) : 0;
                const col = statusColors[e[0].toLowerCase()] || '#94a3b8';
                return `<div style="display:flex;align-items:center;gap:8px;">
                    <span style="min-width:120px;font-size:11px;color:var(--text-muted);text-align:right;">${e[0]}</span>
                    <div style="flex:1;height:22px;background:var(--bg-primary);border-radius:6px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:${col};border-radius:6px;min-width:2px;"></div>
                    </div>
                    <span style="min-width:40px;font-size:11px;font-weight:600;color:var(--text-primary);">${e[1]} (${pct}%)</span>
                </div>`;
            }).join('')}
        </div>
    ` : '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:40px;">Sin datos</div>';

    // Coordinators table
    const byCoord = {};
    pts.forEach(p => {
        const c = p.coordinador || 'Sin Coordinador';
        if (!byCoord[c]) byCoord[c] = { total:0, studies: new Set(), trat:0, scr:0, seg:0 };
        byCoord[c].total++;
        if (p.protocolo) byCoord[c].studies.add(p.protocolo);
        const e = (p.estado||'').toLowerCase();
        if (e.includes('tratamiento')) byCoord[c].trat++;
        if (e.includes('screening')) byCoord[c].scr++;
        if (e.includes('seguimiento')) byCoord[c].seg++;
    });
    const coordEntries = Object.entries(byCoord).sort((a,b) => b[1].total - a[1].total);
    document.getElementById('coord-coordinators-pill').textContent = coordEntries.length + ' coordinadores';
    document.getElementById('coord-coordinators-tbody').innerHTML = coordEntries.length ? coordEntries.map(([name,d]) => `
        <tr>
            <td style="font-weight:500;">${name}</td>
            <td style="font-weight:700;">${d.total}</td>
            <td>${[...d.studies].join(', ')}</td>
            <td><span style="color:#22c55e;font-weight:600;">${d.trat}</span></td>
            <td><span style="color:#eab308;font-weight:600;">${d.scr}</span></td>
            <td><span style="color:#06b6d4;font-weight:600;">${d.seg}</span></td>
        </tr>
    `).join('') : '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-muted);">Sin datos de coordinadores</td></tr>';
}

function _populateCoordFilters() {
    const pts = _getCoordPatients();
    const studies = [...new Set(pts.map(p => p.protocolo).filter(Boolean))].sort();
    const coords  = [...new Set(pts.map(p => p.coordinador).filter(Boolean))].sort();
    const selStudy = document.getElementById('coord-pac-filter-study');
    const selCoord = document.getElementById('coord-pac-filter-coord');
    const curStudy = selStudy.value;
    const curCoord = selCoord.value;
    selStudy.innerHTML = '<option value="">Todos los estudios</option>' + studies.map(s => `<option value="${s}">${s}</option>`).join('');
    selCoord.innerHTML = '<option value="">Todos los coordinadores</option>' + coords.map(c => `<option value="${c}">${c}</option>`).join('');
    selStudy.value = curStudy;
    selCoord.value = curCoord;
}

function _renderCoordPacientes() {
    const search = (document.getElementById('coord-pac-search')?.value || '').toLowerCase().trim();
    const fStudy  = document.getElementById('coord-pac-filter-study')?.value || '';
    const fStatus = document.getElementById('coord-pac-filter-status')?.value || '';
    const fCoord  = document.getElementById('coord-pac-filter-coord')?.value || '';
    let pts = _getCoordPatients();

    if (fStudy) pts = pts.filter(p => p.protocolo === fStudy);
    if (fCoord) pts = pts.filter(p => p.coordinador === fCoord);
    if (fStatus) {
        if (fStatus === 'otros') {
            const main = ['tratamiento','screening','seguimiento'];
            pts = pts.filter(p => !main.some(m => (p.estado||'').toLowerCase().includes(m)));
        } else {
            pts = pts.filter(p => (p.estado||'').toLowerCase().includes(fStatus.toLowerCase()));
        }
    }
    if (search) {
        pts = pts.filter(p =>
            (p.nombre||'').toLowerCase().includes(search) || (p.rut||'').toLowerCase().includes(search) ||
            (p.protocolo||'').toLowerCase().includes(search) || (p.coordinador||'').toLowerCase().includes(search) ||
            (p.medico||'').toLowerCase().includes(search));
    }

    document.getElementById('coord-pac-count-pill').textContent = `${pts.length} paciente${pts.length!==1?'s':''}`;
    const tbody = document.getElementById('coord-pac-tbody');
    if (!pts.length) {
        tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:40px;">${_getCoordPatients().length === 0 ? 'No hay pacientes cargados.' : 'No se encontraron pacientes con ese filtro.'}</td></tr>`;
        return;
    }
    tbody.innerHTML = pts.map(p => `
        <tr>
            <td style="font-weight:500;"><i class="fas fa-user" style="margin-right:4px;color:var(--text-muted);font-size:9px;"></i>${p.nombre||'-'}</td>
            <td style="font-family:monospace;font-size:10px;">${p.rut||'-'}</td>
            <td><span style="color:var(--accent-blue);font-weight:500;">${p.protocolo||'-'}</span></td>
            <td>${p.coordinador||'-'}</td>
            <td>${p.medico||'-'}</td>
            <td><span style="font-size:10px;padding:2px 8px;border-radius:8px;color:${getPatientStatusColor(p.estado)};background:${getPatientStatusBg(p.estado)};font-weight:600;">${p.estado||'-'}</span></td>
            <td style="font-size:10px;">${p.fechaCI||'-'}</td>
            <td style="font-family:monospace;font-size:10px;">${p.screening||'-'}</td>
            <td style="font-size:10px;">${p.fechaRandomizacion||'-'}</td>
            <td style="font-family:monospace;font-size:10px;">${p.randomizacion||'-'}</td>
            <td style="font-size:10px;">${p.viaAdmin||'-'}</td>
        </tr>
    `).join('');
}

function _downloadCoordPacientesCSV() {
    const pts = _getCoordPatients();
    if (!pts.length) return;
    const headers = ['Paciente','RUT','Protocolo','Coordinador','Médico','Estado','Fecha CI','N° Screening','Fecha Random.','N° Random.','Vía Admin.'];
    const rows = pts.map(p => [p.nombre,p.rut,p.protocolo,p.coordinador,p.medico,p.estado,p.fechaCI,p.screening,p.fechaRandomizacion,p.randomizacion,p.viaAdmin].map(v => `"${(v||'').replace(/"/g,'""')}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF'+csv], {type:'text/csv;charset=utf-8;'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `Pacientes_Coordinacion_${getDateSuffix()}.csv`; a.click();
}

function _renderCoordReclutamiento() {
    const pts = _getCoordPatients();
    const byStudy = {};
    pts.forEach(p => {
        const s = p.protocolo || 'Sin Protocolo';
        if (!byStudy[s]) byStudy[s] = { screening: 0, randomized: 0, tratamiento: 0, sf: 0, total: 0 };
        byStudy[s].total++;
        const e = (p.estado||'').toLowerCase();
        if (p.screening) byStudy[s].screening++;
        if (p.randomizacion || p.fechaRandomizacion) byStudy[s].randomized++;
        if (e.includes('tratamiento')) byStudy[s].tratamiento++;
        if (e.includes('screen failure')) byStudy[s].sf++;
    });

    const totalScr = Object.values(byStudy).reduce((s,d)=>s+d.screening,0);
    const totalRand = Object.values(byStudy).reduce((s,d)=>s+d.randomized,0);
    const totalTrat = Object.values(byStudy).reduce((s,d)=>s+d.tratamiento,0);
    const globalRate = totalScr ? Math.round(totalRand/totalScr*100) : 0;

    // Summary cards
    document.getElementById('coord-recl-summary').innerHTML = [
        { label: 'Screened', value: totalScr, icon: 'fa-search', color: '#eab308' },
        { label: 'Randomizados', value: totalRand, icon: 'fa-random', color: '#22c55e' },
        { label: 'En Tratamiento', value: totalTrat, icon: 'fa-heartbeat', color: 'var(--accent-blue)' },
        { label: 'Tasa Conversión', value: globalRate + '%', icon: 'fa-percentage', color: 'var(--accent-cyan)' },
    ].map(c => `
        <div class="card" style="padding:16px 20px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                <div style="width:36px;height:36px;border-radius:10px;background:${c.color}20;display:flex;align-items:center;justify-content:center;">
                    <i class="fas ${c.icon}" style="color:${c.color};font-size:14px;"></i>
                </div>
                <span style="font-size:11px;color:var(--text-muted);font-weight:500;">${c.label}</span>
            </div>
            <div style="font-size:28px;font-weight:700;color:var(--text-primary);">${c.value}</div>
        </div>
    `).join('');

    // Study recruitment table
    const entries = Object.entries(byStudy).sort((a,b) => b[1].total - a[1].total);
    document.getElementById('coord-recl-tbody').innerHTML = entries.length ? entries.map(([name,d]) => {
        const rate = d.screening ? Math.round(d.randomized/d.screening*100) : 0;
        const rateColor = rate >= 70 ? '#22c55e' : rate >= 40 ? '#eab308' : '#ef4444';
        return `<tr>
            <td style="font-weight:500;color:var(--accent-blue);">${name}</td>
            <td>${d.screening}</td>
            <td>${d.randomized}</td>
            <td>${d.tratamiento}</td>
            <td><span style="color:${rateColor};font-weight:700;">${rate}%</span></td>
            <td><span style="color:#ef4444;font-weight:600;">${d.sf}</span></td>
        </tr>`;
    }).join('') : '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-muted);">Sin datos de reclutamiento</td></tr>';

    // Timeline: patients by month of CI date
    const byMonth = {};
    pts.forEach(p => {
        if (!p.fechaCI) return;
        const parts = (p.fechaCI||'').split('-');
        if (parts.length < 3) return;
        const key = parts[2] + '-' + parts[1]; // yyyy-mm
        byMonth[key] = (byMonth[key]||0) + 1;
    });
    const monthEntries = Object.entries(byMonth).sort((a,b) => a[0].localeCompare(b[0]));
    const maxMonth = Math.max(1, ...monthEntries.map(e => e[1]));
    document.getElementById('coord-recl-timeline').innerHTML = monthEntries.length ? `
        <div style="display:flex;align-items:flex-end;gap:4px;height:200px;padding:0 10px;">
            ${monthEntries.map(([m,v]) => {
                const h = Math.max(4, Math.round(v/maxMonth*170));
                return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">
                    <span style="font-size:10px;font-weight:600;color:var(--text-primary);">${v}</span>
                    <div style="width:100%;max-width:40px;height:${h}px;background:var(--accent-blue);border-radius:4px 4px 0 0;"></div>
                    <span style="font-size:9px;color:var(--text-muted);writing-mode:vertical-lr;transform:rotate(180deg);height:50px;overflow:hidden;">${m}</span>
                </div>`;
            }).join('')}
        </div>
    ` : '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:40px;">Sin datos de fechas CI para timeline</div>';
}

// =========================================================
// REGULATORIO – render functions
// =========================================================
function _getRegData() {
    // Use REGULATORIO_DATA (loaded from regulatorio.xlsx)
    return REGULATORIO_DATA || [];
}

function _regKey(row, ...terms) {
    return Object.keys(row).find(k => terms.some(t => k.toLowerCase().replace(/\s+/g,'').includes(t.toLowerCase().replace(/\s+/g,''))));
}

function _regVal(row, ...terms) {
    const k = _regKey(row, ...terms);
    return k ? String(row[k]||'').trim() : '';
}

function _renderRegPanel() {
    const data = _getRegData();
    const total = data.length;

    // Summary cards
    const phases = {}, sponsors = {}, statuses = {};
    data.forEach(r => {
        const f = _regVal(r,'fase') || 'Sin Fase';
        const sp = _regVal(r,'sponsor','patrocinador') || 'Sin Sponsor';
        const st = _regVal(r,'status','estado') || 'Sin Status';
        phases[f] = (phases[f]||0)+1;
        sponsors[sp] = (sponsors[sp]||0)+1;
        statuses[st] = (statuses[st]||0)+1;
    });

    document.getElementById('reg-summary-cards').innerHTML = [
        { label: 'Total Protocolos', value: total, icon: 'fa-clipboard-list', color: 'var(--accent-orange)' },
        { label: 'Fases Distintas', value: Object.keys(phases).length, icon: 'fa-layer-group', color: 'var(--accent-blue)' },
        { label: 'Sponsors', value: Object.keys(sponsors).length, icon: 'fa-building', color: '#22c55e' },
        { label: 'Status Distintos', value: Object.keys(statuses).length, icon: 'fa-info-circle', color: 'var(--accent-cyan)' },
    ].map(c => `
        <div class="card" style="padding:16px 20px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                <div style="width:36px;height:36px;border-radius:10px;background:${c.color}20;display:flex;align-items:center;justify-content:center;">
                    <i class="fas ${c.icon}" style="color:${c.color};font-size:14px;"></i>
                </div>
                <span style="font-size:11px;color:var(--text-muted);font-weight:500;">${c.label}</span>
            </div>
            <div style="font-size:28px;font-weight:700;color:var(--text-primary);">${c.value}</div>
        </div>
    `).join('');

    // Chart: by phase
    const phaseEntries = Object.entries(phases).sort((a,b) => b[1]-a[1]);
    const colors = ['#f97316','#6366f1','#22c55e','#eab308','#ef4444','#06b6d4','#a855f7','#ec4899'];
    document.getElementById('reg-chart-by-phase').innerHTML = phaseEntries.length ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
            ${phaseEntries.map((e,i) => {
                const pct = total ? Math.round(e[1]/total*100) : 0;
                const col = colors[i % colors.length];
                return `<div style="display:flex;align-items:center;gap:8px;">
                    <span style="min-width:80px;font-size:11px;color:var(--text-muted);text-align:right;">${e[0]}</span>
                    <div style="flex:1;height:22px;background:var(--bg-primary);border-radius:6px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:${col};border-radius:6px;min-width:2px;"></div>
                    </div>
                    <span style="min-width:40px;font-size:11px;font-weight:600;color:var(--text-primary);">${e[1]}</span>
                </div>`;
            }).join('')}
        </div>
    ` : '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:40px;">Sin datos regulatorios</div>';

    // Chart: by sponsor
    const sponsorEntries = Object.entries(sponsors).sort((a,b) => b[1]-a[1]);
    document.getElementById('reg-chart-by-sponsor').innerHTML = sponsorEntries.length ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
            ${sponsorEntries.map((e,i) => {
                const pct = total ? Math.round(e[1]/total*100) : 0;
                const col = colors[(i+3) % colors.length];
                return `<div style="display:flex;align-items:center;gap:8px;">
                    <span style="min-width:100px;font-size:11px;color:var(--text-muted);text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${e[0]}">${e[0]}</span>
                    <div style="flex:1;height:22px;background:var(--bg-primary);border-radius:6px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:${col};border-radius:6px;min-width:2px;"></div>
                    </div>
                    <span style="min-width:40px;font-size:11px;font-weight:600;color:var(--text-primary);">${e[1]}</span>
                </div>`;
            }).join('')}
        </div>
    ` : '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:40px;">Sin datos</div>';

    // Status table
    const statusEntries = Object.entries(statuses).sort((a,b) => b[1]-a[1]);
    document.getElementById('reg-status-pill').textContent = statusEntries.length + ' status';
    document.getElementById('reg-status-tbody').innerHTML = statusEntries.length ? statusEntries.map(([st,cnt]) => {
        const protos = data.filter(r => (_regVal(r,'status','estado')||'Sin Status') === st).map(r => _regVal(r,'estudio')).filter(Boolean);
        return `<tr>
            <td style="font-weight:600;">${st}</td>
            <td style="font-weight:700;">${cnt}</td>
            <td style="font-size:10px;color:var(--text-muted);">${protos.join(', ')}</td>
        </tr>`;
    }).join('') : '<tr><td colspan="3" style="text-align:center;padding:30px;color:var(--text-muted);">Sin datos regulatorios</td></tr>';
}

function _populateRegFilters() {
    const data = _getRegData();
    const phases = [...new Set(data.map(r => _regVal(r,'fase')).filter(Boolean))].sort();
    const sponsors = [...new Set(data.map(r => _regVal(r,'sponsor','patrocinador')).filter(Boolean))].sort();
    const statuses = [...new Set(data.map(r => _regVal(r,'status','estado')).filter(Boolean))].sort();
    const selPhase = document.getElementById('reg-proto-filter-phase');
    const selSponsor = document.getElementById('reg-proto-filter-sponsor');
    const selStatus = document.getElementById('reg-proto-filter-status');
    const cP = selPhase.value, cS = selSponsor.value, cSt = selStatus.value;
    selPhase.innerHTML = '<option value="">Todas las fases</option>' + phases.map(p => `<option value="${p}">${p}</option>`).join('');
    selSponsor.innerHTML = '<option value="">Todos los sponsors</option>' + sponsors.map(s => `<option value="${s}">${s}</option>`).join('');
    selStatus.innerHTML = '<option value="">Todos los status</option>' + statuses.map(s => `<option value="${s}">${s}</option>`).join('');
    selPhase.value = cP; selSponsor.value = cS; selStatus.value = cSt;
}

function _renderRegProtocolos() {
    const search = (document.getElementById('reg-proto-search')?.value || '').toLowerCase().trim();
    const fPhase   = document.getElementById('reg-proto-filter-phase')?.value || '';
    const fSponsor = document.getElementById('reg-proto-filter-sponsor')?.value || '';
    const fStatus  = document.getElementById('reg-proto-filter-status')?.value || '';
    let data = _getRegData();

    if (fPhase) data = data.filter(r => _regVal(r,'fase') === fPhase);
    if (fSponsor) data = data.filter(r => _regVal(r,'sponsor','patrocinador') === fSponsor);
    if (fStatus) data = data.filter(r => _regVal(r,'status','estado') === fStatus);
    if (search) {
        data = data.filter(r => {
            const vals = Object.values(r).map(v => String(v||'').toLowerCase()).join(' ');
            return vals.includes(search);
        });
    }

    document.getElementById('reg-proto-count-pill').textContent = `${data.length} protocolo${data.length!==1?'s':''}`;
    const tbody = document.getElementById('reg-proto-tbody');
    if (!data.length) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;color:var(--text-muted);padding:40px;">${_getRegData().length === 0 ? 'No hay datos regulatorios cargados. Importa el archivo regulatorio.' : 'No se encontraron protocolos con ese filtro.'}</td></tr>`;
        return;
    }

    const statusColors = { 'activo':'#22c55e', 'active':'#22c55e', 'en seguimiento':'#06b6d4', 'cerrado':'#ef4444', 'closed':'#ef4444', 'en inicio':'#eab308' };
    tbody.innerHTML = data.map(r => {
        const estudio = _regVal(r,'estudio');
        const fase = _regVal(r,'fase');
        const patol = _regVal(r,'patolog');
        const tipif = _regVal(r,'tipificaci');
        const pi = Object.keys(r).find(k => k.trim() === 'PI') ? String(r[Object.keys(r).find(k => k.trim() === 'PI')]||'').trim() : _regVal(r,'investigadorprincipal','pi');
        const coord = _regVal(r,'coordinadorcl','coordinadorbot','coordinador');
        const reg = _regVal(r,'regulatorio');
        const sponsor = _regVal(r,'sponsor','patrocinador');
        const co = (() => { const k = Object.keys(r).find(k => k.toLowerCase().includes('orden') && k.toLowerCase().includes('co')); return k ? String(r[k]||'').trim() : ''; })();
        const status = _regVal(r,'status','estado');
        const stCol = statusColors[status.toLowerCase()] || 'var(--text-primary)';
        return `<tr>
            <td style="font-weight:600;color:var(--accent-blue);">${estudio||'-'}</td>
            <td>${fase||'-'}</td>
            <td>${patol||'-'}</td>
            <td style="font-size:10px;">${tipif||'-'}</td>
            <td>${pi||'-'}</td>
            <td>${coord||'-'}</td>
            <td>${reg||'-'}</td>
            <td>${sponsor||'-'}</td>
            <td style="font-family:monospace;font-size:10px;">${co||'-'}</td>
            <td><span style="font-weight:600;color:${stCol};">${status||'-'}</span></td>
        </tr>`;
    }).join('');
}

function _downloadRegProtocolosCSV() {
    const data = _getRegData();
    if (!data.length) return;
    const headers = ['Protocolo','Fase','Patología','Tipificación','PI','Coordinador','Regulatorio','Sponsor','CO (Finanzas)','Status'];
    const rows = data.map(r => {
        const vals = [
            _regVal(r,'estudio'), _regVal(r,'fase'), _regVal(r,'patolog'), _regVal(r,'tipificaci'),
            (() => { const k = Object.keys(r).find(k => k.trim() === 'PI'); return k ? String(r[k]||'').trim() : _regVal(r,'investigadorprincipal','pi'); })(),
            _regVal(r,'coordinadorcl','coordinadorbot','coordinador'), _regVal(r,'regulatorio'),
            _regVal(r,'sponsor','patrocinador'),
            (() => { const k = Object.keys(r).find(k => k.toLowerCase().includes('orden') && k.toLowerCase().includes('co')); return k ? String(r[k]||'').trim() : ''; })(),
            _regVal(r,'status','estado')
        ];
        return vals.map(v => `"${(v||'').replace(/"/g,'""')}"`).join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF'+csv], {type:'text/csv;charset=utf-8;'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `Protocolos_Regulatorio_${getDateSuffix()}.csv`; a.click();
}

// =========================================================
// DICCIONARIO CODE
// =========================================================
let CODE_DICTIONARY = [];  // global dictionary (not per-study)

function _getDictEntries() {
    return CODE_DICTIONARY;
}

function _handleDiccionarioUpload(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const wb = XLSX.read(data, { type: 'array' });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
            const entries = [];
            rows.forEach(r => {
                const rol = String(r['ROL'] || r['rol'] || r['Rol'] || '').trim();
                const type = String(r['Type'] || r['type'] || r['TYPE'] || r['Tipo'] || '').trim();
                const code = String(r['Code'] || r['code'] || r['CODE'] || r['Codigo'] || r['Código'] || '').trim();
                const proc = String(r['Procedure'] || r['procedure'] || r['PROCEDURE'] || r['Procedimiento'] || '').trim();
                if (rol || code || proc) entries.push({ rol, type, code, procedure: proc });
            });
            if (!entries.length) { alert('No se encontraron filas con datos válidos.'); return; }
            CODE_DICTIONARY = entries;
            _renderDiccionarioTable();
            _saveDictToStorage();
        } catch (err) {
            console.error('[Dict] Upload error:', err);
            alert('Error al leer el archivo: ' + err.message);
        }
    };
    reader.readAsArrayBuffer(file);
    input.value = '';
}

let _dictSortCol = 'rol';
let _dictSortAsc = true;

function _sortDictBy(col) {
    if (_dictSortCol === col) { _dictSortAsc = !_dictSortAsc; }
    else { _dictSortCol = col; _dictSortAsc = true; }
    _renderDiccionarioTable();
}

function _renderDiccionarioTable() {
    const entries = _getDictEntries();
    const tbody = document.getElementById('dict-tbody');
    const wrapper = document.getElementById('dict-table-wrapper');
    const empty = document.getElementById('dict-empty');
    if (!tbody) return;
    if (!entries.length) {
        if (wrapper) wrapper.style.display = 'none';
        if (empty) empty.style.display = '';
        tbody.innerHTML = '';
        return;
    }
    if (wrapper) wrapper.style.display = '';
    if (empty) empty.style.display = 'none';

    /* update sort indicators */
    ['rol','type','code','procedure'].forEach(c => {
        const sp = document.getElementById('dict-sort-' + c);
        if (sp) sp.textContent = _dictSortCol === c ? (_dictSortAsc ? '▲' : '▼') : '';
    });

    /* build sorted index array */
    const indexed = entries.map((e, i) => ({ e, i }));
    const dir = _dictSortAsc ? 1 : -1;
    indexed.sort((a, b) => {
        const cmp = (a.e[_dictSortCol] || '').localeCompare(b.e[_dictSortCol] || '', 'es', { sensitivity: 'base', numeric: true });
        return cmp !== 0 ? cmp * dir : (a.e.code || '').localeCompare(b.e.code || '', 'es', { sensitivity: 'base', numeric: true }) * dir;
    });

    /* apply search filter */
    const searchEl = document.getElementById('dict-search');
    const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
    const visible = q
        ? indexed.filter(({ e }) =>
            (e.rol || '').toLowerCase().includes(q) ||
            (e.type || '').toLowerCase().includes(q) ||
            (e.code || '').toLowerCase().includes(q) ||
            (e.procedure || '').toLowerCase().includes(q))
        : indexed;

    tbody.innerHTML = visible.map(({ e, i }) => `<tr>
        <td style="padding:6px;cursor:text;" contenteditable="true" data-field="rol" data-idx="${i}" onfocus="this.style.outline='2px solid #eab308';this.style.outlineOffset='-2px';this.style.borderRadius='4px'" onblur="_onDictCellEdit(this)">${_escHtml(e.rol)}</td>
        <td style="padding:6px;cursor:text;" contenteditable="true" data-field="type" data-idx="${i}" onfocus="this.style.outline='2px solid #eab308';this.style.outlineOffset='-2px';this.style.borderRadius='4px'" onblur="_onDictCellEdit(this)">${_escHtml(e.type)}</td>
        <td style="padding:6px;font-family:monospace;font-size:10px;cursor:text;" contenteditable="true" data-field="code" data-idx="${i}" onfocus="this.style.outline='2px solid #eab308';this.style.outlineOffset='-2px';this.style.borderRadius='4px'" onblur="_onDictCellEdit(this)">${_escHtml(e.code)}</td>
        <td style="padding:6px;font-size:10px;cursor:text;" contenteditable="true" data-field="procedure" data-idx="${i}" onfocus="this.style.outline='2px solid #eab308';this.style.outlineOffset='-2px';this.style.borderRadius='4px'" onblur="_onDictCellEdit(this)">${_escHtml(e.procedure)}</td>
        <td style="padding:6px;text-align:center;">
            <button onclick="_removeDictRow(${i})" title="Eliminar" style="width:22px;height:22px;border-radius:4px;border:none;background:rgba(239,68,68,0.12);color:#ef4444;cursor:pointer;font-size:9px;"><i class="fas fa-trash-alt"></i></button>
        </td>
    </tr>`).join('');
}

function _escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function _onDictCellEdit(td) {
    const idx = parseInt(td.dataset.idx);
    const field = td.dataset.field;
    const entries = _getDictEntries();
    if (idx >= 0 && idx < entries.length && field) {
        entries[idx][field] = td.textContent.trim();
        _saveDictToStorage();
        _flashDictSaved();
    }
    td.style.outline = '';
    td.style.outlineOffset = '';
}

let _dictSaveTimer = null;
function _flashDictSaved() {
    const el = document.getElementById('dict-save-indicator');
    if (!el) return;
    el.style.opacity = '1';
    clearTimeout(_dictSaveTimer);
    _dictSaveTimer = setTimeout(() => { el.style.opacity = '0'; }, 1800);
}

function _addDiccionarioRow() {
    CODE_DICTIONARY.push({ rol: '', type: 'Procedures', code: '', procedure: '' });
    _renderDiccionarioTable();
    _saveDictToStorage();
    // Focus the last ROL cell
    const tbody = document.getElementById('dict-tbody');
    if (tbody && tbody.lastElementChild) {
        const firstCell = tbody.lastElementChild.querySelector('td[contenteditable]');
        if (firstCell) firstCell.focus();
    }
}

function _removeDictRow(idx) {
    const entries = _getDictEntries();
    if (idx >= 0 && idx < entries.length) {
        entries.splice(idx, 1);
        _renderDiccionarioTable();
        _saveDictToStorage();
    }
}

function _clearDiccionario() {
    if (!CODE_DICTIONARY.length) return;
    if (!confirm('¿Eliminar todo el diccionario? Esta acción no se puede deshacer.')) return;
    CODE_DICTIONARY = [];
    _renderDiccionarioTable();
    _saveDictToStorage();
}

function _downloadDiccionario() {
    const entries = _getDictEntries();
    if (!entries.length) { alert('No hay datos para descargar.'); return; }
    const wsData = [['ROL', 'Type', 'Code', 'Procedure']];
    entries.forEach(e => wsData.push([e.rol, e.type, e.code, e.procedure]));
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    ws['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 60 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Diccionario');
    XLSX.writeFile(wb, 'Diccionario_CODE.xlsx');
}

function _saveDictToStorage() {
    try { localStorage.setItem('CODE_DICTIONARY', JSON.stringify(CODE_DICTIONARY)); } catch (e) {}
}

function _loadDictFromStorage() {
    try {
        const raw = localStorage.getItem('CODE_DICTIONARY');
        if (raw) {
            CODE_DICTIONARY = JSON.parse(raw);
        } else {
            // Migrate from old per-study format
            const oldRaw = localStorage.getItem('CODE_DICTIONARIES');
            if (oldRaw) {
                const oldParsed = JSON.parse(oldRaw);
                const merged = [];
                Object.values(oldParsed).forEach(arr => {
                    if (Array.isArray(arr)) arr.forEach(e => merged.push(e));
                });
                if (merged.length) {
                    CODE_DICTIONARY = merged;
                    _saveDictToStorage();
                }
            }
        }
    } catch (e) {}
}

function refreshAll() {
    _syncGeneratedSiciWithPatients();
    renderSidebar();
    renderSummary();
    renderCharts();
    // Only render CT SCAN if its section is visible
    if (document.getElementById('ct-scan-section').style.display !== 'none') {
        renderCtScanCard();
    }
    // Only render FOLIO/CAJA if its section is visible
    if (document.getElementById('folio-caja-section').style.display !== 'none') {
        renderFolioCajaCards();
    }
    renderPendingList();
    _updatePendingBadges();
    // If patients view is visible, refresh it
    if (document.getElementById('patients-section').style.display !== 'none') {
        renderPacientesView();
    }
    // If site cost view is visible, refresh it
    if (document.getElementById('site-cost-section').style.display !== 'none') {
        renderSiteCostView();
    }
    // If pago sponsor view is visible, refresh it
    if (document.getElementById('pago-sponsor-section').style.display !== 'none') {
        renderPagoSponsorView();
        _renderAuthHistory();
        _renderPagoStudyCards();
    }
    // If budget view is visible, refresh it
    if (document.getElementById('budget-section').style.display !== 'none') {
        renderBudgetView();
    }
    // If SAE/AE view is visible, refresh it
    if (document.getElementById('sae-ae-section').style.display !== 'none') {
        _renderSaeAeView();
    }
    // If presupuestos view is visible, refresh it
    if (document.getElementById('presupuestos-section').style.display !== 'none') {
        _renderPresupuestosView();
    }
    // If cambio-bp view is visible, refresh it
    if (document.getElementById('cambio-bp-section').style.display !== 'none') {
        renderCambioBPSection();
    }
}

// =========================================================
// SAE / AE — Document Management by Study
// =========================================================

let _selectedSaeStudy = '';
let _saeFiles = {};
let _showAllSaeStudies = false;

async function _renderSaeAeView() {
    const cont = document.getElementById('sae-ae-content');
    cont.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:30px 0;"><i class="fas fa-spinner fa-pulse" style="font-size:18px;"></i></div>';
    try {
        const res = await fetch('/api/list-sae-docs');
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        _saeFiles = data.files;
        _renderSaeStudyCards();
    } catch (e) {
        cont.innerHTML = `<div style="text-align:center;color:#ef4444;padding:30px 0;"><i class="fas fa-exclamation-triangle" style="margin-right:6px;"></i>${e.message}</div>`;
    }
}

function _renderSaeStudyCards() {
    const cont = document.getElementById('sae-ae-content');
    const studyNames = DATA.studies.map(s => s.name).sort();
    if (!studyNames.length) { cont.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:30px 0;"><i class="fas fa-info-circle" style="margin-right:6px;"></i>No hay estudios activos.</div>'; return; }

    // Split into studies with docs vs without
    const withDocs = studyNames.filter(n => { const d = _saeFiles[n]; return d && ((d.SAE && d.SAE.length) || (d.AE && d.AE.length)); });
    const withoutDocs = studyNames.filter(n => !withDocs.includes(n));
    const visible = _showAllSaeStudies ? studyNames : (withDocs.length ? withDocs : studyNames);

    function _buildSaeCard(name) {
        const studyData = _saeFiles[name] || {};
        const saeCount = (studyData.SAE || []).length;
        const aeCount = (studyData.AE || []).length;
        const totalFiles = saeCount + aeCount;
        const study = DATA.studies.find(s => s.name === name);
        const color = study ? study.color : '#64748b';
        const isActive = name === _selectedSaeStudy;
        const esc = name.replace(/'/g, "\\'");
        let sub = '';
        if (totalFiles > 0) {
            sub = `<div style="display:flex;gap:12px;font-size:11px;color:var(--text-muted);">`;
            if (saeCount) sub += `<span style="color:#ef4444;font-weight:600;">${saeCount} SAE</span>`;
            if (aeCount) sub += `<span style="color:#f59e0b;font-weight:600;">${aeCount} AE</span>`;
            sub += `</div>`;
        } else {
            sub = `<div style="font-size:11px;color:var(--text-muted);">Sin documentos</div>`;
        }
        return `<div class="card" style="padding:14px;cursor:pointer;border:2px solid ${isActive ? color : 'transparent'};transition:border-color 0.2s;min-height:72px;" onclick="_selectSaeStudy('${esc}')">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>
                <span style="font-size:12px;font-weight:600;">${name}</span>
            </div>
            ${sub}
        </div>`;
    }

    let html = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">';
    visible.forEach(name => { html += _buildSaeCard(name); });
    html += '</div>';
    if (withoutDocs.length > 0 && withDocs.length > 0) {
        html += `<div style="text-align:center;margin-top:10px;"><button onclick="_showAllSaeStudies=!_showAllSaeStudies;_renderSaeStudyCards();" style="font-size:11px;padding:5px 16px;border-radius:8px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-muted);cursor:pointer;transition:background 0.15s;"><i class="fas ${_showAllSaeStudies ? 'fa-chevron-up' : 'fa-chevron-down'}" style="margin-right:4px;"></i>${_showAllSaeStudies ? 'Ver menos' : 'Ver más (' + withoutDocs.length + ')'}</button></div>`;
    }
    // Detail panel for selected study
    if (_selectedSaeStudy) {
        html += _renderSaeDetail(_selectedSaeStudy);
    }
    cont.innerHTML = html;
}

function _selectSaeStudy(name) {
    _selectedSaeStudy = (_selectedSaeStudy === name) ? '' : name;
    _renderSaeStudyCards();
}

function _renderSaeDetail(studyName) {
    const studyData = _saeFiles[studyName] || {};
    const saeFiles = studyData.SAE || [];
    const aeFiles = studyData.AE || [];
    const study = DATA.studies.find(s => s.name === studyName);
    const color = study ? study.color : '#64748b';
    let html = `<div class="card" style="margin-top:16px;padding:0;overflow:hidden;border:2px solid ${color};">`;
    html += `<div style="padding:14px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;">`;
    html += `<div style="display:flex;align-items:center;gap:10px;"><span style="width:12px;height:12px;border-radius:50%;background:${color};flex-shrink:0;"></span><strong style="font-size:14px;">${studyName}</strong></div>`;
    html += `<span style="font-size:11px;color:var(--text-muted);">${saeFiles.length + aeFiles.length} documento${(saeFiles.length + aeFiles.length) !== 1 ? 's' : ''}</span>`;
    html += `</div>`;
    html += `<div style="padding:16px 20px;">`;
    // SAE section
    html += `<div style="margin-bottom:16px;">`;
    html += `<div style="font-size:12px;font-weight:700;color:#ef4444;margin-bottom:8px;"><i class="fas fa-exclamation-circle" style="margin-right:4px;"></i>SAE (${saeFiles.length})</div>`;
    if (saeFiles.length) { for (const f of saeFiles) html += _saeAeFileRow(studyName, 'SAE', f); }
    else html += `<div style="font-size:11px;color:var(--text-muted);padding:4px 0;">Sin documentos SAE</div>`;
    html += `</div>`;
    // AE section
    html += `<div>`;
    html += `<div style="font-size:12px;font-weight:700;color:#f59e0b;margin-bottom:8px;"><i class="fas fa-exclamation-triangle" style="margin-right:4px;"></i>AE (${aeFiles.length})</div>`;
    if (aeFiles.length) { for (const f of aeFiles) html += _saeAeFileRow(studyName, 'AE', f); }
    else html += `<div style="font-size:11px;color:var(--text-muted);padding:4px 0;">Sin documentos AE</div>`;
    html += `</div>`;
    html += `</div></div>`;
    return html;
}

function _saeAeFileRow(study, category, filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const iconMap = { pdf: 'fa-file-pdf', docx: 'fa-file-word', doc: 'fa-file-word', xlsx: 'fa-file-excel', xls: 'fa-file-excel', csv: 'fa-file-csv', png: 'fa-file-image', jpg: 'fa-file-image', jpeg: 'fa-file-image', txt: 'fa-file-alt' };
    const icon = iconMap[ext] || 'fa-file';
    const colorMap = { pdf: '#ef4444', docx: '#3b82f6', doc: '#3b82f6', xlsx: '#10b981', xls: '#10b981', csv: '#10b981', png: '#8b5cf6', jpg: '#8b5cf6', jpeg: '#8b5cf6' };
    const iconColor = colorMap[ext] || 'var(--text-muted)';
    const encodedStudy = encodeURIComponent(study);
    const encodedFile = encodeURIComponent(filename);
    return `<div style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:12px;">
        <i class="fas ${icon}" style="color:${iconColor};width:14px;text-align:center;"></i>
        <a href="/api/download-sae-doc?study=${encodedStudy}&category=${category}&file=${encodedFile}" target="_blank" style="color:var(--text-primary);text-decoration:none;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${filename}">${filename}</a>
        <button onclick="_deleteSaeDoc('${study.replace(/'/g, "\\'")}','${category}','${filename.replace(/'/g, "\\'")}')" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:11px;padding:2px 4px;opacity:0.6;transition:opacity .2s;" onmouseover="this.style.opacity='1';this.style.color='#ef4444'" onmouseout="this.style.opacity='0.6';this.style.color='var(--text-muted)'"><i class="fas fa-trash-alt"></i></button>
    </div>`;
}

function _saeAeUploadDialog() {
    const sel = document.getElementById('sae-upload-study');
    sel.innerHTML = DATA.studies.map(s => `<option value="${s.name}">${s.name}</option>`).join('');
    document.getElementById('sae-upload-desc').value = '';
    document.getElementById('sae-upload-file').value = '';
    document.getElementById('sae-ae-upload-overlay').style.display = 'flex';
}

async function _saeAeDoUpload() {
    const study = document.getElementById('sae-upload-study').value;
    const category = document.querySelector('input[name="sae-category"]:checked').value;
    const desc = document.getElementById('sae-upload-desc').value.trim();
    const fileInput = document.getElementById('sae-upload-file');
    if (!fileInput.files.length) { alert('Selecciona un archivo.'); return; }
    const fd = new FormData();
    fd.append('file', fileInput.files[0]);
    fd.append('study', study);
    fd.append('category', category);
    fd.append('description', desc);
    try {
        const res = await fetch('/api/upload-sae-doc', { method: 'POST', body: fd });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        document.getElementById('sae-ae-upload-overlay').style.display = 'none';
        _renderSaeAeView();
    } catch (e) {
        alert('Error al subir: ' + e.message);
    }
}

async function _deleteSaeDoc(study, category, filename) {
    const ok = await _customConfirm('¿Eliminar <strong>' + filename + '</strong>?', { title: 'Eliminar Documento SAE/AE', accent: '#ef4444' });
    if (!ok) return;
    try {
        const res = await fetch('/api/delete-sae-doc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ study, category, filename })
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        _renderSaeAeView();
    } catch (e) {
        alert('Error al eliminar: ' + e.message);
    }
}

// =========================================================
// PRESUPUESTO — Document Management by Study
// =========================================================

let _selectedPresupStudy = '';
let _presupFiles = {};
let _showAllPresupStudies = false;

async function _renderPresupuestosView() {
    const cont = document.getElementById('presupuestos-content');
    cont.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:30px 0;"><i class="fas fa-spinner fa-pulse" style="font-size:18px;"></i></div>';
    try {
        const res = await fetch('/api/list-presupuesto-docs');
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        _presupFiles = data.files;
        _renderPresupStudyCards();
    } catch (e) {
        cont.innerHTML = `<div style="text-align:center;color:#ef4444;padding:30px 0;"><i class="fas fa-exclamation-triangle" style="margin-right:6px;"></i>${e.message}</div>`;
    }
}

function _renderPresupStudyCards() {
    const cont = document.getElementById('presupuestos-content');
    const studyNames = DATA.studies.map(s => s.name).sort();
    if (!studyNames.length) { cont.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:30px 0;"><i class="fas fa-info-circle" style="margin-right:6px;"></i>No hay estudios activos.</div>'; return; }

    const withDocs = studyNames.filter(n => (_presupFiles[n] || []).length > 0);
    const withoutDocs = studyNames.filter(n => !withDocs.includes(n));
    const visible = _showAllPresupStudies ? studyNames : (withDocs.length ? withDocs : studyNames);

    function _buildPresupCard(name) {
        const studyFiles = _presupFiles[name] || [];
        const study = DATA.studies.find(s => s.name === name);
        const color = study ? study.color : '#64748b';
        const isActive = name === _selectedPresupStudy;
        const esc = name.replace(/'/g, "\\'");
        const sub = studyFiles.length
            ? `<div style="font-size:11px;color:var(--text-muted);">${studyFiles.length} presupuesto${studyFiles.length !== 1 ? 's' : ''}</div>`
            : `<div style="font-size:11px;color:var(--text-muted);">Sin presupuesto</div>`;
        return `<div class="card" style="padding:14px;cursor:pointer;border:2px solid ${isActive ? color : 'transparent'};transition:border-color 0.2s;min-height:72px;" onclick="_selectPresupStudy('${esc}')">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>
                <span style="font-size:12px;font-weight:600;">${name}</span>
            </div>
            ${sub}
        </div>`;
    }

    let html = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">';
    visible.forEach(name => { html += _buildPresupCard(name); });
    html += '</div>';
    if (withoutDocs.length > 0 && withDocs.length > 0) {
        html += `<div style="text-align:center;margin-top:10px;"><button onclick="_showAllPresupStudies=!_showAllPresupStudies;_renderPresupStudyCards();" style="font-size:11px;padding:5px 16px;border-radius:8px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-muted);cursor:pointer;transition:background 0.15s;"><i class="fas ${_showAllPresupStudies ? 'fa-chevron-up' : 'fa-chevron-down'}" style="margin-right:4px;"></i>${_showAllPresupStudies ? 'Ver menos' : 'Ver más (' + withoutDocs.length + ')'}</button></div>`;
    }
    // Detail panel for selected study
    if (_selectedPresupStudy) {
        html += _renderPresupDetail(_selectedPresupStudy);
    }
    cont.innerHTML = html;
}

function _selectPresupStudy(name) {
    _selectedPresupStudy = (_selectedPresupStudy === name) ? '' : name;
    _renderPresupStudyCards();
}

function _renderPresupDetail(studyName) {
    const studyFiles = _presupFiles[studyName] || [];
    const study = DATA.studies.find(s => s.name === studyName);
    const color = study ? study.color : '#64748b';
    let html = `<div class="card" style="margin-top:16px;padding:0;overflow:hidden;border:2px solid ${color};">`;
    html += `<div style="padding:14px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;">`;
    html += `<div style="display:flex;align-items:center;gap:10px;"><span style="width:12px;height:12px;border-radius:50%;background:${color};flex-shrink:0;"></span><strong style="font-size:14px;">${studyName}</strong></div>`;
    html += `<span style="font-size:11px;color:var(--text-muted);">${studyFiles.length} presupuesto${studyFiles.length !== 1 ? 's' : ''}</span>`;
    html += `</div>`;
    html += `<div style="padding:16px 20px;">`;
    if (studyFiles.length) {
        const parsed = studyFiles.map(f => {
            const m = f.match(/^Presup_?(.*)_(\d{2}-\d{2}-\d{2})/);
            const proc = m ? m[1].replace(/_/g, ' ').trim() : '';
            const dateStr = m ? m[2] : '';
            return { file: f, proc, dateStr };
        });
        html += `<div style="display:grid;grid-template-columns:1fr auto auto;gap:6px 12px;font-size:11px;">`;
        html += `<div style="font-weight:700;color:var(--text-muted);padding-bottom:4px;border-bottom:1px solid var(--border);">Archivo</div>`;
        html += `<div style="font-weight:700;color:var(--text-muted);padding-bottom:4px;border-bottom:1px solid var(--border);">Procedimiento</div>`;
        html += `<div style="font-weight:700;color:var(--text-muted);padding-bottom:4px;border-bottom:1px solid var(--border);">Fecha</div>`;
        for (const p of parsed) {
            const ext = p.file.split('.').pop().toLowerCase();
            const iconMap = { pdf: 'fa-file-pdf', docx: 'fa-file-word', doc: 'fa-file-word', xlsx: 'fa-file-excel', xls: 'fa-file-excel', csv: 'fa-file-csv' };
            const icon = iconMap[ext] || 'fa-file';
            const colorMap = { pdf: '#ef4444', docx: '#3b82f6', doc: '#3b82f6', xlsx: '#10b981', xls: '#10b981', csv: '#10b981' };
            const iconColor = colorMap[ext] || 'var(--text-muted)';
            const encodedStudy = encodeURIComponent(studyName);
            const encodedFile = encodeURIComponent(p.file);
            const esc = studyName.replace(/'/g, "\\'");
            const escFile = p.file.replace(/'/g, "\\'");
            html += `<div style="display:flex;align-items:center;gap:6px;overflow:hidden;padding:3px 0;">
                <i class="fas ${icon}" style="color:${iconColor};width:12px;text-align:center;flex-shrink:0;"></i>
                <a href="/api/download-presupuesto-doc?study=${encodedStudy}&file=${encodedFile}" target="_blank" style="color:var(--text-primary);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;" title="${p.file}">${p.file}</a>
                <button onclick="_deletePresupDoc('${esc}','${escFile}')" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:10px;padding:2px;opacity:0.5;transition:opacity .2s;" onmouseover="this.style.opacity='1';this.style.color='#ef4444'" onmouseout="this.style.opacity='0.5';this.style.color='var(--text-muted)'"><i class="fas fa-trash-alt"></i></button>
            </div>`;
            html += `<div style="font-size:11px;color:var(--text-muted);padding:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${p.proc}">${p.proc || '—'}</div>`;
            html += `<div style="font-size:11px;color:var(--text-muted);padding:3px 0;white-space:nowrap;">${p.dateStr || '—'}</div>`;
        }
        html += `</div>`;
    } else {
        html += `<div style="font-size:11px;color:var(--text-muted);padding:4px 0;">Sin presupuestos</div>`;
    }
    html += `</div></div>`;
    return html;
}

function _presupuestoUploadDialog() {
    const sel = document.getElementById('presup-upload-study');
    sel.innerHTML = DATA.studies.map(s => `<option value="${s.name}">${s.name}</option>`).join('');
    document.getElementById('presup-upload-proc').value = '';
    document.getElementById('presup-upload-file').value = '';
    document.getElementById('presupuesto-upload-overlay').style.display = 'flex';
}

async function _presupuestoDoUpload() {
    const study = document.getElementById('presup-upload-study').value;
    const proc = document.getElementById('presup-upload-proc').value.trim();
    const fileInput = document.getElementById('presup-upload-file');
    if (!fileInput.files.length) { alert('Selecciona un archivo.'); return; }
    const fd = new FormData();
    fd.append('file', fileInput.files[0]);
    fd.append('study', study);
    fd.append('procedimiento', proc);
    try {
        const res = await fetch('/api/upload-presupuesto-doc', { method: 'POST', body: fd });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        document.getElementById('presupuesto-upload-overlay').style.display = 'none';
        _renderPresupuestosView();
    } catch (e) {
        alert('Error al subir: ' + e.message);
    }
}

async function _deletePresupDoc(study, filename) {
    const ok = await _customConfirm('¿Eliminar <strong>' + filename + '</strong>?', { title: 'Eliminar Presupuesto', accent: '#ef4444' });
    if (!ok) return;
    try {
        const res = await fetch('/api/delete-presupuesto-doc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ study, filename })
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        _renderPresupuestosView();
    } catch (e) {
        alert('Error al eliminar: ' + e.message);
    }
}

// =========================================================
// IMPORT (SAP / SICI / Pacientes)
// =========================================================

const IMPORT_COLUMN_CANDIDATES = {
    folio: ['folio', 'n folio', 'n° folio', 'nro folio', 'numero folio', 'número folio', 'id folio', 'id atención', 'id atencion', 'atencion', 'atención'],
    study: ['convenio', 'estudio', 'study', 'protocolo', 'protocol', 'trial', 'codigo estudio', 'código estudio', 'id estudio', 'proyecto'],
    desc: ['prestacion', 'prestación', 'descripcion', 'descripción', 'procedimiento', 'servicio', 'glosa', 'detalle'],
    amount: ['monto', 'importe', 'costo', 'coste', 'valor', 'total', 'neto', 'net'],
    date: ['fecha', 'fecha prestacion', 'fecha prestación', 'fecha atencion', 'fecha atención', 'fecha ingreso', 'fecha egreso', 'posting date', 'document date'],
    status: ['estado', 'status', 'situacion', 'situación', 'cobrado', 'pagado', 'facturado'],
    patientName: ['paciente', 'nombre', 'nombre paciente', 'nombre completo', 'nombre_del_paciente'],
    patientRut: ['rut_paciente', 'rut paciente', 'rut (sin puntos y con guion)', 'rut sin puntos y con guion', 'rut', 'run'],
    origen: ['origen', 'origin', 'procedencia'],
    ficha: ['ficha', 'ficha paciente', 'n ficha'],
    transaccion: ['transaccion', 'transacción', 'tipo transaccion'],
    convenio: ['convenio', 'convenio prestacion'],
};

// Generated tables data (populated after processImports)
let GENERATED_TABLES = { pacientes: null, protocolos: null };
let GENERATED_TABLES_META = { yearFrom: null, yearTo: null };
function _normalizeGeneratedSiciRows(rows) {
    if (!Array.isArray(rows) || !rows.length) return rows;
    const primaryPatients = (typeof _buildPrimaryPatientMap === 'function' && PATIENTS?.length)
        ? _buildPrimaryPatientMap(PATIENTS) : new Map();
    if (!primaryPatients.size) return rows;

    const keys = Object.keys(rows[0] || {});
    const rutKey = keys.find(k => /^rut[_\s]?paciente$/i.test(k)) || keys.find(k => /^rut$/i.test(k)) || '';
    const estudioKey = keys.find(k => /^estudio$/i.test(k)) || '';
    const convenioKey = keys.find(k => /^convenio/i.test(k)) || '';
    const screeningKey = keys.find(k => /screening|n_screening/i.test(k)) || '';
    const pacienteKey = keys.find(k => /^paciente$/i.test(k) || /^nombre.*paciente$/i.test(k) || /^nombre$/i.test(k)) || '';
    if (!rutKey) return rows;

    return rows.map(row => {
        const rut = typeof normalizeRut === 'function'
            ? normalizeRut(row[rutKey]) : String(row[rutKey] || '').trim();
        const primary = rut ? (primaryPatients.get(rut) || null) : null;
        if (!primary) return row;
        let next = row;
        if (estudioKey && primary.protocolo && !String(row[estudioKey] || '').trim()) {
            next = { ...next, [estudioKey]: primary.protocolo };
        }
        if (convenioKey && primary.protocolo && !String(next[convenioKey] || '').trim()) {
            next = next === row ? { ...next } : next;
            next[convenioKey] = primary.protocolo;
        }
        if (screeningKey && primary.screening && next[screeningKey] !== primary.screening) {
            next = next === row ? { ...next } : next;
            next[screeningKey] = primary.screening;
        }
        if (pacienteKey && primary.nombre && next[pacienteKey] !== primary.nombre) {
            next = next === row ? { ...next } : next;
            next[pacienteKey] = primary.nombre;
        }
        return next;
    });
}
function _syncGeneratedSiciWithPatients(save = false) {
    if (!Array.isArray(GENERATED_TABLES?.protocolos) || !GENERATED_TABLES.protocolos.length) return;
    GENERATED_TABLES.protocolos = _normalizeGeneratedSiciRows(GENERATED_TABLES.protocolos);
    if (save) saveGeneratedTables();
}
// SAE count per study (set after process-all)
let SAE_BY_STUDY = {};
// Full SAE statistics (set after process-all)
let SAE_STATS = {};
// Filas del archivo SAE filtradas (folio válido + estudio activo)
let SAE_RAW_ROWS = [];
// Planilla SAE completa (todas las filas, sin filtro)
let SAE_ALL_ROWS = [];
// Planilla SAP completa (todas las filas del archivo SAP importado)
let SAP_ALL_ROWS = [];
let SAP_ROW_COUNT = 0;  // lightweight count for UI badge

// Extra SAP orders manually selected for billing (per study)
// { studyName: Set of PEDIDO_SAP }
let EXTRA_SAP_BY_STUDY = {};

// Manual authorization for extra SAP orders (per study)
// { studyName: true }
let EXTRA_SAP_AUTH_BY_STUDY = {};

// Toggle: include auto-detected pedidos in export (true by default)
let PAGO_INCLUDE_AUTO_PEDIDOS = true;

function _setGeneratedTablesMeta(range = getYearRange()) {
    GENERATED_TABLES_META = {
        yearFrom: Number(range?.from) || 2021,
        yearTo: Number(range?.to) || new Date().getFullYear(),
    };
}

function _clearGeneratedTablesCache() {
    GENERATED_TABLES = { pacientes: null, protocolos: null };
    SAE_BY_STUDY = {};
    SAE_STATS = {};
    SAE_RAW_ROWS = [];
    SAE_ALL_ROWS = [];
    SAP_ALL_ROWS = [];
    SAP_ROW_COUNT = 0;
    GENERATED_TABLES_META = { yearFrom: null, yearTo: null };
    try { localStorage.removeItem('clinical_generated_tables'); } catch(e) {}
    try { localStorage.removeItem('clinical_generated_tables_meta'); } catch(e) {}
    try { localStorage.removeItem('clinical_sae_raw_rows'); } catch(e) {}
    try { localStorage.removeItem('clinical_sae_all_rows'); } catch(e) {}
    try { localStorage.removeItem('clinical_sae_by_study'); } catch(e) {}
    try { localStorage.removeItem('clinical_sae_stats'); } catch(e) {}
    try { localStorage.removeItem('clinical_sap_all_rows'); } catch(e) {}
}

function _invalidateGeneratedTablesForYearRange() {
    const hasCachedTables = Array.isArray(GENERATED_TABLES?.protocolos) && GENERATED_TABLES.protocolos.length;
    if (!hasCachedTables) return;

    const range = getYearRange();
    if (GENERATED_TABLES_META.yearFrom == null || GENERATED_TABLES_META.yearTo == null) {
        _setGeneratedTablesMeta(range);
        try { localStorage.setItem('clinical_generated_tables_meta', JSON.stringify(GENERATED_TABLES_META)); } catch(e) {}
        return;
    }
    const sameRange = GENERATED_TABLES_META.yearFrom === range.from && GENERATED_TABLES_META.yearTo === range.to;
    if (sameRange) return;

    const prevLabel = GENERATED_TABLES_META.yearFrom && GENERATED_TABLES_META.yearTo
        ? `${GENERATED_TABLES_META.yearFrom}–${GENERATED_TABLES_META.yearTo}`
        : 'desconocido';
    _clearGeneratedTablesCache();
    const statusEl = document.getElementById('import-status');
    if (statusEl) {
        statusEl.innerHTML = `<span style="color:var(--accent-yellow)"><i class="fas fa-exclamation-triangle"></i> El rango anual cambió (${prevLabel} → ${range.from}–${range.to}). Vuelve a procesar para regenerar SICI, tablas y pedidos SAP adicionales con el nuevo rango.</span>`;
    }
}

// Persist/restore tables from localStorage
function saveGeneratedTables() {
    _setGeneratedTablesMeta();
    _safeLocalStorageSet('clinical_generated_tables', GENERATED_TABLES, 'las tablas PAC/SICI');
    _safeLocalStorageSet('clinical_generated_tables_meta', GENERATED_TABLES_META, 'el metadato del rango anual');
    _safeLocalStorageSet('clinical_sae_by_study', SAE_BY_STUDY, 'el resumen SAE por estudio');
    _safeLocalStorageSet('clinical_sae_stats', SAE_STATS, 'las estadísticas SAE');
    try { localStorage.removeItem('clinical_sae_raw_rows'); } catch(e) {}
    try { localStorage.removeItem('clinical_sae_all_rows'); } catch(e) {}
    try { localStorage.removeItem('clinical_sap_all_rows'); } catch(e) {}
}
function loadGeneratedTables() {
    try {
        const s = localStorage.getItem('clinical_generated_tables');
        if (s) {
            const t = JSON.parse(s);
            if (t?.pacientes?.length) GENERATED_TABLES.pacientes = t.pacientes;
            if (t?.protocolos?.length) GENERATED_TABLES.protocolos = _normalizeGeneratedSiciRows(t.protocolos);
        }
    } catch(e) {}
    try {
        const meta = localStorage.getItem('clinical_generated_tables_meta');
        if (meta) {
            const parsed = JSON.parse(meta);
            if (parsed && typeof parsed === 'object') {
                GENERATED_TABLES_META = {
                    yearFrom: Number(parsed.yearFrom) || null,
                    yearTo: Number(parsed.yearTo) || null,
                };
            }
        }
    } catch(e) {}
    try {
        const b = localStorage.getItem('clinical_sae_by_study');
        if (b) { const obj = JSON.parse(b); if (obj && typeof obj === 'object') SAE_BY_STUDY = obj; }
    } catch(e) {}
    try {
        const st = localStorage.getItem('clinical_sae_stats');
        if (st) { const obj = JSON.parse(st); if (obj && typeof obj === 'object') SAE_STATS = obj; }
    } catch(e) {}
    try { localStorage.removeItem('clinical_sae_raw_rows'); } catch(e) {}
    try { localStorage.removeItem('clinical_sae_all_rows'); } catch(e) {}
    try { localStorage.removeItem('clinical_sap_all_rows'); } catch(e) {}
}
loadGeneratedTables();

function normalizeHeaderKey(v) {
    return String(v ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

/** Normaliza un RUT chileno: quita puntos, espacios y normaliza mayúsculas */
function normalizeRut(v) {
    return String(v ?? '').trim().replace(/\./g, '').replace(/\s+/g, '').toUpperCase();
}

function pickColumn(headers, candidates) {
    const normalizedHeaders = headers.map(h => ({ raw: h, n: normalizeHeaderKey(h) }));
    for (const c of candidates) {
        const cn = normalizeHeaderKey(c);
        const exact = normalizedHeaders.find(h => h.n === cn);
        if (exact) return exact.raw;
    }
    // fallback: partial match
    for (const c of candidates) {
        const cn = normalizeHeaderKey(c);
        const partial = normalizedHeaders.find(h => h.n.includes(cn) || cn.includes(h.n));
        if (partial) return partial.raw;
    }
    return null;
}

function parseMoneyToInt(value) {
    if (value == null) return null;
    if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value);
    const s = String(value).trim();
    if (!s) return null;
    // Keep digits, '.' and ',' and '-'
    const cleaned = s.replace(/[^0-9,.-]/g, '');
    if (!cleaned) return null;
    // For CLP we usually want integer. Remove thousands separators.
    // Strategy: if both '.' and ',' exist, treat last separator as decimal and drop decimals.
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    let normalized = cleaned;
    if (lastDot !== -1 && lastComma !== -1) {
        const decimalSep = lastDot > lastComma ? '.' : ',';
        const parts = cleaned.split(decimalSep);
        normalized = parts[0].replace(/[.,]/g, '');
    } else {
        normalized = cleaned.replace(/[.,]/g, '');
    }
    const n = parseInt(normalized, 10);
    return Number.isFinite(n) ? n : null;
}

function parseDateToISO(value) {
    if (value == null) return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString().slice(0, 10);
    }
    const s = String(value).trim();
    if (!s) return null;
    // Try YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    // Try DD/MM/YYYY or DD-MM-YYYY
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (m) {
        const dd = String(m[1]).padStart(2, '0');
        const mm = String(m[2]).padStart(2, '0');
        let yyyy = m[3];
        if (yyyy.length === 2) yyyy = '20' + yyyy;
        return `${yyyy}-${mm}-${dd}`;
    }
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return null;
}

async function readXlsxFile(file) {
    return readXlsxFileWithProgress(file, null);
}

function setImportProgress(kind, pct, state = 'loading') {
    const el = document.getElementById(`import-${kind}-progress`);
    if (!el) return;
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const deg = Math.round(clamped * 3.6);
    let color = 'var(--accent-blue)';
    if (state === 'done') color = 'var(--accent-green)';
    if (state === 'error') color = 'var(--accent-red)';
    const remainder = document.body.classList.contains('light-theme') ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)';
    el.style.background = `conic-gradient(${color} ${deg}deg, ${remainder} ${deg}deg)`;
    const span = el.querySelector('span');
    if (span) span.textContent = `${clamped}%`;
}

function setImportFileLabel(kind, file) {
    const label = document.getElementById(`import-${kind}-file`);
    if (!label) return;
    if (file?.name) {
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yyyy = now.getFullYear();
        const hh = String(now.getHours()).padStart(2, '0');
        const mi = String(now.getMinutes()).padStart(2, '0');
        label.textContent = `Cargado: ${dd}/${mm}/${yyyy} ${hh}:${mi}`;
        setImportProgress(kind, 100, 'done');
    } else {
        label.textContent = 'Sin archivo';
    }
}

function setImportPresenceLight(kind, present, title = '') {
    const el = document.getElementById(`import-light-${kind}`);
    if (!el) return;
    el.classList.remove('pending');
    el.classList.toggle('on', !!present);
    el.classList.toggle('off', !present);
    el.title = title || (present ? 'Archivo detectado' : 'Archivo no detectado');
    _updateImportReadyLight();
}

function triggerImportFile(kind) {
    const el = document.getElementById(`file-${kind}`);
    if (el) {
        el.value = '';
        el.click();
    }
}

function onImportFileSelected(kind) {
    const inputId = `file-${kind}`;
    const inputEl = document.getElementById(inputId);
    const file = inputEl?.files?.[0] || null;
    setImportFileLabel(kind, file);
    setImportProgress(kind, file ? 0 : 0, 'loading');
    if (file) {
        uploadFileToLocalServer(kind, file);
    }
    if (inputEl) inputEl.value = '';
}

function uploadFileToLocalServer(kind, file) {
    const statusEl = document.getElementById('import-status');
    if (!file) return;

    setImportProgress(kind, 0, 'loading');

    const formData = new FormData();
    formData.append('file', file, file.name);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/upload?kind=${encodeURIComponent(kind)}`, true);
    xhr.responseType = 'json';

    xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        const pct = e.total ? Math.round((e.loaded / e.total) * 100) : 0;
        setImportProgress(kind, pct, 'loading');
    };

    xhr.onload = () => {
        const ok = xhr.status >= 200 && xhr.status < 300;
        const resp = xhr.response || {};
        if (!ok || !resp.ok) {
            setImportProgress(kind, 100, 'error');
            const msg = resp?.error || `Error subiendo ${kind} (HTTP ${xhr.status})`;
            statusEl.textContent = `No se pudo guardar el archivo en la carpeta del proyecto.\nAsegúrate de estar ejecutando el servidor local: python server.py\n\nDetalle: ${msg}`;
            return;
        }

        window.__UPLOADED__ = window.__UPLOADED__ || {};
        window.__UPLOADED__[kind] = resp.savedAs;
        setImportProgress(kind, 100, 'done');

        const savedLine = `${kind.toUpperCase()}: guardado en ${resp.savedAs} (${(resp.bytes || 0).toLocaleString('es-CL')} bytes)`;
        const prev = statusEl.textContent || '';
        // Keep it short: replace or append a line for this kind
        const lines = prev.split(/\n/).filter(Boolean);
        const filtered = lines.filter(l => !l.toLowerCase().startsWith(kind.toLowerCase() + ':') && !l.toLowerCase().startsWith(kind.toLowerCase() + ' '));
        filtered.push(savedLine);
        statusEl.textContent = filtered.join('\n');
    };

    xhr.onerror = () => {
        setImportProgress(kind, 100, 'error');
        statusEl.textContent = `No se pudo conectar al servidor local para guardar el archivo.\nEjecuta: python server.py\nLuego recarga la página.`;
    };

    xhr.send(formData);
}

function readFileAsArrayBufferWithProgress(file, onProgress) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
        reader.onabort = () => reject(new Error('Lectura cancelada.'));
        reader.onprogress = (e) => {
            if (e.lengthComputable && typeof onProgress === 'function') {
                onProgress(e.loaded, e.total);
            }
        };
        reader.onload = () => resolve(reader.result);
        reader.readAsArrayBuffer(file);
    });
}

async function readXlsxFileWithProgress(file, kind) {
    if (!file) return [];
    if (typeof XLSX === 'undefined') {
        throw new Error('No se pudo cargar la librería XLSX (SheetJS).');
    }

    if (kind) setImportProgress(kind, 0, 'loading');
    const arrayBuffer = await readFileAsArrayBufferWithProgress(file, (loaded, total) => {
        if (!kind) return;
        const pct = total ? Math.round((loaded / total) * 80) : 0;
        setImportProgress(kind, pct, 'loading');
    });

    if (kind) setImportProgress(kind, 88, 'loading');
    const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
    // For SICI, prefer "Consulta1" sheet
    let sheetName;
    if (kind === 'sici') {
        sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('consulta')) || wb.SheetNames?.[0];
    } else {
        sheetName = wb.SheetNames?.[0];
    }
    if (!sheetName) {
        if (kind) setImportProgress(kind, 100, 'done');
        return [];
    }
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });
    if (kind) setImportProgress(kind, 100, 'done');
    console.log(`[${kind || 'xlsx'}] Leyendo hoja "${sheetName}": ${rows.length} filas`);
    return Array.isArray(rows) ? rows : [];
}

function buildDashboardDataFromImports({ sapRows, siciRows, patientRows }) {
    const siciHeaders = siciRows?.[0] ? Object.keys(siciRows[0]) : [];
    const folioKey = pickColumn(siciHeaders, IMPORT_COLUMN_CANDIDATES.folio);
    const descKey = pickColumn(siciHeaders, IMPORT_COLUMN_CANDIDATES.desc);
    const amountKey = pickColumn(siciHeaders, IMPORT_COLUMN_CANDIDATES.amount);
    const dateKey = pickColumn(siciHeaders, IMPORT_COLUMN_CANDIDATES.date);
    const studyKey = pickColumn(siciHeaders, IMPORT_COLUMN_CANDIDATES.study);

    const missing = [];
    if (!folioKey) missing.push('Folio');
    if (!descKey) missing.push('Descripción/Prestación');
    if (!amountKey) missing.push('Monto/Importe');
    if (missing.length) {
        return { error: `No pude detectar columnas mínimas en SICI: ${missing.join(', ')}.\nColumnas disponibles: ${siciHeaders.join(' | ')}` };
    }

    // Patients index by folio
    let patientNameKey = null;
    let patientFolioKey = null;
    const patientHeaders = patientRows?.[0] ? Object.keys(patientRows[0]) : [];
    if (patientHeaders.length) {
        patientFolioKey = pickColumn(patientHeaders, IMPORT_COLUMN_CANDIDATES.folio);
        patientNameKey = pickColumn(patientHeaders, IMPORT_COLUMN_CANDIDATES.patientName);
    }
    const patientByFolio = new Map();
    if (patientFolioKey && patientNameKey) {
        patientRows.forEach(r => {
            const f = String(r[patientFolioKey] ?? '').trim();
            if (!f) return;
            const name = String(r[patientNameKey] ?? '').trim();
            if (name) patientByFolio.set(f, name);
        });
    }

    // SAP index by folio for status (best effort)
    const sapHeaders = sapRows?.[0] ? Object.keys(sapRows[0]) : [];
    const sapFolioKey = pickColumn(sapHeaders, IMPORT_COLUMN_CANDIDATES.folio);
    const sapStatusKey = pickColumn(sapHeaders, IMPORT_COLUMN_CANDIDATES.status);
    const sapStatusByFolio = new Map();
    if (sapFolioKey && sapStatusKey) {
        sapRows.forEach(r => {
            const f = String(r[sapFolioKey] ?? '').trim();
            if (!f) return;
            const st = String(r[sapStatusKey] ?? '').trim();
            if (st) sapStatusByFolio.set(f, st);
        });
    }

    function inferStatusFromSapText(s) {
        const n = normalizeHeaderKey(s);
        if (!n) return null;
        if (n.includes('cobrad') || n.includes('pagad') || n.includes('factur')) return 'cobrado';
        if (n.includes('pend') || n.includes('por cobrar') || n.includes('no pag')) return 'pendiente';
        return null;
    }

    const studyMap = new Map();
    let nextStudyId = 1;

    siciRows.forEach((row) => {
        const folio = String(row[folioKey] ?? '').trim();
        const rawDesc = String(row[descKey] ?? '').trim();
        const amount = parseMoneyToInt(row[amountKey]);
        if (!folio || !rawDesc || amount == null) return;

        const studyName = (studyKey ? String(row[studyKey] ?? '').trim() : '') || 'Sin Estudio';
        if (!studyMap.has(studyName)) {
            studyMap.set(studyName, {
                id: nextStudyId++,
                name: studyName,
                type: 'Importado',
                sponsor: 'SAP / SICI',
                color: STUDY_COLORS[(nextStudyId - 2) % STUDY_COLORS.length],
                prestaciones: [],
            });
        }
        const study = studyMap.get(studyName);

        const patientName = patientByFolio.get(folio);
        const desc = patientName ? `${rawDesc} (${patientName})` : rawDesc;

        const date = parseDateToISO(dateKey ? row[dateKey] : null) || new Date().toISOString().slice(0, 10);
        let status = 'pendiente';
        const sapText = sapStatusByFolio.get(folio);
        const inferred = sapText ? inferStatusFromSapText(sapText) : null;
        if (inferred) status = inferred;

        const maxPrestId = study.prestaciones.reduce((m, p) => Math.max(m, p.id), 0);
        study.prestaciones.push({
            id: maxPrestId + 1,
            desc,
            amount,
            status,
            date,
        });
    });

    const studies = Array.from(studyMap.values()).filter(s => s.prestaciones.length);
    if (!studies.length) {
        return { error: 'No se generaron prestaciones (revisa que SICI tenga folio/descripcion/monto con datos).' };
    }
    return { data: { studies } };
}

// Helper: read xlsx for a given kind – tries server-side API first (handles large files),
// then file input + SheetJS, then fetches raw file from server as last resort.
async function readXlsxForKind(kind) {
    const inputId = `file-${kind}`;
    const file = document.getElementById(inputId)?.files?.[0] || null;

    // 1) Try server-side API (Python openpyxl – handles large files like SICI 100MB+)
    try {
        setImportProgress(kind, 10, 'loading');
        const resp = await fetch(`/api/read-xlsx?kind=${encodeURIComponent(kind)}`);
        if (resp.ok) {
            setImportProgress(kind, 60, 'loading');
            const data = await resp.json();
            if (data.ok && Array.isArray(data.rows)) {
                setImportProgress(kind, 100, 'done');
                console.log(`[${kind}] (server API) Hoja "${data.sheet}": ${data.rows.length} filas`);
                return data.rows;
            }
        }
    } catch (e) {
        console.warn(`[${kind}] Server API falló, intentando con SheetJS...`, e);
    }

    // 2) Try reading from file input with SheetJS in browser
    if (file) {
        try {
            return await readXlsxFileWithProgress(file, kind);
        } catch (e) {
            console.warn(`[${kind}] FileReader falló, intentando fetch...`, e);
        }
    }

    // 3) Fallback: fetch raw file and parse with SheetJS
    for (const ext of ['.xlsx', '.xls']) {
        try {
            const resp = await fetch(`/data/${kind}${ext}`);
            if (!resp.ok) continue;
            setImportProgress(kind, 40, 'loading');
            const ab = await resp.arrayBuffer();
            setImportProgress(kind, 70, 'loading');
            if (typeof XLSX === 'undefined') throw new Error('SheetJS no disponible');
            const wb = XLSX.read(ab, { type: 'array', cellDates: true });
            let sheetName;
            if (kind === 'sici') {
                sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('consulta')) || wb.SheetNames?.[0];
            } else {
                sheetName = wb.SheetNames?.[0];
            }
            if (!sheetName) { setImportProgress(kind, 100, 'done'); return []; }
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: null, raw: false });
            setImportProgress(kind, 100, 'done');
            console.log(`[${kind}] (fetch+SheetJS) Hoja "${sheetName}": ${rows.length} filas`);
            return Array.isArray(rows) ? rows : [];
        } catch (e2) { continue; }
    }

    throw new Error(`No se pudo leer "${kind.toUpperCase()}": no disponible en el input ni en el servidor.`);
}

// Processing modal helpers
let _processingInterval = null;
function showProcessingModal(title = 'Procesando Archivos') {
    const modal = document.getElementById('processing-modal');
    clearInterval(_processingInterval);
    _processingInterval = null;
    document.getElementById('processing-title').textContent = title;
    document.getElementById('processing-step').textContent = 'Iniciando...';
    document.getElementById('processing-timer').textContent = '00:00';
    modal.classList.add('open');
    const start = Date.now();
    _processingInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - start) / 1000);
        const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
        const ss = String(elapsed % 60).padStart(2, '0');
        document.getElementById('processing-timer').textContent = `${mm}:${ss}`;
    }, 1000);
}
function updateProcessingStep(text) {
    const el = document.getElementById('processing-step');
    if (el) el.textContent = text;
}
function hideProcessingModal() {
    clearInterval(_processingInterval);
    _processingInterval = null;
    document.getElementById('processing-modal').classList.remove('open');
}

async function processImports() {
    const statusEl = document.getElementById('import-status');

    // Run prepare-files and files-check in parallel to save time
    const _prepP = fetch('/api/prepare-files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
    }).then(r => r.json()).catch(() => null);

    const _filesP = fetch('/api/files').then(r => r.json()).catch(() => null);

    const [prep, filesData] = await Promise.all([_prepP, _filesP]);

    if (prep?.ok && prep.preparedKinds?.length) {
        statusEl.textContent = `Preparados: ${prep.preparedKinds.map(k => k.toUpperCase()).join(', ')}`;
    }
    if (filesData?.ok && filesData.files) {
        window.__UPLOADED__ = window.__UPLOADED__ || {};
        for (const k of ['sap', 'sici', 'pacientes', 'sae', 'facturacion', 'regulatorio']) {
            const info = filesData.files[k];
            if (info?.readyForProcess) {
                window.__UPLOADED__[k] = info.file || `data/${k}.xlsx`;
            }
        }
    }

    // Check that there are active studies (protocols) before processing
    if (!DATA.studies || DATA.studies.length === 0) {
        statusEl.innerHTML = '<span style="color:var(--accent-red);"><i class="fas fa-exclamation-triangle"></i> Debes asignar protocolos primero. Ve a "Estudios Activos > más…" para agregar protocolos antes de importar datos.</span>';
        return;
    }

    // Check availability: file input OR already uploaded to server
    const kinds = ['sap', 'sici', 'pacientes', 'sae', 'regulatorio'];
    const available = [];
    const missing = [];
    for (const k of kinds) {
        const hasInput = !!(document.getElementById(`file-${k}`)?.files?.[0]);
        const hasUploaded = !!(window.__UPLOADED__?.[k]);
        if (hasInput || hasUploaded) available.push(k);
        else missing.push(k.toUpperCase());
    }

    // At least pacientes must be available
    if (!available.includes('pacientes') && missing.includes('PACIENTES')) {
        statusEl.textContent = `Falta al menos el archivo de PACIENTES. Selecciona y sube antes de procesar.`;
        return;
    }

    // Determine mode: pacientes-only or full
    const pacientesOnly = available.length === 1 && available[0] === 'pacientes';
    const hasSici = available.includes('sici');

    // If we have some files but not all, and not pacientes-only, warn about missing
    if (!pacientesOnly && missing.length) {
        const onlyPac = available.length === 1 && available[0] === 'pacientes';
        if (!onlyPac && !hasSici) {
            statusEl.textContent = `Faltan archivos: ${missing.join(', ')}. Para procesar todo se necesitan los 5 archivos. Para solo pacientes, carga únicamente Pacientes.`;
            return;
        }
    }

    // Show processing modal
    if (pacientesOnly) {
        showProcessingModal('Procesando Pacientes');
        updateProcessingStep('Leyendo archivo de pacientes...');
        statusEl.textContent = 'Procesando...';
    } else {
        showProcessingModal('Procesando Archivos');
        updateProcessingStep('Leyendo SICI (108 MB)... esto puede tomar varios minutos');
        statusEl.textContent = 'Procesando...';
    }
    const yearRange = getYearRange();
    const yearFrom = yearRange.from;
    const yearTo = yearRange.to;
    try {
        let resp;
        if (pacientesOnly || !hasSici) {
            updateProcessingStep('Enviando datos al servidor...');
            const studyNames = (DATA.studies || []).map(s => s.name);
            resp = await fetch('/api/process-pacientes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studyNames, yearFrom, yearTo }),
            });
        } else {
            updateProcessingStep('Procesando SICI, SAP, SAE, Pacientes y Regulatorio...');
            const studyNames = (DATA.studies || []).map(s => s.name);
            resp = await fetch('/api/process-all', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studyNames, yearFrom, yearTo }),
            });
        }
        updateProcessingStep('Recibiendo resultados del servidor...');
        if (!resp.ok) {
            let errMsg = `HTTP ${resp.status}`;
            try { const ej = await resp.json(); errMsg = ej.error || errMsg; } catch(_) {}
            hideProcessingModal();
            statusEl.textContent = 'Error del servidor: ' + errMsg;
            return;
        }

        updateProcessingStep('Parseando respuesta JSON...');
        const result = await resp.json();
        hideProcessingModal();
        if (!result.ok) {
            statusEl.textContent = 'Error procesando: ' + (result.error || 'desconocido');
            return;
        }

        const report = result.report || [];
        statusEl.textContent = 'Resultados recibidos. Confirmando...';

        // Check dashboard data
        if (result.dashboardError && !result.dashboardData) {
            statusEl.innerHTML = `<span style="color:var(--accent-red)">⚠ ${result.dashboardError}</span>`;
            return;
        }

        const applyOk = await _customConfirm('¿Aplicar estos datos importados al dashboard? Esto reemplaza los datos actuales guardados en el navegador.', { title: 'Importar Datos', confirmText: 'Aplicar', accent: '#3b82f6' });
        if (!applyOk) {
            statusEl.textContent = 'Proceso completado (no aplicado).';
            return;
        }

        // Apply dashboard data
        if (result.dashboardData) {
            DATA = ensureDefaultStudiesActive(result.dashboardData);
            saveData(DATA);
        }

        // Apply patients from Consolidado
        if (result.patients?.length) {
            PATIENTS = result.patients;
            savePatients(PATIENTS);
        }

        // Apply generated tables
        if (result.tablaPacientes?.length) {
            GENERATED_TABLES.pacientes = result.tablaPacientes;
        }
        if (result.siciFiltered?.length) {
            GENERATED_TABLES.protocolos = _normalizeGeneratedSiciRows(result.siciFiltered);
        }
        if (result.saeByStudy && typeof result.saeByStudy === 'object') {
            SAE_BY_STUDY = result.saeByStudy;
        }
        if (result.saeStats && typeof result.saeStats === 'object') {
            SAE_STATS = result.saeStats;
            updateSaeCard();
        }
        if (Array.isArray(result.saeRawRows)) {
            SAE_RAW_ROWS = result.saeRawRows;
        }
        if (Array.isArray(result.saeAllRows)) {
            SAE_ALL_ROWS = result.saeAllRows;
        }
        if (Array.isArray(result.sapAllRows)) {
            SAP_ALL_ROWS = result.sapAllRows;
        }
        saveGeneratedTables();

        refreshAll();
        updateTablasUI();

        // Re-load regulatorio data (may have been unavailable at page init)
        await autoLoadRegulatorio();
        updateTablasUI();

        // Build compact summary from verbose report
        statusEl.innerHTML = buildCompactReport(report, result);
    } catch (e) {
        hideProcessingModal();
        statusEl.textContent = 'Error procesando: ' + (e?.message || String(e));
    }
}

let _restoreGeneratedTablesInFlight = null;
async function _maybeRestoreGeneratedTablesFromServer() {
    const missingPac = !(GENERATED_TABLES.pacientes?.length);
    const missingSici = !(GENERATED_TABLES.protocolos?.length);
    const missingSaeSummary = !(Object.keys(SAE_BY_STUDY || {}).length || Object.keys(SAE_STATS || {}).length);
    if ((!missingPac && !missingSici && !missingSaeSummary) || _restoreGeneratedTablesInFlight) return _restoreGeneratedTablesInFlight;
    const canRestorePacSici = !!(window.__UPLOADED__?.pacientes) && !!(window.__UPLOADED__?.sici);
    const canRestoreSae = !!(window.__UPLOADED__?.sae);
    if ((missingPac || missingSici) && !canRestorePacSici) return null;
    if (missingSaeSummary && !canRestoreSae && !canRestorePacSici) return null;

    const statusEl = document.getElementById('import-status');
    const yearRange = getYearRange();
    const studyNames = Array.isArray(DATA.studies) ? DATA.studies.map(s => s.name).filter(Boolean) : [];

    _restoreGeneratedTablesInFlight = (async () => {
        try {
            if (statusEl) statusEl.textContent = 'Restaurando tablas detectadas desde el servidor...';
            const resp = await fetch('/api/process-all', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studyNames, yearFrom: yearRange.from, yearTo: yearRange.to,
                    includeSaeRawRows: false, includeSaeAllRows: false, includeSapAllRows: false }),
            });
            if (!resp.ok) return null;
            const result = await resp.json();
            if (!result?.ok) return null;

            if (result.dashboardData) {
                DATA = ensureDefaultStudiesActive(result.dashboardData);
                saveData(DATA);
            }
            if (result.patients?.length) {
                PATIENTS = result.patients;
                savePatients(PATIENTS);
            }
            if (result.tablaPacientes?.length) GENERATED_TABLES.pacientes = result.tablaPacientes;
            if (result.siciFiltered?.length) GENERATED_TABLES.protocolos = _normalizeGeneratedSiciRows(result.siciFiltered);
            if (result.saeByStudy && typeof result.saeByStudy === 'object') SAE_BY_STUDY = result.saeByStudy;
            if (result.saeStats && typeof result.saeStats === 'object') SAE_STATS = result.saeStats;
            if (Array.isArray(result.saeRawRows)) SAE_RAW_ROWS = result.saeRawRows;
            if (Array.isArray(result.saeAllRows)) SAE_ALL_ROWS = result.saeAllRows;
            if (Array.isArray(result.sapAllRows)) {
                SAP_ALL_ROWS = result.sapAllRows;
                SAP_ROW_COUNT = result.sapAllRows.length;
            }
            saveGeneratedTables();
            refreshAll();
            updateTablasUI();
            if (statusEl) statusEl.innerHTML = '<span style="color:var(--accent-green)"><i class="fas fa-check-circle"></i> Tablas restauradas automáticamente desde los archivos detectados.</span>';
            return result;
        } catch (error) {
            console.error('[restore] Restauración automática fallida:', error);
            if (statusEl) statusEl.innerHTML = '<span style="color:var(--accent-orange)"><i class="fas fa-exclamation-circle"></i> Se detectaron los archivos, pero la restauración automática falló. Presiona <strong>Procesar</strong> para cargar los datos.</span>';
            return null;
        } finally {
            _restoreGeneratedTablesInFlight = null;
        }
    })();

    return _restoreGeneratedTablesInFlight;
}

/**
 * Transform verbose server report into a compact, icon-rich HTML summary.
 */
function buildCompactReport(rawLines, result) {
    const lines = rawLines || [];
    const txt = lines.join('\n');

    // Extract key numbers via regex
    const num = (pattern) => { const m = txt.match(pattern); return m ? m[1] : null; };
    const fmt = (n) => n ? Number(n.replace(/,/g, '')).toLocaleString('es-CL') : '—';

    const protos   = num(/Protocolos activos:\s*(\d+)/);
    // Prefer Pacientes-Consolidado line (actual patient source) over generic Pacientes line
    const pacFile  = num(/Pacientes-Consolidado:\s*([\d,]+)\s*filas/) || num(/Pacientes:\s*([\d,]+)\s*filas/);
    const pacHoja  = txt.match(/Pacientes-Consolidado:.*\[hoja:\s*([^\]]+)\]/)?.[1] || txt.match(/Pacientes:.*\[hoja:\s*([^\]]+)\]/)?.[1] || '';
    const siciFile = num(/SICI:\s*([\d,]+)\s*filas/);
    const siciHoja = txt.match(/SICI:.*\[hoja:\s*([^\]]+)\]/)?.[1] || '';
    const sapFile  = num(/SAP:\s*([\d,]+)\s*filas/);
    const sapHoja  = txt.match(/SAP:.*\[hoja:\s*([^\]]+)\]/)?.[1] || '';
    const saeFile  = num(/SAE:\s*([\d,]+)\s*filas/);
    const saeHoja  = txt.match(/SAE:.*\[hoja:\s*([^\]]+)\]/)?.[1] || '';
    const regFile  = num(/Regulatorio:\s*([\d,]+)\s*filas/);
    const regHoja  = txt.match(/Regulatorio:.*\[hoja:\s*([^\]]+)\]/)?.[1] || '';
    const facFile  = num(/Facturación:\s*([\d,]+)\s*filas/);
    const facHoja  = txt.match(/Facturación:.*\[hoja:\s*([^\]]+)\]/)?.[1] || '';

    const pacTotal  = num(/Pacientes \(Consolidado\):\s*([\d,]+)/);
    const pacActive = num(/Pacientes activos:\s*([\d,]+)/);
    const siciFiltr = num(/SICI filas filtradas[^:]*:\s*([\d,]+)/);
    const siciDesc  = num(/SICI filtrado para descarga:\s*([\d,]+)/);
    const regActive = num(/Regulatorio filtrado[^:]*:\s*(\d+)/);
    const regTotal  = num(/Regulatorio filtrado[^:]*:\s*\d+\s*de\s*(\d+)/);
    const tabProtos = num(/Tabla Protocolos:\s*(\d+)/);
    const dashStudies = result?.dashboardData?.studies?.length || num(/Dashboard:\s*(\d+)\s*estudios/);

    // File summary rows (single column, one per line)
    const fileRow = (color, label, count, sheet) => {
        if (!count) return '';
        return `<div style="padding:1px 0;">` +
            `<span style="color:${color};font-size:7px;">●</span> ` +
            `<b>${label}</b> ${fmt(count)}` +
            (sheet ? ` <span style="opacity:.4;font-size:9.5px;">${sheet}</span>` : '') +
            `</div>`;
    };

    const fileRows = [
        fileRow('var(--accent-cyan)',   'PAC',  pacFile, pacHoja),
        fileRow('var(--accent-purple)', 'SICI', siciFile, siciHoja),
        fileRow('var(--accent-green)',  'SAP',  sapFile, sapHoja),
        fileRow('#f97316',              'SAE',  saeFile, saeHoja),
        fileRow('var(--accent-orange)', 'REG',  regFile, regHoja),
        fileRow('var(--accent-blue)',   'FAC',  facFile, facHoja),
    ].filter(Boolean);

    // Result summary
    const resultLines = [];
    if (pacTotal)    resultLines.push(`👥 <b>${fmt(pacActive || pacTotal)}</b> activos de ${fmt(pacTotal)}`);
    if (siciFile)    resultLines.push(`📋 <b>${fmt(siciFiltr)}</b> prestaciones de ${fmt(siciFile)}`);
    if (dashStudies) resultLines.push(`📊 <b>${dashStudies}</b> estudios`);

    const hasTables = GENERATED_TABLES.pacientes?.length || GENERATED_TABLES.protocolos?.length;

    return `<div style="line-height:1.4;font-size:10.5px;">`+
        `<div style="margin-bottom:4px;font-weight:600;color:var(--accent-green);font-size:11px;">✓ Completado · ${protos || '—'} protocolos</div>`+
        `<div style="margin-bottom:4px;">${fileRows.join('')}</div>`+
        (resultLines.length ? `<div style="border-top:1px solid var(--border);padding-top:3px;margin-top:1px;">${resultLines.join('<br>')}</div>` : '')+
        (hasTables ? `<div style="margin-top:3px;opacity:.5;font-size:9.5px;">Tablas disponibles ↑</div>` : '')+
        `</div>`;
}
// =========================================================

// =========================================================
// DOWNLOADABLE TABLES (Pacientes / Protocolos)
// =========================================================

function getDateSuffix() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}${mm}${yyyy}`;
}

function generateDownloadableTables(siciRows, regulatorioRows) {
    // --- Build Pacientes table from SICI ---
    const siciH = siciRows?.[0] ? Object.keys(siciRows[0]) : [];
    const rutKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.patientRut);
    const pacKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.patientName);
    const convKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.study);
    const origenKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.origen);
    const fechaKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.date);
    const fichaKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.ficha);
    const folioKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.folio);
    const descKey = pickColumn(siciH, IMPORT_COLUMN_CANDIDATES.desc);

    // Unique patients indexed by RUT, collecting date range and origins
    const patMap = new Map();
    siciRows.forEach(row => {
        const rut = normalizeRut(row[rutKey]);
        if (!rut) return;
        const nombre = pacKey ? String(row[pacKey] ?? '').trim() : '';
        const convenio = convKey ? String(row[convKey] ?? '').trim() : '';
        const origen = origenKey ? String(row[origenKey] ?? '').trim() : '';
        const fecha = fechaKey ? String(row[fechaKey] ?? '').trim() : '';
        const ficha = fichaKey ? String(row[fichaKey] ?? '').trim() : '';

        if (!patMap.has(rut)) {
            patMap.set(rut, {
                rut,
                nombre,
                ficha,
                convenio: new Set(),
                origenes: new Set(),
                fechaMin: fecha,
                fechaMax: fecha,
                totalPrestaciones: 0,
            });
        }
        const p = patMap.get(rut);
        if (convenio) p.convenio.add(convenio);
        if (origen) p.origenes.add(origen);
        if (fecha) {
            if (!p.fechaMin || fecha < p.fechaMin) p.fechaMin = fecha;
            if (!p.fechaMax || fecha > p.fechaMax) p.fechaMax = fecha;
        }
        p.totalPrestaciones++;
    });

    // Build primary study map from patient file (most recent fechaCI per RUT)
    const _pacPrimaryMap = (typeof _buildPrimaryStudyMap === 'function' && PATIENTS?.length)
        ? _buildPrimaryStudyMap(PATIENTS) : new Map();

    const pacientesData = Array.from(patMap.values()).map(p => ({
        'RUT': p.rut,
        'Paciente': p.nombre,
        'Ficha': p.ficha,
        'Protocolo Principal (PAC)': _pacPrimaryMap.get(p.rut) || Array.from(p.convenio)[0] || '',
        'Protocolo/Convenio (SICI)': Array.from(p.convenio).join('; '),
        'Orígenes': Array.from(p.origenes).join('; '),
        'Primera Fecha': p.fechaMin,
        'Última Fecha': p.fechaMax,
        'Total Prestaciones': p.totalPrestaciones,
    }));

    GENERATED_TABLES.pacientes = pacientesData;

    // --- Build Protocolos table from Regulatorio + SICI stats ---
    const protocolosData = [];
    if (REGULATORIO_DATA.length) {
        const tipKey = Object.keys(REGULATORIO_DATA[0] || {}).find(k => k.toLowerCase().includes('tipificaci')) || null;
        const coKey = Object.keys(REGULATORIO_DATA[0] || {}).find(k => k.toLowerCase().includes('orden') && k.toLowerCase().includes('co')) || null;
        const sponsorKey = Object.keys(REGULATORIO_DATA[0] || {}).find(k => k.toLowerCase() === 'sponsor') || null;

        REGULATORIO_DATA.forEach(reg => {
            const estudio = reg['Estudio'] || '';
            if (!estudio) return;
            // Count SICI rows that match this protocol
            const norm = _normStudy(estudio);
            let siciCount = 0;
            if (convKey) {
                siciRows.forEach(row => {
                    const conv = _normStudy(row[convKey]);
                    if (conv.includes(norm) || norm.includes(conv)) siciCount++;
                });
            }
            protocolosData.push({
                'Protocolo': estudio,
                'Fase': reg['Fase'] || '',
                'Patología': reg['Patología'] || reg['Patologia'] || '',
                'Tipificación': tipKey ? (reg[tipKey] || '') : '',
                'PI': reg['PI'] || '',
                'Coordinador': reg['Coordinador Clínico'] || reg['Coordinador Botiquín'] || '',
                'Regulatorio': reg['Regulatorio'] || '',
                'Sponsor': sponsorKey ? (reg[sponsorKey] || '') : (reg['Sponsor'] || ''),
                'CO (Finanzas)': coKey ? (reg[coKey] || '') : '',
                'Status': reg['Status'] || '',
                'Prestaciones SICI': siciCount,
            });
        });
    }

    GENERATED_TABLES.protocolos = _normalizeGeneratedSiciRows(protocolosData);
    saveGeneratedTables();

    // Update sidebar UI
    updateTablasUI();
    console.log(`Tablas generadas: ${pacientesData.length} pacientes, ${protocolosData.length} protocolos`);
}

function updateTablasUI() {
    const suffix = getDateSuffix();
    const pacEl   = document.getElementById('tabla-pacientes');
    const protEl  = document.getElementById('tabla-protocolos');
    const saeEl   = document.getElementById('tabla-sae');
    const regEl   = document.getElementById('tabla-regulatorio');
    const sapEl   = document.getElementById('tabla-sap');
    const pacName  = document.getElementById('tabla-pacientes-name');
    const protName = document.getElementById('tabla-protocolos-name');
    const saeName  = document.getElementById('tabla-sae-name');
    const regName  = document.getElementById('tabla-regulatorio-name');
    const sapName  = document.getElementById('tabla-sap-name');

    const pacN  = GENERATED_TABLES.pacientes?.length || 0;
    const protN = GENERATED_TABLES.protocolos?.length || 0;
    const saeN  = SAE_RAW_ROWS.length || 0;
    // REG count: filtered by active protocols (same as download)
    let regN = 0;
    if (REGULATORIO_DATA.length) {
        const _estK = Object.keys(REGULATORIO_DATA[0] || {}).find(k =>
            ['estudio','protocolo','study','convenio'].some(c => k.toLowerCase().includes(c))
        ) || 'Estudio';
        const _actN = getActiveStudyNames();
        regN = REGULATORIO_DATA.filter(r => {
            const st = _normStudy(r[_estK]);
            return !st ? false : _actN.some(a => {
                const an = _normStudy(a);
                return st === an || st.includes(an) || an.includes(st);
            });
        }).length || REGULATORIO_DATA.length;
    }
    const fmtN  = n => n ? ` (${n.toLocaleString('es-CL')})` : '';

    if (pacN) {
        pacEl.classList.remove('disabled');
        pacName.textContent = `PAC${fmtN(pacN)}`;
    } else {
        pacEl.classList.add('disabled');
        pacName.textContent = 'PAC';
    }

    if (protN) {
        protEl.classList.remove('disabled');
        protName.textContent = `SICI${fmtN(protN)}`;
    } else {
        protEl.classList.add('disabled');
        protName.textContent = 'SICI';
    }

    if (saeEl) {
        if (saeN) {
            saeEl.classList.remove('disabled');
            saeName.textContent = `SAE${fmtN(saeN)}`;
        } else {
            saeEl.classList.add('disabled');
            saeName.textContent = 'SAE';
        }
    }

    if (regEl) {
        if (regN) {
            regEl.classList.remove('disabled');
            regName.textContent = `REG${fmtN(regN)}`;
        } else {
            regEl.classList.add('disabled');
            regName.textContent = 'REG';
        }
    }

    // SAP: filtered by SICI PEDIDO_SAP (same logic as downloadTablaSAP)
    let sapN = 0;
    if (SAP_ALL_ROWS?.length) {
        const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
        if (siciRows.length) {
            const _cleanN = v => String(v ?? '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '');
            const pedKey = Object.keys(siciRows[0]).find(k => k.toUpperCase() === 'PEDIDO_SAP') || 'PEDIDO_SAP';
            const siciPedidos = new Set();
            siciRows.forEach(r => { const p = _cleanN(r[pedKey]); if (p) siciPedidos.add(p); });
            const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
            const SAP_ORDER_RX = /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i;
            const sapOrderCol = sapHdr.find(h => SAP_ORDER_RX.test(h)) || '';
            if (siciPedidos.size > 0 && sapOrderCol) {
                sapN = SAP_ALL_ROWS.filter(row => siciPedidos.has(_cleanN(row[sapOrderCol]))).length;
            } else {
                sapN = SAP_ALL_ROWS.length;
            }
        } else {
            sapN = SAP_ALL_ROWS.length;
        }
    } else {
        sapN = SAP_ROW_COUNT || 0;
    }
    if (sapEl) {
        if (sapN) {
            sapEl.classList.remove('disabled');
            sapName.textContent = `SAP${fmtN(sapN)}`;
        } else {
            sapEl.classList.add('disabled');
            sapName.textContent = 'SAP';
        }
    }
    _updateTablasCountBadge();
    updateSolicitudesUI();
}

function downloadXlsxFromArray(data, fileName) {
    if (!data?.length) return;
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Datos');
    XLSX.writeFile(wb, fileName + '.xlsx');
}

function downloadTablaPacientes() {
    if (!GENERATED_TABLES.pacientes?.length) return;
    const suffix = getDateSuffix();
    downloadXlsxFromArray(GENERATED_TABLES.pacientes, `Pacientes_${suffix}`);
}

function downloadTablaProtocolos() {
    if (!GENERATED_TABLES.protocolos?.length) return;
    const suffix = getDateSuffix();

    const _primaryPatients = (typeof _buildPrimaryPatientMap === 'function' && PATIENTS?.length)
        ? _buildPrimaryPatientMap(PATIENTS) : new Map();

    let rows = GENERATED_TABLES.protocolos;
    if (_primaryPatients.size && rows[0]) {
        const _allKeys = Object.keys(rows[0]);
        const _rutK = _allKeys.find(k => /^rut[_\s]?paciente$/i.test(k))
                   || _allKeys.find(k => /^rut$/i.test(k)) || '';
        const _estudioK = _allKeys.find(k => /^estudio$/i.test(k)) || '';
        const _convK = _allKeys.find(k => /^convenio/i.test(k)) || '';
        const _screeningK = _allKeys.find(k => /screening|n_screening/i.test(k)) || '';
        const _pacienteK = _allKeys.find(k => /^paciente$/i.test(k) || /^nombre.*paciente$/i.test(k) || /^nombre$/i.test(k)) || '';
        if (_rutK && (_estudioK || _screeningK || _convK || _pacienteK)) {
            rows = rows.map(r => {
                const rut = typeof normalizeRut === 'function'
                    ? normalizeRut(r[_rutK]) : String(r[_rutK] || '').trim();
                const primary = rut ? (_primaryPatients.get(rut) || null) : null;
                if (!primary) return r;
                let next = r;
                if (_estudioK && primary.protocolo && r[_estudioK] !== primary.protocolo) {
                    next = { ...next, [_estudioK]: primary.protocolo };
                }
                if (_convK && primary.protocolo && next[_convK] !== primary.protocolo) {
                    next = next === r ? { ...next } : next;
                    next[_convK] = primary.protocolo;
                }
                if (_screeningK && primary.screening && next[_screeningK] !== primary.screening) {
                    next = next === r ? { ...next } : next;
                    next[_screeningK] = primary.screening;
                }
                if (_pacienteK && primary.nombre && next[_pacienteK] !== primary.nombre) {
                    next = next === r ? { ...next } : next;
                    next[_pacienteK] = primary.nombre;
                }
                return next;
            });
        }
    }

    downloadXlsxFromArray(rows, `SICI_Filtrado_${suffix}`);
}

function _downloadSolicitudesWorkbook(filePrefix, emptyMessage, summarySheetName, detailSheetName, summaryRows, detailRows) {
    if (!detailRows.length) { alert(emptyMessage); return; }
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }

    const suffix = getDateSuffix();
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), summarySheetName);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), detailSheetName);
    XLSX.writeFile(wb, `${filePrefix}_${suffix}.xlsx`);
}

// =========================================================
// CAMBIO BP – HELPERS
// =========================================================
const _SAP_BP_COLS = [
    { label: 'Pedido de cliente',            rx: /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i },
    { label: 'Solicitante',                  rx: /^solicitante$/i },
    { label: 'Referencia cliente',           rx: /referencia\s*cliente/i },
    { label: 'Fecha preferente de entrega',  rx: /fecha.*prefer|prefer.*entrega|fecha.*(de\s*)?entrega/i },
    { label: 'Estado global',               rx: /estado\s*global/i },
    { label: 'Valor neto',                  rx: /^valor\s*neto$/i },
    { label: 'Fecha documento',             rx: /fecha\s*doc/i },
    { label: 'Bloqueo de factura',          rx: /bloqueo\s*(de\s*)?factura\b/i },
    { label: 'Status de bloqueo de factura', rx: /status\s*(de\s*)?bloqueo|estado\s*(de\s*)?bloqueo/i },
    { label: 'Creado por',                  rx: /creado\s*por/i }
];

function _detectBPCols(sapHdr) {
    return _SAP_BP_COLS.map(({ label, rx }) => ({
        label,
        key: sapHdr.find(h => rx.test(h)) || null
    }));
}

function _getSapRowsForCambioBP(studyFilter) {
    const summary = _computeCambioBpRequests();
    if (!summary.details.length || !SAP_ALL_ROWS?.length) return [];
    const pedidos = new Set(
        summary.details
            .filter(d => !studyFilter || d.estudio === studyFilter)
            .map(d => d.pedidoSap)
    );
    const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
    const sapOrderCol = sapHdr.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
    if (!sapOrderCol) return [];
    return SAP_ALL_ROWS.filter(row => pedidos.has(_normalizePedidoForSolicitud(row[sapOrderCol])));
}

function _buildBPOutputRows(sapRows, colDefs) {
    return sapRows.map(row => {
        const out = {};
        colDefs.forEach(c => { if (c.key) out[c.label] = row[c.key] ?? ''; });
        return out;
    });
}

// =========================================================
// CAMBIO BP – JIRA WORKFLOW
// =========================================================
const _BP_JIRA_DEFS = [
    { label: 'Soporte Facturación', to: 'soporte.facturacion@falp.org', toName: 'Soporte Facturación', greet: 'Estimado equipo de Soporte Facturación,', folioOnly: false },
    { label: 'Soporte Aplicativo', to: 'soporte.aplicativo@falp.org', toName: 'Soporte Aplicativo', greet: 'Estimado equipo de Soporte Aplicativo,', folioOnly: false },
    { label: 'Cuentas por Cobrar', to: 'soporte.cuentasporcobrar@falp.org', toName: 'Soporte Cuentas por Cobrar', greet: 'Estimado equipo de Soporte Cuentas por Cobrar,', folioOnly: true },
    { label: 'Integración a SAP', to: 'natalia.lopez@falp.org', toName: 'Natalia Marcela Lopez Mujica', greet: 'Estimados Natalia y Ruben,', folioOnly: false, extraTo: 'talar@falp.org', extraToName: 'Ruben Marcelo Tala Appelgren' }
];
const _BP_CC = 'analistas.uido@falp.org';

function _bpKey(study) { return 'cambioBP_' + study.replace(/\W/g, '_'); }
function _bpLoad(study) { try { return JSON.parse(localStorage.getItem(_bpKey(study)) || '{}'); } catch (e) { return {}; } }
function _bpSave(study, patch) { try { const curr = _bpLoad(study); localStorage.setItem(_bpKey(study), JSON.stringify({ ...curr, ...patch })); } catch (e) {} }
function _bpJiraDone(study, idx) { return _bpLoad(study)['j' + idx] === true; }
function _bpToday() { return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function _bpEscapeHtml(v) {
    return String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function _bpSourceLabel(tipo) {
    if (tipo === 'folio') return 'Folios';
    if (tipo === 'caja') return 'Caja';
    if (tipo === 'mixto') return 'Mixto';
    return 'Por definir';
}
function _bpSourceBadge(tipo) {
    if (tipo === 'folio') return { bg: 'rgba(167,139,250,0.15)', color: '#a78bfa' };
    if (tipo === 'caja') return { bg: 'rgba(244,114,182,0.15)', color: '#f472b6' };
    if (tipo === 'mixto') return { bg: 'rgba(245,158,11,0.14)', color: '#f59e0b' };
    return { bg: 'rgba(100,116,139,0.14)', color: '#94a3b8' };
}
function _bpGetStudySummary(study) {
    const summary = _computeCambioBpRequests?.() || { byStudy: [] };
    return summary.byStudy.find(s => s.estudio === study) || null;
}
function _bpIsSkipped(studySummary, idx) {
    const jira = _BP_JIRA_DEFS[idx];
    return jira.folioOnly && !studySummary?.hasFolio;
}
function _bpDoneCount(study, studySummary) {
    return _BP_JIRA_DEFS.reduce((n, _, idx) => n + (_bpIsSkipped(studySummary, idx) || _bpJiraDone(study, idx) ? 1 : 0), 0);
}
function _bpAllDone(study, studySummary) {
    return _bpDoneCount(study, studySummary) === _BP_JIRA_DEFS.length;
}
function _bpSyncStatus(study, studySummary) {
    const data = _bpLoad(study);
    const terminado = _bpAllDone(study, studySummary);
    const patch = {};
    const nextStatus = terminado ? 'terminado' : 'esperando';
    if (data.status !== nextStatus) patch.status = nextStatus;
    if (terminado && data.status !== 'terminado') patch.completedDate = _bpToday();
    if (Object.keys(patch).length) _bpSave(study, patch);
}
function _bpSetCompletedDate(study, value) {
    _bpSave(study, { completedDate: value || '' });
    renderCambioBPSection();
}
function _toggleBpJiraDone(study, idx) {
    const wasDone = _bpJiraDone(study, idx);
    const patch = { ['j' + idx]: !wasDone };
    if (!wasDone) patch['jd' + idx] = _bpToday();
    else patch['jd' + idx] = '';
    _bpSave(study, patch);
    const studySummary = _bpGetStudySummary(study);
    if (studySummary) _bpSyncStatus(study, studySummary);
    renderCambioBPSection();
}

function _bpBuildEmailPayload(study, studySummary, jiraIdx) {
    const jira = _BP_JIRA_DEFS[jiraIdx];
    const sourceLabel = _bpSourceLabel(studySummary?.origenTipo).toUpperCase();
    const stepLabel = String(jiraIdx + 1).padStart(2, '0');

    /* folio integration line for step 4 (Integración a SAP) */
    let folioIntegrationLine = '';
    let folioSolicitante = '';
    if (jiraIdx === 3) {
        const bpData = _computeCambioBpRequests();
        const allDetails = bpData.details.filter(d => d.estudio === study);
        const folioDetails = allDetails.filter(d => d.origenTipo === 'folio' || d.origenTipo === 'mixto');
        const cajaDetails  = allDetails.filter(d => d.origenTipo === 'caja'  || d.origenTipo === 'mixto');
        const folioPedidos = folioDetails.map(d => d.pedidoSap).filter(Boolean);
        const cajaPedidos  = cajaDetails.map(d => d.pedidoSap).filter(Boolean);
        const folioSols = new Set(folioDetails.map(d => d.solicitanteActual).filter(Boolean));
        folioSolicitante = folioSols.size ? Array.from(folioSols).join(' | ') : '';
        const _joinList = arr => arr.length === 1 ? arr[0] : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1];
        const parts = [];
        if (folioPedidos.length) {
            const label = folioPedidos.length === 1 ? 'del folio' : 'de los folios';
            parts.push(`${label} ${_joinList(folioPedidos)} (tipo de pedido ZPRO, canal 40)`);
        }
        if (cajaPedidos.length) {
            parts.push(cajaPedidos.length === 1 ? 'de un pedido de caja' : 'de algunos pedidos de caja');
        }
        if (parts.length) {
            folioIntegrationLine = `Se requiere la integración a SAP ${parts.join(', y también ')}.`;
        }
    }
    const intro = jiraIdx === 0
        ? 'Junto con saludar, solicito su apoyo para iniciar la gestión de cambio de BP del protocolo indicado a continuación.'
        : `Junto con saludar, y dando continuidad a la gestión de cambio de BP del protocolo ${study}, solicito su apoyo para gestionar el paso ${stepLabel}.`;
    const statuses = _BP_JIRA_DEFS.map((item, idx) => {
        if (_bpIsSkipped(studySummary, idx)) return { num: idx + 1, label: item.label, status: 'No aplica', color: '#64748b' };
        if (idx < jiraIdx) return { num: idx + 1, label: item.label, status: _bpJiraDone(study, idx) ? '✔' : 'Pendiente', color: _bpJiraDone(study, idx) ? '#16a34a' : '#f59e0b' };
        if (idx === jiraIdx) return { num: idx + 1, label: item.label, status: 'En Proceso', color: '#2563eb' };
        return { num: idx + 1, label: item.label, status: 'En espera', color: '#64748b' };
    }).filter((_, idx) => idx <= jiraIdx);
    
    const subjectText = `Cambio BP | ${study} | Paso ${stepLabel} - ${jira.label}`;
    const displaySolicitante = (jiraIdx === 2 && folioSolicitante) ? folioSolicitante : (studySummary?.solicitanteActual || '(Vacío)');
    const plainText = [
        jira.greet,
        '',
        intro,
        '',
        `Paso en gestión: ${jira.label}`,
        '',
        'Estado del flujo:',
        ...statuses.map(s => `${s.num}. ${s.label} - ${s.status}`),
        '',
        'Detalle de la solicitud:',
        `Protocolo: ${study}`,
        `Solicitante actual: ${displaySolicitante}`,
        `Debe quedar asignado a: ${studySummary?.solicitanteDebeSer || SOLICITUDES_CAMBIO_BP_TARGET}`,
        '',
        ...(folioIntegrationLine ? [folioIntegrationLine, ''] : []),
        'Se adjunta archivo Excel con el detalle de las transacciones que requieren gestión para este cambio de BP.',
        'Agradezco de antemano su gestión,',
        ''
    ].join('\n');
    const htmlText = `
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#333333;background:#ffffff;padding:0;max-width:920px;">
            <p style="margin:0 0 18px;">${_bpEscapeHtml(jira.greet)}</p>
            <p style="margin:0 0 28px;">${_bpEscapeHtml(intro)}</p>

            <div style="font-weight:bold;color:#0f3b72;margin:0 0 10px;text-transform:uppercase;font-size:13px;letter-spacing:0.5px;">E s t a d o &nbsp; d e l &nbsp; f l u j o</div>
            <table style="border-collapse:collapse;width:auto;margin:0 0 28px;">
                ${statuses.map(item => `<tr>
                    <td style="padding:4px 16px 4px 0;font-weight:bold;white-space:nowrap;color:#475569;">${item.num}. ${_bpEscapeHtml(item.label)}</td>
                    <td style="padding:4px 0 4px 16px;white-space:nowrap;text-align:left;">
                        <span style="color:${item.color};font-weight:bold;">${_bpEscapeHtml(item.status)}</span>
                    </td>
                </tr>`).join('')}
            </table>

            <div style="font-weight:bold;color:#0f3b72;margin:0 0 10px;text-transform:uppercase;font-size:13px;letter-spacing:0.5px;">D e t a l l e &nbsp; d e &nbsp; l a &nbsp; s o l i c i t u d</div>
            <table style="border-collapse:collapse;width:100%;max-width:900px;margin:0 0 28px;">
                <tr>
                    <td style="background:#0f3b72;color:#ffffff;border:1px solid #0f3b72;padding:8px 10px;font-weight:bold;font-size:11px;text-align:center;">PROTOCOLO</td>
                    <td style="background:#0f3b72;color:#ffffff;border:1px solid #0f3b72;padding:8px 10px;font-weight:bold;font-size:11px;text-align:center;">SOLICITANTE ACTUAL</td>
                    <td style="background:#0f3b72;color:#ffffff;border:1px solid #0f3b72;padding:8px 10px;font-weight:bold;font-size:11px;text-align:center;">DEBE QUEDAR ASIGNADO A</td>
                </tr>
                <tr>
                    <td style="border:1px solid #cbd5e1;padding:10px 12px;text-align:center;font-weight:bold;font-size:11px;color:#1e293b;">${_bpEscapeHtml(study)}</td>
                    <td style="border:1px solid #cbd5e1;padding:10px 12px;text-align:center;font-size:11px;color:#334155;">${(() => { const parts = displaySolicitante.split('|').map(p => p.trim()).filter(Boolean); return parts.length > 1 ? '<ul style="margin:0 auto;padding-left:0;list-style-position:inside;text-align:left;display:inline-block;">' + parts.map(p => '<li style="margin-bottom:4px;">' + _bpEscapeHtml(p) + '</li>').join('') + '</ul>' : _bpEscapeHtml(parts[0] || '(Vacío)'); })()}</td>
                    <td style="border:1px solid #cbd5e1;padding:10px 12px;text-align:center;font-weight:bold;font-size:11px;color:#1e293b;">${_bpEscapeHtml(studySummary?.solicitanteDebeSer || SOLICITUDES_CAMBIO_BP_TARGET)}</td>
                </tr>
            </table>

            ${folioIntegrationLine ? `<p style="margin:0 0 16px;background:#fff3cd;border-left:4px solid #f59e0b;padding:10px 14px;font-weight:600;color:#92400e;">${_bpEscapeHtml(folioIntegrationLine)}</p>` : ''}
            <p style="margin:0 0 16px;">Se adjunta archivo Excel con el detalle de las transacciones que requieren gestión para este cambio de BP.</p>
            <p style="margin:0;">Agradezco de antemano su gestión,</p>
        </div>`;
    return { subjectText, plainText, htmlText };
}

function _bpCopyAddr(btn, email) {
    navigator.clipboard.writeText(email).then(() => {
        btn.innerHTML = '<i class="fas fa-check" style="color:#22c55e;"></i>';
        setTimeout(() => { btn.innerHTML = '<i class="fas fa-copy"></i>'; }, 1500);
    }).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = email; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        btn.innerHTML = '<i class="fas fa-check" style="color:#22c55e;"></i>';
        setTimeout(() => { btn.innerHTML = '<i class="fas fa-copy"></i>'; }, 1500);
    });
}

function _openBpEmailModal(study, jiraIdx) {
    const studySummary = _bpGetStudySummary(study);
    if (!studySummary) return;
    const jira = _BP_JIRA_DEFS[jiraIdx];
    const payload = _bpBuildEmailPayload(study, studySummary, jiraIdx);
    const safeSt = study.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const old = document.getElementById('bp-email-modal');
    if (old) old.remove();
    const modal = document.createElement('div');
    modal.id = 'bp-email-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
        <div style="background:var(--bg-secondary,#1e293b);border-radius:16px;border:1px solid var(--border);width:100%;max-width:900px;max-height:92vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.55);">
            <div style="padding:14px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <div style="width:34px;height:34px;border-radius:10px;background:rgba(245,158,11,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <i class="fas fa-envelope-open-text" style="color:#f59e0b;font-size:14px;"></i>
                    </div>
                    <div style="min-width:0;">
                        <div style="font-size:13px;font-weight:700;color:var(--text-primary);">Jira ${jiraIdx + 1}: ${jira.label}</div>
                        <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${payload.subjectText}</div>
                    </div>
                </div>
                <button onclick="document.getElementById('bp-email-modal').remove()" style="width:28px;height:28px;border-radius:50%;border:1px solid var(--border);background:transparent;color:var(--text-muted);cursor:pointer;font-size:16px;line-height:1;display:flex;align-items:center;justify-content:center;">&times;</button>
            </div>
            <div style="padding:16px 20px;flex:1;overflow-y:auto;">
                <div style="display:grid;grid-template-columns:64px 1fr;gap:6px 10px;align-items:start;font-size:12px;margin-bottom:14px;">
                    <span style="color:var(--text-muted);font-weight:600;padding-top:4px;">Para:</span>
                    <div>
                        <div style="background:rgba(245,158,11,0.07);border:1px solid rgba(245,158,11,0.2);border-radius:6px;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;"><span>${jira.toName} &lt;<a href="mailto:${jira.to}" style="color:#f59e0b;">${jira.to}</a>&gt;</span><button onclick="_bpCopyAddr(this,'${jira.to}')" title="Copiar correo destinatario" style="flex-shrink:0;width:22px;height:22px;border-radius:5px;border:1px solid rgba(245,158,11,0.3);background:transparent;color:#f59e0b;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;transition:all .2s;" onmouseover="this.style.background='rgba(245,158,11,0.15)'" onmouseout="this.style.background='transparent'"><i class="fas fa-copy"></i></button></div>
                        ${jira.extraTo ? `<div style="background:rgba(245,158,11,0.07);border:1px solid rgba(245,158,11,0.2);border-radius:6px;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;"><span>${jira.extraToName} &lt;<a href="mailto:${jira.extraTo}" style="color:#f59e0b;">${jira.extraTo}</a>&gt;</span><button onclick="_bpCopyAddr(this,'${jira.extraTo}')" title="Copiar correo" style="flex-shrink:0;width:22px;height:22px;border-radius:5px;border:1px solid rgba(245,158,11,0.3);background:transparent;color:#f59e0b;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;transition:all .2s;" onmouseover="this.style.background='rgba(245,158,11,0.15)'" onmouseout="this.style.background='transparent'"><i class="fas fa-copy"></i></button></div>` : ''}
                    </div>
                    <span style="color:var(--text-muted);font-weight:600;padding-top:4px;">CC:</span>
                    <div style="background:rgba(59,130,246,0.06);border:1px solid rgba(59,130,246,0.15);border-radius:6px;padding:6px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;"><span>Analistas UIDO &lt;<a href="mailto:${_BP_CC}" style="color:#60a5fa;">${_BP_CC}</a>&gt;</span><button onclick="_bpCopyAddr(this,'${_BP_CC}')" title="Copiar correo CC" style="flex-shrink:0;width:22px;height:22px;border-radius:5px;border:1px solid rgba(96,165,250,0.3);background:transparent;color:#60a5fa;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;transition:all .2s;" onmouseover="this.style.background='rgba(96,165,250,0.15)'" onmouseout="this.style.background='transparent'"><i class="fas fa-copy"></i></button></div>
                    <span style="color:var(--text-muted);font-weight:600;padding-top:4px;">Asunto:</span>
                    <div style="display:flex;align-items:center;gap:6px;padding:6px 0;"><span id="bp-subject-text" style="font-weight:700;color:var(--text-primary);">${payload.subjectText}</span><button onclick="_bpCopySubject()" title="Copiar asunto" style="flex-shrink:0;width:24px;height:24px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--text-muted);cursor:pointer;font-size:11px;display:flex;align-items:center;justify-content:center;transition:all .2s;" onmouseover="this.style.background='rgba(255,255,255,0.08)'" onmouseout="this.style.background='transparent'"><i class="fas fa-copy"></i></button></div>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;"><div style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em;">Vista previa lista para Gmail</div><button id="bp-copy-body-btn" onclick="_bpCopyEmail()" title="Copiar cuerpo del correo" style="padding:4px;font-size:12px;width:26px;height:26px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--text-muted);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .2s;" onmouseover="this.style.background='rgba(255,255,255,0.08)'" onmouseout="this.style.background='transparent'"><i class="fas fa-copy"></i></button></div>
                <div id="bp-email-preview" style="background:#ffffff;border:1px solid #d7dee7;border-radius:10px;padding:22px;color:#243447;box-shadow:inset 0 1px 0 rgba(255,255,255,0.4);">${payload.htmlText}</div>
                <textarea id="bp-email-plain" style="position:absolute;left:-9999px;top:-9999px;opacity:0;pointer-events:none;">${payload.plainText}</textarea>
                <div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:rgba(245,158,11,0.06);border:1px solid rgba(245,158,11,0.18);">
                    <div style="font-size:11px;color:#f59e0b;font-weight:600;margin-bottom:5px;"><i class="fas fa-paperclip" style="margin-right:4px;"></i>Archivo adjunto</div>
                    <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">Descarga el archivo Excel del protocolo y adjúntalo al correo antes de enviarlo.</div>
                    <button onclick="downloadCambioBPByStudy('${safeSt}', ${jiraIdx})" style="font-size:11px;padding:4px 12px;border-radius:6px;border:1px solid rgba(245,158,11,0.4);background:rgba(245,158,11,0.1);color:#f59e0b;cursor:pointer;transition:all .2s;" onmouseover="this.style.background='rgba(245,158,11,0.22)'" onmouseout="this.style.background='rgba(245,158,11,0.1)'">
                        <i class="fas fa-download" style="margin-right:4px;"></i>Descargar archivo del protocolo
                    </button>
                </div>
            </div>
            <div style="padding:12px 20px;border-top:1px solid var(--border);display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex-shrink:0;">
                <button id="bp-copy-btn" onclick="_bpCopyEmail()" style="flex:1;min-width:140px;padding:8px;font-size:11px;font-weight:600;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-primary);cursor:pointer;transition:all .2s;" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='transparent'">
                    <i class="fas fa-copy" style="margin-right:5px;"></i>Copiar con formato
                </button>
                <a id="bp-mailto-btn" href="mailto:${jira.to}${jira.extraTo ? ',' + jira.extraTo : ''}?cc=${encodeURIComponent(_BP_CC)}&subject=${encodeURIComponent(payload.subjectText)}&body=${encodeURIComponent(payload.plainText)}" target="_blank" style="flex:1;min-width:140px;padding:8px;font-size:11px;font-weight:600;border-radius:8px;border:1px solid rgba(96,165,250,0.3);background:rgba(96,165,250,0.08);color:#60a5fa;cursor:pointer;text-decoration:none;text-align:center;transition:all .2s;" onmouseover="this.style.background='rgba(96,165,250,0.18)'" onmouseout="this.style.background='rgba(96,165,250,0.08)'">
                    <i class="fas fa-external-link-alt" style="margin-right:5px;"></i>Abrir borrador
                </a>
                <button onclick="_bpMarkDoneFromModal('${safeSt}', ${jiraIdx})" style="flex:1;min-width:140px;padding:8px;font-size:11px;font-weight:600;border-radius:8px;border:1px solid rgba(34,197,94,0.4);background:rgba(34,197,94,0.1);color:#22c55e;cursor:pointer;transition:all .2s;" onmouseover="this.style.background='rgba(34,197,94,0.22)'" onmouseout="this.style.background='rgba(34,197,94,0.1)'">
                    <i class="fas fa-check" style="margin-right:5px;"></i>Marcar enviado
                </button>
            </div>
        </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

async function _bpCopySubject() {
    const el = document.getElementById('bp-subject-text');
    if (!el) return;
    try {
        await navigator.clipboard.writeText(el.textContent);
    } catch(e) {}
    const btn = el.nextElementSibling;
    if (btn) { btn.innerHTML = '<i class="fas fa-check" style="color:#22c55e;"></i>'; setTimeout(() => { btn.innerHTML = '<i class="fas fa-copy"></i>'; }, 1500); }
}

async function _bpCopyEmail() {
    const preview = document.getElementById('bp-email-preview');
    const plain = document.getElementById('bp-email-plain');
    if (!preview || !plain) return;
    try {
        const cleanHtml = preview.innerHTML;
        if (navigator.clipboard?.write && window.ClipboardItem) {
            await navigator.clipboard.write([
                new ClipboardItem({
                    'text/html': new Blob([cleanHtml], { type: 'text/html' }),
                    'text/plain': new Blob([plain.value], { type: 'text/plain' })
                })
            ]);
        } else {
            const range = document.createRange();
            range.selectNodeContents(preview);
            const sel = window.getSelection();
            if (sel) {
                sel.removeAllRanges();
                sel.addRange(range);
                document.execCommand('copy');
                sel.removeAllRanges();
            } else {
                throw new Error('Clipboard selection unavailable');
            }
        }
    } catch (e) {
        try {
            await navigator.clipboard.writeText(plain.value);
        } catch (err) {}
    }
    const btn = document.getElementById('bp-copy-btn');
    if (btn) {
        btn.innerHTML = '<i class="fas fa-check" style="margin-right:5px;color:#22c55e;"></i>Copiado';
        setTimeout(() => {
            btn.innerHTML = '<i class="fas fa-copy" style="margin-right:5px;"></i>Copiar con formato';
        }, 1800);
    }
    const bodyBtn = document.getElementById('bp-copy-body-btn');
    if (bodyBtn) {
        bodyBtn.innerHTML = '<i class="fas fa-check" style="color:#22c55e;"></i>';
        setTimeout(() => { bodyBtn.innerHTML = '<i class="fas fa-copy"></i>'; }, 1800);
    }
}

function _bpMarkDoneFromModal(study, jiraIdx) {
    _bpSave(study, { ['j' + jiraIdx]: true });
    const studySummary = _bpGetStudySummary(study);
    if (studySummary) _bpSyncStatus(study, studySummary);
    const modal = document.getElementById('bp-email-modal');
    if (modal) modal.remove();
    renderCambioBPSection();
}

function renderCambioBPSection() {
    const container = document.getElementById('cambio-bp-content');
    if (!container) return;

    const hasSap = !!(SAP_ALL_ROWS?.length);
    const summary = hasSap ? _computeCambioBpRequests() : { details: [], byStudy: [], totalCases: 0 };
    const totalCases = summary.totalCases;

    const subtitleEl = document.getElementById('cambio-bp-subtitle');
    if (subtitleEl) subtitleEl.textContent = '';

    if (!hasSap) {
        container.innerHTML = `
        <div style="text-align:center;padding:48px;color:var(--text-muted);">
            <i class="fas fa-database" style="font-size:32px;margin-bottom:14px;opacity:.4;display:block;"></i>
            <p>Cargue la planilla SAP para ver las solicitudes de Cambio BP.</p>
        </div>`;
        return;
    }
    if (!summary.byStudy.length) {
        container.innerHTML = `
        <div style="text-align:center;padding:48px;color:var(--text-muted);">
            <i class="fas fa-check-circle" style="font-size:32px;margin-bottom:14px;color:#22c55e;display:block;"></i>
            <p>No hay pedidos con BP incorrecto.</p>
        </div>`;
        return;
    }

    const studyCards = summary.byStudy.map(s => {
        const study = s.estudio;
        const safeSt = study.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const sourceTone = _bpSourceBadge(s.origenTipo);
        const doneCount = _bpDoneCount(study, s);
        const pct = Math.round(doneCount / _BP_JIRA_DEFS.length * 100);
        const allDone = _bpAllDone(study, s);
        _bpSyncStatus(study, s);
        const meta = _bpLoad(study);
        const statusLabel = allDone ? 'Terminado' : 'Esperando';
        const statusColor = allDone ? '#22c55e' : '#f59e0b';
        const statusIcon = allDone ? 'fa-check-circle' : 'fa-clock';
        const completedDate = meta.completedDate || '';
        const completedDateDisplay = completedDate ? new Date(completedDate + 'T12:00:00').toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

        // Auto-check folio-only steps when study has no folio (caja-only)
        _BP_JIRA_DEFS.forEach((jira, idx) => {
            if (jira.folioOnly && !s.hasFolio && !_bpJiraDone(study, idx)) {
                _bpSave(study, { ['j' + idx]: true, ['jd' + idx]: _bpToday() });
            }
        });
        const _reloadedMeta = _bpLoad(study);

        const jiraRows = _BP_JIRA_DEFS.map((jira, idx) => {
            const isSkipped = _bpIsSkipped(s, idx);
            const isDone = isSkipped || _bpJiraDone(study, idx);
            const prevOk = idx === 0 || _bpJiraDone(study, idx - 1) || _bpIsSkipped(s, idx - 1);
            const isActive = !isDone && prevOk;
            const dotColor = isDone ? '#22c55e' : (isActive ? '#f59e0b' : '#475569');
            const rowBg = isDone ? 'rgba(34,197,94,0.07)' : (isActive ? 'rgba(245,158,11,0.07)' : 'rgba(71,85,105,0.04)');
            const stepDate = _reloadedMeta['jd' + idx] || '';
            const stepDateDisplay = (isDone && stepDate) ? new Date(stepDate + 'T12:00:00').toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
            const statusTxt = isDone ? 'Completado' : (isActive ? 'Pendiente' : 'En espera');
            const folioTag = jira.folioOnly ? ' <span style="font-size:9px;background:rgba(167,139,250,0.12);color:#a78bfa;border-radius:4px;padding:1px 5px;font-weight:600;">Solo folios</span>' : '';
            return `
            <div style="display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:8px;background:${rowBg};margin-bottom:6px;">
                <div style="width:22px;height:22px;border-radius:50%;background:${dotColor};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <span style="color:#fff;font-size:9px;font-weight:800;">${isDone ? '✓' : (isSkipped ? '–' : (idx + 1))}</span>
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:11px;font-weight:700;color:var(--text-primary);">Jira ${idx + 1}: ${jira.label}${folioTag}</div>
                    <div style="font-size:10px;color:${dotColor};margin-top:1px;">${statusTxt}${stepDateDisplay ? ` <span style="color:var(--text-muted);margin-left:4px;">${stepDateDisplay}</span>` : ''}</div>
                </div>
                ${!isSkipped ? `
                <button onclick="_openBpEmailModal('${safeSt}', ${idx})" title="Abrir correo borrador" style="flex-shrink:0;padding:4px 10px;font-size:10px;border-radius:6px;border:1px solid rgba(96,165,250,0.3);background:rgba(96,165,250,0.07);color:#60a5fa;cursor:pointer;transition:all .2s;" onmouseover="this.style.background='rgba(96,165,250,0.18)'" onmouseout="this.style.background='rgba(96,165,250,0.07)'">
                    <i class="fas fa-envelope"></i> Correo
                </button>` : ''}
                <button onclick="_toggleBpJiraDone('${safeSt}', ${idx})" title="${isDone ? 'Desmarcar' : 'Marcar enviado'}" style="flex-shrink:0;width:30px;height:30px;border-radius:50%;border:1px solid ${isDone ? 'rgba(34,197,94,0.4)' : 'rgba(148,163,184,0.3)'};background:${isDone ? 'rgba(34,197,94,0.15)' : 'transparent'};color:${isDone ? '#22c55e' : '#64748b'};cursor:pointer;font-size:12px;display:flex;align-items:center;justify-content:center;transition:all .2s;" onmouseover="this.style.opacity='.75'" onmouseout="this.style.opacity='1'">
                    <i class="fas fa-${isDone ? 'check-circle' : 'circle'}"></i>
                </button>
            </div>`;
        }).join('');

        const cardId = 'bp-card-' + study.replace(/[^a-zA-Z0-9]/g, '_');
        const isExpanded = window._bpExpandedCards && window._bpExpandedCards[study];
        return `
        <div style="border:1px solid ${allDone ? 'rgba(34,197,94,0.3)' : 'var(--border)'};border-radius:12px;margin-bottom:14px;background:var(--bg-card,var(--bg-secondary));transition:border-color .3s;overflow:hidden;">
            <div onclick="window._bpExpandedCards=window._bpExpandedCards||{};window._bpExpandedCards['${safeSt}']=!window._bpExpandedCards['${safeSt}'];document.getElementById('${cardId}').style.display=window._bpExpandedCards['${safeSt}']?'block':'none';this.querySelector('.bp-chevron').style.transform=window._bpExpandedCards['${safeSt}']?'rotate(90deg)':'rotate(0)'" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;cursor:pointer;user-select:none;" onmouseover="this.style.background='rgba(255,255,255,0.03)'" onmouseout="this.style.background='transparent'">
                <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <i class="fas fa-chevron-right bp-chevron" style="color:var(--text-muted);font-size:10px;transition:transform .2s;${isExpanded ? 'transform:rotate(90deg);' : ''}"></i>
                        <i class="fas fa-exchange-alt" style="color:#f59e0b;"></i>
                        <span style="font-size:14px;font-weight:700;color:var(--text-primary);">${study}</span>
                        <span style="background:rgba(245,158,11,0.15);color:#f59e0b;border-radius:10px;padding:2px 9px;font-size:11px;font-weight:600;">${s.totalCasos} pedido${s.totalCasos !== 1 ? 's' : ''}</span>
                        <span style="background:${sourceTone.bg};color:${sourceTone.color};border-radius:10px;padding:2px 9px;font-size:10px;font-weight:700;">${_bpSourceLabel(s.origenTipo)}</span>
                        <span style="display:inline-flex;align-items:center;gap:5px;background:${allDone ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)'};color:${statusColor};border-radius:10px;padding:2px 9px;font-size:10px;font-weight:700;">
                            <i class="fas ${statusIcon}" style="font-size:9px;"></i>${statusLabel}
                        </span>
                        ${allDone && completedDateDisplay ? `<span style="font-size:10px;color:${statusColor};font-weight:600;">${completedDateDisplay}</span>` : ''}
                    </div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:4px;padding-left:22px;">${_bpEscapeHtml(s.solicitanteActual)} &rarr; <span style="color:#10b981;font-weight:600;">${_bpEscapeHtml(s.solicitanteDebeSer)}</span></div>
                </div>
                <button onclick="event.stopPropagation();downloadCambioBPByStudy('${safeSt}')" style="flex-shrink:0;padding:4px 10px;font-size:10px;border-radius:6px;border:1px solid rgba(245,158,11,0.3);background:transparent;color:#f59e0b;cursor:pointer;transition:all .2s;" onmouseover="this.style.background='rgba(245,158,11,0.1)'" onmouseout="this.style.background='transparent'">
                    <i class="fas fa-download" style="margin-right:3px;"></i>Archivo
                </button>
            </div>
            <div id="${cardId}" style="display:${isExpanded ? 'block' : 'none'};padding:0 16px 16px;">
                <div style="height:3px;background:rgba(255,255,255,0.06);border-radius:3px;overflow:hidden;margin-bottom:10px;">
                    <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#f59e0b,#22c55e);border-radius:3px;transition:width .5s;"></div>
                </div>
                ${jiraRows}
            </div>
        </div>`;
    }).join('');

    container.innerHTML = studyCards;
}

function _styleBPSheet(ws, numColIndices) {
    const range = XLSX.utils.decode_range(ws['!ref']);
    const hdrStyle = {
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E3A5F' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: false },
    };
    const evenStyle = {
        font: { name: 'Calibri', sz: 10, color: { rgb: '1A1A2E' } },
        fill: { fgColor: { rgb: 'FFFFFF' } },
        alignment: { vertical: 'center' },
    };
    const oddStyle = {
        font: { name: 'Calibri', sz: 10, color: { rgb: '1A1A2E' } },
        fill: { fgColor: { rgb: 'EDF2F7' } },
        alignment: { vertical: 'center' },
    };
    const totalStyle = {
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E3A5F' } },
        alignment: { vertical: 'center' },
    };
    const numFmt = '#,##0';
    const lastRow = range.e.r;
    for (let C = range.s.c; C <= range.e.c; C++) {
        const isNum = numColIndices && numColIndices.includes(C);
        for (let R = range.s.r; R <= lastRow; R++) {
            const addr = XLSX.utils.encode_cell({ r: R, c: C });
            const cell = ws[addr];
            if (!cell) continue;
            if (R === 0) {
                cell.s = { ...hdrStyle };
            } else {
                const isLastAndTotal = R === lastRow && cell.v && /total/i.test(String(cell.v));
                if (isLastAndTotal || (R === lastRow && ws[XLSX.utils.encode_cell({ r: lastRow, c: 0 })]?.v && /total/i.test(String(ws[XLSX.utils.encode_cell({ r: lastRow, c: 0 })]?.v)))) {
                    cell.s = { ...totalStyle, alignment: { ...totalStyle.alignment, horizontal: isNum ? 'right' : 'left' } };
                } else {
                    const base = (R % 2 === 0) ? oddStyle : evenStyle;
                    cell.s = { ...base, alignment: { ...base.alignment, horizontal: isNum ? 'right' : 'left' } };
                }
                if (isNum) cell.z = numFmt;
            }
        }
    }
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 0, c: range.e.c } }) };
}

function downloadCambioBPByStudy(study, jiraIdx) {
    if (!SAP_ALL_ROWS?.length) { alert('No hay datos SAP cargados.'); return; }
    const summary = _computeCambioBpRequests();
    const studySummary = summary.byStudy.find(s => s.estudio === study);
    const sapRows = _getSapRowsForCambioBP(study);
    if (!sapRows.length) { alert('Sin pedidos SAP para cambio de BP en ' + study + '.'); return; }
    const colDefs = _detectBPCols(Object.keys(SAP_ALL_ROWS[0] || {}));

    /* paso 3 (Cuentas por Cobrar) when caja-only: empty workbook */
    if (jiraIdx === 2 && !studySummary?.hasFolio) {
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ 'Nota': 'Sin registros de folios para este protocolo (solo caja).' }]), 'Sin registros');
        XLSX.writeFile(wb, 'CambioBP_CxC_' + study + '_' + getDateSuffix() + '.xlsx');
        return;
    }

    /* folio-only download: full format filtered to folio-origin pedidos */
    if (jiraIdx != null && _BP_JIRA_DEFS[jiraIdx]?.folioOnly) {
        const folioDetails = summary.details
            .filter(d => d.estudio === study && (d.origenTipo === 'folio' || d.origenTipo === 'mixto'));
        const folioPedidos = new Set(folioDetails.map(d => d.pedidoSap));
        const folioSols = new Set(folioDetails.map(d => d.solicitanteActual).filter(Boolean));
        const folioSolicitanteActual = folioSols.size ? Array.from(folioSols).join(' | ') : '';
        const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
        const sapOrderCol = sapHdr.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
        const filteredSapRows = sapRows.filter(row => folioPedidos.has(_normalizePedidoForSolicitud(row[sapOrderCol])));
        if (!filteredSapRows.length) { alert('Sin pedidos de origen Folio para ' + study + '.'); return; }

        const outputRows = _buildBPOutputRows(filteredSapRows, colDefs);
        const meta = _bpLoad(study);
        const allDone = studySummary ? _bpAllDone(study, studySummary) : false;
        const summaryRows = [{
            'Protocolo': study,
            'N° Pedidos': folioPedidos.size,
            'Tipo Origen': 'Folios',
            'Solicitante Actual': folioSolicitanteActual,
            'Solicitante Debe Ser': _getBpTargetForStudy(study),
            'Estado': allDone ? 'Terminado' : 'Esperando',
            'Fecha Término': meta.completedDate || ''
        }];

        const suffix = getDateSuffix();
        const wb = XLSX.utils.book_new();
        const wsResumen = XLSX.utils.json_to_sheet(summaryRows);
        wsResumen['!cols'] = [
            { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 48 }, { wch: 48 }, { wch: 14 }, { wch: 14 }
        ];
        _styleBPSheet(wsResumen, [1]);
        XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen BP');

        const sheetName = study.replace(/[\/\\?*\[\]:]/g, '-').substring(0, 31);
        const wsDetalle = XLSX.utils.json_to_sheet(outputRows);
        wsDetalle['!cols'] = [
            { wch: 16 }, { wch: 48 }, { wch: 16 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 24 }, { wch: 16 }
        ];
        _styleBPSheet(wsDetalle, [5]);
        XLSX.utils.book_append_sheet(wb, wsDetalle, sheetName);
        XLSX.writeFile(wb, 'CambioBP_Folios_' + study + '_' + suffix + '.xlsx');
        return;
    }

    const outputRows = _buildBPOutputRows(sapRows, colDefs);

    const meta = _bpLoad(study);
    const allDone = studySummary ? _bpAllDone(study, studySummary) : false;
    const summaryRows = [{
        'Protocolo': study,
        'N° Pedidos': studySummary ? studySummary.totalCasos : sapRows.length,
        'Tipo Origen': studySummary ? _bpSourceLabel(studySummary.origenTipo) : '',
        'Solicitante Actual': studySummary ? studySummary.solicitanteActual : '',
        'Solicitante Debe Ser': _getBpTargetForStudy(study),
        'Estado': allDone ? 'Terminado' : 'Esperando',
        'Fecha Término': meta.completedDate || ''
    }];

    const suffix = getDateSuffix();
    const wb = XLSX.utils.book_new();

    const wsResumen = XLSX.utils.json_to_sheet(summaryRows);
    wsResumen['!cols'] = [
        { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 48 }, { wch: 48 }, { wch: 14 }, { wch: 14 }
    ];
    _styleBPSheet(wsResumen, [1]);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen BP');

    const sheetName = study.replace(/[\/\\?*\[\]:]/g, '-').substring(0, 31);
    const wsDetalle = XLSX.utils.json_to_sheet(outputRows);
    wsDetalle['!cols'] = [
        { wch: 16 }, { wch: 48 }, { wch: 16 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 24 }, { wch: 16 }
    ];
    _styleBPSheet(wsDetalle, [5]);
    XLSX.utils.book_append_sheet(wb, wsDetalle, sheetName);

    XLSX.writeFile(wb, 'CambioBP_' + study + '_' + suffix + '.xlsx');
}

function downloadSolicitudesCambioBP() {
    const summary = _computeCambioBpRequests();
    if (!summary.details.length) { alert('No hay solicitudes de cambio de BP pendientes.'); return; }
    if (!SAP_ALL_ROWS?.length) { alert('No hay datos SAP cargados.'); return; }

    const colDefs = _detectBPCols(Object.keys(SAP_ALL_ROWS[0] || {}));

    const summaryRows = summary.byStudy.map(s => {
        const meta = _bpLoad(s.estudio);
        const allDone = _bpAllDone(s.estudio, s);
        return {
            'Protocolo': s.estudio,
            'N° Pedidos': s.totalCasos,
            'Tipo Origen': _bpSourceLabel(s.origenTipo),
            'Solicitante Actual': s.solicitanteActual,
            'Solicitante Debe Ser': s.solicitanteDebeSer,
            'Estado': allDone ? 'Terminado' : 'Esperando',
            'Fecha Término': meta.completedDate || ''
        };
    });
    summaryRows.push({
        'Protocolo': 'TOTAL',
        'N° Pedidos': summary.totalCases,
        'Tipo Origen': '',
        'Solicitante Actual': '',
        'Solicitante Debe Ser': SOLICITUDES_CAMBIO_BP_TARGET,
        'Estado': '',
        'Fecha Término': ''
    });

    const suffix = getDateSuffix();
    const wb = XLSX.utils.book_new();

    const wsResumen = XLSX.utils.json_to_sheet(summaryRows);
    wsResumen['!cols'] = [
        { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 48 }, { wch: 48 }, { wch: 14 }, { wch: 14 }
    ];
    _styleBPSheet(wsResumen, [1]);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen BP');

    summary.byStudy.forEach(s => {
        const sapRows = _getSapRowsForCambioBP(s.estudio);
        if (!sapRows.length) return;
        const outputRows = _buildBPOutputRows(sapRows, colDefs);
        const sheetName = s.estudio.replace(/[\/\\?*\[\]:]/g, '-').substring(0, 31);
        const wsDetalle = XLSX.utils.json_to_sheet(outputRows);
        wsDetalle['!cols'] = [
            { wch: 16 }, { wch: 48 }, { wch: 16 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 24 }, { wch: 16 }
        ];
        _styleBPSheet(wsDetalle, [5]);
        XLSX.utils.book_append_sheet(wb, wsDetalle, sheetName);
    });
    XLSX.writeFile(wb, 'CambioBP_Consolidado_' + suffix + '.xlsx');
}

function downloadSolicitudesNoSap() {
    const summary = _computeNoSapRequests();
    const summaryRows = summary.byStudy.map(entry => ({
        ESTUDIO: entry.estudio,
        CASOS_NO_SAP: entry.totalCasos,
        TIPO: 'Sin migrar a SAP'
    }));
    summaryRows.push({ ESTUDIO: 'TOTAL', CASOS_NO_SAP: summary.totalCases, TIPO: 'Sin migrar a SAP' });

    const detailRows = summary.details.map(item => ({
        ESTUDIO: item.estudio,
        PEDIDO_SAP: item.pedidoSap,
        FECHA_SICI: item.fecha,
        TOTAL_SICI: item.totalSici,
        NETO_SICI: item.netoSici,
        PREVISION_SICI: item.prevision,
        PACIENTE: item.paciente,
        RUT: item.rut,
        STATUS_SAP: item.statusSap,
        EXISTE_EN_SAP: item.existeEnSap ? 'SI' : 'NO'
    }));

    _downloadSolicitudesWorkbook(
        'Solicitudes_No_SAP',
        'No hay casos NO SAP pendientes.',
        'Resumen No SAP',
        'No SAP',
        summaryRows,
        detailRows
    );
}

function downloadSolicitudesCuadraturaSapSici() {
    const summary = _computeCuadraturaSapSiciRequests();
    const summaryRows = summary.byStudy.map(entry => ({
        ESTUDIO: entry.estudio,
        CASOS_CUADRATURA: entry.totalCasos,
        DIFERENCIA_NETA: entry.totalDiferencia
    }));
    summaryRows.push({
        ESTUDIO: 'TOTAL',
        CASOS_CUADRATURA: summary.totalCases,
        DIFERENCIA_NETA: summary.details.reduce((sum, item) => sum + _numForSolicitud(item.diferenciaNeto), 0)
    });

    const detailRows = summary.details.map(item => ({
        ESTUDIO: item.estudio,
        PEDIDO_SAP: item.pedidoSap,
        FECHA_SICI: item.fecha,
        NETO_SICI: item.netoSici,
        TOTAL_NETO_SAP: item.totalNetoSap,
        DIFERENCIA_NETA: item.diferenciaNeto,
        ESTADO_SAP: item.estadoSap,
        SOLICITANTE: item.solicitanteActual
    }));

    _downloadSolicitudesWorkbook(
        'Solicitudes_Cuadratura_SAP_SICI',
        'No hay diferencias de cuadratura SAP - SICI pendientes.',
        'Resumen Cuadratura',
        'Cuadratura SAP-SICI',
        summaryRows,
        detailRows
    );
}

function downloadTablaSAE() {
    if (!SAE_RAW_ROWS.length) { alert('No hay datos SAE disponibles. Ejecute el proceso primero.'); return; }
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }

    const activeNames = getActiveStudyNames();
    const isActive = st => {
        const u = _normStudy(st);
        return u ? activeNames.some(a => { const an = _normStudy(a); return u === an || u.includes(an) || an.includes(u); }) : false;
    };

    // Detectar clave folio en SAE raw rows
    const firstRow = SAE_RAW_ROWS[0] || {};
    const folioKey = Object.keys(firstRow).find(k =>
        ['folio','n folio','n° folio','nro folio'].some(c => k.toLowerCase().includes(c))
    ) || '';

    // 1. Resumen General: todos los estudios del archivo SAE
    const byStudy = {};
    SAE_RAW_ROWS.forEach(r => {
        const st = String(r['ESTUDIO_SICI'] || '').trim() || '(Sin estudio)';
        if (!byStudy[st]) byStudy[st] = { folios: new Set() };
        const f = String(r[folioKey] || '').trim();
        if (f) byStudy[st].folios.add(f);
    });
    const summary = [];
    let totF = 0;
    Object.entries(byStudy).sort((a,b)=>b[1].folios.size-a[1].folios.size).forEach(([st,d])=>{
        totF += d.folios.size;
        summary.push({ 'Estudio': st, 'N° Folios SAE': d.folios.size,
            'Activo en Dashboard': isActive(st) ? 'Sí' : 'No' });
    });
    summary.push({ 'Estudio': 'TOTAL', 'N° Folios SAE': totF, 'Activo en Dashboard': '' });

    // 2. SAE Protocolos Activos: filas del archivo SAE donde ESTUDIO_SICI es activo
    const activeRows = SAE_RAW_ROWS.filter(r => isActive(String(r['ESTUDIO_SICI'] || '')));

    const suffix = getDateSuffix();
    const wb = XLSX.utils.book_new();

    const wsResumen = XLSX.utils.json_to_sheet(summary);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen General');

    if (activeRows.length) {
        const wsActivos = XLSX.utils.json_to_sheet(activeRows);
        XLSX.utils.book_append_sheet(wb, wsActivos, 'SAE Protocolos Activos');
    }

    const wsDetalle = XLSX.utils.json_to_sheet(SAE_ALL_ROWS.length ? SAE_ALL_ROWS : SAE_RAW_ROWS);
    XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle SAE Completo');

    XLSX.writeFile(wb, `SAE_Activos_${suffix}.xlsx`);
}

async function downloadTablaSAP() {
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }
    // Lazy-load SAP data if not already in memory
    if (!SAP_ALL_ROWS?.length) {
        try {
            const resp = await fetch('/api/read-xlsx?kind=sap');
            if (resp.ok) {
                const data = await resp.json();
                if (Array.isArray(data.rows) && data.rows.length) {
                    SAP_ALL_ROWS = data.rows;
                    SAP_ROW_COUNT = SAP_ALL_ROWS.length;
                }
            }
        } catch(e) { console.warn('SAP fetch error:', e); }
    }
    if (!SAP_ALL_ROWS?.length) { alert('No hay datos SAP disponibles.'); return; }

    // Build set of PEDIDO_SAP from all SICI rows (all studies/protocols)
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    const _cleanN = v => String(v ?? '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '');
    const siciPedidos = new Set();
    if (siciRows.length) {
        const pedKey = Object.keys(siciRows[0]).find(k => k.toUpperCase() === 'PEDIDO_SAP') || 'PEDIDO_SAP';
        siciRows.forEach(r => {
            const p = _cleanN(r[pedKey]);
            if (p) siciPedidos.add(p);
        });
    }

    // Detect SAP "Pedido de cliente" column
    const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
    const SAP_ORDER_RX = /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i;
    const sapOrderCol = sapHdr.find(h => SAP_ORDER_RX.test(h)) || '';

    // Filter SAP rows: only those whose Pedido matches SICI PEDIDO_SAP
    let sapFiltered = SAP_ALL_ROWS;
    if (siciPedidos.size > 0 && sapOrderCol) {
        sapFiltered = SAP_ALL_ROWS.filter(row => siciPedidos.has(_cleanN(row[sapOrderCol])));
    }

    if (!sapFiltered.length) {
        alert('No hay filas SAP que coincidan con los pedidos encontrados en SICI.');
        return;
    }

    const suffix = getDateSuffix();
    const wb = XLSX.utils.book_new();
    const wsAll = XLSX.utils.json_to_sheet(sapFiltered);
    XLSX.utils.book_append_sheet(wb, wsAll, 'SAP Pedidos');
    XLSX.writeFile(wb, `SAP_Pedidos_${suffix}.xlsx`);
}

function downloadTablaRegulatorio() {
    if (!REGULATORIO_DATA.length) { alert('No hay datos de Regulatorio cargados.'); return; }
    const suffix = getDateSuffix();
    const activeNames = getActiveStudyNames();
    // Detectar clave estudio
    const estKey = Object.keys(REGULATORIO_DATA[0] || {}).find(k =>
        ['estudio','protocolo','study','convenio'].some(c => k.toLowerCase().includes(c))
    ) || 'Estudio';
    // Filtrar solo estudios activos (normalization strips slashes, dashes, spaces)
    const filtered = REGULATORIO_DATA.filter(r => {
        const st = _normStudy(r[estKey]);
        return !st ? false : activeNames.some(a => {
            const an = _normStudy(a);
            return st === an || st.includes(an) || an.includes(st);
        });
    });
    const data = filtered.length ? filtered : REGULATORIO_DATA; // fallback: todo si no hay match
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'Regulatorio');
    XLSX.writeFile(wb, `Regulatorio_${suffix}.xlsx`);
}

// =========================================================
// SITE COST  (contract import + cross-reference with SICI)
// =========================================================

let SITE_COST_CONTRACTS = []; // array of { protocol, sponsor, items: [{description, amount, currency}], totalContract }
let _selectedContratoStudy = '';
const CONTRACT_TEMPLATE_SOURCE_FILE = 'MK3475-587.xlsx';
const BUDGET_TEMPLATE_SOURCE_FILE = 'Budget_2400-001_15-03-26_7.xlsx';
const _CONTRACT_STUDY_MAP_KEY = 'clinical_contract_study_map';
const _CONTRACT_UPLOAD_META_KEY = 'clinical_contract_upload_meta';

function _getContractStudyMap() {
    try { return JSON.parse(localStorage.getItem(_CONTRACT_STUDY_MAP_KEY) || '{}'); } catch(e) { return {}; }
}
function _saveContractStudyMapping(filename, studyName) {
    const map = _getContractStudyMap();
    map[filename] = studyName;
    try { localStorage.setItem(_CONTRACT_STUDY_MAP_KEY, JSON.stringify(map)); } catch(e) {}
}

function _getContractUploadMetaMap() {
    try { return JSON.parse(localStorage.getItem(_CONTRACT_UPLOAD_META_KEY) || '{}'); } catch(e) { return {}; }
}

function _saveContractUploadMeta(filename, meta) {
    if (!filename) return;
    const map = _getContractUploadMetaMap();
    map[filename] = {
        studyName: String(meta && meta.studyName || '').trim(),
        currency: _normalizeCurrency(meta && meta.currency, ''),
        overheadPct: Number(meta && meta.overheadPct) || 0,
        retencionPct: Number(meta && meta.retencionPct) || 0,
    };
    try { localStorage.setItem(_CONTRACT_UPLOAD_META_KEY, JSON.stringify(map)); } catch(e) {}
}

async function handleContractUpload(event) {
    const files = event.target.files;
    if (!files || !files.length) return;
    const statusEl = document.getElementById('site-cost-file-status');
    let loaded = 0;
    const total = files.length;
    const currentContract = SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(_selectedContratoStudy || ''));
    const uploadMeta = await _openUploadOptionsModal({
        title: `Contrato · ${_selectedContratoStudy || 'Carga de archivo'}`,
        fileLabel: total === 1 ? files[0].name : `${total} archivo(s) seleccionados`,
        defaultCurrency: _normalizeCurrency(currentContract && currentContract.currency, 'CLP') || 'CLP',
        includeOverhead: true,
        defaultOverhead: (currentContract && currentContract.overheadPct) || 20,
        includeRetencion: true,
        defaultRetencion: (currentContract && currentContract.retencionPct) || 0,
    });
    if (!uploadMeta) {
        event.target.value = '';
        return;
    }
    statusEl.textContent = `Procesando ${total} archivo(s)...`;

    Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array' });
                // Save to server
                _uploadContractFile(file.name, e.target.result);
                // Save study mapping for auto-restore
                if (_selectedContratoStudy) _saveContractStudyMapping(file.name, _selectedContratoStudy);
                _saveContractUploadMeta(file.name, { studyName: _selectedContratoStudy, currency: uploadMeta.currency, overheadPct: uploadMeta.overheadPct || 0, retencionPct: uploadMeta.retencionPct || 0 });
                // Parse contract data — pass selected study as protocol override
                _parseContractWorkbook(wb, file.name, _selectedContratoStudy, uploadMeta);
            } catch (err) {
                console.error('Error parsing contract:', file.name, err);
            }
            loaded++;
            if (loaded === total) {
                statusEl.textContent = `${SITE_COST_CONTRACTS.length} protocolo(s) con contrato cargados`;
                document.getElementById('site-cost-contracts-count').textContent = SITE_COST_CONTRACTS.length;
                renderSiteCostView();
            }
        };
        reader.readAsArrayBuffer(file);
    });
    event.target.value = '';
}

function _uploadContractFile(filename, arrayBuffer) {
    // Save to data/contratos/ on server
    const blob = new Blob([arrayBuffer]);
    const formData = new FormData();
    formData.append('file', blob, filename);
    fetch('/api/upload-contract', { method: 'POST', body: formData }).catch(() => {});
}

async function _restoreContractsFromServer() {
    try {
        const resp = await fetch('/api/list-contracts');
        if (!resp.ok) return;
        const data = await resp.json();
        if (!data.ok || !Array.isArray(data.files) || !data.files.length) return;
        const studyMap = _getContractStudyMap();
        const metaMap = _getContractUploadMetaMap();
        // Build list of known study names for filename inference
        const knownStudies = (DATA.studies || []).map(s => s.name);
        let loaded = 0;
        for (const filename of data.files) {
            try {
                const r = await fetch(`data/contratos/${encodeURIComponent(filename)}`, { cache: 'no-store' });
                if (!r.ok) continue;
                const ab = await r.arrayBuffer();
                const wb = XLSX.read(new Uint8Array(ab), { type: 'array' });
                let protocolOverride = studyMap[filename] || '';
                // Fallback: infer study from filename prefix matching
                if (!protocolOverride) {
                    const normFile = _normStudy(filename.replace(/\.[^.]+$/, ''));
                    const match = knownStudies.find(s => normFile.startsWith(_normStudy(s)));
                    if (match) protocolOverride = match;
                }
                _parseContractWorkbook(wb, filename, protocolOverride, metaMap[filename] || null);
                loaded++;
            } catch (err) {
                console.warn('[Contract] Restore failed for', filename, err);
            }
        }
        if (loaded > 0) {
            document.getElementById('site-cost-file-status').textContent = `${SITE_COST_CONTRACTS.length} protocolo(s) con contrato cargados`;
            document.getElementById('site-cost-contracts-count').textContent = SITE_COST_CONTRACTS.length;
            console.log(`[Contract] Restored ${loaded} contract(s) from server`);
            if (typeof renderSiteCostView === 'function') renderSiteCostView();
            if (typeof _renderContratoStudyCards === 'function') _renderContratoStudyCards();
        }
    } catch (err) {
        console.warn('[Contract] Auto-restore error:', err);
    }
}

function _isContractCycleHeader(val) {
    const s = String(val || '').trim();
    if (!s) return false;
    const upper = s.toUpperCase();
    if (upper === 'SCR' || upper === 'SCREENING') return true;
    if (/^C\s*\d+(?:\+)?(?:\s*D\s*\d+)?$/i.test(s)) return true;
    if (/^(?:EOT|SFU\d*|SVFU(?:\s*\(Q\d+W\))?|SFTY\s*FU|EFF?\s*FU|PRE\s*-?SCR\*?|RE\s*-?SCR|UV)$/i.test(upper)) return true;
    return false;
}

function _parseContractCycleMatrixSheet(grid, filename, sheetName, protocolOverride, uploadCurrency) {
    if (!Array.isArray(grid) || !grid.length) return null;

    let headerRow = -1;
    for (let r = 0; r < Math.min(grid.length, 12); r++) {
        const cycleCount = (grid[r] || []).filter(v => _isContractCycleHeader(v)).length;
        if (cycleCount >= 2) {
            headerRow = r;
            break;
        }
    }
    if (headerRow < 0) return null;

    let codeCol = -1, descCol = -1, categoryCol = -1;
    for (let scanR = Math.max(0, headerRow - 1); scanR <= headerRow; scanR++) {
        for (let c = 0; c < (grid[scanR] || []).length; c++) {
            const hv = String(grid[scanR][c] || '').trim().toUpperCase();
            if (hv === 'CODE' && codeCol < 0) codeCol = c;
            else if (/^(PROCEDURE|SITE\s*COST|DESCRIPCION|DESCRIPCIÓN|ITEM|PRESTACION|PRESTACIÓN|CONCEPTO|DETALLE|SERVICIO)$/i.test(hv) && descCol < 0) descCol = c;
        }
    }

    const cycleCols = [];
    (grid[headerRow] || []).forEach((value, idx) => {
        if (_isContractCycleHeader(value)) cycleCols.push(idx);
    });
    if (!cycleCols.length) return null;

    categoryCol = 0;
    const baseFilename = filename.replace(/\.[^.]+$/, '').trim();
    const protocol = protocolOverride || baseFilename || sheetName || 'Sin Protocolo';
    const items = [];
    let totalContract = 0;

    const pickUnitCost = (values) => {
        const counts = new Map();
        values.forEach(v => {
            const key = String(Math.round(v * 100) / 100);
            const entry = counts.get(key) || { value: v, count: 0 };
            entry.count += 1;
            counts.set(key, entry);
        });
        return [...counts.values()].sort((a, b) => b.count - a.count)[0]?.value || values[0] || 0;
    };

    for (let r = headerRow + 1; r < grid.length; r++) {
        const row = grid[r] || [];
        const category = String(row[categoryCol] || '').trim();
        const code = codeCol >= 0 ? String(row[codeCol] || '').trim() : '';
        const desc = descCol >= 0 ? String(row[descCol] || '').trim() : '';
        if (!category && !code && !desc) continue;

        const numericValues = cycleCols
            .map(colIdx => _parseBudgetNumeric(row[colIdx]))
            .filter(v => typeof v === 'number' && Number.isFinite(v) && v > 0);

        const invoiceCount = cycleCols
            .filter(colIdx => String(row[colIdx] || '').trim().toLowerCase() === 'invoice')
            .length;

        if (!numericValues.length && !invoiceCount) continue;

        const unitCost = numericValues.length ? pickUnitCost(numericValues) : 0;
        const amount = numericValues.reduce((sum, value) => sum + value, 0);
        const qty = numericValues.length || invoiceCount;

        items.push({
            description: desc || code || 'Sin descripción',
            code,
            amount,
            unitCost,
            qty,
            currency: uploadCurrency || 'CLP',
            category: category || 'Ciclo',
            source: 'cycle-matrix',
        });
        totalContract += amount;
    }

    if (!items.length) return null;
    return {
        protocol,
        sponsor: '',
        items,
        totalContract,
        currency: uploadCurrency || 'CLP',
        overheadPct: 0,
    };
}

function _parseContractWorkbook(wb, filename, protocolOverride, uploadMeta) {
    // Expected columns: Code, Site Cost (desc), Qty, Cost, Total
    // Protocol name comes from: override (selected study) > filename > sheet name
    const baseFilename = filename.replace(/\.[^.]+$/, '').trim();
    const uploadCurrency = _normalizeCurrency(uploadMeta && uploadMeta.currency, '');

    // If re-uploading, clear existing contract for this protocol first
    const clearProto = protocolOverride || baseFilename;
    if (clearProto) {
        const clearIdx = SITE_COST_CONTRACTS.findIndex(c => _normStudy(c.protocol) === _normStudy(clearProto));
        if (clearIdx >= 0) SITE_COST_CONTRACTS.splice(clearIdx, 1);
    }

    wb.SheetNames.forEach(sheetName => {
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        const grid = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        if (!rows.length) return;

        const headers = Object.keys(rows[0]);
        console.log(`[SiteCost] Sheet "${sheetName}" headers:`, headers);

        // Auto-detect columns (exact match first, then substring)
        let protocolCol = _findCol(headers, ['protocolo', 'estudio', 'protocol', 'study', 'convenio']);
        // Validate: if protocolCol values are mostly numeric, it's not a real protocol column
        if (protocolCol) {
            const vals = rows.slice(0, Math.min(rows.length, 50)).map(r => r[protocolCol]).filter(v => v !== '' && v != null);
            const numericCount = vals.filter(v => !isNaN(Number(v))).length;
            if (vals.length > 0 && numericCount / vals.length > 0.5) {
                console.warn(`[SiteCost] protocolCol "${protocolCol}" rejected: ${numericCount}/${vals.length} values are numeric`);
                protocolCol = null;
            }
        }
        const descCol     = _findCol(headers, ['procedure', 'site cost', 'sitecost', 'descripcion', 'descripción', 'item', 'prestacion', 'prestación', 'concepto', 'detalle', 'servicio']);
        const codeCol     = _findCol(headers, ['code', 'codigo', 'código']);
        const totalCol    = _findCol(headers, ['total']);                                // prefer Total column
        const costCol     = _findCol(headers, ['cost', 'costo', 'monto', 'valor', 'amount', 'precio', 'tarifa']); // fallback: Cost column
        const qtyCol      = _findCol(headers, ['qty', 'cantidad', 'quantity']);
        const currencyCol = _findCol(headers, ['moneda', 'currency', 'divisa']);
        let sponsorCol  = _findCol(headers, ['sponsor', 'patrocinador', 'laboratorio', 'cro']);
        // Validate: if sponsorCol values are mostly numeric or single-char, it's not a real sponsor column
        if (sponsorCol) {
            const vals = rows.slice(0, Math.min(rows.length, 50)).map(r => r[sponsorCol]).filter(v => v !== '' && v != null);
            const numericCount = vals.filter(v => /^\d+$/.test(String(v).trim())).length;
            if (vals.length > 0 && numericCount / vals.length > 0.5) {
                console.warn(`[SiteCost] sponsorCol "${sponsorCol}" rejected: ${numericCount}/${vals.length} values are numeric`);
                sponsorCol = null;
            }
        }
        // Category column: detect by scanning values for "Ciclo" or "Site Costs"
        // Also check __EMPTY* columns (SheetJS auto-generated for blank headers)
        const _catCandidates = headers.filter(h => {
            let hasCiclo = false, hasSite = false;
            rows.slice(0, Math.min(rows.length, 90)).forEach(r => {
                const v = String(r[h] || '').trim().toLowerCase();
                if (v === 'ciclo') hasCiclo = true;
                if (v.includes('site cost') || v.includes('site costs')) hasSite = true;
            });
            return hasCiclo || hasSite;
        });
        const categoryCol = _catCandidates.length ? _catCandidates[0] : null;

        // Use Total column preferably; fallback to Cost; skip if neither found
        const amountCol = totalCol || costCol;
        if (!amountCol) {
            const matrixEntry = _parseContractCycleMatrixSheet(grid, filename, sheetName, protocolOverride, uploadCurrency);
            if (matrixEntry) {
                matrixEntry.overheadPct = Number(uploadMeta && uploadMeta.overheadPct) || 0;
                matrixEntry.retencionPct = Number(uploadMeta && uploadMeta.retencionPct) || 0;
                console.log(`[SiteCost] Cycle-matrix fallback applied for sheet "${sheetName}" of ${filename}`);
                const idx = SITE_COST_CONTRACTS.findIndex(c => _normStudy(c.protocol) === _normStudy(matrixEntry.protocol));
                if (idx >= 0) {
                    SITE_COST_CONTRACTS[idx].items = SITE_COST_CONTRACTS[idx].items.concat(matrixEntry.items);
                    SITE_COST_CONTRACTS[idx].totalContract += matrixEntry.totalContract;
                    if (matrixEntry.currency) SITE_COST_CONTRACTS[idx].currency = matrixEntry.currency;
                    if (matrixEntry.overheadPct) SITE_COST_CONTRACTS[idx].overheadPct = matrixEntry.overheadPct;
                    if (matrixEntry.retencionPct) SITE_COST_CONTRACTS[idx].retencionPct = matrixEntry.retencionPct;
                } else {
                    SITE_COST_CONTRACTS.push(matrixEntry);
                }
                return;
            }
            console.warn(`[SiteCost] No amount column found in sheet "${sheetName}" of ${filename}`);
            return;
        }
        console.log(`[SiteCost] Using: amount="${amountCol}", desc="${descCol}", code="${codeCol}", category="${categoryCol}", protocol="${protocolCol}", qty="${qtyCol}"`);

        // Determine protocol name: override > column > filename (always preferred over sheet name)
        const _genericSheets = new Set(['site cost', 'sitecost', 'sitecosts', 'site costs', 'costs', 'hoja1', 'sheet1', 'datos', 'data', 'budget']);
        // Always use protocolOverride or baseFilename as fallback — sheet names are unreliable as protocols
        const fallbackProto = protocolOverride || baseFilename || sheetName;

        // Group by protocol
        const byProtocol = {};
        rows.forEach(row => {
            // If protocolOverride is set, always use it (ignore per-row protocol column)
            const proto = protocolOverride || String(row[protocolCol] || fallbackProto || 'Sin Protocolo').trim();
            const desc  = String(row[descCol] || '').trim();
            const code  = String(row[codeCol] || '').trim();
            const sponsor = sponsorCol ? String(row[sponsorCol] || '').trim().replace(/^\d+$/, '') : '';
            let amt = row[amountCol];
            if (typeof amt === 'string') amt = parseFloat(amt.replace(/[^0-9.,\-]/g, '').replace(/\.(?=.*\.)/g, '').replace(',', '.'));
            if (isNaN(amt) || amt === null || amt === undefined) amt = 0;
            const qty = qtyCol ? (parseFloat(row[qtyCol]) || 0) : 0;
            const cur = _normalizeCurrency(String(row[currencyCol] || '').trim().toUpperCase(), uploadCurrency);
            // Detect category from dedicated column or header keywords
            let category = 'Otro';
            if (categoryCol) {
                const catVal = String(row[categoryCol] || '').trim().toLowerCase();
                if (catVal === 'ciclo') category = 'Ciclo';
                else if (catVal.includes('site cost') || catVal.includes('site costs')) category = 'Site Costs';
                else if (catVal) category = String(row[categoryCol] || '').trim();
            }
            // Unit cost (original Cost column)
            let unitCost = costCol ? row[costCol] : 0;
            if (typeof unitCost === 'string') unitCost = parseFloat(unitCost.replace(/[^0-9.,\-]/g, '').replace(/\.(?=.*\.)/g, '').replace(',', '.'));
            if (isNaN(unitCost) || unitCost === null) unitCost = 0;

            if (!amt && !desc) return; // skip empty rows
            if (amt === 0) return; // skip zero-amount rows (headers, separators)

            if (!byProtocol[proto]) byProtocol[proto] = { protocol: proto, sponsor: sponsor, items: [], totalContract: 0, currency: cur || uploadCurrency || 'CLP', overheadPct: Number(uploadMeta && uploadMeta.overheadPct) || 0, retencionPct: Number(uploadMeta && uploadMeta.retencionPct) || 0 };
            if (sponsor && !byProtocol[proto].sponsor) byProtocol[proto].sponsor = sponsor;
            if (cur && cur !== byProtocol[proto].currency) byProtocol[proto].currency = cur;
            byProtocol[proto].items.push({ description: desc, code: code, amount: amt, unitCost: unitCost, qty: qty, currency: cur, category: category });
            byProtocol[proto].totalContract += amt;
        });

        // Merge into SITE_COST_CONTRACTS (merge items if same protocol exists)
        Object.values(byProtocol).forEach(entry => {
            const idx = SITE_COST_CONTRACTS.findIndex(c => _normStudy(c.protocol) === _normStudy(entry.protocol));
            if (idx >= 0) {
                // Append items from this sheet to existing contract
                SITE_COST_CONTRACTS[idx].items = SITE_COST_CONTRACTS[idx].items.concat(entry.items);
                SITE_COST_CONTRACTS[idx].totalContract += entry.totalContract;
                if (entry.sponsor && !SITE_COST_CONTRACTS[idx].sponsor) SITE_COST_CONTRACTS[idx].sponsor = entry.sponsor;
                if (entry.currency) SITE_COST_CONTRACTS[idx].currency = entry.currency;
            } else {
                SITE_COST_CONTRACTS.push(entry);
            }
        });
    });
}

function _findCol(headers, candidates) {
    const norm = s => String(s || '').toLowerCase().replace(/[^a-záéíóúñü0-9]/g, '');
    // 1. Exact match first
    for (const h of headers) {
        const nh = norm(h);
        if (candidates.some(c => nh === norm(c))) return h;
    }
    // 2. Substring match – but only if the normalized header
    //    is short enough (< 2× candidate length) to avoid false positives
    //    like "Study\nQty" matching "study" when we want protocol.
    for (const h of headers) {
        const nh = norm(h);
        for (const c of candidates) {
            const nc = norm(c);
            if (nh.includes(nc) && nh.length <= nc.length * 2) return h;
            if (nc.includes(nh) && nc.length <= nh.length * 2) return h;
        }
    }
    return null;
}

function _normForMatch(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

function _matchSiciToContract(contract) {
    const protos = GENERATED_TABLES?.protocolos || [];
    const normProto = _normStudy(contract.protocol);

    // Get SICI rows for this protocol
    const siciRows = protos.filter(row => {
        const rp = _normStudy(row.ESTUDIO || row.estudio || '');
        const conv = _normStudy(row.CONVENIO || row.convenio || '');
        return rp === normProto || conv === normProto;
    });

    // Find SICI desc key
    let siciDescKey = '';
    if (siciRows.length) {
        const allKeys = Object.keys(siciRows[0]);
        siciDescKey = allKeys.find(k => /prestaci[oó]n|descripci[oó]n|descripcion|prestacion/i.test(k))
                   || allKeys.find(k => /desc/i.test(k)) || '';
    }

    // Match each contract item against SICI rows
    const itemResults = contract.items.map(item => {
        const normDesc = _normForMatch(item.description);
        const normCode = _normForMatch(item.code);
        const descTokens = normDesc.split(' ').filter(t => t.length > 2);

        let matchedTotal = 0, matchedCount = 0;
        siciRows.forEach(row => {
            const siciDesc = _normForMatch(row[siciDescKey] || '');
            const totalVal = parseFloat(row.TOTAL || row.total || 0);
            let matched = false;

            // Strategy 1: Code match
            if (normCode && normCode.length >= 3 && siciDesc.includes(normCode)) matched = true;

            // Strategy 2: Token overlap >= 40%
            if (!matched && descTokens.length >= 2) {
                const hits = descTokens.filter(t => siciDesc.includes(t)).length;
                if (hits / descTokens.length >= 0.4) matched = true;
            }

            // Strategy 3: Key medical terms
            if (!matched) {
                const keyTerms = ['ecg','electrocardiograma','hemograma','quimioterapia','tomografia',
                    'resonancia','biopsia','farmacia','consent','consentimiento','orina','tiroides',
                    'hepatitis','hiv','vih','magnesio','fosforo','protrombina','tromboplastina',
                    'blood','sangre','infusion','transporte','creatinina','tsh','tiroxina',
                    'triyodotironina','metabolic','bioquimico','hepatico','recist','lipasa','amilasa'];
                const itemTerms = keyTerms.filter(t => normDesc.includes(t));
                if (itemTerms.length > 0 && itemTerms.some(t => siciDesc.includes(t))) matched = true;
            }

            if (matched) { matchedTotal += totalVal; matchedCount++; }
        });

        return { ...item, matchedTotal, matchedCount, hasMatch: matchedCount > 0 };
    });

    return { itemResults, siciRows };
}

function renderSiteCostView() {
    _renderContratoStudyCards();
    const emptyEl = document.getElementById('site-cost-empty');
    const matchEl = document.getElementById('site-cost-match-wrapper');

    // Determine selected contract
    let contract = null;
    if (_selectedContratoStudy) {
        contract = SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(_selectedContratoStudy));
    }

    if (!contract) {
        emptyEl.style.display = '';
        if (matchEl) matchEl.style.display = 'none';
        return;
    }

    emptyEl.style.display = 'none';
    if (matchEl) matchEl.style.display = '';
    if (!contract) return;

    const { itemResults, siciRows } = _matchSiciToContract(contract);
    const matched = itemResults.filter(i => i.hasMatch);
    const unmatched = itemResults.filter(i => !i.hasMatch);
    const _safeNum = v => {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
    };
    const matchedAmt = matched.reduce((s, i) => s + _safeNum(i.amount), 0);
    const unmatchedAmt = unmatched.reduce((s, i) => s + _safeNum(i.amount), 0);

    const fmt = n => {
        const abs = Math.abs(Math.round(n));
        const s = abs.toLocaleString('es-CL');
        return (n < 0 ? '-$' : '$') + s;
    };

    // Update summary cards
    document.getElementById('sc-total-sici').textContent = siciRows.length;
    document.getElementById('sc-total-items').textContent = itemResults.length;
    document.getElementById('sc-total-matched').textContent = matched.length;
    document.getElementById('sc-total-unmatched').textContent = unmatched.length;

    // If no SICI data, show message in pie area and hide detail table
    const pieCard = document.getElementById('sc-pie-card');
    const detailCard = document.getElementById('sc-detail-card');
    if (pieCard) {
        const titleEl = pieCard.querySelector('h3');
        if (titleEl) titleEl.innerHTML = `<i class="fas fa-chart-pie" style="margin-right:8px;color:#a855f7;"></i>Match SICI vs Contrato &mdash; ${contract.protocol || 'Sin Protocolo'}`;
    }
    if (siciRows.length === 0) {
        if (pieCard) pieCard.style.display = '';
        if (detailCard) detailCard.style.display = 'none';
        document.getElementById('sc-pie-match').innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:var(--text-muted);">
                <i class="fas fa-database" style="font-size:36px;margin-bottom:12px;opacity:0.3;"></i>
                <div style="font-size:14px;font-weight:600;margin-bottom:4px;">Sin datos SICI</div>
                <div style="font-size:12px;max-width:340px;text-align:center;line-height:1.5;">Importa y procesa los datos SICI para cruzar con el contrato. Usa el bot\u00f3n <b>Procesar</b> en la barra lateral.</div>
            </div>`;
        return;
    }
    if (pieCard) pieCard.style.display = '';
    if (detailCard) detailCard.style.display = '';

    const hasAmountData = (matchedAmt + unmatchedAmt) > 0;
    const pieSeriesData = hasAmountData
        ? [
            { name: `Con match (${matched.length})`, y: matchedAmt, count: matched.length, color: '#22c55e' },
            { name: `Sin match (${unmatched.length})`, y: unmatchedAmt, count: unmatched.length, color: '#ef4444' }
        ]
        : [
            { name: `Con match (${matched.length})`, y: matched.length, count: matched.length, color: '#22c55e' },
            { name: `Sin match (${unmatched.length})`, y: unmatched.length, count: unmatched.length, color: '#ef4444' }
        ];

    if (typeof Highcharts === 'undefined') {
        document.getElementById('sc-pie-match').innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:var(--text-muted);">
                <i class="fas fa-chart-pie" style="font-size:36px;margin-bottom:12px;opacity:0.3;"></i>
                <div style="font-size:14px;font-weight:600;margin-bottom:4px;">No se pudo cargar el gráfico</div>
                <div style="font-size:12px;max-width:340px;text-align:center;line-height:1.5;">Recarga la página para inicializar Highcharts.</div>
            </div>`;
        return;
    }

    // Pie chart
    const scPieChart = Highcharts.chart('sc-pie-match', {
        chart: { type: 'pie', backgroundColor: 'transparent', style: { fontFamily: 'Inter' } },
        title: { text: null },
        subtitle: {
            text: hasAmountData
                ? `${siciRows.length} prestaciones SICI \u00b7 ${matched.length} de ${itemResults.length} \u00edtems con match`
                : `${siciRows.length} prestaciones SICI \u00b7 sin montos válidos en contrato (mostrando distribución por ítems)`,
            style: { color: '#64748b', fontSize: '12px' }
        },
        tooltip: {
            useHTML: true,
            formatter: function() {
                const cur = (contract.currency || 'CLP');
                return `<b>${this.point.name}</b><br>` +
                    `${this.point.count} \u00edtems<br>` +
                    `${hasAmountData ? ('$' + Math.round(this.y).toLocaleString('es-CL') + ' ' + cur) : (Math.round(this.y).toLocaleString('es-CL') + ' ítems')}<br>` +
                    `<b>${this.percentage.toFixed(1)}%</b>`;
            },
            backgroundColor: 'rgba(30,41,59,0.95)', style: { color: '#f1f5f9', fontSize: '12px' },
            borderColor: '#334155', borderRadius: 8
        },
        plotOptions: {
            pie: {
                innerSize: '55%',
                borderWidth: 2,
                borderColor: 'transparent',
                dataLabels: {
                    enabled: true,
                    format: '{point.name}<br><b>{point.percentage:.1f}%</b>',
                    style: { color: '#94a3b8', fontSize: '12px', fontWeight: '500', textOutline: 'none' },
                    distance: 25
                },
                showInLegend: true
            }
        },
        legend: {
            align: 'center', verticalAlign: 'bottom',
            itemStyle: { color: '#94a3b8', fontSize: '12px', fontWeight: '400' },
            itemHoverStyle: { color: '#f1f5f9' }
        },
        series: [{
            name: hasAmountData ? 'Monto Contrato' : 'Ítems Contrato',
            data: pieSeriesData
        }],
        credits: { enabled: false }
    });
    setTimeout(() => { try { scPieChart.reflow(); } catch (e) {} }, 0);

    // Detail table
    const filter = (document.getElementById('sc-match-filter') || {}).value || 'all';
    const filtered = filter === 'matched' ? matched
                   : filter === 'unmatched' ? unmatched
                   : itemResults;
    const tbody = document.getElementById('sc-match-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    filtered.forEach(item => {
        const catColor = item.category === 'Ciclo' ? '#a855f7' : item.category === 'Site Costs' ? '#3b82f6' : '#64748b';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span style="display:inline-block;padding:2px 6px;border-radius:6px;font-size:8px;font-weight:600;background:${catColor}22;color:${catColor};">${item.category || '\u2014'}</span></td>
            <td style="font-family:monospace;font-size:9px;color:var(--text-muted);padding:8px 6px;">${item.code || '\u2014'}</td>
            <td style="font-size:10px;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:8px 6px;" title="${(item.description || '').replace(/"/g, '&quot;')}">${item.description || '\u2014'}</td>
            <td style="text-align:right;font-size:10px;color:var(--text-muted);padding:8px 6px;">${fmt(item.unitCost || 0)}</td>
            <td style="text-align:right;font-weight:600;font-size:10px;padding:8px 6px;">${fmt(item.amount)}</td>
            <td style="text-align:center;font-size:10px;font-weight:600;padding:8px 6px;color:${item.matchedCount > 0 ? 'var(--accent-green)' : 'var(--text-muted)'};">${item.matchedCount || '\u2014'}</td>
            <td style="text-align:right;font-size:10px;padding:8px 6px;color:${item.matchedCount > 0 ? 'var(--accent-green)' : 'var(--text-muted)'};">${item.matchedCount > 0 ? fmt(item.matchedTotal) : '\u2014'}</td>
            <td style="text-align:center;padding:8px 6px;"><span style="font-size:10px;font-weight:600;color:${item.hasMatch ? '#22c55e' : '#ef4444'};">${item.hasMatch ? '\u2705' : '\u274c'}</span></td>`;
        tbody.appendChild(tr);
    });
}



function downloadSiteCostCSV() {
    if (!SITE_COST_CONTRACTS.length) return;
    const protos = GENERATED_TABLES?.protocolos || [];
    const rows = [];
    SITE_COST_CONTRACTS.forEach(c => {
        const normProto = _normStudy(c.protocol);
        let cobrado = 0, pendiente = 0;
        protos.forEach(row => {
            const rp = _normStudy(row.ESTUDIO || row.estudio || '');
            const conv = _normStudy(row.CONVENIO || row.convenio || '');
            if (rp === normProto || conv === normProto) {
                const total = parseFloat(row.TOTAL || row.total || 0);
                const resumen = String(row.RESUMEN || row.resumen || '').toLowerCase();
                if (resumen === 'cobrado') cobrado += total;
                else if (resumen === 'pendiente') pendiente += total;
            }
        });
        const ohMult = 1 + ((c.overheadPct || 0) / 100);
        const valorContrato = c.totalContract * ohMult;
        rows.push({
            Protocolo: c.protocol, Sponsor: c.sponsor || '',
            'Valor Contrato': valorContrato, 'Cobrado SICI': cobrado,
            'Pendiente SICI': pendiente, Diferencia: valorContrato - cobrado,
            'Avance %': valorContrato > 0 ? Math.round((cobrado / valorContrato) * 100) : 0
        });
    });
    const header = Object.keys(rows[0]).join(',');
    const csv = [header, ...rows.map(r => Object.values(r).map(v => `"${v}"`).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'site_cost.csv';
    a.click();
}

// =========================================================
// BUDGET  (multi-study budget management)
// =========================================================

let BUDGETS_BY_STUDY = {};   // { studyName: { filename, cycles, costs, totals, patients, patientTotals, roles, roleTotals } }
let _selectedBudgetStudy = '';
const _BUDGETS_STORAGE_KEY = 'clinical_budgets_by_study';
const _BUDGETS_FILE_REGISTRY_KEY = 'clinical_budgets_file_registry';
const _budgetSiteCostHydrationPromises = {};

const _BUDGET_ARM_PRESETS = [
    {
        key: 'arm1_idxd',
        label: 'Arm1_IDXd',
        rx: /(?:\barm\s*1\b|\barm1\b|\brama\s*1\b|\bcohort\s*1\b|\bi\s*[- ]?dxd\b|\bidxd\b)/i,
    },
    {
        key: 'arm2_docetaxel',
        label: 'Arm2_Docetaxel',
        rx: /(?:\barm\s*2\b|\barm2\b|\brama\s*2\b|\bcohort\s*2\b|\bdocetaxel\b)/i,
    },
];

function _detectBudgetArmMeta(...parts) {
    const source = parts.filter(Boolean).join(' | ').trim();
    if (!source) return { key: 'default', label: 'General' };
    for (const preset of _BUDGET_ARM_PRESETS) {
        if (preset.rx.test(source)) return { key: preset.key, label: preset.label };
    }
    const normalized = _normStudy(source);
    return normalized
        ? { key: normalized, label: source.replace(/[_\-]+/g, ' ').trim() || 'General' }
        : { key: 'default', label: 'General' };
}

function _getBudgetArmDisplayName(armKey, fallbackLabel = '') {
    const preset = _BUDGET_ARM_PRESETS.find(item => item.key === armKey);
    if (preset) return preset.label;
    if (fallbackLabel) return fallbackLabel;
    if (!armKey || armKey === 'default') return 'General';
    return String(armKey)
        .replace(/_/g, ' ')
        .replace(/\b\w/g, ch => ch.toUpperCase());
}

function _getBudgetPatientKey(patient) {
    const normalizedScreening = _normalizeBudgetScreening(patient?.id || patient?.screening || '');
    if (normalizedScreening) return normalizedScreening.toUpperCase();
    return _getBudgetLegacyPatientKey(patient);
}

function _getBudgetLegacyPatientKey(patient) {
    return String(patient?.id || patient?.rut || patient?.name || patient?.nombre || '').trim().toUpperCase();
}

function _getBudgetPatientKeyCandidates(patient) {
    const keys = [_getBudgetPatientKey(patient), _getBudgetLegacyPatientKey(patient)].filter(Boolean);
    return Array.from(new Set(keys));
}

function _normalizeBudgetScreening(value) {
    const raw = String(value || '').trim().replace(/\.0+$/, '');
    if (!raw) return '';
    const normalized = raw.replace(/^0+/, '');
    return normalized || '0';
}

function _normalizeAuthScreening(value) {
    const raw = String(value || '').trim().replace(/\.0+$/, '').toUpperCase();
    if (!raw) return '';
    const normalized = raw.replace(/^[A-Z]{2}(?=0*\d)/, '').replace(/^0+/, '');
    return normalized || raw;
}

function _getBudgetFacturadoKey(patient, cycleIdx) {
    return `${_getBudgetPatientKey(patient)}__${cycleIdx}`;
}

function _shiftBudgetFacturadoKeys(facturadoMap, pivotIdx, mode) {
    if (!facturadoMap || typeof facturadoMap !== 'object') return {};
    const next = {};
    Object.keys(facturadoMap).forEach(key => {
        const match = key.match(/^(.*)__([0-9]+)$/);
        if (!match) {
            next[key] = facturadoMap[key];
            return;
        }
        const patientKey = match[1];
        const cycleIdx = parseInt(match[2], 10);
        if (mode === 'insert') {
            const newIdx = cycleIdx >= pivotIdx ? cycleIdx + 1 : cycleIdx;
            next[`${patientKey}__${newIdx}`] = facturadoMap[key];
            return;
        }
        if (mode === 'delete') {
            if (cycleIdx === pivotIdx) return;
            const newIdx = cycleIdx > pivotIdx ? cycleIdx - 1 : cycleIdx;
            next[`${patientKey}__${newIdx}`] = facturadoMap[key];
            return;
        }
        next[key] = facturadoMap[key];
    });
    return next;
}

function _ensureBudgetStudyShape(d) {
    if (!d || typeof d !== 'object') return null;

    if (!d.arms || typeof d.arms !== 'object' || Array.isArray(d.arms)) {
        const armMeta = _detectBudgetArmMeta(d.sheet, d.filename);
        d.arms = {
            [armMeta.key]: {
                key: armMeta.key,
                label: armMeta.label,
                filename: d.filename || '',
                sheet: d.sheet || '',
                currency: _normalizeCurrency(d.currency, ''),
                pricingMode: _normalizeBudgetPricingMode(d.pricingMode, (d.occurrenceMode ? 'sumproduct' : 'direct')),
                occurrenceMode: !!d.occurrenceMode,
                cycles: Array.isArray(d.cycles) ? d.cycles : [],
                costs: Array.isArray(d.costs) ? d.costs : [],
                totals: Array.isArray(d.totals) ? d.totals : [],
                roles: Array.isArray(d.roles) ? d.roles : [],
                roleTotals: Array.isArray(d.roleTotals) ? d.roleTotals : [],
                siteCosts: Array.isArray(d.siteCosts) ? d.siteCosts : [],
                _facturado: d._facturado && typeof d._facturado === 'object' ? d._facturado : {},
                _prevPatients: Array.isArray(d._prevPatients) ? d._prevPatients : [],
            }
        };
        d.armOrder = [armMeta.key];
        d.selectedArmKey = armMeta.key;
        d.sharedSiteCosts = Array.isArray(d.siteCosts) ? d.siteCosts : [];
    }

    if (!Array.isArray(d.armOrder) || !d.armOrder.length) d.armOrder = Object.keys(d.arms);

    const shouldUsePresetArms = _normStudy(_selectedBudgetStudy || '') === 'mk2400001'
        || _normStudy(d.filename || '') === 'mk2400001'
        || Object.keys(d.arms).some(key => _BUDGET_ARM_PRESETS.some(preset => preset.key === key));
    if (shouldUsePresetArms) {
        _BUDGET_ARM_PRESETS.forEach(preset => {
            if (!d.arms[preset.key]) {
                d.arms[preset.key] = {
                    key: preset.key,
                    label: preset.label,
                    filename: '',
                    sheet: '',
                    currency: '',
                    pricingMode: '',
                    cycles: [],
                    costs: [],
                    totals: [],
                    roles: [],
                    roleTotals: [],
                    siteCosts: Array.isArray(d.sharedSiteCosts) ? d.sharedSiteCosts : [],
                    _facturado: {},
                    _prevPatients: [],
                };
            }
        });
    }

    d.armOrder = d.armOrder.filter(key => !!d.arms[key]);
    Object.keys(d.arms).forEach(key => {
        if (!d.armOrder.includes(key)) d.armOrder.push(key);
        const arm = d.arms[key] || (d.arms[key] = {});
        arm.key = key;
        arm.label = arm.label || _getBudgetArmDisplayName(key, arm.sheet || arm.filename || '');
        arm.filename = arm.filename || '';
        arm.sheet = arm.sheet || '';
        arm.currency = _normalizeCurrency(arm.currency, '');
        arm.pricingMode = _normalizeBudgetPricingMode(arm.pricingMode, arm.occurrenceMode ? 'sumproduct' : 'direct') || 'direct';
        arm.occurrenceMode = arm.pricingMode === 'sumproduct';
        arm.cycles = Array.isArray(arm.cycles) ? arm.cycles : [];
        arm.costs = Array.isArray(arm.costs) ? arm.costs : [];
        arm.totals = Array.isArray(arm.totals) ? arm.totals : [];
        arm.roles = Array.isArray(arm.roles) ? arm.roles : [];
        arm.roleTotals = Array.isArray(arm.roleTotals) ? arm.roleTotals : [];
        arm.siteCosts = Array.isArray(arm.siteCosts) ? arm.siteCosts : [];
        arm._facturado = arm._facturado && typeof arm._facturado === 'object' ? arm._facturado : {};
        arm._prevPatients = Array.isArray(arm._prevPatients) ? arm._prevPatients : [];
    });

    if (!Array.isArray(d.sharedSiteCosts)) {
        const firstSiteCosts = d.armOrder
            .map(key => d.arms[key]?.siteCosts)
            .find(items => Array.isArray(items) && items.length);
        d.sharedSiteCosts = Array.isArray(firstSiteCosts) ? firstSiteCosts : [];
    }
    if (!d.patientArmAssignments || typeof d.patientArmAssignments !== 'object') d.patientArmAssignments = {};
    if (!d.selectedArmKey || !d.arms[d.selectedArmKey]) d.selectedArmKey = d.armOrder[0] || 'default';

    _syncBudgetStudyActiveArm(d);
    return d;
}

function _syncBudgetStudyActiveArm(d) {
    if (!d || !d.arms) return null;
    const arm = d.arms[d.selectedArmKey] || d.arms[d.armOrder?.[0]];
    if (!arm) return null;
    d.selectedArmKey = arm.key;
    d.filename = arm.filename || d.filename || '';
    d.sheet = arm.sheet || d.sheet || '';
    d.currency = _normalizeCurrency(arm.currency, _normalizeCurrency(d.currency, ''));
    d.pricingMode = _normalizeBudgetPricingMode(arm.pricingMode, arm.occurrenceMode ? 'sumproduct' : 'direct') || 'direct';
    d.cycles = arm.cycles;
    d.costs = arm.costs;
    d.occurrenceMode = d.pricingMode === 'sumproduct';
    d.totals = arm.totals;
    d.roles = arm.roles;
    d.roleTotals = arm.roleTotals;
    d.siteCosts = Array.isArray(d.sharedSiteCosts) && d.sharedSiteCosts.length ? d.sharedSiteCosts : arm.siteCosts;
    d._facturado = arm._facturado;
    d._prevPatients = arm._prevPatients;
    d.negotiatedPatients = arm.negotiatedPatients != null ? arm.negotiatedPatients : null;
    return arm;
}

function _getBudgetArmOptions(d) {
    const budget = _ensureBudgetStudyShape(d);
    if (!budget) return [];
    const keys = [...(budget.armOrder || [])];
    if (_selectedBudgetStudy === 'MK2400-001') {
        _BUDGET_ARM_PRESETS.forEach(preset => {
            if (!keys.includes(preset.key)) keys.push(preset.key);
        });
    }
    return keys.map(key => {
        const arm = budget.arms[key] || {};
        const hasData = Array.isArray(arm.cycles) && arm.cycles.length > 0;
        return {
            key,
            label: arm.label || _getBudgetArmDisplayName(key, arm.sheet || arm.filename || ''),
            hasData,
        };
    });
}

function _resolveBudgetArmKey(studyName, preferredArmKey = '') {
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    if (!d) return '';
    if (preferredArmKey && d.arms[preferredArmKey]) return preferredArmKey;
    return d.selectedArmKey || d.armOrder?.[0] || '';
}

function _withBudgetArmContext(studyName, armKey, callback) {
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    if (!d) return null;
    const prev = d.selectedArmKey;
    const next = _resolveBudgetArmKey(studyName, armKey);
    if (next) {
        d.selectedArmKey = next;
        _syncBudgetStudyActiveArm(d);
    }
    try {
        return callback(d);
    } finally {
        d.selectedArmKey = prev;
        _syncBudgetStudyActiveArm(d);
    }
}

function _inferPatientBudgetArm(d, patient) {
    if (!d || !patient || !Array.isArray(d.armOrder) || d.armOrder.length <= 1) return '';
    const detected = _detectBudgetArmMeta(patient.viaAdmin, patient.randomizacion, patient.estado, patient.nombre);
    return detected && d.arms[detected.key] ? detected.key : '';
}

function _getAssignedBudgetArm(d, patient) {
    if (!d || !patient) return '';
    const patientKeys = _getBudgetPatientKeyCandidates(patient);
    const patientKey = patientKeys[0] || '';
    if (!patientKey) return '';
    const existingKey = patientKeys.find(key => !!d.patientArmAssignments[key]) || '';
    if (!existingKey) {
        const inferred = _inferPatientBudgetArm(d, patient);
        if (inferred) d.patientArmAssignments[patientKey] = inferred;
    } else if (existingKey !== patientKey) {
        d.patientArmAssignments[patientKey] = d.patientArmAssignments[existingKey];
        delete d.patientArmAssignments[existingKey];
    }
    if (d.patientArmAssignments[patientKey] && !d.arms[d.patientArmAssignments[patientKey]]) {
        delete d.patientArmAssignments[patientKey];
    }
    if (d.armOrder.length <= 1) return d.armOrder[0] || d.selectedArmKey || '';
    return d.patientArmAssignments[patientKey] || '';
}

function _getBudgetVisiblePatients(d, studyPatients) {
    if (!d || !Array.isArray(studyPatients)) return [];
    const options = _getBudgetArmOptions(d);
    if (options.length <= 1) return studyPatients;
    return studyPatients.filter(patient => {
        const assignedArm = _getAssignedBudgetArm(d, patient);
        return assignedArm === d.selectedArmKey;
    });
}

function _getBudgetAssignablePatients(d, studyPatients) {
    if (!d || !Array.isArray(studyPatients)) return [];
    const options = _getBudgetArmOptions(d);
    if (options.length <= 1) return [];
    return studyPatients.filter(patient => !_getAssignedBudgetArm(d, patient));
}

function _renderBudgetArmSwitcher(d) {
    const container = document.getElementById('budget-arm-switcher');
    if (!container) return;
    const options = _getBudgetArmOptions(d);
    const hasAnyData = options.some(o => o.hasData);
    if (!hasAnyData) {
        container.style.display = 'none';
        container.innerHTML = '';
        return;
    }
    container.style.display = '';
    const chips = options.map(option => {
        const active = option.key === d.selectedArmKey;
        const esc = option.key.replace(/'/g, "\\'");
        return `<button type="button"
            onclick="_armChipClick(event,'${esc}')"
            title="Doble clic para subir o eliminar"
            style="padding:8px 14px;border-radius:10px;border:1px solid ${active ? '#3b82f6' : 'var(--border)'};background:${active ? 'rgba(59,130,246,0.18)' : 'var(--bg-secondary)'};color:${active ? '#bfdbfe' : 'var(--text-secondary)'};font-size:11px;font-weight:700;cursor:pointer;transition:all .15s;display:flex;align-items:center;gap:8px;position:relative;overflow:visible;">
            <span style="width:8px;height:8px;border-radius:999px;background:${option.hasData ? '#22c55e' : '#64748b'};flex-shrink:0;"></span>
            <span>${option.label}</span>
        </button>`;
    }).join('');
    const addBtn = `<button type="button" onclick="_promptNewBudgetArm()" title="Agregar nueva rama" style="padding:8px 12px;border-radius:10px;border:1px dashed rgba(249,115,22,0.5);background:rgba(249,115,22,0.08);color:#f97316;font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;"><i class="fas fa-plus"></i></button>`;
    container.innerHTML = `
        <div class="card" style="padding:14px 16px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;flex-direction:column;gap:2px;">
                <span style="font-size:12px;font-weight:700;color:var(--text-primary);">Seleccionar rama</span>
                <span style="font-size:10px;color:var(--text-muted);">Cada botón representa una rama. Doble clic para subir o eliminar.</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">${chips}${addBtn}</div>
        </div>`;
}

/* ── Single vs double click on arm chip ──────────────────── */
let _armClickTimer = null;

function _armChipClick(event, armKey) {
    if (_armClickTimer) {
        // Second click within 260ms → double-click → show menu
        clearTimeout(_armClickTimer);
        _armClickTimer = null;
        _showArmChipMenu(event, armKey);
    } else {
        // First click → wait to see if a second comes
        _armClickTimer = setTimeout(() => {
            _armClickTimer = null;
            _selectBudgetArm(armKey);
        }, 260);
    }
}

/* ── Arm chip double-click: popup ABOVE the chip ─────────── */
function _showArmChipMenu(event, armKey) {
    event.stopPropagation();
    // Remove any existing overlay
    _closeArmChipMenu();

    const btn = event.currentTarget;
    const esc = armKey.replace(/'/g, "\\'");

    // Build popup that floats ABOVE the chip
    const popup = document.createElement('div');
    popup.id = '_arm-chip-menu';
    popup.style.cssText = `
        position:absolute;
        bottom:calc(100% + 6px);
        left:50%;
        transform:translateX(-50%);
        z-index:20;
        display:flex;align-items:center;gap:6px;
        background:#1e293b;
        border:1px solid rgba(99,102,241,0.45);
        border-radius:9px;
        padding:5px 7px;
        box-shadow:0 6px 20px rgba(0,0,0,0.55);
        white-space:nowrap;
    `;
    popup.innerHTML = `
        <button onclick="event.stopPropagation();_closeArmChipMenu();_renamebudgetArm('${esc}')" title="Renombrar rama"
            style="width:28px;height:28px;border-radius:7px;border:none;background:rgba(234,179,8,0.18);color:#fde047;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-pencil-alt"></i>
        </button>
        <button onclick="event.stopPropagation();_closeArmChipMenu();_uploadBudgetForArm('${esc}')" title="Subir budget"
            style="width:28px;height:28px;border-radius:7px;border:none;background:rgba(59,130,246,0.22);color:#93c5fd;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-upload"></i>
        </button>
        <button onclick="event.stopPropagation();_closeArmChipMenu();_deletebudgetArm('${esc}')" title="Eliminar rama"
            style="width:28px;height:28px;border-radius:7px;border:none;background:rgba(239,68,68,0.18);color:#fca5a5;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-trash"></i>
        </button>`;

    btn.style.position = 'relative';
    btn.appendChild(popup);

    // Close on outside click
    setTimeout(() => document.addEventListener('click', _closeArmChipMenu, { once: true }), 10);
}

function _closeArmChipMenu() {
    const m = document.getElementById('_arm-chip-menu');
    if (m) m.remove();
}

function _renamebudgetArm(armKey) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d || !d.arms[armKey]) return;
    const currentLabel = d.arms[armKey].label || armKey;

    const existing = document.getElementById('_rename-arm-modal');
    if (existing) existing.remove();

    const esc = armKey.replace(/'/g, "\\'");
    const overlay = document.createElement('div');
    overlay.id = '_rename-arm-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
        <div style="background:#1e293b;border:1px solid rgba(234,179,8,0.4);border-radius:14px;padding:24px 28px;min-width:320px;box-shadow:0 16px 48px rgba(0,0,0,0.6);" onclick="event.stopPropagation()">
            <p style="margin:0 0 14px;font-size:13px;font-weight:700;color:var(--text-primary);">Renombrar rama</p>
            <input id="_rename-arm-input" type="text" value="${currentLabel.replace(/"/g, '&quot;')}"
                style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:8px;border:1px solid rgba(234,179,8,0.4);background:#0f172a;color:var(--text-primary);font-size:12px;outline:none;"
                onkeydown="if(event.key==='Enter')_confirmRenameArm('${esc}');if(event.key==='Escape')_closeRenameArmModal();">
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
                <button onclick="_closeRenameArmModal()"
                    style="padding:7px 16px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-muted);font-size:11px;cursor:pointer;">Cancelar</button>
                <button onclick="_confirmRenameArm('${esc}')"
                    style="padding:7px 16px;border-radius:8px;border:none;background:#eab308;color:#1e293b;font-size:11px;font-weight:700;cursor:pointer;">Renombrar</button>
            </div>
        </div>`;
    overlay.addEventListener('click', _closeRenameArmModal);
    document.body.appendChild(overlay);
    const inp = document.getElementById('_rename-arm-input');
    if (inp) { setTimeout(() => { inp.focus(); inp.select(); }, 50); }
}

function _closeRenameArmModal() {
    const m = document.getElementById('_rename-arm-modal');
    if (m) m.remove();
}

function _confirmRenameArm(armKey) {
    const input = document.getElementById('_rename-arm-input');
    const newLabel = (input?.value || '').trim();
    _closeRenameArmModal();
    if (!newLabel || !_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d || !d.arms[armKey]) return;
    d.arms[armKey].label = newLabel;
    _saveBudgetsToStorage();
    renderBudgetView();
}

function _deletebudgetArm(armKey) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    const label = d.arms[armKey]?.label || armKey;

    const existing = document.getElementById('_delete-arm-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = '_delete-arm-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
        <div style="background:#1e293b;border:1px solid rgba(239,68,68,0.35);border-radius:14px;padding:28px 28px 22px;min-width:340px;max-width:92vw;box-shadow:0 20px 60px rgba(0,0,0,0.7);" onclick="event.stopPropagation()">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
                <span style="width:36px;height:36px;border-radius:10px;background:rgba(239,68,68,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <i class="fas fa-trash" style="color:#f87171;font-size:15px;"></i>
                </span>
                <span style="font-size:14px;font-weight:700;color:var(--text-primary);">Eliminar rama</span>
            </div>
            <p style="margin:0 0 22px;font-size:12px;color:var(--text-secondary);line-height:1.6;">
                ¿Eliminar la rama <span style="color:#fbbf24;font-weight:700;">"${label}"</span>?<br>
                Se perderán todos los datos de presupuesto de esta rama.
            </p>
            <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button onclick="document.getElementById('_delete-arm-modal').remove()"
                    style="padding:8px 18px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-muted);font-size:11px;font-weight:600;cursor:pointer;">
                    Cancelar
                </button>
                <button id="_delete-arm-confirm-btn"
                    style="padding:8px 18px;border-radius:8px;border:none;background:rgba(239,68,68,0.85);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">
                    <i class="fas fa-trash" style="margin-right:5px;"></i>Eliminar
                </button>
            </div>
        </div>`;

    overlay.addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);

    document.getElementById('_delete-arm-confirm-btn').addEventListener('click', () => {
        overlay.remove();
        delete d.arms[armKey];
        d.armOrder = d.armOrder.filter(k => k !== armKey);
        if (d.selectedArmKey === armKey) d.selectedArmKey = d.armOrder[0] || '';
        _saveBudgetsToStorage();
        renderBudgetView();
    });
}

/* ── Add new arm: prompt for name ────────────────────────── */
function _promptNewBudgetArm() {
    if (!_selectedBudgetStudy) return;

    const existing = document.getElementById('_new-arm-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = '_new-arm-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
        <div style="background:#1e293b;border:1px solid rgba(99,102,241,0.4);border-radius:14px;padding:24px 28px;min-width:320px;box-shadow:0 16px 48px rgba(0,0,0,0.6);" onclick="event.stopPropagation()">
            <p style="margin:0 0 14px;font-size:13px;font-weight:700;color:var(--text-primary);">Nueva rama</p>
            <input id="_new-arm-name-input" type="text" placeholder="Ej: Arm3_Placebo"
                style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:8px;border:1px solid rgba(99,102,241,0.4);background:#0f172a;color:var(--text-primary);font-size:12px;outline:none;"
                onkeydown="if(event.key==='Enter')_confirmNewBudgetArm();if(event.key==='Escape')_closeNewArmModal();">
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
                <button onclick="_closeNewArmModal()"
                    style="padding:7px 16px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-muted);font-size:11px;cursor:pointer;">Cancelar</button>
                <button onclick="_confirmNewBudgetArm()"
                    style="padding:7px 16px;border-radius:8px;border:none;background:#f97316;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Agregar</button>
            </div>
        </div>`;
    overlay.addEventListener('click', _closeNewArmModal);
    document.body.appendChild(overlay);
    setTimeout(() => document.getElementById('_new-arm-name-input')?.focus(), 50);
}

function _closeNewArmModal() {
    const m = document.getElementById('_new-arm-modal');
    if (m) m.remove();
}

function _confirmNewBudgetArm() {
    const input = document.getElementById('_new-arm-name-input');
    const rawName = (input?.value || '').trim();
    _closeNewArmModal();
    if (!rawName || !_selectedBudgetStudy) return;

    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;

    // Sanitise key: spaces → _, strip special chars
    const newKey = rawName.replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '');
    if (!newKey) return;

    if (d.arms[newKey]) {
        showUpdateMessage('⚠️ Ya existe una rama con ese nombre.');
        return;
    }
    d.arms[newKey] = {
        key: newKey,
        label: rawName,
        filename: '',
        sheet: '',
        currency: d.currency || '',
        pricingMode: d.pricingMode || 'direct',
        cycles: [],
        costs: [],
        totals: [],
        roles: [],
        roleTotals: [],
        siteCosts: Array.isArray(d.sharedSiteCosts) ? d.sharedSiteCosts : [],
        _facturado: {},
        _prevPatients: [],
    };
    d.armOrder.push(newKey);
    _saveBudgetsToStorage();
    renderBudgetView();
}

async function _uploadBudgetForArm(armKey) {
    if (!_selectedBudgetStudy) return;
    const existingStudy = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    const existingArm = existingStudy && existingStudy.arms ? existingStudy.arms[armKey] : null;
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.xlsx,.xls'; inp.style.display = 'none';
    inp.onchange = async function(ev) {
        const file = ev.target.files[0];
        document.body.removeChild(inp);
        if (!file) return;
        const uploadMeta = await _openUploadOptionsModal({
            title: `Budget · ${_selectedBudgetStudy} · ${existingArm && existingArm.label ? existingArm.label : armKey}`,
            fileLabel: file.name,
            defaultCurrency: _normalizeCurrency(existingArm && existingArm.currency, _normalizeCurrency(existingStudy && existingStudy.currency, 'CLP')) || 'CLP',
            defaultPricingMode: _normalizeBudgetPricingMode(existingArm && existingArm.pricingMode, _normalizeBudgetPricingMode(existingStudy && existingStudy.pricingMode, 'auto')) || 'auto',
            includePricingMode: true,
        });
        if (!uploadMeta) return;
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const ab = new Uint8Array(e.target.result);
                const wb = XLSX.read(ab, { type: 'array', cellDates: true });
                // Try to find the sheet that matches the arm key, otherwise use first valid sheet
                let parsed = null;
                for (let idx = 0; idx < wb.SheetNames.length; idx++) {
                    const p = _parseBudgetWorkbookSheet(wb, idx, file.name, uploadMeta);
                    if (p && (p.cycles.length || p.costs.length)) {
                        if (!parsed) parsed = p;
                        if (p.key === armKey) { parsed = p; break; }
                    }
                }
                if (!parsed) {
                    showUpdateMessage('⚠️ No se encontró una hoja válida de budget en el archivo');
                    return;
                }
                const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
                if (!d) return;
                const prevArm = d.arms[armKey] || {};
                d.arms[armKey] = {
                    ...prevArm,
                    ...parsed,
                    key: armKey,
                    label: prevArm.label || parsed.label,
                    currency: parsed.currency || prevArm.currency || uploadMeta.currency || 'CLP',
                    pricingMode: parsed.pricingMode || prevArm.pricingMode || uploadMeta.pricingMode || 'direct',
                    _facturado: prevArm._facturado && typeof prevArm._facturado === 'object' ? prevArm._facturado : (parsed._facturado || {}),
                    _prevPatients: Array.isArray(prevArm._prevPatients) ? prevArm._prevPatients : (parsed._prevPatients || []),
                };
                if (!d.armOrder.includes(armKey)) d.armOrder.push(armKey);
                _syncBudgetStudyActiveArm(d);
                _saveBudgetsToStorage();
                showUpdateMessage(`✅ Budget de rama "${d.arms[armKey].label}" actualizado (${d.arms[armKey].currency || 'CLP'} · ${_describeBudgetPricingMode(d.arms[armKey].pricingMode)})`);
                _uploadBudgetFileToServer(file, _selectedBudgetStudy);
                renderBudgetView();
            } catch(err) {
                showUpdateMessage('❌ Error al procesar budget: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    };
    document.body.appendChild(inp);
    inp.click();
}

function _selectBudgetArm(armKey) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    if (!d.arms[armKey]) {
        d.arms[armKey] = {
            key: armKey,
            label: _getBudgetArmDisplayName(armKey),
            filename: '',
            sheet: '',
            currency: d.currency || '',
            pricingMode: d.pricingMode || 'direct',
            cycles: [],
            costs: [],
            totals: [],
            roles: [],
            roleTotals: [],
            siteCosts: Array.isArray(d.sharedSiteCosts) ? d.sharedSiteCosts : [],
            _facturado: {},
            _prevPatients: [],
        };
        if (!d.armOrder.includes(armKey)) d.armOrder.push(armKey);
    }
    d.selectedArmKey = armKey;
    _syncBudgetStudyActiveArm(d);
    _saveBudgetsToStorage();
    renderBudgetView();
    if (_selectedPagoStudy === _selectedBudgetStudy && PAGO_SPONSOR_AUTH?.items?.length) {
        _comparePagoSponsorWithContract();
        renderPagoSponsorView();
    }
}

function _setBudgetPatientArm(patient, armKey) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d || !patient) return;
    const patientKey = _getBudgetPatientKey(patient);
    if (!patientKey) return;
    _getBudgetPatientKeyCandidates(patient).forEach(key => {
        delete d.patientArmAssignments[key];
    });
    if (armKey && d.arms[armKey]) d.patientArmAssignments[patientKey] = armKey;
    _saveBudgetsToStorage();
    renderBudgetView();
    if (_selectedPagoStudy === _selectedBudgetStudy && PAGO_SPONSOR_AUTH?.items?.length) {
        _comparePagoSponsorWithContract();
        renderPagoSponsorView();
    }
}

function _clearBudgetPatientFacturado(d, patient) {
    if (!d || !d._facturado || !patient) return;
    const prefixes = _getBudgetPatientKeyCandidates(patient).map(key => `${key}__`);
    Object.keys(d._facturado).forEach(key => {
        if (prefixes.some(prefix => key.startsWith(prefix))) delete d._facturado[key];
    });
    const arm = d.arms?.[d.selectedArmKey];
    if (arm) arm._facturado = d._facturado;
}

function _renderBudgetPatientModalOptions(d) {
    const select = document.getElementById('budget-patient-modal-select');
    const empty = document.getElementById('budget-patient-modal-empty');
    const confirm = document.getElementById('budget-patient-modal-confirm');
    if (!select || !empty || !confirm) return;
    const studyPatients = _selectedBudgetStudy ? getStudyPatients(_selectedBudgetStudy) : [];
    const availablePatients = _getBudgetAssignablePatients(d, studyPatients);
    if (!availablePatients.length) {
        select.innerHTML = '';
        select.disabled = true;
        empty.style.display = '';
        empty.textContent = 'No hay pacientes disponibles para agregar. Si un paciente ya está en otra rama, primero debes quitarlo de esa rama.';
        confirm.disabled = true;
        confirm.style.opacity = '0.5';
        confirm.style.cursor = 'not-allowed';
        return;
    }
    empty.style.display = 'none';
    select.disabled = false;
    confirm.disabled = false;
    confirm.style.opacity = '1';
    confirm.style.cursor = 'pointer';
    select.innerHTML = availablePatients.map(patient => {
        const patientKey = _getBudgetPatientKey(patient);
        const screening = _normalizeBudgetScreening(patient.screening || patient.id || '');
        const label = screening ? `${patient.nombre} · ${screening}` : patient.nombre;
        return `<option value="${patientKey}">${label}</option>`;
    }).join('');
}

function _openBudgetAddPatientModal() {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d || !_getBudgetArmOptions(d).length || !d.selectedArmKey) return;
    const overlay = document.getElementById('budget-patient-modal');
    const armEl = document.getElementById('budget-patient-modal-arm');
    if (!overlay || !armEl) return;
    const armLabel = _getBudgetArmDisplayName(d.selectedArmKey, d.sheet || d.filename || '');
    armEl.innerHTML = `Estudio <strong style="color:var(--text-primary);">${_selectedBudgetStudy}</strong> · Rama <strong style="color:var(--text-primary);">${armLabel}</strong>`;
    _renderBudgetPatientModalOptions(d);
    overlay.classList.add('open');
}

function _closeBudgetPatientModal() {
    const overlay = document.getElementById('budget-patient-modal');
    if (!overlay) return;
    overlay.classList.remove('open');
}

function _confirmBudgetAddPatient() {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    const select = document.getElementById('budget-patient-modal-select');
    if (!d || !select || !select.value) return;
    const studyPatients = getStudyPatients(_selectedBudgetStudy);
    const patient = studyPatients.find(item => _getBudgetPatientKey(item) === select.value || _getBudgetPatientKeyCandidates(item).includes(select.value));
    if (!patient) return;
    const currentArm = _getAssignedBudgetArm(d, patient);
    if (currentArm && currentArm !== d.selectedArmKey) return;
    _setBudgetPatientArm(patient, d.selectedArmKey);
    _closeBudgetPatientModal();
}

async function _removeBudgetPatient(patientIdx) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d || !Array.isArray(d.patients) || !d.patients[patientIdx]) return;
    const patient = d.patients[patientIdx];
    const armLabel = _getBudgetArmDisplayName(d.selectedArmKey, d.sheet || d.filename || '');
    const ok = await _customConfirm(`¿Quitar a <strong>${patient.name}</strong> de la rama <strong>${armLabel}</strong>?`, {
        title: 'Quitar Paciente',
        confirmText: 'Quitar',
        accent: '#ef4444'
    });
    if (!ok) return;
    _getBudgetPatientKeyCandidates(patient).forEach(key => {
        delete d.patientArmAssignments[key];
    });
    _clearBudgetPatientFacturado(d, patient);
    _saveBudgetsToStorage();
    renderBudgetView();
    if (_selectedPagoStudy === _selectedBudgetStudy && PAGO_SPONSOR_AUTH?.items?.length) {
        _comparePagoSponsorWithContract();
        renderPagoSponsorView();
    }
}

function _classifyBudgetProcedureRole(code, procedure) {
    const c = String(code || '').trim().toUpperCase();
    const p = String(procedure || '').trim().toLowerCase();
    // NP codes (non-procedure / admin)
    if (c === 'NP004') return 'PI';
    if (c === 'NP001' || c === 'NP012' || c === 'T1037') return 'SC';