    if (c === 'NP015') return 'FARM';
    if (c === 'NP002') return 'QTA';
    if (c === 'NP014') return 'IMG';
    if (c === 'NP042') return 'OH';
    if (c === 'NP007') return 'TRANSP';
    if (/^NP/.test(c)) return 'SC';
    // Medical exam codes
    if (/^99[12]\d{2}$/.test(c)) return 'PI';
    // Infusion / chemo admin
    if (/^96\d{3}$/.test(c)) return 'QTA';
    // ECG / cardiac codes
    if (/^93\d{3}$/.test(c)) return 'CARD';
    // Lab codes
    if (/^8[0-6]\d{3}$/.test(c)) return 'LAB';
    // Technical / collection codes
    if (/^T\d/.test(c)) return 'LAB';
    // Assessment/scale codes
    if (/^S0/.test(c)) {
        if (/imag|recist|mri|ct\b|pet/i.test(p)) return 'IMG';
        return 'PI';
    }
    // Procedure-name heuristics
    if (/informed consent|eligibility|demograph|physical exam|vital sign|adverse event|ecog|prior.*therap/i.test(p)) return 'PI';
    if (/coordinator|phone call|chart review|electronic data/i.test(p)) return 'SC';
    if (/hematol|biochem|serol|coagul|urin|blood draw|phlebotom|endocrin|ferrit|sample|specimen|biopsy|stain|pregnancy/i.test(p)) return 'LAB';
    if (/ecg|electrocardio/i.test(p)) return 'CARD';
    if (/imaging|mri|ct scan|pet|recist|transfer.*imag/i.test(p)) return 'IMG';
    if (/pharmacy|infusion|antibod.*admin|nurse|observat/i.test(p)) return 'QTA';
    if (/travel|transport/i.test(p)) return 'TRANSP';
    if (/facility|overhead/i.test(p)) return 'OH';
    if (/questionnaire|assessment|outcome/i.test(p)) return 'PI';
    if (/physician/i.test(p)) return 'PI';
    return 'OTHER';
}

function _parseBudgetWorkbookSheet(wb, sheetIdx, fileName, uploadMeta) {
    const sheetName = wb.SheetNames[sheetIdx];
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws['!ref']) return null;
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');

    const grid = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
        const row = [];
        for (let c = range.s.c; c <= range.e.c; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            const cell = ws[ref];
            row.push(cell ? (cell.v != null ? cell.v : '') : '');
        }
        grid.push(row);
    }

    if (grid.length < 3) return null;

    function _isCycleHeader(val) {
        const s = String(val).trim();
        if (!s) return false;
        const upper = s.toUpperCase();
        if (upper === 'SCR' || upper === 'SCREENING') return true;
        if (/\bSCR\b/.test(upper)) return true;
        if (/^(?:EXT\s+FC\s+|CO\s+)?C\s*\d+\+?\s*(?:D\s*\d+)?$/i.test(s)) return true;
        if (/^V\s*\d+$/i.test(s) || /^VISITA\s*\d+$/i.test(s)) return true;
        if (/^(?:EOT|SFU\d*|EFF\s*FU|SFTY\s*FU|AD\s*RCVRY(?:\s*FU)?)$/i.test(s)) return true;
        return false;
    }

    let costsHeaderRow = -1;
    for (let r = 0; r < Math.min(grid.length, 20); r++) {
        const cycleCount = grid[r].filter(v => _isCycleHeader(v)).length;
        if (cycleCount >= 2) {
            costsHeaderRow = r;
            break;
        }
    }
    if (costsHeaderRow < 0) {
        for (let r = 0; r < Math.min(grid.length, 20); r++) {
            if (grid[r].some(v => _isCycleHeader(v))) {
                costsHeaderRow = r;
                break;
            }
        }
    }
    if (costsHeaderRow < 0) return null;

    let codeCol = -1, procedureCol = -1, qtyCol = -1, costCol = -1, explicitRolCol = -1;
    for (let scanR = Math.max(0, costsHeaderRow - 1); scanR <= costsHeaderRow; scanR++) {
        for (let c = 0; c < grid[scanR].length; c++) {
            const hv = String(grid[scanR][c] || '').trim().toUpperCase();
            if (hv === 'CODE' && codeCol < 0) codeCol = c;
            else if (/^(PROCEDURE|NON\s*PROCEDURE|SITE\s*COST)$/i.test(hv) && procedureCol < 0) procedureCol = c;
            else if (hv === 'QTY' && qtyCol < 0) qtyCol = c;
            else if (/^(COST|COSTO|UNIT\s*COST|UNIT\s*PRICE|PRICE|PRECIO|RATE|AMOUNT|BUDGET)$/i.test(hv) && costCol < 0) costCol = c;
            else if (/^ROL$/i.test(hv) && explicitRolCol < 0) explicitRolCol = c;
        }
    }

    const cycleStartCol = grid[costsHeaderRow].findIndex(v => _isCycleHeader(v));
    if (cycleStartCol < 0) return null;

    const rawCycles = [];
    const stopCols = ['COST', 'TOTAL', 'SUBTOTAL', 'SUB TOTAL', 'AMOUNT', 'PRECIO', 'UNIT'];
    for (let c = cycleStartCol; c < grid[costsHeaderRow].length; c++) {
        const val = String(grid[costsHeaderRow][c] || '').trim();
        if (!val) break;
        const valUpper = val.toUpperCase();
        if (stopCols.some(sc => valUpper === sc || valUpper.startsWith(sc + ' '))) break;
        rawCycles.push(val);
    }
    const cycles = rawCycles.map(c => c.replace(/^EXT\s+FC\s+/i, '').replace(/^CO\s+/i, '').trim());
    if (!cycles.length) return null;

    // Occurrence-based format (e.g. MK2400-001): cycle columns contain occurrences and COST appears
    // to the RIGHT of all cycles (MSD Offer section). The ROL label may be in column A of data rows
    // without appearing in the header row itself, so we detect via column positions only.
    const autoPricingMode = costCol >= 0 && cycleStartCol >= 0 && costCol > cycleStartCol ? 'sumproduct' : 'direct';
    const pricingMode = _normalizeBudgetPricingMode(uploadMeta && uploadMeta.pricingMode, autoPricingMode) || autoPricingMode;
    const isOccurrenceMode = pricingMode === 'sumproduct';
    const hasRoleLayout = costCol >= 0 && cycleStartCol >= 0 && costCol > cycleStartCol;
    const roleCol = hasRoleLayout ? 0 : explicitRolCol;
    const catCol = procedureCol >= 0 ? procedureCol : Math.max(0, cycleStartCol - 2);
    const costs = [];
    const siteCosts = [];
    let totalsRow = null;
    let costEndRow = costsHeaderRow;

    for (let r = costsHeaderRow + 1; r < grid.length; r++) {
        const typeVal = String(grid[r][0] || '').trim().toUpperCase();
        const code = codeCol >= 0 ? String(grid[r][codeCol] || '').trim() : '';
        const role = roleCol >= 0 && roleCol < grid[r].length ? String(grid[r][roleCol] || '').trim() : '';
        const procedure = catCol >= 0 && catCol < grid[r].length ? String(grid[r][catCol] || '').trim() : '';
        const qtyVal = qtyCol >= 0 ? grid[r][qtyCol] : null;
        const unitCost = costCol >= 0 ? _parseBudgetNumeric(grid[r][costCol]) : null;

        if (!code && !procedure && !role && !typeVal) {
            costEndRow = r;
            continue;
        }

        const combinedLabel = (procedure + ' ' + code + ' ' + typeVal).toLowerCase();
        if (!code && (/\btotal\b/.test(combinedLabel) || /\bsub\s*total\b/.test(combinedLabel))) {
            const hasValues = cycles.some((_, ci) => {
                const v = grid[r][cycleStartCol + ci];
                return v != null && v !== '' && v !== 0;
            });
            if (hasValues && !totalsRow) {
                totalsRow = cycles.map((_, ci) => {
                    const v = grid[r][cycleStartCol + ci];
                    return typeof v === 'number' ? v : parseFloat(String(v || '0').replace(/[^0-9.\-]/g, '')) || 0;
                });
            }
            costEndRow = r;
            continue;
        }

        const isSiteCost = typeVal === 'SITE COST' || typeVal === 'SITE_COST' || typeVal === 'SITECOST';
        if (isSiteCost) {
            const qty = typeof qtyVal === 'number' ? qtyVal : parseFloat(String(qtyVal || '0').replace(/[^0-9.\-]/g, '')) || 0;
            siteCosts.push({ code, role: role || null, procedure, qty, unitCost });
        } else {
            const values = cycles.map((_, ci) => {
                const v = grid[r][cycleStartCol + ci];
                if (isOccurrenceMode) {
                    const occ = typeof v === 'number' ? v : (parseFloat(String(v || '').replace(/[^0-9.\-]/g, '')) || 0);
                    if (unitCost == null || unitCost === 0) return occ || null;
                    return occ ? occ * unitCost : null;
                }
                if (typeof v === 'number') return v;
                const s = String(v || '').replace(/[^0-9.\-]/g, '');
                return s ? parseFloat(s) || 0 : null;
            });
            const displayName = procedure || code || role || 'Unknown';
            costs.push({
                category: displayName,
                code,
                role: role.toUpperCase() || null,
                unitCost,
                pricingMode,
                valuesAreAmounts: true,
                values,
            });
        }
        costEndRow = r;
    }

    const roleKeywords = ['PI', 'COORD', 'LAB', 'CARD', 'BOX', 'FARM', 'TRANSP', 'OVER', 'QUIROFANO', 'QUI', 'IMP', 'IMPR', 'IMG'];
    const roles = [];
    let roleTotalsRow = null;

    if (isOccurrenceMode && hasRoleLayout) {
        // Compute role totals via SUMPRODUCT: for each role, sum(occurrence × cost) per cycle
        const roleMap = new Map();
        const roleOrder = [];
        costs.forEach(c => {
            const rk = String(c.role || '').trim() || 'OTHER';
            if (!roleMap.has(rk)) { roleMap.set(rk, []); roleOrder.push(rk); }
            roleMap.get(rk).push(c);
        });
        roleOrder.forEach(roleName => {
            const procs = roleMap.get(roleName);
            const values = cycles.map((_, ci) => {
                const total = procs.reduce((sum, p) => sum + (p.values[ci] || 0), 0);
                return total || null;
            });
            roles.push({ role: roleName, values });
        });
        // Stable-sort by canonical group so PI* → SC* → LAB* → QTA* → CARD* → OH* always appear in the right order
        const _roleGroupKey = r => {
            const u = String(r.role || '').toUpperCase();
            if (/^PI/.test(u))  return 0;
            if (/^SC/.test(u) || /^COORD/.test(u)) return 1;
            if (/^LAB/.test(u)) return 2;
            if (/^QTA/.test(u)) return 3;
            if (/^CARD/.test(u)) return 4;
            if (/^BOX/.test(u)) return 5;
            if (/^FARM/.test(u)) return 6;
            if (/^TRANSP/.test(u)) return 7;
            if (/^QUI/.test(u)) return 8;
            if (/^OH/.test(u) || /^OVER/.test(u) || /^IMP/.test(u)) return 9;
            return 10;
        };
        roles.sort((a, b) => _roleGroupKey(a) - _roleGroupKey(b));
        roleTotalsRow = cycles.map((_, ci) => roles.reduce((s, r) => s + (r.values[ci] || 0), 0));
        totalsRow = roleTotalsRow.slice();
    } else {
        for (let r = costEndRow + 1; r < grid.length; r++) {
            const labelCat = String(grid[r][catCol] || '').trim().toUpperCase();
            const labelZero = catCol !== 0 ? String(grid[r][0] || '').trim().toUpperCase() : '';
            const label = labelCat || labelZero;
            if (!label) continue;
            if (/^total$/i.test(label)) {
                roleTotalsRow = cycles.map((_, ci) => {
                    const v = grid[r][cycleStartCol + ci];
                    return typeof v === 'number' ? v : parseFloat(String(v || '0').replace(/[^0-9.\-]/g, '')) || 0;
                });
                break;
            }
            if (roleKeywords.some(rk => label === rk || label.startsWith(rk))) {
                const rawLabel = String(grid[r][catCol] || grid[r][0] || '').trim();
                const values = cycles.map((_, ci) => {
                    const v = grid[r][cycleStartCol + ci];
                    if (v == null || v === '') return null;
                    if (typeof v === 'number') return v;
                    const s = String(v || '').replace(/[^0-9.\-]/g, '');
                    return s ? parseFloat(s) || 0 : String(grid[r][cycleStartCol + ci]).trim() || null;
                });
                roles.push({ role: rawLabel, values });
            }
        }
    }

    if (isOccurrenceMode && !totalsRow) {
        totalsRow = cycles.map((_, ci) => costs.reduce((sum, row) => sum + (row.values[ci] || 0), 0));
    }

    // Auto-classify roles when no explicit role rows were found
    if (!roles.length && costs.length) {
        // Fill empty role fields via heuristic classification (skip if ROL column was present)
        costs.forEach(c => {
            if (!c.role) c.role = _classifyBudgetProcedureRole(c.code, c.category);
        });
        const roleMap = new Map();
        const roleOrder = [];
        costs.forEach(c => {
            const rk = String(c.role || '').trim() || 'OTHER';
            if (!roleMap.has(rk)) { roleMap.set(rk, []); roleOrder.push(rk); }
            roleMap.get(rk).push(c);
        });
        roleOrder.forEach(roleName => {
            const procs = roleMap.get(roleName);
            const values = cycles.map((_, ci) => {
                const total = procs.reduce((sum, p) => sum + (p.values[ci] || 0), 0);
                return total || null;
            });
            roles.push({ role: roleName, values });
        });
        const _roleGroupKey = r => {
            const u = String(r.role || '').toUpperCase();
            if (/^PI/.test(u)) return 0;
            if (/^SC/.test(u) || /^COORD/.test(u)) return 1;
            if (/^LAB/.test(u)) return 2;
            if (/^QTA/.test(u)) return 3;
            if (/^CARD/.test(u)) return 4;
            if (/^BOX/.test(u)) return 5;
            if (/^FARM/.test(u)) return 6;
            if (/^TRANSP/.test(u)) return 7;
            if (/^QUI/.test(u)) return 8;
            if (/^IMG/.test(u)) return 9;
            if (/^OH/.test(u) || /^OVER/.test(u)) return 10;
            return 11;
        };
        roles.sort((a, b) => _roleGroupKey(a) - _roleGroupKey(b));
        roleTotalsRow = cycles.map((_, ci) => roles.reduce((s, r) => s + (r.values[ci] || 0), 0));
        if (!totalsRow) totalsRow = roleTotalsRow.slice();
    }

    const armMeta = _detectBudgetArmMeta(sheetName, fileName);
    return {
        key: armMeta.key,
        label: armMeta.label,
        filename: fileName,
        sheet: sheetName,
        currency: _normalizeCurrency(uploadMeta && uploadMeta.currency, 'CLP') || 'CLP',
        pricingMode,
        occurrenceMode: isOccurrenceMode,
        cycles,
        costs,
        siteCosts,
        totals: totalsRow || [],
        roles,
        roleTotals: roleTotalsRow || [],
        _facturado: {},
        _prevPatients: [],
    };
}

function _parseBudgetNumeric(value) {
    if (value == null || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const cleaned = String(value).trim().replace(/[^0-9,.-]/g, '');
    if (!cleaned) return null;
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    let normalized = cleaned;
    if (lastDot !== -1 && lastComma !== -1) {
        const decimalSep = lastDot > lastComma ? '.' : ',';
        const parts = cleaned.split(decimalSep);
        normalized = `${parts[0].replace(/[.,]/g, '')}.${parts.slice(1).join('')}`;
    } else if (lastComma !== -1) {
        normalized = cleaned.replace(/\./g, '').replace(',', '.');
    }
    const parsed = parseFloat(normalized);
    return Number.isFinite(parsed) ? parsed : null;
}

function _getBudgetRowCycleFactor(row, cycleIdx) {
    const raw = row && row.values && cycleIdx < row.values.length ? row.values[cycleIdx] : null;
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
}

function _getBudgetRowUnitIncome(row) {
    if (row && row.valuesAreAmounts !== false) return null;
    const direct = _parseBudgetNumeric(row && (row.unitCost ?? row.cost ?? row.amount));
    return direct != null ? direct : null;
}

function _getBudgetRowCycleIncome(row, cycleIdx) {
    const factor = _getBudgetRowCycleFactor(row, cycleIdx);
    if (!factor) return 0;
    if (!row || row.valuesAreAmounts !== false) return factor;
    const unitIncome = _getBudgetRowUnitIncome(row);
    if (unitIncome == null) return factor;
    return factor * unitIncome;
}

function _getBudgetPlannedCycleTotals(d) {
    if (!d || !Array.isArray(d.cycles) || !Array.isArray(d.costs)) return [];
    if (Array.isArray(d.totals) && d.totals.length === d.cycles.length) {
        const totSum = d.totals.reduce((s, v) => s + (v || 0), 0);
        if (totSum !== 0) return d.totals;
    }
    return d.cycles.map((_, ci) => Math.round(d.costs.reduce((sum, row) => sum + _getBudgetRowCycleIncome(row, ci), 0)));
}

function _getBudgetPlannedTotal(d) {
    return _getBudgetPlannedCycleTotals(d).reduce((sum, value) => sum + (value || 0), 0);
}

function _extractBudgetSiteCostsFromWorkbook(wb) {
    if (!wb || !wb.SheetNames || !wb.SheetNames.length) return [];
    let sheetIdx = wb.SheetNames.findIndex(n => /^COSTS$/i.test(String(n || '').trim()));
    if (sheetIdx < 0) sheetIdx = 0;
    const ws = wb.Sheets[wb.SheetNames[sheetIdx]];
    if (!ws || !ws['!ref']) return [];
    const range = XLSX.utils.decode_range(ws['!ref']);
    const grid = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
        const row = [];
        for (let c = range.s.c; c <= range.e.c; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            const cell = ws[ref];
            row.push(cell ? (cell.v != null ? cell.v : '') : '');
        }
        grid.push(row);
    }
    function _isCycleHeader(val) {
        const s = String(val || '').trim();
        if (!s) return false;
        const upper = s.toUpperCase();
        if (upper === 'SCR' || upper === 'SCREENING') return true;
        if (/\bSCR\b/.test(upper)) return true;
        if (/^(?:EXT\s+FC\s+|CO\s+)?C\s*\d+\+?\s*(?:D\s*\d+)?$/i.test(s)) return true;
        if (/^V\s*\d+$/i.test(s) || /^VISITA\s*\d+$/i.test(s)) return true;
        if (/^(?:EOT|SFU\d*|EFF\s*FU|SFTY\s*FU|AD\s*RCVRY(?:\s*FU)?)$/i.test(s)) return true;
        return false;
    }
    let costsHeaderRow = -1;
    for (let r = 0; r < Math.min(grid.length, 20); r++) {
        const cycleCount = grid[r].filter(v => _isCycleHeader(v)).length;
        if (cycleCount >= 2) { costsHeaderRow = r; break; }
    }
    if (costsHeaderRow < 0) {
        for (let r = 0; r < Math.min(grid.length, 20); r++) {
            if (grid[r].some(v => _isCycleHeader(v))) { costsHeaderRow = r; break; }
        }
    }
    if (costsHeaderRow < 0) return [];
    let codeCol = -1, procedureCol = -1, qtyCol = -1, costCol = -1, dateCol = -1;
    for (let scanR = Math.max(0, costsHeaderRow - 1); scanR <= costsHeaderRow; scanR++) {
        for (let c = 0; c < grid[scanR].length; c++) {
            const hv = String(grid[scanR][c] || '').trim().toUpperCase();
            if (hv === 'CODE' && codeCol < 0) codeCol = c;
            else if (/^(PROCEDURE|NON\s*PROCEDURE|SITE\s*COST)$/i.test(hv) && procedureCol < 0) procedureCol = c;
            else if (hv === 'QTY' && qtyCol < 0) qtyCol = c;
            else if (/^(COST|COSTO|UNIT\s*COST|UNIT\s*PRICE|PRICE|PRECIO|RATE|AMOUNT)$/i.test(hv) && costCol < 0) costCol = c;
            else if (/^(DATE|FECHA)$/i.test(hv) && dateCol < 0) dateCol = c;
        }
    }
    const cycleStartCol = grid[costsHeaderRow].findIndex(v => _isCycleHeader(v));
    const roleCol = codeCol >= 0 ? codeCol + 1 : 2;
    const catCol = procedureCol >= 0 ? procedureCol : Math.max(0, cycleStartCol - 2);
    const siteCosts = [];
    for (let r = costsHeaderRow + 1; r < grid.length; r++) {
        const typeVal = String(grid[r][0] || '').trim().toUpperCase();
        const code = codeCol >= 0 ? String(grid[r][codeCol] || '').trim() : '';
        const role = roleCol >= 0 && roleCol < grid[r].length ? String(grid[r][roleCol] || '').trim() : '';
        const procedure = catCol >= 0 && catCol < grid[r].length ? String(grid[r][catCol] || '').trim() : '';
        const qtyVal = qtyCol >= 0 ? grid[r][qtyCol] : null;
        const unitCost = costCol >= 0 ? (_parseBudgetNumeric(grid[r][costCol]) || 0) : 0;
        if (!code && !procedure && !role && !typeVal) continue;
        const combinedLabel = (procedure + ' ' + code + ' ' + typeVal).toLowerCase();
        if (/\btotal\b/.test(combinedLabel) || /\bsub\s*total\b/.test(combinedLabel)) continue;
        const isSiteCost = typeVal === 'SITE COST' || typeVal === 'SITE_COST' || typeVal === 'SITECOST';
        if (!isSiteCost) continue;
        const qty = typeof qtyVal === 'number' ? qtyVal : parseFloat(String(qtyVal || '0').replace(/[^0-9.\-]/g, '')) || 0;
        let dateStr = '';
        if (dateCol >= 0 && dateCol < grid[r].length) {
            const dv = grid[r][dateCol];
            if (dv instanceof Date) {
                const dd = String(dv.getDate()).padStart(2, '0');
                const mm = String(dv.getMonth() + 1).padStart(2, '0');
                const yyyy = dv.getFullYear();
                dateStr = `${dd}/${mm}/${yyyy}`;
            } else if (dv != null && dv !== '') {
                dateStr = String(dv).trim();
            }
        }
        siteCosts.push({ code, role: role || null, procedure, qty, unitCost, date: dateStr });
    }
    return siteCosts;
}

function _budgetNeedsSiteCostHydration(d) {
    if (!(d && d.filename)) return false;
    if (!Array.isArray(d.siteCosts) || !d.siteCosts.length) return true;
    return d.siteCosts.some(sc => (sc && sc.procedure) && !(Number(sc.unitCost) > 0));
}

function _ensureBudgetSiteCostsHydrated(studyName) {
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    if (!_budgetNeedsSiteCostHydration(d)) return;
    if (_budgetSiteCostHydrationPromises[studyName]) return;
    _budgetSiteCostHydrationPromises[studyName] = (async () => {
        try {
            // Try stored filename first
            let resp = await fetch(`data/budget/${encodeURIComponent(d.filename)}`, { cache: 'no-store' });
            // If stored filename fails, find the correct file from server listing
            if (!resp.ok) {
                const listResp = await fetch(`/api/list-budget`);
                if (listResp.ok) {
                    const listData = await listResp.json();
                    if (listData.ok && Array.isArray(listData.files)) {
                        const normStudy = _normStudy(studyName);
                        const match = listData.files.find(f => _normStudy(f.replace(/\.[^.]+$/, '')).includes(normStudy.replace(/MK/g, '')));
                        if (match) {
                            resp = await fetch(`data/budget/${encodeURIComponent(match)}`, { cache: 'no-store' });
                            if (resp.ok) {
                                d.filename = match;
                                _saveBudgetsToStorage();
                            }
                        }
                    }
                }
            }
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const ab = await resp.arrayBuffer();
            const wb = XLSX.read(new Uint8Array(ab), { type: 'array', cellDates: true });
            const siteCosts = _extractBudgetSiteCostsFromWorkbook(wb);
            if (siteCosts.length) {
                // Store in sharedSiteCosts so _syncBudgetStudyActiveArm picks them up on re-render
                d.sharedSiteCosts = siteCosts;
                // Also update the current arm's siteCosts
                if (d.selectedArmKey && d.arms && d.arms[d.selectedArmKey]) {
                    d.arms[d.selectedArmKey].siteCosts = siteCosts;
                }
                d.siteCosts = siteCosts;
                _saveBudgetsToStorage();
                if (_selectedPagoStudy === studyName && PAGO_SPONSOR_AUTH?.items?.length) {
                    _comparePagoSponsorWithContract();
                    renderPagoSponsorView();
                }
                if (_selectedBudgetStudy === studyName) renderBudgetView();
            }
        } catch (err) {
            console.warn('[Budget] Site cost hydration failed for', studyName, err);
        } finally {
            delete _budgetSiteCostHydrationPromises[studyName];
        }
    })();
}

function _computeBudgetPxQBreakdown(d, facturadoPerCycle) {
    const facturados = Array.isArray(facturadoPerCycle)
        ? facturadoPerCycle
        : ((d && Array.isArray(d.cycles)) ? d.cycles.map(() => 0) : []);
    const rawBasePerCycle = facturados.map((qty, ci) => {
        if (!(qty > 0) || !d) return 0;
        // Occurrence mode: d.roles already contains SUMPRODUCT (occ × cost) per role per cycle
        if (d.occurrenceMode && Array.isArray(d.roles) && d.roles.length) {
            return d.roles.reduce((sum, r) => sum + (r.values[ci] || 0), 0) * qty;
        }
        if (!Array.isArray(d.costs)) return 0;
        return d.costs.reduce((sum, row) => {
            const pxqBase = _getBudgetRowCycleIncome(row, ci);
            return sum + (pxqBase > 0 ? pxqBase * qty : 0);
        }, 0);
    });
    // Round base and total consistently from the raw (unrounded) value to avoid cascade rounding errors
    const basePerCycle = rawBasePerCycle.map(v => Math.round(v));
    // Total per cycle = sponsor rounding; OVH absorbs any $1 diff vs base
    const totalPerCycle = rawBasePerCycle.map(value => Math.round(value * 1.2));
    const ovhPerCycle = totalPerCycle.map((t, i) => t - basePerCycle[i]);
    const baseTotal = basePerCycle.reduce((sum, value) => sum + value, 0);
    const ovhTotal = ovhPerCycle.reduce((sum, value) => sum + value, 0);
    const grandTotal = baseTotal + ovhTotal;
    return { basePerCycle, ovhPerCycle, totalPerCycle, baseTotal, ovhTotal, grandTotal };
}

function _buildBudgetFileRegistry() {
    const registry = {};
    Object.keys(BUDGETS_BY_STUDY || {}).forEach(studyName => {
        const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]);
        if (!d) return;
        const armFiles = {};
        (d.armOrder || []).forEach(key => {
            const arm = d.arms?.[key];
            if (!arm) return;
            armFiles[key] = {
                filename: String(arm.filename || '').trim(),
                label: String(arm.label || _getBudgetArmDisplayName(key)).trim(),
                sheet: String(arm.sheet || '').trim(),
                currency: _normalizeCurrency(arm.currency, ''),
                pricingMode: _normalizeBudgetPricingMode(arm.pricingMode, ''),
            };
        });
        const hasAnyFile = Object.values(armFiles).some(item => item.filename) || String(d.filename || '').trim();
        if (!hasAnyFile) return;
        registry[studyName] = {
            filename: String(d.filename || '').trim(),
            selectedArmKey: String(d.selectedArmKey || '').trim(),
            armOrder: Array.isArray(d.armOrder) ? [...d.armOrder] : Object.keys(armFiles),
            armFiles,
        };
    });
    return registry;
}

function _mergeBudgetFileRegistry(registry) {
    if (!registry || typeof registry !== 'object') return;
    Object.entries(registry).forEach(([studyName, meta]) => {
        if (!meta || typeof meta !== 'object') return;
        const existing = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName] || {
            arms: {},
            armOrder: [],
            selectedArmKey: '',
            patientArmAssignments: {},
            sharedSiteCosts: [],
        });
        const armFiles = meta.armFiles && typeof meta.armFiles === 'object' ? meta.armFiles : {};
        const armOrder = Array.isArray(meta.armOrder) && meta.armOrder.length
            ? meta.armOrder
            : Object.keys(armFiles);

        armOrder.forEach(key => {
            const armMeta = armFiles[key] || {};
            if (!existing.arms[key]) {
                existing.arms[key] = {
                    key,
                    label: armMeta.label || _getBudgetArmDisplayName(key),
                    filename: armMeta.filename || '',
                    sheet: armMeta.sheet || '',
                    currency: _normalizeCurrency(armMeta.currency, ''),
                    pricingMode: _normalizeBudgetPricingMode(armMeta.pricingMode, ''),
                    cycles: [],
                    costs: [],
                    totals: [],
                    roles: [],
                    roleTotals: [],
                    siteCosts: Array.isArray(existing.sharedSiteCosts) ? existing.sharedSiteCosts : [],
                    _facturado: {},
                    _prevPatients: [],
                };
            } else {
                if (!existing.arms[key].filename && armMeta.filename) existing.arms[key].filename = armMeta.filename;
                if (!existing.arms[key].sheet && armMeta.sheet) existing.arms[key].sheet = armMeta.sheet;
                if (!existing.arms[key].label && armMeta.label) existing.arms[key].label = armMeta.label;
                if (!existing.arms[key].currency && armMeta.currency) existing.arms[key].currency = _normalizeCurrency(armMeta.currency, '');
                if (!existing.arms[key].pricingMode && armMeta.pricingMode) existing.arms[key].pricingMode = _normalizeBudgetPricingMode(armMeta.pricingMode, '');
            }
            if (!existing.armOrder.includes(key)) existing.armOrder.push(key);
        });

        if (!existing.filename && meta.filename) existing.filename = meta.filename;
        if ((!existing.selectedArmKey || !existing.arms[existing.selectedArmKey]) && meta.selectedArmKey && existing.arms[meta.selectedArmKey]) {
            existing.selectedArmKey = meta.selectedArmKey;
        }

        BUDGETS_BY_STUDY[studyName] = existing;
        _ensureBudgetStudyShape(existing);
    });
}

function _loadBudgetsFromStorage() {
    try {
        const raw = localStorage.getItem(_BUDGETS_STORAGE_KEY);
        if (raw) BUDGETS_BY_STUDY = JSON.parse(raw);
        const fileRegistryRaw = localStorage.getItem(_BUDGETS_FILE_REGISTRY_KEY);
        if (fileRegistryRaw) _mergeBudgetFileRegistry(JSON.parse(fileRegistryRaw));
        // Migrate old single-study budget
        const old = localStorage.getItem('clinical_budget_data');
        if (old && Object.keys(BUDGETS_BY_STUDY).length === 0) {
            const d = JSON.parse(old);
            BUDGETS_BY_STUDY['(Sin Estudio)'] = d;
            _saveBudgetsToStorage();
            localStorage.removeItem('clinical_budget_data');
        }
        Object.keys(BUDGETS_BY_STUDY).forEach(key => _ensureBudgetStudyShape(BUDGETS_BY_STUDY[key]));
    } catch(e) { console.warn('Budget load error:', e); }
}

function _saveBudgetsToStorage() {
    Object.keys(BUDGETS_BY_STUDY).forEach(key => _ensureBudgetStudyShape(BUDGETS_BY_STUDY[key]));
    _safeLocalStorageSet(_BUDGETS_STORAGE_KEY, BUDGETS_BY_STUDY, 'los budgets cargados');
    _safeLocalStorageSet(_BUDGETS_FILE_REGISTRY_KEY, _buildBudgetFileRegistry(), 'los archivos budget cargados');
}

function _populateBudgetStudySelector() {
    const sel = document.getElementById('budget-study-select');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">— Seleccionar estudio —</option>';
    if (DATA.studies && DATA.studies.length) {
        DATA.studies.forEach(s => {
            const has = !!BUDGETS_BY_STUDY[s.name];
            const opt = document.createElement('option');
            opt.value = s.name;
            opt.textContent = s.name + (has ? ' ✓' : '');
            sel.appendChild(opt);
        });
    }
    // Add orphans (migrated budgets not matching a study)
    Object.keys(BUDGETS_BY_STUDY).forEach(k => {
        if (!(DATA.studies || []).some(s => s.name === k)) {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = k + ' ✓';
            sel.appendChild(opt);
        }
    });
    if (prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
    else if (_selectedBudgetStudy) sel.value = _selectedBudgetStudy;
    _selectedBudgetStudy = sel.value;
}

function _onBudgetStudyChange() {
    const sel = document.getElementById('budget-study-select');
    _selectedBudgetStudy = sel ? sel.value : '';
    renderBudgetView();
}

function _renderBudgetStudyCards() {
    const container = document.getElementById('budget-study-cards');
    if (!container) return;
    const studyNames = (DATA.studies || []).map(s => s.name);
    Object.keys(BUDGETS_BY_STUDY).forEach(k => { if (!studyNames.includes(k)) studyNames.push(k); });
    const names = studyNames;
    if (!names.length) { container.innerHTML = ''; return; }
    const fmt = n => {
        if (n == null || isNaN(n)) return '$0';
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };
    const withPrest = _getStudiesWithPrestaciones();
    const primary = names.filter(n => withPrest.has(n));
    const secondary = names.filter(n => !withPrest.has(n));
    const showAll = _showAllStudios.budget;
    const visible = showAll ? names : primary;

    function _buildBudgetCard(name) {
        const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[name]);
        const isActive = name === _selectedBudgetStudy;
        const study = (DATA.studies || []).find(s => s.name === name);
        const color = study ? study.color : '#3b82f6';
        const esc = name.replace(/'/g, "\\'");
        const budgetBase = d ? _getBudgetPlannedTotal(d) : 0;
        const contract = SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(name));
        const isMK = /^MK/i.test(_normStudy(name));
        const ohPct = contract && contract.overheadPct ? contract.overheadPct : (isMK ? 20 : 0);
        const scrTotal = ohPct > 0 ? Math.round(budgetBase * (1 + ohPct / 100)) : budgetBase;
        const armCount = d ? (_getBudgetArmOptions(d).length || 1) : 0;
        const ohBadge = ohPct > 0 ? `<span style="font-size:9px;color:#60a5fa;opacity:0.8;">+${Math.round(ohPct)}% OH</span>` : '';
        const fmtPlain = n => { const abs = Math.abs(Math.round(n)); return (n < 0 ? '-' : '') + abs.toLocaleString('es-CL'); };
        const line2 = d
            ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 12px;font-size:11px;color:var(--text-muted);line-height:1.25;">
                    <span>${d.cycles ? d.cycles.length : 0}<br>ciclos</span>
                    <span>${armCount}<br>rama${armCount === 1 ? '' : 's'}</span>
                    <span>${getStudyPatients(name).length}<br>pac.</span>
                    <span style="grid-column:span 3;font-weight:700;color:var(--text-primary);display:flex;align-items:baseline;gap:6px;">${fmtPlain(scrTotal)} <span style="font-weight:400;font-size:10px;color:var(--text-muted);">${d.currency || 'CLP'}</span> ${ohBadge}</span>
                </div>`
            : '<div style="font-size:11px;color:var(--text-muted);">Sin budget</div>';
        let actions = '';
        if (isActive) {
            actions += `<div style="display:flex;gap:4px;" onclick="event.stopPropagation()">`;
            if (d) {
                actions += `<button onclick="_downloadBudgetForStudy('${esc}')" title="Descargar budget cargado" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(34,197,94,0.15);color:#22c55e;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-download"></i></button>`;
            }
            actions += `<button onclick="_triggerBudgetUpload('${esc}')" title="Subir budget" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(59,130,246,0.15);color:#3b82f6;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-upload"></i></button>`;
            if (d) {
                actions += `<button onclick="_clearBudgetForStudy('${esc}')" title="Eliminar budget" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(239,68,68,0.15);color:#ef4444;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-trash-alt"></i></button>`;
            }
            actions += `</div>`;
        } else if (d) {
            actions += `<div onclick="event.stopPropagation()"><button onclick="_downloadBudgetForStudy('${esc}')" title="Descargar budget cargado" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(34,197,94,0.12);color:#22c55e;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-download"></i></button></div>`;
        }
        return `<div class="card" style="padding:14px;cursor:pointer;border:2px solid ${isActive ? color : 'transparent'};transition:border-color 0.2s;min-height:72px;" onclick="_selectBudgetStudy('${esc}')">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>
                    <span style="font-size:12px;font-weight:600;">${name}</span>
                </div>
                ${actions}
            </div>
            ${line2}
        </div>`;
    }

    let html = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">';
    visible.forEach(name => { html += _buildBudgetCard(name); });
    html += '</div>';
    if (secondary.length > 0) {
        html += `<div style="text-align:center;margin-top:10px;"><button onclick="_showAllStudios.budget=!_showAllStudios.budget;_renderBudgetStudyCards();" style="font-size:11px;padding:5px 16px;border-radius:8px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-muted);cursor:pointer;transition:background 0.15s;"><i class="fas ${showAll ? 'fa-chevron-up' : 'fa-chevron-down'}" style="margin-right:4px;"></i>${showAll ? 'Ver menos' : 'Ver más (' + secondary.length + ')'}</button></div>`;
    }
    container.innerHTML = html;
}

function _triggerBudgetUpload(studyName) {
    if (!studyName) { alert('Selecciona un estudio primero.'); return; }
    _selectedBudgetStudy = studyName;
    const sel = document.getElementById('budget-study-select');
    if (sel) sel.value = studyName;
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.xlsx,.xls'; inp.style.display = 'none';
    inp.onchange = function(ev) { handleBudgetUpload(ev); document.body.removeChild(inp); };
    document.body.appendChild(inp);
    inp.click();
}

function _getBudgetDownloadCandidates(studyName) {
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    if (!d) return [];
    const files = [];
    const pushFile = file => {
        const value = String(file || '').trim();
        if (value && !files.includes(value)) files.push(value);
    };
    if (d.selectedArmKey && d.arms?.[d.selectedArmKey]) pushFile(d.arms[d.selectedArmKey].filename);
    pushFile(d.filename);
    (d.armOrder || []).forEach(key => pushFile(d.arms?.[key]?.filename));
    return files;
}

async function _downloadBudgetTemplate() {
    try {
        const resp = await fetch(`data/budget/${encodeURIComponent(BUDGET_TEMPLATE_SOURCE_FILE)}`, { cache: 'no-store' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Plantilla_Budget.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showUpdateMessage('Plantilla de budget descargada');
    } catch(err) {
        console.error('No se pudo descargar la plantilla de budget:', err);
        alert(`No se pudo descargar la plantilla base (${BUDGET_TEMPLATE_SOURCE_FILE}).`);
    }
}

function _downloadSiteCostsTemplate() {
    if (typeof XLSX === 'undefined') { alert('SheetJS no disponible'); return; }

    const cycles = ['SCR', 'C 1', 'C 2', 'C 3', 'C 4', 'C 5', 'C 6', 'EOT', 'SFU'];
    const headers = ['CODE', 'ROLE', 'PROCEDURE', 'QTY', 'COST', 'DATE', ...cycles];
    const blank = () => cycles.map(() => '');

    const dataRows = [
        headers,
        ['SITE COST', '', 'Tasa Comité de Ética / IRB',            1, 0, '', ...blank()],
        ['SITE COST', '', 'Costo Farmacia del Sitio',              1, 0, '', ...blank()],
        ['SITE COST', '', 'Mantenimiento Infraestructura Clínica', 1, 0, '', ...blank()],
        ['SITE COST', '', 'Archivo y Documentación',               1, 0, '', ...blank()],
        ['SITE COST', '', 'Capacitación / Entrenamiento',          1, 0, '', ...blank()],
        ['SITE COST', '', 'Costos Regulatorios / ISP',             1, 0, '', ...blank()],
        ['SITE COST', '', 'Seguro / Cobertura Médica',             1, 0, '', ...blank()],
        ['SITE COST', '', 'Gestión de Datos / EDC',                1, 0, '', ...blank()],
        ['', '', '', '', '', '', ...blank()],
        ['', '', 'TOTAL', '', '', '', ...blank()],
    ];

    const ws = XLSX.utils.aoa_to_sheet(dataRows);
    ws['!cols'] = [
        { wch: 12 }, // CODE
        { wch: 8  }, // ROLE
        { wch: 42 }, // PROCEDURE
        { wch: 5  }, // QTY
        { wch: 14 }, // COST
        { wch: 12 }, // DATE
        ...cycles.map(() => ({ wch: 10 })),
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'COSTS');
    XLSX.writeFile(wb, 'Plantilla_SiteCosts.xlsx');
    showUpdateMessage('Plantilla de Site Costs descargada');
}

async function _downloadBudgetForStudy(studyName) {
    if (!studyName) return;
    let fileName = _getBudgetDownloadCandidates(studyName)[0] || '';

    if (!fileName) {
        try {
            const listResp = await fetch('/api/list-budget', { cache: 'no-store' });
            if (listResp.ok) {
                const listData = await listResp.json();
                if (listData.ok && Array.isArray(listData.files)) {
                    const normStudy = _normStudy(studyName).replace(/MK/g, '');
                    const match = listData.files.find(file => _normStudy(file.replace(/\.[^.]+$/, '')).includes(normStudy));
                    if (match) fileName = match;
                }
            }
        } catch (err) {
            console.warn('[Budget] Download listing failed for', studyName, err);
        }
    }

    if (!fileName) {
        alert('No se encontró un budget cargado para descargar en este estudio.');
        return;
    }

    const link = document.createElement('a');
    link.href = `data/budget/${encodeURIComponent(fileName)}`;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

async function _clearBudgetForStudy(studyName) {
    if (!studyName || !BUDGETS_BY_STUDY[studyName]) return;
    const ok = await _customConfirm('¿Eliminar budget de <strong>' + studyName + '</strong>?', { title: 'Eliminar Budget', accent: '#ef4444' });
    if (!ok) return;
    delete BUDGETS_BY_STUDY[studyName];
    _saveBudgetsToStorage();
    renderBudgetView();
}

function _selectBudgetStudy(name) {
    if (_selectedBudgetStudy === name) {
        _selectedBudgetStudy = '';
    } else {
        _selectedBudgetStudy = name;
    }
    const sel = document.getElementById('budget-study-select');
    if (sel) sel.value = _selectedBudgetStudy;
    _renderBudgetStudyCards();
    renderBudgetView();
}

// Helper: returns set of study names that have prestaciones in current year range
function _getStudiesWithPrestaciones() {
    const set = new Set();
    (DATA.studies || []).forEach(s => {
        const prest = (s.prestaciones || []).filter(isInYearRange);
        if (prest.length > 0) set.add(s.name);
    });
    return set;
}

// Shared state for "Ver Más" toggles per section
let _showAllStudios = { contrato: false, budget: false, pago: false };

function _renderContratoStudyCards() {
    const container = document.getElementById('contrato-study-cards');
    if (!container) return;
    const studyNames = (DATA.studies || []).map(s => s.name);
    // Also include protocols from loaded contracts that are not in the study list
    SITE_COST_CONTRACTS.forEach(c => { if (!studyNames.includes(c.protocol)) studyNames.push(c.protocol); });
    const names = studyNames;
    if (!names.length) { container.innerHTML = ''; return; }
    const fmt = n => {
        if (n == null || isNaN(n)) return '$0';
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };
    const withPrest = _getStudiesWithPrestaciones();
    const primary = names.filter(n => withPrest.has(n));
    const secondary = names.filter(n => !withPrest.has(n));
    const showAll = _showAllStudios.contrato;
    const visible = showAll ? names : primary;

    function _buildContratoCard(name) {
        const contract = SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(name));
        const isActive = _normStudy(name) === _normStudy(_selectedContratoStudy);
        const study = (DATA.studies || []).find(s => s.name === name);
        const color = study ? study.color : '#a855f7';
        const esc = name.replace(/'/g, "\\'");
        const fmtPlain = n => { const abs = Math.abs(Math.round(n)); return (n < 0 ? '-' : '') + abs.toLocaleString('es-CL'); };
        const line2 = contract
            ? (() => {
                const isMK = name.toUpperCase().startsWith('MK');
                let ohPct = contract.overheadPct || 0;
                if (isMK && ohPct === 0) ohPct = 20;
                const displayTotal = contract.totalContract * (1 + ohPct / 100);
                const ohBadge = ohPct > 0 ? `<span style="font-size:9px;color:#60a5fa;opacity:0.8;">+${ohPct}% OH</span>` : '';
                return `<div style="display:flex;gap:16px;font-size:11px;color:var(--text-muted);align-items:baseline;">
                    <span>${contract.items ? contract.items.length : 0} ítems</span>
                    <span style="font-weight:600;color:var(--text-primary);">${fmtPlain(displayTotal)}</span>
                    <span>${contract.currency || 'CLP'}</span>
                    ${ohBadge}
                </div>
                <div style="font-size:10px;color:var(--text-muted);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${contract.sponsor || ''}</div>`;
              })()
            : '<div style="font-size:11px;color:var(--text-muted);">Sin contrato</div>';
        let actions = '';
        if (isActive) {
            actions += `<div style="display:flex;gap:4px;" onclick="event.stopPropagation()">`;
            actions += `<button onclick="_downloadContratoTemplate('${esc}')" title="Descargar plantilla" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(59,130,246,0.15);color:#60a5fa;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-download"></i></button>`;
            actions += `<button onclick="_triggerContratoUpload('${esc}')" title="Subir contrato" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(168,85,247,0.15);color:#a855f7;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-upload"></i></button>`;
            if (contract) {
                actions += `<button onclick="_clearContratoForStudy('${esc}')" title="Eliminar contrato" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(239,68,68,0.15);color:#ef4444;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-trash-alt"></i></button>`;
            }
            actions += `</div>`;
        }
        return `<div class="card" style="padding:14px;cursor:pointer;border:2px solid ${isActive ? color : 'transparent'};transition:border-color 0.2s;min-height:72px;" onclick="_selectContratoStudy('${esc}')">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>
                    <span style="font-size:12px;font-weight:600;">${name}</span>
                </div>
                ${actions}
            </div>
            ${line2}
        </div>`;
    }

    let html = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">';
    visible.forEach(name => { html += _buildContratoCard(name); });
    html += '</div>';
    if (secondary.length > 0) {
        html += `<div style="text-align:center;margin-top:10px;"><button onclick="_showAllStudios.contrato=!_showAllStudios.contrato;_renderContratoStudyCards();" style="font-size:11px;padding:5px 16px;border-radius:8px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-muted);cursor:pointer;transition:background 0.15s;"><i class="fas ${showAll ? 'fa-chevron-up' : 'fa-chevron-down'}" style="margin-right:4px;"></i>${showAll ? 'Ver menos' : 'Ver más (' + secondary.length + ')'}</button></div>`;
    }
    container.innerHTML = html;
}

function _selectContratoStudy(name) {
    if (_normStudy(_selectedContratoStudy) === _normStudy(name)) {
        _selectedContratoStudy = '';
    } else {
        _selectedContratoStudy = name;
    }
    _renderContratoStudyCards();
    renderSiteCostView();
}

function _triggerContratoUpload(studyName) {
    if (!studyName) return;
    _selectedContratoStudy = studyName;
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.xlsx,.xls'; inp.multiple = true; inp.style.display = 'none';
    inp.onchange = function(ev) { handleContractUpload(ev); document.body.removeChild(inp); };
    document.body.appendChild(inp);
    inp.click();
}

function _contractTemplateDownloadName(studyName) {
    const base = String(studyName || 'Contrato').trim() || 'Contrato';
    const safe = base.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ');
    return `${safe}_plantilla_contrato.xlsx`;
}

async function _downloadContratoTemplate(studyName) {
    if (!studyName) { alert('Selecciona un estudio primero.'); return; }
    try {
        const resp = await fetch(`data/contratos/${encodeURIComponent(CONTRACT_TEMPLATE_SOURCE_FILE)}`, { cache: 'no-store' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = _contractTemplateDownloadName(studyName);
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showUpdateMessage(`Plantilla descargada para ${studyName}`);
    } catch (err) {
        console.error('No se pudo descargar la plantilla de contrato:', err);
        alert(`No se pudo descargar la plantilla base (${CONTRACT_TEMPLATE_SOURCE_FILE}).`);
    }
}

async function _clearContratoForStudy(studyName) {
    if (!studyName) return;
    const ok = await _customConfirm('¿Eliminar contrato de <strong>' + studyName + '</strong>?', { title: 'Eliminar Contrato', accent: '#ef4444' });
    if (!ok) return;
    const idx = SITE_COST_CONTRACTS.findIndex(c => _normStudy(c.protocol) === _normStudy(studyName));
    if (idx >= 0) SITE_COST_CONTRACTS.splice(idx, 1);
    document.getElementById('site-cost-file-status').textContent = `${SITE_COST_CONTRACTS.length} protocolo(s) con contrato cargados`;
    document.getElementById('site-cost-contracts-count').textContent = SITE_COST_CONTRACTS.length;
    _renderContratoStudyCards();
    renderSiteCostView();
}

function _renderPagoStudyCards() {
    const container = document.getElementById('ps-study-cards');
    if (!container) return;
    // Use ALL active studies, not just budget ones
    const studyNames = (DATA.studies || []).map(s => s.name);
    // Also include orphan studies that have auth data but aren't in DATA.studies
    Object.keys(PAGO_AUTH_BY_STUDY).forEach(k => { if (!studyNames.includes(k)) studyNames.push(k); });
    Object.keys(BUDGETS_BY_STUDY).forEach(k => { if (!studyNames.includes(k)) studyNames.push(k); });
    const names = studyNames;
    if (!names.length) { container.innerHTML = ''; return; }
    // If selected study no longer exists, clear selection
    if (_selectedPagoStudy && !names.includes(_selectedPagoStudy)) {
        _selectedPagoStudy = '';
    }
    const fmt = n => {
        if (n == null || isNaN(n)) return '$0';
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };

    const withPrest = _getStudiesWithPrestaciones();
    const primary = names.filter(n => withPrest.has(n));
    const secondary = names.filter(n => !withPrest.has(n));
    const showAll = _showAllStudios.pago;
    const visible = showAll ? names : primary;

    function _buildPagoCard(name) {
        const isActive = name === _selectedPagoStudy;
        const study = (DATA.studies || []).find(s => s.name === name);
        const color = study ? study.color : '#a855f7';
        const esc = name.replace(/'/g, "\\'");
        const histCount = _getAuthHistory(name).length;
        const histBadge = histCount > 0 ? `<span style="font-size:9px;background:rgba(34,197,94,0.18);color:#22c55e;padding:1px 6px;border-radius:8px;font-weight:600;">${histCount}</span>` : '';
        let actions = '';
        if (isActive) {
            actions = `<div style="display:flex;gap:4px;" onclick="event.stopPropagation()">`;
            actions += `<button onclick="_triggerPagoAuthUpload('${esc}')" title="Subir autorización" style="width:24px;height:24px;border-radius:6px;border:none;background:rgba(34,197,94,0.15);color:#22c55e;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-upload"></i></button>`;
            actions += `</div>`;
        }
        return `<div class="card" style="padding:14px;cursor:pointer;border:2px solid ${isActive ? color : 'transparent'};transition:border-color 0.2s;min-height:72px;" onclick="_selectPagoStudy('${esc}')">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>
                    <span style="font-size:12px;font-weight:600;">${name}</span>
                    ${histBadge}
                </div>
                ${actions}
            </div>
        </div>`;
    }

    let html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;">';
    visible.forEach(name => { html += _buildPagoCard(name); });
    html += '</div>';
    if (secondary.length > 0) {
        html += `<div style="text-align:center;margin-top:10px;"><button onclick="_showAllStudios.pago=!_showAllStudios.pago;_renderPagoStudyCards();" style="font-size:11px;padding:5px 16px;border-radius:8px;border:1px solid var(--border);background:var(--bg-secondary);color:var(--text-muted);cursor:pointer;transition:background 0.15s;"><i class="fas ${showAll ? 'fa-chevron-up' : 'fa-chevron-down'}" style="margin-right:4px;"></i>${showAll ? 'Ver menos' : 'Ver más (' + secondary.length + ')'}</button></div>`;
    }
    container.innerHTML = html;
}

function _selectPagoStudy(name) {
    // Toggle: deselect if clicking the same card
    if (_selectedPagoStudy === name) {
        _selectedPagoStudy = '';
    } else {
        _selectedPagoStudy = name;
    }
    // Sync dropdown
    const sel = document.getElementById('pago-study-select');
    if (sel) sel.value = _selectedPagoStudy;
    _renderPagoStudyCards();
    renderPagoSponsorView();
    _renderAuthHistory();
    // Load server auth files for this study
    if (_selectedPagoStudy) _loadAuthFilesFromServer(_selectedPagoStudy);
    const statusEl = document.getElementById('ps-file-status');
    const auth = _getPagoAuth();
    if (auth && auth.filename) {
        // keep static subtitle
    } else {
        // keep static subtitle
    }
}

function _triggerPagoAuthUpload(studyName) {
    if (!studyName) return;
    _selectedPagoStudy = studyName;
    const sel = document.getElementById('pago-study-select');
    if (sel) sel.value = studyName;
    _renderPagoStudyCards();

    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.xlsx,.xls,.csv,.pdf';
    inp.style.display = 'none';
    inp.onchange = function(ev) {
        const f = ev.target.files && ev.target.files[0] ? ev.target.files[0] : null;
        if (f) _processAuthFile(f);
        document.body.removeChild(inp);
    };
    document.body.appendChild(inp);
    inp.click();
}

function _populatePagoStudySelector() {
    // No-op: dropdown removed, study selection is via cards/modal
}

function _onPagoStudyChange() {
    // No-op: dropdown removed
}

async function handleBudgetUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    console.log('[Budget] Upload triggered for study:', _selectedBudgetStudy, 'file:', file.name);
    if (!_selectedBudgetStudy) {
        alert('Selecciona un estudio antes de subir el budget.');
        event.target.value = '';
        return;
    }
    const currentBudget = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    const uploadMeta = await _openUploadOptionsModal({
        title: `Budget · ${_selectedBudgetStudy}`,
        fileLabel: file.name,
        defaultCurrency: _normalizeCurrency(currentBudget && currentBudget.currency, 'CLP') || 'CLP',
        defaultPricingMode: _normalizeBudgetPricingMode(currentBudget && currentBudget.pricingMode, 'auto') || 'auto',
        includePricingMode: true,
    });
    if (!uploadMeta) {
        event.target.value = '';
        return;
    }
    const statusEl = document.getElementById('budget-file-status');
    statusEl.textContent = 'Leyendo archivo...';
    showUpdateMessage('Leyendo budget...');

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const ab = new Uint8Array(e.target.result);
            const wb = XLSX.read(ab, { type: 'array', cellDates: true });
            console.log('[Budget] Sheets:', wb.SheetNames);

            const parsedArms = [];
            wb.SheetNames.forEach((_, idx) => {
                const parsed = _parseBudgetWorkbookSheet(wb, idx, file.name, uploadMeta);
                if (parsed && (parsed.cycles.length || parsed.costs.length || parsed.siteCosts.length)) {
                    parsedArms.push(parsed);
                }
            });

            if (!parsedArms.length) {
                statusEl.textContent = 'No se encontró ninguna hoja de budget con ciclos';
                showUpdateMessage('⚠️ No se encontró una hoja válida de budget en el archivo');
                return;
            }

            const existing = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy] || {
                arms: {},
                armOrder: [],
                selectedArmKey: '',
                patientArmAssignments: {},
                sharedSiteCosts: [],
            });

            parsedArms.forEach(parsedArm => {
                const prevArm = existing.arms[parsedArm.key] || {};
                existing.arms[parsedArm.key] = {
                    ...prevArm,
                    ...parsedArm,
                    currency: parsedArm.currency || prevArm.currency || uploadMeta.currency || 'CLP',
                    pricingMode: parsedArm.pricingMode || prevArm.pricingMode || uploadMeta.pricingMode || 'direct',
                    _facturado: prevArm._facturado && typeof prevArm._facturado === 'object' ? prevArm._facturado : (parsedArm._facturado || {}),
                    _prevPatients: Array.isArray(prevArm._prevPatients) ? prevArm._prevPatients : (parsedArm._prevPatients || []),
                };
                if (!existing.armOrder.includes(parsedArm.key)) existing.armOrder.push(parsedArm.key);
            });

            const sharedSiteCosts = parsedArms.find(item => item.siteCosts && item.siteCosts.length)?.siteCosts;
            if (sharedSiteCosts && sharedSiteCosts.length) existing.sharedSiteCosts = sharedSiteCosts;
            if (parsedArms.length === 1 || !existing.selectedArmKey || !existing.arms[existing.selectedArmKey]) {
                existing.selectedArmKey = parsedArms[0].key;
            }

            _syncBudgetStudyActiveArm(existing);
            BUDGETS_BY_STUDY[_selectedBudgetStudy] = existing;
            _saveBudgetsToStorage();

            const totalCycles = parsedArms.reduce((sum, arm) => sum + arm.cycles.length, 0);
            const totalCosts = parsedArms.reduce((sum, arm) => sum + arm.costs.length, 0);
            const armInfo = _getBudgetArmOptions(existing).map(option => option.label).join(', ');
            const scInfo = existing.sharedSiteCosts?.length ? `, ${existing.sharedSiteCosts.length} site costs` : '';
            statusEl.textContent = `${file.name} — ${parsedArms.length} rama(s): ${armInfo} — ${totalCycles} ciclos, ${totalCosts} procedimientos${scInfo} · ${existing.currency || uploadMeta.currency || 'CLP'} · ${_describeBudgetPricingMode(existing.pricingMode)}`;
            showUpdateMessage(`✅ Budget cargado: ${parsedArms.length} rama(s) para ${_selectedBudgetStudy} (${existing.currency || uploadMeta.currency || 'CLP'} · ${_describeBudgetPricingMode(existing.pricingMode)})`);
            console.log('[Budget] Parsed for', _selectedBudgetStudy, ':', existing);

            // Upload file to server with date-stamped name
            _uploadBudgetFileToServer(file, _selectedBudgetStudy);

            renderBudgetView();

        } catch(err) {
            statusEl.textContent = 'Error: ' + err.message;
            showUpdateMessage('❌ Error al procesar budget: ' + err.message);
            console.error('[Budget] Parse error:', err);
        }
    };
    reader.readAsArrayBuffer(file);
    event.target.value = '';
}

function _uploadBudgetFileToServer(file, studyName) {
    if (!file || !studyName) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('study', studyName);
    fetch('/api/upload-budget', { method: 'POST', body: formData })
        .then(r => r.json())
        .then(data => {
            if (data.ok) {
                console.log('[Budget] Saved to server as:', data.file);
                // Update stored filename to match server name (for hydration fetch)
                if (data.file && studyName && BUDGETS_BY_STUDY[studyName]) {
                    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]);
                    if (d && d.arms) {
                        Object.values(d.arms).forEach(arm => {
                            if (arm && arm.filename === file.name) arm.filename = data.file;
                        });
                    }
                    const activeArm = d?.arms?.[d.selectedArmKey];
                    if (activeArm && !activeArm.filename) activeArm.filename = data.file;
                    if (d) {
                        d.filename = data.file;
                        _syncBudgetStudyActiveArm(d);
                    }
                    _saveBudgetsToStorage();
                }
            } else {
                console.warn('[Budget] Server save failed:', data.error);
            }
        })
        .catch(err => console.error('[Budget] Upload error:', err));
}

function clearBudget() {
    if (!_selectedBudgetStudy) return;
    delete BUDGETS_BY_STUDY[_selectedBudgetStudy];
    _saveBudgetsToStorage();
    document.getElementById('budget-file-status').textContent = 'Selecciona un estudio y sube su budget (.xlsx)';
    renderBudgetView();
}

function renderBudgetView() {
    _populateBudgetStudySelector();
    _renderBudgetStudyCards();

    const d = _selectedBudgetStudy ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]) : null;
    const hasBudget = !!d;
    const hasSelection = !!_selectedBudgetStudy;

    // Empty card: shown when no study is selected (like Contrato section)
    document.getElementById('budget-empty').style.display = (!hasSelection) ? '' : 'none';

    // No-data card: shown when study selected but no budget
    const noDataEl = document.getElementById('budget-no-data');
    if (noDataEl) noDataEl.style.display = (hasSelection && !hasBudget) ? '' : 'none';

    const armSwitcher = document.getElementById('budget-arm-switcher');
    if (armSwitcher) armSwitcher.style.display = 'none';
    document.getElementById('budget-summary-cards').style.display = hasBudget ? '' : 'none';
    document.getElementById('budget-costs-wrapper').style.display = hasBudget ? '' : 'none';
    document.getElementById('budget-patients-wrapper').style.display = hasBudget ? '' : 'none';
    document.getElementById('budget-roles-wrapper').style.display = (hasBudget && d.costs.length) ? '' : 'none';
    document.getElementById('budget-sitecosts-wrapper').style.display = hasBudget ? '' : 'none';

    if (!hasBudget) return;

    // Trigger site cost hydration if needed (async, will re-render when done)
    _ensureBudgetSiteCostsHydrated(_selectedBudgetStudy);

    _syncBudgetStudyActiveArm(d);
    _renderBudgetArmSwitcher(d);

    // --- Build patients from base PACIENTE data (not from budget file) ---
    const studyPatients = _selectedBudgetStudy ? getStudyPatients(_selectedBudgetStudy) : [];
    const visiblePatients = _getBudgetVisiblePatients(d, studyPatients);
    d.patients = visiblePatients.map(p => {
        const patientKey = _getBudgetPatientKey(p);
        // Check if this patient already exists in d.patients (preserve facturado state)
        const existing = (d._prevPatients || []).find(ep => _getBudgetPatientKey(ep) === patientKey);
        return {
            name: p.nombre,
            id: p.screening || '',
            rut: p.rut || '',
            viaAdmin: p.viaAdmin || '',
            assignment: _getAssignedBudgetArm(d, p),
            values: existing ? existing.values : d.cycles.map(() => null)
        };
    });
    // Keep a reference for facturado state preservation across re-renders
    d._prevPatients = d.patients;

    const fmt = n => {
        if (n == null || isNaN(n)) return '—';
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };

    // Summary cards
    document.getElementById('budget-total-cycles').textContent = d.cycles.length;
    const _studyPatsAll = getStudyPatients(_selectedBudgetStudy);
    const _qtysForCard = _getBudgetPatientQtys(d, _selectedBudgetStudy);
    // Count patients assigned to the active arm only (if multi-arm)
    const _hasMultiArms = d.armOrder && d.armOrder.length > 1;
    const _armPatsActive = _hasMultiArms
        ? _studyPatsAll.filter(p => {
            const e = (p.estado || '').toLowerCase();
            if (/screen\s*fail/i.test(e) || /re[\s\-]*screen/i.test(e) || /fallecido/i.test(e)) return false;
            return _getAssignedBudgetArm(d, p) === d.selectedArmKey;
        })
        : _studyPatsAll.filter(p => {
            const e = (p.estado || '').toLowerCase();
            return !(/screen\s*fail/i.test(e) || /re[\s\-]*screen/i.test(e) || /fallecido/i.test(e));
        });
    const _enrolledCount = _armPatsActive.length;
    const _armLabel2 = _hasMultiArms ? _getBudgetArmDisplayName(d.selectedArmKey, d.sheet || d.filename || '') : '';
    const _patEl = document.getElementById('budget-total-patients');
    const _patLabel = document.getElementById('budget-patients-label');
    if (_qtysForCard.maxActive != null) {
        _patEl.textContent = _enrolledCount + ' / ' + _qtysForCard.maxActive;
        _patEl.style.color = _enrolledCount > _qtysForCard.maxActive ? '#ef4444' : 'var(--accent-blue)';
        const _armNote = _hasMultiArms ? ` (${_armLabel2})` : '';
        _patLabel.innerHTML = _enrolledCount > _qtysForCard.maxActive
            ? 'Pacientes' + _armNote + ' <span style="color:#ef4444;font-weight:600;">(excede negociado)</span>'
            : 'Pacientes' + _armNote + ' <span style="color:var(--text-muted);">(neg: ' + _qtysForCard.maxActive + ')</span>';
    } else {
        _patEl.textContent = _hasMultiArms ? _armPatsActive.length : _studyPatsAll.length;
        _patEl.style.color = 'var(--accent-blue)';
        _patLabel.textContent = _hasMultiArms ? 'Pacientes (' + _armLabel2 + ')' : 'Pacientes';
    }
    // Negotiated patients input
    const _negRow = document.getElementById('budget-negotiated-row');
    const _negInput = document.getElementById('budget-negotiated-input');
    const _negStatus = document.getElementById('budget-negotiated-status');
    const _negLabel = document.getElementById('budget-negotiated-label');
    if (_negRow && _negInput) {
        _negRow.style.display = '';
        _negInput.value = d.negotiatedPatients != null && d.negotiatedPatients > 0 ? d.negotiatedPatients : '';
        if (_negLabel) _negLabel.textContent = _hasMultiArms ? 'Neg. (' + _armLabel2 + '):' : 'Negociados:';
        if (_negStatus) {
            if (_qtysForCard.maxActive != null && _enrolledCount > _qtysForCard.maxActive) {
                _negStatus.innerHTML = '<span style="color:#ef4444;"><i class="fas fa-exclamation-triangle" style="margin-right:3px;"></i>Excede</span>';
            } else if (_qtysForCard.maxActive != null) {
                _negStatus.innerHTML = '<span style="color:#22c55e;"><i class="fas fa-check" style="margin-right:3px;"></i>OK</span>';
            } else {
                _negStatus.innerHTML = '<span style="color:var(--text-muted);font-style:italic;">sin l\u00edmite</span>';
            }
        }
    }
    // Amendment alert banner
    const _amendEl = document.getElementById('budget-amendment-alert');
    const _needsAmendment = _qtysForCard.maxActive != null && _enrolledCount > _qtysForCard.maxActive;
    if (_amendEl) {
        _amendEl.style.display = _needsAmendment ? '' : 'none';
        const _amendText = document.getElementById('budget-amendment-text');
        if (_amendText && _needsAmendment) {
            const _armMention = _hasMultiArms ? ` en la rama ${_armLabel2}` : '';
            _amendText.textContent = `Hay ${_enrolledCount} pacientes activos${_armMention} pero fue negociado por ${_qtysForCard.maxActive}. Se excede en ${_enrolledCount - _qtysForCard.maxActive} paciente(s). Se requiere generar una enmienda al presupuesto.`;
        }
    }
    document.getElementById('budget-total-categories').textContent = d.costs.length + (d.siteCosts ? d.siteCosts.length : 0);
    _renderBudgetPatientsCard(d, _selectedBudgetStudy);
    const budgetBase = _getBudgetPlannedTotal(d);
    const _bvContract = SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(_selectedBudgetStudy));
    const _bvIsMK = /^MK/i.test(_normStudy(_selectedBudgetStudy));
    const _bvOhPct = _bvContract && _bvContract.overheadPct ? _bvContract.overheadPct : (_bvIsMK ? 20 : 0);
    const budgetTotal = _bvOhPct > 0 ? Math.round(budgetBase * (1 + _bvOhPct / 100)) : budgetBase;
    document.getElementById('budget-total-scr').textContent = fmt(budgetTotal);

    // File status
    const scInfo = d.siteCosts && d.siteCosts.length ? `, ${d.siteCosts.length} site costs` : '';
    const armLabel = _getBudgetArmDisplayName(d.selectedArmKey, d.sheet || d.filename || '');
    document.getElementById('budget-file-status').textContent = `${armLabel} — ${d.cycles.length} ciclos, ${d.costs.length} procedimientos${scInfo}, ${d.patients.length} pacientes · ${d.currency || 'CLP'}`;

    _renderBudgetCostsTable(d);
    _renderBudgetPatientsTable(d);
    if (d.costs.length) _renderBudgetRolesTable(d);
    _renderBudgetSiteCostsTable(d);
    _initBudgetScrollSync();
}

let _budgetScrollSyncing = false;
function _initBudgetScrollSync() {
    const ids = ['budget-costs-scroll', 'budget-patients-scroll', 'budget-roles-scroll'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.onscroll = function() {
            if (_budgetScrollSyncing) return;
            _budgetScrollSyncing = true;
            const left = this.scrollLeft;
            ids.forEach(oid => {
                if (oid === id) return;
                const o = document.getElementById(oid);
                if (o) o.scrollLeft = left;
            });
            _budgetScrollSyncing = false;
        };
    });
}

function _renderBudgetCostsTable(d) {
    const thead = document.getElementById('budget-costs-thead');
    const tbody = document.getElementById('budget-costs-tbody');

    if (!window._budgetCostsExpanded) window._budgetCostsExpanded = new Set();

    const fmt = n => {
        if (n == null || isNaN(n) || n === 0) return '<span style="color:var(--text-muted);">—</span>';
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };

    // Header - clickable cycle headers
    let headerHtml = '<tr><th style="font-size:10px;padding:6px 8px;position:sticky;left:0;background:var(--bg-card);z-index:3;min-width:180px;width:180px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">ROL</th><th style="min-width:80px;width:80px;max-width:80px;">&nbsp;</th>';
    d.cycles.forEach((c, ci) => {
        headerHtml += '<th class="cycle-hdr" data-ci="' + ci + '" style="text-align:right;font-size:10px;padding:6px 8px;white-space:nowrap;width:80px;min-width:80px;">' + c + '</th>';
    });
    headerHtml += '</tr>';
    thead.innerHTML = headerHtml;
    const costsTableEl = document.getElementById('budget-costs-table');
    costsTableEl.style.tableLayout = 'fixed';
    costsTableEl.style.width = (180 + 80 + d.cycles.length * 80) + 'px';

    const roleColor = name => {
        const u = String(name || '').toUpperCase();
        if (/^PI/.test(u))      return '#eab308';
        if (/^SC/.test(u) || /^COORD/.test(u)) return '#f97316';
        if (/^LAB/.test(u))     return '#3b82f6';
        if (/^QTA/.test(u))     return '#ec4899';
        if (/^CARD/.test(u))    return '#7c3aed';
        if (/^BOX/.test(u))     return '#8b5cf6';
        if (/^FARM/.test(u))    return '#f97316';
        if (/^TRANSP/.test(u))  return '#14b8a6';
        if (/^QUI/.test(u))     return '#8b5cf6';
        if (/^OH/.test(u) || /^OVER/.test(u) || /^IMP/.test(u)) return '#4b5563';
        if (/^IMG/.test(u))     return '#0ea5e9';
        return 'var(--text-primary)';
    };

    // For occurrence-mode budgets: show roles (SUMPRODUCT) instead of individual procedures
    const useRoleView = Array.isArray(d.roles) && d.roles.length > 0;
    const displayRows = useRoleView
        ? d.roles.map(r => ({ category: r.role, role: r.role, values: r.values }))
        : d.costs;

    // Build per-role child items map for expand/collapse
    const costsByRole = new Map();
    if (useRoleView && Array.isArray(d.costs)) {
        d.costs.forEach(c => {
            const rk = String(c.role || '').trim() || 'OTHER';
            if (!costsByRole.has(rk)) costsByRole.set(rk, []);
            costsByRole.get(rk).push(c);
        });
    }

    let html = '';
    displayRows.forEach(row => {
        const color = roleColor(row.role || row.category);
        const label = String(row.category || '');
        const shortName = label.length > 50 ? label.substring(0, 47) + '...' : label;
        const children = useRoleView ? (costsByRole.get(label) || []) : [];
        const hasChildren = children.length > 0;
        const isOpen = window._budgetCostsExpanded.has(label);
        const expandIcon = hasChildren
            ? `<span class="bce-icon" style="display:inline-block;width:12px;font-size:9px;color:var(--text-muted);user-select:none;">${isOpen ? '▾' : '▸'}</span>`
            : `<span style="display:inline-block;width:12px;"></span>`;

        html += `<tr class="bce-role" data-role="${label.replace(/"/g, '&#34;')}" style="cursor:${hasChildren ? 'pointer' : 'default'};">
            <td style="font-size:10px;padding:5px 8px;font-weight:600;white-space:nowrap;position:sticky;left:0;background:var(--bg-card);z-index:1;min-width:180px;width:180px;max-width:180px;overflow:hidden;text-overflow:ellipsis;" title="${label.replace(/"/g, '&quot;')}">
                ${expandIcon}<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px;flex-shrink:0;vertical-align:middle;"></span>${shortName}
            </td>
            <td style="min-width:80px;width:80px;max-width:80px;">&nbsp;</td>
            ${row.values.map(v => `<td style="text-align:right;font-size:10px;padding:5px 8px;">${fmt(v)}</td>`).join('')}
        </tr>`;

        if (hasChildren) {
            children.forEach(item => {
                const iLabel = String(item.category || item.code || '');
                const iCode = item.code ? `<span style="color:var(--text-muted);margin-right:4px;">[${item.code}]</span>` : '';
                const iShort = iLabel.length > 42 ? iLabel.substring(0, 39) + '...' : iLabel;
                html += `<tr class="bce-child" data-role-parent="${label.replace(/"/g, '&#34;')}" style="display:${isOpen ? 'table-row' : 'none'};">
                    <td style="font-size:9px;padding:3px 8px 3px 30px;white-space:nowrap;position:sticky;left:0;background:rgba(255,255,255,0.03);z-index:1;min-width:180px;width:180px;max-width:180px;overflow:hidden;text-overflow:ellipsis;color:var(--text-muted);border-left:2px solid ${color}33;" title="${iLabel.replace(/"/g, '&quot;')}">
                        ${iCode}${iShort}
                    </td>
                    <td style="min-width:80px;width:80px;max-width:80px;background:rgba(255,255,255,0.03);">&nbsp;</td>
                    ${item.values.map(v => `<td style="text-align:right;font-size:9px;padding:3px 8px;color:var(--text-muted);background:rgba(255,255,255,0.03);">${fmt(v)}</td>`).join('')}
                </tr>`;
            });
        }
    });

    // Total row
    const totals = useRoleView
        ? (Array.isArray(d.roleTotals) && d.roleTotals.length ? d.roleTotals : d.cycles.map((_, ci) => d.roles.reduce((s, r) => s + (r.values[ci] || 0), 0)))
        : _getBudgetPlannedCycleTotals(d);
    if (totals.length) {
        html += `<tr style="border-top:2px solid var(--border);background:rgba(168,85,247,0.06);">
            <td style="font-size:10px;padding:6px 8px;font-weight:700;position:sticky;left:0;background:var(--bg-card);z-index:2;min-width:180px;width:180px;max-width:180px;white-space:nowrap;">Total</td>
            <td style="min-width:80px;width:80px;max-width:80px;background:rgba(168,85,247,0.06);">&nbsp;</td>
            ${totals.map(v => `<td style="text-align:right;font-size:10px;padding:6px 8px;font-weight:700;">${fmt(v)}</td>`).join('')}
        </tr>`;
    }

    tbody.innerHTML = html;

    // Double-click to expand/collapse role rows
    if (useRoleView) {
        tbody.querySelectorAll('tr.bce-role').forEach(tr => {
            tr.addEventListener('dblclick', function() {
                const key = this.dataset.role;
                if (window._budgetCostsExpanded.has(key)) {
                    window._budgetCostsExpanded.delete(key);
                } else {
                    window._budgetCostsExpanded.add(key);
                }
                _renderBudgetCostsTable(d);
            });
        });
    }
}

function _renderBudgetPatientsTable(d) {
    const thead = document.getElementById('budget-patients-thead');
    const tbody = document.getElementById('budget-patients-tbody');
    const actions = document.getElementById('budget-patients-actions');
    const inlineActions = document.getElementById('budget-patients-actions-inline');
    const armOptions = _getBudgetArmOptions(d);
    const hasMultipleArms = armOptions.length > 1;
    const activeArmLabel = _getBudgetArmDisplayName(d.selectedArmKey, d.sheet || d.filename || '');
    const _displayScreening = screening => _normalizeBudgetScreening(screening) || '';

    // Initialize facturado tracking if missing
    if (!d._facturado) d._facturado = {};

    const addButtonHtml = hasMultipleArms
        ? `<button type="button" onclick="_openBudgetAddPatientModal()" title="Agregar paciente a ${activeArmLabel}" style="width:26px;height:26px;border-radius:999px;border:1px solid rgba(59,130,246,0.45);background:rgba(59,130,246,0.14);color:#93c5fd;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:11px;vertical-align:middle;"><i class="fas fa-plus"></i></button>`
        : '';
    if (actions) actions.innerHTML = '';
    if (inlineActions) inlineActions.innerHTML = addButtonHtml;

    // 2 label cols (130px + 50px = 180px) to match costos/pxq label col width
    thead.innerHTML = `<tr>
        <th style="font-size:10px;padding:6px 8px;position:sticky;left:0;background:var(--bg-card);z-index:3;min-width:180px;width:180px;max-width:180px;">Paciente</th>
        <th style="font-size:10px;padding:6px 8px;min-width:80px;width:80px;max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-muted);">#Scr</th>
        ${d.cycles.map((c, ci) => `<th class="cycle-hdr" data-ci="${ci}" style="text-align:center;font-size:10px;padding:6px 8px;white-space:nowrap;width:80px;min-width:80px;">${c}</th>`).join('')}
    </tr>`;
    const patientsTableEl = document.getElementById('budget-patients-table');
    patientsTableEl.style.tableLayout = 'fixed';
    patientsTableEl.style.width = (180 + 80 + d.cycles.length * 80) + 'px';

    let html = '';
    if (!d.patients.length) {
        html = `<tr><td colspan="${2 + d.cycles.length}" style="padding:16px 12px;text-align:center;color:var(--text-muted);font-size:11px;">${hasMultipleArms ? 'Esta rama todavía no tiene pacientes asignados. Usa el botón + para agregar uno.' : 'No hay pacientes disponibles para este study.'}</td></tr>`;
        tbody.innerHTML = html;
        return;
    }

    d.patients.forEach((p, pi) => {
        let rowCells = '';
        p.values.forEach((v, ci) => {
            const fKey = _getBudgetPatientKeyCandidates(p).map(key => `${key}__${ci}`).find(key => d._facturado && d._facturado[key]) || _getBudgetFacturadoKey(p, ci);
            const isFact = d._facturado && d._facturado[fKey];
            if (isFact && fKey !== _getBudgetFacturadoKey(p, ci)) {
                d._facturado[_getBudgetFacturadoKey(p, ci)] = true;
                delete d._facturado[fKey];
            }
            const bgStyle = isFact ? 'background:rgba(34,197,94,0.18);' : '';
            const cellStyle = 'text-align:center;font-size:10px;padding:5px 8px;cursor:pointer;transition:background 0.15s;' + bgStyle;
            if (isFact) {
                // Manually marked as facturado → green check
                rowCells += '<td class="pat-cycle" data-pi="' + pi + '" data-ci="' + ci + '" style="' + cellStyle + '"><span style="color:#22c55e;font-weight:700;">✓</span></td>';
            } else if (v == null || (typeof v === 'number' && v <= 1)) {
                // null or 1 (scheduled in budget) → show dash, clickable to mark facturado
                rowCells += '<td class="pat-cycle" data-pi="' + pi + '" data-ci="' + ci + '" style="' + cellStyle + 'color:var(--text-muted);">—</td>';
            } else if (typeof v === 'number' && v > 1) {
                rowCells += '<td class="pat-cycle" data-pi="' + pi + '" data-ci="' + ci + '" style="' + cellStyle + 'font-weight:600;color:#3b82f6;">' + v + '</td>';
            } else {
                rowCells += '<td class="pat-cycle" data-pi="' + pi + '" data-ci="' + ci + '" style="' + cellStyle + '">' + (v || '—') + '</td>';
            }
        });
        const scr = _displayScreening(p.id);
        const removeBtn = hasMultipleArms
            ? `<button type="button" class="budget-patient-remove" data-pi="${pi}" title="Quitar de ${activeArmLabel}" style="width:20px;height:20px;border-radius:999px;border:1px solid rgba(239,68,68,0.35);background:rgba(239,68,68,0.12);color:#fca5a5;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:9px;margin-right:4px;flex-shrink:0;"><i class="fas fa-minus"></i></button>`
            : '';
        html += `<tr>
            <td style="font-size:10px;padding:5px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;position:sticky;left:0;background:var(--bg-card);z-index:1;min-width:180px;width:180px;max-width:180px;">${removeBtn}${p.name}</td>
            <td style="font-size:10px;padding:5px 8px;color:var(--text-muted);min-width:80px;width:80px;max-width:80px;">${scr}</td>
            ${rowCells}
        </tr>`;
    });

    // Patient totals row - count facturado (green check) per cycle
    const facturadoTotals = d.cycles.map((_, ci) =>
        d.patients.reduce((sum, p) => sum + (d._facturado && d._facturado[_getBudgetFacturadoKey(p, ci)] ? 1 : 0), 0)
    );
    html += '<tr style="border-top:2px solid var(--border);background:rgba(59,130,246,0.06);">';
    html += '<td style="font-size:10px;padding:6px 8px;font-weight:700;position:sticky;left:0;background:var(--bg-card);z-index:2;min-width:180px;width:180px;max-width:180px;white-space:nowrap;">Total</td>';
    html += '<td style="font-size:10px;padding:6px 8px;min-width:80px;width:80px;max-width:80px;"></td>';
    facturadoTotals.forEach(n => {
        html += '<td style="text-align:center;font-size:10px;padding:6px 8px;font-weight:700;' + (n > 0 ? 'color:#22c55e;' : '') + '">' + n + '</td>';
    });
    html += '</tr>';

    tbody.innerHTML = html;

    // Attach click handlers via delegation on tbody
    tbody.querySelectorAll('.pat-cycle').forEach(td => {
        td.addEventListener('click', function(e) {
            e.stopPropagation();
            const pi = parseInt(this.dataset.pi);
            const ci = parseInt(this.dataset.ci);
            _togglePatientCycle(pi, ci);
        });
    });
    tbody.querySelectorAll('.budget-patient-remove').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const pi = parseInt(this.dataset.pi);
            _removeBudgetPatient(pi);
        });
    });
}

// ---- Budget patients quota tracking ----

function _getBudgetPatientQtys(d, studyName) {
    // Collect items from both budget site costs and contract
    const sources = (d.siteCosts || []).map(sc => ({ desc: sc.procedure || sc.type || '', qty: sc.qty || 0 }));
    const contract = (SITE_COST_CONTRACTS || []).find(c => _normStudy(c.protocol) === _normStudy(studyName || ''));
    if (contract) {
        (contract.items || []).forEach(item => sources.push({ desc: item.description || '', qty: item.qty || 0 }));
    }
    const sumPattern = (pattern, excludePattern) => {
        const matches = sources.filter(s => pattern.test(s.desc) && (!excludePattern || !excludePattern.test(s.desc)));
        if (!matches.length) return null;
        const total = matches.reduce((t, s) => t + (s.qty || 0), 0);
        return total > 0 ? total : null;
    };
    // Manual override from user input takes precedence
    const manualLimit = d.negotiatedPatients != null && d.negotiatedPatients > 0 ? d.negotiatedPatients : null;
    const autoDetected = sumPattern(/(?:max(?:imum)?\s*(?:active\s*)?(?:patient|paciente)|(?:active|activo)\s+(?:patient|paciente)|(?:enrolled|enrolado)\s+(?:patient|paciente)|total\s+(?:patient|paciente)s?\s+(?:enrolled|negociado))/i, /screen\s*fail|re[\s\-]*screen/i);
    return {
        maxScreenFail: sumPattern(/screen\s*fail/i),
        maxReScreen:   sumPattern(/re[\s\-]*screen/i),
        maxActive:     manualLimit != null ? manualLimit : autoDetected
    };
}

function _onNegotiatedPatientsChange(val) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    const num = parseInt(val, 10);
    const value = (!isNaN(num) && num > 0) ? num : null;
    // Save to the active arm
    const arm = d.arms && d.arms[d.selectedArmKey];
    if (arm) arm.negotiatedPatients = value;
    d.negotiatedPatients = value;
    _saveBudgetsToStorage();
    renderBudgetView();
}

function _renderBudgetPatientsCard(d, studyName) {
    if (!studyName) return;
    const studyPats = getStudyPatients(studyName);
    const _multiArm = d.armOrder && d.armOrder.length > 1;
    const sfPats   = studyPats.filter(p => /screen\s*fail/i.test(p.estado || ''));
    const rsPats   = studyPats.filter(p => /re[\s\-]*screen/i.test(p.estado || ''));
    const activePats = _multiArm
        ? studyPats.filter(p => {
            const e = (p.estado || '').toLowerCase();
            if (/screen\s*fail/i.test(e) || /re[\s\-]*screen/i.test(e) || /fallecido/i.test(e)) return false;
            return _getAssignedBudgetArm(d, p) === d.selectedArmKey;
        })
        : studyPats.filter(p => {
            const e = (p.estado || '').toLowerCase();
            return !(/screen\s*fail/i.test(e) || /re[\s\-]*screen/i.test(e) || /fallecido/i.test(e));
        });
    const qtys     = _getBudgetPatientQtys(d, studyName);
    const enrolled = activePats.length;

    const overActive = qtys.maxActive    != null && enrolled       > qtys.maxActive;
    const overSF     = qtys.maxScreenFail != null && sfPats.length >= qtys.maxScreenFail;
    const overRS     = qtys.maxReScreen   != null && rsPats.length >= qtys.maxReScreen;

    // No cobrados (SF + RS)
    if (!d._billing) d._billing = { screenFailures: {}, reScreens: {} };
    const unbilledSF = sfPats.filter(p => { const k = p.rut || p.screening || p.nombre || ''; return !d._billing.screenFailures[k]; }).length;
    const unbilledRS = rsPats.filter(p => { const k = p.rut || p.screening || p.nombre || ''; return !d._billing.reScreens[k]; }).length;
    const hasUnbilledSF = unbilledSF > 0;
    const hasUnbilledRS = unbilledRS > 0;

    const anyOver = overActive || overSF || overRS || hasUnbilledSF || hasUnbilledRS;

    const alertEl = document.getElementById('budget-patients-alert');
    if (alertEl) alertEl.style.display = anyOver ? '' : 'none';

    const statsEl = document.getElementById('budget-patients-stats');
    if (!statsEl) return;

    const hasAnything = qtys.maxActive != null || qtys.maxScreenFail != null || qtys.maxReScreen != null || sfPats.length > 0 || rsPats.length > 0;
    if (!hasAnything) { statsEl.innerHTML = ''; return; }

    // Each metric row: pill-style badge, red when exceeded
    const badge = (cur, max, label, icon, isExceeded, valText) => {
        const bg     = isExceeded ? 'rgba(239,68,68,0.15)' : 'rgba(100,116,139,0.10)';
        const color  = isExceeded ? '#ef4444'              : 'var(--text-muted)';
        const dot    = isExceeded ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#ef4444;margin-left:4px;flex-shrink:0;vertical-align:middle;box-shadow:0 0 4px rgba(239,68,68,0.7);"></span>` : '';
        return `<div style="display:flex;align-items:center;gap:5px;padding:3px 6px;border-radius:6px;background:${bg};margin-bottom:3px;">
            <i class="fas fa-${icon}" style="font-size:9px;color:${color};flex-shrink:0;"></i>
            <span style="font-size:10px;color:${color};flex:1;">${label}</span>
            <strong style="font-size:10px;color:${color};">${valText}</strong>${dot}
        </div>`;
    };

    statsEl.innerHTML = [
        qtys.maxActive     != null ? badge(enrolled,      qtys.maxActive,     'Activos',       'users',      overActive,     enrolled + '/' + qtys.maxActive) : '',
        qtys.maxScreenFail != null ? badge(sfPats.length, qtys.maxScreenFail, 'Scr. Fail',     'user-times', overSF,         sfPats.length + '/' + qtys.maxScreenFail) : '',
        qtys.maxReScreen   != null ? badge(rsPats.length, qtys.maxReScreen,   'Re-Screen',     'redo',       overRS,         rsPats.length + '/' + qtys.maxReScreen) : '',
        sfPats.length > 0          ? badge(unbilledSF,    null,               'SF no cobrados','file-invoice-dollar',hasUnbilledSF, unbilledSF + ' pend.') : '',
        rsPats.length > 0          ? badge(unbilledRS,    null,               'RS no cobrados','file-invoice',hasUnbilledRS, unbilledRS + ' pend.') : '',
        `<div style="font-size:9px;color:var(--text-muted);margin-top:5px;text-align:right;">&#8631; doble click para detalle</div>`
    ].join('');
}

function _toggleBudgetPatientsDetail() {
    if (!_selectedBudgetStudy) return;
    const panel = document.getElementById('budget-patients-detail-panel');
    if (!panel) return;
    const wasVisible = panel.style.display !== 'none';
    panel.style.display = wasVisible ? 'none' : 'flex';
    if (!wasVisible) _renderBudgetPatientsDetail();
}

function _renderBudgetPatientsDetail() {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    const studyPats = getStudyPatients(_selectedBudgetStudy);
    const qtys      = _getBudgetPatientQtys(d, _selectedBudgetStudy);
    const _multiArm2 = d.armOrder && d.armOrder.length > 1;
    const sfPats    = studyPats.filter(p => /screen\s*fail/i.test(p.estado || ''));
    const rsPats    = studyPats.filter(p => /re[\s\-]*screen/i.test(p.estado || ''));
    const activePats = _multiArm2
        ? studyPats.filter(p => {
            const e = (p.estado || '').toLowerCase();
            if (/screen\s*fail/i.test(e) || /re[\s\-]*screen/i.test(e) || /fallecido/i.test(e)) return false;
            return _getAssignedBudgetArm(d, p) === d.selectedArmKey;
        })
        : studyPats.filter(p => {
            const e = (p.estado || '').toLowerCase();
            return !(/screen\s*fail/i.test(e) || /re[\s\-]*screen/i.test(e) || /fallecido/i.test(e));
        });
    const enrolled  = activePats.length;
    if (!d._billing) d._billing = { screenFailures: {}, reScreens: {} };

    const content = document.getElementById('budget-patients-detail-content');
    if (!content) return;

    const overActive = qtys.maxActive    != null && enrolled       > qtys.maxActive;
    const overSF     = qtys.maxScreenFail != null && sfPats.length >= qtys.maxScreenFail;
    const overRS     = qtys.maxReScreen   != null && rsPats.length >= qtys.maxReScreen;

    // Summary bar at top
    const alertBadge = (label, cur, max, exceeded, icon) => {
        const bg    = exceeded ? 'rgba(239,68,68,0.15)' : 'rgba(100,116,139,0.10)';
        const color = exceeded ? '#ef4444' : 'var(--text-muted)';
        const dot   = exceeded ? `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ef4444;box-shadow:0 0 5px rgba(239,68,68,0.8);flex-shrink:0;"></span>` : '';
        const maxTxt = max != null ? `${cur}/${max}` : `${cur}`;
        return `<div style="display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:8px;background:${bg};flex:1;min-width:120px;">
            <i class="fas fa-${icon}" style="color:${color};font-size:11px;"></i>
            <span style="font-size:11px;color:${color};flex:1;">${label}</span>
            <strong style="font-size:13px;color:${color};">${maxTxt}</strong>${dot}
        </div>`;
    };

    const amendmentBanner = overActive
        ? `<div style="background:rgba(239,68,68,0.10);border:1px solid rgba(239,68,68,0.35);border-radius:10px;padding:10px 16px;margin-bottom:14px;display:flex;align-items:center;gap:10px;">
            <i class="fas fa-exclamation-triangle" style="color:#ef4444;font-size:14px;flex-shrink:0;"></i>
            <div style="flex:1;">
                <span style="font-size:12px;font-weight:700;color:#ef4444;">Enmienda Necesaria</span>
                <span style="font-size:11px;color:var(--text-muted);margin-left:6px;">Hay ${enrolled} pacientes activos${_multiArm2 && d.selectedArmKey ? ' en rama ' + _getBudgetArmDisplayName(d.selectedArmKey, d.sheet || d.filename || '') : ''} pero fue negociado por ${qtys.maxActive}. Se excede en ${enrolled - qtys.maxActive} paciente(s).</span>
            </div>
        </div>`
        : '';

    const summaryBar = `${amendmentBanner}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid var(--border);">
        ${alertBadge('Activos', enrolled,      qtys.maxActive,      overActive, 'users')}
        ${alertBadge('Scr. Fail', sfPats.length, qtys.maxScreenFail, overSF,     'user-times')}
        ${alertBadge('Re-Screen', rsPats.length, qtys.maxReScreen,   overRS,     'redo')}
    </div>`;

    const renderList = (patients, billingMap, type, label, max) => {
        const exceeded = max != null && patients.length >= max;
        let html = `<div style="flex:1;min-width:220px;">
            <div style="font-size:12px;font-weight:700;margin-bottom:10px;color:${exceeded ? '#ef4444' : 'var(--text-primary)'};display:flex;align-items:center;gap:6px;">
                <i class="fas fa-${type === 'sf' ? 'user-times' : 'redo'}" style="font-size:11px;color:${exceeded ? '#ef4444' : '#eab308'};"></i>
                ${label}
                <span style="font-size:10px;font-weight:400;color:${exceeded ? '#ef4444' : 'var(--text-muted)'};">(${
                    max != null ? patients.length + '/' + max : patients.length
                })</span>
                ${exceeded ? `<span style="font-size:9px;background:rgba(239,68,68,0.15);color:#ef4444;padding:1px 6px;border-radius:999px;"><i class="fas fa-exclamation-triangle" style="font-size:8px;margin-right:3px;"></i>Cupo al límite</span>` : `<span style="font-size:9px;background:rgba(34,197,94,0.12);color:#22c55e;padding:1px 6px;border-radius:999px;">OK</span>`}
            </div>`;
        if (!patients.length) {
            html += `<div style="font-size:11px;color:var(--text-muted);padding:6px 0;">Sin pacientes en esta categoría.</div>`;
        } else {
            html += `<div style="display:flex;flex-direction:column;gap:4px;">`;
            patients.forEach(p => {
                const pKey = p.rut || p.screening || p.nombre || '';
                const cobrado = !!(billingMap[pKey]);
                const cobradoChecked = cobrado ? 'checked' : '';
                const safePkey = pKey.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
                html += `<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:11px;padding:5px 8px;border-radius:6px;background:${cobrado ? 'rgba(34,197,94,0.08)' : 'rgba(100,116,139,0.06)'};">
                    <input type="checkbox" onchange="_toggleBudgetBilling('${type}','${safePkey}')" ${cobradoChecked} style="accent-color:#22c55e;width:13px;height:13px;flex-shrink:0;">
                    <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.nombre || p.rut || '-'}</span>
                    <span style="font-family:monospace;color:var(--text-muted);font-size:9px;flex-shrink:0;">${p.screening || p.rut || ''}</span>
                    <span style="font-size:9px;flex-shrink:0;color:${cobrado ? '#22c55e' : '#f97316'}">${cobrado ? 'Cobrado' : 'Pendiente'}</span>
                </label>`;
            });
            html += `</div>`;
        }
        html += `</div>`;
        return html;
    };

    const hasAnyQuota = qtys.maxScreenFail != null || qtys.maxReScreen != null;
    const noQuotaNote = !hasAnyQuota
        ? `<div style="font-size:11px;color:var(--text-muted);padding:4px 0 12px;"><i class="fas fa-info-circle" style="margin-right:6px;"></i>No se encontraron cupos negociados para Screen Failures o Re-Screens en el contrato de Site Costs. Carga el contrato para ver los máximos.</div>`
        : '';

    content.innerHTML = `
        ${summaryBar}
        ${noQuotaNote}
        <div style="display:flex;gap:24px;flex-wrap:wrap;">
            ${renderList(sfPats, d._billing.screenFailures, 'sf', 'Screen Failures', qtys.maxScreenFail)}
            ${renderList(rsPats, d._billing.reScreens, 're', 'Re-Screens', qtys.maxReScreen)}
        </div>
    `;
}

function _toggleBudgetBilling(type, patKey) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    if (!d._billing) d._billing = { screenFailures: {}, reScreens: {} };
    const map = type === 'sf' ? d._billing.screenFailures : d._billing.reScreens;
    map[patKey] = !map[patKey];
    if (!map[patKey]) delete map[patKey];
    _saveBudgetsToStorage();
    _renderBudgetPatientsDetail();
    _renderBudgetPatientsCard(d, _selectedBudgetStudy);
}

// Toggle facturado state for a patient cycle cell
function _togglePatientCycle(patientIdx, cycleIdx) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    if (!d._facturado) d._facturado = {};
    const patient = d.patients && d.patients[patientIdx];
    if (!patient) return;
    const key = _getBudgetFacturadoKey(patient, cycleIdx);
    d._facturado[key] = !d._facturado[key];
    if (!d._facturado[key]) delete d._facturado[key];
    _saveBudgetsToStorage();
    _renderBudgetPatientsTable(d);
    // Re-render PxQ since it depends on facturado counts
    if (d.costs.length) _renderBudgetRolesTable(d);
}

// --- Cycle insert popup logic ---
let _cyclePopupTargetCi = null;
let _cyclePopupPendingInsertAt = null;

function _showCycleInsertPopup(ci, thEl) {
    const popup = document.getElementById('cycle-insert-popup');
    if (!popup) return;
    _cyclePopupTargetCi = ci;
    _cyclePopupPendingInsertAt = null;
    popup.style.display = 'flex';
    const form = document.getElementById('cycle-insert-form');
    const input = document.getElementById('cycle-insert-name');
    if (form) form.style.display = 'none';
    if (input) input.value = '';
    // Position below the clicked header
    const rect = thEl.getBoundingClientRect();
    popup.style.left = (rect.left + rect.width / 2 - 60) + 'px';
    popup.style.top = (rect.bottom + 4) + 'px';
}

function _hideCycleInsertPopup() {
    const popup = document.getElementById('cycle-insert-popup');
    if (popup) popup.style.display = 'none';
    const form = document.getElementById('cycle-insert-form');
    const input = document.getElementById('cycle-insert-name');
    if (form) form.style.display = 'none';
    if (input) input.value = '';
    _cyclePopupTargetCi = null;
    _cyclePopupPendingInsertAt = null;
}

function _insertCycleAtPosition(insertAt, name) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;
    const cycleName = String(name || '').trim();
    if (!cycleName) return;

    d.cycles.splice(insertAt, 0, cycleName);
    d.costs.forEach(row => row.values.splice(insertAt, 0, null));
    if (d.totals.length) d.totals.splice(insertAt, 0, 0);
    d.patients.forEach(p => p.values.splice(insertAt, 0, null));
    if (d.patientTotals.length) d.patientTotals.splice(insertAt, 0, 0);
    d.roles.forEach(r => r.values.splice(insertAt, 0, null));
    if (d.roleTotals.length) d.roleTotals.splice(insertAt, 0, 0);

    if (d._facturado) {
        d._facturado = _shiftBudgetFacturadoKeys(d._facturado, insertAt, 'insert');
        const arm = d.arms[d.selectedArmKey];
        if (arm) arm._facturado = d._facturado;
    }

    _saveBudgetsToStorage();
    _hideCycleInsertPopup();
    renderBudgetView();
}

let _pendingDeleteCycleIdx = null;

function _deleteCycleAtIndex(cycleIdx) {
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d || !Array.isArray(d.cycles)) return;
    if (cycleIdx < 0 || cycleIdx >= d.cycles.length) return;
    if (d.cycles.length <= 1) {
        alert('No se puede eliminar el único ciclo.');
        return;
    }

    _pendingDeleteCycleIdx = cycleIdx;
    const cycleName = d.cycles[cycleIdx] || ('#' + (cycleIdx + 1));
    const msg = document.getElementById('cycle-delete-msg');
    if (msg) msg.innerHTML = '¿Estás seguro de eliminar el ciclo <strong style="color:var(--text-primary);">' + cycleName + '</strong>?<br><span style="font-size:11px;opacity:0.7;">Se borrarán los datos de costos, pacientes y roles asociados.</span>';
    const overlay = document.getElementById('cycle-delete-overlay');
    if (overlay) overlay.style.display = 'flex';
    _hideCycleInsertPopup();
}

function _executeDeleteCycle() {
    const cycleIdx = _pendingDeleteCycleIdx;
    _pendingDeleteCycleIdx = null;
    const overlay = document.getElementById('cycle-delete-overlay');
    if (overlay) overlay.style.display = 'none';
    if (cycleIdx === null) return;
    if (!_selectedBudgetStudy) return;
    const d = _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedBudgetStudy]);
    if (!d) return;

    d.cycles.splice(cycleIdx, 1);
    d.costs.forEach(row => row.values.splice(cycleIdx, 1));
    if (d.totals.length) d.totals.splice(cycleIdx, 1);
    d.patients.forEach(p => p.values.splice(cycleIdx, 1));
    if (d.patientTotals.length) d.patientTotals.splice(cycleIdx, 1);
    d.roles.forEach(r => r.values.splice(cycleIdx, 1));
    if (d.roleTotals.length) d.roleTotals.splice(cycleIdx, 1);

    if (d._facturado) {
        d._facturado = _shiftBudgetFacturadoKeys(d._facturado, cycleIdx, 'delete');
        const arm = d.arms[d.selectedArmKey];
        if (arm) arm._facturado = d._facturado;
    }

    _saveBudgetsToStorage();
    renderBudgetView();
}

function _cancelDeleteCycle() {
    _pendingDeleteCycleIdx = null;
    const overlay = document.getElementById('cycle-delete-overlay');
    if (overlay) overlay.style.display = 'none';
}

// Delete modal button handlers
document.addEventListener('click', function(e) {
    if (e.target.closest('#cycle-delete-confirm-modal')) {
        e.stopPropagation();
        _executeDeleteCycle();
        return;
    }
    if (e.target.closest('#cycle-delete-cancel-modal')) {
        e.stopPropagation();
        _cancelDeleteCycle();
        return;
    }
    // Click on overlay background dismisses
    if (e.target.id === 'cycle-delete-overlay') {
        _cancelDeleteCycle();
    }
});

// Delegate cycle popup interactions (headers + popup buttons + outside close)
document.addEventListener('click', function(e) {
    const beforeBtn = e.target.closest('#cycle-insert-before');
    if (beforeBtn) {
        e.stopPropagation();
        if (_cyclePopupTargetCi !== null) {
            _cyclePopupPendingInsertAt = _cyclePopupTargetCi;
            const form = document.getElementById('cycle-insert-form');
            const input = document.getElementById('cycle-insert-name');
            if (form) form.style.display = 'flex';
            if (input) { input.focus(); input.select(); }
        }
        return;
    }

    const afterBtn = e.target.closest('#cycle-insert-after');
    if (afterBtn) {
        e.stopPropagation();
        if (_cyclePopupTargetCi !== null) {
            _cyclePopupPendingInsertAt = _cyclePopupTargetCi + 1;
            const form = document.getElementById('cycle-insert-form');
            const input = document.getElementById('cycle-insert-name');
            if (form) form.style.display = 'flex';
            if (input) { input.focus(); input.select(); }
        }
        return;
    }

    const deleteBtn = e.target.closest('#cycle-delete-btn');
    if (deleteBtn) {
        e.stopPropagation();
        if (_cyclePopupTargetCi !== null) _deleteCycleAtIndex(_cyclePopupTargetCi);
        return;
    }

    const confirmBtn = e.target.closest('#cycle-insert-confirm');
    if (confirmBtn) {
        e.stopPropagation();
        if (_cyclePopupPendingInsertAt !== null) {
            const input = document.getElementById('cycle-insert-name');
            const name = input ? input.value : '';
            _insertCycleAtPosition(_cyclePopupPendingInsertAt, name);
        }
        return;
    }

    const cancelBtn = e.target.closest('#cycle-insert-cancel');
    if (cancelBtn) {
        e.stopPropagation();
        _hideCycleInsertPopup();
        return;
    }

    const headerEl = e.target.closest('.cycle-hdr');
    if (headerEl) {
        e.stopPropagation();
        const ci = parseInt(headerEl.dataset.ci);
        if (!isNaN(ci)) _showCycleInsertPopup(ci, headerEl);
        return;
    }

    const popup = document.getElementById('cycle-insert-popup');
    if (popup && popup.style.display === 'flex' && !popup.contains(e.target)) {
        _hideCycleInsertPopup();
    }
});

// Scroll on any overflow container dismisses popup
document.addEventListener('scroll', function() { _hideCycleInsertPopup(); }, true);

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        _hideCycleInsertPopup();
        return;
    }
    if (e.key !== 'Enter') return;
    const input = document.getElementById('cycle-insert-name');
    if (!input || document.activeElement !== input) return;
    e.preventDefault();
    if (_cyclePopupPendingInsertAt !== null) {
        _insertCycleAtPosition(_cyclePopupPendingInsertAt, input.value);
    }
});

function _renderBudgetRolesTable(d) {
    const thead = document.getElementById('budget-roles-thead');
    const tbody = document.getElementById('budget-roles-tbody');

    // Count facturado patients per cycle (green checks)
    const facturadoPerCycle = d.cycles.map((_, ci) => {
        let count = 0;
        if (d._facturado) {
            d.patients.forEach(p => {
                if (d._facturado[_getBudgetFacturadoKey(p, ci)]) count++;
            });
        }
        return count;
    });

    thead.innerHTML = `<tr>
        <th style="font-size:10px;padding:6px 8px;position:sticky;left:0;background:var(--bg-card);z-index:3;min-width:180px;width:180px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Rol</th>
        <th style="min-width:80px;width:80px;max-width:80px;">&nbsp;</th>
        ${d.cycles.map((c, ci) => `<th class="cycle-hdr" data-ci="${ci}" style="text-align:right;font-size:10px;padding:6px 8px;white-space:nowrap;width:80px;min-width:80px;">${c}</th>`).join('')}
    </tr>`;
    const rolesTableEl = document.getElementById('budget-roles-table');
    rolesTableEl.style.tableLayout = 'fixed';
    rolesTableEl.style.width = (180 + 80 + d.cycles.length * 80) + 'px';

    const roleColors = label => {
        const u = String(label || '').toUpperCase();
        if (/^PI/.test(u))      return '#eab308';  // yellow
        if (/^SC/.test(u) || /^COORD/.test(u)) return '#f97316';  // orange
        if (/^LAB/.test(u))     return '#3b82f6';  // blue
        if (/^QTA/.test(u))     return '#ec4899';  // hot pink
        if (/^CARD/.test(u))    return '#7c3aed';  // deep violet
        if (/^BOX/.test(u))     return '#8b5cf6';  // purple
        if (/^FARM/.test(u))    return '#f97316';  // orange
        if (/^TRANSP/.test(u))  return '#14b8a6';  // teal
        if (/^QUI/.test(u))     return '#8b5cf6';  // purple
        if (/^OH/.test(u) || /^OVER/.test(u) || /^IMP/.test(u)) return '#4b5563';  // dark gray
        if (/^IMG/.test(u))     return '#0ea5e9';
        return 'var(--text-primary)';
    };

    const fmtPxQ = n => {
        if (n == null || isNaN(n) || n === 0) return '<span style="color:var(--text-muted);">—</span>';
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };

    // In occurrence mode: show consolidated roles (SUMPRODUCT); otherwise show auto-classified roles or individual procedures
    const useRoleView = Array.isArray(d.roles) && d.roles.length > 0;
    const source = useRoleView
        ? d.roles.map(r => ({ category: r.role, role: r.role, values: r.values, unitCost: null }))
        : (d.costs && d.costs.length ? d.costs : []);

    let html = '';
    source.forEach(row => {
        const label = row.role || row.category || '';
        const shortLabel = (row.category || '').length > 40 ? (row.category || '').substring(0, 37) + '...' : (row.category || label);
        const color = roleColors(label);
        html += `<tr>
            <td style="font-size:10px;padding:5px 8px;font-weight:600;white-space:nowrap;position:sticky;left:0;background:var(--bg-card);z-index:1;min-width:180px;width:180px;max-width:180px;overflow:hidden;text-overflow:ellipsis;" title="${(row.category || '').replace(/"/g, '&quot;')}">
                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px;"></span>${shortLabel}
            </td>
            <td style="min-width:80px;width:80px;max-width:80px;">&nbsp;</td>
            ${d.cycles.map((_, ci) => {
                const qty = facturadoPerCycle[ci];
                const baseValue = useRoleView ? (row.values[ci] || 0) : _getBudgetRowCycleIncome(row, ci);
                const pxq = (baseValue > 0 && qty > 0) ? Math.round(baseValue * qty) : 0;
                return '<td style="text-align:right;font-size:10px;padding:5px 8px;' + (pxq === 0 ? 'color:var(--text-muted);' : '') + '">' + fmtPxQ(pxq) + '</td>';
            }).join('')}
        </tr>`;
    });

    const pxqBreakdown = _computeBudgetPxQBreakdown(d, facturadoPerCycle);

    // Summary rows
    if (source.length) {
        let offerRow = '<tr style="border-top:2px solid var(--border);background:rgba(234,179,8,0.06);">';
        offerRow += '<td style="font-size:10px;padding:6px 8px;font-weight:700;position:sticky;left:0;background:var(--bg-card);z-index:2;min-width:180px;width:180px;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">MSD Cost per Visit</td>';
        offerRow += '<td style="min-width:80px;width:80px;max-width:80px;">&nbsp;</td>';
        pxqBreakdown.basePerCycle.forEach(value => {
            const abs = Math.abs(Math.round(value));
            const s = value === 0 ? '$0' : ((value < 0 ? '-$' : '$') + abs.toLocaleString('es-CL'));
            offerRow += '<td style="text-align:right;font-size:10px;padding:6px 8px;font-weight:700;">' + s + '</td>';
        });
        offerRow += '</tr>';
        html += offerRow;

        let ovhRow = '<tr style="background:rgba(59,130,246,0.06);">';
        ovhRow += '<td style="font-size:10px;padding:6px 8px;font-weight:700;position:sticky;left:0;background:var(--bg-card);z-index:2;min-width:180px;width:180px;max-width:180px;white-space:nowrap;">OVH 20%</td>';
        ovhRow += '<td style="min-width:80px;width:80px;max-width:80px;">&nbsp;</td>';
        pxqBreakdown.ovhPerCycle.forEach(value => {
            const abs = Math.abs(Math.round(value));
            const s = value === 0 ? '$0' : ((value < 0 ? '-$' : '$') + abs.toLocaleString('es-CL'));
            ovhRow += '<td style="text-align:right;font-size:10px;padding:6px 8px;font-weight:700;">' + s + '</td>';
        });
        ovhRow += '</tr>';
        html += ovhRow;

        let totalRow = '<tr style="background:rgba(34,197,94,0.08);">';
        totalRow += '<td style="font-size:10px;padding:6px 8px;font-weight:700;position:sticky;left:0;background:var(--bg-card);z-index:2;min-width:180px;width:180px;max-width:180px;white-space:nowrap;">MSD TOTAL COST</td>';
        totalRow += '<td style="min-width:80px;width:80px;max-width:80px;">&nbsp;</td>';
        pxqBreakdown.totalPerCycle.forEach(value => {
            const abs = Math.abs(Math.round(value));
            const s = value === 0 ? '$0' : ((value < 0 ? '-$' : '$') + abs.toLocaleString('es-CL'));
            totalRow += '<td style="text-align:right;font-size:10px;padding:6px 8px;font-weight:700;">' + s + '</td>';
        });
        totalRow += '</tr>';
        html += totalRow;
    }

    tbody.innerHTML = html;
}

function _renderBudgetSiteCostsTable(d) {
    const thead = document.getElementById('budget-sitecosts-thead');
    const tbody = document.getElementById('budget-sitecosts-tbody');
    const countEl = document.getElementById('budget-sitecosts-count');

    if (!d.siteCosts || !d.siteCosts.length) {
        thead.innerHTML = '';
        tbody.innerHTML = `<tr><td colspan="5" style="padding:20px;text-align:center;color:var(--text-muted);font-size:11px;">Sin datos. Usa el botón <strong style="color:#fdba74;">+</strong> para cargar un archivo Excel de Site Costs.</td></tr>`;
        if (countEl) countEl.textContent = '';
        return;
    }

    const totalQty = d.siteCosts.reduce((s, sc) => s + (sc.qty || 0), 0);
    const totalCost = d.siteCosts.reduce((s, sc) => s + ((sc.unitCost || 0) * (sc.qty || 0)), 0);
    if (countEl) countEl.textContent = d.siteCosts.length + ' ítems';

    const fmtCost = n => {
        if (n == null || n === 0) return '—';
        const abs = Math.abs(n);
        return (n < 0 ? '-$' : '$') + Math.round(abs).toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    };

    thead.innerHTML = `<tr>
        <th style="font-size:10px;padding:6px 8px;position:sticky;left:0;background:var(--bg-card);z-index:3;min-width:70px;white-space:nowrap;">Type</th>
        <th style="font-size:10px;padding:6px 8px;min-width:220px;">Site Cost</th>
        <th style="font-size:10px;padding:6px 8px;text-align:right;min-width:50px;">Qty</th>
        <th style="font-size:10px;padding:6px 8px;text-align:right;min-width:110px;white-space:nowrap;">Cost</th>
        <th style="font-size:10px;padding:6px 8px;text-align:right;min-width:110px;white-space:nowrap;">Total</th>
    </tr>`;

    let html = '';
    d.siteCosts.forEach(sc => {
        const shortProc = (sc.procedure || '').length > 90 ? (sc.procedure || '').substring(0, 87) + '...' : (sc.procedure || '');
        const lineTotal = (sc.unitCost || 0) * (sc.qty || 0);
        html += `<tr>
            <td style="font-size:10px;padding:5px 8px;font-weight:600;white-space:nowrap;position:sticky;left:0;background:var(--bg-card);z-index:1;font-family:monospace;color:var(--text-muted);">${sc.type || 'Site Cost'}</td>
            <td style="font-size:10px;padding:5px 8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${(sc.procedure || '').replace(/"/g, '&quot;')}">${shortProc || '—'}</td>
            <td style="text-align:right;font-size:10px;padding:5px 8px;font-weight:600;">${sc.qty != null ? sc.qty.toLocaleString('es-CL') : '—'}</td>
            <td style="text-align:right;font-size:10px;padding:5px 8px;color:var(--text-secondary);">${fmtCost(sc.unitCost)}</td>
            <td style="text-align:right;font-size:10px;padding:5px 8px;font-weight:600;color:#f97316;">${fmtCost(lineTotal)}</td>
        </tr>`;
    });

    html += `<tr style="border-top:2px solid var(--border);background:rgba(249,115,22,0.06);">
        <td colspan="2" style="font-size:10px;padding:6px 8px;font-weight:700;position:sticky;left:0;background:rgba(249,115,22,0.06);z-index:2;">Total</td>
        <td style="text-align:right;font-size:10px;padding:6px 8px;font-weight:700;">${totalQty.toLocaleString('es-CL')}</td>
        <td></td>
        <td style="text-align:right;font-size:10px;padding:6px 8px;font-weight:700;color:#f97316;">${fmtCost(totalCost)}</td>
    </tr>`;

    tbody.innerHTML = html;
}

function _parseSiteCostExcelUpload(wb) {
    if (!wb || !wb.SheetNames || !wb.SheetNames.length) return [];
    const sheetName = wb.SheetNames.find(n => /site\s*costs?/i.test(String(n).trim())) || wb.SheetNames[0];
    const ws = wb.Sheets[sheetName];
    if (!ws || !ws['!ref']) return [];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (!rows.length) return [];
    // Find header row: look for a row with 'code' and ('qty' or 'cost')
    let hdr = -1, colA = 0, colB = 1, colC = 2, colD = 3, colE = 4;
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const vals = rows[i].map(v => String(v || '').trim().toLowerCase());
        const codeCols = vals.reduce((acc, v, ci) => { if (v === 'code') acc.push(ci); return acc; }, []);
        const hasQty  = vals.findIndex(v => v === 'qty');
        const hasCost = vals.findIndex(v => v === 'cost');
        if (codeCols.length >= 1 && (hasQty >= 0 || hasCost >= 0)) {
            hdr = i;
            colA = codeCols[0];                          // first 'Code' col = category col ("Site Cost")
            colB = codeCols[1] ?? codeCols[0] + 1;      // second 'Code' col = procedure code
            colC = vals.findIndex(v => v === 'site cost');
            if (colC < 0) colC = colB + 1;               // fallback: next column
            colD = hasQty >= 0 ? hasQty : colC + 1;
            colE = hasCost >= 0 ? hasCost : colD + 1;
            break;
        }
    }
    if (hdr < 0) hdr = 0; // no header found, assume row 0
    const siteCosts = [];
    for (let i = hdr + 1; i < rows.length; i++) {
        const row = rows[i];
        const type      = String(row[colA] ?? row[0] ?? '').trim();
        const code      = String(row[colB] ?? row[1] ?? '').trim();
        const procedure = String(row[colC] ?? row[2] ?? '').trim();
        const qty       = parseFloat(String(row[colD] ?? row[3] ?? '').replace(/[^0-9.\-]/g, '')) || 0;
        const unitCost  = parseFloat(String(row[colE] ?? row[4] ?? '').replace(/[^0-9.\-]/g, '')) || 0;
        if (!type && !code && !procedure) continue;
        if (/\btotal\b/i.test(procedure) || /\btotal\b/i.test(code)) continue;
        siteCosts.push({ type: type || 'Site Cost', code, procedure, qty, unitCost });
    }
    return siteCosts;
}

function _handleSiteCostUpload(file) {
    if (!file || !_selectedBudgetStudy) return;
    const study = BUDGETS_BY_STUDY[_selectedBudgetStudy];
    if (!study) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
            const siteCosts = _parseSiteCostExcelUpload(wb);
            if (!siteCosts.length) {
                alert('No se encontraron Site Costs en el archivo.\nVerifica que el formato sea: Code | Code | Site Cost | Qty | Cost | Total');
                return;
            }
            // Store as shared (propagate to all arms automatically)
            study.sharedSiteCosts = siteCosts;
            if (study.arms) {
                Object.values(study.arms).forEach(arm => { arm.siteCosts = siteCosts; });
            }
            study.siteCosts = siteCosts;
            _saveBudgetsToStorage();
            renderBudgetView();
        } catch (err) {
            console.error('[SiteCost upload error]', err);
            alert('Error al leer el archivo: ' + err.message);
        }
    };
    reader.readAsArrayBuffer(file);
}

// Load budgets from storage on startup
_loadBudgetsFromStorage();

// Restore contracts from server on startup
_restoreContractsFromServer();

// =========================================================
// PAGO SPONSOR  (authorization upload + contract comparison)
// =========================================================

let _selectedPagoStudy = '';    // Currently selected study in Pago section
let PAGO_AUTH_BY_STUDY = {};    // { studyName: { items, filename, rawHeaders, rawRows, amountColIdx, _historyId } }
let PAGO_RESULTS_BY_STUDY = {}; // { studyName: [{desc, qtyAuth, unitAuth, totalAuth, contractItem, unitContract, diff, check}] }

// Convenience getters for the active study
function _getPagoAuth() { return PAGO_AUTH_BY_STUDY[_selectedPagoStudy] || null; }
function _getPagoResults() { return PAGO_RESULTS_BY_STUDY[_selectedPagoStudy] || []; }
function _setPagoAuth(val) { if (_selectedPagoStudy) { if (val === null) delete PAGO_AUTH_BY_STUDY[_selectedPagoStudy]; else PAGO_AUTH_BY_STUDY[_selectedPagoStudy] = val; } }
function _setPagoResults(val) { if (_selectedPagoStudy) PAGO_RESULTS_BY_STUDY[_selectedPagoStudy] = val; }

// Legacy aliases for code that reads the globals
Object.defineProperty(window, 'PAGO_SPONSOR_AUTH', {
    get() { return _getPagoAuth(); },
    set(v) { _setPagoAuth(v); },
    configurable: true
});
Object.defineProperty(window, 'PAGO_SPONSOR_RESULTS', {
    get() { return _getPagoResults(); },
    set(v) { _setPagoResults(v); },
    configurable: true
});

// --- Auth Upload History (localStorage) — per study ---
function _authHistoryKey(study) {
    return 'pago_auth_history_' + (study || _selectedPagoStudy || '_global');
}

// Migrate legacy global auth history to first study if it exists
(function _migrateLegacyAuthHistory() {
    try {
        const legacy = localStorage.getItem('pago_auth_history');
        if (legacy) {
            const names = Object.keys(BUDGETS_BY_STUDY);
            const target = names.length ? names[0] : '_global';
            const existing = localStorage.getItem(_authHistoryKey(target));
            if (!existing || existing === '[]') {
                localStorage.setItem(_authHistoryKey(target), legacy);
            }
            localStorage.removeItem('pago_auth_history');
        }
    } catch(e) {}
})();

function _getAuthHistory(study) {
    try {
        const raw = localStorage.getItem(_authHistoryKey(study));
        return raw ? JSON.parse(raw) : [];
    } catch(e) { return []; }
}

function _saveAuthHistory(filename, items, results, pdfMeta) {
    const history = _getAuthHistory();
    const totalAmount = items.reduce((s, it) => s + (it.totalAuth || 0), 0);
    const entry = {
        id: Date.now(),
        filename,
        date: new Date().toLocaleString('es-CL'),
        itemCount: items.length,
        totalAmount: Math.round(totalAmount),
        descriptions: items.slice(0, 5).map(it => it.desc).filter(Boolean),
        items: items,
        results: results || [],
        pdfMeta: pdfMeta || null
    };
    // Avoid duplicate consecutive uploads of same file
    if (history.length && history[0].filename === filename && Math.abs(history[0].totalAmount - entry.totalAmount) < 1) {
        // Update results on existing entry
        history[0].items = items;
        history[0].results = results || [];
        if (pdfMeta) history[0].pdfMeta = pdfMeta;
        try { localStorage.setItem(_authHistoryKey(), JSON.stringify(history)); } catch(e) {}
        return;
    }
    history.unshift(entry);
    // Keep last 10 (with full data they can be large)
    if (history.length > 10) history.length = 10;
    try { localStorage.setItem(_authHistoryKey(), JSON.stringify(history)); } catch(e) {}
}

function _deleteAuthHistoryEntry(id) {
    // Find entry before deleting (to get filename for server sync)
    const allHistory = _getAuthHistory();
    const entry = allHistory.find(h => h.id === id);
    const filename = entry ? entry.filename : null;

    // Show confirmation modal reusing the auth-delete-overlay
    _authDeletePending = { study: _selectedPagoStudy, filename: '__history__', _historyId: id, _historyFilename: filename };
    document.getElementById('auth-delete-msg').textContent = `¿Eliminar "${filename || 'autorización'}" del historial?`;
    document.getElementById('auth-delete-overlay').style.display = 'flex';
}

function _executeDeleteAuthHistory(id, filename) {
    // Find the entry before removing it (to extract date for server file matching)
    const allHistory = _getAuthHistory();
    const entry = allHistory.find(h => h.id === id);
    let history = allHistory.filter(h => h.id !== id);
    try { localStorage.setItem(_authHistoryKey(), JSON.stringify(history)); } catch(e) {}
    // If the deleted entry is the one currently displayed, clear the view
    if (PAGO_SPONSOR_AUTH && (PAGO_SPONSOR_AUTH._historyId === id || (filename && PAGO_SPONSOR_AUTH.filename === filename))) {
        PAGO_SPONSOR_AUTH = null;
        PAGO_SPONSOR_RESULTS = [];
        renderPagoSponsorView();
    }
    // Also delete matching file from server if it exists
    // Server files are named Auth_{short}_{DD-MM-YY}.xlsx — match by date from history entry
    if (_selectedPagoStudy && entry) {
        const serverFiles = (window._serverAuthFiles || {})[_selectedPagoStudy] || [];
        // Extract date from history entry (entry.id is Date.now() timestamp)
        const entryDate = new Date(entry.id);
        const dd = String(entryDate.getDate()).padStart(2, '0');
        const mm = String(entryDate.getMonth() + 1).padStart(2, '0');
        const yy = String(entryDate.getFullYear()).slice(-2);
        const dateStr = `${dd}-${mm}-${yy}`;
        serverFiles.forEach(sf => {
            // Match server files that contain the same date stamp
            if (sf.includes(dateStr)) {
                _executeDeleteServerAuth(_selectedPagoStudy, sf);
            }
        });
    }
    _renderAuthHistory();
    _renderPagoStudyCards();
}

function _clearAuthHistory() {
    try { localStorage.removeItem(_authHistoryKey()); } catch(e) {}
    PAGO_SPONSOR_AUTH = null;
    PAGO_SPONSOR_RESULTS = [];
    renderPagoSponsorView();
    _renderAuthHistory();
    _renderPagoStudyCards();
}

function _renderAuthHistory() {
    const container = document.getElementById('ps-auth-history');
    if (!container) return;
    const history = _getAuthHistory();
    if (!history.length) {
        container.style.display = 'none';
        return;
    }
    container.style.display = '';

    const fmt = n => {
        const abs = Math.abs(Math.round(n));
        return (n < 0 ? '-$' : '$') + abs.toLocaleString('es-CL');
    };

    let html = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <span style="font-size:11px;font-weight:600;color:var(--text-muted);"><i class="fas fa-history" style="margin-right:6px;"></i>Historial de autorizaciones (${history.length})</span>
        </div>
        <div style="max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">`;

    history.forEach(h => {
        const hasData = h.items && h.items.length > 0;
        const isActive = PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH._historyId === h.id;
        const activeBorder = isActive ? 'border-color:var(--accent-blue);' : '';
        const btnBg = isActive ? 'rgba(59,130,246,0.35)' : 'rgba(59,130,246,0.15)';
        const btnIcon = isActive ? 'fa-eye-slash' : 'fa-eye';
        const btnLabel = isActive ? 'Ocultar' : 'Detalle';
        html += `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--bg-secondary);border:1px solid var(--border);border-radius:8px;gap:8;${activeBorder}">
                <div style="flex:1;min-width:0;">
                    <div style="font-size:11px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${(h.filename || '').replace(/"/g, '&quot;')}">
                        <i class="fas fa-file-excel" style="color:#22c55e;margin-right:4px;font-size:10px;"></i>${h.filename}
                    </div>
                    <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">${h.date} · ${h.itemCount} ítems · ${fmt(h.totalAmount)}</div>
                </div>
                <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
                    ${hasData ? '<button onclick="_loadAuthDetail(' + h.id + ')" style="width:24px;height:24px;border-radius:5px;border:none;background:' + btnBg + ';color:#60a5fa;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;transition:background 0.15s;" title="' + btnLabel + '"><i class="fas ' + btnIcon + '"></i></button>' : ''}
                    ${hasData ? '<button onclick="_downloadAuthEntry(' + h.id + ')" style="width:24px;height:24px;border-radius:5px;border:none;background:rgba(34,197,94,0.15);color:#22c55e;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;transition:background 0.15s;" title="Descargar"><i class="fas fa-download"></i></button>' : ''}
                    <button onclick="_deleteAuthHistoryEntry(${h.id})" style="width:22px;height:22px;border-radius:4px;border:none;background:rgba(239,68,68,0.10);color:#ef4444;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:10px;flex-shrink:0;" title="Eliminar">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>`;
    });

    html += '</div>';

    // Server-stored auth files section
    const serverFiles = (window._serverAuthFiles || {})[_selectedPagoStudy] || [];
    if (serverFiles.length) {
        html += `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
            <span style="font-size:10px;font-weight:600;color:var(--text-muted);"><i class="fas fa-server" style="margin-right:4px;"></i>Archivos guardados en servidor (${serverFiles.length})</span>
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">`;
        serverFiles.forEach(f => {
            html += `<div style="display:flex;align-items:center;gap:6px;padding:4px 8px;background:var(--bg-secondary);border:1px solid var(--border);border-radius:6px;">
                <i class="fas fa-file-alt" style="color:#22c55e;font-size:9px;"></i>
                <span style="font-size:10px;color:var(--text-primary);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${f}">${f}</span>
                <button onclick="_viewServerAuthFile('${_selectedPagoStudy}','${f.replace(/'/g,"\\'")}')" style="width:20px;height:20px;border-radius:4px;border:none;background:rgba(96,165,250,0.12);color:#60a5fa;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:9px;flex-shrink:0;" title="Ver / Descargar"><i class="fas fa-eye"></i></button>
                <button onclick="_deleteServerAuthFile('${_selectedPagoStudy}','${f.replace(/'/g,"\\'")}')"
                    style="width:20px;height:20px;border-radius:4px;border:none;background:rgba(239,68,68,0.10);color:#ef4444;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:9px;flex-shrink:0;"
                    title="Eliminar del servidor">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>`;
        });
        html += '</div></div>';
    }

    container.innerHTML = html;
}

function _loadAuthDetail(historyId) {
    // Toggle: if the same auth is already showing, hide it
    if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH._historyId === historyId) {
        PAGO_SPONSOR_AUTH = null;
        PAGO_SPONSOR_RESULTS = [];
        renderPagoSponsorView();
        _renderAuthHistory();
        return;
    }

    const history = _getAuthHistory();
    const entry = history.find(h => h.id === historyId);
    if (!entry || !entry.items || !entry.items.length) {
        alert('No hay datos disponibles para esta autorización.');
        return;
    }

    // Restore auth data — recompute year/type from items
    // Fix: rawDateObj is serialized to ISO string by JSON.stringify → restore as Date
    entry.items.forEach(it => {
        if (it.rawDateObj && !(it.rawDateObj instanceof Date)) {
            const d = new Date(it.rawDateObj);
            it.rawDateObj = isNaN(d.getTime()) ? null : d;
        }
    });
    const _restoredYears = [...new Set(entry.items.map(it => it.paymentYear).filter(Boolean))].sort();
    const _restoredType = _classifyAuthType(entry.items);
    const _restoredArmKeys = [...new Set(entry.items.map(it => it.armKey).filter(key => key && key !== 'default'))];
    PAGO_SPONSOR_AUTH = {
        items: entry.items,
        filename: entry.filename,
        rawHeaders: [],
        rawRows: [],
        amountColIdx: -1,
        authYears: _restoredYears,
        authType: _restoredType.type,
        origenFilter: _restoredType.origenFilter,
        authArmKeys: _restoredArmKeys,
        pdfMeta: entry.pdfMeta || null,
        _historyId: historyId
    };
    console.log('[PagoSponsor] Restored from history:', entry.items.length, 'items | Years:', _restoredYears, '| Type:', _restoredType.type, '| Origen:', _restoredType.origenFilter);

    // Always re-compare with the current study's contract (not stale saved results)
    _comparePagoSponsorWithContract();
    // Update entry with fresh results
    entry.results = PAGO_SPONSOR_RESULTS;
    try { localStorage.setItem(_authHistoryKey(), JSON.stringify(history)); } catch(e) {}

    _fxAutoFetched = false; _fxManualOverride = false;
    renderPagoSponsorView();
    _renderAuthHistory();
}

// --- Download auth entry as XLSX ---
async function _downloadAuthEntry(historyId) {
    const history = _getAuthHistory();
    const entry = history.find(h => h.id === historyId);
    if (!entry || !entry.items || !entry.items.length) return;
    // Temporarily load this auth, run export, then restore previous state
    const prevAuth = PAGO_SPONSOR_AUTH;
    const prevResults = PAGO_SPONSOR_RESULTS;
    const prevStudy = _selectedPagoStudy;
    const _dlYears = [...new Set(entry.items.map(it => it.paymentYear).filter(Boolean))].sort();
    const _dlType = _classifyAuthType(entry.items);
    const _dlArmKeys = [...new Set(entry.items.map(it => it.armKey).filter(key => key && key !== 'default'))];
    PAGO_SPONSOR_AUTH = { items: entry.items, filename: entry.filename, rawHeaders: [], rawRows: [], amountColIdx: -1, authYears: _dlYears, authType: _dlType.type, origenFilter: _dlType.origenFilter, authArmKeys: _dlArmKeys, _historyId: historyId };
    if (entry.results && entry.results.length) PAGO_SPONSOR_RESULTS = entry.results;
    else _comparePagoSponsorWithContract();
    try { await exportPagoSponsorFullXLSX(); } catch(e) { console.error('Download auth error:', e); }
    PAGO_SPONSOR_AUTH = prevAuth;
    PAGO_SPONSOR_RESULTS = prevResults;
    _selectedPagoStudy = prevStudy;
}

// --- Auth Upload Modal logic ---
let _authModalSelectedStudy = '';
let _authModalFile = null;

function openAuthUploadModal() {
    _authModalSelectedStudy = _selectedPagoStudy || '';
    _authModalFile = null;
    const modal = document.getElementById('auth-upload-modal');
    // Render study cards inside modal
    const container = document.getElementById('auth-modal-study-cards');
    const studyNames = (DATA.studies || []).map(s => s.name);
    Object.keys(PAGO_AUTH_BY_STUDY).forEach(k => { if (!studyNames.includes(k)) studyNames.push(k); });
    Object.keys(BUDGETS_BY_STUDY).forEach(k => { if (!studyNames.includes(k)) studyNames.push(k); });
    let html = '';
    studyNames.forEach(name => {
        const study = (DATA.studies || []).find(s => s.name === name);
        const color = study ? study.color : '#a855f7';
        const isActive = name === _authModalSelectedStudy;
        html += `<div class="auth-modal-study-card" data-study="${name.replace(/"/g,'&quot;')}" onclick="_selectAuthModalStudy(this,'${name.replace(/'/g,"\\'")}')"
            style="padding:8px 12px;border-radius:8px;border:2px solid ${isActive ? color : 'var(--border)'};background:${isActive ? 'rgba(34,197,94,0.08)' : 'var(--bg-secondary)'};cursor:pointer;transition:border-color 0.2s;display:flex;align-items:center;gap:6px;">
            <span style="width:8px;height:8px;border-radius:50%;background:${color};flex-shrink:0;"></span>
            <span style="font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</span>
        </div>`;
    });
    container.innerHTML = html;
    // Reset file
    document.getElementById('auth-modal-file-input').value = '';
    document.getElementById('auth-modal-file-label').textContent = 'Seleccionar archivo (.xlsx, .xls, .csv, .pdf)';
    _updateAuthModalConfirm();
    modal.classList.add('open');
}

function closeAuthUploadModal() {
    document.getElementById('auth-upload-modal').classList.remove('open');
    _authModalFile = null;
}

function _selectAuthModalStudy(el, name) {
    _authModalSelectedStudy = name;
    document.querySelectorAll('.auth-modal-study-card').forEach(c => {
        const n = c.getAttribute('data-study');
        const study = (DATA.studies || []).find(s => s.name === n);
        const color = study ? study.color : '#a855f7';
        c.style.borderColor = n === name ? color : 'var(--border)';
        c.style.background = n === name ? 'rgba(34,197,94,0.08)' : 'var(--bg-secondary)';
    });
    _updateAuthModalConfirm();
}

function _onAuthModalFileSelect(input) {
    _authModalFile = input.files[0] || null;
    const label = document.getElementById('auth-modal-file-label');
    label.textContent = _authModalFile ? _authModalFile.name : 'Seleccionar archivo (.xlsx, .xls, .csv, .pdf)';
    _updateAuthModalConfirm();
}

function _updateAuthModalConfirm() {
    const btn = document.getElementById('auth-modal-confirm');
    const ready = _authModalSelectedStudy && _authModalFile;
    btn.disabled = !ready;
    btn.style.opacity = ready ? '1' : '0.5';
}

// --- Auth year extraction utility ---
function _extractAuthYear(dateVal) {
    if (dateVal == null) return null;

    // 1. JS Date object (from cellDates: true / raw: true)
    if (dateVal instanceof Date) {
        if (!isNaN(dateVal.getTime())) {
            const y = dateVal.getFullYear();
            return y > 1900 ? y : null;
        }
        return null;
    }

    // 2. Number — could be Excel serial date (days since 1900-01-01)
    if (typeof dateVal === 'number' && dateVal > 30000 && dateVal < 100000) {
        const d = new Date((dateVal - 25569) * 86400000);
        if (!isNaN(d.getTime())) return d.getFullYear();
    }

    const s = String(dateVal).trim();
    if (!s) return null;

    // 3. Numeric string — Excel serial date (may have comma/period thousands separator)
    const sClean = s.replace(/[,\s]/g, '');
    if (/^\d+(\.\d+)?$/.test(sClean)) {
        const num = parseFloat(sClean);
        if (num > 30000 && num < 100000) {
            const d = new Date((num - 25569) * 86400000);
            if (!isNaN(d.getTime())) return d.getFullYear();
        }
    }

    // 4. DD-MM-YYYY, DD/MM/YYYY, MM/DD/YYYY, DD.MM.YYYY (4-digit year last)
    const m1 = s.match(/(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{4})/);
    if (m1) return parseInt(m1[3]);

    // 5. YYYY-MM-DD (ISO, may have time suffix like T00:00:00)
    const m2 = s.match(/^(\d{4})[\-\/\.](\d{1,2})[\-\/\.](\d{1,2})/);
    if (m2) return parseInt(m2[1]);

    // 6. M/D/YY or MM/DD/YY or DD.MM.YY (2-digit year)
    const m3 = s.match(/(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{2})(?:\b|$)/);
    if (m3) {
        let yr = parseInt(m3[3]);
        yr = yr < 50 ? 2000 + yr : 1900 + yr;
        return yr;
    }

    // 7. Month-name formats: "02-Nov-2024", "Nov 2, 2024", Date.toString()
    const m4 = s.match(/\b(20\d{2}|19\d{2})\b/);
    if (m4) return parseInt(m4[1]);

    // 8. Fallback: JS Date constructor
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        return y > 1900 ? y : null;
    }

    return null;
}

// Parse a raw date value (Date, Excel serial, string) into a JS Date object or null
function _parseToDateObj(v) {
    if (v == null) return null;
    if (v instanceof Date && !isNaN(v.getTime())) return v;
    if (typeof v === 'number' && v > 30000 && v < 100000) {
        const d = new Date((v - 25569) * 86400000); return isNaN(d.getTime()) ? null : d;
    }
    const s = String(v).trim(); if (!s) return null;
    // DD-MM-YYYY or DD/MM/YYYY
    const m1 = s.match(/(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{4})/);
    if (m1) { const d = new Date(parseInt(m1[3]), parseInt(m1[2]) - 1, parseInt(m1[1])); return isNaN(d.getTime()) ? null : d; }
    // DD-MM-YY
    const m2 = s.match(/(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{2})(?:\b|$)/);
    if (m2) { let yr = parseInt(m2[3]); yr = yr < 50 ? 2000 + yr : 1900 + yr; const d = new Date(yr, parseInt(m2[2]) - 1, parseInt(m2[1])); return isNaN(d.getTime()) ? null : d; }
    // Fallback: JS Date constructor
    const d = new Date(s); return isNaN(d.getTime()) ? null : d;
}

// --- Classify auth items: IMG (CAJA) vs BOX (FOLIO) ---
const _AUTH_IMG_PATTERNS = [
    /ct\s*scan/i, /cat\s*scan/i, /image\s*transfer/i,
    /tomograf/i, /recist|response\s*eval/i,
];
const _AUTH_BOX_PATTERNS = [
    /chemother|quimioter|ciclo|cycle|infusi[oó]n|drug\s*admin/i,
];
function _classifyPagoGroup(group) {
    const raw = String(group || '').trim();
    if (!raw) return 'ADMIN';
    if (/^sc$|site\s*cost/i.test(raw)) return 'SC';
    return 'CYCLE';
}
function _classifyAuthType(items) {
    const prodItems = items.filter(it => {
        const d = (it.desc || '').toLowerCase();
        return !/site\s*valid|additional\s*survival|survival\s*follow|follow\s*up\s*visit|vital\s*status/i.test(d);
    });
    if (!prodItems.length) return { type: 'UNKNOWN', origenFilter: null };

    const cycleItems = prodItems.filter(it => _classifyPagoGroup(it.paymentGroup) === 'CYCLE');
    const scItems = prodItems.filter(it => _classifyPagoGroup(it.paymentGroup) === 'SC');
    const adminItems = prodItems.filter(it => _classifyPagoGroup(it.paymentGroup) === 'ADMIN');

    // GRUPO rules:
    // 1. SC = Site Cost
    // 2. Any other non-empty value = ciclos => folios asociados
    // 3. Empty = gastos administrativos
    if (cycleItems.length && (scItems.length || adminItems.length)) return { type: 'MIXED', origenFilter: null };
    if (cycleItems.length) return { type: 'BOX', origenFilter: 'FOLIO' };
    if (scItems.length) return { type: 'SC', origenFilter: null };
    if (adminItems.length) return { type: 'ADMIN', origenFilter: null };

    const hasIMG = prodItems.some(it => _AUTH_IMG_PATTERNS.some(rx => rx.test(it.desc)));
    const hasBOX = prodItems.some(it => _AUTH_BOX_PATTERNS.some(rx => rx.test(it.desc)));
    if (hasIMG && !hasBOX) return { type: 'IMG', origenFilter: 'CAJA' };
    if (hasBOX && !hasIMG) return { type: 'BOX', origenFilter: 'FOLIO' };
    if (hasIMG && hasBOX) return { type: 'MIXED', origenFilter: null };
    return { type: 'UNKNOWN', origenFilter: null };
}

function _normalizeCycleToken(value) {
    return String(value || '')
        .toUpperCase()
        .replace(/SCREENING/g, 'SCR')
        .replace(/[^A-Z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function _extractCycleTokenFromAuth(authItem) {
    const candidates = [authItem?.paymentGroup, authItem?.desc, authItem?.paymentDesc]
        .map(v => String(v || '').trim())
        .filter(Boolean);
    for (const value of candidates) {
        const norm = _normalizeCycleToken(value);
        const namedCycle = norm.match(/\b(EOT|SFU|EFF\s*FU|SFTY\s*FU|AD\s*RCVRY(?:\s*FU)?)\b/i);
        if (namedCycle && namedCycle[1]) {
            return namedCycle[1].toUpperCase().replace(/\s+/g, ' ').trim();
        }
        const match = norm.match(/\b(SCR|C\s*\d+(?:\s*D\s*\d+)?)\b/i);
        if (match && match[1]) {
            return match[1].toUpperCase().replace(/\s+/g, ' ').trim();
        }
    }
    return '';
}

function _isCycleLikeAuthItem(authItem) {
    // Explicit SC rows must stay as Site Cost rows (e.g., Re Screen*),
    // even if auxiliary columns contain SCR-like tokens.
    if (_classifyPagoGroup(authItem?.paymentGroup) === 'SC') return false;

    const token = _extractCycleTokenFromAuth(authItem);
    if (token && (/^C\s*\d+(?:\s*D\s*\d+)?$/i.test(token) || /^(SCR|EOT|SFU|EFF\s*FU|SFTY\s*FU|AD\s*RCVRY(?:\s*FU)?)$/i.test(token))) {
        return true;
    }
    return _classifyPagoGroup(authItem?.paymentGroup) === 'CYCLE';
}

function _resolveBudgetArmKeyFromSubject(studyName, authItem) {
    const fallbackArm = authItem?.armKey || '';
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    if (!d || typeof getStudyPatients !== 'function') return fallbackArm;

    const subjectNorm = _normalizeBudgetScreening(authItem?.subjectId || '');
    if (!subjectNorm) return fallbackArm;

    const studyPatients = getStudyPatients(studyName) || [];
    const patient = studyPatients.find(p => _normalizeBudgetScreening(p?.screening || p?.id || '') === subjectNorm);
    if (!patient) return fallbackArm;

    const assignedArm = _getAssignedBudgetArm(d, patient);
    return assignedArm || fallbackArm;
}

function _ensureBudgetPatientsForCurrentArm(d, studyName) {
    if (!d || !Array.isArray(d.cycles)) return;
    const studyPatients = (typeof getStudyPatients === 'function' && studyName)
        ? (getStudyPatients(studyName) || [])
        : [];
    const visiblePatients = _getBudgetVisiblePatients(d, studyPatients);
    d.patients = visiblePatients.map(p => {
        const patientKey = _getBudgetPatientKey(p);
        const existing = (d._prevPatients || []).find(ep => _getBudgetPatientKey(ep) === patientKey);
        return {
            name: p.nombre,
            id: p.screening || '',
            rut: p.rut || '',
            viaAdmin: p.viaAdmin || '',
            assignment: _getAssignedBudgetArm(d, p),
            values: existing ? existing.values : d.cycles.map(() => null)
        };
    });
    d._prevPatients = d.patients;
}

function _autoMarkBudgetTicketForAuthCycle(studyName, d, authItem, cycleIdx, resolvedArmKey) {
    if (!d || cycleIdx < 0) return false;
    const subjectNorm = _normalizeBudgetScreening(authItem?.subjectId || '');
    if (!subjectNorm) return false;

    if (!d._facturado) d._facturado = {};
    if (!d.patientArmAssignments || typeof d.patientArmAssignments !== 'object') d.patientArmAssignments = {};

    // Ensure the subject is assigned to the resolved arm so it appears in the correct branch.
    if (typeof getStudyPatients === 'function' && studyName && resolvedArmKey) {
        const studyPatients = getStudyPatients(studyName) || [];
        const subjectPatient = studyPatients.find(p => _normalizeBudgetScreening(p?.screening || p?.id || '') === subjectNorm);
        if (subjectPatient) {
            const patientKey = _getBudgetPatientKey(subjectPatient);
            if (patientKey) d.patientArmAssignments[patientKey] = resolvedArmKey;
        }
    }

    _ensureBudgetPatientsForCurrentArm(d, studyName);
    const patient = (d.patients || []).find(p => _normalizeBudgetScreening(p?.id || p?.screening || '') === subjectNorm);
    if (!patient) return false;

    const factKey = _getBudgetFacturadoKey(patient, cycleIdx);
    if (d._facturado[factKey]) return false;
    d._facturado[factKey] = true;
    return true;
}

function _getBudgetFacturadoPerCycle(d) {
    if (!d || !Array.isArray(d.cycles)) return [];
    if (!d.patients || !d.patients.length) {
        const studyName = _selectedPagoStudy || _selectedBudgetStudy;
        const sp = studyName ? _getBudgetVisiblePatients(d, getStudyPatients(studyName)) : [];
        d.patients = sp.map(p => ({ name: p.nombre, id: p.screening || '', values: d.cycles.map(() => null) }));
    }
    return d.cycles.map((_, ci) => {
        let count = 0;
        if (d._facturado) {
            d.patients.forEach(p => {
                if (d._facturado[_getBudgetFacturadoKey(p, ci)]) count++;
            });
        }
        return count;
    });
}

function _getBudgetCycleAuthMatch(studyName, authItem) {
    const resolvedArmKey = _resolveBudgetArmKeyFromSubject(studyName, authItem);
    return _withBudgetArmContext(studyName, resolvedArmKey, d => {
        if (!d || !Array.isArray(d.cycles) || !d.cycles.length) return null;
        if (!_isCycleLikeAuthItem(authItem)) return null;

        const cycleToken = _extractCycleTokenFromAuth(authItem);
        const descNorm = _normalizeCycleToken(cycleToken || authItem.desc);
        if (!descNorm && !cycleToken) return null;

        let cycleIdx = d.cycles.findIndex(c => _normalizeCycleToken(c) === descNorm);
        if (cycleIdx < 0) {
            const m = (cycleToken || descNorm).match(/\b(SCR|C\s*\d+(?:\s*D\s*\d+)?|EOT|SFU|EFF\s*FU|SFTY\s*FU|AD\s*RCVRY(?:\s*FU)?)\b/);
            const token = (m && m[1] ? m[1] : (cycleToken || descNorm || '')).replace(/\s+/g, ' ').trim();
            if (token) {
                cycleIdx = d.cycles.findIndex(c => {
                    const cNorm = _normalizeCycleToken(c);
                    if (!cNorm) return false;
                    if (cNorm === token || cNorm.startsWith(token + ' ') || token.startsWith(cNorm + ' ')) return true;
                    // SCR can appear as labels like "RE SCREEN", "RE SCR", etc.
                    if (token === 'SCR' && /\bSCR\b/.test(cNorm)) return true;
                    // Generic fallback for extended cycle labels that still contain the token.
                    if (token.length >= 4 && cNorm.includes(token)) return true;
                    return false;
                });
            }
        }
        if (cycleIdx < 0) return null;

        const ticketMarked = _autoMarkBudgetTicketForAuthCycle(studyName, d, authItem, cycleIdx, resolvedArmKey || d.selectedArmKey || '');
        
        // Calculate per-patient value (Unit Cost + 20% OVH) instead of total facturado
        let baseUnit = 0;
        if (d.occurrenceMode && Array.isArray(d.roles) && d.roles.length) {
            baseUnit = d.roles.reduce((sum, r) => sum + (r.values[cycleIdx] || 0), 0);
        } else {
            const planned = _getBudgetPlannedCycleTotals(d);
            baseUnit = planned[cycleIdx] || 0;
        }
        
        let amount = Math.round(baseUnit * 1.2);
        if (!amount) return null;
        return {
            label: `Budget MSD TOTAL COST ${d.cycles[cycleIdx]}`,
            amount: amount,
            source: 'budget-cycle',
            cycleToken: _extractCycleTokenFromAuth(authItem) || _normalizeCycleToken(d.cycles[cycleIdx]),
            armKey: resolvedArmKey || d.selectedArmKey || '',
            ticketMarked
        };
    });
}

function _findContractCycleItem(contractItems, cycleToken) {
    if (!Array.isArray(contractItems) || !contractItems.length || !cycleToken) return null;
    const token = _normalizeCycleToken(cycleToken);
    if (!token) return null;

    // Named/non-numeric cycles (SCR, EOT, SFU, etc.) must be valued from Budget cycle (with OVH),
    // not from textual contract line items.
    if (!/^C\s*\d+(?:\s*D\s*\d+)?$/i.test(token)) return null;

    let best = null;
    let score = 0;
    contractItems.forEach(item => {
        const codeNorm = _normalizeCycleToken(item?.code || '');
        const descNorm = _normalizeCycleToken(item?.description || '');
        let s = 0;
        if (codeNorm && (codeNorm === token || codeNorm.includes(token) || token.includes(codeNorm))) s = 100;
        else if (descNorm && (descNorm === token || descNorm.includes(token) || token.includes(descNorm))) s = 90;
        if (s > score) {
            score = s;
            best = item;
        }
    });
    return score >= 90 ? best : null;
}

function _getBudgetSiteCostAuthMatch(studyName, authItem) {
    const resolvedArmKey = _resolveBudgetArmKeyFromSubject(studyName, authItem);
    return _withBudgetArmContext(studyName, resolvedArmKey, d => {
        const siteCosts = d && Array.isArray(d.siteCosts) ? d.siteCosts : [];
        if (!siteCosts.length) return null;
        if (_classifyPagoGroup(authItem.paymentGroup) !== 'SC') return null;

        const singleMatch = (authPattern, budgetPattern, label) => {
            if (!authPattern.test(authItem.desc || '')) return null;
            const item = siteCosts.find(sc => budgetPattern.test(sc.procedure || ''));
            if (!item) return null;
            const cost = item.unitCost > 0 ? item.unitCost : 0;
            return {
                label: item.procedure || label,
                amount: Math.round(cost * (authItem.qty || 1)),
                source: 'budget-site-cost',
                armKey: resolvedArmKey || d.selectedArmKey || ''
            };
        };
        const sumMatch = (authPattern, budgetPatterns, label) => {
            if (!authPattern.test(authItem.desc || '')) return null;
            let total = 0;
            let matched = 0;
            budgetPatterns.forEach(pattern => {
                const item = siteCosts.find(sc => pattern.test(sc.procedure || ''));
                if (item && item.unitCost > 0) {
                    total += item.unitCost;
                    matched++;
                }
            });
            if (!matched || total <= 0) return null;
            const matchedItems = [];
            budgetPatterns.forEach(pattern => {
                const item = siteCosts.find(sc => pattern.test(sc.procedure || ''));
                if (item && item.unitCost > 0) matchedItems.push(item.procedure);
            });
            return {
                label: matchedItems.length ? matchedItems.join('\n') : label,
                amount: Math.round(total * (authItem.qty || 1)),
                source: 'budget-site-cost',
                armKey: resolvedArmKey || d.selectedArmKey || ''
            };
        };

        const screenFailure = singleMatch(/screen\s*fail(?:ure|ures)?/i, /screen\s*fail(?:ure|ures)?/i, 'Screen Failures');
        if (screenFailure) return screenFailure;

        const boneScan = sumMatch(
            /bone\s*scan/i,
            [/bone.*scan|bone.*scintigraphy/i, /interpretation.*bone\s*scan/i],
            'Budget Site Cost: Bone Scan + Interpretation'
        );
        if (boneScan) return boneScan;

        const ctTriple = sumMatch(
            /ct\s*scan.*chest.*abd.*pelv|ct\s*scan.*t[oó]rax.*abd.*pelv/i,
            [
                /^(?!.*interpret)(?!.*combined).*(?:ct\s*scan[,;]?\s*chest|tomograph.*(?:thorax|thorac|chest))/i,
                /interpretation.*(?:chest\s*ct\s*scan|tomograph.*(?:thorax|thorac|chest))/i,
                /^(?!.*interpret)(?!.*combined).*(?:ct\s*scan[,;]?\s*abdomen|tomograph.*abdomen)/i,
                /interpretation.*(?:abdomen\s*ct\s*scan|tomograph.*abdomen)/i,
                /^(?!.*interpret)(?!.*combined).*(?:ct\s*scan[,;]?\s*pelvis|tomograph.*pelvi)/i,
                /interpretation.*(?:pelvis?\s*ct\s*scan|tomograph.*pelvi)/i,
                /recist/i,
                /image\s*transfer(?!.*\b1\s*exam\b).*(?:ct|mri|package|timepoint|exam)/i
            ],
            'Budget Site Cost: CT Chest + Abdomen + Pelvis + Interpretaciones + RECIST + Image Transfer'
        );
        if (ctTriple) return ctTriple;

        const direct = siteCosts.find(sc => {
            const a = _normForMatch(authItem.desc || '');
            const b = _normForMatch(sc.procedure || '');
            return a && b && (a === b || a.includes(b) || b.includes(a));
        });
        if (direct && direct.unitCost > 0) {
            return {
                label: direct.procedure,
                amount: Math.round(direct.unitCost * (authItem.qty || 1)),
                source: 'budget-site-cost',
                armKey: resolvedArmKey || d.selectedArmKey || ''
            };
        }

        return null;
    });
}

function _getBudgetAuthMatch(studyName, authItem) {
    return _getBudgetCycleAuthMatch(studyName, authItem)
        || _getBudgetSiteCostAuthMatch(studyName, authItem)
        || null;
}

function _normalizePagoDiff(value) {
    const num = Math.round(Number(value) || 0);
    return Math.abs(num) <= 1 ? 0 : num;
}

/* ─── Budget Cycle Assignment Modal ─── */

function _openBudgetCycleAssignModal(autoTriggered) {
    const overlay = document.getElementById('budget-cycle-assign-overlay');
    if (!overlay) return;
    const studyName = _selectedPagoStudy;
    if (!PAGO_SPONSOR_AUTH || !PAGO_SPONSOR_AUTH.items || !PAGO_SPONSOR_AUTH.items.length) {
        if (!autoTriggered) showUpdateMessage('⚠️ No hay autorización cargada');
        return;
    }
    const cycleItems = PAGO_SPONSOR_AUTH.items.filter(it => _classifyPagoGroup(it.paymentGroup) === 'CYCLE');
    const subjectIds = [...new Set(cycleItems.map(it => it.subjectId).filter(Boolean))];
    if (!subjectIds.length && !autoTriggered) {
        showUpdateMessage('⚠️ No hay ítems de tipo Ciclo en la autorización cargada');
        return;
    }
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    const hasBudget = !!(d && Array.isArray(d.armOrder) && d.armOrder.length);
    const subtitle = document.getElementById('bcam-subtitle');
    if (subtitle) subtitle.textContent = `${studyName || 'Sin estudio'} · ${PAGO_SPONSOR_AUTH.filename || ''} · ${subjectIds.length} sujeto(s) con ciclos`;
    _renderBudgetCycleAssignTable(studyName, d, cycleItems, subjectIds, hasBudget);
    overlay.style.display = 'flex';
}

function _closeBudgetCycleAssignModal() {
    const overlay = document.getElementById('budget-cycle-assign-overlay');
    if (overlay) overlay.style.display = 'none';
}

function _renderBudgetCycleAssignTable(studyName, d, cycleItems, subjectIds, hasBudget) {
    const body = document.getElementById('bcam-body');
    if (!body) return;
    if (!subjectIds.length) {
        body.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:32px 0;font-size:13px;"><i class="fas fa-info-circle" style="margin-right:6px;"></i>No hay ítems de tipo Ciclo en la autorización</p>';
        return;
    }
    if (!hasBudget) {
        body.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:32px 0;font-size:13px;"><i class="fas fa-exclamation-triangle" style="color:#f59e0b;margin-right:6px;"></i>No hay Budget cargado para <strong>${studyName || 'este estudio'}</strong>.<br><span style="font-size:11px;display:block;margin-top:8px;">Carga el Budget del estudio para poder asignar ciclos.</span></div>`;
        return;
    }
    const studyPatients = (typeof getStudyPatients === 'function' && studyName) ? (getStudyPatients(studyName) || []) : [];
    d._facturado = d._facturado || {};
    // Build per-subject rows
    const rows = subjectIds.map(sid => {
        const authItems4sub = cycleItems.filter(it => it.subjectId === sid);
        const armKey = _resolveBudgetArmKeyFromSubject(studyName, authItems4sub[0]) || d.selectedArmKey || d.armOrder[0] || 'default';
        const arm = d.arms[armKey] || d.arms[d.armOrder[0]] || {};
        const armCycles = Array.isArray(arm.cycles) ? arm.cycles : (d.cycles || []);
        const armLabel = arm.label || armKey;
        const sidNorm = _normalizeBudgetScreening(sid);
        const studyPat = studyPatients.find(p => _normalizeBudgetScreening(p?.screening || p?.id || '') === sidNorm);
        return { sid, armKey, armCycles, armLabel, studyPat };
    });
    // Union of all arm cycles (ordered by first appearance)
    const seenCycles = new Set();
    const allCycles = [];
    rows.forEach(r => r.armCycles.forEach(c => { if (!seenCycles.has(c)) { seenCycles.add(c); allCycles.push(c); } }));
    if (!allCycles.length) {
        body.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:32px 0;font-size:13px;"><i class="fas fa-info-circle" style="margin-right:6px;"></i>El Budget no tiene ciclos definidos</p>';
        return;
    }
    let html = `<div style="margin-bottom:10px;font-size:11px;color:var(--text-muted);"><i class="fas fa-info-circle" style="margin-right:5px;color:#60a5fa;"></i>Marque los ciclos autorizados para cada Subject. Los cambios se guardan en el Budget al presionar <strong>Aplicar</strong>.</div>`;
    html += `<div style="overflow-x:auto;"><table style="border-collapse:collapse;width:100%;font-size:11px;"><thead><tr style="background:var(--bg-secondary);">`;
    html += `<th style="text-align:left;padding:8px 10px;border:1px solid var(--border);white-space:nowrap;min-width:80px;">Subject</th>`;
    html += `<th style="text-align:left;padding:8px 10px;border:1px solid var(--border);white-space:nowrap;font-size:10px;">Arm / Rama</th>`;
    allCycles.forEach(c => {
        html += `<th style="text-align:center;padding:6px 8px;border:1px solid var(--border);white-space:nowrap;font-size:10px;">${c}</th>`;
    });
    html += `</tr></thead><tbody>`;
    rows.forEach((row, ri) => {
        const rowBg = ri % 2 === 0 ? 'transparent' : 'var(--bg-secondary)';
        html += `<tr style="background:${rowBg};">` ;
        html += `<td style="padding:6px 10px;border:1px solid var(--border);font-weight:600;">${row.sid}</td>`;
        const armColor = row.studyPat ? 'var(--text-primary)' : '#f59e0b';
        html += `<td style="padding:6px 10px;border:1px solid var(--border);font-size:10px;color:${armColor};">${row.armLabel}${!row.studyPat ? ' ⚠️' : ''}</td>`;
        allCycles.forEach(cycleLabel => {
            const cycleIdx = row.armCycles.indexOf(cycleLabel);
            if (cycleIdx < 0) {
                html += `<td style="text-align:center;padding:4px;border:1px solid var(--border);background:rgba(128,128,128,0.07);"><span style="font-size:9px;color:var(--text-muted);">—</span></td>`;
                return;
            }
            if (!row.studyPat) {
                html += `<td style="text-align:center;padding:4px;border:1px solid var(--border);"><input type="checkbox" class="bcam-cb" data-subject="${row.sid}" data-cycle-label="${cycleLabel}" data-cycle-idx="${cycleIdx}" data-arm="${row.armKey}" disabled style="cursor:not-allowed;opacity:0.35;"></td>`;
                return;
            }
            const factKey = _getBudgetFacturadoKey(row.studyPat, cycleIdx);
            const checked = !!d._facturado[factKey];
            html += `<td style="text-align:center;padding:4px;border:1px solid var(--border);"><input type="checkbox" class="bcam-cb" data-subject="${row.sid}" data-cycle-label="${cycleLabel}" data-cycle-idx="${cycleIdx}" data-arm="${row.armKey}" ${checked ? 'checked' : ''} style="cursor:pointer;width:14px;height:14px;"></td>`;
        });
        html += `</tr>`;
    });
    html += `</tbody></table></div>`;
    body.innerHTML = html;
    const statusEl = document.getElementById('bcam-status');
    if (statusEl) statusEl.textContent = `${rows.length} sujeto(s) · ${allCycles.length} ciclo(s) en Budget`;
}

function _applyBudgetCycleAssignments() {
    const studyName = _selectedPagoStudy;
    const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
    if (!d) { showUpdateMessage('⚠️ No hay Budget cargado para el estudio activo'); return; }
    d._facturado = d._facturado || {};
    const studyPatients = (typeof getStudyPatients === 'function' && studyName) ? (getStudyPatients(studyName) || []) : [];
    const checkboxes = document.querySelectorAll('.bcam-cb');
    // First pass: collect all factKeys affected by the modal to reset them cleanly
    const affectedKeys = new Set();
    checkboxes.forEach(cb => {
        if (cb.disabled) return;
        const sid = cb.dataset.subject;
        const cycleIdx = parseInt(cb.dataset.cycleIdx, 10);
        if (!sid || isNaN(cycleIdx)) return;
        const sidNorm = _normalizeBudgetScreening(sid);
        const studyPat = studyPatients.find(p => _normalizeBudgetScreening(p?.screening || p?.id || '') === sidNorm);
        if (!studyPat) return;
        affectedKeys.add(_getBudgetFacturadoKey(studyPat, cycleIdx));
    });
    affectedKeys.forEach(k => { delete d._facturado[k]; });
    // Second pass: set checked entries
    let markedCount = 0;
    checkboxes.forEach(cb => {
        if (cb.disabled || !cb.checked) return;
        const sid = cb.dataset.subject;
        const cycleIdx = parseInt(cb.dataset.cycleIdx, 10);
        if (!sid || isNaN(cycleIdx)) return;
        const sidNorm = _normalizeBudgetScreening(sid);
        const studyPat = studyPatients.find(p => _normalizeBudgetScreening(p?.screening || p?.id || '') === sidNorm);
        if (!studyPat) return;
        d._facturado[_getBudgetFacturadoKey(studyPat, cycleIdx)] = true;
        markedCount++;
    });
    _saveBudgetsToStorage();
    _closeBudgetCycleAssignModal();
    if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.items && PAGO_SPONSOR_AUTH.items.length) {
        _comparePagoSponsorWithContract();
        renderPagoSponsorView();
    }
    if (studyName === _selectedBudgetStudy) renderBudgetView();
    showUpdateMessage(`✅ Ciclos asignados: ${markedCount} ciclo(s) marcado(s) en Budget`);
}

function confirmAuthUpload() {
    if (!_authModalSelectedStudy || !_authModalFile) return;
    // Set the selected study
    _selectedPagoStudy = _authModalSelectedStudy;
    // Sync cards
    _renderPagoStudyCards();
    // Process the file
    _processAuthFile(_authModalFile);
    closeAuthUploadModal();
}

// --- PDF table parser for sponsor payment PDFs ---
async function _parsePdfAuthFile(file) {
    const statusEl = document.getElementById('ps-file-status');
    if (!window.pdfjsLib) { if (statusEl) statusEl.textContent = 'PDF.js no disponible'; return; }
    try {
        if (statusEl) statusEl.textContent = 'Procesando PDF...';
        const ab = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: ab }).promise;

        const _normPdf = s => String(s || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

        const _parsePdfAmount = value => {
            const s = String(value || '').trim().replace(/\s/g, '');
            if (!s) return 0;
            // Chilean format: 1.234.567,00  |  US format: 1,234,567.00
            // Detect decimal separator: if last separator followed by ≤2 digits → it's decimal
            const m = s.match(/^[^0-9]*?([\d.,]+)[^0-9]*$/);
            let num = m ? m[1] : s;
            const lastDotIdx = num.lastIndexOf('.');
            const lastComIdx = num.lastIndexOf(',');
            if (lastComIdx > lastDotIdx) {
                // comma is the decimal separator (CL format)
                num = num.replace(/\./g, '').replace(',', '.');
            } else {
                // dot is decimal separator (or no decimal at all)
                num = num.replace(/,/g, '');
            }
            return parseFloat(num.replace(/[^0-9.\-]/g, '')) || 0;
        };

        // Extract all text items page-by-page, keeping page index for row grouping
        const allItems = [];
        for (let p = 1; p <= pdf.numPages; p++) {
            const page = await pdf.getPage(p);
            const tc = await page.getTextContent();
            // PDF Y: origin bottom-left, increases upward — we convert to visual top-down
            const vp = page.getViewport({ scale: 1 });
            const pageH = vp.height;
            (tc.items || []).forEach(it => {
                const text = String(it.str || '').trim();
                if (!text) return;
                allItems.push({
                    x: it.transform[4],
                    // visual top-down Y so rows can be found by ascending index
                    y: pageH - it.transform[5],
                    page: p,
                    text
                });
            });
        }
        if (!allItems.length) { if (statusEl) statusEl.textContent = 'PDF vacío'; return; }
        console.log('[PDF] Items extracted:', allItems.length, '|', file.name);

        // Sort items top-to-bottom, left-to-right
        allItems.sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);

        // Group into rows — 5 px Y-tolerance, per page
        const rows = [];
        allItems.forEach(item => {
            let row = rows.find(r => r.page === item.page && Math.abs(r.y - item.y) <= 5);
            if (!row) { row = { y: item.y, page: item.page, cells: [] }; rows.push(row); }
            row.cells.push({ x: item.x, text: item.text });
        });
        rows.sort((a, b) => a.page - b.page || a.y - b.y);
        rows.forEach(r => r.cells.sort((a, b) => a.x - b.x));
        console.log('[PDF] Rows grouped:', rows.length);
        rows.slice(0, 25).forEach((r, i) =>
            console.log(`[PDF]  row[${i}] y=${r.y.toFixed(0)} p${r.page}: ${r.cells.map(c => c.text).join(' | ')}`)
        );

        // Column keyword matchers
        const _isSubjectCol = n => /paciente|subject|patient|n de paciente/.test(n);
        const _isDateCol    = n => /\bfecha\b|\bdate\b/.test(n);
        const _isDescCol    = n => /descripci|visita|description/.test(n);
        const _isProcCol    = n => /procedimiento|procedure|prestacion|codigo|code/.test(n);
        const _isTotalCol   = n => /\btotal\b|\bmonto\b|\bimporte\b|\bamount\b|\busd\b|\bclp\b/.test(n);

        // Find header row: row with highest score of matches across these keywords
        let headerRowIdx = 0, bestScore = 0;
        for (let i = 0; i < Math.min(rows.length, 30); i++) {
            const allText = rows[i].cells.map(c => _normPdf(c.text)).join(' ');
            let score = 0;
            if (_isSubjectCol(allText)) score++;
            if (_isDateCol(allText)) score++;
            if (_isDescCol(allText)) score++;
            if (_isProcCol(allText)) score++;
            if (_isTotalCol(allText)) score++;
            if (score > bestScore) { bestScore = score; headerRowIdx = i; }
        }
        console.log('[PDF] Header row idx:', headerRowIdx, '| score:', bestScore, '|', rows[headerRowIdx].cells.map(c => c.text).join(' | '));

        // Collect column anchors from header row AND adjacent rows (Y ± 10px from header)
        const hdr = rows[headerRowIdx];
        const headerAnchors = {};
        const headerCandidateRows = rows.filter(r => r.page === hdr.page && Math.abs(r.y - hdr.y) <= 10);
        headerCandidateRows.forEach(r => {
            r.cells.forEach(cell => {
                const norm = _normPdf(cell.text);
                if (!headerAnchors.subject && _isSubjectCol(norm)) headerAnchors.subject = cell.x;
                if (!headerAnchors.date    && _isDateCol(norm))    headerAnchors.date    = cell.x;
                if (!headerAnchors.desc    && _isDescCol(norm))    headerAnchors.desc    = cell.x;
                if (!headerAnchors.proc    && _isProcCol(norm))    headerAnchors.proc    = cell.x;
                if (!headerAnchors.total   && _isTotalCol(norm))   headerAnchors.total   = cell.x;
            });
        });

        // If total column not found by keyword, use rightmost cell in header area
        if (!Number.isFinite(headerAnchors.total)) {
            const allXInHeader = headerCandidateRows.flatMap(r => r.cells.map(c => c.x));
            if (allXInHeader.length) headerAnchors.total = Math.max(...allXInHeader);
            console.warn('[PDF] Total column not detected by keyword — using rightmost X:', headerAnchors.total);
        }

        const orderedColumns = [
            { key: 'subject', label: 'N.° de paciente',         x: headerAnchors.subject },
            { key: 'date',    label: 'Fecha de la visita',       x: headerAnchors.date    },
            { key: 'desc',    label: 'Descripción de la visita', x: headerAnchors.desc    },
            { key: 'proc',    label: 'Procedimiento',            x: headerAnchors.proc    },
            { key: 'total',   label: 'Total',                    x: headerAnchors.total   }
        ].filter(col => Number.isFinite(col.x)).sort((a, b) => a.x - b.x);
        console.log('[PDF] Columns:', orderedColumns.map(c => `${c.key}@${Math.round(c.x)}`).join(', '));

        const hasTotal   = orderedColumns.some(c => c.key === 'total');
        const hasContent = orderedColumns.some(c => c.key === 'desc' || c.key === 'subject');
        if (!hasTotal || !hasContent) {
            console.error('[PDF] Cannot detect column structure. Anchors:', headerAnchors);
            if (statusEl) statusEl.textContent = 'No se detectaron columnas del PDF — ver consola del navegador';
            return;
        }

        const withBounds = orderedColumns.map((col, idx) => ({
            ...col,
            minX: idx === 0 ? -Infinity : (orderedColumns[idx - 1].x + col.x) / 2,
            maxX: idx < orderedColumns.length - 1 ? (col.x + orderedColumns[idx + 1].x) / 2 : Infinity
        }));
        const headers = orderedColumns.map(c => c.label);

        // Detect currency from rows before the header
        let pdfCurrency = '';
        rows.slice(0, headerRowIdx).forEach(r => {
            if (pdfCurrency) return;
            const line = r.cells.map(c => c.text).join(' ');
            const cm = line.match(/Moneda\s*:\s*(\w+)|Currency\s*:\s*(\w+)|\b(USD|CLP|EUR)\b/i);
            if (cm) pdfCurrency = (cm[1] || cm[2] || cm[3] || '').toUpperCase();
        });

        // Scan ALL rows for IQVIA reference number (may appear in header or footer section)
        // Strategy: multi-pass scan covering common label variants and split-row cases.
        let pdfRefNum = '';
        const _allRowTexts = rows.map(r => r.cells.map(c => c.text).join(' '));
        const _fullDocText = _allRowTexts.join('\n');
        // Combined label pattern covering common variants:
        //   "Número de referencia", "N.° de referencia", "N° de referencia", "Nro. de referencia"
        //   "Reference Number/Num", "Payment Activity Number/ID", "Invoice Number"
        const _refLabelRx = /n(?:[uú]mero|ro\.?|[°º]\s*°?)\s*de\s*referencia|n\.\s*°\s*de\s*referencia|reference\s*(?:number|n[uú]m(?:ero)?)|payment\s*(?:activity\s*)?(?:number|id)|invoice\s*(?:number|n[uú]m(?:ero)?)/i;
        // Pass 1: label + number on same logical line (allows "de IQVIA:" or similar between)
        const _refSingleRm = _fullDocText.match(new RegExp(
            _refLabelRx.source + '[^\\d\\n]{0,60}(\\d{4,12})', 'i'));
        if (_refSingleRm) pdfRefNum = _refSingleRm[1];
        // Pass 2: label on one row, number within the next 3 rows
        if (!pdfRefNum) {
            for (let _ri = 0; _ri < _allRowTexts.length; _ri++) {
                if (_refLabelRx.test(_allRowTexts[_ri])) {
                    const _window = _allRowTexts.slice(_ri, _ri + 4).join(' ');
                    const _nm = _window.match(/\b(\d{5,8})\b/);
                    if (_nm) { pdfRefNum = _nm[1]; break; }
                }
            }
        }
        // Pass 3: standalone 5-8 digit number in pre-header rows that isn't a year (20xx/19xx)
        if (!pdfRefNum) {
            for (let _ri = 0; _ri < Math.min(headerRowIdx + 5, _allRowTexts.length); _ri++) {
                const _m3s = _allRowTexts[_ri].match(/\b(\d{5,8})\b/g);
                if (_m3s) {
                    const _cand = _m3s.find(n => !/^(?:20|19)\d{2}$/.test(n));
                    if (_cand) { pdfRefNum = _cand; break; }
                }
            }
        }
        console.log('[PDF] RefNum scan —', pdfRefNum ? `found: ${pdfRefNum}` : 'not found (checked ' + _allRowTexts.length + ' rows)');

        // Parse data rows (all rows after header row, across all pages)
        const dataRows = [];
        let pdfRetencionesPct = 0, pdfRetencionesAmount = 0, pdfTotalFactura = 0, pdfSubtotal = 0;
        rows.slice(headerRowIdx + 1).forEach(row => {
            const joined = row.cells.map(c => c.text).join(' ');
            const normJoined = _normPdf(joined);
            if (!normJoined || normJoined.length < 2) return;
            // Footer/summary rows
            if (/\bsubtotal\b/.test(normJoined) && !/menos/.test(normJoined)) {
                const nm = joined.match(/([\d.,]+)\s*$/);
                if (nm) pdfSubtotal = _parsePdfAmount(nm[1]);
                return;
            }
            if (/retenciones?.*contrato|retenciones?.*por|less.*withhold/i.test(normJoined)) {
                const pm = joined.match(/([\d.,]+)\s*%/);
                if (pm) pdfRetencionesPct = parseFloat(pm[1].replace(',', '.')) || 0;
                const am = joined.match(/([\d.,]+)\s*$/);
                if (am) pdfRetencionesAmount = _parsePdfAmount(am[1]);
                return;
            }
            if (/total\s*de\s*la\s*factura|total\s*factura|invoice\s*total/i.test(normJoined)) {
                const am = joined.match(/\$?\s*([\d.,]+)\s*$/);
                if (am) pdfTotalFactura = _parsePdfAmount(am[1]);
                return;
            }
            if (/^(less\s*advance|subtotal\s*menos|incluir\s*impuesto)/i.test(normJoined)) return;
            // Skip footer/disclaimer rows (e-signature, legal notices, etc.)
            if (/documento.*factura|factura.*legal|constituye.*factura|electronico|firma.*digital|este\s+documento/i.test(normJoined)) return;

            const mapped = { subject: [], date: [], desc: [], proc: [], total: [] };
            row.cells.forEach(cell => {
                const col = withBounds.find(c => cell.x >= c.minX && cell.x < c.maxX);
                if (col) mapped[col.key].push(cell.text);
            });
            const record = {
                subject: mapped.subject.join(' ').trim(),
                date:    mapped.date.join(' ').trim(),
                desc:    mapped.desc.join(' ').trim(),
                proc:    mapped.proc.join(' ').trim(),
                total:   mapped.total.join(' ').trim()
            };
            const amount = _parsePdfAmount(record.total);
            if (!amount) return;
            if (!record.desc && !record.proc && !record.subject) return;
            dataRows.push(record);
        });
        console.log('[PDF] Data rows:', dataRows.length);
        dataRows.slice(0, 10).forEach((r, i) =>
            console.log(`[PDF]  data[${i}]: subj="${r.subject}" date="${r.date}" desc="${r.desc}" proc="${r.proc}" total="${r.total}"`)
        );

        const items = [];
        const rawHeaders = headers.slice();
        const rawRows = [];
        dataRows.forEach(row => {
            const desc = String(row.desc || row.proc || '').trim();
            if (!desc) return;
            const totalAuth = _parsePdfAmount(row.total);
            if (totalAuth === 0) return;
            const subjectId  = String(row.subject || '').trim();
            // Valid patient IDs: alphanumeric + hyphens/underscores only, no spaces, no accents, max 30 chars
            if (!subjectId || /[^A-Za-z0-9\-_]/.test(subjectId) || subjectId.length > 30) return;
            // Extract date that may have landed in the description column
            let rawDateRaw = String(row.date || '').trim();
            let descFinal  = desc;
            if (!rawDateRaw) {
                const datePfx = descFinal.match(/^(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})\s+/);
                if (datePfx) { rawDateRaw = datePfx[1]; descFinal = descFinal.slice(datePfx[0].length).trim(); }
            }
            const rawDate    = rawDateRaw;
            const rawDateObj = _parseToDateObj(rawDate);
            const paymentYear = _extractAuthYear(rawDate);
            const paymentDate = rawDateObj ? rawDateObj.toLocaleDateString('es-CL') : rawDate;
            const paymentDesc  = String(row.proc || '').trim();
            const armMeta = _detectBudgetArmMeta(descFinal, descFinal, paymentDesc);
            items.push({
                desc: descFinal, qty: 1, unitCost: totalAuth, totalAuth,
                subjectId, paymentGroup: descFinal, paymentDate, paymentYear,
                paymentMonth: rawDateObj ? rawDateObj.getMonth() + 1 : null,
                paymentDesc, rawDateObj,
                armKey: armMeta.key, armLabel: armMeta.label
            });
            rawRows.push([subjectId, paymentDate, descFinal, paymentDesc, totalAuth]);
        });

        if (!items.length) {
            console.warn('[PDF] No items parsed. dataRows found:', dataRows.length, '— check column detection above.');
            if (statusEl) statusEl.textContent = 'No se encontraron filas de pago en el PDF — ver consola del navegador';
            return;
        }

        const authYears    = [...new Set(items.map(it => it.paymentYear).filter(Boolean))].sort();
        const authTypeInfo = _classifyAuthType(items);
        const authArmKeys  = [...new Set(items.map(it => it.armKey).filter(key => key && key !== 'default'))];
        PAGO_SPONSOR_AUTH = {
            items, filename: file.name, rawHeaders, rawRows,
            amountColIdx: headers.length - 1,
            authYears, authType: authTypeInfo.type, origenFilter: authTypeInfo.origenFilter, authArmKeys,
            pdfMeta: { currency: pdfCurrency, subtotal: pdfSubtotal, retencionesPct: pdfRetencionesPct, retencionesAmount: pdfRetencionesAmount, totalFactura: pdfTotalFactura, refNum: pdfRefNum }
        };
        console.log('[PDF] OK —', items.length, 'rows |', file.name, '| Currency:', pdfCurrency, '| Subtotal:', pdfSubtotal, '| Ret:', pdfRetencionesPct + '% | Factura:', pdfTotalFactura, '| Ref:', pdfRefNum || '(none)');

        _comparePagoSponsorWithContract();
        _saveAuthHistory(file.name, items, PAGO_SPONSOR_RESULTS, PAGO_SPONSOR_AUTH.pdfMeta);
        _fxAutoFetched = false; _fxManualOverride = false;
        renderPagoSponsorView();
        _renderAuthHistory();
        _renderPagoStudyCards();
        _openBudgetCycleAssignModal(true);
    } catch (err) {
        console.error('[PDF] Parse error:', err);
        if (statusEl) statusEl.textContent = 'Error al procesar PDF: ' + err.message;
    }
}

function _processAuthFile(file) {
    // Route PDF files to dedicated parser
    if (file && /\.pdf$/i.test(file.name)) {
        _parsePdfAuthFile(file);
        return;
    }
    const statusEl = document.getElementById('ps-file-status');
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const ab = new Uint8Array(e.target.result);
            const wb = XLSX.read(ab, { type: 'array', cellDates: true });
            const sheetName = wb.SheetNames[0];
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: null, raw: true });

            if (!rows.length) {
                statusEl.textContent = 'El archivo está vacío';
                return;
            }

            // Auto-detect columns
            const headers = Object.keys(rows[0]);
            const descCol = _findCol(headers, ['descripcion', 'descripción', 'item', 'concepto', 'detalle',
                'procedure', 'visit/procedure', 'visit / procedure', 'prestacion', 'prestación',
                'servicio', 'glosa', 'actividad', 'activity']);
            const qtyCol = _findCol(headers, ['qty', 'cantidad', 'quantity', 'unidades', 'units', 'n°', 'num', 'count']);
            const unitCostCol = _findCol(headers, ['unit cost', 'costo unitario', 'unit price', 'precio unitario', 'tarifa', 'rate']);
            const totalCol = _findCol(headers, ['total', 'monto', 'amount', 'importe', 'valor', 'subtotal', 'total cost', 'costo total']);

            if (!descCol && !totalCol) {
                statusEl.textContent = 'No se detectaron columnas de descripción ni total';
                return;
            }

            // Auto-detect extra columns (Subject ID, Payment Group, Payment Activity Date, Payment Description)
            const subjectCol = _findCol(headers, ['subject id', 'subject', 'sujeto', 'paciente', 'patient']);
            const groupCol = _findCol(headers, ['payment group', 'grupo', 'group', 'categoria', 'category']);
            let dateCol = _findCol(headers, ['payment activity date', 'payment date', 'activity date', 'fecha pago', 'fecha actividad', 'fecha prestacion', 'fecha prestación', 'fecha', 'date', 'transaction date', 'service date', 'pmt activity date', 'pmt date']);
            // Fallback: any header containing 'date' or 'fecha'
            if (!dateCol) dateCol = headers.find(h => /\b(date|fecha)\b/i.test(h)) || null;
            const payDescCol = _findCol(headers, ['payment description', 'descripcion pago', 'descripción pago']);

            // Parse all rows — line by line (no grouping)
            const items = [];
            rows.forEach(row => {
                const desc = String(row[descCol] || '').trim();
                if (!desc) return;
                // Skip total/subtotal summary rows
                if (/^total\s*$/i.test(desc) || /^sub\s*total/i.test(desc) || /^grand\s*total/i.test(desc)) return;

                const qty = qtyCol ? (parseFloat(row[qtyCol] || 0) || 0) : 1;
                let unitCost = unitCostCol ? (parseFloat(String(row[unitCostCol] || '0').replace(/[^0-9.\-]/g, '')) || 0) : 0;
                let totalAuth = totalCol ? (parseFloat(String(row[totalCol] || '0').replace(/[^0-9.\-]/g, '')) || 0) : 0;

                // If we have qty + unit but no total, compute total
                if (totalAuth === 0 && qty > 0 && unitCost > 0) totalAuth = qty * unitCost;
                // If we have total + qty but no unit, compute unit
                if (unitCost === 0 && qty > 0 && totalAuth > 0) unitCost = totalAuth / qty;
                // If no qty/unit columns: amount IS the unit cost for this single occurrence
                if (!qtyCol && !unitCostCol && totalAuth > 0) unitCost = totalAuth;
                // Skip empty lines
                if (totalAuth === 0 && unitCost === 0) return;

                // Extra context per row
                const subjectId = subjectCol ? String(row[subjectCol] || '').trim() : '';
                const paymentGroup = groupCol ? String(row[groupCol] || '').trim() : '';
                const rawDate = dateCol ? row[dateCol] : null;
                const paymentYear = _extractAuthYear(rawDate);
                const paymentDate = rawDate instanceof Date ? rawDate.toLocaleDateString('es-CL')
                    : (typeof rawDate === 'number' && rawDate > 30000 && rawDate < 100000
                        ? new Date((rawDate - 25569) * 86400000).toLocaleDateString('es-CL')
                        : String(rawDate || '').trim());
                const paymentDesc = payDescCol ? String(row[payDescCol] || '').trim() : '';
                const rawDateObj = _parseToDateObj(rawDate);

                const armMeta = _detectBudgetArmMeta(desc, paymentGroup, paymentDesc);
                items.push({ desc, qty, unitCost, totalAuth, subjectId, paymentGroup, paymentDate, paymentYear, paymentDesc, rawDateObj, armKey: armMeta.key, armLabel: armMeta.label });
            });

            // Store raw rows for Pre factura export (exact replica of uploaded file)
            const rawHeaders = headers.slice();
            const rawRows = [];
            const amountColIdx = totalCol ? headers.indexOf(totalCol) : (unitCostCol ? headers.indexOf(unitCostCol) : -1);
            rows.forEach(row => {
                const desc = String(row[descCol] || '').trim();
                if (!desc) return;
                if (/^total\s*$/i.test(desc) || /^sub\s*total/i.test(desc) || /^grand\s*total/i.test(desc)) return;
                const vals = headers.map(h => row[h] != null ? row[h] : '');
                rawRows.push(vals);
            });

            // Compute auth years and auth type (IMG/BOX)
            const authYears = [...new Set(items.map(it => it.paymentYear).filter(Boolean))].sort();
            const authTypeInfo = _classifyAuthType(items);
            const authArmKeys = [...new Set(items.map(it => it.armKey).filter(key => key && key !== 'default'))];
            PAGO_SPONSOR_AUTH = { items, filename: file.name, rawHeaders, rawRows, amountColIdx, authYears, authType: authTypeInfo.type, origenFilter: authTypeInfo.origenFilter, authArmKeys };
            console.log('[PagoSponsor] Parsed', items.length, 'lines from', file.name, '| Years:', authYears, '| Type:', authTypeInfo.type, '| Origen:', authTypeInfo.origenFilter);
            // Debug: show first 3 raw Payment Activity Date values
            if (dateCol) {
                const sampleDates = rows.slice(0, 5).map(r => ({ raw: r[dateCol], type: typeof r[dateCol], isDate: r[dateCol] instanceof Date, extracted: _extractAuthYear(r[dateCol]) }));
                console.log('[PagoSponsor] Date column:', JSON.stringify(dateCol), '| Sample values:', sampleDates);
            } else {
                console.log('[PagoSponsor] WARNING: No date column detected. Headers:', JSON.stringify(headers));
            }

            // Compare with contract
            _comparePagoSponsorWithContract();

            // Save to auth upload history (localStorage) — includes results
            _saveAuthHistory(file.name, items, PAGO_SPONSOR_RESULTS);

            // Note: file is NOT auto-uploaded to server. User manages server files explicitly.

            _fxAutoFetched = false; _fxManualOverride = false;
            renderPagoSponsorView();
            _renderAuthHistory();
            _renderPagoStudyCards();
            _openBudgetCycleAssignModal(true);
        } catch (err) {
            console.error('[PagoSponsor] Parse error:', err);
        }
    };
    reader.readAsArrayBuffer(file);
}

function _uploadAuthFileToServer(file, studyName) {
    if (!file || !studyName) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('study', studyName);
    fetch('/api/upload-auth', { method: 'POST', body: formData })
        .then(r => r.json())
        .then(data => {
            if (data.ok) {
                console.log('[Auth] Saved to server as:', data.file);
                showUpdateMessage(`✅ Autorización guardada: ${data.file}`);
                // Refresh file list for this study
                _loadAuthFilesFromServer(studyName);
            } else {
                console.warn('[Auth] Server save failed:', data.error);
            }
        })
        .catch(err => console.error('[Auth] Upload error:', err));
}

/* --- Auth delete modal helpers --- */
let _authDeletePending = null;

function _showAuthDeleteModal(study, filename) {
    _authDeletePending = { study, filename };
    document.getElementById('auth-delete-msg').textContent = `¿Eliminar "${filename}" del servidor?`;
    const overlay = document.getElementById('auth-delete-overlay');
    overlay.style.display = 'flex';
}
function _hideAuthDeleteModal() {
    document.getElementById('auth-delete-overlay').style.display = 'none';
    _authDeletePending = null;
}

let _dashboardAutoReloadSig = null;
let _dashboardAutoReloadTimer = null;

function _startDashboardAutoReload() {
    if (_dashboardAutoReloadTimer) return;
    const targetPath = (location.pathname && location.pathname !== '/') ? location.pathname : '/dashboard.html';

    const poll = async () => {
        try {
            const res = await fetch(`${targetPath}?__reload_check=${Date.now()}`, {
                method: 'HEAD',
                cache: 'no-store'
            });
            if (!res.ok) return;
            const signature = [
                res.headers.get('last-modified') || '',
                res.headers.get('content-length') || ''
            ].join('|');
            if (!_dashboardAutoReloadSig) {
                _dashboardAutoReloadSig = signature;
                return;
            }
            if (signature && signature !== _dashboardAutoReloadSig) {
                window.location.reload();
            }
        } catch (err) {
            console.debug('[dashboard autoreload]', err?.message || err);
        }
    };

    poll();
    _dashboardAutoReloadTimer = window.setInterval(poll, 2000);
}

document.addEventListener('DOMContentLoaded', () => {
    _loadDictFromStorage();
    _restoreExtraSap();
    _startDashboardAutoReload();
    document.getElementById('auth-delete-cancel-btn').addEventListener('click', _hideAuthDeleteModal);
    document.getElementById('auth-delete-overlay').addEventListener('click', e => { if (e.target.id === 'auth-delete-overlay') _hideAuthDeleteModal(); });
    document.getElementById('auth-delete-confirm-btn').addEventListener('click', () => {
        if (!_authDeletePending) return;
        const pending = _authDeletePending;
        _hideAuthDeleteModal();
        if (pending.filename === '__history__') {
            // History entry delete
            _executeDeleteAuthHistory(pending._historyId, pending._historyFilename);
        } else {
            // Server file delete
            _executeDeleteServerAuth(pending.study, pending.filename);
        }
    });
});

function _deleteServerAuthFile(study, filename) {
    _showAuthDeleteModal(study, filename);
}

function _executeDeleteServerAuth(study, filename) {
    fetch('/api/delete-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ study, filename })
    })
    .then(r => r.json())
    .then(data => {
        if (data.ok) {
            showUpdateMessage(`🗑️ Eliminado: ${filename}`);
            // If the deleted file is the one currently displayed, clear the view
            if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.filename === filename) {
                PAGO_SPONSOR_AUTH = null;
                PAGO_SPONSOR_RESULTS = [];
                renderPagoSponsorView();
            }
            _loadAuthFilesFromServer(study);
        } else {
            showUpdateMessage(`❌ Error al eliminar: ${data.error || 'desconocido'}`);
        }
    })
    .catch(err => { console.error(err); showUpdateMessage('❌ Error de conexión al eliminar'); });
}

function _viewServerAuthFile(study, filename) {
    try {
        const url = `/data/auth/${encodeURIComponent(study)}/${encodeURIComponent(filename)}`;
        showUpdateMessage(`⏳ Cargando: ${filename}...`);
        fetch(url)
            .then(r => {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.arrayBuffer();
            })
            .then(buffer => {
                const ab = new Uint8Array(buffer);
                const wb = XLSX.read(ab, { type: 'array', cellDates: true });
                const sheetName = wb.SheetNames[0];
                const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: null, raw: true });

                if (!rows.length) {
                    showUpdateMessage('⚠️ El archivo está vacío');
                    return;
                }

                const headers = Object.keys(rows[0]);
                const descCol = _findCol(headers, ['descripcion', 'descripción', 'item', 'concepto', 'detalle',
                    'procedure', 'visit/procedure', 'visit / procedure', 'prestacion', 'prestación',
                    'servicio', 'glosa', 'actividad', 'activity']);
                const qtyCol = _findCol(headers, ['qty', 'cantidad', 'quantity', 'unidades', 'units', 'n°', 'num', 'count']);
                const unitCostCol = _findCol(headers, ['unit cost', 'costo unitario', 'unit price', 'precio unitario', 'tarifa', 'rate']);
                const totalCol = _findCol(headers, ['total', 'monto', 'amount', 'importe', 'valor', 'subtotal', 'total cost', 'costo total']);

                if (!descCol && !totalCol) {
                    showUpdateMessage('⚠️ No se detectaron columnas de descripción ni total');
                    return;
                }

                const subjectCol = _findCol(headers, ['subject id', 'subject', 'sujeto', 'paciente', 'patient']);
                const groupCol = _findCol(headers, ['payment group', 'grupo', 'group', 'categoria', 'category']);
                let dateCol = _findCol(headers, ['payment activity date', 'payment date', 'activity date', 'fecha pago', 'fecha actividad', 'fecha prestacion', 'fecha prestación', 'fecha', 'date', 'transaction date', 'service date', 'pmt activity date', 'pmt date']);
                // Fallback: any header containing 'date' or 'fecha'
                if (!dateCol) dateCol = headers.find(h => /\b(date|fecha)\b/i.test(h)) || null;
                const payDescCol = _findCol(headers, ['payment description', 'descripcion pago', 'descripción pago']);

                const items = [];
                rows.forEach(row => {
                    const desc = String(row[descCol] || '').trim();
                    if (!desc) return;
                    if (/^total\s*$/i.test(desc) || /^sub\s*total/i.test(desc) || /^grand\s*total/i.test(desc)) return;

                    const qty = qtyCol ? (parseFloat(row[qtyCol] || 0) || 0) : 1;
                    let unitCost = unitCostCol ? (parseFloat(String(row[unitCostCol] || '0').replace(/[^0-9.\-]/g, '')) || 0) : 0;
                    let totalAuth = totalCol ? (parseFloat(String(row[totalCol] || '0').replace(/[^0-9.\-]/g, '')) || 0) : 0;

                    if (totalAuth === 0 && qty > 0 && unitCost > 0) totalAuth = qty * unitCost;
                    if (unitCost === 0 && qty > 0 && totalAuth > 0) unitCost = totalAuth / qty;
                    if (!qtyCol && !unitCostCol && totalAuth > 0) unitCost = totalAuth;
                    if (totalAuth === 0 && unitCost === 0) return;

                    const subjectId = subjectCol ? String(row[subjectCol] || '').trim() : '';
                    const paymentGroup = groupCol ? String(row[groupCol] || '').trim() : '';
                    const rawDate = dateCol ? row[dateCol] : null;
                    const paymentYear = _extractAuthYear(rawDate);
                    const paymentDate = rawDate instanceof Date ? rawDate.toLocaleDateString('es-CL')
                        : (typeof rawDate === 'number' && rawDate > 30000 && rawDate < 100000
                            ? new Date((rawDate - 25569) * 86400000).toLocaleDateString('es-CL')
                            : String(rawDate || '').trim());
                    const paymentDesc = payDescCol ? String(row[payDescCol] || '').trim() : '';
                    const rawDateObj = _parseToDateObj(rawDate);
                    const armMeta = _detectBudgetArmMeta(desc, paymentGroup, paymentDesc);
                    items.push({ desc, qty, unitCost, totalAuth, subjectId, paymentGroup, paymentDate, paymentYear, paymentDesc, rawDateObj, armKey: armMeta.key, armLabel: armMeta.label });
                });

                const rawHeaders = headers.slice();
                const rawRows = [];
                const amountColIdx = totalCol ? headers.indexOf(totalCol) : (unitCostCol ? headers.indexOf(unitCostCol) : -1);
                rows.forEach(row => {
                    const desc = String(row[descCol] || '').trim();
                    if (!desc) return;
                    if (/^total\s*$/i.test(desc) || /^sub\s*total/i.test(desc) || /^grand\s*total/i.test(desc)) return;
                    const vals = headers.map(h => row[h] != null ? row[h] : '');
                    rawRows.push(vals);
                });

                // Compute auth years and auth type (IMG/BOX)
                const authYears = [...new Set(items.map(it => it.paymentYear).filter(Boolean))].sort();
                const authTypeInfo = _classifyAuthType(items);
                // Set as active auth (same as file upload, but skip re-upload to server)
                _selectedPagoStudy = study;
                const authArmKeys = [...new Set(items.map(it => it.armKey).filter(key => key && key !== 'default'))];
                PAGO_SPONSOR_AUTH = { items, filename, rawHeaders, rawRows, amountColIdx, authYears, authType: authTypeInfo.type, origenFilter: authTypeInfo.origenFilter, authArmKeys };
                console.log('[PagoSponsor] Loaded from server:', items.length, 'lines from', filename, '| Years:', authYears, '| Type:', authTypeInfo.type);
                if (dateCol) {
                    const sampleDates = rows.slice(0, 5).map(r => ({ raw: r[dateCol], type: typeof r[dateCol], isDate: r[dateCol] instanceof Date, extracted: _extractAuthYear(r[dateCol]) }));
                    console.log('[PagoSponsor] Date column:', JSON.stringify(dateCol), '| Sample values:', sampleDates);
                } else {
                    console.log('[PagoSponsor] WARNING: No date column detected. Headers:', JSON.stringify(headers));
                }

                _comparePagoSponsorWithContract();
                _fxAutoFetched = false; _fxManualOverride = false;
                renderPagoSponsorView();
                _renderAuthHistory();
                _renderPagoStudyCards();
                showUpdateMessage(`✅ Autorización cargada: ${filename} (${items.length} ítems)`);
                _openBudgetCycleAssignModal(true);
            })
            .catch(err => {
                console.error('[Auth] View/load error:', err);
                showUpdateMessage('❌ Error al cargar archivo del servidor');
            });
    } catch(err) {
        console.error('[Auth] View error:', err);
        showUpdateMessage('❌ Error al cargar archivo');
    }
}

function _loadAuthFilesFromServer(study) {
    const url = study ? `/api/list-auth?study=${encodeURIComponent(study)}` : '/api/list-auth';
    fetch(url)
        .then(r => r.json())
        .then(data => {
            if (data.ok && data.files) {
                window._serverAuthFiles = data.files;
                _renderAuthHistory();
            }
        })
        .catch(err => console.error('[Auth] List error:', err));
}

function _comparePagoSponsorWithContract() {
    PAGO_SPONSOR_RESULTS = [];
    if (!PAGO_SPONSOR_AUTH || !PAGO_SPONSOR_AUTH.items.length) return;
    if (_selectedPagoStudy) _ensureBudgetSiteCostsHydrated(_selectedPagoStudy);
    let budgetTicketsUpdated = false;

    // Use the contract for the selected pago study
    const contract = _selectedPagoStudy
        ? SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(_selectedPagoStudy))
        : (SITE_COST_CONTRACTS[0] || null);
    const contractItems = contract ? contract.items : [];

    // Alias map: known auth descriptions → contract description fragments for forced matching
    const ALIASES = [
        { auth: /additional\s*survival\s*follow/i, contract: /additional\s*sfu/i },
        { auth: /additional\s*sfu/i, contract: /additional\s*sfu/i },
        { auth: /ct\s*scan/i, contract: /cat\s*scan|tomography|tomografia/i },
        { auth: /office\s*suppl/i, contract: /office\s*suppl/i },
        { auth: /admin\s*suppl/i, contract: /admin\s*suppl/i },
        { auth: /site\s*valid/i, contract: /site\s*valid/i },
        { auth: /recist|response\s*eval/i, contract: /recist|response\s*eval/i },
        { auth: /study\s*start/i, contract: /study\s*start|site\s*set/i },
        { auth: /pharmacy/i, contract: /pharmacy|farmacia/i },
        { auth: /drug\s*supply/i, contract: /drug\s*supply/i },
        { auth: /image\s*transfer/i, contract: /image\s*transfer/i },
        { auth: /hotel/i, contract: /hotel/i },
        { auth: /document\s*storage/i, contract: /document\s*storage|archiv/i },
    ];

    // Composite rules: auth items that map to MULTIPLE contract items (summed)
    // Order matters: more specific patterns MUST come first (Chest/Abd/Pelvis before Chest-only)
    const COMPOSITE_RULES = [
        {
            authPattern: /bone\s*scan/i,
            contractPatterns: [
                /bone.*scan|bone.*scintigraphy/i,
                /interpretation.*bone\s*scan/i,
            ]
        },
        {
            // CT Scan Chest/Abdomen/Pelvis → sum of 3 CTs + 3 interpretations + RECIST + image transfer package
            authPattern: /ct\s*scan.*chest.*abd.*pelv|ct\s*scan.*torax.*abd.*pelv|ct\s*scan.*t[oó]rax.*abd.*pelv/i,
            contractPatterns: [
                /tomography.*thorax|tomography.*thorac|tomography.*chest|tomografia.*t[oó]rax/i,
                /interpretation.*tomography.*thorax|interpretation.*tomography.*thorac|interpretation.*tomography.*chest|interpretation.*tomografia.*t[oó]rax/i,
                /tomography.*abdomen|tomografia.*abdomen/i,
                /interpretation.*tomography.*abdomen|interpretation.*tomografia.*abdomen/i,
                /tomography.*pelvi|tomografia.*pelvi/i,
                /interpretation.*tomography.*pelvi|interpretation.*tomografia.*pelvi/i,
                /recist|response\s*eval.*criteria.*solid/i,
                /image\s*transfer(?!.*\b1\s*exam\b).*(?:package|3\s*exam|timepoint|ct|mri)/i,
            ],
            extraBudgetSiteCostPatternsByStudy: {
                'MK2400-001': [ /image\s*transfer\s*:?\s*ct\s*or\s*mri/i ]
            }
        },
        {
            // CT Scan Chest (alone, without abdomen/pelvis) → chest CT + chest interpretation
            authPattern: /ct\s*scan\s*chest(?!.*(?:abd|pelv))|ct\s*scan\s*t[oó]rax(?!.*(?:abd|pelv))/i,
            contractPatterns: [
                /tomography.*thorax|tomography.*thorac|tomography.*chest|tomografia.*t[oó]rax/i,
                /interpretation.*tomography.*thorax|interpretation.*tomography.*thorac|interpretation.*tomography.*chest|interpretation.*tomografia.*t[oó]rax/i,
            ]
        }
    ];

    // Build a comprehensive list of budget site costs once (checked in all locations)
    const _allBudgetSCsForStudy = (() => {
        if (!_selectedPagoStudy) return [];
        const result = [], seen = new Set();
        const normTarget = _normStudy(_selectedPagoStudy);
        for (const [bKey, bRaw] of Object.entries(BUDGETS_BY_STUDY || {})) {
            if (_normStudy(bKey) !== normTarget) continue;
            const bData = _ensureBudgetStudyShape(bRaw);
            if (!bData) break;
            const allLists = [
                ...(Array.isArray(bData.siteCosts) ? bData.siteCosts : []),
                ...(Array.isArray(bData.sharedSiteCosts) ? bData.sharedSiteCosts : []),
                ...((bData.armOrder || []).flatMap(k => Array.isArray(bData.arms[k]?.siteCosts) ? bData.arms[k].siteCosts : []))
            ];
            allLists.forEach(sc => {
                if (!sc) return;
                const dk = `${sc.code || ''}__${sc.procedure || sc.description || ''}`;
                if (!seen.has(dk)) { seen.add(dk); result.push(sc); }
            });
            break;
        }
        return result;
    })();

    PAGO_SPONSOR_AUTH.items.forEach(authItem => {
        let budgetMatch = _getBudgetAuthMatch(_selectedPagoStudy, authItem);
        if (budgetMatch && budgetMatch.ticketMarked) budgetTicketsUpdated = true;
        const isCycleLike = _isCycleLikeAuthItem(authItem);

        // Force a cycle-budget retry for SCR/C#D# even if paymentGroup is malformed.
        if ((!budgetMatch || budgetMatch.source !== 'budget-cycle') && isCycleLike) {
            const forcedCycleMatch = _getBudgetCycleAuthMatch(_selectedPagoStudy, authItem);
            if (forcedCycleMatch) {
                budgetMatch = forcedCycleMatch;
                if (forcedCycleMatch.ticketMarked) budgetTicketsUpdated = true;
            }
        }

        // Rule for cycle items: resolve Subject -> Budget arm, compare to MSD TOTAL of that cycle,
        // and use contract item with same cycle nomenclature (e.g., SCR, C10 D1) when available.
        if (isCycleLike && budgetMatch && budgetMatch.source === 'budget-cycle') {
            const cycleToken = budgetMatch.cycleToken || _extractCycleTokenFromAuth(authItem);
            const normalizedCycleToken = _normalizeCycleToken(cycleToken);
            const cycleContract = normalizedCycleToken === 'SCR' ? null : _findContractCycleItem(contractItems, cycleToken);
            if (cycleContract) {
                const contractAmount = Number(cycleContract.unitCost || cycleContract.amount || 0);
                const diff = _normalizePagoDiff((authItem.totalAuth || 0) - contractAmount);
                const tolerance = Math.max(contractAmount * 0.10, 1000);
                PAGO_SPONSOR_RESULTS.push({
                    desc: authItem.desc,
                    qtyAuth: authItem.qty,
                    unitAuth: authItem.unitCost,
                    totalAuth: authItem.totalAuth,
                    subjectId: authItem.subjectId || '',
                    paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                    contractDesc: cycleContract.description || cycleContract.code || `Ciclo ${cycleToken}`,
                    unitContract: contractAmount,
                    diff: diff,
                    check: Math.abs(diff) <= tolerance ? 'OK' : 'Verificar',
                    matchScore: 97,
                    budgetMatched: true
                });
                return;
            }

            // If no contract cycle item exists, keep cycle comparison against Budget value
            // and avoid falling through to generic fuzzy matching (e.g., "RE Screening").
            const budgetAmount = Number(budgetMatch.amount || 0);
            const diff = _normalizePagoDiff((authItem.totalAuth || 0) - budgetAmount);
            const tolerance = Math.max(budgetAmount * 0.10, 1000);
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: budgetMatch.label || `Ciclo ${cycleToken || 'SCR'}`,
                unitContract: budgetAmount,
                diff: diff,
                check: Math.abs(diff) <= tolerance ? 'OK' : 'Verificar',
                matchScore: 94,
                budgetMatched: true,
                cycleFallback: true
            });
            return;
        }

        // Never fallback to generic fuzzy contract text matching for cycle-like auth rows.
        // If Budget cycle is missing, report it explicitly so it can be fixed in arm/budget mapping.
        if (isCycleLike && (!budgetMatch || budgetMatch.source !== 'budget-cycle')) {
            const cycleToken = _extractCycleTokenFromAuth(authItem) || 'SCR';
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: `— Ciclo ${cycleToken} no encontrado en Budget —`,
                unitContract: 0,
                diff: _normalizePagoDiff(authItem.totalAuth || 0),
                check: 'Verificar',
                matchScore: 0,
                cycleMissing: true,
                budgetMatched: false
            });
            return;
        }

        if (!contract && budgetMatch) {
            const diff = _normalizePagoDiff((authItem.totalAuth || 0) - (budgetMatch.amount || 0));
            const tolerance = Math.max((budgetMatch.amount || 0) * 0.10, 1000);
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: budgetMatch.label,
                unitContract: budgetMatch.amount || 0,
                diff: diff,
                check: Math.abs(diff) <= tolerance ? 'OK' : 'Verificar',
                matchScore: 92,
                contractMissing: true,
                budgetMatched: true
            });
            return;
        }

        if (!contract) {
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: '— Sin contrato cargado —',
                unitContract: 0,
                diff: _normalizePagoDiff(authItem.totalAuth || 0),
                check: 'Verificar',
                matchScore: 0,
                contractMissing: true
            });
            return;
        }

        // For SC items, try direct budget Site Cost lookup (bypass async hydration issues)
        if (!budgetMatch && _classifyPagoGroup(authItem.paymentGroup) === 'SC') {
            const _bd = _selectedPagoStudy ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[_selectedPagoStudy]) : null;
            const _scs = _bd && Array.isArray(_bd.siteCosts) ? _bd.siteCosts : [];
            if (_scs.length) {
                // Try exact regex match first (same as _getBudgetSiteCostAuthMatch)
                let _scMatch = null;
                if (/screen\s*fail/i.test(authItem.desc || '')) {
                    _scMatch = _scs.find(sc => /screen\s*fail/i.test(sc.procedure || ''));
                }
                // Fallback: normalize and substring match
                if (!_scMatch) {
                    _scMatch = _scs.find(sc => {
                        const authN = _normForMatch(authItem.desc || '');
                        const scN = _normForMatch(sc.procedure || '');
                        return authN && scN && (authN === scN || scN.includes(authN) || authN.includes(scN));
                    });
                }
                if (_scMatch) {
                    const cost = _scMatch.unitCost > 0 ? _scMatch.unitCost : 0;
                    budgetMatch = {
                        label: _scMatch.procedure,
                        amount: Math.round(cost * (authItem.qty || 1)),
                        source: 'budget-site-cost'
                    };
                }
            }
        }

        // For SC items, budget Site Cost match takes priority over contract fuzzy matching
        if (budgetMatch && budgetMatch.source === 'budget-site-cost') {
            const diff = _normalizePagoDiff((authItem.totalAuth || 0) - (budgetMatch.amount || 0));
            const tolerance = Math.max((budgetMatch.amount || 0) * 0.10, 1000);
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: budgetMatch.label,
                unitContract: budgetMatch.amount || 0,
                diff: diff,
                check: Math.abs(diff) <= tolerance ? 'OK' : 'Verificar',
                matchScore: 92,
                budgetMatched: true
            });
            return;
        }

        const normAuth = _normForMatch(authItem.desc);
        const authTokens = normAuth.split(' ').filter(t => t.length > 2);

        // Check composite rules first
        let compositeMatch = null;
        for (const rule of COMPOSITE_RULES) {
            if (rule.authPattern.test(authItem.desc)) {
                const matchedItems = [];
                const seenKeys = new Set();
                let totalCost = 0;
                const _studyKeyU = String(_selectedPagoStudy || '').trim().toUpperCase();

                // 1. Contract items
                rule.contractPatterns.forEach(pat => {
                    const ci = contractItems.find(c => pat.test(c.description));
                    if (ci) {
                        const k = `C__${ci.code || ''}__${ci.description}`;
                        if (!seenKeys.has(k)) { seenKeys.add(k); matchedItems.push(ci); totalCost += (ci.unitCost || 0); }
                    }
                });

                // 2. Budget Site Costs (per-study supplement when item not in contract)
                const _extraSCPats = (rule.extraBudgetSiteCostPatternsByStudy && rule.extraBudgetSiteCostPatternsByStudy[_studyKeyU]) || [];
                if (_extraSCPats.length && _allBudgetSCsForStudy.length) {
                    _extraSCPats.forEach(pat => {
                        const sc = _allBudgetSCsForStudy.find(item => pat.test(String((item && (item.procedure || item.description)) || '')));
                        if (!sc) return;
                        const k = `SC__${sc.code || ''}__${sc.procedure || sc.description || ''}`;
                        if (seenKeys.has(k)) return;
                        seenKeys.add(k);
                        const cost = Number(sc.unitCost || 0);
                        matchedItems.push({ description: sc.procedure || sc.description || 'Site Cost Item', unitCost: cost });
                        totalCost += cost;
                    });
                }

                if (matchedItems.length > 0) {
                    compositeMatch = {
                        label: matchedItems.map(ci => ci.description).join('\n'),
                        unitContract: totalCost,
                        count: matchedItems.length
                    };
                }
                break;
            }
        }

        if (compositeMatch) {
            const diff = _normalizePagoDiff(authItem.unitCost - compositeMatch.unitContract);
            const tolerance = Math.max(compositeMatch.unitContract * 0.10, 1000);
            const check = Math.abs(diff) <= tolerance ? 'OK' : 'Verificar';
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: compositeMatch.label,
                unitContract: compositeMatch.unitContract,
                diff: diff,
                check: check,
                matchScore: 90
            });
            return; // skip normal matching
        }

        // Normal single-item matching
        let bestMatch = null, bestScore = 0;

        contractItems.forEach(ci => {
            const normCI = _normForMatch(ci.description);
            const normCode = _normForMatch(ci.code);
            let score = 0;

            // 1) Exact description match
            if (normAuth === normCI) {
                score = 100;
            }
            // 2) Alias-based match
            if (score < 85) {
                for (const alias of ALIASES) {
                    if (alias.auth.test(authItem.desc) && alias.contract.test(ci.description)) {
                        score = Math.max(score, 85);
                        break;
                    }
                }
            }
            // 3) Code match
            if (score < 80 && normCode && normCode.length >= 3 && normAuth.includes(normCode)) {
                score = Math.max(score, 80);
            }
            // 4) Token overlap
            if (score < 60 && authTokens.length >= 2) {
                const ciTokens = normCI.split(' ').filter(t => t.length > 2);
                const intersect = authTokens.filter(t => ciTokens.some(ct => ct.includes(t) || t.includes(ct)));
                if (intersect.length > 0) {
                    const overlap = Math.round((intersect.length / Math.min(authTokens.length, ciTokens.length)) * 60);
                    score = Math.max(score, overlap);
                }
            }

            // 5) Penalize false positives: "Screen Failure" should NOT match "Screening" items
            if (/screen\s*fail/i.test(authItem.desc) && /screening/i.test(ci.description) && !/screen\s*fail/i.test(ci.description)) {
                score = Math.min(score, 10);
            }

            // 6) Medical term boost
            const keyTerms = ['ecg','electrocardiograma','hemograma','quimioterapia','tomografia',
                'resonancia','biopsia','farmacia','orina','tiroides','hepatitis','hiv','vih',
                'magnesio','fosforo','protrombina','tromboplastina','sangre','infusion',
                'creatinina','tsh','tiroxina','metabolic','bioquimico','hepatico','lipasa','amilasa',
                'screening','randomizacion','visita','consent','consentimiento','laboratorio',
                'survival','follow','recist','office','admin','supplies','pharmacy','hotel',
                'ct scan','cat scan','tomography','image','transfer','document','storage','archiv'];
            const authKeyHits = keyTerms.filter(t => normAuth.includes(t));
            const ciKeyHits = keyTerms.filter(t => normCI.includes(t));
            const sharedKeys = authKeyHits.filter(t => ciKeyHits.includes(t));
            if (sharedKeys.length > 0 && score < 50) score = 50 + sharedKeys.length * 5;

            if (score > bestScore) { bestScore = score; bestMatch = ci; }
        });

        // Determine tolerance (10% or $1000 whichever is greater)
        const matchedContract = bestScore >= 30 ? bestMatch : null;
        if (!matchedContract && budgetMatch) {
            const diff = _normalizePagoDiff((authItem.totalAuth || 0) - (budgetMatch.amount || 0));
            const tolerance = Math.max((budgetMatch.amount || 0) * 0.10, 1000);
            PAGO_SPONSOR_RESULTS.push({
                desc: authItem.desc,
                qtyAuth: authItem.qty,
                unitAuth: authItem.unitCost,
                totalAuth: authItem.totalAuth,
                subjectId: authItem.subjectId || '',
                paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
                contractDesc: budgetMatch.label,
                unitContract: budgetMatch.amount || 0,
                diff: diff,
                check: Math.abs(diff) <= tolerance ? 'OK' : 'Verificar',
                matchScore: 92,
                budgetMatched: true,
                contractMissing: !contract
            });
            return;
        }

        const unitContract = matchedContract ? (matchedContract.unitCost || 0) : 0;
        const diff = _normalizePagoDiff(matchedContract ? (authItem.unitCost - unitContract) : authItem.unitCost);
        const tolerance = Math.max(unitContract * 0.10, 1000);
        let check = 'Verificar';
        if (matchedContract && Math.abs(diff) <= tolerance) {
            check = 'OK';
        } else if (!matchedContract) {
            check = 'Verificar';
        }

        PAGO_SPONSOR_RESULTS.push({
            desc: authItem.desc,
            qtyAuth: authItem.qty,
            unitAuth: authItem.unitCost,
            totalAuth: authItem.totalAuth,
            subjectId: authItem.subjectId || '',
            paymentGroup: authItem.paymentGroup || '',
                    paymentDate: authItem.paymentDate || '',
            contractDesc: matchedContract ? matchedContract.description : '— Sin match —',
            unitContract: unitContract,
            diff: diff,
            check: check,
            matchScore: bestScore
        });
    });

    if (budgetTicketsUpdated) {
        _saveBudgetsToStorage();
        if (_selectedBudgetStudy && _selectedPagoStudy && _normStudy(_selectedBudgetStudy) === _normStudy(_selectedPagoStudy)) {
            renderBudgetView();
        }
    }
}

function renderPagoSponsorView() {
    // Auto-fetch live exchange rate (only when not manually overridden)
    _fetchLiveExchangeRate();

    const emptyEl = document.getElementById('ps-empty');
    const summaryEl = document.getElementById('ps-summary-cards');
    const resultsEl = document.getElementById('ps-results-wrapper');
    const metaEl = document.getElementById('ps-auth-meta');

    if (!PAGO_SPONSOR_AUTH || !PAGO_SPONSOR_RESULTS.length) {
        emptyEl.style.display = '';
        summaryEl.style.display = 'none';
        resultsEl.style.display = 'none';
        if (metaEl) metaEl.style.display = 'none';
        const extraEl = document.getElementById('ps-extra-sap');
        if (extraEl) extraEl.style.display = 'none';
        return;
    }

    emptyEl.style.display = 'none';
    summaryEl.style.display = '';
    resultsEl.style.display = '';
    if (metaEl) metaEl.style.display = '';
    showExtraSapPanel();

    const fmt = n => {
        const abs = Math.abs(Math.round(n));
        const s = abs.toLocaleString('es-CL');
        return (n < 0 ? '-$' : '$') + s;
    };

    const fxLabelEl = document.getElementById('ps-meta-fx');
    if (fxLabelEl) fxLabelEl.textContent = _getPagoSponsorFxLabel();

    const okItems = PAGO_SPONSOR_RESULTS.filter(r => r.check === 'OK');
    const verifyItems = PAGO_SPONSOR_RESULTS.filter(r => r.check === 'Verificar');
    const totalAmtFromRows = PAGO_SPONSOR_RESULTS.reduce((s, r) => s + r.totalAuth, 0);
    const totalAmtRaw = (PAGO_SPONSOR_AUTH?.pdfMeta?.totalFactura > 0)
        ? PAGO_SPONSOR_AUTH.pdfMeta.totalFactura
        : totalAmtFromRows;
    const totalAmt = _convertPagoSponsorAmountToClp(totalAmtRaw);

    document.getElementById('ps-total-auth').textContent = PAGO_SPONSOR_RESULTS.length;
    document.getElementById('ps-total-amount').textContent = fmt(totalAmt);
    const totalNoteEl = document.getElementById('ps-total-amount-note');
    if (totalNoteEl) {
        if (_shouldConvertPagoSponsorToClp()) {
            totalNoteEl.style.display = '';
            totalNoteEl.textContent = `Convertido desde USD con TC ${_getPagoSponsorFxLabel()}`;
        } else {
            totalNoteEl.style.display = 'none';
            totalNoteEl.textContent = '';
        }
    }
    document.getElementById('ps-total-ok').textContent = okItems.length;
    document.getElementById('ps-total-verify').textContent = verifyItems.length;

    // Populate auth meta info
    const authYears = PAGO_SPONSOR_AUTH.authYears || [];
    const authType = PAGO_SPONSOR_AUTH.authType || 'UNKNOWN';
    const origenFilter = PAGO_SPONSOR_AUTH.origenFilter || 'Todos';

    const yearsEl = document.getElementById('ps-meta-years');
    if (yearsEl) yearsEl.textContent = authYears.length ? authYears.join(', ') : 'No detectados';

    const typeEl = document.getElementById('ps-meta-type');
    if (typeEl) {
        const typeLabels = { IMG: 'IMG (Im\u00e1genes)', BOX: 'BOX (Ciclos / Folio)', MIXED: 'Mixto (SC + Ciclos/Admin)', SC: 'Site Costs', ADMIN: 'Gastos Administrativos', UNKNOWN: 'No clasificado' };
        const typeColors = { IMG: '#06b6d4', BOX: '#f97316', MIXED: '#eab308', SC: '#a78bfa', ADMIN: '#94a3b8', UNKNOWN: 'var(--text-muted)' };
        typeEl.textContent = typeLabels[authType] || authType;
        typeEl.style.color = typeColors[authType] || 'var(--text-muted)';
    }

    const origenEl = document.getElementById('ps-meta-origen');
    if (origenEl) origenEl.textContent = origenFilter || 'Todos';

    const siciLabelEl = document.getElementById('ps-meta-sici-label');
    if (siciLabelEl) {
        if (origenFilter === 'CAJA') siciLabelEl.textContent = 'Prod.Caja filtradas:';
        else if (origenFilter === 'FOLIO') siciLabelEl.textContent = 'Prod.Folio filtrados:';
        else siciLabelEl.textContent = 'Prod Caja / Folio Filtrados:';
    }

    // Count filtered SICI production rows for meta display
    const siciCount = _countFilteredSiciForAuth();
    const siciCountEl = document.getElementById('ps-meta-sici-count');
    if (siciCountEl) siciCountEl.textContent = siciCount;

    // PDF meta (retenciones, total factura) if present
    const pdfMetaEl = document.getElementById('ps-meta-pdf-section');
    const pdfMeta = PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.pdfMeta;
    if (pdfMetaEl) {
        if (pdfMeta && (pdfMeta.retencionesPct > 0 || pdfMeta.totalFactura > 0)) {
            pdfMetaEl.style.display = 'flex';
            const _isUsd = _shouldConvertPagoSponsorToClp();
            const _fmtUsd = (v) => '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const subEl = document.getElementById('ps-meta-pdf-subtotal');
            if (subEl) subEl.innerHTML = pdfMeta.subtotal > 0
                ? fmt(_convertPagoSponsorAmountToClp(pdfMeta.subtotal)) + ' CLP' + (_isUsd ? ' <span style="color:#94a3b8;font-size:10px;">(' + _fmtUsd(pdfMeta.subtotal) + ' USD)</span>' : '')
                : '—';
            const retEl = document.getElementById('ps-meta-pdf-ret');
            if (retEl) retEl.innerHTML = pdfMeta.retencionesPct > 0
                ? `${pdfMeta.retencionesPct}% (${fmt(_convertPagoSponsorAmountToClp(pdfMeta.retencionesAmount))})` + (_isUsd ? ' <span style="color:#94a3b8;font-size:10px;">(' + _fmtUsd(pdfMeta.retencionesAmount) + ' USD)</span>' : '')
                : '—';
            const facEl = document.getElementById('ps-meta-pdf-factura');
            if (facEl) facEl.innerHTML = pdfMeta.totalFactura > 0
                ? fmt(_convertPagoSponsorAmountToClp(pdfMeta.totalFactura)) + ' CLP' + (_isUsd ? ' <span style="color:#94a3b8;font-size:10px;">(' + _fmtUsd(pdfMeta.totalFactura) + ' USD)</span>' : '')
                : '—';
        } else {
            pdfMetaEl.style.display = 'none';
        }
    }

    renderPagoSponsorTable();
}

// =========================================================
// EXTRA SAP ORDERS — add by pedido number, validate solicitante
// =========================================================
function _getExtraSet(study = _selectedPagoStudy) {
    const key = study || '_global';
    if (!EXTRA_SAP_BY_STUDY[key]) EXTRA_SAP_BY_STUDY[key] = new Set();
    return EXTRA_SAP_BY_STUDY[key];
}

function _getExtraAuthKey(study = _selectedPagoStudy) {
    return study || '_global';
}

function _isExtraSapAuthorized(study = _selectedPagoStudy) {
    return !!EXTRA_SAP_AUTH_BY_STUDY[_getExtraAuthKey(study)];
}

function _setExtraSapAuthorized(authorized, study = _selectedPagoStudy) {
    const key = _getExtraAuthKey(study);
    if (authorized) EXTRA_SAP_AUTH_BY_STUDY[key] = true;
    else delete EXTRA_SAP_AUTH_BY_STUDY[key];
}

function _getAuthorizedExtraPedidoSet(study = _selectedPagoStudy, siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : []) {
    const studyCandidates = [
        study,
        _selectedPagoStudy,
        _selectedBudgetStudy,
        '_global'
    ].filter((v, i, arr) => v && arr.indexOf(v) === i);
    const pedidoSet = new Set();
    studyCandidates.forEach(st => {
        if (!_isExtraSapAuthorized(st)) return;
        const normalized = _normalizeExtraSet(st, siciRows);
        normalized.forEach(p => pedidoSet.add(_normalizePedidoSapValue(p)));
    });
    return pedidoSet;
}

function _getAuthorizedExtraRowsForStudy(study = _selectedPagoStudy, siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : []) {
    if (!siciRows.length) return [];
    const pedidoSet = _getAuthorizedExtraPedidoSet(study, siciRows);
    if (!pedidoSet.size) return [];
    const pedidoSapKey = _getPedidoSapKey(Object.keys(siciRows[0] || {}));
    return siciRows.filter(r => pedidoSet.has(_normalizePedidoSapValue(r[pedidoSapKey])));
}

function _getPedidoSapKey(allKeys) {
    return allKeys.find(k => /^pedido[._\s]?sap$/i.test(k))
        || allKeys.find(k => /pedido.*sap/i.test(k))
        || 'PEDIDO_SAP';
}

function _normalizePedidoSapValue(value) {
    return String(value || '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '').toUpperCase();
}

function _normalizeExtraSet(study = _selectedPagoStudy, siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : []) {
    const key = study || '_global';
    const set = _getExtraSet(key);
    if (!set.size || !siciRows.length) return set;

    const pedidoSapKey = _getPedidoSapKey(Object.keys(siciRows[0] || {}));
    let changed = false;
    const normalized = new Set();

    set.forEach(value => {
        if (typeof value === 'number' && Number.isInteger(value)) {
            changed = true;
            const row = siciRows[value];
            const ped = row ? _normalizePedidoSapValue(row[pedidoSapKey]) : '';
            if (ped) normalized.add(ped);
            return;
        }
        const ped = _normalizePedidoSapValue(value);
        if (ped) normalized.add(ped);
    });

    if (changed || normalized.size !== set.size) {
        EXTRA_SAP_BY_STUDY[key] = normalized;
        _saveExtraSap();
        return normalized;
    }
    return set;
}

function _getExtraRowsForStudy(study = _selectedPagoStudy, siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : []) {
    if (!siciRows.length) return [];
    const studyCandidates = [
        study,
        _selectedPagoStudy,
        _selectedBudgetStudy,
        '_global'
    ].filter((v, i, arr) => v && arr.indexOf(v) === i);
    const pedidoSet = new Set();
    studyCandidates.forEach(st => {
        const normalized = _normalizeExtraSet(st, siciRows);
        normalized.forEach(p => pedidoSet.add(_normalizePedidoSapValue(p)));
    });
    console.log('[_getExtraRows] candidates:', studyCandidates, 'pedidoSet:', [...pedidoSet].slice(0, 5), 'size:', pedidoSet.size);
    if (!pedidoSet.size) return [];
    const pedidoSapKey = _getPedidoSapKey(Object.keys(siciRows[0] || {}));
    const result = siciRows.filter(r => pedidoSet.has(_normalizePedidoSapValue(r[pedidoSapKey])));
    if (!result.length && pedidoSet.size) {
        // Debug: show sample PEDIDO_SAP from siciRows to check format
        const samples = siciRows.slice(0, 5).map(r => _normalizePedidoSapValue(r[pedidoSapKey]));
        console.warn('[_getExtraRows] pedidoSet has', pedidoSet.size, 'items but 0 SICI matches. pedidoSapKey:', pedidoSapKey, 'sample SICI values:', samples);
    }
    return result;
}

function _saveExtraSap() {
    try {
        const obj = {};
        Object.entries(EXTRA_SAP_BY_STUDY).forEach(([k, s]) => { obj[k] = [...s]; });
        localStorage.setItem('extra_sap_orders', JSON.stringify(obj));
        localStorage.setItem('extra_sap_authorized', JSON.stringify(EXTRA_SAP_AUTH_BY_STUDY));
    } catch(e) {}
}

function _restoreExtraSap() {
    try {
        const raw = localStorage.getItem('extra_sap_orders');
        if (raw) {
            const obj = JSON.parse(raw);
            Object.entries(obj).forEach(([k, arr]) => { EXTRA_SAP_BY_STUDY[k] = new Set(arr); });
        }
        const authRaw = localStorage.getItem('extra_sap_authorized');
        if (authRaw) EXTRA_SAP_AUTH_BY_STUDY = JSON.parse(authRaw) || {};
    } catch(e) {}
}

// Resolve ALL valid Solicitantes for the current study from SAP_ALL_ROWS
// Uses existing SICI rows that match the study to find their pedidos,
// then collects all unique Solicitantes found in SAP data
// Returns a Set of valid Solicitante strings (e.g. {"Syneos", "MERCK SHARP AND DOHME I A"})
function _getExpectedSolicitante() {
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (!siciRows.length || !SAP_ALL_ROWS?.length) return new Set();
    const allKeys = Object.keys(siciRows[0] || {});
    const sapKey = _getPedidoSapKey(allKeys);

    // Build SAP solicitante lookup
    const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
    const sOrderCol = sapHdr.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
    const sSolCol = sapHdr.find(h => /solicitante/i.test(h)) || '';
    if (!sOrderCol || !sSolCol) return new Set();

    const solMap = new Map();
    SAP_ALL_ROWS.forEach(row => {
        const ped = String(row[sOrderCol] || '').trim();
        if (ped && !solMap.has(ped)) solMap.set(ped, String(row[sSolCol] || '').trim());
    });

    // Collect all unique Solicitantes from SICI pedidos
    const validSet = new Set();
    siciRows.forEach(r => {
        const ped = String(r[sapKey] || '').trim();
        if (!ped) return;
        const sol = solMap.get(ped);
        if (sol) validSet.add(sol);
    });
    return validSet;
}

// Look up a pedido SAP in SICI rows → returns {idx, row} or null
function _findSiciByPedido(pedido) {
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (!siciRows.length) return null;
    const allKeys = Object.keys(siciRows[0] || {});
    const sapKey = _getPedidoSapKey(allKeys);
    const target = pedido.trim();
    for (let i = 0; i < siciRows.length; i++) {
        if (String(siciRows[i][sapKey] || '').trim() === target) return { idx: i, row: siciRows[i] };
    }
    return null;
}

// Look up solicitante for a pedido in SAP_ALL_ROWS
function _getSolicitanteForPedido(pedido) {
    if (!SAP_ALL_ROWS?.length) return '';
    const sapHdr = Object.keys(SAP_ALL_ROWS[0] || {});
    const sOrderCol = sapHdr.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
    const sSolCol = sapHdr.find(h => /solicitante/i.test(h)) || '';
    if (!sOrderCol || !sSolCol) return '';
    const target = pedido.trim();
    for (const row of SAP_ALL_ROWS) {
        if (String(row[sOrderCol] || '').trim() === target) return String(row[sSolCol] || '').trim();
    }
    return '';
}

function addExtraSapPedidos() {
    const input = document.getElementById('ps-extra-input');
    if (!input) return;
    const raw = input.value.trim();
    if (!raw) return;

    const pedidos = raw.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    if (!pedidos.length) return;

    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (!siciRows.length) { _showExtraMsg('No hay datos SICI cargados.'); return; }

    const allKeys = Object.keys(siciRows[0] || {});
    const _k = (pat) => allKeys.find(k => pat.test(k)) || null;
    const origenKey = _k(/^origen$/i) || 'ORIGEN';
    const sapKeyR = _getPedidoSapKey(allKeys);

    const expectedSols = _getExpectedSolicitante();
    const set = _normalizeExtraSet(_selectedPagoStudy, siciRows);
    const msgs = [];
    let added = 0;

    pedidos.forEach(ped => {
        const pedNorm = _normalizePedidoSapValue(ped);
        let hasMatch = false;
        for (let i = 0; i < siciRows.length; i++) {
            if (_normalizePedidoSapValue(siciRows[i][sapKeyR]) === pedNorm) {
                const o = String(siciRows[i][origenKey] || '').trim().toUpperCase();
                if (o === 'CAJA' || o === 'FOLIO') { hasMatch = true; break; }
            }
        }
        if (!hasMatch) {
            msgs.push(`<span style="color:#f59e0b;">&#x26A0; Pedido <b>${ped}</b> no encontrado en SICI.</span>`);
            return;
        }

        // Warn about Solicitante mismatch but still add
        if (expectedSols.size) {
            const sol = _getSolicitanteForPedido(pedNorm);
            if (sol && !expectedSols.has(sol)) {
                msgs.push(`<span style="color:#ef4444;">&#x26A0; Pedido <b>${ped}</b>: Solicitante "<b>${sol}</b>" no está entre los del estudio.</span>`);
            }
        }

        if (set.has(pedNorm)) msgs.push(`<span style="color:var(--text-muted);">Pedido <b>${ped}</b> ya estaba agregado.</span>`);
        else { set.add(pedNorm); added++; }
    });

    if (added > 0) {
        _setExtraSapAuthorized(false);
        _saveExtraSap();
        msgs.unshift(`<span style="color:#22c55e;">&#x2714; ${added} pedido${added > 1 ? 's' : ''} agregado${added > 1 ? 's' : ''}.</span>`);
        msgs.push('<span style="color:#f59e0b;">La autorización manual fue reiniciada. Debe autorizar nuevamente para incluir estos pedidos en los cálculos/output.</span>');
    }
    if (msgs.length) _showExtraMsg(msgs.join('<br>'));
    input.value = '';
    renderExtraSapTable();
}

function _showExtraMsg(html, type) {
    const el = document.getElementById('ps-extra-msg');
    if (!el) return;
    el.innerHTML = html;
    el.style.display = '';
    setTimeout(() => { el.style.display = 'none'; }, 8000);
}

// Remove ALL rows for a given pedido SAP
function removeExtraSapPedido(pedido) {
    const set = _getExtraSet();
    set.delete(String(pedido || '').trim());
    _setExtraSapAuthorized(false);
    _saveExtraSap();
    renderExtraSapTable();
}

function removeExtraSapRow(pedido) {
    const set = _getExtraSet();
    set.delete(String(pedido || '').trim());
    _setExtraSapAuthorized(false);
    _saveExtraSap();
    renderExtraSapTable();
}

function removeAllExtraSap() {
    const set = _getExtraSet();
    set.clear();
    _setExtraSapAuthorized(false);
    _saveExtraSap();
    renderExtraSapTable();
}

async function toggleExtraSapAuthorization() {
    const set = _getExtraSet();
    if (!set.size) {
        _showExtraMsg('<span style="color:#f59e0b;">No hay pedidos SAP adicionales para autorizar.</span>');
        return;
    }

    const isAuthorized = _isExtraSapAuthorized();
    if (isAuthorized) {
        const removeOk = await _customConfirm(
            'Dejarán de incluirse en los cálculos y en el output Pago vs Contrato para Prod.Caja y Prod.Folios.',
            {
                title: 'Quitar Autorización Manual',
                confirmText: 'Quitar',
                cancelText: 'Cancelar',
                accent: '#f59e0b'
            }
        );
        if (!removeOk) return;
        _setExtraSapAuthorized(false);
        _saveExtraSap();
        _showExtraMsg('<span style="color:#f59e0b;">Autorización manual quitada. Los pedidos adicionales ya no serán incluidos en los cálculos/output.</span>');
        renderExtraSapTable();
        return;
    }

    const ok = await _customConfirm(
        'Aunque hoy aparezcan con X en la validación, serán agregados en los cálculos y en el output Pago vs Contrato para las hojas Prod.Caja y Prod.Folios.<br><br>Si cambia la lista de pedidos, esta autorización se reiniciará.',
        {
            title: 'Autorizar Pedidos SAP Adicionales',
            confirmText: 'Autorizar',
            cancelText: 'Cancelar',
            accent: '#3b82f6'
        }
    );
    if (!ok) return;

    _setExtraSapAuthorized(true);
    _saveExtraSap();
    _showExtraMsg('<span style="color:#22c55e;">Pedidos SAP adicionales autorizados manualmente. Serán incluidos en los cálculos/output.</span>');
    renderExtraSapTable();
}

// Track which pedidos are expanded
let _expandedExtraPedidos = new Set();

function toggleExtraPedidoDetail(pedido) {
    if (_expandedExtraPedidos.has(pedido)) _expandedExtraPedidos.delete(pedido);
    else _expandedExtraPedidos.add(pedido);
    renderExtraSapTable();
}

function renderExtraSapTable() {
    const tbody = document.getElementById('ps-extra-tbody');
    const summary = document.getElementById('ps-extra-summary');
    if (!tbody) return;

    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (!siciRows.length) { tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;padding:20px;color:var(--text-muted);">Sin datos SICI</td></tr>'; return; }

    const allKeys = Object.keys(siciRows[0] || {});
    const _k = (pat) => allKeys.find(k => pat.test(k)) || null;
    const origenKey = _k(/^origen$/i) || 'ORIGEN';
    const rutKey = pickColumn(allKeys, IMPORT_COLUMN_CANDIDATES.patientRut) || _k(/rut/i) || 'RUT';
    const pacienteKey = pickColumn(allKeys, IMPORT_COLUMN_CANDIDATES.patientName) || _k(/paciente|nombre/i) || 'PACIENTE';
    const screeningKey = _k(/screening/i) || 'SCREENING';
    const descKey = _k(/^descripci[o\u00f3]n|^prestaci[o\u00f3]n/i) || _k(/^desc/i) || 'DESCRIPCI\u00d3N';
    const exentoKey = _k(/^exento$/i) || 'EXENTO';
    const afectoKey = _k(/^afecto$/i) || 'AFECTO';
    const netoKey = _k(/^neto$/i) || 'NETO';
    const totalKey = _k(/^total$/i) || 'TOTAL';
    const statusSapKey = _k(/^status.sap$|status_sap/i) || 'STATUS_SAP';
    const sapKey = _getPedidoSapKey(allKeys);

    const selected = _normalizeExtraSet(_selectedPagoStudy, siciRows);
    const expectedSols = _getExpectedSolicitante();
    const manualAuthorized = _isExtraSapAuthorized(_selectedPagoStudy);

    const _pn = v => { const raw = String(v ?? '').replace(/[^\d.\-]/g, ''); return parseFloat(raw) || 0; };
    const _fmt = n => Math.round(n).toLocaleString('es-CL');

    // Group selected rows by PEDIDO_SAP
    const groups = new Map(); // pedido → { rows: [{idx, row}], origen, screening, rut, paciente, sumEx, sumAf, sumNeto, sumTotal, statusSap }
    siciRows.forEach(r => {
        const ped = _normalizePedidoSapValue(r[sapKey]);
        if (!ped || !selected.has(ped)) return;
        if (!groups.has(ped)) {
            groups.set(ped, {
                rows: [], origen: '', screening: '', rut: '', paciente: '',
                sumEx: 0, sumAf: 0, sumIva: 0, sumNeto: 0, sumTotal: 0, statusSap: ''
            });
        }
        const g = groups.get(ped);
        g.rows.push({ row: r });
        g.sumEx += _pn(r[exentoKey]);
        g.sumAf += _pn(r[afectoKey]);
        g.sumIva += _pn(r[afectoKey]) * 0.19;
        g.sumNeto += _pn(r[netoKey]);
        g.sumTotal += _pn(r[totalKey]);
        // Take first row's metadata
        if (!g.origen) g.origen = String(r[origenKey] || '').trim().toUpperCase();
        if (!g.screening) g.screening = String(r[screeningKey] || '').trim();
        if (!g.rut) g.rut = String(r[rutKey] || '').trim();
        if (!g.paciente) g.paciente = String(r[pacienteKey] || '').trim();
        if (!g.statusSap) g.statusSap = String(r[statusSapKey] || '').trim();
    });

    // Sort by pedido
    const sortedPedidos = [...groups.keys()].sort();

    let html = '';
    let grandEx = 0, grandAf = 0, grandIva = 0, grandNeto = 0, grandTotal = 0;

    sortedPedidos.forEach(ped => {
        const g = groups.get(ped);
        grandEx += g.sumEx; grandAf += g.sumAf; grandIva += g.sumIva; grandNeto += g.sumNeto; grandTotal += g.sumTotal;

        const o = g.origen;
        const origenBg = o === 'CAJA' ? 'rgba(59,130,246,0.15);color:#3b82f6' : 'rgba(168,85,247,0.15);color:#a855f7';
        const isExpanded = _expandedExtraPedidos.has(ped);

        // Check logic: ✓ if Pendiente AND (Solicitante matches any valid or no SAP data)
        const isPendiente = g.statusSap === 'Pendiente';
        const sol = _getSolicitanteForPedido(ped);
        const solOk = !expectedSols.size || !sol || expectedSols.has(sol);
        const checkOk = manualAuthorized || (isPendiente && solOk);
        const checkIcon = checkOk ? '<i class="fas fa-check" style="color:#22c55e;"></i>' : '<i class="fas fa-times" style="color:#ef4444;"></i>';
        const checkTitle = manualAuthorized
            ? 'Autorizado manualmente: se incluirá en los cálculos/output'
            : (!isPendiente ? 'Status SAP no es Pendiente' : (!solOk ? `Solicitante: ${sol} (no es del estudio)` : 'OK'));

        // Screening tooltip with RUT + patient
        const _esc = s => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
        const scrTooltip = _esc(`RUT: ${g.rut} | Paciente: ${g.paciente}`);

        // Main grouped row
        html += `<tr style="background:rgba(237,125,49,0.06);cursor:pointer;" onclick="toggleExtraPedidoDetail('${ped}')">
            <td style="text-align:center;padding:4px;white-space:nowrap;">
                <button onclick="event.stopPropagation();removeExtraSapPedido('${ped}')" title="Quitar pedido" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:11px;padding:2px 3px;"><i class="fas fa-times-circle"></i></button>
                <i class="fas fa-chevron-${isExpanded ? 'down' : 'right'}" style="font-size:9px;color:var(--text-muted);margin-left:2px;"></i>
            </td>
            <td style="padding:4px;font-weight:600;font-size:10px;">${ped}</td>
            <td style="padding:4px;"><span style="font-size:9px;padding:1px 5px;border-radius:4px;background:${origenBg}">${o}</span></td>
            <td style="padding:4px;font-size:9px;cursor:help;" title="${scrTooltip}">${g.screening}</td>
            <td style="text-align:right;padding:4px;font-size:9px;">${_fmt(Math.round(g.sumEx))}</td>
            <td style="text-align:right;padding:4px;font-size:9px;">${_fmt(Math.round(g.sumAf))}</td>
            <td style="text-align:right;padding:4px;font-size:9px;">${_fmt(Math.round(g.sumNeto))}</td>
            <td style="text-align:right;padding:4px;font-size:9px;">${_fmt(Math.round(g.sumIva))}</td>
            <td style="text-align:right;padding:4px;font-size:9px;font-weight:600;">${_fmt(Math.round(g.sumTotal))}</td>
            <td style="padding:4px;font-size:9px;">${g.statusSap}</td>
            <td style="text-align:center;padding:4px;" title="${checkTitle}">${checkIcon}</td>
        </tr>`;

        // Detail rows (expanded)
        if (isExpanded) {
            g.rows.forEach(({ row }) => {
                html += `<tr style="background:rgba(237,125,49,0.03);">
                    <td style="text-align:center;padding:3px;"><button onclick="removeExtraSapRow('${ped}')" title="Quitar pedido" style="background:none;border:none;color:#ef444466;cursor:pointer;font-size:10px;padding:1px 3px;"><i class="fas fa-minus-circle"></i></button></td>
                    <td colspan="2" style="padding:3px 4px;font-size:8px;color:var(--text-muted);max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${String(row[descKey] || '').trim()}">&nbsp;&nbsp;${String(row[descKey] || '').trim()}</td>
                    <td style="padding:3px 4px;font-size:8px;color:var(--text-muted);"></td>
                    <td style="text-align:right;padding:3px 4px;font-size:8px;color:var(--text-muted);">${_fmt(_pn(row[exentoKey]))}</td>
                    <td style="text-align:right;padding:3px 4px;font-size:8px;color:var(--text-muted);">${_fmt(_pn(row[afectoKey]))}</td>
                    <td style="text-align:right;padding:3px 4px;font-size:8px;color:var(--text-muted);">${_fmt(_pn(row[netoKey]))}</td>
                    <td style="text-align:right;padding:3px 4px;font-size:8px;color:var(--text-muted);">${_fmt(Math.round(_pn(row[afectoKey]) * 0.19))}</td>
                    <td style="text-align:right;padding:3px 4px;font-size:8px;color:var(--text-muted);">${_fmt(_pn(row[totalKey]))}</td>
                    <td colspan="2"></td>
                </tr>`;
            });
        }
    });

    if (!sortedPedidos.length) {
        tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;padding:20px;color:var(--text-muted);">Ingrese números de pedido SAP para agregar</td></tr>';
    } else {
        tbody.innerHTML = html;
    }

    // Summary
    if (summary) {
        const authStatus = sortedPedidos.length ? `<span>Estado: <b style="color:${manualAuthorized ? '#22c55e' : '#f59e0b'}">${manualAuthorized ? 'Autorizado' : 'No autorizado'}</b></span>` : '';
        const authBtn = sortedPedidos.length ? `<button onclick="toggleExtraSapAuthorization()" style="font-size:10px;padding:3px 8px;border-radius:4px;border:1px solid ${manualAuthorized ? '#22c55e' : '#f59e0b'};background:${manualAuthorized ? 'rgba(34,197,94,0.12)' : 'rgba(245,158,11,0.12)'};color:${manualAuthorized ? '#22c55e' : '#f59e0b'};cursor:pointer;">${manualAuthorized ? 'Autorizado' : 'Autorizar'}</button>` : '';
        const clearBtn = sortedPedidos.length ? `<button onclick="removeAllExtraSap()" style="font-size:10px;padding:3px 8px;border-radius:4px;border:1px solid #ef4444;background:rgba(239,68,68,0.08);color:#ef4444;cursor:pointer;">Quitar todos</button>` : '';
        const actionBtns = sortedPedidos.length ? `<span style="margin-left:auto;display:flex;gap:8px;align-items:center;">${authBtn}${clearBtn}</span>` : '';
        summary.innerHTML = `<span>Pedidos: <b style="color:#ed7d31">${sortedPedidos.length}</b></span>
            <span>Exento: <b>$${_fmt(Math.round(grandEx))}</b></span>
            <span>Afecto: <b>$${_fmt(Math.round(grandAf))}</b></span>
            <span>Neto: <b>$${_fmt(Math.round(grandNeto))}</b></span>
            <span>IVA: <b>$${_fmt(Math.round(grandIva))}</b></span>
            <span>Total: <b style="color:#ed7d31">$${_fmt(Math.round(grandTotal))}</b></span>
            ${authStatus}
            ${actionBtns}`;
    }

    // Badge = number of unique pedidos
    const badge = document.getElementById('ps-extra-count');
    if (badge) {
        badge.textContent = sortedPedidos.length;
        badge.style.display = sortedPedidos.length > 0 ? 'inline' : 'none';
    }
}

function toggleExtraSapPanel() {
    const body = document.getElementById('ps-extra-body');
    const chevron = document.getElementById('ps-extra-chevron');
    if (!body) return;
    const isOpen = body.style.display !== 'none';
    body.style.display = isOpen ? 'none' : '';
    if (chevron) chevron.style.transform = isOpen ? '' : 'rotate(180deg)';
    if (!isOpen) renderExtraSapTable();
}

function showExtraSapPanel() {
    const el = document.getElementById('ps-extra-sap');
    if (el) el.style.display = '';
    renderExtraSapTable();
}

function renderPagoSponsorTable() {
    const filter = (document.getElementById('ps-check-filter') || {}).value || 'all';
    const filtered = filter === 'ok' ? PAGO_SPONSOR_RESULTS.filter(r => r.check === 'OK')
                   : filter === 'verify' ? PAGO_SPONSOR_RESULTS.filter(r => r.check === 'Verificar')
                   : PAGO_SPONSOR_RESULTS;

    const fmt = n => {
        const abs = Math.abs(Math.round(n));
        const s = abs.toLocaleString('es-CL');
        return (n < 0 ? '-$' : '$') + s;
    };

    const tbody = document.getElementById('ps-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Non-production keywords (items that don't generate SICI transactions)
    const _NON_PROD_KW = [
        'site validation', 'sitevalidation',
        'additional survival', 'additionalsurvival',
        'survival follow', 'survivalfollow',
        'follow up visit', 'followupvisit',
        'vital status', 'vitalstatus',
    ];
    // SC items that are administrative (no SICI production expected)
    const _SC_NON_PROD_RX = /screen\s*fail|study\s*start|site\s*set.?up|site\s*validation|contingency|study\s*close|advertising|patient\s*recruit|archiv|document\s*storage|office\s*suppl|admin\s*suppl|re.?consent|drug\s*supply|pharmacy.*fixed|stipend|reimburs|patient.*travel|hotel|sponsor.*susar/i;

    // --- SICI-based Tx matching: filter Prod.Caja by auth criteria ---
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    const hasSici = siciRows.length > 0;
    const authYears = new Set(PAGO_SPONSOR_AUTH?.authYears || []);
    const origenFilter = PAGO_SPONSOR_AUTH?.origenFilter || null; // 'CAJA', 'FOLIO', or null

    const _normScr = s => _normalizeAuthScreening(s);

    // Build per-subject date range (min/max paymentDate) for precise SICI Tx matching
    const _subjectDateRange = new Map(); // normalized subjectId → { min: Date, max: Date }
    (PAGO_SPONSOR_AUTH?.items || []).forEach(it => {
        // rawDateObj may be a string after JSON round-trip through localStorage (PDF auth restore)
        let d = it.rawDateObj;
        if (d && !(d instanceof Date)) d = new Date(d);
        if (!d || isNaN(d.getTime())) return;
        const s = _normScr(it.subjectId);
        if (!s) return;
        if (!_subjectDateRange.has(s)) _subjectDateRange.set(s, { min: d, max: d });
        else {
            const rng = _subjectDateRange.get(s);
            if (d < rng.min) rng.min = d;
            if (d > rng.max) rng.max = d;
        }
    });

    // Resolve auth screening → RUT for patient matching
    // (_normScr defined above)
    const _txAuthScreenings = new Set();
    const _txAuthRuts = new Set();
    (PAGO_SPONSOR_AUTH?.items || []).forEach(it => {
        const n = _normScr(it.subjectId);
        if (n) _txAuthScreenings.add(n);
    });
    console.log('[PagoTx] Auth subjects (normalized):', [..._txAuthScreenings].join(', '));
    if (hasSici && _txAuthScreenings.size) {
        const allKeys = Object.keys(siciRows[0] || {});
        const rutK = allKeys.find(k => /^rut[_\s]?paciente$/i.test(k)) || allKeys.find(k => /^rut$/i.test(k)) || '';
        const scrK = allKeys.find(k => /screening|n_screening/i.test(k)) || '';
        // Resolve via SICI rows
        siciRows.forEach(r => {
            const rScr = _normScr(r[scrK]);
            if (rScr && _txAuthScreenings.has(rScr)) {
                const rut = typeof normalizeRut === 'function' ? normalizeRut(r[rutK]) : String(r[rutK] || '').trim();
                if (rut) _txAuthRuts.add(rut);
            }
        });
        // Resolve via PAC (patients file)
        if (typeof getStudyPatients === 'function' && _selectedPagoStudy) {
            const sp = getStudyPatients(_selectedPagoStudy);
            sp.forEach(p => {
                const pScr = _normScr(p.screening);
                if (pScr && _txAuthScreenings.has(pScr)) {
                    const rut = typeof normalizeRut === 'function' ? normalizeRut(p.rut) : '';
                    if (rut) _txAuthRuts.add(rut);
                }
            });
        }
    }

    // Prod.Caja filter regex: Tomografía Tórax/Pelvis/Abdomen, Dosis Contraste, Recist
    const _IMG_PROD_RX = /tomograf[i\u00ed]a?.*?(pelvis|abdomen|t[o\u00f3]rax)|recist|dosis\s*(?:de\s*)?contraste/i;

    // SICI key resolution
    let _siciOrigenKey = '', _siciDescKey = '', _siciRutKey = '', _siciScrKey = '', _siciFechaKey = '';
    let _siciConvKey = '', _siciEstudioKey = '', _siciStatusSapKey = '';
    if (hasSici) {
        const allKeys = Object.keys(siciRows[0] || {});
        _siciOrigenKey = allKeys.find(k => /^origen$/i.test(k)) || '';
        _siciDescKey = allKeys.find(k => /prestacion|descripcion/i.test(k)) || allKeys.find(k => /glosa|concepto/i.test(k)) || '';
        _siciRutKey = allKeys.find(k => /^rut[_\s]?paciente$/i.test(k)) || allKeys.find(k => /^rut$/i.test(k)) || '';
        _siciScrKey = allKeys.find(k => /screening|n_screening/i.test(k)) || '';
        _siciFechaKey = allKeys.find(k => /^fecha$/i.test(k)) || '';
        _siciConvKey = allKeys.find(k => /convenio/i.test(k)) || '';
        _siciEstudioKey = allKeys.find(k => /^estudio$/i.test(k)) || '';
        _siciStatusSapKey = allKeys.find(k => /^status[_\s]?sap$/i.test(k)) || '';
    }
    const _normStudyLocal = s => String(s || '').trim().replace(/[^a-z0-9]/gi, '').toUpperCase();
    const _activeNorm = _normStudyLocal(_selectedPagoStudy);

    // Pre-filter SICI rows that match: study + ORIGEN + year + patient + IMG procedure
    const _filteredSiciRows = hasSici ? siciRows.filter(r => {
        // Study match — skipped for rows whose RUT is explicitly referenced in the auth
        // (patient re-enrolled in a newer study while old SICI rows still carry the prior study)
        const conv = _normStudyLocal(r[_siciConvKey]);
        const est = _siciEstudioKey ? _normStudyLocal(r[_siciEstudioKey]) : '';
        const _rowRut = _siciRutKey ? (typeof normalizeRut === 'function' ? normalizeRut(r[_siciRutKey]) : String(r[_siciRutKey] || '').trim()) : '';
        const _rutIsInAuth = _rowRut && _txAuthRuts.has(_rowRut);
        if (!_rutIsInAuth && conv !== _activeNorm && est !== _activeNorm) return false;
        // ORIGEN match
        if (origenFilter) {
            const o = String(r[_siciOrigenKey] || '').trim().toUpperCase();
            if (o !== origenFilter) return false;
        }
        // Year match (from Payment Activity Date)
        if (authYears.size > 0) {
            const rowYear = _extractAuthYear(r[_siciFechaKey]);
            if (!rowYear || !authYears.has(rowYear)) return false;
        }
        // Patient match (by RUT or screening)
        if (_txAuthScreenings.size > 0) {
            let matched = false;
            if (_txAuthRuts.size) {
                const rut = typeof normalizeRut === 'function' ? normalizeRut(r[_siciRutKey]) : String(r[_siciRutKey] || '').trim();
                if (rut && _txAuthRuts.has(rut)) matched = true;
            }
            if (!matched) {
                const rScr = _normScr(r[_siciScrKey]);
                if (rScr && _txAuthScreenings.has(rScr)) matched = true;
            }
            if (!matched) return false;
        }
        // IMG procedure match (only for IMG auth type)
        if (origenFilter === 'CAJA') {
            const desc = String(r[_siciDescKey] || '').trim();
            if (!_IMG_PROD_RX.test(desc)) return false;
        }
        // STATUS_SAP must be Pendiente (Prod.Caja and Prod.Folios)
        if (_siciStatusSapKey) {
            const statusSap = String(r[_siciStatusSapKey] || '').trim();
            if (!/^pendiente$/i.test(statusSap)) return false;
        }
        return true;
    }) : [];

    // Build per-subject SICI row lookup for Tx column
    const _siciBySubject = new Map();
    _filteredSiciRows.forEach(r => {
        // Determine subject for this row
        let subj = '';
        if (_siciScrKey) subj = _normScr(r[_siciScrKey]);
        if (!subj && _siciRutKey) {
            const rut = typeof normalizeRut === 'function' ? normalizeRut(r[_siciRutKey]) : '';
            // Reverse lookup: RUT → screening
            for (const [scr] of _txAuthScreenings) {
                if (_txAuthRuts.has(rut)) { subj = rut; break; }
            }
        }
        if (!subj) subj = '__ALL__';
        if (!_siciBySubject.has(subj)) _siciBySubject.set(subj, []);
        _siciBySubject.get(subj).push(r);
    });
    console.log('[PagoTx] Filtered SICI rows:', _filteredSiciRows.length,
        '| By subject:', [..._siciBySubject.entries()].map(([k,v]) => `${k}:${v.length}`).join(', '));

    function _getTxStatus(item) {
        const d = (item.desc || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        const ds = d.replace(/\s+/g, '');
        const groupType = _classifyPagoGroup(item.paymentGroup);
        // SC items: only reject if non-production (admin-like); production SC items (imaging, labs) check SICI
        if (groupType === 'SC' && _SC_NON_PROD_RX.test(item.desc || '')) {
            return { icon: '❌', color: '#ef4444', label: 'Site Cost admin (sin Tx)', value: 'no', count: 0 };
        }
        if (groupType === 'ADMIN') return { icon: '❌', color: '#94a3b8', label: 'Gasto administrativo (sin Tx)', value: 'no', count: 0 };
        const isNonProd = _NON_PROD_KW.some(kw => d.includes(kw) || ds.includes(kw.replace(/\s+/g, '')));
        if (isNonProd) return { icon: '❌', color: '#ef4444', label: 'Sin Tx (no productivo)', value: 'no', count: 0 };
        if (!hasSici) return { icon: '❓', color: '#a3a3a3', label: 'SICI no cargado', value: '?', count: 0 };

        // Check if there are matching SICI production rows for this item's subject
        const normSubject = _normScr(item.subjectId);
        let matchRows = _siciBySubject.get(normSubject) || [];
        if (!matchRows.length) matchRows = _siciBySubject.get('__ALL__') || [];
        // SC production items (imaging/labs) use Prod.Caja; CYCLE items use Prod.Folio
        const expectedOrigin = groupType === 'CYCLE' ? 'FOLIO' : (groupType === 'SC' ? 'CAJA' : (origenFilter === 'FOLIO' ? 'FOLIO' : (origenFilter === 'CAJA' ? 'CAJA' : null)));
        if (expectedOrigin && _siciOrigenKey) {
            matchRows = matchRows.filter(r => String(r[_siciOrigenKey] || '').trim().toUpperCase() === expectedOrigin);
        }
        // Apply per-subject date range filter when available (more precise than year-only)
        if (_subjectDateRange.has(normSubject) && _siciFechaKey && matchRows.length) {
            const sr = _subjectDateRange.get(normSubject);
            const _MS_DAY = 24 * 60 * 60 * 1000;
            const rangeMin = new Date(sr.min.getTime() - 60 * _MS_DAY); // 2 months buffer before
            const rangeMax = new Date(sr.max.getTime() + 60 * _MS_DAY); // 2 months buffer after
            matchRows = matchRows.filter(r => {
                const dStr = String(r[_siciFechaKey] || '').trim();
                if (!dStr) return true;
                const d = (typeof _parseToDateObj === 'function') ? _parseToDateObj(dStr) : null;
                if (!d || isNaN(d.getTime())) return true;
                return d >= rangeMin && d <= rangeMax;
            });
        }
        const count = matchRows.length;
        const prodLabel = expectedOrigin === 'FOLIO' ? 'Prod.Folio' : 'Prod.Caja';

        if (count > 0) {
            return { icon: '✅', color: '#22c55e', label: `${count} prestaci\u00f3n(es) ${prodLabel}`, value: 'yes', count };
        }
        return { icon: '⚠️', color: '#eab308', label: `Sin ${prodLabel} coincidente`, value: 'warn', count: 0 };
    }

    // Determine if budget is loaded for the selected study
    const _hasBudget = _selectedPagoStudy && BUDGETS_BY_STUDY[_selectedPagoStudy] && BUDGETS_BY_STUDY[_selectedPagoStudy].costs && BUDGETS_BY_STUDY[_selectedPagoStudy].costs.length > 0;
    const _budgetIcon = _hasBudget ? '✅' : '❌';
    const _budgetColor = _hasBudget ? '#22c55e' : '#ef4444';

    const isPdfAuth = !!PAGO_SPONSOR_AUTH?.pdfMeta;

    let lastSubjectId = null;
    filtered.forEach((item, idx) => {
        const isOK = item.check === 'OK';
        const checkColor = isOK ? '#22c55e' : '#eab308';
        const checkIcon = isOK ? '✅' : '⚠️';
        const diffColor = item.diff === 0 ? 'var(--text-muted)' : item.diff > 0 ? '#ef4444' : '#22c55e';
        const tx = _getTxStatus(item);

        // Separator row between different subjects
        if (lastSubjectId !== null && item.subjectId && item.subjectId !== lastSubjectId) {
            const sep = document.createElement('tr');
            sep.innerHTML = '<td colspan="12" style="padding:0;height:1px;background:var(--border);"></td>';
            tbody.appendChild(sep);
        }
        lastSubjectId = item.subjectId || lastSubjectId;

        const tr = document.createElement('tr');
        const _fechaDisplay = item.paymentDate || '—';
        const _grupoDisplay = item.paymentGroup || '—';
        const _descDisplay = (() => {
            if (!isPdfAuth) return item.desc;
            const tok = _extractCycleTokenFromAuth(item);
            if (!tok) return item.desc;
            const arm = item.armLabel ? item.armLabel.replace(/\s+/g, ' ').trim() : '';
            return arm ? `${tok}_${arm}` : tok;
        })();
        tr.innerHTML = `
            <td style="font-size:9px;padding:4px 4px;color:var(--text-muted);white-space:nowrap;">${item.subjectId || '—'}</td>
            <td style="font-size:9px;padding:4px 4px;color:var(--text-muted);white-space:nowrap;">${_fechaDisplay}</td>
            <td style="font-size:9px;padding:4px 2px;color:var(--text-muted);white-space:nowrap;max-width:50px;overflow:hidden;text-overflow:ellipsis;" title="${_grupoDisplay.replace(/"/g, '&quot;')}">${_grupoDisplay}</td>
            <td style="font-size:9px;padding:4px 4px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${_descDisplay.replace(/"/g, '&quot;')}">${_descDisplay}</td>
            <td style="text-align:center;font-size:9px;padding:4px 2px;font-weight:600;max-width:30px;">${item.qtyAuth || '—'}</td>
            <td style="text-align:right;font-size:9px;padding:4px 4px;font-weight:600;">${fmt(item.totalAuth)}</td>
            <td style="font-size:9px;padding:4px 4px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${item.contractDesc.includes('Sin match') ? 'var(--text-muted)' : 'var(--text-primary)'};" title="${(item.contractDesc || '').replace(/"/g, '&quot;')}">${item.contractDesc}</td>
            <td style="text-align:right;font-size:9px;padding:4px 4px;color:var(--text-muted);">${item.unitContract ? fmt(item.unitContract) : '—'}</td>
            <td style="text-align:right;font-size:9px;padding:4px 4px;font-weight:600;color:${diffColor};">${fmt(item.diff)}</td>
            <td style="text-align:center;padding:4px 4px;" title="${_hasBudget ? 'Budget cargado' : 'Sin budget'}"><span style="font-size:10px;color:${_budgetColor};">${_budgetIcon}</span></td>
            <td style="text-align:center;padding:4px 4px;" title="${tx.label}"><span style="font-size:10px;">${tx.icon}</span></td>
            <td style="text-align:center;padding:4px 4px;" title="${item.check}"><span style="font-size:10px;">${checkIcon}</span></td>`;
        tbody.appendChild(tr);
    });
}

// Helper: count filtered SICI Prod.Caja rows matching auth criteria
function _countFilteredSiciForAuth() {
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    if (!siciRows.length || !PAGO_SPONSOR_AUTH) return 0;

    const authYears = new Set(PAGO_SPONSOR_AUTH.authYears || []);
    const origenFilter = PAGO_SPONSOR_AUTH.origenFilter || null;
    const allKeys = Object.keys(siciRows[0] || {});
    const origenK = allKeys.find(k => /^origen$/i.test(k)) || '';
    const descK = allKeys.find(k => /prestacion|descripcion/i.test(k)) || allKeys.find(k => /glosa|concepto/i.test(k)) || '';
    const fechaK = allKeys.find(k => /^fecha$/i.test(k)) || '';
    const convK = allKeys.find(k => /convenio/i.test(k)) || '';
    const estK = allKeys.find(k => /^estudio$/i.test(k)) || '';
    const rutK = allKeys.find(k => /^rut[_\s]?paciente$/i.test(k)) || allKeys.find(k => /^rut$/i.test(k)) || '';
    const scrK = allKeys.find(k => /screening|n_screening/i.test(k)) || '';
    const statusSapK = allKeys.find(k => /^status[_\s]?sap$/i.test(k)) || '';

    const _normSt = s => String(s || '').trim().replace(/[^a-z0-9]/gi, '').toUpperCase();
    const activeNorm = _normSt(_selectedPagoStudy);
    const IMG_RX = /tomograf[i\u00ed]a?.*?(pelvis|abdomen|t[o\u00f3]rax)|recist|dosis\s*(?:de\s*)?contraste/i;
    const _parseDate = v => (typeof _parseToDateObj === 'function') ? _parseToDateObj(v) : null;

    // Build auth screening set
    const _normScr = s => _normalizeAuthScreening(s);
    const authScrs = new Set();
    const authRuts = new Set();
    const authRangeByScr = new Map();
    const authRangeByRut = new Map();
    (PAGO_SPONSOR_AUTH.items || []).forEach(it => { const n = _normScr(it.subjectId); if (n) authScrs.add(n); });
    (PAGO_SPONSOR_AUTH.items || []).forEach(it => {
        const n = _normScr(it.subjectId);
        let d = it.rawDateObj;
        if (!d) d = _parseDate(it.paymentDate);
        if (typeof d === 'string') d = _parseDate(d);
        if (!n || !(d instanceof Date) || isNaN(d.getTime())) return;
        const ts = d.getTime();
        const prev = authRangeByScr.get(n);
        if (!prev) authRangeByScr.set(n, { min: ts, max: ts });
        else {
            if (ts < prev.min) prev.min = ts;
            if (ts > prev.max) prev.max = ts;
        }
    });
    if (authScrs.size) {
        siciRows.forEach(r => {
            const rScr = _normScr(r[scrK]);
            if (rScr && authScrs.has(rScr)) {
                const rut = typeof normalizeRut === 'function' ? normalizeRut(r[rutK]) : '';
                if (rut) authRuts.add(rut);
            }
        });
        if (typeof getStudyPatients === 'function' && _selectedPagoStudy) {
            getStudyPatients(_selectedPagoStudy).forEach(p => {
                const pScr = _normScr(p.screening);
                if (pScr && authScrs.has(pScr)) {
                    const rut = typeof normalizeRut === 'function' ? normalizeRut(p.rut) : '';
                    if (rut) {
                        authRuts.add(rut);
                        if (authRangeByScr.has(pScr)) authRangeByRut.set(rut, authRangeByScr.get(pScr));
                    }
                }
            });
        }
        siciRows.forEach(r => {
            const rScr = _normScr(r[scrK]);
            const rut = typeof normalizeRut === 'function' ? normalizeRut(r[rutK]) : '';
            if (rScr && rut && authRangeByScr.has(rScr) && !authRangeByRut.has(rut)) authRangeByRut.set(rut, authRangeByScr.get(rScr));
        });
    }
    const allRanges = [...authRangeByScr.values()];
    const globalRange = allRanges.length ? {
        min: Math.min(...allRanges.map(v => v.min)),
        max: Math.max(...allRanges.map(v => v.max))
    } : null;
    const _rangeBufferMs = 2 * 24 * 3600 * 1000;

    let count = 0;
    siciRows.forEach(r => {
        const conv = _normSt(r[convK]);
        const est = estK ? _normSt(r[estK]) : '';
        const rowRut = rutK ? (typeof normalizeRut === 'function' ? normalizeRut(r[rutK]) : '') : '';
        const rutIsInAuth = rowRut && authRuts.has(rowRut);
        if (!rutIsInAuth && conv !== activeNorm && est !== activeNorm) return;
        if (origenFilter) { const o = String(r[origenK] || '').trim().toUpperCase(); if (o !== origenFilter) return; }
        if (authYears.size) { const yr = _extractAuthYear(r[fechaK]); if (!yr || !authYears.has(yr)) return; }
        if (authScrs.size) {
            let matched = false;
            if (authRuts.size) { const rut = typeof normalizeRut === 'function' ? normalizeRut(r[rutK]) : ''; if (rut && authRuts.has(rut)) matched = true; }
            if (!matched) { const rScr = _normScr(r[scrK]); if (rScr && authScrs.has(rScr)) matched = true; }
            if (!matched) return;
        }
        if (fechaK) {
            const rowDate = _parseDate(r[fechaK]);
            if (rowDate) {
                const rowTime = rowDate.getTime();
                let inRange = false;
                if (rowRut && authRangeByRut.has(rowRut)) {
                    const range = authRangeByRut.get(rowRut);
                    inRange = rowTime >= (range.min - _rangeBufferMs) && rowTime <= (range.max + _rangeBufferMs);
                } else {
                    const rScr = _normScr(r[scrK]);
                    if (rScr && authRangeByScr.has(rScr)) {
                        const range = authRangeByScr.get(rScr);
                        inRange = rowTime >= (range.min - _rangeBufferMs) && rowTime <= (range.max + _rangeBufferMs);
                    } else if (globalRange) {
                        inRange = rowTime >= (globalRange.min - _rangeBufferMs) && rowTime <= (globalRange.max + _rangeBufferMs);
                    }
                }
                if (!inRange) return;
            }
        }
        if (origenFilter === 'CAJA') { const desc = String(r[descK] || '').trim(); if (!IMG_RX.test(desc)) return; }
        // STATUS_SAP must be Pendiente (Prod.Caja and Prod.Folios)
        if (statusSapK) { const st = String(r[statusSapK] || '').trim(); if (!/^pendiente$/i.test(st)) return; }
        count++;
    });
    return count;
}

function clearPagoSponsor() {
    if (_selectedPagoStudy) {
        delete PAGO_AUTH_BY_STUDY[_selectedPagoStudy];
        delete PAGO_RESULTS_BY_STUDY[_selectedPagoStudy];
    }
    document.getElementById('ps-file-status').textContent = 'Sube la autorizaci\u00f3n del sponsor para analizar';
    renderPagoSponsorView();
    _renderPagoStudyCards();
}

function exportPagoSponsorXLSX() {
    if (!_loadTracker._done) {
        const pending = Object.entries(_loadTracker._steps).filter(([,v]) => !v).map(([k]) => k.toUpperCase());
        _showInfoModal(
            'Tablas en carga',
            'Espera a que terminen de cargar todas las tablas antes de exportar.'
            + '<br><br><span style="font-size:11px;color:var(--accent-yellow);"><i class="fas fa-spinner fa-spin" style="margin-right:4px;"></i>Faltan: <strong>' + (pending.join(', ') || 'finalizando...') + '</strong></span>',
            'fa-clock', '#f59e0b'
        );
        return;
    }
    if (!PAGO_SPONSOR_RESULTS.length) return;

    const _factMode = _getStudyFacturacionMode(_selectedPagoStudy);

    // Metadata rows for PDF auth header section
    const _pdfMeta = PAGO_SPONSOR_AUTH?.pdfMeta;
    const _pdfCur = _pdfMeta?.currency || 'USD';
    let _pdfRefNum = _pdfMeta?.refNum || '';
    // If refNum was not parsed (old session), allow user to enter it once and cache
    if (!_pdfRefNum && _pdfMeta) {
        const _prompted = window.prompt('Número de referencia IQVIA (dejar vacío si no aplica):', '');
        if (_prompted && _prompted.trim()) {
            _pdfRefNum = _prompted.trim();
            _pdfMeta.refNum = _pdfRefNum;
        }
    }
    const _pdfTotalFac = _pdfMeta?.totalFactura > 0 ? _pdfMeta.totalFactura : 0;
    const _pdfSubtotal = _pdfMeta?.subtotal > 0 ? _pdfMeta.subtotal : 0;

    const wsData = [];
    // TC and deadline info
    wsData.push([`TC USD/CLP: $${USD_TO_CLP.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2})}`, '', '', '', '', '', 'Enviar antes de las 13:00 hrs a Soporte Facturación', '', '', '', '', '']);
    if (_pdfMeta) {
        if (_pdfRefNum) wsData.push([`Número de referencia IQVIA: ${_pdfRefNum}`, '', '', '', '', '', '', '', '', '', '', '']);
        if (_pdfTotalFac) wsData.push([`Total de la factura: $${Math.round(_pdfTotalFac).toLocaleString('es-CL')} ${_pdfCur}`, '', '', '', '', '', '', '', '', '', '', '']);
        else if (_pdfSubtotal) wsData.push([`Subtotal: $${Math.round(_pdfSubtotal).toLocaleString('es-CL')} ${_pdfCur}`, '', '', '', '', '', '', '', '', '', '', '']);
        wsData.push(['', '', '', '', '', '', '', '', '', '', '', '']); // blank separator
    }

    wsData.push(['Subject', 'Fecha', 'Grupo', 'Facturación', 'Ítem Autorización', 'Qty', '$ Pago', 'Ítem Contrato', '$ Contrato', 'Diff', 'Tx', 'Check']);

    // Tx status helper (same logic as renderPagoSponsorTable)
    const _NPK = ['site validation','sitevalidation','additional survival','additionalsurvival','survival follow','survivalfollow','follow up visit','followupvisit','vital status','vitalstatus'];
    const _siciR = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    const _hasSici = _siciR.length > 0;
    function _txVal(desc) {
        const d = (desc||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
        const ds = d.replace(/\s+/g,'');
        if (_NPK.some(kw => d.includes(kw) || ds.includes(kw.replace(/\s+/g,'')))) return 'Sin Tx';
        if (_hasSici) return 'Con Tx';
        return '?';
    }

    PAGO_SPONSOR_RESULTS.forEach(r => {
        wsData.push([
            r.subjectId || '',
            r.paymentDate || '',
            r.paymentGroup || '',
            _factMode,
            r.desc,
            r.qtyAuth || '',
            Math.round(r.totalAuth),
            r.contractDesc,
            Math.round(r.unitContract),
            Math.round(r.diff),
            _txVal(r.desc),
            r.check
        ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Set column widths
    ws['!cols'] = [
        { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 40 }, { wch: 6 }, { wch: 14 },
        { wch: 40 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 12 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Propuesta Facturación');

    const _filenameCurrency = _getPagoSponsorAuthCurrency();

    // Build filename: Factura_<study>_$<totalFactura>_<refNum>.xlsx
    const _studySlug = (_selectedPagoStudy || 'ESTUDIO').replace(/[/\\:*?"<>|]/g, '-');
    let _filename = `Factura_${_studySlug}`;
    if (_pdfTotalFac) {
        _filename += `_${_formatPagoSponsorFilenameAmount(_pdfTotalFac, _filenameCurrency)}`;
    }
    if (_pdfRefNum) _filename += `_${_pdfRefNum}`;
    _filename += '.xlsx';

    XLSX.writeFile(wb, _filename);
}

// =========================================================
// EXPORT PAGO SPONSOR - FULL MULTI-SHEET XLSX
// =========================================================
let _jsZipLoaderPromise = null;

function _ensureJSZipLoaded() {
    if (typeof JSZip !== 'undefined') return Promise.resolve(JSZip);
    if (_jsZipLoaderPromise) return _jsZipLoaderPromise;
    _jsZipLoaderPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
        script.onload = () => (typeof JSZip !== 'undefined') ? resolve(JSZip) : reject(new Error('JSZip no disponible'));
        script.onerror = () => reject(new Error('No se pudo cargar JSZip'));
        document.head.appendChild(script);
    });
    return _jsZipLoaderPromise;
}

function _downloadBlobFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function _safeWriteWorkbookFile(wb, filename) {
    try {
        XLSX.writeFile(wb, filename);
        return true;
    } catch (err) {
        console.warn('XLSX.writeFile failed, trying blob fallback', err);
    }
    try {
        const workbookArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
        const blob = new Blob([
            workbookArray
        ], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        _downloadBlobFile(blob, filename);
        return true;
    } catch (err) {
        console.error('Workbook blob fallback failed', err);
        return false;
    }
}

function _applyTabColorToWorksheetXml(xml, rgb) {
    const tabColorNode = `<tabColor rgb="${rgb}"/>`;

    if (/<sheetPr\b[^>]*\/>/.test(xml)) {
        return xml.replace(/<sheetPr\b([^>]*)\/>/, `<sheetPr$1>${tabColorNode}</sheetPr>`);
    }

    if (/<sheetPr\b[^>]*>[\s\S]*?<\/sheetPr>/.test(xml)) {
        return xml.replace(/<sheetPr\b([^>]*)>([\s\S]*?)<\/sheetPr>/, (match, attrs, inner) => {
            if (/<tabColor\b[^>]*\/>/.test(inner)) {
                return `<sheetPr${attrs}>${inner.replace(/<tabColor\b[^>]*\/>/, tabColorNode)}</sheetPr>`;
            }
            return `<sheetPr${attrs}>${tabColorNode}${inner}</sheetPr>`;
        });
    }

    return xml.replace(/<worksheet\b([^>]*)>/, `<worksheet$1><sheetPr>${tabColorNode}</sheetPr>`);
}

async function _writeWorkbookWithColoredTabs(wb, filename, greenSheetNames) {
    const JSZipLib = await _ensureJSZipLoaded();
    const workbookArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
    const zip = await JSZipLib.loadAsync(workbookArray);
    const workbookXmlFile = zip.file('xl/workbook.xml');
    const workbookRelsFile = zip.file('xl/_rels/workbook.xml.rels');
    if (!workbookXmlFile || !workbookRelsFile) throw new Error('No se pudo abrir la estructura interna del XLSX');

    const workbookXml = await workbookXmlFile.async('string');
    const workbookRelsXml = await workbookRelsFile.async('string');
    const relPathById = new Map();
    const relRegex = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Type="[^"]*\/worksheet"[^>]*Target="([^"]+)"[^>]*\/?/g;
    let relMatch;
    while ((relMatch = relRegex.exec(workbookRelsXml)) !== null) {
        const relId = relMatch[1];
        const target = relMatch[2].replace(/^\/+/, '').replace(/^xl\//, '');
        relPathById.set(relId, `xl/${target}`);
    }

    const sheetRegex = /<sheet\b[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"[^>]*\/?/g;
    let sheetMatch;
    while ((sheetMatch = sheetRegex.exec(workbookXml)) !== null) {
        const sheetName = sheetMatch[1];
        if (!greenSheetNames.has(sheetName)) continue;
        const sheetPath = relPathById.get(sheetMatch[2]);
        if (!sheetPath) continue;
        const sheetFile = zip.file(sheetPath);
        if (!sheetFile) continue;
        const sheetXml = await sheetFile.async('string');
        zip.file(sheetPath, _applyTabColorToWorksheetXml(sheetXml, 'FF22C55E'));
    }

    const patchedBlob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        compression: 'DEFLATE'
    });
    _downloadBlobFile(patchedBlob, filename);
}

function _showInfoModal(title, msg, icon, iconColor) {
    const ov = document.getElementById('info-modal-overlay');
    document.getElementById('info-modal-title').textContent = title;
    document.getElementById('info-modal-msg').innerHTML = msg;
    const iEl = document.getElementById('info-modal-icon');
    iEl.className = 'fas ' + (icon || 'fa-info-circle');
    iEl.style.color = iconColor || 'var(--accent-blue)';
    const wrap = document.getElementById('info-modal-icon-wrap');
    wrap.style.background = (iconColor || 'var(--accent-blue)').replace(')', ',0.12)').replace('var(--accent-blue)', 'rgba(99,102,241,0.12)');
    if (iconColor === '#f59e0b' || iconColor === 'var(--accent-yellow)') wrap.style.background = 'rgba(245,158,11,0.12)';
    else if (iconColor === '#ef4444' || iconColor === 'var(--accent-red)') wrap.style.background = 'rgba(239,68,68,0.12)';
    else wrap.style.background = 'rgba(99,102,241,0.12)';
    ov.style.display = 'flex';
}
function _hideInfoModal() {
    document.getElementById('info-modal-overlay').style.display = 'none';
}

async function exportPagoSponsorFullXLSX() {
    try {
        if (typeof XLSX === 'undefined') { _showInfoModal('Error', 'SheetJS no disponible.', 'fa-exclamation-circle', '#ef4444'); return; }
        // Block export until all tables finish loading
        if (!_loadTracker._done) {
            const pending = Object.entries(_loadTracker._steps).filter(([,v]) => !v).map(([k]) => k.toUpperCase());
            _showInfoModal(
                'Tablas en carga',
                'Espera a que terminen de cargar todas las tablas antes de exportar.'
                + '<br><br><span style="font-size:11px;color:var(--accent-yellow);"><i class="fas fa-spinner fa-spin" style="margin-right:4px;"></i>Faltan: <strong>' + (pending.join(', ') || 'finalizando...') + '</strong></span>',
                'fa-clock', '#f59e0b'
            );
            return;
        }
        if (!PAGO_SPONSOR_RESULTS.length && !PAGO_SPONSOR_AUTH) {
            _showInfoModal(
                'Sin autorización',
                'No hay datos de autorización cargados.<br>Sube primero el archivo de pago del sponsor.',
                'fa-file-upload', '#f59e0b'
            );
            return;
        }

        // Ensure SAP data is loaded (fetch from server if not in memory)
        if (!SAP_ALL_ROWS || !SAP_ALL_ROWS.length) {
            try {
                const resp = await fetch('/api/read-xlsx?kind=sap');
                if (resp.ok) {
                    const data = await resp.json();
                    if (Array.isArray(data.rows) && data.rows.length) {
                        SAP_ALL_ROWS = data.rows;
                        console.log('[SAP] Loaded from API:', SAP_ALL_ROWS.length, 'rows');
                    }
                }
            } catch(e) { console.warn('[SAP] Could not fetch SAP data:', e); }
        }

    const wb = XLSX.utils.book_new();
    const suffix = getDateSuffix();
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    const firstRow = siciRows[0] || {};
    const allKeys = Object.keys(firstRow);
    const _k = (pattern) => allKeys.find(k => pattern.test(k)) || null;
    const totalKey = _k(/^total$/i) || 'TOTAL';
    const resumenKey = _k(/^resumen$/i) || 'RESUMEN';
    const origenKey = _k(/^origen$/i) || 'ORIGEN';
    const convenioKey = _k(/^convenio/i) || _k(/^estudio/i) || 'CONVENIO';
    const descKey = _k(/^descripci[oó]n|^prestaci[oó]n/i) || _k(/^desc/i) || 'DESCRIPCIÓN';
    const folioKey = _k(/folio$/i) || 'FOLIO';
    const netoKey = _k(/^neto$/i) || 'NETO';
    const fechaKey = _k(/^fecha/i) || 'FECHA';
    const rutKey = _k(/^rut[_\s]?paciente$/i) || _k(/^rut$/i) || 'RUT';
    const pacienteKey = _k(/^paciente$/i) || 'PACIENTE';
    const fichaKey = _k(/^ficha$/i) || 'FICHA';
    const sapKey = _k(/pedido.*sap|sap/i) || 'PEDIDO_SAP';
    const statusFacKey = _k(/status.*fac|factur/i) || 'STATUS_FAC';
    const screeningKey = _k(/screening/i) || 'SCREENING';
    const budgetKey = _k(/^budget$/i) || 'BUDGET';
    const budgetCurrKey = _k(/moneda.*budget|budget.*curr/i) || 'MONEDA_BUDGET';
    const budgetClpKey = _k(/budget.*clp/i) || 'BUDGET_CLP';
    const transaccionKey = _k(/^transacci[oó]n|^transaccion$/i) || 'TRANSACCION';
    const ordenCoKey = _k(/orden.*co|^orden$/i) || 'ORDEN CO';
    const estudioKey = _k(/^estudio$/i) || '';

    // Contract reference (used across multiple sheets)
    const _activeStudy = _selectedPagoStudy || _selectedBudgetStudy || Object.keys(BUDGETS_BY_STUDY || {})[0] || '';
    const _contract = SITE_COST_CONTRACTS.find(c => _normStudy(c.protocol) === _normStudy(_activeStudy))
        || SITE_COST_CONTRACTS[0]
        || null;

    const _parseNum = (v) => {
        if (v == null) return 0;
        const n = Number(v);
        if (Number.isFinite(n)) return n;
        const s = String(v).replace(/[^0-9.,-]/g, '');
        const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
        const m = Number(norm);
        return Number.isFinite(m) ? m : 0;
    };

    // Static CO override map — highest priority, used when dynamic lookup fails
    const _STUDY_CO_OVERRIDE = {
        'GCT1046-06': '200826',
    };

    const _findRegCoKey = (reg) => {
        if (!reg) return '';
        return Object.keys(reg).find(k => /orden.*co|co.*finanzas|finanzas.*co|^co$|^co\s*\(/i.test(k)) || '';
    };

    const _extractCoFromConvenio = (rawValue) => {
        const raw = String(rawValue || '').trim();
        const match = raw.match(/^([0-9]{4,})\b/);
        return match ? match[1] : '';
    };

    const _findStrictRegulatorioForStudy = (studyName) => {
        if (!REGULATORIO_DATA.length || !studyName) return null;
        const studyNorm = _normStudy(studyName || '');
        if (!studyNorm) return null;
        const estKey = Object.keys(REGULATORIO_DATA[0] || {}).find(k => k.toLowerCase().trim() === 'estudio') || 'Estudio';
        for (const row of REGULATORIO_DATA) {
            const estNorm = _normStudy(row[estKey]);
            if (!estNorm) continue;
            if (estNorm === studyNorm || estNorm.includes(studyNorm)) return row;
        }
        return null;
    };

    const _resolveStudyFinancialCo = (studyName) => {
        // 1. Static override — always wins
        const studyNormOverride = _normStudy(studyName || '');
        for (const [k, v] of Object.entries(_STUDY_CO_OVERRIDE)) {
            if (_normStudy(k) === studyNormOverride) return v;
        }

        const reg = studyName ? _findStrictRegulatorioForStudy(studyName) : null;
        const regCoKey = _findRegCoKey(reg);
        if (regCoKey) {
            const regCo = String(reg[regCoKey] || '').trim();
            if (regCo) return regCo;
        }

        const studyNorm = _normStudy(studyName || '');
        const matchingRows = siciRows.filter(r => {
            const rawConv = String(r[convenioKey] || '').trim();
            const rawEst = estudioKey ? String(r[estudioKey] || '').trim() : '';
            const convNorm = _normStudy(rawConv);
            const estNorm = _normStudy(rawEst);
            return studyNorm && (convNorm === studyNorm || estNorm === studyNorm || convNorm.includes(studyNorm) || estNorm.includes(studyNorm));
        });
        const compoundConvenioCo = matchingRows.map(r => _extractCoFromConvenio(r[convenioKey])).find(Boolean);
        if (compoundConvenioCo) return compoundConvenioCo;

        return '';
    };

    const _resolveStudyCoValue = (studyName) => {
        const studyNorm = _normStudy(studyName || '');
        const exactMatchingRows = siciRows.filter(r => {
            const rawConv = String(r[convenioKey] || '').trim();
            const rawEst = estudioKey ? String(r[estudioKey] || '').trim() : '';
            const convNorm = _normStudy(rawConv);
            const estNorm = _normStudy(rawEst);
            return !studyNorm || convNorm === studyNorm || estNorm === studyNorm || convNorm.includes(studyNorm) || estNorm.includes(studyNorm);
        });

        const partialMatchingRows = exactMatchingRows.length ? [] : siciRows.filter(r => {
            const rawConv = String(r[convenioKey] || '').trim();
            const rawEst = estudioKey ? String(r[estudioKey] || '').trim() : '';
            const convNorm = _normStudy(rawConv);
            const estNorm = _normStudy(rawEst);
            return !studyNorm || studyNorm.includes(convNorm) || studyNorm.includes(estNorm);
        });

        const matchingRows = exactMatchingRows.length ? exactMatchingRows : partialMatchingRows;

        const compoundConvenioCo = matchingRows.map(r => _extractCoFromConvenio(r[convenioKey])).find(Boolean);
        if (compoundConvenioCo) return compoundConvenioCo;

        const reg = studyName ? _findStrictRegulatorioForStudy(studyName) : null;
        const regCoKey = _findRegCoKey(reg);
        if (regCoKey) {
            const regCo = String(reg[regCoKey] || '').trim();
            if (regCo) return regCo;
        }

        const directSiciCo = matchingRows.map(r => String(r[ordenCoKey] || '').trim()).find(Boolean);
        if (directSiciCo) return directSiciCo;

        if (PAGO_SPONSOR_AUTH?.rawHeaders?.length && PAGO_SPONSOR_AUTH.rawRows?.length) {
            const coIdx = PAGO_SPONSOR_AUTH.rawHeaders.findIndex(h => /orden.*co|co.*finanzas|finanzas.*co|^co$|^order/i.test(h));
            if (coIdx >= 0) {
                const authCo = String(PAGO_SPONSOR_AUTH.rawRows[0][coIdx] || '').trim();
                if (authCo) return authCo;
            }
        }

        return '';
    };

    const _STUDY_FACTURA_HEADER_OVERRIDE = {
        'GCT1046-06': {
            sponsorName: 'IQVIA RDS INC',
            taxId: '55.555.555-5',
            address: 'CAROLINA DEL NORTE 27703',
            exchangeLabel: 'Tipo Cambio',
            glosaTitle: 'CORRESPONDIENTE AL ESTUDIO GCT1046-06:',
            glosaSubtitle: 'Correspondiente al estudio GCT1046-06',
        },
    };

    function _getFacturaHeaderOverride(studyName, ivaFactor) {
        const normalizedStudy = _normStudy(studyName || '');
        let override = null;
        Object.entries(_STUDY_FACTURA_HEADER_OVERRIDE).some(([study, cfg]) => {
            if (_normStudy(study) === normalizedStudy) {
                override = cfg;
                return true;
            }
            return false;
        });
        const exchangeValue = override?.exchangeLabel
            ? USD_TO_CLP.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : (ivaFactor === 1 ? '1' : '1,19');
        return {
            sponsorName: override?.sponsorName || 'MERCK SHARP & DOHME (I A) CORP',
            taxId: override?.taxId || '53.043.540-8',
            address: override?.address || 'Av. Mariano Sánchez Fontecilla # 310 Piso 8 - Las Condes',
            exchangeLabel: override?.exchangeLabel || '',
            exchangeValue,
            glosaTitle: override?.glosaTitle || 'CORRESPONDIENTE A ESTUDIOS CLINICOS:',
            glosaSubtitle: override?.glosaSubtitle || 'Correspondiente a Estudios Clínicos',
        };
    }

    // --- Sponsor-based pedido filter: exclude SAP pedidos from other sponsors ---
    const _normSp = (raw) => {
        const s = String(raw || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (s.includes('MERCK')) return 'MERCK';
        if (s.includes('BRISTOL') || s.includes('MYERS') || s.includes('BMS')) return 'BRISTOL';
        if (s.includes('SYNEOS')) return 'SYNEOS';
        if (s.includes('GILEAD')) return 'GILEAD';
        if (s.includes('TAKEDA')) return 'TAKEDA';
        if (s.includes('MODERNA')) return 'MODERNA';
        if (s.includes('EXELIXIS')) return 'EXELIXIS';
        if (s.includes('GENMAB')) return 'GENMAB';
        if (s.includes('ROCHE') || s.includes('HOFFMANN')) return 'ROCHE';
        return s.trim() || '';
    };
    const _studySponsorRaw = ((typeof DATA !== 'undefined' && DATA.studies
        ? DATA.studies.find(s => _normStudy(s.name) === _normStudy(_activeStudy)) : null)?.sponsor || '')
        || (/^MK/i.test(String(_activeStudy || '').trim()) ? 'MERCK' : '');
    const _studySponsors = new Set(
        _studySponsorRaw.split(/[\/,&]+/).map(s => _normSp(s.trim())).filter(Boolean)
    );
    // Strip float ".0" artifact from pedido/transaccion/folio values (e.g. "355905.0A" → "355905A")
    const _cleanNum = v => String(v ?? '').trim().replace(/\.0(?=[A-Za-z]|$)/g, '');

    // Pre-build Set of pedidos whose SAP solicitante matches the study's sponsor(s)
    const _sponsorPedidos = new Set();
    if (_studySponsors.size && SAP_ALL_ROWS?.length) {
        const _spHdr = Object.keys(SAP_ALL_ROWS[0] || {});
        const _spOrdCol = _spHdr.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
        const _spSolCol = _spHdr.find(h => /solicitante/i.test(h)) || '';
        if (_spOrdCol && _spSolCol) {
            SAP_ALL_ROWS.forEach(row => {
                const ped = _cleanNum(row[_spOrdCol]);
                const sol = _normSp(row[_spSolCol]);
                if (ped && _studySponsors.has(sol)) _sponsorPedidos.add(ped);
            });
        }
    }
    const _prevKey = allKeys.find(k => /^previsi[oó]n$/i.test(k)) || 'PREVISION';
    const _pedidoSapKey = _getPedidoSapKey(allKeys);
    // Known pharmaceutical sponsors — only these are used as definitive PREVISION filters.
    // Non-sponsor values (FONASA, ISAPRE, etc.) are ignored so the row can still pass via PEDIDO_SAP.
    const _KNOWN_SPONSORS = new Set(['MERCK','BRISTOL','SYNEOS','GILEAD','TAKEDA','MODERNA','EXELIXIS','GENMAB','ROCHE','MSD']);
    // Check if a SICI row belongs to the study's sponsor
    const _sponsorOk = (r) => {
        if (!_studySponsors.size) return true;

        const prev = String(r[_prevKey] || '').trim();
        if (prev) {
            const normPrev = _normSp(prev);
            // Only use PREVISION as definitive filter when it resolves to a known sponsor
            if (normPrev && _KNOWN_SPONSORS.has(normPrev)) {
                return _studySponsors.has(normPrev);
            }
            // Non-sponsor PREVISION (FONASA, ISAPRE, etc.) — fall through to PEDIDO_SAP check
        }

        if (_sponsorPedidos.size) {
            const ped = _cleanNum(r[_pedidoSapKey]);
            if (ped) return _sponsorPedidos.has(ped);
        }

        return true;
    };
    // Build auth screening/RUT sets early so _prodPrevisionOk can reference them
    const _normProdScr = s => _normalizeAuthScreening(s);
    const _prodAuthScrs = new Set();
    const _prodAuthRuts = new Set();
    (PAGO_SPONSOR_AUTH?.items || []).forEach(it => {
        const s = _normProdScr(it.subjectId);
        if (s) _prodAuthScrs.add(s);
    });
    if (_prodAuthScrs.size) {
        const _psp = getStudyPatients(_activeStudy);
        _psp.forEach(p => {
            const pScr = _normProdScr(p.screening);
            if (pScr && _prodAuthScrs.has(pScr)) { const rut = normalizeRut(p.rut); if (rut) _prodAuthRuts.add(rut); }
        });
        siciRows.forEach(r => {
            const rScr = _normProdScr(r[screeningKey]);
            if (rScr && _prodAuthScrs.has(rScr)) { const rut = normalizeRut(r[rutKey]); if (rut) _prodAuthRuts.add(rut); }
        });
    }
    const _isAuthPatient = (row) => {
        if (!_prodAuthScrs.size) return true;
        const rowScr = _normProdScr(row[screeningKey]);
        if (rowScr && _prodAuthScrs.has(rowScr)) return true;
        if (!_prodAuthRuts.size) return false;
        const rut = normalizeRut(row[rutKey]);
        return rut && _prodAuthRuts.has(rut);
    };

    const _isMk3475587Study = _normStudy(_activeStudy) === _normStudy('MK3475-587');
    const _prodPrevisionOk = (r) => {
        // For payment authorizations, the filtered SICI rows tied to the authorized
        // screening/RUT are the source of truth even when the sponsor/CRO label varies.
        if (_prodAuthScrs.size && _isAuthPatient(r)) return true;
        if (_isMk3475587Study) {
            const prev = String(r[_prevKey] || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
            return /\bLAB\s+MERCK\b/.test(prev);
        }
        return _sponsorOk(r);
    };

    // Helper: style a worksheet with colored headers
    function _applyBasicStyle(ws, numCols) {
        try { _styleWorksheet(ws, numCols || [], null); } catch(e) { /* ignore styling errors */ }
    }

    function _computePxQCategorySums(studyName) {
        const d = studyName ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[studyName]) : null;
        if (!d || !Array.isArray(d.costs) || !Array.isArray(d.cycles)) {
            return { byCat: {}, total: 0 };
        }
        // Ensure patients are populated from base data
        if (!d.patients || !d.patients.length) {
            const sp = _getBudgetVisiblePatients(d, getStudyPatients(studyName));
            d.patients = sp.map(p => ({ name: p.nombre, id: p.screening || '', values: d.cycles.map(() => null) }));
        }
        const factPerCycle = d.cycles.map((_, ci) => {
            let count = 0;
            if (d._facturado) {
                d.patients.forEach(p => {
                    if (d._facturado[_getBudgetFacturadoKey(p, ci)]) count++;
                });
            }
            return count;
        });
        const byCat = {};
        d.costs.forEach(row => {
            const label = String(row.role || row.category || '').toUpperCase();
            let catTotal = 0;
            d.cycles.forEach((_, ci) => {
                const qty = factPerCycle[ci];
                const pxqBase = _getBudgetRowCycleIncome(row, ci);
                if (pxqBase > 0 && qty > 0) catTotal += pxqBase * qty;
            });
            byCat[label] = Math.round(catTotal);
        });
        const total = Object.values(byCat).reduce((s, v) => s + (v || 0), 0);
        return { byCat, total };
    }

    function _withBudgetCategoryAliases(byCat) {
        const normalized = {};
        Object.entries(byCat || {}).forEach(([key, value]) => {
            normalized[String(key || '').replace(/\.$/, '').toUpperCase()] = Math.round(value || 0);
        });
        const aliasPairs = [
            ['PI', 'DR'],
            ['IMAGEN', 'IMG'],
            ['CARDIO', 'CARD'],
            ['QUIMIO', 'BOX'],
            ['COORD.', 'COORD']
        ];
        aliasPairs.forEach(([target, source]) => {
            if (!(target in normalized) && (source in normalized)) normalized[target] = normalized[source];
        });
        return normalized;
    }

    // Shared values (set in Factura section 1, reused in Resumen Items section 1b)
    let _sharedPropExento = 0, _sharedPropAfecto = 0, _sharedAdjIVA = 0, _sharedColDSum = 0;
    let _sharedImgExento = 0, _sharedImgAfecto = 0;
    let _sharedFolioExento = 0, _sharedFolioAfecto = 0;
    let _sharedAfCartas = 0, _sharedExCartas = 0, _sharedFoliosPorCobrar = 0;
    let _sharedHonMed = 0, _sharedHonCoord = 0, _sharedTransp = 0, _sharedSubtotalHonor = 0;
    let _sharedOver = 0, _sharedIngProt = 0, _sharedOtrosIng = 0, _sharedSubtotalOver = 0;
    let _sharedFueraCiclo = 0, _sharedTotalNeto = 0, _sharedSubtotalCartas = 0;

    // Hoisted: Prod.Caja / Prod.Folios pivot TOTAL (used to patch Budget + Factura)
    let _cajaPivotTotal = 0;
    let _cajaPivotExento = 0, _cajaPivotAfecto = 0, _cajaPivotNeto = 0, _cajaPivotIva = 0;
    let _folioPivotTotal = 0;
    let _folioPivotExento = 0, _folioPivotAfecto = 0, _folioPivotIva = 0;
    let _prodRoleClpTotals = {};
    let _prodRoleUsdTotals = {};
    // Budget sheet: summary row indexes (set in section 2)
    let _budgetSummaryStartRow = -1;
    let _budgetImgRowIdx = -1;
    let _budgetBoxRowIdx = -1;
    let _budgetTotalRowIdx = -1;
    let _budgetRoleRowIdxMap = {};
    // Factura sheet: BOX row/col positions (set in section 1)
    let _facturaBoxRow = -1;
    let _facturaTotalRow = -1;

    const _roundUsd = (value) => Math.round(((Number(value) || 0) / (USD_TO_CLP || 1)) * 100) / 100;
    const _FAC_LAYOUT = {
        origen: 0,
        grupo: 1,
        desc: 2,
        usdGross: 3,
        usdRet: 4,
        usdNet: 5,
        clpGross: 6,
        clpRet: 7,
        clpNet: 8,
        exento: 9,
        afecto: 10,
        cuenta: 11,
        desc2: 12,
        material: 13,
        spacer1: 14,
        rightExento: 15,
        rightAfecto: 16,
    };
    const _FAC_SUMMARY_LAYOUT = {
        labelStart: 14,
        labelEnd: 14,
        account: 15,
        amount: 16,
        titleStart: 14,
        titleEnd: 16,
    };
    const _getFacturaRetentionPct = (pdfMeta) => Number(pdfMeta?.retencionesPct) > 0 ? Number(pdfMeta.retencionesPct) : 15;
    const _buildFacturaDisplayMetrics = ({ grossClp = 0, exentoClp = 0, afectoNetClp = 0, mat = '', retentionPct = 15 } = {}) => {
        const gross = Math.round(Number(grossClp) || 0);
        const exentoBase = Math.round(Number(exentoClp) || 0);
        const afectoBase = Math.round(Number(afectoNetClp) || 0);
        const matCode = String(mat || '').trim();
        const applyRetention = !(matCode === '02' || matCode === '00');
        const retClp = applyRetention ? Math.round(gross * ((Number(retentionPct) || 0) / 100)) : 0;
        const netClp = gross - retClp;
        let exentoOut = 0;
        let afectoOut = 0;
        if (!applyRetention) {
            exentoOut = exentoBase;
            afectoOut = afectoBase;
        } else if (matCode === '08' || (exentoBase > 0 && afectoBase === 0)) {
            exentoOut = netClp;
        } else {
            afectoOut = netClp;
        }
        return {
            usdGross: gross ? _roundUsd(gross) : 0,
            usdRet: retClp ? _roundUsd(retClp) : 0,
            usdNet: netClp ? _roundUsd(netClp) : 0,
            clpGross: gross,
            clpRet: retClp,
            clpNet: netClp,
            exento: exentoOut,
            afecto: afectoOut,
        };
    };
    const _getFacturaDisplaySplit = ({ grossClp = 0, exentoClp = 0, afectoNetClp = 0, mat = '' } = {}) => {
        const gross = Math.round(Number(grossClp) || 0);
        const exentoBase = Math.round(Number(exentoClp) || 0);
        const afectoBase = Math.round(Number(afectoNetClp) || 0);
        const matCode = String(mat || '').trim();
        if (matCode === '02' || matCode === '00') {
            return {
                exento: exentoBase,
                afecto: Math.max(0, gross - exentoBase),
            };
        }
        return {
            exento: exentoBase,
            afecto: afectoBase,
        };
    };

    // ----- 1. FACTURA (réplica de layout para validación) -----
    {
        const facturaStudy = _selectedPagoStudy || _selectedBudgetStudy || Object.keys(BUDGETS_BY_STUDY)[0] || '';
        const pxq = _computePxQCategorySums(facturaStudy);
        const c = pxq.byCat || {};

        // If PxQ total is 0 but there's an auth total, inject auth-based IMG budget
        // (e.g. MK3475-587: all auth items are imaging, no cycle-based payments)
        const _facAuthTotal = _convertPagoSponsorAmountToClp((PAGO_SPONSOR_AUTH?.items || []).reduce((s, it) => s + (it.totalAuth || 0), 0));

        // Compute Prod.Caja IMG costs (EXENTO/AFECTO) filtered by auth patient
        // Shared keys and auth patient filter for Factura cost computation
        const _facCtRx = /tomograf[i\u00ed]a?.*?(pelvis|abdomen|t[o\u00f3]rax)|recist|dosis\s*(?:de\s*)?contraste/i;
        const _facStatusK = _k(/^status.sap$|status_sap/i) || 'STATUS_SAP';
        const _facExentoK = _k(/^exento$/i) || 'EXENTO';
        const _facAfectoK = _k(/^afecto$/i) || 'AFECTO';
        const _facIvaK = _k(/^iva$/i) || 'IVA';
        const _facTotalK = _k(/^total$/i) || 'TOTAL';
        // Resolve auth patient screenings → RUTs
        const _facScrs = new Set();
        const _facRuts = new Set();
        (PAGO_SPONSOR_AUTH?.items || []).forEach(it => {
            const s = _normalizeAuthScreening(it.subjectId);
            if (s) _facScrs.add(s);
        });
        if (_facScrs.size) {
            const _fsp = getStudyPatients(facturaStudy);
            _fsp.forEach(p => {
                const pScr = _normalizeAuthScreening(p.screening);
                if (pScr && _facScrs.has(pScr)) { const rut = normalizeRut(p.rut); if (rut) _facRuts.add(rut); }
            });
            siciRows.forEach(r => {
                const rScr = _normalizeAuthScreening(r[screeningKey]);
                if (rScr && _facScrs.has(rScr)) { const rut = normalizeRut(r[rutKey]); if (rut) _facRuts.add(rut); }
            });
        }
        const _facIsAuth = (row) => {
            if (!_facScrs.size) return true;
            if (_facRuts.size) { const rut = normalizeRut(row[rutKey]); if (rut && _facRuts.has(rut)) return true; }
            const scr = _normalizeAuthScreening(row[screeningKey]);
            return scr && _facScrs.has(scr);
        };

        // Extra SAP orders selected by user — only included after manual authorization
        let _facExtraRows = _getAuthorizedExtraRowsForStudy(facturaStudy, siciRows);
        // Fallback: read ALL keys from EXTRA_SAP_BY_STUDY if normal lookup returned empty
        if (!_facExtraRows.length && siciRows.length) {
            const _allFacPedidos = new Set();
            Object.entries(EXTRA_SAP_BY_STUDY).forEach(([studyKey, set]) => {
                if (!_isExtraSapAuthorized(studyKey) || !set || typeof set.forEach !== 'function') return;
                set.forEach(v => { const n = _normalizePedidoSapValue(v); if (n) _allFacPedidos.add(n); });
            });
            if (_allFacPedidos.size) {
                const facSapK = _getPedidoSapKey(allKeys);
                _facExtraRows = siciRows.filter(r => _allFacPedidos.has(_normalizePedidoSapValue(r[facSapK])));
            }
        }
        const _facExtraOk = () => true;

        // CAJA IMG costs: auth patient CT SCAN Pendiente + extra CAJA
        let _facImgExento = 0, _facImgAfecto = 0, _facImgIva = 0, _facImgCostoTotal = 0;
        {
            const _facCajaRows = siciRows.filter(r => {
                const o = String(r[origenKey] || '').trim().toUpperCase();
                const desc = String(r[descKey] || '').trim();
                const sSap = String(r[_facStatusK] || '').trim();
                return o === 'CAJA' && _facCtRx.test(desc) && sSap === 'Pendiente' && _facIsAuth(r) && _prodPrevisionOk(r);
            });
            _facImgExento = Math.round(_facCajaRows.reduce((s, r) => s + _parseNum(r[_facExentoK]), 0));
            _facImgAfecto = Math.round(_facCajaRows.reduce((s, r) => s + _parseNum(r[_facAfectoK]), 0));
            _facImgIva = Math.round(_facCajaRows.reduce((s, r) => s + _parseNum(r[_facIvaK]), 0));
            _facImgCostoTotal = Math.round(_facCajaRows.reduce((s, r) => s + _parseNum(r[_facTotalK]), 0));

            // Add extra SAP CAJA orders (only those passing check)
            _facExtraRows.forEach(r => {
                if (!_facExtraOk(r)) return;
                const o = String(r[origenKey] || '').trim().toUpperCase();
                if (o === 'CAJA') {
                    _facImgExento += Math.round(_parseNum(r[_facExentoK]));
                    _facImgAfecto += Math.round(_parseNum(r[_facAfectoK]));
                    _facImgIva += Math.round(_parseNum(r[_facIvaK]));
                    _facImgCostoTotal += Math.round(_parseNum(r[_facTotalK]));
                }
            });
        }

        // FOLIO costs: auth patient Pendiente + extra FOLIO
        let _facFolioExento = 0, _facFolioAfecto = 0, _facFolioIva = 0, _facFolioCostoTotal = 0;
        let _facExtraFolioTotal = 0; // extra FOLIO costs only (= BOX costo from Budget)
        {
            const _facFolioRows = siciRows.filter(r => {
                const o = String(r[origenKey] || '').trim().toUpperCase();
                const sSap = String(r[_facStatusK] || '').trim();
                return o === 'FOLIO' && sSap === 'Pendiente' && _facIsAuth(r) && _prodPrevisionOk(r);
            });
            _facFolioExento = Math.round(_facFolioRows.reduce((s, r) => s + _parseNum(r[_facExentoK]), 0));
            _facFolioAfecto = Math.round(_facFolioRows.reduce((s, r) => s + _parseNum(r[_facAfectoK]), 0));
            _facFolioIva = Math.round(_facFolioRows.reduce((s, r) => s + _parseNum(r[_facIvaK]), 0));
            _facFolioCostoTotal = Math.round(_facFolioRows.reduce((s, r) => s + _parseNum(r[_facTotalK]), 0));

            // Add extra SAP FOLIO orders (only those passing check)
            _facExtraRows.forEach(r => {
                if (!_facExtraOk(r)) return;
                const o = String(r[origenKey] || '').trim().toUpperCase();
                if (o === 'FOLIO') {
                    _facFolioExento += Math.round(_parseNum(r[_facExentoK]));
                    _facFolioAfecto += Math.round(_parseNum(r[_facAfectoK]));
                    _facFolioIva += Math.round(_parseNum(r[_facIvaK]));
                    _facFolioCostoTotal += Math.round(_parseNum(r[_facTotalK]));
                    _facExtraFolioTotal += Math.round(_parseNum(r[_facTotalK]));
                }
            });
        }

        const _facBudgetCategories = _withBudgetCategoryAliases(c);
        const _facBudgetHasCycleRevenue = Object.values(_facBudgetCategories).some(v => Number(v || 0) > 0);
        const _facBudgetBaseTotal = Math.round(pxq.total || 0);
        const _facBudgetOvhTotal = Math.round(_facBudgetBaseTotal * 0.2);
        const _facBudgetMsdTotal = _facBudgetBaseTotal + _facBudgetOvhTotal;
        const _facSiteCostsBudget = Math.max(0, _facAuthTotal - _facBudgetMsdTotal);
        if (_facAuthTotal > 0 && !_facBudgetHasCycleRevenue) {
            // Utility = Budget - Costo Caja - Costo Folio (BOX)
            const _imgUtilidad = _facAuthTotal - _facImgCostoTotal - _facExtraFolioTotal;
            _facBudgetCategories['IMAGEN'] = Math.max(0, _imgUtilidad);
        }

        let facProtocol = facturaStudy || _contract?.protocol || '';
        if (!facProtocol && PAGO_SPONSOR_AUTH?.rawHeaders?.length && PAGO_SPONSOR_AUTH.rawRows?.length) {
            const sIdx = PAGO_SPONSOR_AUTH.rawHeaders.findIndex(h => /study\s*name|estudio|protocolo/i.test(h));
            if (sIdx >= 0) facProtocol = String(PAGO_SPONSOR_AUTH.rawRows[0][sIdx] || '').trim();
        }

        // CO priority: strict SICI/CONVENIO -> strict Regulatorio -> auth file -> fallback XXXXXX
        let facCO = _resolveStudyFinancialCo(facProtocol) || _resolveStudyCoValue(facProtocol);
        if (!facCO) facCO = 'XXXXXX';

        const authTotal = _convertPagoSponsorAmountToClp((PAGO_SPONSOR_AUTH?.items || []).reduce((s, it) => s + (it.totalAuth || 0), 0));
        const totalIngresos = authTotal > 0 ? authTotal : Math.round(pxq.total || 0);

        // IVA factor depends on Facturación mode: Bruto → 1.19, Neto → 1
        const _facMode = _getStudyFacturacionMode(facturaStudy);
        const _ivaFactor = _facMode === 'Neto' ? 1 : 1.19;

        const exentoKey = _k(/^exento$/i) || 'EXENTO';
        const afectoKey = _k(/^afecto$/i) || 'AFECTO';
        const siciExento = Math.round(siciRows.reduce((s, r) => s + _parseNum(r[exentoKey]), 0));
        let montoExento = Math.max(0, siciExento);
        if (montoExento > totalIngresos) montoExento = 0;
        const montoAfecto = Math.max(0, Math.round((totalIngresos - montoExento) / _ivaFactor));
        const iva = Math.max(0, totalIngresos - montoExento - montoAfecto);

        // These will be computed AFTER templateRows are filled from budget PxQ
        // (see below, after templateRows.forEach that fills val/ex/af)

        const fmt = n => Math.round(n || 0);
        const facNum = (value) => {
            const numeric = Number(value || 0);
            return numeric === 0 ? '' : value;
        };
        const title = `PROTOCOLO ${facProtocol}   -   CO ${facCO}`;
        const facturaHeader = _getFacturaHeaderOverride(facProtocol, _ivaFactor);

        // Grid wide enough for the grouped USD/CLP layout
        const aoa = Array.from({ length: 130 }, () => Array(17).fill(''));

        // Header
        aoa[1][2] = title;
        aoa[2][2] = facturaHeader.sponsorName;
        aoa[3][2] = facturaHeader.taxId;
        aoa[4][2] = facturaHeader.address;
        if (facturaHeader.exchangeLabel) {
            aoa[5][2] = facturaHeader.exchangeLabel;
            aoa[5][3] = facturaHeader.exchangeValue;
        } else {
            aoa[4][12] = facturaHeader.exchangeValue;
        }
        aoa[7][_FAC_LAYOUT.usdGross] = 'USD';
        aoa[7][_FAC_LAYOUT.clpGross] = 'CLP';
        aoa[8][_FAC_LAYOUT.desc] = 'Descripcion';
        aoa[8][_FAC_LAYOUT.usdGross] = 'USD';
        aoa[8][_FAC_LAYOUT.usdRet] = 'RETENCION';
        aoa[8][_FAC_LAYOUT.usdNet] = 'TOTAL';
        aoa[8][_FAC_LAYOUT.clpGross] = 'CLP';
        aoa[8][_FAC_LAYOUT.clpRet] = 'RETENCION';
        aoa[8][_FAC_LAYOUT.clpNet] = 'TOTAL';
        aoa[8][_FAC_LAYOUT.exento] = 'Exento';
        aoa[8][_FAC_LAYOUT.afecto] = 'Afecto';
        aoa[8][_FAC_LAYOUT.cuenta] = 'Cuenta';
        aoa[8][_FAC_LAYOUT.desc2] = 'Descripcion';
        aoa[8][_FAC_LAYOUT.material] = 'Material';
        aoa[8][_FAC_LAYOUT.rightExento] = 'Exento';
        aoa[8][_FAC_LAYOUT.rightAfecto] = 'Afecto';

        const writeMain = (r, t) => {
            if (t.colA) aoa[r][_FAC_LAYOUT.origen] = t.colA;
            if (t.colB != null) aoa[r][_FAC_LAYOUT.grupo] = t.colB;
            aoa[r][_FAC_LAYOUT.desc] = t.label;
            const metrics = _buildFacturaDisplayMetrics({
                grossClp: t.val,
                exentoClp: t.ex,
                afectoNetClp: t.afDef,
                mat: t.mat,
                retentionPct: _getFacturaRetentionPct(PAGO_SPONSOR_AUTH?.pdfMeta),
            });
            aoa[r][_FAC_LAYOUT.usdGross] = facNum(metrics.usdGross);
            aoa[r][_FAC_LAYOUT.usdRet] = facNum(metrics.usdRet);
            aoa[r][_FAC_LAYOUT.usdNet] = facNum(metrics.usdNet);
            aoa[r][_FAC_LAYOUT.clpGross] = facNum(metrics.clpGross);
            aoa[r][_FAC_LAYOUT.clpRet] = facNum(metrics.clpRet);
            aoa[r][_FAC_LAYOUT.clpNet] = facNum(metrics.clpNet);
            const displaySplit = _getFacturaDisplaySplit({ grossClp: t.val, exentoClp: t.ex, afectoNetClp: t.afDef, mat: t.mat });
            aoa[r][_FAC_LAYOUT.exento] = facNum(displaySplit.exento);
            aoa[r][_FAC_LAYOUT.afecto] = facNum(displaySplit.afecto);
            aoa[r][_FAC_LAYOUT.cuenta] = t.cuenta;
            aoa[r][_FAC_LAYOUT.desc2] = t.desc2;
            aoa[r][_FAC_LAYOUT.material] = t.mat;
            aoa[r][_FAC_LAYOUT.rightExento] = facNum(displaySplit.exento);
            aoa[r][_FAC_LAYOUT.rightAfecto] = facNum(displaySplit.afecto);
        };

        // Main template rows (replica style from reference)
        // budgetCat: links row to pxq.byCat key for auto-fill
        const templateRows = [
            // Bloque 1 – Costos directos (mat 02/00 = mixto, no se llenan desde budget)
            { colA: 'CAJA', label: 'Laboratorio', cuenta: '1100401130', desc2: 'LABORATORIO', mat: '02' },
            { colA: 'CAJA', label: 'Imágenes Afecto', cuenta: '1100401130', desc2: 'IMAGEN', mat: '02', _costKey: 'imgAfecto' },
            { colA: 'CAJA', label: 'Imágenes Exento', cuenta: '1100401130', desc2: 'IMAGEN', mat: '02', _costKey: 'imgExento' },
            { colA: 'CAJA', label: 'Cardiologia', cuenta: '1100401130', desc2: 'IMAGEN', mat: '02' },
            { colA: 'Folio', label: 'Quimioterapia', cuenta: '1100401117', desc2: 'QUIMIOTERAPIA', mat: '00', _costKey: 'folioAfecto' },
            { colA: 'Folio', label: 'cateter', cuenta: '1100401117', desc2: 'QUIMIOTERAPIA', mat: '00', _costKey: 'folioExento' },
            // Bloque 2 – Utilidades (mat 07 = afecto)
            { colA: 'LAB', colB: 1, label: 'Laboratorio Utilidad', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'LAB' },
            { colA: 'IMAGEN', colB: 2, label: 'Imágenes  Utilidad Afecto', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'IMAGEN' },
            { label: 'Imágenes  Utilidad Exento', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { colA: 'CARDIO', colB: 3, label: 'Cardiologia Utilidad', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'CARDIO' },
            { colA: 'QUIMIO', colB: 4, label: 'Quimioterapia Utilidad Farmacia Utilidad', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'QUIMIO' },
            { colB: 4, label: 'Pharmacy, complex, Cisplatin', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { label: 'Pharmacy complex Gemcitabine', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { colA: 'FARM', colB: 4, label: 'Pharmacy Cost / Fees / general (box) (CICLO)', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'FARM' },
            { colA: 'Non-SOC', colB: 4, label: 'Chemotherapy administration Cisplatin IV', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'NON-SOC' },
            { colB: 4, label: 'Chemotherapy administration Gemcitabine IV', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { colA: 'recist', colB: 2, label: 'Response Evaluation Criteria in Solid tumors (RECI)', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'RECIST' },
            { colB: 5, label: 'Utilidad cateter', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            // Bloque 3 – Honorarios (mat 08 = exento / no afecto)
            { colA: 'PI', label: 'Honorarios Medicos', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '08', budgetCat: 'PI' },
            { colA: 'COORD.', label: 'Honorarios Coordinacion', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '08', budgetCat: 'COORD' },
            { colA: 'TRANSP', label: 'Transporte', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '08', budgetCat: 'TRANSP' },
            { label: 'Ingreso paciente Protocolo', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '08' },
            { label: 'Study Coordinator', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '08' },
            // Bloque 4 – Overhead (mat 07 = afecto, mat 96 = afecto)
            { colA: 'OVER', label: 'Overhead', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', budgetCat: 'OVER' },
            { label: 'Archived Tumor Specimen Retrieval', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { label: 'Archived Tumor Specimen Retrieval', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { label: 'Study Start-Up Fee/Site Set-Up Fee', cuenta: '4110102110', desc2: 'INGRESOS FUERA DE CICLO', mat: '96', authMatch: /study\s*start|site\s*set[\-\s]*up/i },
            { label: 'Pharmacy: Set-Up Fee', cuenta: '4110102110', desc2: 'INGRESOS FUERA DE CICLO', mat: '96', authMatch: /pharmacy.*set[\-\s]*up/i },
            { label: 'Contingency Allotment, Site', cuenta: '4110102110', desc2: 'INGRESOS FUERA DE CICLO', mat: '96', _reconcileKey: 'SITE_COSTS_RESIDUAL' },
            { label: 'Site Validation', cuenta: '4110102111', desc2: 'INGRESOS FUERA DE CICLO', mat: '96', authMatch: /site\s*valid/i },
            { label: 'Office supplies/admin supplies/Inc Pharmacy fixed and document storage 2023', cuenta: '4110102110', desc2: 'INGRESOS FUERA DE CICLO', mat: '96' },
            { colA: 'Adm.fees', label: 'Administrative Fees Susar', cuenta: '4110102110', desc2: 'INGRESOS FUERA DE CICLO', mat: '96', budgetCat: 'ADM.FEES' },
            { label: 'Serious Adverse Event(SAE) reporting', cuenta: '4110102110', desc2: 'INGRESOS FUERA DE CICLO', mat: '96' },
            { label: 'Bone Scan', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07' },
            { label: 'Ingreso paciente Protocolo', cuenta: '4110102102', desc2: 'INGRESOS PACIENTES PROT.', mat: '07', _reconcileKey: 'AFECTO_INGRESO_PROTOCOLO' },
        ];

        // --- Fill values from budget PxQ per category ---
        // Normalize category keys (handle COORD. vs COORD etc.)
        const cNorm = _facBudgetCategories;

        const _applyTemplateValueByMaterial = (row, value) => {
            const rounded = Math.round(value || 0);
            row.val = rounded;
            if (row.mat === '08') {
                row.ex = rounded;
                row.af = 0;
                row.afDef = 0;
            } else {
                row.ex = 0;
                row.af = rounded;
                row.afDef = Math.round(rounded / _ivaFactor);
            }
        };

        const _withBudgetOvh = (value) => {
            const rounded = Math.round(value || 0);
            return rounded + Math.round(rounded * 0.2);
        };

        templateRows.forEach(t => {
            // Cost rows filled from Prod.Caja SICI data
            if (t._costKey) {
                if (t._costKey === 'imgAfecto') {
                    // Primera columna Afecto (col G) = bruto (afecto + IVA real de datos); segunda columna Afecto (col M) = neto sin IVA
                    // Usamos la suma del IVA real de las filas para evitar diferencias de redondeo (sumar vs multiplicar)
                    const _imgBruto = _facImgAfecto + _facImgIva;
                    t.val = _imgBruto; t.ex = 0; t.af = _imgBruto; t.afDef = _facImgAfecto;
                } else if (t._costKey === 'imgExento') {
                    t.val = _facImgExento; t.ex = _facImgExento; t.af = 0; t.afDef = 0;
                } else if (t._costKey === 'folioAfecto') {
                    // Consolidado en una sola linea (Quimioterapia):
                    // Usar TOTAL real para evitar diferencia de redondeo vs EXENTO+AFECTO+IVA
                    const _folioTotal = _facFolioCostoTotal;
                    const _folioBruto = _folioTotal - _facFolioExento;
                    t.val = _folioTotal; t.ex = _facFolioExento; t.af = _folioBruto; t.afDef = _facFolioAfecto;
                } else if (t._costKey === 'folioExento') {
                    // Se mantiene la fila cateter por layout, pero sin montos.
                    t.val = 0; t.ex = 0; t.af = 0; t.afDef = 0;
                }
                return;
            }
            if (!t.budgetCat) { t.val = 0; t.ex = 0; t.af = 0; t.afDef = 0; return; }
            const catKey = t.budgetCat.replace(/\.$/, '').toUpperCase();
            const v = Math.round(cNorm[catKey] || c[t.budgetCat] || c[t.budgetCat.toUpperCase()] || 0);
            let facturaTransferVal = _withBudgetOvh(v);
            if (catKey === 'IMAGEN') {
                facturaTransferVal = _withBudgetOvh(v) - _facImgCostoTotal + _facSiteCostsBudget;
            }
            // Regla afecto/exento por Material:
            //   07, 96 → afecto (col G), exento = 0
            //   08     → exento (col F), afecto = 0
            //   02, 00 → mixto (por defecto afecto)
            // 1st Afecto (col G) = bruto value; 2nd Afecto (col M) = deflated by IVA factor
            _applyTemplateValueByMaterial(t, facturaTransferVal);
        });

        // --- Fill administrative concepts directly from Autorización de Pago ---
        // These are concepts that come from the auth file, not from PxQ budget
        if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.items && PAGO_SPONSOR_AUTH.items.length) {
            templateRows.forEach(t => {
                if (!t.authMatch) return;
                // Find matching auth item(s) — sum all matches
                let totalVal = 0;
                PAGO_SPONSOR_AUTH.items.forEach(authItem => {
                    if (t.authMatch.test(authItem.desc)) {
                        totalVal += Math.round(authItem.totalAuth || 0);
                    }
                });
                if (totalVal > 0) {
                    t.val = totalVal;
                    // These are afecto (mat 96)
                    t.ex = 0;
                    t.af = totalVal;
                    t.afDef = Math.round(totalVal / _ivaFactor);
                }
            });
        }

        if (_facAuthTotal > 0) {
            const _facturaCurrentTotal = templateRows.reduce((sum, row) => sum + Math.round(row.val || 0), 0);
            const _siteResidual = _facAuthTotal - _facturaCurrentTotal;
            if (_siteResidual !== 0) {
                const _quimioResidualRow = templateRows.find(t => t.budgetCat === 'QUIMIO');
                if (_quimioResidualRow) {
                    _applyTemplateValueByMaterial(_quimioResidualRow, Math.round((_quimioResidualRow.val || 0) + _siteResidual));
                }
            }

            const _secondExTotal = templateRows.reduce((sum, row) => sum + (fmt(row.ex) || 0), 0);
            const _secondAfTotal = templateRows.reduce((sum, row) => sum + (fmt(row.afDef) || 0), 0);
            const _secondGrossTotal = _secondExTotal + _secondAfTotal + Math.round(_secondAfTotal * 0.19);
            const _secondResidual = _facAuthTotal - _secondGrossTotal;
            if (_secondResidual !== 0) {
                const _afIngresoProtRow = templateRows.find(t => t._reconcileKey === 'AFECTO_INGRESO_PROTOCOLO');
                if (_afIngresoProtRow) {
                    _afIngresoProtRow.afDef = Math.round((_afIngresoProtRow.afDef || 0) + _secondResidual);
                }
            }
        }
        let curRow = 9;
        const templateRowIdxs = [];
        const subtotalRows = [];
        templateRows.forEach(t => {
            writeMain(curRow, t);
            templateRowIdxs.push(curRow);
            curRow += 1;
        });

        // Totales bloque principal — suma de cada columna de las filas de arriba
        const sumCol = (col) => templateRows.reduce((s, t) => s + (fmt(t[col]) || 0), 0);
        const retentionPct = _getFacturaRetentionPct(PAGO_SPONSOR_AUTH?.pdfMeta);
        const facturaMetricsRows = templateRows.map(t => _buildFacturaDisplayMetrics({ grossClp: t.val, exentoClp: t.ex, afectoNetClp: t.afDef, mat: t.mat, retentionPct }));
        const sumMetric = (key) => facturaMetricsRows.reduce((s, row) => s + (Number(row[key]) || 0), 0);
        const colUsdGross = sumMetric('usdGross');
        const colUsdRet = sumMetric('usdRet');
        const colUsdNet = sumMetric('usdNet');
        const colClpGross = sumMetric('clpGross');
        const colClpRet = sumMetric('clpRet');
        const colClpNet = sumMetric('clpNet');
        const colExento = sumMetric('exento');
        const colAfecto = sumMetric('afecto');

        aoa[curRow][_FAC_LAYOUT.desc] = 'TOTAL INGRESOS';
        aoa[curRow][_FAC_LAYOUT.usdGross] = facNum(colUsdGross);
        aoa[curRow][_FAC_LAYOUT.usdRet] = facNum(colUsdRet);
        aoa[curRow][_FAC_LAYOUT.usdNet] = facNum(colUsdNet);
        aoa[curRow][_FAC_LAYOUT.clpGross] = facNum(colClpGross);
        aoa[curRow][_FAC_LAYOUT.clpRet] = facNum(colClpRet);
        aoa[curRow][_FAC_LAYOUT.clpNet] = facNum(colClpNet);
        aoa[curRow][_FAC_LAYOUT.exento] = facNum(colExento);
        aoa[curRow][_FAC_LAYOUT.afecto] = facNum(colAfecto);
        aoa[curRow][_FAC_LAYOUT.rightExento] = facNum(colExento);
        aoa[curRow][_FAC_LAYOUT.rightAfecto] = facNum(colAfecto);
        const totalIngresosRow = curRow;

        // --- Compute summary variables from filled template rows ---
        const _catVal = (cat) => { const r = templateRows.find(t => t.budgetCat === cat); return r ? fmt(r.val) : 0; };
        // _catValDef: returns 2nd Afecto column (deflated) for afecto rows, or exento value for mat 08
        const _catValDef = (cat) => { const r = templateRows.find(t => t.budgetCat === cat); if (!r) return 0; return r.mat === '08' ? fmt(r.ex) : fmt(r.afDef); };
        const vLAB   = _catVal('LAB');
        const vIMAGEN = _catVal('IMAGEN');
        const vCARDIO = _catVal('CARDIO');
        const vQUIMIO = _catVal('QUIMIO');
        const vFARM  = _catVal('FARM');
        const vNONSOC = _catVal('NON-SOC');
        const vRECIST = _catVal('RECIST');
        const vPI    = _catVal('PI');
        const vCOORD = _catVal('COORD');
        const vTRANSP = _catVal('TRANSP');
        const vOVER  = _catVal('OVER');
        const vADMFEES = _catVal('ADM.FEES');

        // Cartas de resguardo (1300000002) = cost rows mat 02
        const _mat02Rows = templateRows.filter(t => t.mat === '02');
        const afCartas = _mat02Rows.reduce((s, t) => s + (fmt(t.afDef) || 0), 0);
        const exCartas = _mat02Rows.reduce((s, t) => s + (fmt(t.ex) || 0), 0);
        const subtotalCartas = afCartas + exCartas;

        // Folios por cobrar (1300000000) = cost rows mat 00 using only deflated 2nd columns
        const foliosPorCobrar = templateRows.filter(t => t.mat === '00').reduce((s, t) => s + (fmt(t.ex) || 0) + (fmt(t.afDef) || 0), 0);

        // Honorarios
        const honMed = vPI;
        const honCoord = vCOORD;
        const transp = vTRANSP;
        const subtotalHonor = honMed + honCoord + transp;

        // Overhead — use 2nd Afecto column (deflated)
        const over = _catValDef('OVER');
        const ingProtAfecto = templateRows.find(t => t._reconcileKey === 'AFECTO_INGRESO_PROTOCOLO');
        const ingProt = _catValDef('QUIMIO') + _catValDef('FARM') + (ingProtAfecto ? (fmt(ingProtAfecto.afDef) || 0) : 0);
        // Otros Ingresos Relacionados = utility of IMAGEN (mat 07), neto (deflated)
        const otrosIng = _catValDef('IMAGEN');
        const subtotalOver = over + ingProt + otrosIng;

        // Fuera de ciclo (mat 96) — consolidated sum of ALL template rows with mat 96
        // Use 2nd Afecto column (afDef = deflated by IVA factor), not raw val
        const fueraCiclo = templateRows.filter(t => t.mat === '96').reduce((s, t) => s + (fmt(t.afDef) || 0), 0);

        // Total Neto = 1300000002 + 1300000000 + 1400000008 + 1400000007 + 1400000096
        const totalNeto = subtotalCartas + foliosPorCobrar + subtotalHonor + subtotalOver + fueraCiclo;

        // Proporcionalidad (left side, cols C-D)
        // Monto Exento = sum 2nd Exento col (L); Monto Afecto = sum 2nd Afecto col (M)
        // IVA = 19% of Monto Afecto; TOTAL FACTURA must equal col Valor (D) total
        const propExento = colExento;
        const propAfecto = colAfecto;
        const propIVA = Math.round(propAfecto * 0.19);
        // TOTAL FACTURA = Exento + Afecto + IVA — adjust for rounding so it matches colDSum
        let propTotal = propExento + propAfecto + propIVA;
        const propDiff = Math.round(colClpGross) - propTotal;     // rounding residual
        const adjIVA = propIVA + propDiff;        // absorb residual in IVA

        aoa[curRow + 4][_FAC_LAYOUT.desc] = 'Proporcionalidad';
        aoa[curRow + 5][_FAC_LAYOUT.desc] = 'Monto Exento'; aoa[curRow + 5][_FAC_LAYOUT.usdGross] = facNum(_roundUsd(propExento)); aoa[curRow + 5][_FAC_LAYOUT.clpGross] = facNum(propExento);
        aoa[curRow + 6][_FAC_LAYOUT.desc] = 'Monto Afecto'; aoa[curRow + 6][_FAC_LAYOUT.usdGross] = facNum(_roundUsd(propAfecto)); aoa[curRow + 6][_FAC_LAYOUT.clpGross] = facNum(propAfecto);
        aoa[curRow + 7][_FAC_LAYOUT.desc] = 'IVA';          aoa[curRow + 7][_FAC_LAYOUT.usdGross] = facNum(_roundUsd(adjIVA)); aoa[curRow + 7][_FAC_LAYOUT.clpGross] = facNum(adjIVA);
        aoa[curRow + 8][_FAC_LAYOUT.desc] = 'TOTAL FACTURA';aoa[curRow + 8][_FAC_LAYOUT.usdGross] = facNum(_roundUsd(colClpGross)); aoa[curRow + 8][_FAC_LAYOUT.clpGross] = facNum(colClpGross);

        // Glosa (left side, cols C-D)
        const glosaBase = curRow + 10;
        aoa[glosaBase][_FAC_LAYOUT.desc] = 'GLOSA EN FACTURA';
        aoa[glosaBase + 2][_FAC_LAYOUT.desc] = facturaHeader.glosaTitle;
        aoa[glosaBase + 3][_FAC_LAYOUT.desc] = 'Protocol:'; aoa[glosaBase + 3][_FAC_LAYOUT.usdGross] = facProtocol;
        aoa[glosaBase + 4][_FAC_LAYOUT.desc] = 'PI Name:';  aoa[glosaBase + 4][_FAC_LAYOUT.usdGross] = PATIENTS.find(p => studyMatchesProtocolo(facProtocol, p.protocolo))?.medico || '';
        aoa[glosaBase + 5][_FAC_LAYOUT.desc] = 'Atencion';  aoa[glosaBase + 5][_FAC_LAYOUT.usdGross] = PATIENTS.find(p => studyMatchesProtocolo(facProtocol, p.protocolo))?.coordinador || '';
        aoa[glosaBase + 6][_FAC_LAYOUT.desc] = 'Non visit'; aoa[glosaBase + 6][_FAC_LAYOUT.clpGross] = '$ ' + fmt(colClpGross).toLocaleString('es-CL');
        aoa[glosaBase + 8][_FAC_LAYOUT.desc] = 'TOTAL';     aoa[glosaBase + 8][_FAC_LAYOUT.clpGross] = '$ ' + fmt(colClpGross).toLocaleString('es-CL');

        // Resumen Items (right side) — starts at same height as Proporcionalidad
        const rightBase = curRow + 4;
        aoa[rightBase][_FAC_SUMMARY_LAYOUT.labelStart] = title;
        aoa[rightBase + 2][_FAC_SUMMARY_LAYOUT.labelStart] = 'Cartas de resguardo Afecto'; aoa[rightBase + 2][_FAC_SUMMARY_LAYOUT.account] = '1300000002'; aoa[rightBase + 2][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(afCartas));
        aoa[rightBase + 3][_FAC_SUMMARY_LAYOUT.labelStart] = 'Cartas de resguardo Exento'; aoa[rightBase + 3][_FAC_SUMMARY_LAYOUT.account] = '1300000002'; aoa[rightBase + 3][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(exCartas));
        aoa[rightBase + 4][_FAC_SUMMARY_LAYOUT.labelStart] = 'Folios por cobrar';          aoa[rightBase + 4][_FAC_SUMMARY_LAYOUT.account] = '1300000000'; aoa[rightBase + 4][_FAC_SUMMARY_LAYOUT.amount] = facNum(foliosPorCobrar);
        aoa[rightBase + 5][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(subtotalCartas + foliosPorCobrar));

        aoa[rightBase + 7][_FAC_SUMMARY_LAYOUT.labelStart] = 'Honorarios Medicos';      aoa[rightBase + 7][_FAC_SUMMARY_LAYOUT.account] = '1400000008'; aoa[rightBase + 7][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(honMed));
        aoa[rightBase + 8][_FAC_SUMMARY_LAYOUT.labelStart] = 'Honorarios Coordinacion'; aoa[rightBase + 8][_FAC_SUMMARY_LAYOUT.account] = '1400000008'; aoa[rightBase + 8][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(honCoord));
        aoa[rightBase + 9][_FAC_SUMMARY_LAYOUT.labelStart] = 'Transporte';              aoa[rightBase + 9][_FAC_SUMMARY_LAYOUT.account] = '1400000008'; aoa[rightBase + 9][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(transp));
        aoa[rightBase + 10][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(subtotalHonor));

        aoa[rightBase + 12][_FAC_SUMMARY_LAYOUT.labelStart] = 'Overhead';                    aoa[rightBase + 12][_FAC_SUMMARY_LAYOUT.account] = '1400000007'; aoa[rightBase + 12][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(over));
        aoa[rightBase + 13][_FAC_SUMMARY_LAYOUT.labelStart] = 'Ingresos Protocolos';         aoa[rightBase + 13][_FAC_SUMMARY_LAYOUT.account] = '1400000007'; aoa[rightBase + 13][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(ingProt));
        aoa[rightBase + 14][_FAC_SUMMARY_LAYOUT.labelStart] = 'Otros Ingresos Relacionados'; aoa[rightBase + 14][_FAC_SUMMARY_LAYOUT.account] = '1400000007'; aoa[rightBase + 14][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(otrosIng));
        aoa[rightBase + 15][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(subtotalOver));

        aoa[rightBase + 17][_FAC_SUMMARY_LAYOUT.labelStart] = 'Ingresos Protocolos Fuera Ciclo'; aoa[rightBase + 17][_FAC_SUMMARY_LAYOUT.account] = '1400000096'; aoa[rightBase + 17][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(fueraCiclo));
        aoa[rightBase + 18][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(fueraCiclo));
        aoa[rightBase + 20][_FAC_SUMMARY_LAYOUT.labelStart] = 'Total Neto'; aoa[rightBase + 20][_FAC_SUMMARY_LAYOUT.amount] = facNum(fmt(totalNeto));

        aoa[rightBase + 21][_FAC_SUMMARY_LAYOUT.labelStart] = 'Monto Exento'; aoa[rightBase + 21][_FAC_SUMMARY_LAYOUT.amount] = facNum(propExento);
        aoa[rightBase + 22][_FAC_SUMMARY_LAYOUT.labelStart] = 'Monto Afecto'; aoa[rightBase + 22][_FAC_SUMMARY_LAYOUT.amount] = facNum(propAfecto);
        aoa[rightBase + 23][_FAC_SUMMARY_LAYOUT.labelStart] = 'IVA';           aoa[rightBase + 23][_FAC_SUMMARY_LAYOUT.amount] = facNum(adjIVA);
        aoa[rightBase + 24][_FAC_SUMMARY_LAYOUT.labelStart] = 'Monto Factura'; aoa[rightBase + 24][_FAC_SUMMARY_LAYOUT.amount] = facNum(colClpGross);

        // Export all Factura values for Resumen Items reuse
        _sharedPropExento = propExento;
        _sharedImgExento = _facImgExento;
        _sharedImgAfecto = _facImgAfecto;
        _sharedFolioExento = _facFolioExento;
        _sharedFolioAfecto = _facFolioAfecto;
        _sharedPropAfecto = propAfecto;
        _sharedAdjIVA = adjIVA;
        _sharedColDSum = colClpGross;
        _sharedAfCartas = afCartas;
        _sharedExCartas = exCartas;
        _sharedFoliosPorCobrar = foliosPorCobrar;
        _sharedSubtotalCartas = subtotalCartas + foliosPorCobrar;
        _sharedHonMed = honMed;
        _sharedHonCoord = honCoord;
        _sharedTransp = transp;
        _sharedSubtotalHonor = subtotalHonor;
        _sharedOver = over;
        _sharedIngProt = ingProt;
        _sharedOtrosIng = otrosIng;
        _sharedSubtotalOver = subtotalOver;
        _sharedFueraCiclo = fueraCiclo;
        _sharedTotalNeto = totalNeto;

        const wsFacRep = XLSX.utils.aoa_to_sheet(aoa);
        wsFacRep['!cols'] = [
            { wch: 6 }, { wch: 4 }, { wch: 50 }, { wch: 10 }, { wch: 9 }, { wch: 10 }, { wch: 10 },
            { wch: 9 }, { wch: 10 }, { wch: 9 }, { wch: 10 }, { wch: 12 }, { wch: 24 }, { wch: 10 },
            { wch: 24 }, { wch: 12 }, { wch: 12 }
        ];
        wsFacRep['!merges'] = [
            { s: { r: 1, c: 2 }, e: { r: 1, c: 16 } },
            { s: { r: 2, c: 2 }, e: { r: 2, c: 3 } },
            { s: { r: 3, c: 2 }, e: { r: 3, c: 3 } },
            { s: { r: 4, c: 2 }, e: { r: 4, c: 3 } },
            { s: { r: 7, c: _FAC_LAYOUT.usdGross }, e: { r: 7, c: _FAC_LAYOUT.usdNet } },
            { s: { r: 7, c: _FAC_LAYOUT.clpGross }, e: { r: 7, c: _FAC_LAYOUT.clpNet } },
            { s: { r: totalIngresosRow + 4, c: 2 }, e: { r: totalIngresosRow + 4, c: 3 } },
            { s: { r: totalIngresosRow + 10, c: 2 }, e: { r: totalIngresosRow + 10, c: 3 } },
            { s: { r: rightBase, c: _FAC_SUMMARY_LAYOUT.titleStart }, e: { r: rightBase, c: _FAC_SUMMARY_LAYOUT.titleEnd } },
            { s: { r: rightBase + 2, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 2, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 3, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 3, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 4, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 4, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 7, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 7, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 8, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 8, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 9, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 9, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 12, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 12, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 13, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 13, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 14, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 14, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 17, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 17, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 20, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 20, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 21, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 21, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 22, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 22, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 23, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 23, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
            { s: { r: rightBase + 24, c: _FAC_SUMMARY_LAYOUT.labelStart }, e: { r: rightBase + 24, c: _FAC_SUMMARY_LAYOUT.labelEnd } },
        ];

        try {
            // Softer, more "professional" palette (Excel-friendly)
            const yellowFill = { fgColor: { rgb: 'FFF2CC' } };
            const purpleFill = { fgColor: { rgb: 'EDE7F6' } };
            const orangeFill = { fgColor: { rgb: 'FCE4D6' } };
            const greenFill  = { fgColor: { rgb: 'E2F0D9' } };
            const grayFill   = { fgColor: { rgb: 'E7E6E6' } };
            const thinBorder = { style: 'thin', color: { rgb: '7F7F7F' } };
            const boxBorder = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
            const numFmt = '#,##0';
            const baseFont = { name: 'Calibri', sz: 10 };

            const styleCell = (r, c, style) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                if (!wsFacRep[ref]) wsFacRep[ref] = { v: '', t: 's' };
                wsFacRep[ref].s = Object.assign({}, wsFacRep[ref].s || {}, style || {});
            };

            // Title row
            for (let c = 2; c <= 16; c++) {
                styleCell(1, c, { font: { ...baseFont, bold: true, sz: 12 }, alignment: { horizontal: 'center', vertical: 'center' }, fill: grayFill, border: boxBorder });
            }

            // Header (company block)
            [2, 3, 4].forEach(r => {
                styleCell(r, 2, { font: { ...baseFont, bold: r === 2 }, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, 3, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
            });
            styleCell(5, 2, { font: { ...baseFont, bold: true }, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
            styleCell(5, 3, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' } });
            styleCell(4, 12, { font: { ...baseFont }, alignment: { horizontal: 'right' } });

            // Main headers
            [_FAC_LAYOUT.usdGross, _FAC_LAYOUT.usdRet, _FAC_LAYOUT.usdNet, _FAC_LAYOUT.clpGross, _FAC_LAYOUT.clpRet, _FAC_LAYOUT.clpNet].forEach(c => {
                styleCell(7, c, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } });
            });
            [0,1,2,3,4,5,6,7,8,9,10,11,12,13,15,16].forEach(c => styleCell(8, c, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } }));

            const rowFillFor = (desc2, mat) => {
                if (mat === '02' || mat === '00') return grayFill;
                const d = String(desc2 || '').toUpperCase();
                if (d.includes('FUERA DE CICLO')) return greenFill;
                if (d.includes('PACIENTES PF')) return purpleFill;
                return yellowFill;
            };

            // Main rows
            templateRowIdxs.forEach((r, i) => {
                const t = templateRows[i] || {};
                const rowFill = rowFillFor(t.desc2, t.mat);

                // Col A/B side labels
                styleCell(r, 0, { font: { ...baseFont, bold: !!t.colA }, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center' } });
                styleCell(r, 1, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center' } });

                // Main block C:J
                styleCell(r, 2, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, 3, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt: '#,##0.00' });
                styleCell(r, 4, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt: '#,##0.00' });
                styleCell(r, 5, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt: '#,##0.00' });
                styleCell(r, 6, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
                styleCell(r, 7, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
                styleCell(r, 8, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
                const rightFill = (t.mat === '02' || t.mat === '00') ? grayFill : (t.mat === '96') ? greenFill : yellowFill;
                styleCell(r, 9, { font: { ...baseFont }, fill: rightFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
                styleCell(r, 10, { font: { ...baseFont }, fill: rightFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
                styleCell(r, 11, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center' } });
                styleCell(r, 12, { font: { ...baseFont, bold: true }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, 13, { font: { ...baseFont }, fill: rowFill, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center' } });
                styleCell(r, 15, { font: { ...baseFont }, fill: rightFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
                styleCell(r, 16, { font: { ...baseFont }, fill: rightFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
            });

            styleCell(totalIngresosRow, 2, { border: boxBorder, font: { ...baseFont, bold: true } });
            [3,4,5].forEach(c => styleCell(totalIngresosRow, c, { border: boxBorder, alignment: { horizontal: 'right' }, numFmt: '#,##0.00', font: { ...baseFont, bold: true }, fill: yellowFill }));
            [6,7,8,9,10,15,16].forEach(c => styleCell(totalIngresosRow, c, { border: boxBorder, alignment: { horizontal: 'right' }, numFmt, font: { ...baseFont, bold: true }, fill: yellowFill }));

            // Proporcionalidad + glosa
            const propHead = totalIngresosRow + 4;
            styleCell(propHead, 2, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center' } });
            styleCell(propHead, 3, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center' } });
            styleCell(propHead, 6, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center' } });
            [propHead + 1, propHead + 2, propHead + 3].forEach(r => {
                styleCell(r, 2, { font: { ...baseFont }, border: boxBorder });
                styleCell(r, 3, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' });
                styleCell(r, 6, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right' }, numFmt });
            });
            styleCell(propHead + 4, 2, { font: { ...baseFont, bold: true }, fill: orangeFill, border: boxBorder });
            styleCell(propHead + 4, 3, { font: { ...baseFont, bold: true }, fill: orangeFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' });
            styleCell(propHead + 4, 6, { font: { ...baseFont, bold: true }, fill: orangeFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt });

            const glosaHead = totalIngresosRow + 10;
            styleCell(glosaHead, 2, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center' } });
            styleCell(glosaHead, 3, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center' } });
            styleCell(glosaHead, 6, { font: { ...baseFont, bold: true }, fill: grayFill, border: boxBorder, alignment: { horizontal: 'center' } });
            [glosaHead + 2, glosaHead + 3, glosaHead + 4, glosaHead + 5, glosaHead + 6, glosaHead + 8].forEach(r => {
                styleCell(r, 2, { font: { ...baseFont, bold: r === (glosaHead + 2) || r === (glosaHead + 8) }, border: boxBorder });
                styleCell(r, 3, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'left' } });
                styleCell(r, 6, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right' } });
            });

            // Right mini block — match reference screenshot styling
            const clearSummaryRow = (r) => {
                [_FAC_SUMMARY_LAYOUT.labelStart, _FAC_SUMMARY_LAYOUT.labelEnd, _FAC_SUMMARY_LAYOUT.account, _FAC_SUMMARY_LAYOUT.amount].forEach(c => {
                    styleCell(r, c, { font: { ...baseFont }, alignment: { vertical: 'center' } });
                });
            };
            const styleSummaryDataRow = (r) => {
                styleCell(r, _FAC_SUMMARY_LAYOUT.labelStart, { font: { ...baseFont }, fill: purpleFill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.labelEnd, { font: { ...baseFont }, fill: purpleFill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.account, { font: { ...baseFont }, fill: purpleFill, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.amount, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
            };
            const styleSummaryTotalOnly = (r) => {
                clearSummaryRow(r);
                styleCell(r, _FAC_SUMMARY_LAYOUT.amount, { font: { ...baseFont, bold: true }, fill: yellowFill, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
            };
            const styleSummaryBottomRow = (r, fill, bold = false) => {
                styleCell(r, _FAC_SUMMARY_LAYOUT.labelStart, { font: { ...baseFont, bold }, fill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.labelEnd, { font: { ...baseFont, bold }, fill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.amount, { font: { ...baseFont, bold }, fill: bold ? fill : undefined, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
            };

            styleCell(rightBase, _FAC_SUMMARY_LAYOUT.labelStart, { font: { ...baseFont, bold: true }, border: boxBorder, alignment: { horizontal: 'center', vertical: 'center' } });
            styleCell(rightBase, _FAC_SUMMARY_LAYOUT.labelEnd, { font: { ...baseFont, bold: true }, border: boxBorder });
            styleCell(rightBase, _FAC_SUMMARY_LAYOUT.account, { font: { ...baseFont }, border: boxBorder });
            styleCell(rightBase, _FAC_SUMMARY_LAYOUT.amount, { font: { ...baseFont }, border: boxBorder });

            [rightBase + 2, rightBase + 3, rightBase + 4, rightBase + 7, rightBase + 8, rightBase + 9, rightBase + 12, rightBase + 13, rightBase + 14, rightBase + 17].forEach(styleSummaryDataRow);
            [rightBase + 5, rightBase + 10, rightBase + 15, rightBase + 18].forEach(styleSummaryTotalOnly);

            clearSummaryRow(rightBase + 1);
            clearSummaryRow(rightBase + 6);
            clearSummaryRow(rightBase + 11);
            clearSummaryRow(rightBase + 16);
            clearSummaryRow(rightBase + 19);

            styleSummaryBottomRow(rightBase + 20, greenFill, true);
            [rightBase + 21, rightBase + 22, rightBase + 23].forEach(r => {
                styleCell(r, _FAC_SUMMARY_LAYOUT.labelStart, { font: { ...baseFont }, fill: orangeFill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.labelEnd, { font: { ...baseFont }, fill: orangeFill, border: boxBorder, alignment: { horizontal: 'left', vertical: 'center' } });
                styleCell(r, _FAC_SUMMARY_LAYOUT.amount, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right', vertical: 'center' }, numFmt });
            });
            styleSummaryBottomRow(rightBase + 24, greenFill, true);

        } catch(e) { console.warn('Factura replica styling error:', e); }

        XLSX.utils.book_append_sheet(wb, wsFacRep, 'Factura');
    }

    // ----- 1b. RESUMEN ITEMS (replica del bloque derecho de Factura) -----
    {
        const facturaStudy = _selectedPagoStudy || _selectedBudgetStudy || Object.keys(BUDGETS_BY_STUDY)[0] || '';
        const fmt = n => Math.round(n || 0);

        let facProtocol = facturaStudy || '';
        if (!facProtocol && PAGO_SPONSOR_AUTH?.rawHeaders?.length && PAGO_SPONSOR_AUTH.rawRows?.length) {
            const sIdx = PAGO_SPONSOR_AUTH.rawHeaders.findIndex(h => /study\s*name|estudio|protocolo/i.test(h));
            if (sIdx >= 0) facProtocol = String(PAGO_SPONSOR_AUTH.rawRows[0][sIdx] || '').trim();
        }
        if (!facProtocol && _contract) facProtocol = _contract.protocol || '';
        let facCO = _resolveStudyFinancialCo(facProtocol) || _resolveStudyCoValue(facProtocol);
        if (!facCO) facCO = 'XXXXXX';
        const riTitle = `PROTOCOLO ${facProtocol}   -   CO ${facCO}`;

        // Use exact values from Factura sheet (shared variables)
        const afCartas = _sharedAfCartas;
        const exCartas = _sharedExCartas;
        const foliosPorCobrar = _sharedFoliosPorCobrar;
        const subtotalCartasRI = _sharedSubtotalCartas;
        const honMed = _sharedHonMed, honCoord = _sharedHonCoord, transp = _sharedTransp;
        const subtotalHonor = _sharedSubtotalHonor;
        const over = _sharedOver, ingProt = _sharedIngProt, otrosIng = _sharedOtrosIng;
        const subtotalOver = _sharedSubtotalOver;
        const fueraCicloRI = _sharedFueraCiclo;
        const totalNetoRI = _sharedTotalNeto;
        const propExentoRI = _sharedPropExento;
        const propAfectoRI = _sharedPropAfecto;
        const adjIVARI     = _sharedAdjIVA;
        const colDSumRI    = _sharedColDSum;

        // Build AOA for Resumen Items sheet
        const riAoa = Array.from({ length: 32 }, () => Array(4).fill(''));
        // Col 0 = Description, Col 1 = (spacer), Col 2 = Cuenta, Col 3 = Monto
        riAoa[0][0] = riTitle;
        riAoa[2][0] = 'Cartas de resguardo Afecto'; riAoa[2][2] = '1300000002'; riAoa[2][3] = fmt(afCartas);
        riAoa[3][0] = 'Cartas de resguardo Exento'; riAoa[3][2] = '1300000002'; riAoa[3][3] = fmt(exCartas);
        riAoa[4][0] = 'Folios por cobrar';           riAoa[4][2] = '1300000000'; riAoa[4][3] = foliosPorCobrar;
        riAoa[5][3] = fmt(subtotalCartasRI);

        riAoa[7][0] = 'Honorarios Medicos';       riAoa[7][2] = '1400000008'; riAoa[7][3] = fmt(honMed);
        riAoa[8][0] = 'Honorarios Coordinacion';  riAoa[8][2] = '1400000008'; riAoa[8][3] = fmt(honCoord);
        riAoa[9][0] = 'Transporte';               riAoa[9][2] = '1400000008'; riAoa[9][3] = fmt(transp);
        riAoa[10][3] = fmt(subtotalHonor);

        riAoa[12][0] = 'Overhead';                     riAoa[12][2] = '1400000007'; riAoa[12][3] = fmt(over);
        riAoa[13][0] = 'Ingresos Protocolos';          riAoa[13][2] = '1400000007'; riAoa[13][3] = fmt(ingProt);
        riAoa[14][0] = 'Otros Ingresos Relacionados';  riAoa[14][2] = '1400000007'; riAoa[14][3] = fmt(otrosIng);
        riAoa[15][3] = fmt(subtotalOver);

        riAoa[17][0] = 'Ingresos Protocolos Fuera Ciclo'; riAoa[17][2] = '1400000096'; riAoa[17][3] = fmt(fueraCicloRI);
        riAoa[18][3] = fmt(fueraCicloRI);

        riAoa[20][0] = 'Total Neto';       riAoa[20][3] = fmt(totalNetoRI);
        riAoa[21][0] = 'Monto Exento';     riAoa[21][3] = propExentoRI;
        riAoa[22][0] = 'Monto Afecto';     riAoa[22][3] = propAfectoRI;
        riAoa[23][0] = 'IVA';              riAoa[23][3] = adjIVARI;
        riAoa[24][0] = 'Monto Factura';    riAoa[24][3] = colDSumRI;

        const wsRI = XLSX.utils.aoa_to_sheet(riAoa);
        wsRI['!cols'] = [ { wch: 32 }, { wch: 4 }, { wch: 14 }, { wch: 14 } ];
        wsRI['!merges'] = [ { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } } ];

        try {
            const yellowFill = { fgColor: { rgb: 'FFF2CC' } };
            const purpleFill = { fgColor: { rgb: 'EDE7F6' } };
            const orangeFill = { fgColor: { rgb: 'FCE4D6' } };
            const greenFill  = { fgColor: { rgb: 'E2F0D9' } };
            const grayFill   = { fgColor: { rgb: 'E7E6E6' } };
            const thinBorder = { style: 'thin', color: { rgb: '7F7F7F' } };
            const boxBorder  = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
            const numFmt = '#,##0';
            const baseFont = { name: 'Calibri', sz: 10 };
            const sc = (r, c, style) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                if (!wsRI[ref]) wsRI[ref] = { v: '', t: 's' };
                wsRI[ref].s = Object.assign({}, wsRI[ref].s || {}, style || {});
            };

            // Title
            [0,1,2,3].forEach(c => sc(0, c, { font: { ...baseFont, bold: true, sz: 11 }, fill: yellowFill, border: boxBorder, alignment: { horizontal: 'center' } }));

            // Data rows (purple)
            [2,3,4, 7,8,9, 12,13,14, 17].forEach(r => {
                sc(r, 0, { font: { ...baseFont }, fill: purpleFill, border: boxBorder });
                sc(r, 2, { font: { ...baseFont }, fill: purpleFill, border: boxBorder, alignment: { horizontal: 'center' } });
                sc(r, 3, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right' }, numFmt });
            });
            // Subtotals (yellow bold)
            [5, 10, 15, 18].forEach(r => sc(r, 3, { font: { ...baseFont, bold: true }, fill: yellowFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt }));
            // Total Neto (green bold)
            sc(20, 0, { font: { ...baseFont, bold: true }, fill: greenFill, border: boxBorder });
            sc(20, 3, { font: { ...baseFont, bold: true }, fill: greenFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt });
            // Monto Exento / Afecto / IVA (orange)
            [21, 22, 23].forEach(r => {
                sc(r, 0, { font: { ...baseFont }, fill: orangeFill, border: boxBorder });
                sc(r, 3, { font: { ...baseFont }, border: boxBorder, alignment: { horizontal: 'right' }, numFmt });
            });
            // Monto Factura (green bold)
            sc(24, 0, { font: { ...baseFont, bold: true }, fill: greenFill, border: boxBorder });
            sc(24, 3, { font: { ...baseFont, bold: true }, fill: greenFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt });
        } catch(e) { console.warn('Resumen Items styling error:', e); }

        XLSX.utils.book_append_sheet(wb, wsRI, 'Resumen Items');
    }

    // ----- 2. BUDGET (P x Q valorizado + cuadro resumen por rol) -----
    {
        // Find the budget for the selected study (or first available)
        const budgetStudy = _selectedPagoStudy || _selectedBudgetStudy || Object.keys(BUDGETS_BY_STUDY)[0] || null;
        const bud = budgetStudy ? _ensureBudgetStudyShape(BUDGETS_BY_STUDY[budgetStudy]) : null;

        if (bud && ((bud.costs && bud.costs.length) || (bud.roles && bud.roles.length))) {
            const aoa = [];
            const costItems = bud.costs || [];

            // Ensure patients populated from base data
            if (!bud.patients || !bud.patients.length) {
                const sp = _getBudgetVisiblePatients(bud, getStudyPatients(budgetStudy));
                bud.patients = sp.map(p => ({ name: p.nombre, id: p.screening || '', values: bud.cycles.map(() => null) }));
            }

            // --- Part 1: Full P x Q table (costs × facturado tickets) ---
            // Count facturado patients per cycle
            const factPerCycle = bud.cycles.map((_, ci) => {
                let count = 0;
                if (bud._facturado) {
                    bud.patients.forEach(p => {
                        if (bud._facturado[_getBudgetFacturadoKey(p, ci)]) count++;
                    });
                }
                return count;
            });

            aoa.push(['P x Q — ' + (budgetStudy || ''), '', '', 'TC USD/CLP: $' + USD_TO_CLP.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2}), '', '', 'Enviar antes de las 13:00 hrs a Soporte Facturación']);
            // Header row: ROL + cycle names
            const hdrRow = ['ROL'];
            bud.cycles.forEach(c => hdrRow.push(c));
            hdrRow.push('TOTAL');
            aoa.push(hdrRow);

            // Aggregate cost items by actual roles from budget (mirrors UI P×Q)
            const useRoleView = Array.isArray(bud.roles) && bud.roles.length > 0;
            const _roleSource = useRoleView
                ? bud.roles.map(r => ({ label: r.role, values: r.values }))
                : (() => {
                    // Group by role/category
                    const map = {};
                    const order = [];
                    costItems.forEach(row => {
                        const cat = (row.role || row.category || '').toUpperCase();
                        if (!map[cat]) { map[cat] = bud.cycles.map(() => 0); order.push(cat); }
                        bud.cycles.forEach((_, ci) => { map[cat][ci] += _getBudgetRowCycleIncome(row, ci); });
                    });
                    return order.map(cat => ({ label: cat, values: map[cat] }));
                })();
            const _roleLabels = _roleSource.map(r => r.label);

            // Category rows using actual budget roles
            const _hasFacturado = factPerCycle.some(c => c > 0);
            const _fallbackQty = Math.max(bud.patients.length, 1);
            const catSums = {};
            _roleSource.forEach(({ label, values }) => {
                const dataRow = [label];
                let catTotal = 0;
                bud.cycles.forEach((_, ci) => {
                    const unitCost = values[ci] || 0;
                    const qty = _hasFacturado ? factPerCycle[ci] : _fallbackQty;
                    const pxq = (unitCost > 0 && qty > 0) ? unitCost * qty : 0;
                    dataRow.push(pxq === 0 ? '' : +pxq.toFixed(2));
                    catTotal += pxq;
                });
                dataRow.push(+catTotal.toFixed(2));
                catSums[label] = +catTotal.toFixed(2);
                aoa.push(dataRow);
            });

            const _effectiveFactPerCycle = _hasFacturado ? factPerCycle : bud.cycles.map(() => _fallbackQty);
            const pxqBreakdown = _computeBudgetPxQBreakdown(bud, _effectiveFactPerCycle);

            const offerRow = ['MSD Cost per Visit'];
            pxqBreakdown.basePerCycle.forEach(value => offerRow.push(value || 0));
            offerRow.push(pxqBreakdown.baseTotal);
            aoa.push(offerRow);

            const ovhRow = ['OVH 20%'];
            pxqBreakdown.ovhPerCycle.forEach(value => ovhRow.push(value || 0));
            ovhRow.push(pxqBreakdown.ovhTotal);
            aoa.push(ovhRow);

            const totalRow = ['SUB TOTAL'];
            pxqBreakdown.totalPerCycle.forEach(value => totalRow.push(value || 0));
            totalRow.push(pxqBreakdown.grandTotal);
            aoa.push(totalRow);

            // --- Blank separator ---
            aoa.push([]);
            aoa.push([]);

            // --- Part 2: Cuadro resumen aperturado ---
            // Budget per category from P×Q (only facturado cycles, not full budget)
            // catSums already has budget × facturado qty per category
            // Budget sheet values in USD (original auth currency); Factura converts to CLP
            const authTotalUsd = (PAGO_SPONSOR_AUTH?.items || []).reduce((s, it) => s + (it.totalAuth || 0), 0);
            const authTotal = +authTotalUsd.toFixed(2);
            const _xeLabel = 'XE';
            const _xeValue = USD_TO_CLP.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2});
            aoa.push(['', 'Budget', 'Costo', 'Total Factura', '', _xeLabel, _xeValue]);
            const summaryStartRow = aoa.length;
            _budgetSummaryStartRow = summaryStartRow;

            // IMG: Budget = auth total, Costo = Prod.Caja TOTAL (bruto) always
            const _imgCostoCol = totalKey;
            const _ctCostoRx = /tomograf[i\u00ed]a?.*?(pelvis|abdomen|t[o\u00f3]rax)|recist|dosis\s*(?:de\s*)?contraste/i;
            const _statusSapK = _k(/^status.sap$|status_sap/i) || 'STATUS_SAP';

            // Resolve auth patient screenings → RUTs (same logic as Prod.Caja patient filter)
            const _imgAuthScrs = new Set();
            const _imgAuthRuts = new Set();
            (PAGO_SPONSOR_AUTH?.items || []).forEach(it => {
                const s = _normalizeAuthScreening(it.subjectId);
                if (s) _imgAuthScrs.add(s);
            });
            if (_imgAuthScrs.size) {
                const _studyForRut = budgetStudy || _selectedPagoStudy || '';
                const _sp = getStudyPatients(_studyForRut);
                _sp.forEach(p => {
                    const pScr = _normalizeAuthScreening(p.screening);
                    if (pScr && _imgAuthScrs.has(pScr)) {
                        const rut = normalizeRut(p.rut);
                        if (rut) _imgAuthRuts.add(rut);
                    }
                });
                siciRows.forEach(r => {
                    const rScr = _normalizeAuthScreening(r[screeningKey]);
                    if (rScr && _imgAuthScrs.has(rScr)) {
                        const rut = normalizeRut(r[rutKey]);
                        if (rut) _imgAuthRuts.add(rut);
                    }
                });
            }
            const _imgIsAuthRow = (row) => {
                if (!_imgAuthScrs.size) return true;
                if (_imgAuthRuts.size) {
                    const rut = normalizeRut(row[rutKey]);
                    if (rut && _imgAuthRuts.has(rut)) return true;
                }
                const scr = _normalizeAuthScreening(row[screeningKey]);
                return scr && _imgAuthScrs.has(scr);
            };

            const imgBudget = +authTotal.toFixed(2);
            let imgCosto = +(siciRows.filter(r => {
                const o = String(r[origenKey] || '').trim().toUpperCase();
                const desc = String(r[descKey] || '').trim();
                const sSap = String(r[_statusSapK] || '').trim();
                return o === 'CAJA' && _ctCostoRx.test(desc) && sSap === 'Pendiente' && _imgIsAuthRow(r);
            }).reduce((s, r) => s + _parseNum(r[_imgCostoCol]), 0)).toFixed(2);

            // Compute extra pedidos costs split by CAJA (→ IMG) and FOLIO (→ BOX)
            const _extraStudyBud = _selectedPagoStudy || Object.keys(BUDGETS_BY_STUDY)[0] || '';
            let _extraRowsBud = _getAuthorizedExtraRowsForStudy(_extraStudyBud, siciRows);
            // Fallback: read ALL EXTRA_SAP_BY_STUDY keys
            if (!_extraRowsBud.length && siciRows.length) {
                const _allBudPedidos = new Set();
                Object.entries(EXTRA_SAP_BY_STUDY).forEach(([studyKey, set]) => {
                    if (!_isExtraSapAuthorized(studyKey) || !set || typeof set.forEach !== 'function') return;
                    set.forEach(v => { const n = _normalizePedidoSapValue(v); if (n) _allBudPedidos.add(n); });
                });
                if (_allBudPedidos.size) {
                    const bSapK = _getPedidoSapKey(allKeys);
                    _extraRowsBud = siciRows.filter(r => _allBudPedidos.has(_normalizePedidoSapValue(r[bSapK])));
                }
            }
            const _extraSapKBud = _getPedidoSapKey(allKeys);
            let _extraCajaCosto = 0;
            let _extraFolioCosto = 0;
            _extraRowsBud.forEach(r => {
                const o = String(r[origenKey] || '').trim().toUpperCase();
                if (o === 'CAJA') _extraCajaCosto += _parseNum(r[totalKey]);
                else if (o === 'FOLIO') _extraFolioCosto += _parseNum(r[totalKey]);
            });
            // Add CAJA extras to IMG (bruto/TOTAL), FOLIO extras to BOX
            imgCosto = +(imgCosto + _extraCajaCosto).toFixed(2);

            // BOX costo placeholder — will be patched from Prod.Folios pivot TOTAL
            const boxCosto = 0;

            // Use actual budget roles for summary (same as P×Q section)
            const _summaryCats = _roleLabels.length ? _roleLabels : ['DR', 'COORD', 'LAB', 'IMG', 'CARD', 'BOX', 'FARM', 'TRANSP', 'OVER'];
            let sumBudget = 0, sumCosto = 0, sumFactura = 0;
            _summaryCats.forEach(label => {
                const budgetVal = catSums[label.toUpperCase()] || catSums[label] || 0;
                let costoVal = 0;
                _budgetRoleRowIdxMap[String(label || '').trim().toUpperCase()] = aoa.length;
                if (/^IMG$/i.test(label)) {
                    _budgetImgRowIdx = aoa.length;
                    costoVal = imgCosto;
                } else if (/^BOX$/i.test(label)) {
                    _budgetBoxRowIdx = aoa.length;
                    costoVal = boxCosto;
                }
                const facturaVal = +(budgetVal - costoVal).toFixed(2);
                sumBudget += budgetVal;
                sumCosto += costoVal;
                sumFactura += facturaVal;
                aoa.push([
                    label,
                    budgetVal || '-',
                    costoVal || '-',
                    facturaVal || '-'
                ]);
            });

            // TOTAL row (sum of role rows = MSD Cost per Visit base)
            _budgetTotalRowIdx = aoa.length;
            aoa.push(['TOTAL', +sumBudget.toFixed(2) || '-', +sumCosto.toFixed(2) || '-', +sumFactura.toFixed(2) || '-']);

            // OVH 20% — derived from authTotal so summary matches auth document
            const ovhBudget = +(authTotal - sumBudget).toFixed(2);
            const ovhCosto = 0;
            aoa.push(['OVH (20%)', ovhBudget || '-', ovhCosto || '-', '']);

            // SUB TOTAL = authTotal (in USD)
            const subTotalBudget = +authTotal.toFixed(2);
            const subTotalCosto = +sumCosto.toFixed(2);
            aoa.push(['SUB TOTAL', subTotalBudget || '-', subTotalCosto || '-', '']);

            // blank row
            aoa.push(['', '', '', '']);

            // Retención 15% (decimal, not rounded)
            const retBudget = +(subTotalBudget * 0.15).toFixed(2);
            const retCosto = subTotalCosto ? +(subTotalCosto * 0.15).toFixed(2) : '-';
            aoa.push(['Retención (15%)', retBudget || '-', retCosto, '']);

            // blank row
            aoa.push(['', '', '', '']);

            // TOTAL = SUB TOTAL - Retención (decimal in Budget, rounded in Total Factura)
            const netTotalBudget = +(subTotalBudget - retBudget).toFixed(2);
            const netTotalCosto = subTotalCosto ? +(subTotalCosto - retCosto).toFixed(2) : '-';
            const netTotalFactura = +netTotalBudget.toFixed(2);
            aoa.push(['TOTAL', netTotalBudget || '-', netTotalCosto, netTotalFactura || '-']);

            const ws = XLSX.utils.aoa_to_sheet(aoa);

            // Column widths
            const numCycleCols = bud.cycles.length;
            const cols = [{ wch: 18 }]; // ROL
            bud.cycles.forEach(c => cols.push({ wch: Math.max(String(c).length + 2, 12) }));
            cols.push({ wch: 14 }); // TOTAL
            ws['!cols'] = cols;

            // Styling
            try {
                const yellowFill = { fgColor: { rgb: 'FFFF00' } };
                const greenFill  = { fgColor: { rgb: 'C6EFCE' } };
                const orangeFill = { fgColor: { rgb: 'FFC000' } };
                const thinBorder = { style: 'thin', color: { rgb: '999999' } };
                const boxBorder  = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
                const numFmt = '#,##0.00';

                // Title row (row 0)
                const titleRef = XLSX.utils.encode_cell({ r: 0, c: 0 });
                if (ws[titleRef]) ws[titleRef].s = { font: { bold: true, sz: 12 }, fill: { fgColor: { rgb: 'D9E1F2' } } };
                ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: numCycleCols + 1 } }];

                // Header row (row 1): yellow bg
                for (let c = 0; c <= numCycleCols + 1; c++) {
                    const ref = XLSX.utils.encode_cell({ r: 1, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true, sz: 10 }, fill: yellowFill, border: boxBorder, alignment: { horizontal: 'center' } };
                }

                // Category data rows
                const catColors = { 'PI': 'FFFF00', 'PI ICF': 'FFFF00', 'DR': 'FFFF00', 'COORD': '00FFFF', 'COORD.': '00FFFF', 'SC EX': 'FFC000', 'SC AF': 'FFC000', 'SC': 'FFC000', 'LAB': '00FFFF', 'IMG': '00FFFF', 'QTA': 'FF00FF', 'CARD': 'FF0000', 'CARDIO': 'FF0000', 'BOX': 'E8D5F5', 'QUIMIO': 'C6EFCE', 'FARM': 'FFC000', 'TRANS': 'FF00FF', 'TRANSP': 'FF00FF', 'OVER': 'C6EFCE', 'IMAGEN': 'C6EFCE', 'IMP': 'C6EFCE' };
                const _pxqCatCount = _roleLabels.length || 9;
                _roleLabels.forEach((label, ri) => {
                    const rowIdx = 2 + ri;
                    const rColor = catColors[label] || 'FFFFFF';
                    // Category name cell
                    const catRef = XLSX.utils.encode_cell({ r: rowIdx, c: 0 });
                    if (ws[catRef]) ws[catRef].s = { font: { bold: true, sz: 10 }, fill: { fgColor: { rgb: rColor } }, border: boxBorder };
                    // Value cells
                    for (let c = 1; c <= numCycleCols + 1; c++) {
                        const ref = XLSX.utils.encode_cell({ r: rowIdx, c });
                        if (ws[ref]) ws[ref].s = { border: boxBorder, alignment: { horizontal: 'right' }, numFmt };
                    }
                });

                // Total row of P×Q
                const totRowIdx = 2 + _pxqCatCount;
                for (let c = 0; c <= numCycleCols + 1; c++) {
                    const ref = XLSX.utils.encode_cell({ r: totRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true, sz: 10 }, fill: yellowFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt };
                }

                // MSD Cost per Visit Offer row (totRowIdx + 1)
                const offerRowIdx = totRowIdx + 1;
                for (let c = 0; c <= numCycleCols + 1; c++) {
                    const ref = XLSX.utils.encode_cell({ r: offerRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true, sz: 10 }, fill: yellowFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt };
                }
                // OVH 20% row (totRowIdx + 2)
                const ovhPxqRowIdx = totRowIdx + 2;
                for (let c = 0; c <= numCycleCols + 1; c++) {
                    const ref = XLSX.utils.encode_cell({ r: ovhPxqRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true, sz: 10 }, fill: { fgColor: { rgb: 'FFC000' } }, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt };
                }
                // SUB TOTAL row (totRowIdx + 3)
                const msdCostRowIdx = totRowIdx + 3;
                for (let c = 0; c <= numCycleCols + 1; c++) {
                    const ref = XLSX.utils.encode_cell({ r: msdCostRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true, sz: 10 }, fill: greenFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt };
                }

                // Summary header
                const summaryHdrRow = summaryStartRow - 1;
                for (let c = 0; c <= 6; c++) {
                    if (c === 4) continue; // E column: blank, no border
                    const ref = XLSX.utils.encode_cell({ r: summaryHdrRow, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true, sz: 10 }, fill: yellowFill, border: boxBorder, alignment: { horizontal: 'center' } };
                }

                // Summary data rows (categories)
                const _summaryRows = _summaryCats.length;
                for (let ri = 0; ri < _summaryRows; ri++) {
                    const rowIdx = summaryStartRow + ri;
                    const cellA = ws[XLSX.utils.encode_cell({ r: rowIdx, c: 0 })];
                    const label = String(cellA?.v || '').toUpperCase();
                    const rColor = catColors[label] || 'FFFFFF';
                    const rRef = XLSX.utils.encode_cell({ r: rowIdx, c: 0 });
                    if (ws[rRef]) ws[rRef].s = { font: { bold: true }, fill: { fgColor: { rgb: rColor } }, border: boxBorder };
                    const bRef = XLSX.utils.encode_cell({ r: rowIdx, c: 1 });
                    if (ws[bRef]) ws[bRef].s = { border: boxBorder, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' };
                    const cRef = XLSX.utils.encode_cell({ r: rowIdx, c: 2 });
                    if (ws[cRef]) ws[cRef].s = { fill: orangeFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' };
                    const fRef = XLSX.utils.encode_cell({ r: rowIdx, c: 3 });
                    if (ws[fRef]) ws[fRef].s = { fill: greenFill, border: boxBorder, alignment: { horizontal: 'right' }, numFmt: '#,##0.00' };
                }

                // TOTAL row (sum of roles)
                const sumTotRow = summaryStartRow + _summaryRows;
                for (let c = 0; c <= 3; c++) {
                    const ref = XLSX.utils.encode_cell({ r: sumTotRow, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true }, fill: yellowFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt: c > 0 ? '#,##0.00' : undefined };
                }

                // OVH (20%) row
                const ovhRowIdx = sumTotRow + 1;
                for (let c = 0; c <= 3; c++) {
                    const ref = XLSX.utils.encode_cell({ r: ovhRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true }, fill: orangeFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt: c > 0 ? '#,##0.00' : undefined };
                }

                // SUB TOTAL row
                const subTotRowIdx = ovhRowIdx + 1;
                for (let c = 0; c <= 3; c++) {
                    const ref = XLSX.utils.encode_cell({ r: subTotRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true }, fill: greenFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt: c > 0 ? '#,##0.00' : undefined };
                }

                // Retención (15%) row (subTotRowIdx + 2, after blank)
                const retRowIdx = subTotRowIdx + 2;
                const numFmtDec = '#,##0.00';
                for (let c = 0; c <= 3; c++) {
                    const ref = XLSX.utils.encode_cell({ r: retRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true }, fill: yellowFill, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt: c > 0 ? numFmtDec : undefined };
                }

                // TOTAL row (net = SUB TOTAL - Retención) (retRowIdx + 2, after blank)
                const netTotRowIdx = retRowIdx + 2;
                for (let c = 0; c <= 3; c++) {
                    const ref = XLSX.utils.encode_cell({ r: netTotRowIdx, c });
                    if (ws[ref]) ws[ref].s = { font: { bold: true }, fill: { fgColor: { rgb: '92D050' } }, border: boxBorder, alignment: { horizontal: c === 0 ? 'left' : 'right' }, numFmt: c > 0 ? numFmtDec : undefined };
                }

            } catch(e) { console.warn('Budget sheet styling error:', e); }

            XLSX.utils.book_append_sheet(wb, ws, 'Budget');
        } else {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['No hay datos de budget cargados']]), 'Budget');
        }
    }

    // ----- 3. CONTRATO (filtrado por protocolo activo) -----
    {
        const activeProto = _selectedPagoStudy || '';
        const filteredContracts = SITE_COST_CONTRACTS.filter(c => {
            if (!activeProto) return true;
            return (c.protocol || '').toUpperCase() === activeProto.toUpperCase();
        });
        if (filteredContracts.length) {
            const data = [];
            filteredContracts.forEach(c => {
                c.items.forEach(it => {
                    data.push({
                        'Protocolo': c.protocol, 'Sponsor': c.sponsor || '',
                        'Código': it.code || '', 'Descripción': it.description || '',
                        'Monto': it.amount || it.unitCost || 0, 'Moneda': it.currency || ''
                    });
                });
            });
            const ws = XLSX.utils.json_to_sheet(data);
            ws['!cols'] = [{wch:20},{wch:20},{wch:12},{wch:45},{wch:14},{wch:8}];
            _applyBasicStyle(ws, [4]);
            XLSX.utils.book_append_sheet(wb, ws, 'Contrato');
        } else {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Sin contrato para ' + (activeProto || 'estudio')]]), 'Contrato');
        }
    }

    // ----- 4. PRE FACTURA (Tabla Autorización cargada - réplica exacta + fila TOTAL) -----
    {
        const prePdfMeta = PAGO_SPONSOR_AUTH?.pdfMeta || null;
        if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.rawRows && PAGO_SPONSOR_AUTH.rawRows.length) {
            const hdrs = PAGO_SPONSOR_AUTH.rawHeaders;
            const rawR = PAGO_SPONSOR_AUTH.rawRows;
            const amtIdx = PAGO_SPONSOR_AUTH.amountColIdx >= 0 ? PAGO_SPONSOR_AUTH.amountColIdx : -1;

            const aoa = [hdrs.slice()];
            rawR.forEach(r => aoa.push(r.slice()));

            // Fila TOTAL: "Total" justo a la izquierda de la columna Amount
            const totalRow = hdrs.map(() => '');
            const totalAmtIdx = amtIdx >= 0 ? amtIdx : Math.max(0, hdrs.length - 1);
            const totalLblIdx = totalAmtIdx >= 1 ? totalAmtIdx - 1 : 0;
            totalRow[totalLblIdx] = 'Total';
            const calcSumAmt = rawR.reduce((s, r) => {
                const v = parseFloat(String(r[totalAmtIdx] || '0').replace(/[^0-9.\-]/g, '')) || 0;
                return s + v;
            }, 0);
            const sumAmt = prePdfMeta?.subtotal > 0
                ? Number(prePdfMeta.subtotal)
                : +calcSumAmt.toFixed(2);
            totalRow[totalAmtIdx] = sumAmt;
            aoa.push(totalRow);

            // Fila Retención 15%
            const retRow = hdrs.map(() => '');
            const retAmt = prePdfMeta?.retencionesAmount > 0
                ? Number(prePdfMeta.retencionesAmount)
                : +((prePdfMeta?.retencionesPct > 0 ? prePdfMeta.retencionesPct : 15) * sumAmt / 100).toFixed(2);
            retRow[totalLblIdx] = 'Retención 15%';
            retRow[totalAmtIdx] = retAmt;
            aoa.push(retRow);

            // Fila Total Factura (Total - Retención)
            const facRow = hdrs.map(() => '');
            facRow[totalLblIdx] = 'Total Factura';
            facRow[totalAmtIdx] = prePdfMeta?.totalFactura > 0
                ? Number(prePdfMeta.totalFactura)
                : +(sumAmt - retAmt).toFixed(2);
            aoa.push(facRow);

            const ws = XLSX.utils.aoa_to_sheet(aoa);
            // Auto column widths
            ws['!cols'] = hdrs.map((h, i) => {
                let maxLen = String(h).length;
                rawR.forEach(r => { const l = String(r[i] || '').length; if (l > maxLen) maxLen = l; });
                return { wch: Math.min(Math.max(maxLen + 2, 8), 45) };
            });
            // Detect numeric columns (Amount-like)
            const numCols = [];
            if (amtIdx >= 0) numCols.push(amtIdx);
            const totalRowIdx = aoa.length - 3; // Total row (before Retención and Total Factura)
            try { _styleWorksheet(ws, numCols, totalRowIdx); } catch(e) {}
            try {
                _applyProfessionalInvoiceSummary(ws, [
                    { rowIdx: totalRowIdx, labelCol: totalLblIdx, valueCol: totalAmtIdx, kind: 'total' },
                    { rowIdx: totalRowIdx + 1, labelCol: totalLblIdx, valueCol: totalAmtIdx, kind: 'retention' },
                    { rowIdx: totalRowIdx + 2, labelCol: totalLblIdx, valueCol: totalAmtIdx, kind: 'invoice-total' },
                ]);
            } catch(e) {}
            try {
                for (let rowIdx = 1; rowIdx < aoa.length; rowIdx++) {
                    const ref = XLSX.utils.encode_cell({ r: rowIdx, c: totalAmtIdx });
                    if (ws[ref] && ws[ref].t === 'n') ws[ref].z = '#,##0.00';
                }
            } catch(e) {}
            XLSX.utils.book_append_sheet(wb, ws, 'Pre factura');
        } else if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.items.length) {
            // Fallback if rawRows not available
            const items = PAGO_SPONSOR_AUTH.items;
            const calcSumTotal = items.reduce((s, it) => s + (it.totalAuth || 0), 0);
            const sumTotal = prePdfMeta?.subtotal > 0
                ? Number(prePdfMeta.subtotal)
                : +calcSumTotal.toFixed(2);
            const rows = [['Subject', 'Grupo', 'Descripción', 'Qty', 'Costo Unitario', 'Total Autorizado']];
            items.forEach(it => rows.push([
                it.subjectId || '',
                it.paymentGroup || '',
                it.desc || '',
                it.qty || 1,
                Number(it.unitCost || 0),
                Number(it.totalAuth || 0)
            ]));
            const totalRow = rows[0].map(() => '');
            const totalAmtIdx = Math.max(0, rows[0].length - 1);
            const totalLblIdx = totalAmtIdx >= 1 ? totalAmtIdx - 1 : 0;
            totalRow[totalLblIdx] = 'Total';
            totalRow[totalAmtIdx] = sumTotal;
            rows.push(totalRow);

            // Fila Retención 15%
            const retRow2 = rows[0].map(() => '');
            const retAmt2 = prePdfMeta?.retencionesAmount > 0
                ? Number(prePdfMeta.retencionesAmount)
                : +((prePdfMeta?.retencionesPct > 0 ? prePdfMeta.retencionesPct : 15) * sumTotal / 100).toFixed(2);
            retRow2[totalLblIdx] = 'Retención 15%';
            retRow2[totalAmtIdx] = retAmt2;
            rows.push(retRow2);

            // Fila Total Factura (Total - Retención)
            const facRow2 = rows[0].map(() => '');
            facRow2[totalLblIdx] = 'Total Factura';
            facRow2[totalAmtIdx] = prePdfMeta?.totalFactura > 0
                ? Number(prePdfMeta.totalFactura)
                : +(sumTotal - retAmt2).toFixed(2);
            rows.push(facRow2);

            const ws = XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = [{wch:14},{wch:14},{wch:45},{wch:6},{wch:16},{wch:16}];
            try { _styleWorksheet(ws, [4,5], rows.length-3); } catch(e) {}
            try {
                _applyProfessionalInvoiceSummary(ws, [
                    { rowIdx: rows.length - 3, labelCol: totalLblIdx, valueCol: totalAmtIdx, kind: 'total' },
                    { rowIdx: rows.length - 2, labelCol: totalLblIdx, valueCol: totalAmtIdx, kind: 'retention' },
                    { rowIdx: rows.length - 1, labelCol: totalLblIdx, valueCol: totalAmtIdx, kind: 'invoice-total' },
                ]);
            } catch(e) {}
            try {
                for (let rowIdx = 1; rowIdx < rows.length; rowIdx++) {
                    [4, 5].forEach(colIdx => {
                        const ref = XLSX.utils.encode_cell({ r: rowIdx, c: colIdx });
                        if (ws[ref] && ws[ref].t === 'n') ws[ref].z = '#,##0.00';
                    });
                }
            } catch(e) {}
            XLSX.utils.book_append_sheet(wb, ws, 'Pre factura');
        } else {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[]]), 'Pre factura');
        }
    }

    // Determine if auth items generate SICI production (Caja/Folio)
    // Items like "Site Validation", "Additional Survival Follow-up visits" do NOT generate production
    const NON_PROD_KEYWORDS = [
        'site validation', 'sitevalidation',
        'additional survival', 'additionalsurvival',
        'survival follow', 'survivalfollow',
        'follow up visit', 'followupvisit',
        'vital status', 'vitalstatus',
    ];
    const authItems = PAGO_SPONSOR_AUTH?.items || [];
    // Check each item. An item is non-prod if its desc (normalized) contains any keyword
    const itemChecks = authItems.map(it => {
        const raw = (it.desc || '').trim();
        const d = raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        const dStripped = d.replace(/\s+/g, ''); // no-space version
        const isNonProd = NON_PROD_KEYWORDS.some(kw => d.includes(kw) || dStripped.includes(kw.replace(/\s+/g, '')));
        return { raw, d, dStripped, isNonProd };
    });
    const allItemsNonProd = itemChecks.length > 0 && itemChecks.every(c => c.isNonProd);
    // If no auth items loaded, there's nothing to produce
    const hasProductionItems = itemChecks.length > 0 ? !allItemsNonProd : false;
    console.log('[PROD-CHECK] authItems:', itemChecks.length,
        'allNonProd:', allItemsNonProd, 'hasProd:', hasProductionItems);

    // ----- Classify auth items: CAJA-only vs FOLIO-producing -----
    // CT Scan items and Image Transfer are "caja" concepts — NO folios (Quimioterapia/Ciclos)
    const CAJA_ONLY_PATTERNS = [
        /ct\s*scan/i,
        /cat\s*scan/i,
        /image\s*transfer/i,
        /tomograf/i,
        /recist|response\s*eval/i,
    ];
    const _isCajaOnlyItem = (desc) => CAJA_ONLY_PATTERNS.some(rx => rx.test(desc || ''));
    const prodItemChecks = itemChecks.filter(c => !c.isNonProd);
    const hasFolioItems = prodItemChecks.some(c => !_isCajaOnlyItem(c.raw));
    console.log('[PROD-TYPE] hasFolioItems:', hasFolioItems,
        'cajaOnly:', prodItemChecks.filter(c => _isCajaOnlyItem(c.raw)).map(c => c.raw));

    const prodHeaders = ['FECHA','MES','AÑO','folio','FICHA','RUT_PACIENTE','PACIENTE','CODIGO','PRESTACION','CANTIDAD','EXENTO','AFECTO','IVA','NETO','TOTAL','PREVISION','ORDEN CO','ANALISTA','CONVENIO','TRANSACCION','TX SAP','PRESTADOR','TIPO_PRESTACION','ESTADO_CARGO','ORIGEN','ESTADO_FOLIO','MOTIVOINGRESO','NUMERO_CARTA','plan_tto','ESQUEMA','PEDIDO_SAP','STATUS_SAP'];
    const statusSapKey = _k(/^status.sap$|status_sap/i) || 'STATUS_SAP';

    const _normalizeProdRoleType = (value) => String(value || '')
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    const _resolveProdRoleForStudy = (studyName, origenLabel, tipoPrestacion) => {
        const studyNorm = _normStudy(studyName || '');
        const tipoNorm = _normalizeProdRoleType(tipoPrestacion);
        if (studyNorm === _normStudy('GCT1046-06')) {
            if (origenLabel === 'CAJA') {
                if (['PROCEDIMIENTOS', 'LABORATORIO', 'HONORARIOS MEDICOS', 'ANATOMIA PATOLOGICA'].includes(tipoNorm)) return 'LAB';
                if (tipoNorm === 'IMAGENOLOGIA') return 'IMG';
                return '';
            }
            if (origenLabel === 'FOLIO') {
                return tipoNorm ? 'QTA' : '';
            }
        }
        return '';
    };
    const _buildProdRolePivotAoa = (studyName, origenLabel, pivotMap) => {
        const roleMap = new Map();
        pivotMap.forEach((vals, tipo) => {
            const role = _resolveProdRoleForStudy(studyName, origenLabel, tipo);
            if (!role) return;
            const clp = Math.round(vals.TOTAL || 0);
            if (!(clp > 0)) return;
            roleMap.set(role, (roleMap.get(role) || 0) + clp);
        });
        const rows = [...roleMap.entries()].map(([role, clp]) => ({ role, clp, usd: _roundUsd(clp) }));
        rows.forEach(({ role, clp, usd }) => {
            _prodRoleClpTotals[role] = (_prodRoleClpTotals[role] || 0) + clp;
            _prodRoleUsdTotals[role] = Math.round(((_prodRoleUsdTotals[role] || 0) + usd) * 100) / 100;
        });
        return rows.length ? [['ROL', 'CLP', 'USD'], ...rows.map(r => [r.role, r.clp, r.usd])] : [];
    };

    function _buildProdEmptySheet(msg) {
        const aoa = [prodHeaders, [], [msg]];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = prodHeaders.map(h => ({ wch: Math.max(h.length + 2, 10) }));
        _applyBasicStyle(ws, []);
        const msgRef = XLSX.utils.encode_cell({ r: 2, c: 0 });
        ws[msgRef] = { v: msg, t: 's', s: {
            font: { bold: true, color: { rgb: 'CC0000' }, sz: 16 },
            alignment: { horizontal: 'center', vertical: 'center' }
        }};
        ws['!merges'] = [{ s: { r: 2, c: 0 }, e: { r: 4, c: 8 } }];
        return ws;
    }

    // ----- Resolve auth screening/subject → filter production rows by patient -----
    const _authScreenings = new Set();
    const _authRuts = new Set();
    {
        // 1. Extract unique screening/subject IDs from auth items
        const rawScreenings = [...new Set(
            (PAGO_SPONSOR_AUTH?.items || [])
                .map(it => String(it.subjectId || '').trim())
                .filter(Boolean)
        )];
        const _normScr = s => _normalizeAuthScreening(s);
        rawScreenings.forEach(s => { const n = _normScr(s); if (n) _authScreenings.add(n); });

        // 2. Determine study/protocol from auth or active selection
        let authStudy = '';
        if (PAGO_SPONSOR_AUTH?.rawHeaders?.length && PAGO_SPONSOR_AUTH.rawRows?.length) {
            const sIdx = PAGO_SPONSOR_AUTH.rawHeaders.findIndex(h => /study\s*name|estudio|protocolo/i.test(h));
            if (sIdx >= 0) authStudy = String(PAGO_SPONSOR_AUTH.rawRows[0][sIdx] || '').trim();
        }
        if (!authStudy && _contract) authStudy = _contract.protocol || '';
        if (!authStudy) authStudy = _activeStudy;

        // 3a. Match via PATIENTS file: screening → RUT
        if (_authScreenings.size && authStudy) {
            const studyPatients = getStudyPatients(authStudy);
            studyPatients.forEach(p => {
                const pScr = _normScr(p.screening);
                if (pScr && _authScreenings.has(pScr)) {
                    const rut = normalizeRut(p.rut);
                    if (rut) _authRuts.add(rut);
                }
            });
        }

        // 3b. Also collect RUTs from SICI rows that have a matching N_SCREENING
        //     (SICI rows are enriched server-side with N_SCREENING from rut_to_screening)
        if (_authScreenings.size) {
            siciRows.forEach(r => {
                const rowScr = _normScr(r[screeningKey]);
                if (rowScr && _authScreenings.has(rowScr)) {
                    const rut = normalizeRut(r[rutKey]);
                    if (rut) _authRuts.add(rut);
                }
            });
        }

        console.log('[PROD-RUT] authScreenings:', [..._authScreenings],
            'authStudy:', authStudy, 'matchedRUTs:', [..._authRuts]);
    }

    // Helper: check if a SICI row belongs to an auth patient (by RUT or screening)
    const _isAuthPatientRow = (row) => {
        if (!_authScreenings.size) return true; // no filter if auth has no subject IDs
        // Check by RUT
        if (_authRuts.size) {
            const rowRut = normalizeRut(row[rutKey]);
            if (rowRut && _authRuts.has(rowRut)) return true;
        }
        // Fallback: check screening directly
        const _normScr = s => _normalizeAuthScreening(s);
        const rowScr = _normScr(row[screeningKey]);
        if (rowScr && _authScreenings.has(rowScr)) return true;
        return false;
    };

    // ----- 6. PROD. CAJA -----
    // CT SCAN regex (kept for Factura cost computation only, NOT for Prod sheet filtering)
    const CT_SCAN_SICI_RX = /tomograf[ií]a?.*?(pelvis|abdomen|t[oó]rax)|recist|dosis\s*(?:de\s*)?contraste/i;

    // Collect extra SAP orders selected by user
    const _extraStudy = _activeStudy;
    const _extraSapK = _getPedidoSapKey(allKeys);
    let _extraRows = _getAuthorizedExtraRowsForStudy(_extraStudy, siciRows);
    // ---- Robust fallback: if _getExtraRowsForStudy returned 0, ----
    // directly read ALL EXTRA_SAP_BY_STUDY keys and match siciRows
    if (!_extraRows.length && siciRows.length) {
        const _allExtraPedidos = new Set();
        Object.entries(EXTRA_SAP_BY_STUDY).forEach(([studyKey, set]) => {
            if (!_isExtraSapAuthorized(studyKey) || !set || typeof set.forEach !== 'function') return;
            set.forEach(v => { const n = _normalizePedidoSapValue(v); if (n) _allExtraPedidos.add(n); });
        });
        if (_allExtraPedidos.size) {
            _extraRows = siciRows.filter(r => _allExtraPedidos.has(_normalizePedidoSapValue(r[_extraSapK])));
            console.warn('[Prod.Extras] Fallback: scanned ALL EXTRA_SAP_BY_STUDY keys →', _allExtraPedidos.size, 'pedidos →', _extraRows.length, 'SICI rows matched');
        }
    }
    const _extraCajaRows = [];
    const _extraFolioRows = [];
    console.log('[Prod.Extras] activeStudy:', _extraStudy, 'extraRows:', _extraRows.length,
        'selectedPagoStudy:', _selectedPagoStudy, 'selectedBudgetStudy:', _selectedBudgetStudy,
        'EXTRA_SAP keys:', Object.entries(EXTRA_SAP_BY_STUDY).map(([k,s]) => k + ':' + (s?.size||0)));
    let _xStatusFail = 0, _xOrigenOther = 0;
    _extraRows.forEach(r => {
        const o = String(r[origenKey] || '').trim().toUpperCase();
        if (o === 'CAJA') _extraCajaRows.push(r);
        else if (o === 'FOLIO') _extraFolioRows.push(r);
        else _xOrigenOther++;
    });
    console.log('[Prod.Extras] Filter → statusFail:', _xStatusFail,
        'origenOther:', _xOrigenOther,
        '→ CAJA:', _extraCajaRows.length, 'FOLIO:', _extraFolioRows.length);

    // Collect TRANSACCION/folio from filtered Prod.Caja and Prod.Folio for Facturación sheet
    let _filteredPedidosCaja = [];
    let _filteredPedidosFolio = [];
    // Collect actual PEDIDO_SAP values for SAP sheet (distinct from TRANSACCION/folio)
    let _sapPedidosCaja = [];
    let _sapPedidosFolio = [];
    // Also collect ALL Pendiente pedidos (without CT SCAN filter) for SAP sheet
    let _allPendientePedidos = [];
    // Hoisted row arrays for CUADRATURA sheet
    let _cuadCajaRows = [];
    let _cuadFolioRows = [];
    // Build Set of RUTs from auth screenings → PAC lookup — used to filter Prod sheets
    // NOTE: _normProdScr, _prodAuthScrs, _prodAuthRuts, _isAuthPatient
    // are declared earlier (before _prodPrevisionOk) to avoid TDZ errors.
    const _prodPrimaryStudyMap = (typeof _buildPrimaryStudyMap === 'function' && PATIENTS?.length)
        ? _buildPrimaryStudyMap(PATIENTS) : new Map();
    const _getProdPrimaryStudy = (row) => {
        const rut = normalizeRut(row[rutKey]);
        return rut ? (_prodPrimaryStudyMap.get(rut) || '') : '';
    };
    const _mapProdSheetRowValues = (row) => {
        return prodHeaders.map(h => {
            const realKey = allKeys.find(k => k.trim().toUpperCase() === h.toUpperCase()) || h;
            let val = row[realKey] != null ? row[realKey] : '';
            if (h === 'CONVENIO' || h === 'ESTUDIO') val = _activeStudy;
            return h === 'PEDIDO_SAP' ? _cleanNum(val) : val;
        });
    };
    // Helper: check if a SICI row belongs to the active study (CONVENIO or ESTUDIO match)
    const _estudioKey = _k(/^estudio$/i) || '';
    const _normActive = _normStudy(_activeStudy);
    const _isStudyRow = (r) => {
        // 0. Auth patient bypass: multi-enrolled patients may have SICI rows under a
        //    different CONVENIO/ESTUDIO; when the user explicitly authorized the patient
        //    for this study, include all their rows regardless of CONVENIO.
        if (_prodAuthScrs.size && _isAuthPatient(r)) return true;
        // 1. Check CONVENIO — may be a compound string like "200826 GCT1046-06 CA PULMON"
        const rawConv = String(r[convenioKey] || '').trim();
        if (rawConv) {
            const normConv = _normStudy(rawConv);
            if (normConv === _normActive || normConv.includes(_normActive)) return true;
        }
        // 2. Check ESTUDIO column if present
        if (_estudioKey) {
            const est = _normStudy(r[_estudioKey]);
            if (est === _normActive || est.includes(_normActive)) return true;
        }
        // 3. Fallback: primary study from patient data (for rows without CONVENIO/ESTUDIO)
        const primaryStudy = _getProdPrimaryStudy(r);
        if (primaryStudy) return _normStudy(primaryStudy) === _normActive;
        return false;
    };
    // Helper: check if a SICI row matches auth years (via AÑO column or FECHA fallback)
    const _anoKey = _k(/^a.o$/i) || '';
    const _authYearsSet = new Set(PAGO_SPONSOR_AUTH?.authYears || []);
    const _matchesAuthYear = (r) => {
        if (!_authYearsSet.size) return true; // no year filter
        // Try AÑO column first
        let yr = _anoKey ? parseInt(r[_anoKey]) : null;
        // Fallback to FECHA column if AÑO is empty/invalid
        if (!yr || isNaN(yr)) yr = _extractAuthYear(r[fechaKey]);
        return yr && _authYearsSet.has(yr);
    };

    // Build per-patient date windows (±2 days) from auth items for precise SICI matching
    const _TWO_DAYS_MS = 2 * 24 * 3600 * 1000;
    const _authDatesByPatient = new Map(); // screening (normalized) → [{ lo: number, hi: number }]
    const _authRangeByPatient = new Map(); // screening (normalized) -> { min: number, max: number }
    (PAGO_SPONSOR_AUTH?.items || []).forEach(it => {
        // rawDateObj may be a Date, an ISO string (from JSON restore), or null
        let d = it.rawDateObj;
        if (!d) {
            // Fallback: try parsing from paymentDate string (e.g. "15-01-2024")
            d = _parseToDateObj(it.paymentDate);
        }
        if (typeof d === 'string') d = _parseToDateObj(d);
        if (!(d instanceof Date) || isNaN(d.getTime())) return;
        const scr = _normProdScr(it.subjectId);
        if (!scr) return;
        if (!_authDatesByPatient.has(scr)) _authDatesByPatient.set(scr, []);
        _authDatesByPatient.get(scr).push({ lo: d.getTime() - _TWO_DAYS_MS, hi: d.getTime() + _TWO_DAYS_MS });
        const prevRange = _authRangeByPatient.get(scr);
        const ts = d.getTime();
        if (!prevRange) _authRangeByPatient.set(scr, { min: ts, max: ts });
        else {
            if (ts < prevRange.min) prevRange.min = ts;
            if (ts > prevRange.max) prevRange.max = ts;
        }
    });
    // Also build RUT → date windows (in case SICI uses RUT instead of screening)
    const _authDatesByRut = new Map();
    const _authRangeByRut = new Map();
    _authDatesByPatient.forEach((windows, scr) => {
        // Find RUT for this screening
        _prodAuthRuts.forEach(rut => {
            // Re-map: check if this screening's RUT is in our set
            // We can't directly map scr→rut here, so we build from patients table
        });
    });
    if (_prodAuthScrs.size) {
        const _pspDates = getStudyPatients(_activeStudy);
        _pspDates.forEach(p => {
            const pScr = _normProdScr(p.screening);
            const rut = normalizeRut(p.rut);
            if (pScr && rut && _authDatesByPatient.has(pScr)) {
                _authDatesByRut.set(rut, _authDatesByPatient.get(pScr));
                if (_authRangeByPatient.has(pScr)) _authRangeByRut.set(rut, _authRangeByPatient.get(pScr));
            }
        });
        // Also resolve from SICI screening→RUT mappings
        siciRows.forEach(r => {
            const rScr = _normProdScr(r[screeningKey]);
            const rut = normalizeRut(r[rutKey]);
            if (rScr && rut && _authDatesByPatient.has(rScr) && !_authDatesByRut.has(rut)) {
                _authDatesByRut.set(rut, _authDatesByPatient.get(rScr));
                if (_authRangeByPatient.has(rScr)) _authRangeByRut.set(rut, _authRangeByPatient.get(rScr));
            }
        });
    }
    const _hasAuthDates = _authDatesByPatient.size > 0;
    // Flat list of ALL auth date windows (any patient) — fallback when patient can't be resolved
    const _allAuthDateWindows = [];
    _authDatesByPatient.forEach(wins => _allAuthDateWindows.push(...wins));
    const _allAuthRange = (() => {
        const values = [..._authRangeByPatient.values()];
        if (!values.length) return null;
        return {
            min: Math.min(...values.map(v => v.min)),
            max: Math.max(...values.map(v => v.max))
        };
    })();
    // Track whether we resolved ANY screening → RUT mapping
    const _hasPatientMapping = _authDatesByRut.size > 0;
    console.log('[Prod.Dates] authDatesByPatient:', _authDatesByPatient.size, 'patients, authDatesByRut:', _authDatesByRut.size, 'ruts, hasAuthDates:', _hasAuthDates, 'hasPatientMapping:', _hasPatientMapping);
    if (_authDatesByPatient.size) {
        _authDatesByPatient.forEach((wins, scr) => {
            console.log('  Patient', scr, '→', wins.length, 'windows:', wins.map(w => new Date(w.lo).toLocaleDateString('es-CL') + ' ~ ' + new Date(w.hi).toLocaleDateString('es-CL')).join(', '));
        });
    }
    // Check if a SICI row's date falls within ±2 days of any auth date for that patient
    const _matchesAuthDate = (r) => {
        if (!_hasAuthDates) {
            // No auth dates available → fall back to patient + year matching
            return _isAuthPatient(r) && _matchesAuthYear(r);
        }
        const rowDate = _parseToDateObj(r[fechaKey]);
        if (!rowDate) return _matchesAuthYear(r); // can't parse date → fall back to year
        const rowTime = rowDate.getTime();
        const _rangeBufferMs = _TWO_DAYS_MS;
        // Try by RUT first (most reliable when patient mapping exists)
        const rut = normalizeRut(r[rutKey]);
        if (rut && _authRangeByRut.has(rut)) {
            const range = _authRangeByRut.get(rut);
            return rowTime >= (range.min - _rangeBufferMs) && rowTime <= (range.max + _rangeBufferMs);
        }
        // Try by screening (N_SCREENING column in processed SICI data)
        const scr = _normProdScr(r[screeningKey]);
        if (scr && _authRangeByPatient.has(scr)) {
            const range = _authRangeByPatient.get(scr);
            return rowTime >= (range.min - _rangeBufferMs) && rowTime <= (range.max + _rangeBufferMs);
        }
        // Fallback: if we couldn't resolve ANY patient mapping (e.g. no pacientes data for this study),
        // match by date against overall auth period (study filter already ensures correct study)
        if (!_hasPatientMapping && _allAuthRange) {
            return rowTime >= (_allAuthRange.min - _rangeBufferMs) && rowTime <= (_allAuthRange.max + _rangeBufferMs);
        }
        return false; // patient not in auth → reject
    };
    // KEY: STATUS_SAP column name in siciRows — used for Prod.Caja and Prod.Folios filters
    const _prodStatusSapKey = _k(/^status.sap$|status_sap/i) || 'STATUS_SAP';
    // Helper: returns true when STATUS_SAP means the row is still pending (not concluded)
    const _isPendienteOrNoSap = (r) => {
        const raw = String(r[_prodStatusSapKey] || '').trim().toUpperCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!raw) return true;                       // empty → no SAP yet
        if (raw === 'PENDIENTE') return true;
        if (raw === 'NO SAP' || raw === 'NO_SAP') return true;
        return false;                                // concluido, pagado, etc. → exclude
    };
    {
        // Filter SICI rows: study match + ORIGEN = CAJA + patient + date(±2 days) + CT SCAN prestacion
        const _authOrigenFilter = PAGO_SPONSOR_AUTH?.origenFilter || null;
        const CT_SCAN_PROD_RX = /tomograf[i\u00ed]a|recist|dosis\s*(?:de\s*)?contraste/i;
        const _cajaBaseRows = siciRows.filter(r => {
            const o = String(r[origenKey] || '').trim().toUpperCase();
            if (o !== 'CAJA' || !_isStudyRow(r)) return false;
            if (!_prodPrevisionOk(r)) return false;
            // When auth is IMG/CAJA-only, keep only CT scan prestaciones
            if (_authOrigenFilter === 'CAJA') {
                const desc = String(r[descKey] || '').trim();
                if (!CT_SCAN_PROD_RX.test(desc)) return false;
            }
            return true;
        });
        // Include only PENDING production for auth patients (exclude concluido)
        let cajaRows = _cajaBaseRows.filter(r => _isAuthPatient(r) && _isPendienteOrNoSap(r));
        // When auto-pedidos toggle is OFF, skip auto-detected rows (keep only extras)
        if (!PAGO_INCLUDE_AUTO_PEDIDOS) {
            console.log('[Prod.Caja] Auto-pedidos OFF → skipping', cajaRows.length, 'auto-detected rows');
            cajaRows = [];
        }
        // Detailed filter debug
        {
            const _cajaStudy = siciRows.filter(r => String(r[origenKey]||'').trim().toUpperCase()==='CAJA' && _isStudyRow(r));
            const _cajaPrev = _cajaStudy.filter(r => _prodPrevisionOk(r));
            console.log('[Prod.Caja] Filter breakdown → CAJA+Study:', _cajaStudy.length, '→ +Prevision:', _cajaPrev.length, '→ +Patient → Final:', cajaRows.length);
        }
        _cuadCajaRows = cajaRows;
        // Collect unique TRANSACCION from filtered caja rows (CT SCAN only) — for Facturación sheet
        _filteredPedidosCaja = [...new Set(cajaRows.map(r => {
            const trans = _cleanNum(r[transaccionKey]);
            return trans ? trans.replace(/A$/i, '') + 'A' : '';
        }).filter(Boolean))];
        // Collect actual PEDIDO_SAP from filtered caja rows — for SAP sheet
        _sapPedidosCaja = [...new Set(cajaRows.map(r => {
            const ped = _cleanNum(r[_pedidoSapKey]);
            return ped ? ped.replace(/A$/i, '') + 'A' : '';
        }).filter(Boolean))];
        // Also add extra CAJA rows' transactions for Facturación
        _extraCajaRows.forEach(r => {
            const trans = _cleanNum(r[transaccionKey]);
            const v = trans ? trans.replace(/A$/i, '') + 'A' : '';
            if (v && !_filteredPedidosCaja.includes(v)) _filteredPedidosCaja.push(v);
            // Also collect PEDIDO_SAP from extras for SAP sheet
            const ped = _cleanNum(r[_pedidoSapKey]);
            const pv = ped ? ped.replace(/A$/i, '') + 'A' : '';
            if (pv && !_sapPedidosCaja.includes(pv)) _sapPedidosCaja.push(pv);
        });
        _allPendientePedidos.push(..._filteredPedidosCaja);
        if (cajaRows.length || _extraCajaRows.length) {
            const aoa = [prodHeaders];
            cajaRows.forEach(r => {
                aoa.push(_mapProdSheetRowValues(r));
            });
            // Append extra CAJA rows (manually selected)
            const _extraStartRow = aoa.length;
            _extraCajaRows.forEach(r => {
                aoa.push(_mapProdSheetRowValues(r));
            });
            const _allCajaForPivot = [...cajaRows, ..._extraCajaRows];
            const ws = XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = prodHeaders.map((h, i) => {
                let maxLen = h.length;
                aoa.slice(1).forEach(row => { const l = String(row[i] || '').length; if (l > maxLen) maxLen = l; });
                return { wch: Math.min(Math.max(maxLen + 2, 8), 40) };
            });
            const numCols = [10,11,12,13,14].filter(i => i < prodHeaders.length);
            _applyBasicStyle(ws, numCols);
            // Orange fill on entire row for extra rows
            const _orangeBg = { fgColor: { rgb: 'FCE4D6' } };
            const _orangeStyle = { fill: _orangeBg, font: { bold: true, color: { rgb: 'ED7D31' } } };
            for (let ri = _extraStartRow; ri < aoa.length; ri++) {
                for (let ci = 0; ci < prodHeaders.length; ci++) {
                    const ref = XLSX.utils.encode_cell({ r: ri, c: ci });
                    if (ws[ref]) ws[ref].s = Object.assign({}, ws[ref].s || {}, _orangeStyle);
                    else ws[ref] = { v: '', t: 's', s: _orangeStyle };
                }
            }

            // ----- Pivot table: Tipo_Prestacion → Exento / Afecto / Neto / IVA / Total -----
            {
                const pivotValCols = ['EXENTO','AFECTO','NETO','IVA','TOTAL'];
                // Map each display name to actual key in siciRows
                const _pKey = name => allKeys.find(k => k.trim().toUpperCase() === name.toUpperCase()) || name;
                const tipoRealKey = _pKey('TIPO_PRESTACION');

                // Aggregate
                const pivotMap = new Map();
                _allCajaForPivot.forEach(r => {
                    const tipo = String(r[tipoRealKey] || 'Insumos').trim() || 'Insumos';
                    if (!pivotMap.has(tipo)) pivotMap.set(tipo, {EXENTO:0,AFECTO:0,NETO:0,IVA:0,TOTAL:0});
                    const entry = pivotMap.get(tipo);
                    pivotValCols.forEach(col => {
                        const rk = _pKey(col);
                        const raw = String(r[rk] != null ? r[rk] : '').replace(/[^\d.\-]/g, '');
                        entry[col] += parseFloat(raw) || 0;
                    });
                });

                // Build AOA: header + rows + total
                const pivotHdr = ['TIPO_PRESTACION', ...pivotValCols];
                const pivotAoa = [pivotHdr];
                pivotMap.forEach((vals, tipo) => {
                    pivotAoa.push([tipo, vals.EXENTO, vals.AFECTO, vals.NETO, vals.IVA, vals.TOTAL]);
                });
                // Totals row
                const totRow = ['TOTAL'];
                pivotValCols.forEach(col => totRow.push([...pivotMap.values()].reduce((s,e) => s + e[col], 0)));
                pivotAoa.push(totRow);

                _cajaPivotTotal = Math.round([...pivotMap.values()].reduce((s,e) => s + e.TOTAL, 0));
                _cajaPivotExento = Math.round([...pivotMap.values()].reduce((s,e) => s + e.EXENTO, 0));
                _cajaPivotAfecto = Math.round([...pivotMap.values()].reduce((s,e) => s + e.AFECTO, 0));
                _cajaPivotNeto = Math.round([...pivotMap.values()].reduce((s,e) => s + e.NETO, 0));
                _cajaPivotIva = Math.round([...pivotMap.values()].reduce((s,e) => s + e.IVA, 0));

                // Write 2 columns to the right of main table
                const pivotStartCol = prodHeaders.length + 2;
                XLSX.utils.sheet_add_aoa(ws, pivotAoa, { origin: { r: 0, c: pivotStartCol } });

                // Style: header row (orange)
                pivotHdr.forEach((_, ci) => {
                    const ref = XLSX.utils.encode_cell({ r: 0, c: pivotStartCol + ci });
                    if (ws[ref]) ws[ref].s = {
                        font: { bold: true, color: { rgb: 'FFFFFF' } },
                        fill: { fgColor: { rgb: 'ED7D31' } },
                        alignment: { horizontal: 'center' }
                    };
                });
                // Style: data rows (light alternating + number format)
                pivotAoa.slice(1, -1).forEach((_, ri) => {
                    const r = ri + 1;
                    const fillClr = ri % 2 === 0 ? 'FFF2CC' : 'FFFFFF';
                    pivotHdr.forEach((_, ci) => {
                        const ref = XLSX.utils.encode_cell({ r, c: pivotStartCol + ci });
                        if (ws[ref]) {
                            ws[ref].s = { fill: { fgColor: { rgb: fillClr } }, alignment: { horizontal: ci === 0 ? 'left' : 'right' } };
                            if (ci > 0) ws[ref].z = '#,##0';
                        }
                    });
                });
                // Style: totals row (bold orange tint)
                const lastR = pivotAoa.length - 1;
                pivotHdr.forEach((_, ci) => {
                    const ref = XLSX.utils.encode_cell({ r: lastR, c: pivotStartCol + ci });
                    if (ws[ref]) {
                        ws[ref].s = { font: { bold: true }, fill: { fgColor: { rgb: 'FCE4D6' } }, alignment: { horizontal: ci === 0 ? 'left' : 'right' } };
                        if (ci > 0) ws[ref].z = '#,##0';
                    }
                });

                // Column widths for pivot
                ws['!cols'] = ws['!cols'] || [];
                while (ws['!cols'].length < pivotStartCol) ws['!cols'].push({ wch: 12 });
                pivotHdr.forEach((h, ci) => {
                    const maxLen = Math.max(h.length + 2, ci === 0 ? 28 : 14);
                    ws['!cols'][pivotStartCol + ci] = { wch: maxLen };
                });

                const rolePivotAoa = _buildProdRolePivotAoa(_activeStudy, 'CAJA', pivotMap);
                if (rolePivotAoa.length) {
                    const roleStartCol = pivotStartCol + pivotHdr.length + 2;
                    XLSX.utils.sheet_add_aoa(ws, rolePivotAoa, { origin: { r: 0, c: roleStartCol } });
                    rolePivotAoa[0].forEach((_, ci) => {
                        const ref = XLSX.utils.encode_cell({ r: 0, c: roleStartCol + ci });
                        if (ws[ref]) ws[ref].s = {
                            font: { bold: true, color: { rgb: 'FFFFFF' } },
                            fill: { fgColor: { rgb: 'ED7D31' } },
                            alignment: { horizontal: 'center' }
                        };
                    });
                    rolePivotAoa.slice(1).forEach((_, ri) => {
                        const r = ri + 1;
                        const fillClr = ri % 2 === 0 ? 'FFF2CC' : 'FFFFFF';
                        rolePivotAoa[0].forEach((_, ci) => {
                            const ref = XLSX.utils.encode_cell({ r, c: roleStartCol + ci });
                            if (ws[ref]) {
                                ws[ref].s = { fill: { fgColor: { rgb: fillClr } }, alignment: { horizontal: ci === 0 ? 'center' : 'right' } };
                                if (ci === 1) ws[ref].z = '#,##0';
                                if (ci === 2) ws[ref].z = '#,##0.00';
                            }
                        });
                    });
                    ws['!cols'][roleStartCol] = { wch: 10 };
                    ws['!cols'][roleStartCol + 1] = { wch: 14 };
                    ws['!cols'][roleStartCol + 2] = { wch: 12 };
                }
            }

            XLSX.utils.book_append_sheet(wb, ws, 'Prod.Caja');
        } else {
            XLSX.utils.book_append_sheet(wb, _buildProdEmptySheet('ESTA FACTURA NO TIENE PRODUCCION DE CAJA'), 'Prod.Caja');
        }
    }

    // ----- 7. PROD. FOLIOS (ciclos pendientes) -----
    {
        // Filter SICI rows: study match + ORIGEN = FOLIO + patient (always check, even for IMG-only auths)
        const _folioBaseRows = siciRows.filter(r => {
            const o = String(r[origenKey] || '').trim().toUpperCase();
            if (o !== 'FOLIO') return false;
            if (!_isStudyRow(r)) return false;
            return _prodPrevisionOk(r);
        });
        // Include only PENDING FOLIO production for auth patients (exclude concluido)
        let folioRows = _folioBaseRows.filter(r => _isAuthPatient(r) && _isPendienteOrNoSap(r));
        // When auto-pedidos toggle is OFF, skip auto-detected rows (keep only extras)
        if (!PAGO_INCLUDE_AUTO_PEDIDOS) {
            console.log('[Prod.Folios] Auto-pedidos OFF → skipping', folioRows.length, 'auto-detected rows');
            folioRows = [];
        }
        // Detailed filter debug for Folios
        {
            const _folioStudy = siciRows.filter(r => String(r[origenKey]||'').trim().toUpperCase()==='FOLIO' && _isStudyRow(r));
            const _folioPrev = _folioStudy.filter(r => _prodPrevisionOk(r));
            console.log('[Prod.Folios] Filter: FOLIO+Study:', _folioStudy.length, '→ +Prevision:', _folioPrev.length, '→ +Patient → Final:', folioRows.length);
        }
        _cuadFolioRows = folioRows;
        // Collect unique folio from filtered folio rows — for Facturación sheet
        _filteredPedidosFolio = [...new Set(folioRows.map(r => {
            const fol = _cleanNum(r[folioKey]);
            return fol ? fol.replace(/A$/i, '') + 'A' : '';
        }).filter(Boolean))];
        // Collect actual PEDIDO_SAP from filtered folio rows — for SAP sheet
        _sapPedidosFolio = [...new Set(folioRows.map(r => {
            const ped = _cleanNum(r[_pedidoSapKey]);
            return ped ? ped.replace(/A$/i, '') + 'A' : '';
        }).filter(Boolean))];
        // Also add extra FOLIO rows' folios for Facturación
        _extraFolioRows.forEach(r => {
            const fol = _cleanNum(r[folioKey]);
            const v = fol ? fol.replace(/A$/i, '') + 'A' : '';
            if (v && !_filteredPedidosFolio.includes(v)) _filteredPedidosFolio.push(v);
            // Also collect PEDIDO_SAP from extras for SAP sheet
            const ped = _cleanNum(r[_pedidoSapKey]);
            const pv = ped ? ped.replace(/A$/i, '') + 'A' : '';
            if (pv && !_sapPedidosFolio.includes(pv)) _sapPedidosFolio.push(pv);
        });
        _allPendientePedidos.push(..._filteredPedidosFolio);
        if (folioRows.length || _extraFolioRows.length) {
            const aoa = [prodHeaders];
            folioRows.forEach(r => {
                aoa.push(_mapProdSheetRowValues(r));
            });
            // Append extra FOLIO rows (manually selected)
            const _extraStartRow = aoa.length;
            _extraFolioRows.forEach(r => {
                aoa.push(_mapProdSheetRowValues(r));
            });
            const _allFolioForPivot = [...folioRows, ..._extraFolioRows];
            const ws = XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = prodHeaders.map((h, i) => {
                let maxLen = h.length;
                aoa.slice(1).forEach(row => { const l = String(row[i] || '').length; if (l > maxLen) maxLen = l; });
                return { wch: Math.min(Math.max(maxLen + 2, 8), 40) };
            });
            const numCols = [10,11,12,13,14].filter(i => i < prodHeaders.length);
            _applyBasicStyle(ws, numCols);
            // Orange fill on entire row for extra rows
            const _orangeBg = { fgColor: { rgb: 'FCE4D6' } };
            const _orangeStyle = { fill: _orangeBg, font: { bold: true, color: { rgb: 'ED7D31' } } };
            for (let ri = _extraStartRow; ri < aoa.length; ri++) {
                for (let ci = 0; ci < prodHeaders.length; ci++) {
                    const ref = XLSX.utils.encode_cell({ r: ri, c: ci });
                    if (ws[ref]) ws[ref].s = Object.assign({}, ws[ref].s || {}, _orangeStyle);
                    else ws[ref] = { v: '', t: 's', s: _orangeStyle };
                }
            }

            // ----- Pivot table: Tipo_Prestacion → Exento / Afecto / Neto / IVA / Total -----
            {
                const pivotValCols = ['EXENTO','AFECTO','NETO','IVA','TOTAL'];
                const _pKey = name => allKeys.find(k => k.trim().toUpperCase() === name.toUpperCase()) || name;
                const tipoRealKey = _pKey('TIPO_PRESTACION');

                const pivotMap = new Map();
                _allFolioForPivot.forEach(r => {
                    const tipo = String(r[tipoRealKey] || 'Insumos').trim() || 'Insumos';
                    if (!pivotMap.has(tipo)) pivotMap.set(tipo, {EXENTO:0,AFECTO:0,NETO:0,IVA:0,TOTAL:0});
                    const entry = pivotMap.get(tipo);
                    pivotValCols.forEach(col => {
                        const rk = _pKey(col);
                        const raw = String(r[rk] != null ? r[rk] : '').replace(/[^\d.\-]/g, '');
                        entry[col] += parseFloat(raw) || 0;
                    });
                });

                const pivotHdr = ['TIPO_PRESTACION', ...pivotValCols];
                const pivotAoa = [pivotHdr];
                pivotMap.forEach((vals, tipo) => {
                    pivotAoa.push([tipo, vals.EXENTO, vals.AFECTO, vals.NETO, vals.IVA, vals.TOTAL]);
                });
                const totRow = ['TOTAL'];
                pivotValCols.forEach(col => totRow.push([...pivotMap.values()].reduce((s,e) => s + e[col], 0)));
                pivotAoa.push(totRow);

                // Capture pivot TOTAL for BOX Costo patching in Budget + Factura
                _folioPivotTotal = Math.round([...pivotMap.values()].reduce((s,e) => s + e.TOTAL, 0));
                _folioPivotExento = Math.round([...pivotMap.values()].reduce((s,e) => s + e.EXENTO, 0));
                _folioPivotAfecto = Math.round([...pivotMap.values()].reduce((s,e) => s + e.AFECTO, 0));
                _folioPivotIva = Math.round([...pivotMap.values()].reduce((s,e) => s + e.IVA, 0));

                const pivotStartCol = prodHeaders.length + 2;
                XLSX.utils.sheet_add_aoa(ws, pivotAoa, { origin: { r: 0, c: pivotStartCol } });

                // Header (orange)
                pivotHdr.forEach((_, ci) => {
                    const ref = XLSX.utils.encode_cell({ r: 0, c: pivotStartCol + ci });
                    if (ws[ref]) ws[ref].s = {
                        font: { bold: true, color: { rgb: 'FFFFFF' } },
                        fill: { fgColor: { rgb: 'ED7D31' } },
                        alignment: { horizontal: 'center' }
                    };
                });
                // Data rows (alternating)
                pivotAoa.slice(1, -1).forEach((_, ri) => {
                    const r = ri + 1;
                    const fillClr = ri % 2 === 0 ? 'FFF2CC' : 'FFFFFF';
                    pivotHdr.forEach((_, ci) => {
                        const ref = XLSX.utils.encode_cell({ r, c: pivotStartCol + ci });
                        if (ws[ref]) {
                            ws[ref].s = { fill: { fgColor: { rgb: fillClr } }, alignment: { horizontal: ci === 0 ? 'left' : 'right' } };
                            if (ci > 0) ws[ref].z = '#,##0';
                        }
                    });
                });
                // Totals row (bold)
                const lastR = pivotAoa.length - 1;
                pivotHdr.forEach((_, ci) => {
                    const ref = XLSX.utils.encode_cell({ r: lastR, c: pivotStartCol + ci });
                    if (ws[ref]) {
                        ws[ref].s = { font: { bold: true }, fill: { fgColor: { rgb: 'FCE4D6' } }, alignment: { horizontal: ci === 0 ? 'left' : 'right' } };
                        if (ci > 0) ws[ref].z = '#,##0';
                    }
                });

                // Column widths for pivot
                ws['!cols'] = ws['!cols'] || [];
                while (ws['!cols'].length < pivotStartCol) ws['!cols'].push({ wch: 12 });
                pivotHdr.forEach((h, ci) => {
                    ws['!cols'][pivotStartCol + ci] = { wch: Math.max(h.length + 2, ci === 0 ? 28 : 14) };
                });

                const rolePivotAoa = _buildProdRolePivotAoa(_activeStudy, 'FOLIO', pivotMap);
                if (rolePivotAoa.length) {
                    const roleStartCol = pivotStartCol + pivotHdr.length + 2;
                    XLSX.utils.sheet_add_aoa(ws, rolePivotAoa, { origin: { r: 0, c: roleStartCol } });
                    rolePivotAoa[0].forEach((_, ci) => {
                        const ref = XLSX.utils.encode_cell({ r: 0, c: roleStartCol + ci });
                        if (ws[ref]) ws[ref].s = {
                            font: { bold: true, color: { rgb: 'FFFFFF' } },
                            fill: { fgColor: { rgb: 'ED7D31' } },
                            alignment: { horizontal: 'center' }
                        };
                    });
                    rolePivotAoa.slice(1).forEach((_, ri) => {
                        const r = ri + 1;
                        const fillClr = ri % 2 === 0 ? 'FFF2CC' : 'FFFFFF';
                        rolePivotAoa[0].forEach((_, ci) => {
                            const ref = XLSX.utils.encode_cell({ r, c: roleStartCol + ci });
                            if (ws[ref]) {
                                ws[ref].s = { fill: { fgColor: { rgb: fillClr } }, alignment: { horizontal: ci === 0 ? 'center' : 'right' } };
                                if (ci === 1) ws[ref].z = '#,##0';
                                if (ci === 2) ws[ref].z = '#,##0.00';
                            }
                        });
                    });
                    ws['!cols'][roleStartCol] = { wch: 10 };
                    ws['!cols'][roleStartCol + 1] = { wch: 14 };
                    ws['!cols'][roleStartCol + 2] = { wch: 12 };
                }
            }

            XLSX.utils.book_append_sheet(wb, ws, 'Prod. Folios');
        } else {
            XLSX.utils.book_append_sheet(wb, _buildProdEmptySheet('ESTA FACTURA NO TIENE PRODUCCION DE FOLIOS'), 'Prod. Folios');
        }
    }

    // ----- Patch Budget sheet with Prod.Caja / Prod.Folios pivot TOTAL values -----
    {
        const wsBud = wb.Sheets['Budget'];
        const _getBudgetNum = (r, c) => {
            const ref = XLSX.utils.encode_cell({ r, c });
            const cell = wsBud && wsBud[ref];
            if (!cell) return 0;
            if (typeof cell.v === 'number') return cell.v;
            const raw = String(cell.v || '').replace(/[^\d.\-]/g, '');
            return parseFloat(raw) || 0;
        };
        const _setBudgetVal = (r, c, v) => {
            const ref = XLSX.utils.encode_cell({ r, c });
            const s = wsBud[ref] ? wsBud[ref].s : undefined;
            if (typeof v === 'string') {
                wsBud[ref] = { v: v, t: 's' };
            } else {
                wsBud[ref] = { v: v, t: 'n', z: '#,##0.00' };
            }
            if (s) wsBud[ref].s = s;
        };
        const _setBudgetNum = _setBudgetVal;
        const _patchBudgetCostoRow = (rowIdx, costoValue) => {
            if (!wsBud || rowIdx < 0) return;
            const budgetVal = _getBudgetNum(rowIdx, 1);
            _setBudgetVal(rowIdx, 2, costoValue || '-');
            const fv = budgetVal - costoValue;
            _setBudgetVal(rowIdx, 3, fv || '-');
        };

        if (wsBud) {
            const _roleKeys = Object.keys(_prodRoleUsdTotals || {});
            if (_roleKeys.length) {
                _roleKeys.forEach(role => {
                    const rowIdx = _budgetRoleRowIdxMap[String(role || '').trim().toUpperCase()];
                    if (typeof rowIdx === 'number') _patchBudgetCostoRow(rowIdx, _prodRoleUsdTotals[role]);
                });
            } else {
                if (_budgetImgRowIdx >= 0) _patchBudgetCostoRow(_budgetImgRowIdx, _cajaPivotTotal);
                if (_budgetBoxRowIdx >= 0) _patchBudgetCostoRow(_budgetBoxRowIdx, _folioPivotTotal);
            }
            if (_budgetSummaryStartRow >= 0 && _budgetTotalRowIdx > _budgetSummaryStartRow) {
                let sumBudget = 0, sumCosto = 0, sumFactura = 0;
                for (let r = _budgetSummaryStartRow; r < _budgetTotalRowIdx; r++) {
                    sumBudget += _getBudgetNum(r, 1);
                    sumCosto += _getBudgetNum(r, 2);
                    sumFactura += _getBudgetNum(r, 3);
                }
                _setBudgetNum(_budgetTotalRowIdx, 1, sumBudget || '-');
                _setBudgetVal(_budgetTotalRowIdx, 2, sumCosto || '-');
                _setBudgetNum(_budgetTotalRowIdx, 3, sumFactura || '-');

                const authTotalPatchBud = Math.round((PAGO_SPONSOR_AUTH?.items || []).reduce((s, it) => s + (it.totalAuth || 0), 0));
                const ovhBudget = authTotalPatchBud - sumBudget;
                const subTotalBudget = authTotalPatchBud;
                const subTotalCosto = sumCosto;

                _setBudgetNum(_budgetTotalRowIdx + 1, 1, ovhBudget || '-');
                _setBudgetVal(_budgetTotalRowIdx + 1, 2, '-');
                const _ovhFacRef = XLSX.utils.encode_cell({ r: _budgetTotalRowIdx + 1, c: 3 });
                if (wsBud[_ovhFacRef]) delete wsBud[_ovhFacRef];
                _setBudgetNum(_budgetTotalRowIdx + 2, 1, subTotalBudget || '-');
                _setBudgetVal(_budgetTotalRowIdx + 2, 2, subTotalCosto || '-');
                // SUB TOTAL Total Factura = blank
                const _subTotFacRef = XLSX.utils.encode_cell({ r: _budgetTotalRowIdx + 2, c: 3 });
                if (wsBud[_subTotFacRef]) delete wsBud[_subTotFacRef];
                // Retención (15%) — decimal, at +4 (after blank row at +3)
                const retBudget = +(subTotalBudget * 0.15).toFixed(2);
                const retCosto = subTotalCosto ? +(subTotalCosto * 0.15).toFixed(2) : '-';
                _setBudgetVal(_budgetTotalRowIdx + 4, 1, retBudget);
                _setBudgetVal(_budgetTotalRowIdx + 4, 2, retCosto);
                // TOTAL (net) — decimal in Budget, rounded in Total Factura, at +6 (after blank row at +5)
                const netBudget = +(subTotalBudget - retBudget).toFixed(2);
                const netCosto = subTotalCosto ? +(subTotalCosto - (typeof retCosto === 'number' ? retCosto : 0)).toFixed(2) : '-';
                _setBudgetVal(_budgetTotalRowIdx + 6, 1, netBudget);
                _setBudgetVal(_budgetTotalRowIdx + 6, 2, netCosto);
                _setBudgetVal(_budgetTotalRowIdx + 6, 3, Math.round(netBudget));
            }
        }
        console.log('[PATCH-BUDGET]', { cajaPivotTotal: _cajaPivotTotal, folioPivotTotal: _folioPivotTotal, imgRow: _budgetImgRowIdx, boxRow: _budgetBoxRowIdx });
    }

    // Patch Factura cost rows from Prod.Caja / Prod.Folios pivot totals.
    // Ensures Factura uses exactly the same source as the Prod.Caja and Prod.Folios dynamic tables.
    if ((_cajaPivotExento + _cajaPivotAfecto + _cajaPivotIva + _folioPivotExento + _folioPivotAfecto + _folioPivotIva) > 0) {
        const wsFacRep = wb.Sheets['Factura'];
        if (wsFacRep) {
            const _findRowByDesc = (desc) => {
                const target = String(desc || '').trim().toLowerCase().replace(/\s+/g, ' ');
                for (let r = 0; r < 220; r++) {
                    const ref = XLSX.utils.encode_cell({ r, c: 2 });
                    const v = wsFacRep[ref] ? String(wsFacRep[ref].v || '').trim().toLowerCase().replace(/\s+/g, ' ') : '';
                    if (v === target) return r;
                }
                return -1;
            };
            const _numFmtForFacturaCol = (c) => ([
                _FAC_LAYOUT.usdGross,
                _FAC_LAYOUT.usdRet,
                _FAC_LAYOUT.usdNet,
            ].includes(c) ? '#,##0.00' : '#,##0');
            const _setNum = (r, c, v) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                const s = wsFacRep[ref] ? wsFacRep[ref].s : undefined;
                const fmt = _numFmtForFacturaCol(c);
                const out = fmt === '#,##0.00'
                    ? Math.round((Number(v) || 0) * 100) / 100
                    : Math.round(v || 0);
                if (out === 0) {
                    wsFacRep[ref] = { v: '', t: 's' };
                } else {
                    wsFacRep[ref] = { v: out, t: 'n', z: fmt };
                }
                if (s) wsFacRep[ref].s = s;
            };
            const _getNum = (r, c) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                const cell = wsFacRep[ref];
                if (!cell) return 0;
                return typeof cell.v === 'number' ? cell.v : (parseFloat(String(cell.v || '').replace(/[^\d.\-]/g, '')) || 0);
            };
            const _setStr = (r, c, v) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                const s = wsFacRep[ref] ? wsFacRep[ref].s : undefined;
                wsFacRep[ref] = { v: String(v), t: 's' };
                if (s) wsFacRep[ref].s = s;
            };

            const rowImgAfecto = _findRowByDesc('Imágenes Afecto');
            const rowImgExento = _findRowByDesc('Imágenes Exento');
            const rowQuimio = _findRowByDesc('Quimioterapia');
            const rowCateter = _findRowByDesc('cateter');
            const imgAfectoValor = _cajaPivotAfecto + _cajaPivotIva;
            const quimioTotal = _folioPivotTotal;
            const quimioBruto = quimioTotal - _folioPivotExento;

            const _writeFacturaMetrics = (rowIdx, grossClp, exentoClp, afectoNetClp, mat) => {
                if (rowIdx < 0) return;
                const metrics = _buildFacturaDisplayMetrics({
                    grossClp,
                    exentoClp,
                    afectoNetClp,
                    mat,
                    retentionPct: _getFacturaRetentionPct(PAGO_SPONSOR_AUTH?.pdfMeta),
                });
                const displaySplit = _getFacturaDisplaySplit({ grossClp, exentoClp, afectoNetClp, mat });
                _setNum(rowIdx, _FAC_LAYOUT.usdGross, metrics.usdGross || 0);
                _setNum(rowIdx, _FAC_LAYOUT.usdRet, metrics.usdRet || 0);
                _setNum(rowIdx, _FAC_LAYOUT.usdNet, metrics.usdNet || 0);
                _setNum(rowIdx, _FAC_LAYOUT.clpGross, metrics.clpGross || 0);
                _setNum(rowIdx, _FAC_LAYOUT.clpRet, metrics.clpRet || 0);
                _setNum(rowIdx, _FAC_LAYOUT.clpNet, metrics.clpNet || 0);
                _setNum(rowIdx, _FAC_LAYOUT.exento, displaySplit.exento || 0);
                _setNum(rowIdx, _FAC_LAYOUT.afecto, displaySplit.afecto || 0);
                _setNum(rowIdx, _FAC_LAYOUT.rightExento, displaySplit.exento || 0);
                _setNum(rowIdx, _FAC_LAYOUT.rightAfecto, displaySplit.afecto || 0);
            };

            if (rowImgAfecto >= 0) _writeFacturaMetrics(rowImgAfecto, imgAfectoValor, 0, _cajaPivotAfecto, '02');
            if (rowImgExento >= 0) _writeFacturaMetrics(rowImgExento, _cajaPivotExento, _cajaPivotExento, 0, '02');
            if (rowQuimio >= 0) _writeFacturaMetrics(rowQuimio, quimioTotal, _folioPivotExento, _folioPivotAfecto, '00');
            if (rowCateter >= 0) _writeFacturaMetrics(rowCateter, 0, 0, 0, '00');

            const _facPatchStudy = _selectedPagoStudy || _selectedBudgetStudy || Object.keys(BUDGETS_BY_STUDY)[0] || '';
            const _facPatchMode = _getStudyFacturacionMode(_facPatchStudy);
            const _ivaFactorPatch = _facPatchMode === 'Neto' ? 1 : 1.19;
            const _wsBudRef = wb.Sheets['Budget'];
            const _readBudgetNum = (r, c) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                const cell = _wsBudRef && _wsBudRef[ref];
                if (!cell) return 0;
                if (typeof cell.v === 'number') return cell.v;
                const raw = String(cell.v || '').replace(/[^\d.\-]/g, '');
                return parseFloat(raw) || 0;
            };
            const _getBudgetLabelValue = (label, col) => {
                if (!_wsBudRef) return 0;
                const target = String(label || '').trim().toUpperCase();
                // Start searching from Budget summary section, skip P×Q table
                const startR = _budgetSummaryStartRow >= 0 ? _budgetSummaryStartRow : 0;
                for (let r = startR; r < startR + 40; r++) {
                    const ref = XLSX.utils.encode_cell({ r, c: 0 });
                    const v = _wsBudRef[ref] ? String(_wsBudRef[ref].v || '').trim().toUpperCase() : '';
                    if (v === target) return _readBudgetNum(r, col);
                }
                return 0;
            };
            const _applyFacturaValueByMaterialRow = (rowIdx, value) => {
                if (rowIdx < 0) return;
                const rounded = Math.round(value || 0);
                const matRef = XLSX.utils.encode_cell({ r: rowIdx, c: _FAC_LAYOUT.material });
                const mat = wsFacRep[matRef] ? String(wsFacRep[matRef].v || '').trim() : '';
                if (mat === '08') {
                    _writeFacturaMetrics(rowIdx, rounded, rounded, 0, mat);
                } else {
                    _writeFacturaMetrics(rowIdx, rounded, 0, Math.round(rounded / _ivaFactorPatch), mat);
                }
            };
            const _findRowByDescAndMat = (desc, matCode) => {
                const targetDesc = String(desc || '').trim().toUpperCase();
                const targetMat = String(matCode || '').trim();
                for (let r = 7; r < 220; r++) {
                    const descRef = XLSX.utils.encode_cell({ r, c: 2 });
                    const matRef = XLSX.utils.encode_cell({ r, c: _FAC_LAYOUT.material });
                    const curDesc = wsFacRep[descRef] ? String(wsFacRep[descRef].v || '').trim().toUpperCase() : '';
                    const curMat = wsFacRep[matRef] ? String(wsFacRep[matRef].v || '').trim() : '';
                    if (curDesc === targetDesc && curMat === targetMat) return r;
                }
                return -1;
            };

            const rowImgUtil = _findRowByDesc('Imágenes Utilidad Afecto');
            const rowLaboratorio = _findRowByDesc('Laboratorio');
            const rowCardiologia = _findRowByDesc('Cardiologia');
            const rowQuimioUtil = _findRowByDesc('Quimioterapia Utilidad Farmacia Utilidad');
            const rowFarmCost = _findRowByDesc('Pharmacy Cost / Fees / general (box) (CICLO)');
            const rowHonMed = _findRowByDesc('Honorarios Medicos');
            const rowHonCoord = _findRowByDesc('Honorarios Coordinacion');
            const rowIngresoProtAfecto = _findRowByDescAndMat('Ingreso paciente Protocolo', '07');
            const rowContingencySite = _findRowByDescAndMat('Contingency Allotment, Site', '96');
            const authTotalPatch = Math.round((PAGO_SPONSOR_AUTH?.items || []).reduce((s, it) => s + (it.totalAuth || 0), 0));

            const labCostoGross = Math.round(_getBudgetLabelValue('LAB', 2) || 0);
            const cardioCostoGross = Math.round(_getBudgetLabelValue('CARD', 2) || _getBudgetLabelValue('CARDIO', 2) || 0);
            if (rowLaboratorio >= 0) _writeFacturaMetrics(rowLaboratorio, labCostoGross, 0, Math.round(labCostoGross / _ivaFactorPatch), '02');
            if (rowCardiologia >= 0) _writeFacturaMetrics(rowCardiologia, cardioCostoGross, 0, Math.round(cardioCostoGross / _ivaFactorPatch), '02');

            _applyFacturaValueByMaterialRow(rowQuimioUtil, _getBudgetLabelValue('BOX', 1) * 1.2);
            _applyFacturaValueByMaterialRow(rowFarmCost, _getBudgetLabelValue('FARM', 1) * 1.2);
            _applyFacturaValueByMaterialRow(rowHonMed, _getBudgetLabelValue('DR', 1) * 1.2);
            _applyFacturaValueByMaterialRow(rowHonCoord, _getBudgetLabelValue('COORD', 1) * 1.2);
            _applyFacturaValueByMaterialRow(
                rowImgUtil,
                (_getBudgetLabelValue('IMG', 1) * 1.2) - _getBudgetLabelValue('IMG', 2) + _getBudgetLabelValue('Site Costs', 1)
            );

            // --- Recompute TOTAL INGRESOS and ALL derived sections ---
            const rowTotIng = _findRowByDesc('TOTAL INGRESOS');
            if (rowTotIng >= 0) {
                if (rowContingencySite >= 0) _applyFacturaValueByMaterialRow(rowContingencySite, 0);

                // Re-read all template rows using the grouped layout
                let newUsdGross = 0, newUsdRet = 0, newUsdNet = 0;
                let newClpGross = 0, newClpRet = 0, newClpNet = 0, newExento = 0, newAfecto = 0;
                const matBuckets = {};
                for (let r = 9; r < rowTotIng; r++) {
                    const usdGross = _getNum(r, _FAC_LAYOUT.usdGross);
                    const usdRet = _getNum(r, _FAC_LAYOUT.usdRet);
                    const usdNet = _getNum(r, _FAC_LAYOUT.usdNet);
                    const clpGross = _getNum(r, _FAC_LAYOUT.clpGross);
                    const clpRet = _getNum(r, _FAC_LAYOUT.clpRet);
                    const clpNet = _getNum(r, _FAC_LAYOUT.clpNet);
                    const ex = _getNum(r, _FAC_LAYOUT.exento);
                    const matRef = XLSX.utils.encode_cell({ r, c: _FAC_LAYOUT.material });
                    const mat = wsFacRep[matRef] ? String(wsFacRep[matRef].v || '') : '';
                    const afDisplay = _getNum(r, _FAC_LAYOUT.afecto);
                    const afDef = (mat === '02' || mat === '00') ? Math.round(afDisplay / _ivaFactorPatch) : afDisplay;
                    newUsdGross += usdGross; newUsdRet += usdRet; newUsdNet += usdNet;
                    newClpGross += clpGross; newClpRet += clpRet; newClpNet += clpNet;
                    newExento += ex; newAfecto += afDef;
                    if (!matBuckets[mat]) matBuckets[mat] = { gross: 0, ex: 0, afecto: 0 };
                    matBuckets[mat].gross += clpGross;
                    matBuckets[mat].ex += ex;
                    matBuckets[mat].afecto += afDef;
                }

                const contingencyResidual = authTotalPatch - Math.round(newClpGross);
                if (contingencyResidual !== 0 && rowQuimioUtil >= 0) {
                    _applyFacturaValueByMaterialRow(rowQuimioUtil, _getNum(rowQuimioUtil, _FAC_LAYOUT.clpGross) + contingencyResidual);
                    newUsdGross = 0; newUsdRet = 0; newUsdNet = 0;
                    newClpGross = 0; newClpRet = 0; newClpNet = 0; newExento = 0; newAfecto = 0;
                    for (let r = 9; r < rowTotIng; r++) {
                        newUsdGross += _getNum(r, _FAC_LAYOUT.usdGross);
                        newUsdRet += _getNum(r, _FAC_LAYOUT.usdRet);
                        newUsdNet += _getNum(r, _FAC_LAYOUT.usdNet);
                        newClpGross += _getNum(r, _FAC_LAYOUT.clpGross);
                        newClpRet += _getNum(r, _FAC_LAYOUT.clpRet);
                        newClpNet += _getNum(r, _FAC_LAYOUT.clpNet);
                        newExento += _getNum(r, _FAC_LAYOUT.exento);
                        const matRef = XLSX.utils.encode_cell({ r, c: _FAC_LAYOUT.material });
                        const mat = wsFacRep[matRef] ? String(wsFacRep[matRef].v || '') : '';
                        const afDisplay = _getNum(r, _FAC_LAYOUT.afecto);
                        newAfecto += (mat === '02' || mat === '00') ? Math.round(afDisplay / _ivaFactorPatch) : afDisplay;
                    }
                }

                // Overwrite TOTAL INGRESOS row
                _setNum(rowTotIng, _FAC_LAYOUT.usdGross, newUsdGross);
                _setNum(rowTotIng, _FAC_LAYOUT.usdRet, newUsdRet);
                _setNum(rowTotIng, _FAC_LAYOUT.usdNet, newUsdNet);
                _setNum(rowTotIng, _FAC_LAYOUT.clpGross, newClpGross);
                _setNum(rowTotIng, _FAC_LAYOUT.clpRet, newClpRet);
                _setNum(rowTotIng, _FAC_LAYOUT.clpNet, newClpNet);
                _setNum(rowTotIng, _FAC_LAYOUT.exento, newExento);
                _setNum(rowTotIng, _FAC_LAYOUT.afecto, newAfecto);
                _setNum(rowTotIng, _FAC_LAYOUT.rightExento, newExento);
                _setNum(rowTotIng, _FAC_LAYOUT.rightAfecto, newAfecto);

                const secondGrossTotal = Math.round(newExento + newAfecto + Math.round(newAfecto * 0.19));
                const secondResidual = Math.round(newClpGross) - secondGrossTotal;
                if (secondResidual !== 0 && rowIngresoProtAfecto >= 0) {
                    const patchedIngresoProtAfecto = _getNum(rowIngresoProtAfecto, _FAC_LAYOUT.afecto) + secondResidual;
                    _setNum(rowIngresoProtAfecto, _FAC_LAYOUT.afecto, patchedIngresoProtAfecto);
                    newAfecto += secondResidual;
                    _setNum(rowTotIng, _FAC_LAYOUT.afecto, newAfecto);
                }

                // Proporcionalidad (rowTotIng + 5..+8)
                const propExento = Math.round(newExento);
                const propAfecto = Math.round(newAfecto);
                const propIVA = Math.round(propAfecto * 0.19);
                const propTotal = propExento + propAfecto + propIVA;
                const propDiff = Math.round(newClpGross) - propTotal;
                const adjIVA = propIVA + propDiff;
                _setNum(rowTotIng + 5, _FAC_LAYOUT.usdGross, _roundUsd(propExento));
                _setNum(rowTotIng + 5, _FAC_LAYOUT.clpGross, propExento);
                _setNum(rowTotIng + 6, _FAC_LAYOUT.usdGross, _roundUsd(propAfecto));
                _setNum(rowTotIng + 6, _FAC_LAYOUT.clpGross, propAfecto);
                _setNum(rowTotIng + 7, _FAC_LAYOUT.usdGross, _roundUsd(adjIVA));
                _setNum(rowTotIng + 7, _FAC_LAYOUT.clpGross, adjIVA);
                _setNum(rowTotIng + 8, _FAC_LAYOUT.usdGross, _roundUsd(newClpGross));
                _setNum(rowTotIng + 8, _FAC_LAYOUT.clpGross, Math.round(newClpGross));

                // Glosa (rowTotIng + 10 base; "Non visit" at +16, "TOTAL" at +18)
                const glosaBase = rowTotIng + 10;
                const fmtCLP = Math.round(newClpGross).toLocaleString('es-CL');
                _setStr(glosaBase + 6, _FAC_LAYOUT.clpGross, '$ ' + fmtCLP);
                _setStr(glosaBase + 8, _FAC_LAYOUT.clpGross, '$ ' + fmtCLP);

                // Resumen Items (right side, rightBase = rowTotIng + 4)
                const rb = rowTotIng + 4;
                const m02 = matBuckets['02'] || { gross: 0, ex: 0, afecto: 0 };
                const m00 = matBuckets['00'] || { gross: 0, ex: 0, afecto: 0 };
                const afCartas2 = Math.round(m02.afecto);
                const exCartas2 = Math.round(m02.ex);
                const folios2 = Math.round(m00.ex + m00.afecto);
                _setNum(rb + 2, _FAC_SUMMARY_LAYOUT.amount, afCartas2);
                _setNum(rb + 3, _FAC_SUMMARY_LAYOUT.amount, exCartas2);
                _setNum(rb + 4, _FAC_SUMMARY_LAYOUT.amount, folios2);
                _setNum(rb + 5, _FAC_SUMMARY_LAYOUT.amount, afCartas2 + exCartas2 + folios2);

                const rowTransp = _findRowByDesc('Transporte');
                const rowOver = _findRowByDesc('Overhead');
                const honMed2 = rowHonMed >= 0 ? _getNum(rowHonMed, _FAC_LAYOUT.clpGross) : _getNum(rb + 7, _FAC_SUMMARY_LAYOUT.amount);
                const honCoord2 = rowHonCoord >= 0 ? _getNum(rowHonCoord, _FAC_LAYOUT.clpGross) : _getNum(rb + 8, _FAC_SUMMARY_LAYOUT.amount);
                const transp2 = rowTransp >= 0 ? _getNum(rowTransp, _FAC_LAYOUT.clpGross) : _getNum(rb + 9, _FAC_SUMMARY_LAYOUT.amount);
                const subtotalHonor2 = honMed2 + honCoord2 + transp2;
                _setNum(rb + 7, _FAC_SUMMARY_LAYOUT.amount, honMed2);
                _setNum(rb + 8, _FAC_SUMMARY_LAYOUT.amount, honCoord2);
                _setNum(rb + 9, _FAC_SUMMARY_LAYOUT.amount, transp2);
                _setNum(rb + 10, _FAC_SUMMARY_LAYOUT.amount, subtotalHonor2);

                const over2 = rowOver >= 0 ? _getNum(rowOver, _FAC_LAYOUT.afecto) : _getNum(rb + 12, _FAC_SUMMARY_LAYOUT.amount);
                const ingProt2 =
                    (rowQuimioUtil >= 0 ? _getNum(rowQuimioUtil, _FAC_LAYOUT.afecto) : 0) +
                    (rowFarmCost >= 0 ? _getNum(rowFarmCost, _FAC_LAYOUT.afecto) : 0) +
                    (rowIngresoProtAfecto >= 0 ? _getNum(rowIngresoProtAfecto, _FAC_LAYOUT.afecto) : 0);
                const otrosIng2 = rowImgUtil >= 0 ? _getNum(rowImgUtil, _FAC_LAYOUT.afecto) : _getNum(rb + 14, _FAC_SUMMARY_LAYOUT.amount);
                const subtotalOver2 = over2 + ingProt2 + otrosIng2;
                _setNum(rb + 12, _FAC_SUMMARY_LAYOUT.amount, over2);
                _setNum(rb + 13, _FAC_SUMMARY_LAYOUT.amount, ingProt2);
                _setNum(rb + 14, _FAC_SUMMARY_LAYOUT.amount, otrosIng2);
                _setNum(rb + 15, _FAC_SUMMARY_LAYOUT.amount, subtotalOver2);

                // Fuera de ciclo (read existing)
                const fueraCiclo2 = _getNum(rb + 17, _FAC_SUMMARY_LAYOUT.amount);

                // Total Neto
                const totalNeto2 = (afCartas2 + exCartas2) + folios2 + subtotalHonor2 + subtotalOver2 + fueraCiclo2;
                _setNum(rb + 20, _FAC_SUMMARY_LAYOUT.amount, totalNeto2);

                // Monto Exento / Afecto / IVA / Monto Factura
                _setNum(rb + 21, _FAC_SUMMARY_LAYOUT.amount, propExento);
                _setNum(rb + 22, _FAC_SUMMARY_LAYOUT.amount, propAfecto);
                _setNum(rb + 23, _FAC_SUMMARY_LAYOUT.amount, adjIVA);
                _setNum(rb + 24, _FAC_SUMMARY_LAYOUT.amount, Math.round(newClpGross));

                // Update shared variables for downstream reuse
                _sharedPropExento = propExento;
                _sharedPropAfecto = propAfecto;
                _sharedAdjIVA = adjIVA;
                _sharedColDSum = Math.round(newClpGross);
                _sharedImgExento = _cajaPivotExento;
                _sharedImgAfecto = _cajaPivotAfecto;
                _sharedFolioExento = _folioPivotExento;
                _sharedFolioAfecto = _folioPivotAfecto;
                _sharedAfCartas = afCartas2;
                _sharedExCartas = exCartas2;
                _sharedFoliosPorCobrar = folios2;
                _sharedSubtotalCartas = afCartas2 + exCartas2 + folios2;
                _sharedHonMed = honMed2;
                _sharedHonCoord = honCoord2;
                _sharedTransp = transp2;
                _sharedSubtotalHonor = subtotalHonor2;
                _sharedOver = over2;
                _sharedIngProt = ingProt2;
                _sharedOtrosIng = otrosIng2;
                _sharedSubtotalOver = subtotalOver2;
                _sharedFueraCiclo = fueraCiclo2;
                _sharedTotalNeto = totalNeto2;

                console.log('[PATCH-FAC] TOTAL INGRESOS:', Math.round(newClpGross),
                    'Exento:', Math.round(newExento), 'Afecto:', Math.round(newAfecto),
                    'imgPivotTotal:', _cajaPivotTotal, 'foliosPorCobrar:', folios2, 'totalNeto:', totalNeto2);
            }
        }
    }

    // Patch Resumen Items sheet with corrected values (same source as Factura patch)
    {
        const wsRI = wb.Sheets['Resumen Items'];
        if (wsRI) {
            const _riSet = (r, c, v) => {
                const ref = XLSX.utils.encode_cell({ r, c });
                const s = wsRI[ref] ? wsRI[ref].s : undefined;
                wsRI[ref] = { v: Math.round(v || 0), t: 'n', z: '#,##0' };
                if (s) wsRI[ref].s = s;
            };
            _riSet(2, 3, _sharedAfCartas);
            _riSet(3, 3, _sharedExCartas);
            _riSet(4, 3, _sharedFoliosPorCobrar);
            _riSet(5, 3, _sharedSubtotalCartas);
            _riSet(7, 3, _sharedHonMed);
            _riSet(8, 3, _sharedHonCoord);
            _riSet(9, 3, _sharedTransp);
            _riSet(10, 3, _sharedSubtotalHonor);
            _riSet(12, 3, _sharedOver);
            _riSet(13, 3, _sharedIngProt);
            _riSet(14, 3, _sharedOtrosIng);
            _riSet(15, 3, _sharedSubtotalOver);
            _riSet(17, 3, _sharedFueraCiclo);
            _riSet(18, 3, _sharedFueraCiclo);
            _riSet(20, 3, _sharedTotalNeto);
            _riSet(21, 3, _sharedPropExento);
            _riSet(22, 3, _sharedPropAfecto);
            _riSet(23, 3, _sharedAdjIVA);
            _riSet(24, 3, _sharedColDSum);
            console.log('[PATCH-RI] totalNeto:', _sharedTotalNeto, 'montoFactura:', _sharedColDSum);
        }
    }

    // ----- 8. FACTURACIÓN (template con glosa, transacciones, pedido) -----
    {
        // Detect protocol from auth
        let facProtocol = '';
        if (PAGO_SPONSOR_AUTH?.rawHeaders?.length && PAGO_SPONSOR_AUTH.rawRows?.length) {
            const sIdx = PAGO_SPONSOR_AUTH.rawHeaders.findIndex(h => /study\s*name|estudio|protocolo/i.test(h));
            if (sIdx >= 0) facProtocol = String(PAGO_SPONSOR_AUTH.rawRows[0][sIdx] || '').trim();
        }
        if (!facProtocol && _contract) facProtocol = _contract.protocol || '';

        // Unique PEDIDO_SAP from filtered Prod.Caja + Prod.Folio (only Pendiente rows)
        let facTransactions = [...new Set([..._filteredPedidosCaja, ..._filteredPedidosFolio])];

        // Identify which transactions come from extra (manually added) orders
        const _extraTxnSet = new Set();
        _extraCajaRows.forEach(r => {
            const v = _cleanNum(r[transaccionKey]);
            if (v) _extraTxnSet.add(v.replace(/A$/i, '') + 'A');
        });
        _extraFolioRows.forEach(r => {
            const v = _cleanNum(r[folioKey]);
            if (v) _extraTxnSet.add(v.replace(/A$/i, '') + 'A');
        });

        // Pedido Protocolo (ORDEN CO) — unique, take first non-empty (only with production)
        let facPedido = '';
        if (hasProductionItems) {
            const facPedidos = [...new Set(
                siciRows.map(r => String(r[ordenCoKey] || '').trim()).filter(Boolean)
            )];
            facPedido = facPedidos[0] || '';
        }

        // PI Name & Atencion from PATIENTS
        const facPats = facProtocol
            ? PATIENTS.filter(p => studyMatchesProtocolo(facProtocol, p.protocolo))
            : [];
        const facPI = facPats.length ? (facPats[0].medico || '') : '';
        const facAtencion = facPats.length ? (facPats[0].coordinador || '') : '';

        // Auth total — convert to CLP using daily exchange rate
        const facTotalUsd = (PAGO_SPONSOR_AUTH?.items || []).reduce((s, it) => s + (it.totalAuth || 0), 0);
        const facTotal = _convertPagoSponsorAmountToClp(facTotalUsd);
        const facPdfMeta = PAGO_SPONSOR_AUTH?.pdfMeta || null;
        const facGlosaSubtotalUsd = facPdfMeta?.subtotal > 0
            ? Number(facPdfMeta.subtotal)
            : Number(Math.abs(facTotalUsd) || 0);

        // Item description: "Non visit" if all items are non-prod, else "Visitas"
        const facItemDesc = hasProductionItems ? 'Visitas' : 'Non visit';

        // Retención & net amounts
        const facRetAmt = Math.round(Math.abs(facTotal) * 0.15);
        const facNetAmt = Math.round(Math.abs(facTotal) - facRetAmt);
        const facRetAmtUsd = facPdfMeta?.retencionesAmount > 0
            ? Number(facPdfMeta.retencionesAmount)
            : +((facPdfMeta?.retencionesPct > 0 ? facPdfMeta.retencionesPct : 15) * facGlosaSubtotalUsd / 100).toFixed(2);
        const facNetAmtUsd = facPdfMeta?.totalFactura > 0
            ? Number(facPdfMeta.totalFactura)
            : +(facGlosaSubtotalUsd - facRetAmtUsd).toFixed(2);
        const facturaHeader = _getFacturaHeaderOverride(facProtocol, 1);

        // Build AOA — columns: A(0) B(1) C(2) D(3) E(4) F(5) G(6)
        // GLOSA layout: 12 rows (0-11)
        const facNumRows = Math.max(facTransactions.length + 1, 12);
        const facAoa = [];
        for (let i = 0; i < facNumRows; i++) facAoa.push(['', '', '', '', '', '', '']);

        // Row 0: Headers for left columns
        facAoa[0][1] = 'TRANSACCIONES';
        facAoa[0][3] = 'PEDIDO\nPROTOCOLO';

        // Column B: transaction codes (starting row 1)
        facTransactions.forEach((txn, i) => { facAoa[i + 1][1] = txn; });

        // Column D: pedido value (row 3 = aligned with 3rd transaction)
        if (facPedido) facAoa[3][3] = isNaN(facPedido) ? facPedido : Number(facPedido);

        // ── GLOSA EN FACTURA (F-G) — Professional layout ──
        // Row 0:  Header band
        facAoa[0][5] = 'GLOSA EN FACTURA';
        // Row 1:  Subtitle
        facAoa[1][5] = facturaHeader.glosaSubtitle;
        // Row 2:  (spacer)
        // Row 3-6: Detail fields
        facAoa[3][5] = 'Protocolo:';              facAoa[3][6] = facProtocol;
        facAoa[4][5] = 'Investigador Principal:';  facAoa[4][6] = facPI;
        facAoa[5][5] = 'Coordinación:';            facAoa[5][6] = facAtencion;
        facAoa[6][5] = 'Concepto:';                facAoa[6][6] = facItemDesc;
        // Row 7:  (spacer)
        // Row 8:  Total
        facAoa[8][5] = 'Total';                    facAoa[8][6] = facGlosaSubtotalUsd;
        // Row 9:  Retención
        facAoa[9][5] = 'Retención 15%';            facAoa[9][6] = facRetAmtUsd;
        // Row 10: (spacer / line)
        // Row 11: Total Factura
        facAoa[11][5] = 'Total Factura';           facAoa[11][6] = facNetAmtUsd;

        const wsFac = XLSX.utils.aoa_to_sheet(facAoa);

        // Column widths
        wsFac['!cols'] = [
            { wch: 4 },   // A
            { wch: 18 },  // B - TRANSACCIONES
            { wch: 4 },   // C
            { wch: 16 },  // D - PEDIDO
            { wch: 4 },   // E
            { wch: 30 },  // F - GLOSA labels
            { wch: 26 },  // G - GLOSA values
        ];

        // Merge cells for GLOSA
        wsFac['!merges'] = [
            { s: { r: 0, c: 5 }, e: { r: 0, c: 6 } },   // Header band
            { s: { r: 1, c: 5 }, e: { r: 1, c: 6 } },   // Subtitle
        ];

        // Row heights
        wsFac['!rows'] = [];
        wsFac['!rows'][0] = { hpt: 24 };   // Header taller
        wsFac['!rows'][11] = { hpt: 22 };  // Total row taller

        // ── Professional Styling ──
        try {
            const NAVY   = '1E3A5F';
            const SLATE  = '475569';
            const LGRAY  = 'F1F5F9';
            const WHITE  = 'FFFFFF';
            const RED    = 'B91C1C';
            const MGRAY  = 'CBD5E1';
            const thinBorder = { style: 'thin', color: { rgb: MGRAY } };

            // --- Left column headers (B0, D0) ---
            const leftHdrStyle = {
                font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: WHITE } },
                fill: { fgColor: { rgb: NAVY } },
                alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            };
            const b0 = XLSX.utils.encode_cell({ r: 0, c: 1 });
            if (wsFac[b0]) wsFac[b0].s = leftHdrStyle;
            const d0 = XLSX.utils.encode_cell({ r: 0, c: 3 });
            if (wsFac[d0]) wsFac[d0].s = leftHdrStyle;

            // Pedido value (D3) — cyan highlight
            const pedidoStyle = { font: { bold: true, sz: 18 }, fill: { fgColor: { rgb: '00FFFF' } }, alignment: { horizontal: 'center', vertical: 'center' } };
            const d3 = XLSX.utils.encode_cell({ r: 3, c: 3 });
            if (wsFac[d3]) wsFac[d3].s = pedidoStyle;

            // --- GLOSA Row 0: Header band (navy) ---
            const glosaHdr = {
                font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: WHITE } },
                fill: { fgColor: { rgb: NAVY } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: { bottom: { style: 'thin', color: { rgb: NAVY } } },
            };
            const f0 = XLSX.utils.encode_cell({ r: 0, c: 5 });
            if (wsFac[f0]) wsFac[f0].s = glosaHdr;

            // --- GLOSA Row 1: Subtitle (light gray bg) ---
            const subtitleStyle = {
                font: { name: 'Calibri', sz: 9, bold: false, italic: true, color: { rgb: SLATE } },
                fill: { fgColor: { rgb: LGRAY } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: { bottom: thinBorder },
            };
            const f1 = XLSX.utils.encode_cell({ r: 1, c: 5 });
            if (wsFac[f1]) wsFac[f1].s = subtitleStyle;

            // --- GLOSA Rows 3-6: Detail labels + values ---
            const labelStyle = {
                font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: SLATE } },
                alignment: { horizontal: 'right', vertical: 'center' },
            };
            const valueStyle = {
                font: { name: 'Calibri', sz: 10, bold: false, color: { rgb: '1A1A2E' } },
                alignment: { horizontal: 'left', vertical: 'center' },
            };
            [3, 4, 5, 6].forEach(row => {
                const fRef = XLSX.utils.encode_cell({ r: row, c: 5 });
                const gRef = XLSX.utils.encode_cell({ r: row, c: 6 });
                if (wsFac[fRef]) wsFac[fRef].s = { ...labelStyle, fill: row % 2 === 1 ? { fgColor: { rgb: LGRAY } } : undefined };
                if (wsFac[gRef]) wsFac[gRef].s = { ...valueStyle, fill: row % 2 === 1 ? { fgColor: { rgb: LGRAY } } : undefined };
            });

            _applyProfessionalInvoiceSummary(wsFac, [
                { rowIdx: 8, labelCol: 5, valueCol: 6, kind: 'total' },
                { rowIdx: 9, labelCol: 5, valueCol: 6, kind: 'retention' },
                { rowIdx: 11, labelCol: 5, valueCol: 6, kind: 'invoice-total' },
            ]);

            // --- Outer border for GLOSA box (F-G, rows 0-11) ---
            for (let r = 0; r <= 11; r++) {
                for (let c = 5; c <= 6; c++) {
                    const ref = XLSX.utils.encode_cell({ r, c });
                    if (!wsFac[ref]) wsFac[ref] = { v: '', t: 's' };
                    const existing = wsFac[ref].s || {};
                    const existingBorder = existing.border || {};
                    wsFac[ref].s = Object.assign({}, existing, {
                        border: Object.assign({}, existingBorder, {
                            left:   c === 5 ? { style: 'thin', color: { rgb: NAVY } } : existingBorder.left,
                            right:  c === 6 ? { style: 'thin', color: { rgb: NAVY } } : existingBorder.right,
                            top:    r === 0 ? { style: 'thin', color: { rgb: NAVY } } : existingBorder.top,
                            bottom: r === 11 ? { style: 'thin', color: { rgb: NAVY } } : existingBorder.bottom,
                        })
                    });
                }
            }

            // Highlight extra (additional) transactions in orange
            const _orangeTxn = { font: { bold: true, color: { rgb: 'ED7D31' } }, fill: { fgColor: { rgb: 'FCE4D6' } } };
            facTransactions.forEach((txn, i) => {
                if (_extraTxnSet.has(txn)) {
                    const ref = XLSX.utils.encode_cell({ r: i + 1, c: 1 });
                    if (wsFac[ref]) wsFac[ref].s = _orangeTxn;
                }
            });
        } catch(e) { console.warn('Facturación styling error:', e); }

        XLSX.utils.book_append_sheet(wb, wsFac, 'Facturación');
    }

    // ----- 9. SAP (filtrado por PEDIDO_SAP de Prod.Caja + Prod.Folio) -----
    {
        let wsSap;
        if (SAP_ALL_ROWS && SAP_ALL_ROWS.length) {
            // Build set of actual PEDIDO_SAP values from Prod.Caja + Prod.Folio
            const _sapPedidosSet = new Set([..._sapPedidosCaja, ..._sapPedidosFolio]);

            // Detect the "Pedido de cliente" column name (matches common aliases)
            const SAP_ORDER_RX = /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido|n[uú]mero\s*pedido|order|orden/i;
            const sapAllHeaders = Object.keys(SAP_ALL_ROWS[0]);
            const sapOrderCol = sapAllHeaders.find(h => SAP_ORDER_RX.test(h)) || '';

            // Filter rows — only show SAP rows matching PEDIDO_SAP from Prod sheets (empty if no matches)
            const sapFiltered = (_sapPedidosSet.size > 0 && sapOrderCol)
                ? SAP_ALL_ROWS.filter(row => _sapPedidosSet.has(_cleanNum(row[sapOrderCol])))
                : [];

            const sapHeaders = sapAllHeaders;
            const sapAoa = [sapHeaders];
            sapFiltered.forEach(row => {
                sapAoa.push(sapHeaders.map(h => row[h] != null ? row[h] : ''));
            });
            wsSap = XLSX.utils.aoa_to_sheet(sapAoa);
            wsSap['!cols'] = sapHeaders.map(h => ({ wch: Math.max(h.length, 12) }));
            for (let c = 0; c < sapHeaders.length; c++) {
                const ref = XLSX.utils.encode_cell({ r: 0, c });
                if (wsSap[ref]) {
                    wsSap[ref].s = {
                        font: { bold: true, color: { rgb: 'FFFFFF' } },
                        fill: { fgColor: { rgb: '4472C4' } },
                        alignment: { horizontal: 'center' }
                    };
                }
            }
        } else {
            wsSap = XLSX.utils.aoa_to_sheet([[]]);
        }
        XLSX.utils.book_append_sheet(wb, wsSap, 'SAP');
    }

    // ----- 10. PACIENTES (solo del protocolo asociado a la autorización) -----
    {
        // Detect protocol from auth raw data (Study Name column) or contract
        let authProtocol = '';
        if (PAGO_SPONSOR_AUTH && PAGO_SPONSOR_AUTH.rawHeaders && PAGO_SPONSOR_AUTH.rawRows?.length) {
            const studyIdx = PAGO_SPONSOR_AUTH.rawHeaders.findIndex(h => /study\s*name|estudio|protocolo/i.test(h));
            if (studyIdx >= 0) {
                authProtocol = String(PAGO_SPONSOR_AUTH.rawRows[0][studyIdx] || '').trim();
            }
        }
        if (!authProtocol && _contract) {
            authProtocol = _contract.protocol || '';
        }

        // Filter PATIENTS to only this protocol
        const studyPats = authProtocol
            ? PATIENTS.filter(p => studyMatchesProtocolo(authProtocol, p.protocolo))
            : PATIENTS;

        if (studyPats.length) {
            const pacHeaders = ['RUT','Paciente','Protocolo','Coordinador','Medico','Estado','N Screening','N Randomizacion','Fecha CI','Via Admin','Ficha SICI'];
            const aoa = [pacHeaders];
            studyPats.forEach(p => {
                aoa.push([
                    p.rut || '',
                    p.nombre || '',
                    p.protocolo || '',
                    p.coordinador || '',
                    p.medico || '',
                    p.estado || '',
                    p.screening || '',
                    p.randomizacion || '',
                    p.fechaCI || '',
                    p.viaAdmin || '',
                    p.ficha || p.fichaSICI || ''
                ]);
            });
            const ws = XLSX.utils.aoa_to_sheet(aoa);
            ws['!cols'] = pacHeaders.map((h, i) => {
                let maxLen = h.length;
                for (let r = 1; r < aoa.length; r++) { const l = String(aoa[r][i] || '').length; if (l > maxLen) maxLen = l; }
                return { wch: Math.min(Math.max(maxLen + 2, 10), 45) };
            });
            _applyBasicStyle(ws, []);
            XLSX.utils.book_append_sheet(wb, ws, 'Pacientes');
        } else {
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[]]), 'Pacientes');
        }
    }

    // ----- 11. CUADRATURA (Producción por Transacción/Folio + Comparación SAP) -----
    // Separate CAJA and FOLIO sections, include extras (check-passing only), orange PEDIDO_SAP for extras
    {
        const _pk = name => allKeys.find(k => k.trim().toUpperCase() === name.toUpperCase()) || name;
        const pedidoSapCol = _pk('PEDIDO_SAP');
        const valCols = ['EXENTO','AFECTO','NETO','IVA','TOTAL'];

        // Build SAP lookup map: pedido → {estado, neto, solicitante}
        const sapLookup = new Map();
        if (SAP_ALL_ROWS && SAP_ALL_ROWS.length) {
            const sh = Object.keys(SAP_ALL_ROWS[0]);
            const sOrderCol      = sh.find(h => /pedido\s*de\s*cliente|pedido\s*cliente|pedido\s*sap|n[ro°]?\s*pedido/i.test(h)) || '';
            const sNetoCol       = sh.find(h => /valor.?neto|net.?value/i.test(h)) || '';
            const sEstadoCol     = sh.find(h => /estado.?global/i.test(h)) || '';
            const sSolicitaCol   = sh.find(h => /solicitante/i.test(h)) || '';
            SAP_ALL_ROWS.forEach(row => {
                const ped = String(row[sOrderCol] || '').trim();
                if (!ped || sapLookup.has(ped)) return;
                const rawN = String(row[sNetoCol] || '').replace(/[^\d.\-]/g, '');
                sapLookup.set(ped, {
                    estado:      String(row[sEstadoCol]   || '').trim(),
                    neto:        parseFloat(rawN) || 0,
                    solicitante: String(row[sSolicitaCol] || '').trim()
                });
            });
        }

        const _normCuadSapState = (value) => String(value || '')
            .trim()
            .toUpperCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

        const _isCuadPendingOrNoSap = (entry) => {
            // 1. If we have SAP file data for this pedido, use it as the source of truth
            if (entry.pedido) {
                const sap = sapLookup.get(entry.pedido);
                if (sap && sap.estado) {
                    const sapState = _normCuadSapState(sap.estado);
                    return sapState === 'PENDIENTE' || sapState === 'NO_SAP' || sapState === 'NO SAP';
                }
            }
            // 2. Fallback to SICI statuses
            const rowStates = entry.statuses || new Set();
            for (const state of rowStates) {
                const normState = _normCuadSapState(state);
                if (normState === 'PENDIENTE' || normState === 'NO_SAP' || normState === 'NO SAP') return true;
            }
            return false;
        };

        // Helper: build cuadratura entries from rows, grouped by id, tracking extras
        function _buildCuadEntries(rows, extraRows, idKeyFn) {
            const group = new Map();
            const extraPedidos = new Set();
            rows.forEach(r => {
                const id = idKeyFn(r);
                const pedido = String(r[pedidoSapCol] || '').trim();
                if (!group.has(id)) group.set(id, { id, pedido, EXENTO:0,AFECTO:0,NETO:0,IVA:0,TOTAL:0, statuses: new Set() });
                const g = group.get(id);
                if (!g.pedido && pedido) g.pedido = pedido;
                const statusSap = String(r[_prodStatusSapKey] || '').trim();
                if (statusSap) g.statuses.add(statusSap);
                valCols.forEach(col => {
                    const raw = String(r[_pk(col)] != null ? r[_pk(col)] : '').replace(/[^\d.\-]/g, '');
                    g[col] += parseFloat(raw) || 0;
                });
            });
            extraRows.forEach(r => {
                const id = idKeyFn(r);
                const pedido = String(r[pedidoSapCol] || '').trim();
                if (pedido) extraPedidos.add(pedido);
                if (!group.has(id)) group.set(id, { id, pedido, EXENTO:0,AFECTO:0,NETO:0,IVA:0,TOTAL:0, isExtra: true, statuses: new Set() });
                const g = group.get(id);
                if (!g.pedido && pedido) g.pedido = pedido;
                if (!g.isExtra) g.isExtra = true;
                const statusSap = String(r[_prodStatusSapKey] || '').trim();
                if (statusSap) g.statuses.add(statusSap);
                valCols.forEach(col => {
                    const raw = String(r[_pk(col)] != null ? r[_pk(col)] : '').replace(/[^\d.\-]/g, '');
                    g[col] += parseFloat(raw) || 0;
                });
            });
            return {
                entries: Array.from(group.values()).filter(_isCuadPendingOrNoSap),
                extraPedidos
            };
        }

        // Build CAJA entries
        const { entries: cajaEntries, extraPedidos: cajaExtraPeds } = _buildCuadEntries(
            _cuadCajaRows, _extraCajaRows,
            r => String(r[transaccionKey] || '').trim()
        );
        // Build FOLIO entries
        const { entries: folioEntries, extraPedidos: folioExtraPeds } = _buildCuadEntries(
            _cuadFolioRows, _extraFolioRows,
            r => String(r[folioKey] || '').trim()
        );

        // Table headers
        const t1Hdr = ['ORIGEN', 'TRANSACCION / FOLIO', 'EXENTO', 'AFECTO', 'NETO', 'IVA', 'TOTAL'];
        const t2Hdr = ['PEDIDO_SAP', 'NETO_SICI', 'VALOR_NETO_SAP', 'DIFERENCIA', 'ESTADO_SAP', 'SOLICITANTE'];
        const T2_START = t1Hdr.length + 2;
        const totalCols = T2_START + t2Hdr.length;

        // Helper: build section AOA rows (returns array of row arrays + extra pedido positions)
        function _buildSectionAoa(entries, origenLabel, extraPeds) {
            const rows = [];
            const extraPedPositions = []; // { r: rowIndex (relative to section data start), c: T2_START }
            entries.forEach((e, ri) => {
                const sap = sapLookup.get(e.pedido) || { estado: '', neto: 0, solicitante: '' };
                const diff = e.NETO - sap.neto;
                rows.push([
                    origenLabel, e.id, e.EXENTO, e.AFECTO, e.NETO, e.IVA, e.TOTAL,
                    '', '',
                    e.pedido, e.NETO, sap.neto, diff, sap.estado, sap.solicitante
                ]);
                if (e.isExtra || extraPeds.has(e.pedido)) {
                    extraPedPositions.push(ri);
                }
            });
            // Totals
            const tot = new Array(totalCols).fill('');
            tot[0] = 'TOTAL';
            valCols.forEach((col, ci) => { tot[2 + ci] = entries.reduce((s, e) => s + e[col], 0); });
            tot[T2_START + 1] = entries.reduce((s, e) => s + e.NETO, 0);
            tot[T2_START + 2] = entries.reduce((s, e) => s + (sapLookup.get(e.pedido)?.neto || 0), 0);
            tot[T2_START + 3] = tot[T2_START + 1] - tot[T2_START + 2];
            return { rows, totRow: tot, extraPedPositions };
        }

        const cajaSec = _buildSectionAoa(cajaEntries, 'CAJA', cajaExtraPeds);
        const folioSec = _buildSectionAoa(folioEntries, 'FOLIO', folioExtraPeds);

        // Build full AOA
        const cuadAoa = [];
        // --- CAJA section ---
        // Title + headers
        const cajaLabelRow = new Array(totalCols).fill('');
        cajaLabelRow[0] = 'PRODUCCIÓN CAJA';
        cajaLabelRow[T2_START] = 'SAP';
        cuadAoa.push(cajaLabelRow);
        cuadAoa.push([...t1Hdr, '', '', ...t2Hdr]);
        const cajaDataStart = cuadAoa.length;
        cajaSec.rows.forEach(r => cuadAoa.push(r));
        const cajaTotalRow = cuadAoa.length;
        cuadAoa.push(cajaSec.totRow);

        // Blank rows between sections
        cuadAoa.push(new Array(totalCols).fill(''));
        cuadAoa.push(new Array(totalCols).fill(''));

        // --- FOLIO section ---
        const folioLabelRow = new Array(totalCols).fill('');
        folioLabelRow[0] = 'PRODUCCIÓN FOLIO';
        folioLabelRow[T2_START] = 'SAP';
        cuadAoa.push(folioLabelRow);
        const folioLabelR = cuadAoa.length - 1;
        cuadAoa.push([...t1Hdr, '', '', ...t2Hdr]);
        const folioHdrR = cuadAoa.length - 1;
        const folioDataStart = cuadAoa.length;
        folioSec.rows.forEach(r => cuadAoa.push(r));
        const folioTotalRow = cuadAoa.length;
        cuadAoa.push(folioSec.totRow);

        const wsCuad = XLSX.utils.aoa_to_sheet(cuadAoa);

        // --- Styling helper ---
        const _orangeBg = { fgColor: { rgb: 'FCE4D6' } };

        function _styleCuadSection(labelR, hdrR, dataStart, numData, totR, t1FillColor, t2FillColor, hdrFillColor, totFillColor, extraPedPositions) {
            // Label row
            const seg1Ref = XLSX.utils.encode_cell({ r: labelR, c: 0 });
            const seg2Ref = XLSX.utils.encode_cell({ r: labelR, c: T2_START });
            if (wsCuad[seg1Ref]) wsCuad[seg1Ref].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: hdrFillColor } }, alignment: { horizontal: 'center' } };
            if (wsCuad[seg2Ref]) wsCuad[seg2Ref].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '375623' } }, alignment: { horizontal: 'center' } };
            // Header row
            t1Hdr.forEach((_, ci) => {
                const ref = XLSX.utils.encode_cell({ r: hdrR, c: ci });
                if (wsCuad[ref]) wsCuad[ref].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: hdrFillColor } }, alignment: { horizontal: 'center' } };
            });
            t2Hdr.forEach((_, ci) => {
                const ref = XLSX.utils.encode_cell({ r: hdrR, c: T2_START + ci });
                if (wsCuad[ref]) wsCuad[ref].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '375623' } }, alignment: { horizontal: 'center' } };
            });
            // Data rows
            for (let ri = 0; ri < numData; ri++) {
                const r = dataStart + ri;
                const fillClr = ri % 2 === 0 ? t1FillColor : 'FFFFFF';
                const fillClrT2 = ri % 2 === 0 ? t2FillColor : 'FFFFFF';
                t1Hdr.forEach((_, ci) => {
                    const ref = XLSX.utils.encode_cell({ r, c: ci });
                    if (wsCuad[ref]) {
                        wsCuad[ref].s = { fill: { fgColor: { rgb: fillClr } }, alignment: { horizontal: ci <= 1 ? 'left' : 'right' } };
                        if (ci >= 2) wsCuad[ref].z = '#,##0';
                    }
                });
                t2Hdr.forEach((_, ci) => {
                    const ref = XLSX.utils.encode_cell({ r, c: T2_START + ci });
                    if (!wsCuad[ref]) return;
                    const isDiff = ci === 3;
                    const diffVal = cuadAoa[r][T2_START + 3];
                    const diffColor = isDiff && diffVal !== 0 ? 'C00000' : null;
                    wsCuad[ref].s = {
                        fill: { fgColor: { rgb: fillClrT2 } },
                        alignment: { horizontal: ci === 0 || ci >= 4 ? 'left' : 'right' },
                        ...(diffColor ? { font: { bold: true, color: { rgb: diffColor } } } : {})
                    };
                    if (ci >= 1 && ci <= 3) wsCuad[ref].z = '#,##0';
                });
            }
            // Orange on extra PEDIDO_SAP cells
            extraPedPositions.forEach(ri => {
                const r = dataStart + ri;
                const ref = XLSX.utils.encode_cell({ r, c: T2_START }); // PEDIDO_SAP column
                if (wsCuad[ref]) wsCuad[ref].s = Object.assign({}, wsCuad[ref].s || {}, { fill: _orangeBg, font: { bold: true, color: { rgb: 'ED7D31' } } });
            });
            // Totals row (skip gap columns 7 and 8)
            for (let ci = 0; ci < totalCols; ci++) {
                if (ci === T2_START - 2 || ci === T2_START - 1) continue;
                const ref = XLSX.utils.encode_cell({ r: totR, c: ci });
                if (wsCuad[ref]) {
                    wsCuad[ref].s = { font: { bold: true }, fill: { fgColor: { rgb: totFillColor } }, alignment: { horizontal: ci <= 1 ? 'left' : 'right' } };
                    if ((ci >= 2 && ci < T2_START) || (ci >= T2_START + 1 && ci <= T2_START + 3)) wsCuad[ref].z = '#,##0';
                }
            }
        }

        // Style CAJA section (blue)
        _styleCuadSection(0, 1, cajaDataStart, cajaEntries.length, cajaTotalRow, 'DEEAF1', 'E2EFDA', '2E75B6', 'BDD7EE', cajaSec.extraPedPositions);
        // Style FOLIO section (purple)
        _styleCuadSection(folioLabelR, folioHdrR, folioDataStart, folioEntries.length, folioTotalRow, 'E8DAEF', 'E2EFDA', '7B2D8E', 'D5B3E6', folioSec.extraPedPositions);

        // Column widths
        // Auto-fit SOLICITANTE column based on longest value
        let _maxSolLen = 12;
        cuadAoa.forEach(row => { const v = String(row[T2_START + 5] || ''); if (v.length > _maxSolLen) _maxSolLen = v.length; });
        const wCuadCols = [
            { wch: 8 }, { wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 14 }, // T1
            { wch: 4 }, { wch: 4 },                                                                       // gap
            { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: Math.min(_maxSolLen + 2, 80) } // T2
        ];
        wsCuad['!cols'] = wCuadCols;

        XLSX.utils.book_append_sheet(wb, wsCuad, 'CUADRATURA');
    }

    // Build filename: Factura_PROTOCOLO_$TOTAL_refNum.xlsx
    const _proto = _contract ? _contract.protocol.replace(/[\\/:*?"<>|]/g, '') : (_selectedPagoStudy || 'SinProtocolo').replace(/[\\/:*?"<>|]/g, '');
    const _fullPdfMeta = PAGO_SPONSOR_AUTH?.pdfMeta;
    let _fullRefNum = _fullPdfMeta?.refNum || '';
    // If refNum was not parsed (PDF loaded before fix), allow user to enter it
    if (!_fullRefNum && _fullPdfMeta) {
        const _prompted = window.prompt('Número de referencia IQVIA (dejar vacío si no aplica):', '');
        if (_prompted && _prompted.trim()) {
            _fullRefNum = _prompted.trim();
            _fullPdfMeta.refNum = _fullRefNum; // cache for next time
        }
    }
    const _fullFilenameCurrency = _getPagoSponsorAuthCurrency();
    const _fullTotalFac = _fullPdfMeta?.totalFactura > 0 ? Number(_fullPdfMeta.totalFactura) : 0;
    let _fmtTotal;
    if (_fullTotalFac) {
        _fmtTotal = _formatPagoSponsorFilenameAmount(_fullTotalFac, _fullFilenameCurrency);
    } else {
        const _totalAuth = PAGO_SPONSOR_RESULTS.reduce((s, r) => s + (r.totalAuth || 0), 0);
        _fmtTotal = _formatPagoSponsorFilenameAmount(_totalAuth, _fullFilenameCurrency);
    }
        const _fullFilename = _fullRefNum ? `Factura_${_proto}_${_fmtTotal}_${_fullRefNum}.xlsx` : `Factura_${_proto}_${_fmtTotal}.xlsx`;
        const greenSheetNames = new Set(['Resumen Items', 'Pre factura', 'Prod.Caja', 'Prod. Folios', 'CUADRATURA', 'Facturación']);
        try {
            await _writeWorkbookWithColoredTabs(wb, _fullFilename, greenSheetNames);
        } catch (e) {
            console.error('colored tab export error', e);
            if (!_safeWriteWorkbookFile(wb, _fullFilename)) {
                throw e;
            }
            alert('No se pudo aplicar el color verde a las pestañas. Se exportó el archivo sin colores.');
        }
    } catch (e) {
        console.error('Pago vs Contrato export error', e);
        _showInfoModal(
            'Error de descarga',
            'No se pudo generar el archivo de Pago vs Contrato.<br><br><span style="font-size:11px;color:var(--text-secondary);">' + String(e?.message || e || 'Error desconocido') + '</span>',
            'fa-exclamation-circle', '#ef4444'
        );
    }
}

// =========================================================
// PROTOCOL MASTER LIST  (must be declared before refreshAll)
// =========================================================
const ALL_PROTOCOLS = [
    'MK7684A-007','MK6482-012','MK7684A-003','GO42784','MCLA-158-CL03','MK6482-029',
    'BNT113-01','MCLA-158-CL02','MK3475-689','MK3475-716','MK2870-033','MK2870-011',
    'MK3475-811','CA224-104','CA209-8HW','BAY 21140 / ARANOTE','XL184-313 (COSMIC-313)',
    'CA224-127','D910PC00001 VOLGA','D361EC00001 - CAPItello','MK2870-010-1',
    'DS1062-A-U304 DESTINY Lung','DS8201-A-U306 DESTINY Gastric','MK3475-992','MK3475-C93',
    'PM1183-C-008-21 LAGOON','V940-005','V940-004','MK2870-010-2','BT8009-230-B',
    'BT8009-230','MK7240-001','BT8009-230-A','CA071-1000','MK2400-001','C2321003',
    'XL092-304','MK3475-587','M18-868','MK7684A-006','M23-721','CA224-1093','GCT1046-06',
    'CA239-0004','MK7684A-010','CA209-8TT','MK2870-019','MK2870-007','20190341',
    'CA245-0001','V940-009','MK3475-158-K','MK3475-158-M','V940-002','MK5684-004',
    'MK2870-023','MK2870-015','20210081','HLX22-GC-301','MK3475A-D77','MK4280A-007',
    'MK7339-009','MK7902-014','MK7902-015','V940-001','ZWI-ZW25-301','MK2870-004',
    'JZP598-302','DS8201-724','CA017-078','MK3475-564','MK3475-641','MK3475-B21',
    'SELNET','MK5684-003','ASTELLAS 9785-CL-0123','MK0616-015','CA224-047','CA209-274',
    'MK6482-022','DS8201-A-U305 DESTINY Breast','CA209-67T','MK0482-001',
    'MK7684A-005/A','MK7684A-005/C','MK7684A-005/D2','MK3475-03A-1','MK3475A-F11-1',
    'MK1084-001-1','MK9999-02A','MK5684-01A','MK7684A-005/G','IM043-004','MK6482-016/F',
    'MK7684A-005/J-1','CC99282-NHL-001','MK3475-03A-3','MK1084-001-3','MK3475A-F65',
    'MK3475-06B','MK3120-002-2','MK6482-016/B','MK6482-016/C','MK6482-016/E',
    'MK6482-016/A','MK3475-04B','MK3475-03A-2','MK3475A-F11-2','MK5909-005','ACT16845',
    'MK1084-001-4','MK3475A-C18','MK7684A-005/B1','MK7684A-005/J','MK7684A-005/F',
    'MK3475-03A-4','MK3120-002-3','MK0472-001-1','MK3120-002-1','EFC15951 - IRAKLIA',
    'MK1026-008','MK1026-010','ADCT 402-311','MK1026-011','MK4280A-008','R5458-ONC-2245',
    'CA073-1020','R1979-HM-2298 OLYMPIA 1','CA073-1022','IM048-022','CA056-025',
    'MK3543-007','MK2140-003','MK2140-010','M22-128','C1071032',
    'R1979-HM-2299 OLYMPIA 4'
];

let PROTOCOL_FILTER_ONLY_ACTIVE = false;

// =========================================================
// Loading progress tracker for sidebar tables
// =========================================================
const _loadTracker = {
    _steps: { regulatorio: false, pacientes: false, contratos: false, sap: false, files: false },
    _total: 5,
    _shown: false,
    _done: false,
    start() {
        const bar = document.getElementById('tablas-loading-bar');
        if (!bar) return;
        this._done = false;
        this._shown = true;
        Object.keys(this._steps).forEach(k => this._steps[k] = false);
        bar.style.display = '';
        showProcessingModal('Procesando Archivos');
        updateProcessingStep('Cargando archivos detectados y restaurando tablas...');
        this._update();
    },
    complete(step) {
        if (this._done) return;
        this._steps[step] = true;
        this._update();
    },
    _update() {
        const n = Object.values(this._steps).filter(Boolean).length;
        const pct = Math.round((n / this._total) * 100);
        const fill = document.getElementById('tablas-loading-fill');
        const pctEl = document.getElementById('tablas-loading-pct');
        const label = document.getElementById('tablas-loading-label');
        if (fill) fill.style.width = pct + '%';
        if (pctEl) pctEl.textContent = pct + '%';
        const pending = Object.entries(this._steps).filter(([,v]) => !v).map(([k]) => k);
        if (label) {
            if (pending.length) label.textContent = 'Cargando ' + pending.map(p => p.toUpperCase()).join(', ') + '...';
            else label.textContent = 'Listo';
        }
        if (pending.length) {
            updateProcessingStep('Cargando ' + pending.map(p => p.toUpperCase()).join(', ') + '...');
        } else {
            updateProcessingStep('Finalizando carga inicial...');
        }
        if (n >= this._total) {
            this._done = true;
            setTimeout(() => {
                const bar = document.getElementById('tablas-loading-bar');
                if (bar) bar.style.display = 'none';
                hideProcessingModal();
            }, 800);
        }
    }
};

// =========================================================
// INIT
// =========================================================
console.log('%c[BOOT] Init block reached', 'color:lime;font-weight:bold');
try {
setDate();
initTheme();
initYearSelects();
_invalidateGeneratedTablesForYearRange();
updateLastUpdatedChip();
refreshAll();
updateTablasUI();
updateSaeCard();
console.log('%c[BOOT] Init block completed OK', 'color:lime;font-weight:bold');
window.__BOOT_OK = true;

// Init config UI from storage FIRST so autoRefresh state is correct before anything else
_initConfigUI();

if (_getConfigSetting('autoRefresh', true)) {
    // Start loading progress bar and auto-expand Tablas section
    _loadTracker.start();
    // Auto-expand so the progress bar is visible
    {
        const tl = document.getElementById('tablas-list');
        const ch = document.getElementById('tablas-chevron');
        if (tl) tl.style.display = '';
        if (ch) ch.style.transform = 'rotate(0deg)';
    }

    // Auto-load regulatorio from data/regulatorio.xlsx
    autoLoadRegulatorio().finally(() => _loadTracker.complete('regulatorio'));

    // Auto-load patients from data/pacientes.xlsx
    autoLoadPatients().finally(() => _loadTracker.complete('pacientes'));

    // Auto-load contracts from data/contratos/
    autoLoadContracts().finally(() => _loadTracker.complete('contratos'));

    // Auto-load SAP data from data/sap.xlsx
    autoLoadSAP().finally(() => _loadTracker.complete('sap'));
} else {
    // Mark all heavy-load steps as done directly (no modal, no loading)
    ['regulatorio','pacientes','contratos','sap'].forEach(k => { _loadTracker._steps[k] = true; });
    const statusEl = document.getElementById('import-status');
    if (statusEl) statusEl.textContent = 'Auto-refresh desactivado. Selecciona los archivos manualmente.';
}
} catch(_bootErr) {
    console.error('[BOOT] Init crash:', _bootErr);
    var _bd = document.getElementById('boot-diag');
    if (!_bd) { _bd = document.createElement('div'); _bd.id='boot-diag'; _bd.style.cssText='position:fixed;top:0;left:0;right:0;z-index:999999;background:#b91c1c;color:#fff;padding:8px 12px;font:12px/1.4 monospace;white-space:pre-wrap;max-height:160px;overflow:auto;'; document.body.prepend(_bd); }
    _bd.textContent = '[BOOT CRASH] ' + _bootErr.message + '\n' + (_bootErr.stack || '');
}

// Check existing files on server and update import UI
(async function checkExistingFiles() {
    const ALL_KINDS = ['pacientes', 'sici', 'sap', 'sae', 'facturacion', 'regulatorio'];
    const found = [];
    const ready = [];
    const detectedOnly = [];
    const missing = [];
    try {
        const resp = await fetch('/api/files');
        const data = await resp.json();
        if (!data.ok || !data.files) {
            document.getElementById('import-status').textContent =
                'Servidor no disponible. Selecciona los archivos manualmente.';
            return;
        }
        window.__UPLOADED__ = window.__UPLOADED__ || {};
        for (const kind of ALL_KINDS) {
            const info = data.files[kind];
            const btn  = document.getElementById(`import-btn-${kind}`);
            const label = document.getElementById(`import-${kind}-file`);
            if (info) {
                const isReady = !!info.readyForProcess;
                const detectedPath = info.file || info.name || '';
                setImportPresenceLight(kind, true, `Detectado: ${detectedPath}`);
                found.push(kind.toUpperCase());
                if (isReady) {
                    ready.push(kind.toUpperCase());
                    if (label) label.innerHTML =
                        `<span title="${info.file}" style="color:var(--accent-green);font-size:.78em;">`+
                        `<i class="fas fa-check-circle"></i> Listo en carpeta del proyecto`+
                        `<br><span style="color:#888;font-size:.9em;">${info.modified} &bull; ${(info.bytes/1048576).toFixed(1)} MB</span></span>`;
                    if (btn) {
                        btn.style.display = '';
                        btn.title = 'Reemplazar archivo desde otra ubicación';
                    }
                    setImportProgress(kind, 100, 'done');
                    if (!window.__UPLOADED__[kind]) window.__UPLOADED__[kind] = info.file;
                } else {
                    detectedOnly.push(kind.toUpperCase());
                    if (label) label.innerHTML =
                        `<span title="${info.file}" style="color:var(--accent-orange);font-size:.78em;">`+
                        `<i class="fas fa-search"></i> Detectado: ${info.name || 'archivo'}`+
                        `<br><span style="color:#888;font-size:.9em;">${info.modified} &bull; ${(info.bytes/1048576).toFixed(1)} MB</span></span>`;
                    if (btn) btn.style.display = '';
                    setImportProgress(kind, 0, 'loading');
                    delete window.__UPLOADED__[kind];
                }
            } else {
                // Archivo ausente — mantener botón visible
                missing.push(kind.toUpperCase());
                setImportPresenceLight(kind, false, 'No detectado en carpeta del proyecto');
                if (label) label.textContent = 'Sin archivo — seleccionar';
                if (btn) btn.style.display = '';        // asegurar visible
                delete window.__UPLOADED__[kind];
            }
        }
    } catch(e) {
        document.getElementById('import-status').textContent =
            'Servidor no disponible o sin reinicio. Si agregaste archivos en raíz, reinicia con python server.py y recarga.';
        return;
    }
    // Actualizar mensaje de estado
    const statusEl = document.getElementById('import-status');
    if (missing.length === 0) {
        if (detectedOnly.length) {
            statusEl.innerHTML = '<i class="fas fa-info-circle" style="color:var(--accent-orange);"></i> '
                + `Detectados por nombre: <strong>${detectedOnly.join(', ')}</strong>. `
                + 'Al presionar <strong>Procesar</strong> se copiarán automáticamente a data/. '
                + (ready.length ? `<br><span style="color:var(--accent-green);">Listos para procesar: ${ready.join(', ')}</span>` : '');
        } else {
            statusEl.innerHTML = '<i class="fas fa-check-circle" style="color:var(--accent-green);"></i> '
                + 'Todos los archivos detectados y listos en la carpeta del proyecto. '
                + 'Presiona <strong>Procesar</strong> para importar.';
        }
    } else if (found.length > 0) {
        statusEl.innerHTML = '<i class="fas fa-exclamation-circle" style="color:var(--accent-orange);"></i> '
            + `Faltantes: <strong>${missing.join(', ')}</strong>. `
            + (detectedOnly.length ? `Detectados por nombre: <strong>${detectedOnly.join(', ')}</strong>. ` : '')
            + 'Usa el botón <i class="fas fa-folder-open"></i> para seleccionarlos.';
    } else {
        statusEl.innerHTML = 'No se encontraron archivos en la carpeta del proyecto. '
            + 'Usa los botones <i class="fas fa-folder-open"></i> para seleccionarlos.';
    }
    await _maybeRestoreGeneratedTablesFromServer();
    _loadTracker.complete('files');
})();

// Patient search input event
document.getElementById('patient-search').addEventListener('input', (e) => {
    currentPatientSearch = e.target.value;
    renderPacientesView();
});

// =========================================================
// PROTOCOL CATALOG FUNCTIONS
// =========================================================

function getProtocolCatalog() {
    // Garantiza que los 15 estudios base también existan en el detalle "... más ..."
    const merged = [...ALL_PROTOCOLS];
    const existing = new Set(merged.map(p => _normStudy(p)));
    DEFAULT_STUDY_NAMES.forEach(base => {
        const key = _normStudy(base);
        if (!existing.has(key)) {
            merged.push(base);
            existing.add(key);
        }
    });
    return merged;
}

function getActiveStudyNames() {
    return DATA.studies.map(s => s.name.trim());
}

// Normalize a study/protocol name: strip non-alphanumeric chars, uppercase
function _normStudy(s) { return String(s || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase(); }

function isProtocolActive(protocolName, activeNames) {
    const p = _normStudy(protocolName);
    if (!p) return false;
    return activeNames.some(a => {
        const an = _normStudy(a);
        return p === an || p.includes(an) || an.includes(p);
    });
}

function updateProtocolFilterButton() {
    const btn = document.getElementById('protocol-filter-active-btn');
    if (!btn) return;
    btn.classList.toggle('is-active', PROTOCOL_FILTER_ONLY_ACTIVE);
    btn.textContent = PROTOCOL_FILTER_ONLY_ACTIVE ? 'Mostrando activos' : 'Solo activos';
}

function toggleProtocolActiveFilter() {
    PROTOCOL_FILTER_ONLY_ACTIVE = !PROTOCOL_FILTER_ONLY_ACTIVE;
    updateProtocolFilterButton();
    renderProtocolList(document.getElementById('protocol-search').value);
}

function removeStudyByProtocol(protocolName) {
    const pNorm = _normStudy(protocolName);
    const study = DATA.studies.find(s => {
        const sNorm = _normStudy(s.name);
        return sNorm === pNorm || pNorm.includes(sNorm) || sNorm.includes(pNorm);
    });
    if (!study) return;
    if (isDefaultStudy(study.name)) {
        showConfirmModal(
            'Desactivar estudio base',
            `"${study.name}" es uno de los 15 estudios base. ¿Deseas desactivarlo?`,
            () => {
                DATA.studies = DATA.studies.filter(s => s.id !== study.id);
                saveData(DATA);
                refreshAll();
                renderProtocolList(document.getElementById('protocol-search').value);
                showUpdateMessage(`Estudio base "${study.name}" desactivado`);
            }
        );
        return;
    }
    DATA.studies = DATA.studies.filter(s => s.id !== study.id);
    saveData(DATA);
    refreshAll();
    renderProtocolList(document.getElementById('protocol-search').value);
    showUpdateMessage(`Estudio "${study.name}" desactivado`);
}

function addStudyByProtocol(protocolName) {
    const name = protocolName.trim();
    // Check if already active
    const activeNames = getActiveStudyNames();
    if (isProtocolActive(name, activeNames)) return;

    const maxId = DATA.studies.reduce((m, s) => Math.max(m, s.id), 0);
    DATA.studies.push({
        id: maxId + 1,
        name: name,
        type: 'Sin asignar',
        sponsor: 'Sin asignar',
        facturacion: DEFAULT_FACTURACION_MODE,
        color: STUDY_COLORS[DATA.studies.length % STUDY_COLORS.length],
        prestaciones: []
    });

    saveData(DATA);
    refreshAll();
    renderProtocolList(document.getElementById('protocol-search').value);
    showUpdateMessage(`Estudio "${name}" agregado`);
}

// =========================================================
// SAE Modal
// =========================================================

/** Update SAE card filtered by year range (uses siciFiltered rows with SAE column) */
function _updateSaeCardByYearRange(yearRange) {
    const felEl = document.getElementById('sae-total-folios');
    const cstEl = document.getElementById('sae-total-cost');
    if (!felEl || !cstEl) return;

    // If no SAE_STATS at all, reset
    if ((!SAE_STATS || SAE_STATS.totalFolios == null) && !(Array.isArray(SAE_RAW_ROWS) && SAE_RAW_ROWS.length)) {
        resetSaeCard();
        return;
    }

    // Check if full range (no filtering needed)
    const currentYear = new Date().getFullYear();
    const isFullRange = yearRange.from <= 2021 && yearRange.to >= currentYear;

    if (isFullRange) {
        updateSaeCard();
        return;
    }

    // Filter SAE rows directly by year so the card matches the SAE table case count
    const saeRows = Array.isArray(SAE_RAW_ROWS) ? SAE_RAW_ROWS : [];
    if (saeRows.length === 0) {
        updateSaeCard();
        return;
    }

    const firstRow = saeRows[0] || {};
    const allKeys = Object.keys(firstRow);
    const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                 || allKeys.find(k => /^fecha/i.test(k))
                 || null;
    const totalKey = allKeys.find(k => k.toUpperCase() === 'VALOR_NETO_SAP')
                  || allKeys.find(k => k.toUpperCase() === 'TOTAL')
                  || allKeys.find(k => k.toUpperCase() === 'NETO')
                  || 'TOTAL';

    function _extractYear(v) {
        if (v == null) return null;
        if (typeof v === 'number' && v > 1900 && v < 2200) return v;
        const s = String(v).trim();
        const isoMatch = s.match(/^(\d{4})-/);
        if (isoMatch) return parseInt(isoMatch[1]);
        const anyYear = s.match(/\b(20\d{2})\b/);
        if (anyYear) return parseInt(anyYear[1]);
        return null;
    }

    const parseNum = (v) => {
        if (v == null) return 0;
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
    };

    let saeCount = 0;
    let saeCost = 0;
    saeRows.forEach(row => {
        if (dateKey) {
            const yr = _extractYear(row[dateKey]);
            if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
        }
        saeCount += 1;
        saeCost += parseNum(row[totalKey]);
    });

    if (saeCount > 0) {
        felEl.textContent = saeCount.toLocaleString('es-CL');
        cstEl.textContent = '$' + saeCost.toLocaleString('es-CL') + ' monto total';
    } else {
        felEl.textContent = '0';
        cstEl.textContent = '$0 monto total';
    }
}

function updateSaeCard() {
    if ((!SAE_STATS || SAE_STATS.totalFolios == null) && !(Array.isArray(SAE_RAW_ROWS) && SAE_RAW_ROWS.length)) {
        resetSaeCard();
        return;
    }
    const hasSaeRows = Array.isArray(SAE_RAW_ROWS) && SAE_RAW_ROWS.length;
    const folios = hasSaeRows ? SAE_RAW_ROWS.length : (SAE_STATS.totalFolios || 0);
    let cost = SAE_STATS.totalCost || 0;
    // When raw rows are available, compute cost from them (VALOR_NETO_SAP or TOTAL)
    if (hasSaeRows && !cost) {
        const firstRow = SAE_RAW_ROWS[0] || {};
        const allKeys = Object.keys(firstRow);
        const costKey = allKeys.find(k => k.toUpperCase() === 'VALOR_NETO_SAP')
                     || allKeys.find(k => k.toUpperCase() === 'TOTAL')
                     || allKeys.find(k => k.toUpperCase() === 'NETO')
                     || null;
        if (costKey) {
            cost = SAE_RAW_ROWS.reduce((sum, r) => {
                const v = Number(r[costKey]);
                return sum + (Number.isFinite(v) ? v : 0);
            }, 0);
        }
    }
    const felEl  = document.getElementById('sae-total-folios');
    const cstEl  = document.getElementById('sae-total-cost');
    if (felEl) felEl.textContent = folios.toLocaleString('es-CL');
    if (cstEl) cstEl.textContent = '$' + cost.toLocaleString('es-CL') + ' monto total';
}

function resetSaeCard() {
    const felEl = document.getElementById('sae-total-folios');
    const cstEl = document.getElementById('sae-total-cost');
    if (felEl) felEl.innerHTML = '&#8212;';
    if (cstEl) cstEl.textContent = 'Sin Detalle SAE';
}

function openSaeModal() {
    const hasStats = SAE_STATS && Array.isArray(SAE_STATS.byStudy) && SAE_STATS.byStudy.length;
    const hasRows  = Array.isArray(SAE_RAW_ROWS) && SAE_RAW_ROWS.length;
    if (!hasStats && !hasRows) {
        alert('Sin Detalle SAE');
        return;
    }
    renderSaeModal();
    document.getElementById('sae-modal').classList.add('open');
}

function closeSaeModal() {
    document.getElementById('sae-modal').classList.remove('open');
}

function _buildSaeByStudyFromRaw() {
    const rows = Array.isArray(SAE_RAW_ROWS) ? SAE_RAW_ROWS : [];
    if (!rows.length) return { list: [], totalFolios: 0, totalCost: 0 };
    const firstRow = rows[0] || {};
    const allKeys = Object.keys(firstRow);
    const studyKey = allKeys.find(k => k === 'ESTUDIO_SICI')
                  || allKeys.find(k => /estudio/i.test(k))
                  || null;
    const costKey = allKeys.find(k => k.toUpperCase() === 'VALOR_NETO_SAP')
                 || allKeys.find(k => k.toUpperCase() === 'TOTAL')
                 || allKeys.find(k => k.toUpperCase() === 'NETO')
                 || null;
    const folioKey = allKeys.find(k => /^folio$/i.test(k) || /n[°º]?\s*folio/i.test(k))
                  || allKeys.find(k => k === 'PEDIDO_SAP')
                  || null;
    const byStudy = {}; // study → { folios: Set, total: number }
    rows.forEach(r => {
        const study = (studyKey ? String(r[studyKey] || '') : '').trim() || 'Sin Estudio';
        if (!byStudy[study]) byStudy[study] = { folios: new Set(), total: 0 };
        const fol = folioKey ? String(r[folioKey] || '').trim() : '';
        if (fol) byStudy[study].folios.add(fol);
        else byStudy[study].folios.add('_row_' + rows.indexOf(r));
        const v = costKey ? Number(r[costKey]) : 0;
        byStudy[study].total += (Number.isFinite(v) ? v : 0);
    });
    const totalFolios = Object.values(byStudy).reduce((s, v) => s + v.folios.size, 0);
    const totalCost = Object.values(byStudy).reduce((s, v) => s + v.total, 0);
    const list = Object.entries(byStudy)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([study, v]) => ({
            study,
            folios: v.folios.size,
            cost: Math.round(v.total),
            cobrado: 0,
            pendiente: Math.round(v.total),
            pctFolios: totalFolios ? Math.round(v.folios.size / totalFolios * 1000) / 10 : 0,
            pctCost: totalCost ? Math.round(v.total / totalCost * 1000) / 10 : 0,
        }));
    return { list, totalFolios, totalCost: Math.round(totalCost) };
}

function renderSaeModal() {
    const hasStatsList = SAE_STATS && Array.isArray(SAE_STATS.byStudy) && SAE_STATS.byStudy.length;
    let list, totalFolios, totalCost;
    if (hasStatsList) {
        list = SAE_STATS.byStudy;
        totalFolios = SAE_STATS.totalFolios || 0;
        totalCost = SAE_STATS.totalCost || 0;
    } else {
        const built = _buildSaeByStudyFromRaw();
        list = built.list;
        totalFolios = built.totalFolios;
        totalCost = built.totalCost;
    }

    // Summary pills
    const summaryEl = document.getElementById('sae-modal-summary');
    if (summaryEl) {
        const pillStyle = 'padding:10px 16px;border-radius:10px;flex:1;min-width:0;';
        summaryEl.innerHTML = [
            `<div style="${pillStyle}background:rgba(249,115,22,0.1);border:1px solid rgba(249,115,22,0.25);">`+
                `<div style="font-size:11px;color:#f97316;font-weight:600;text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;">Total Folios SAE</div>`+
                `<div style="font-size:22px;font-weight:700;color:#f97316;">${totalFolios.toLocaleString('es-CL')}</div>`+
            `</div>`,
            `<div style="${pillStyle}background:rgba(249,115,22,0.07);border:1px solid rgba(249,115,22,0.18);">`+
                `<div style="font-size:11px;color:#f97316;font-weight:600;text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;">Monto Total</div>`+
                `<div style="font-size:22px;font-weight:700;">$${totalCost.toLocaleString('es-CL')}</div>`+
            `</div>`,
            `<div style="${pillStyle}background:rgba(249,115,22,0.07);border:1px solid rgba(249,115,22,0.18);">`+
                `<div style="font-size:11px;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;">Estudios Afectados</div>`+
                `<div style="font-size:22px;font-weight:700;">${list.length}</div>`+
            `</div>`,
        ].join('');
    }

    // Table rows
    const bodyEl = document.getElementById('sae-modal-body');
    if (!bodyEl) return;
    if (!list.length) {
        bodyEl.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">Sin datos SAE disponibles</td></tr>`;
        return;
    }
    const rowStyle = 'border-bottom:1px solid var(--border);';
    const td = (content, right) =>
        `<td style="padding:9px 10px;${right?'text-align:right;':''}">${content}</td>`;
    const pctBar = (pct) =>
        `<span style="display:inline-flex;align-items:center;gap:6px;">`+
        `<span style="display:inline-block;width:${Math.max(3,Math.round(pct*0.6))}px;height:6px;border-radius:3px;background:#f97316;opacity:.7;"></span>`+
        `${pct}%</span>`;

    const totalCobrado = list.reduce((s,r) => s + (r.cobrado||0), 0);
    const totalPendiente = list.reduce((s,r) => s + (r.pendiente||0), 0);

    bodyEl.innerHTML = list.map((row, i) => {
        const bg = i % 2 === 0 ? '' : 'background:rgba(255,255,255,0.02);';
        return `<tr style="${rowStyle}${bg}">`+
            td(`<span style="font-weight:500;">${row.study}</span>`) +
            td(`<b style="color:#f97316;">${row.folios}</b>`, true) +
            td(pctBar(row.pctFolios), true) +
            td(`$${(row.cost||0).toLocaleString('es-CL')}`, true) +
            td(pctBar(row.pctCost), true) +
            td(`<span style="color:#22c55e;">$${(row.cobrado||0).toLocaleString('es-CL')}</span>`, true) +
            td(`<span style="color:#eab308;">$${(row.pendiente||0).toLocaleString('es-CL')}</span>`, true) +
        `</tr>`;
    }).join('');

    // Totals row
    bodyEl.innerHTML += `<tr style="border-top:2px solid var(--border);font-weight:700;">`+
        td('<span style="color:var(--text-muted);">TOTAL</span>') +
        td(`${totalFolios.toLocaleString('es-CL')}`, true) +
        td('100%', true) +
        td(`$${totalCost.toLocaleString('es-CL')}`, true) +
        td('100%', true) +
        td(`<span style="color:#22c55e;">$${totalCobrado.toLocaleString('es-CL')}</span>`, true) +
        td(`<span style="color:#eab308;">$${totalPendiente.toLocaleString('es-CL')}</span>`, true) +
    `</tr>`;
}

// =========================================================
// Billing Detail Modal (Cobrado / Pendiente / Castigar)
// =========================================================
const BILLING_MODAL_CONFIG = {
    cobrado:   { label: 'Cobrado',   icon: 'fa-check-circle',        color: 'var(--accent-green)',  colorHex: '#22c55e' },
    pendiente: { label: 'Pendiente', icon: 'fa-hourglass-half',      color: 'var(--accent-yellow)', colorHex: '#eab308' },
    castigar:  { label: 'Castigar',  icon: 'fa-exclamation-triangle', color: 'var(--accent-red)',   colorHex: '#ef4444' },
};

function _getBillingByStudy(statusFilter, isCastigar) {
    const yearRange = getYearRange();
    const siciRows = Array.isArray(GENERATED_TABLES?.protocolos) ? GENERATED_TABLES.protocolos : [];
    const byStudy = {}; // { studyName: { count, total, folios: Set } }

    // Only include studies that are active (associated with patients)
    const activeNames = getActiveStudyNames();
    const activeNormed = new Set(activeNames.map(n => _normStudy(n)));
    function _isStudyActive(studyName) {
        const sn = _normStudy(studyName);
        if (!sn) return false;
        // Check exact match first
        if (activeNormed.has(sn)) return true;
        // Fuzzy: check if convenio contains or is contained by any active study
        return activeNames.some(a => {
            const an = _normStudy(a);
            return sn.includes(an) || an.includes(sn);
        });
    }

    function _extractYearLocal(v) {
        if (v == null) return null;
        if (typeof v === 'number' && v > 1900 && v < 2200) return v;
        const s = String(v).trim();
        const iso = s.match(/^(\d{4})-/);
        if (iso) return parseInt(iso[1]);
        const rev = s.match(/(\d{4})$/);
        if (rev) return parseInt(rev[1]);
        const any = s.match(/\b(20\d{2})\b/);
        if (any) return parseInt(any[1]);
        return null;
    }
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

    if (siciRows.length > 0) {
        const firstRow = siciRows[0] || {};
        const allKeys = Object.keys(firstRow);
        const totalKey = allKeys.find(k => k.toUpperCase() === 'TOTAL') || 'TOTAL';
        const resumenKey = allKeys.find(k => k.toUpperCase() === 'RESUMEN') || 'RESUMEN';
        const dateKey = allKeys.find(k => /^fecha\s*prestaci[oó]n$/i.test(k))
                     || allKeys.find(k => /^fecha/i.test(k)) || null;
        // ESTUDIO column (canonical name from PAC file) is the most reliable
        const estudioPacKey = allKeys.find(k => k === 'ESTUDIO') || null;
        const convenioKey = allKeys.find(k => /^convenio/i.test(k))
                         || allKeys.find(k => /^estudio/i.test(k) && k !== 'ESTUDIO') || null;
        const origenKey = allKeys.find(k => k.trim().toLowerCase() === 'origen') || null;
        const folioKey = allKeys.find(k => /^folio$/i.test(k) || /n[°º]?\s*folio/i.test(k)) || null;

        siciRows.forEach(row => {
            if (dateKey) {
                const yr = _extractYearLocal(row[dateKey]);
                if (yr != null && (yr < yearRange.from || yr > yearRange.to)) return;
            }
            const resumen = (row?.[resumenKey] || '').toString().trim();
            if (resumen !== statusFilter) return;
            // For Castigar, only include ORIGEN = FOLIO
            if (isCastigar && origenKey) {
                const origen = (row[origenKey] || '').toString().trim().toUpperCase();
                if (origen !== 'FOLIO') return;
            }
            const val = parseTotal(row?.[totalKey]);
            // Prefer ESTUDIO (PAC canonical name), fall back to Convenio
            const estudioPac = estudioPacKey ? (row[estudioPacKey] || '').toString().trim() : '';
            const convVal = convenioKey ? (row[convenioKey] || '').toString().trim() : '';
            const study = estudioPac || convVal || 'Sin Estudio';
            // Skip studies not active (not associated with patients)
            if (!_isStudyActive(study)) return;
            if (!byStudy[study]) byStudy[study] = { count: 0, total: 0, folios: new Set() };
            byStudy[study].count++;
            byStudy[study].total += val;
            if (folioKey && row[folioKey]) byStudy[study].folios.add(String(row[folioKey]).trim());
        });
    } else {
        // Fallback: DATA.studies
        DATA.studies.forEach(s => {
            const prestInRange = (s?.prestaciones || []).filter(p => {
                const yr = _extractYearLocal(p.fecha || p.date);
                return yr == null || (yr >= yearRange.from && yr <= yearRange.to);
            });
            prestInRange.forEach(p => {
                if ((p.status_fac || '').toUpperCase() === 'NO_SAP') return;
                const resumen = p.resumen || '';
                if (resumen !== statusFilter) return;
                if (isCastigar && (p.origen || '').toUpperCase() !== 'FOLIO') return;
                const val = (p.total != null ? p.total : p.amount) || 0;
                const study = s.name || 'Sin Estudio';
                if (!byStudy[study]) byStudy[study] = { count: 0, total: 0, folios: new Set() };
                byStudy[study].count++;
                byStudy[study].total += val;
                if (p.folio) byStudy[study].folios.add(String(p.folio).trim());
            });
        });
    }

    // Convert to sorted array
    const list = Object.entries(byStudy).map(([study, d]) => ({ study, count: d.count, total: d.total, folioCount: d.folios.size }));
    list.sort((a, b) => b.total - a.total);
    const grandCount = list.reduce((s, r) => s + r.count, 0);
    const grandTotal = list.reduce((s, r) => s + r.total, 0);
    const grandFolios = list.reduce((s, r) => s + r.folioCount, 0);
    list.forEach(r => {
        r.pctCount = grandCount > 0 ? Math.round(r.count / grandCount * 100) : 0;
        r.pctTotal = grandTotal > 0 ? Math.round(r.total / grandTotal * 100) : 0;
    });
    return { list, grandCount, grandTotal, grandFolios };
}

function openBillingModal(status) {
    const cfg = BILLING_MODAL_CONFIG[status];
    if (!cfg) return;
    const isCastigar = status === 'castigar';
    const data = _getBillingByStudy(cfg.label, isCastigar);
    if (!data.list.length) {
        alert(`Sin datos de ${cfg.label} disponibles`);
        return;
    }
    renderBillingModal(status, data);
    document.getElementById('billing-modal').classList.add('open');
}

function closeBillingModal() {
    document.getElementById('billing-modal').classList.remove('open');
}

function renderBillingModal(status, data) {
    const cfg = BILLING_MODAL_CONFIG[status];
    const isCastigar = status === 'castigar';
    const { list, grandCount, grandTotal, grandFolios } = data;

    // Title
    const titleEl = document.getElementById('billing-modal-title');
    if (titleEl) {
        const subtitle = isCastigar ? ' (Origen Folio)' : '';
        titleEl.innerHTML = `<i class="fas ${cfg.icon}" style="color:${cfg.color};"></i> Detalle ${cfg.label} por Estudio${subtitle}`;
    }

    // Summary pills
    const summaryEl = document.getElementById('billing-modal-summary');
    if (summaryEl) {
        const pillStyle = 'padding:7px 12px;border-radius:8px;flex:1;min-width:0;';
        const rgbMap = { '#22c55e': '34,197,94', '#eab308': '234,179,8', '#ef4444': '239,68,68' };
        const rgb = rgbMap[cfg.colorHex] || '239,68,68';
        const bgA = `rgba(${rgb},0.1)`, bdA = `rgba(${rgb},0.25)`;
        const bgB = `rgba(${rgb},0.07)`, bdB = `rgba(${rgb},0.18)`;
        const pills = [];
        if (isCastigar) {
            pills.push(
                `<div style="${pillStyle}background:${bgA};border:1px solid ${bdA};">`+
                    `<div style="font-size:9px;color:${cfg.color};font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Folios</div>`+
                    `<div style="font-size:17px;font-weight:700;color:${cfg.color};">${grandFolios.toLocaleString('es-CL')}</div>`+
                `</div>`);
        }
        pills.push(
            `<div style="${pillStyle}background:${bgA};border:1px solid ${bdA};">`+
                `<div style="font-size:9px;color:${cfg.color};font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Prestaciones</div>`+
                `<div style="font-size:17px;font-weight:700;color:${cfg.color};">${grandCount.toLocaleString('es-CL')}</div>`+
            `</div>`,
            `<div style="${pillStyle}background:${bgB};border:1px solid ${bdB};">`+
                `<div style="font-size:9px;color:${cfg.color};font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Monto Total</div>`+
                `<div style="font-size:17px;font-weight:700;">$${grandTotal.toLocaleString('es-CL')}</div>`+
            `</div>`,
            `<div style="${pillStyle}background:${bgB};border:1px solid ${bdB};">`+
                `<div style="font-size:9px;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Estudios</div>`+
                `<div style="font-size:17px;font-weight:700;">${list.length}</div>`+
            `</div>`);
        summaryEl.innerHTML = pills.join('');
    }

    // Dynamic thead
    const theadEl = document.getElementById('billing-modal-thead');
    if (theadEl) {
        const thStyle = 'padding:5px 7px;color:var(--text-muted);font-weight:600;font-size:9px;text-transform:uppercase;letter-spacing:.3px;';
        let ths = `<th style="text-align:left;${thStyle}">Estudio</th>`;
        if (isCastigar) ths += `<th style="text-align:right;${thStyle}">Folios</th>`;
        ths += `<th style="text-align:right;${thStyle}">Prest.</th>`;
        ths += `<th style="text-align:right;${thStyle}">%</th>`;
        ths += `<th style="text-align:right;${thStyle}">Monto ($)</th>`;
        ths += `<th style="text-align:right;${thStyle}">%</th>`;
        theadEl.innerHTML = `<tr style="border-bottom:2px solid var(--border);">${ths}</tr>`;
    }

    // Table rows
    const bodyEl = document.getElementById('billing-modal-body');
    if (!bodyEl) return;
    const colSpan = isCastigar ? 6 : 5;
    if (!list.length) {
        bodyEl.innerHTML = `<tr><td colspan="${colSpan}" style="text-align:center;padding:14px;color:var(--text-muted);font-size:10px;">Sin datos disponibles</td></tr>`;
        return;
    }
    const rowStyle = 'border-bottom:1px solid var(--border);';
    const td = (content, right) =>
        `<td style="padding:4px 7px;${right?'text-align:right;':''}">${content}</td>`;
    const pctBar = (pct, color) =>
        `<span style="display:inline-flex;align-items:center;gap:4px;">`+
        `<span style="display:inline-block;width:${Math.max(2,Math.round(pct*0.45))}px;height:4px;border-radius:2px;background:${color};opacity:.7;"></span>`+
        `${pct}%</span>`;

    bodyEl.innerHTML = list.map((row, i) => {
        const bg = i % 2 === 0 ? '' : 'background:rgba(255,255,255,0.02);';
        let cells = td(`<span style="font-weight:500;">${row.study}</span>`);
        if (isCastigar) cells += td(`<b style="color:${cfg.color};">${row.folioCount.toLocaleString('es-CL')}</b>`, true);
        cells += td(`<b style="color:${cfg.color};">${row.count.toLocaleString('es-CL')}</b>`, true);
        cells += td(pctBar(row.pctCount, cfg.colorHex), true);
        cells += td(`$${row.total.toLocaleString('es-CL')}`, true);
        cells += td(pctBar(row.pctTotal, cfg.colorHex), true);
        return `<tr style="${rowStyle}${bg}">${cells}</tr>`;
    }).join('');

    // Totals row
    let totalCells = td('<span style="color:var(--text-muted);">TOTAL</span>');
    if (isCastigar) totalCells += td(`${grandFolios.toLocaleString('es-CL')}`, true);
    totalCells += td(`${grandCount.toLocaleString('es-CL')}`, true);
    totalCells += td('100%', true);
    totalCells += td(`$${grandTotal.toLocaleString('es-CL')}`, true);
    totalCells += td('100%', true);
    bodyEl.innerHTML += `<tr style="border-top:2px solid var(--border);font-weight:700;">${totalCells}</tr>`;
}

// =========================================================
// ESTUDIOS DETAIL MODAL
// =========================================================
function openEstudiosModal() {
    renderEstudiosModal();
    document.getElementById('estudios-modal').classList.add('open');
}

function closeEstudiosModal() {
    document.getElementById('estudios-modal').classList.remove('open');
}

function renderEstudiosModal() {
    const sumEl = document.getElementById('estudios-modal-summary');
    const bodyEl = document.getElementById('estudios-modal-body');
    if (!bodyEl) return;

    // Gather studies with prestaciones in current year range
    const studies = DATA.studies.filter(s => {
        const prest = (s.prestaciones || []).filter(isInYearRange);
        return prest.length > 0;
    });

    // Compute totals per study
    const studyData = studies.map(s => {
        const prest = s.prestaciones.filter(isInYearRange);
        const cobrado = prest.filter(p => (p.resumen || getEffectiveStatus(p)) === 'cobrado' || getEffectiveStatus(p) === 'cobrado')
            .reduce((a, p) => a + ((p.total != null ? p.total : p.amount) || 0), 0);
        const pendiente = prest.filter(p => {
            const st = p.resumen || getEffectiveStatus(p);
            return st === 'pendiente' || st === 'Pendiente';
        }).reduce((a, p) => a + ((p.total != null ? p.total : p.amount) || 0), 0);
        const castigar = prest.filter(p => {
            const st = p.resumen || getEffectiveStatus(p);
            return st === 'x_castigar' || st === 'Castigar' || st === 'castigar';
        }).reduce((a, p) => a + ((p.total != null ? p.total : p.amount) || 0), 0);
        const total = cobrado + pendiente + castigar;

        // Get regulatorio info
        const reg = findRegulatorioForStudy(s.name);
        const fk = (...terms) => reg ? Object.keys(reg).find(k =>
            terms.some(t => k.toLowerCase().replace(/\s+/g, '').includes(t.toLowerCase().replace(/\s+/g, '')))) : null;
        const estKey = fk('estudio') || 'Estudio';
        const patolKey = fk('patolog');
        const tipKey = fk('tipificaci');
        const coordKey = fk('coordinadorcl', 'coordinadorbot') || (reg ? Object.keys(reg).find(k => k.toLowerCase().startsWith('coordinador')) : null);
        const piKey = reg ? (Object.keys(reg).find(k => k.trim() === 'PI') || fk('investigadorprincipal', 'pi')) : null;
        const sponKey = fk('sponsor', 'patrocinador');
        const coKey = reg ? Object.keys(reg).find(k => k.toLowerCase().includes('orden') && k.toLowerCase().includes('co')) : null;
        const statusKey = fk('status', 'estado') || 'Status';
        const faseKey = fk('fase') || 'Fase';

        return {
            id: s.id,
            name: s.name,
            type: s.type || '',
            sponsor: s.sponsor || '',
            facturacion: _normalizeFacturacionMode(s.facturacion),
            prestCount: prest.length,
            cobrado, pendiente, castigar, total,
            patologia: reg && patolKey ? String(reg[patolKey] || '').trim() : '',
            tipificacion: reg && tipKey ? String(reg[tipKey] || '').trim() : '',
            coordinador: reg && coordKey ? String(reg[coordKey] || '').trim() : '',
            pi: reg && piKey ? String(reg[piKey] || '').trim() : '',
            regSponsor: reg && sponKey ? String(reg[sponKey] || '').trim() : '',
            co: reg && coKey ? String(reg[coKey] || '').trim() : '',
            estado: reg ? String(reg[statusKey] || '').trim() : '',
            fase: reg ? String(reg[faseKey] || '').trim() : '',
        };
    }).sort((a, b) => b.total - a.total);

    // Grand totals
    const grandTotal = studyData.reduce((s, d) => s + d.total, 0);
    const grandCob = studyData.reduce((s, d) => s + d.cobrado, 0);
    const grandPend = studyData.reduce((s, d) => s + d.pendiente, 0);
    const grandPrest = studyData.reduce((s, d) => s + d.prestCount, 0);

    // Summary pills
    if (sumEl) {
        const pillStyle = 'padding:7px 12px;border-radius:8px;flex:1;min-width:0;';
        sumEl.innerHTML = `
            <div style="${pillStyle}background:rgba(59,130,246,0.1);border:1px solid rgba(59,130,246,0.25);">
                <div style="font-size:9px;color:var(--accent-blue);font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Estudios</div>
                <div style="font-size:17px;font-weight:700;color:var(--accent-blue);">${studyData.length}</div>
            </div>
            <div style="${pillStyle}background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.2);">
                <div style="font-size:9px;color:#22c55e;font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Cobrado</div>
                <div style="font-size:17px;font-weight:700;">$${grandCob.toLocaleString('es-CL')}</div>
            </div>
            <div style="${pillStyle}background:rgba(234,179,8,0.08);border:1px solid rgba(234,179,8,0.2);">
                <div style="font-size:9px;color:#eab308;font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Pendiente</div>
                <div style="font-size:17px;font-weight:700;">$${grandPend.toLocaleString('es-CL')}</div>
            </div>
            <div style="${pillStyle}background:rgba(59,130,246,0.07);border:1px solid rgba(59,130,246,0.18);">
                <div style="font-size:9px;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:.3px;margin-bottom:2px;">Prestaciones</div>
                <div style="font-size:17px;font-weight:700;">${grandPrest.toLocaleString('es-CL')}</div>
            </div>`;
    }

    // Render study cards
    if (!studyData.length) {
        bodyEl.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted);">Sin estudios con prestaciones en el rango seleccionado</div>';
        return;
    }

    const fmt = n => '$' + Math.round(Math.abs(n)).toLocaleString('es-CL');

    bodyEl.innerHTML = studyData.map(d => {
        const pctCob = d.total ? Math.round(d.cobrado / d.total * 100) : 0;
        const pctPend = d.total ? Math.round(d.pendiente / d.total * 100) : 0;

        // Protocol info fields
        const _factColor = d.facturacion === 'Neto' ? '#3b82f6' : '#22c55e';
        const infoFields = [
            `<span><i class="fas fa-file-invoice-dollar" style="color:${_factColor};margin-right:4px;"></i>Facturación: <b style="color:${_factColor};">${d.facturacion}</b></span>`,
            d.patologia    ? `<span><i class="fas fa-disease" style="color:var(--accent-blue);margin-right:4px;"></i>Patología: <b>${d.patologia}</b></span>` : '',
            d.fase         ? `<span><i class="fas fa-layer-group" style="color:var(--accent-blue);margin-right:4px;"></i>Fase: <b>${d.fase}</b></span>` : '',
            d.tipificacion ? `<span><i class="fas fa-map-marker-alt" style="color:var(--accent-blue);margin-right:4px;"></i>Tipificación: <b>${d.tipificacion}</b></span>` : '',
            d.coordinador  ? `<span><i class="fas fa-user" style="color:var(--accent-blue);margin-right:4px;"></i>Coordinador: <b>${d.coordinador}</b></span>` : '',
            d.pi           ? `<span><i class="fas fa-user-md" style="color:var(--accent-blue);margin-right:4px;"></i>Doctor (PI): <b>${d.pi}</b></span>` : '',
            d.regSponsor   ? `<span><i class="fas fa-building" style="color:var(--accent-blue);margin-right:4px;"></i>Sponsor: <b>${d.regSponsor}</b></span>` : '',
            d.co           ? `<span><i class="fas fa-file-invoice-dollar" style="color:var(--accent-blue);margin-right:4px;"></i>CO (Finanzas): <b>${d.co}</b></span>` : '',
            d.estado       ? `<span><i class="fas fa-info-circle" style="color:var(--accent-blue);margin-right:4px;"></i>Estado: <b>${d.estado}</b></span>` : '',
        ].filter(Boolean);

        const infoGrid = infoFields.length
            ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;font-size:11px;margin-top:8px;">${infoFields.join('')}</div>`
            : '';

        return `
        <div style="background:rgba(59,130,246,0.04);border:1px solid rgba(59,130,246,0.12);border-radius:10px;padding:14px 18px;margin-bottom:10px;cursor:pointer;transition:background .2s;"
             onmouseover="this.style.background='rgba(59,130,246,0.08)'" onmouseout="this.style.background='rgba(59,130,246,0.04)'"
             onclick="closeEstudiosModal();openStudyDetail(${d.id})">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
                <div>
                    <div style="font-size:14px;font-weight:700;">${d.name}</div>
                    <div style="font-size:11px;color:var(--text-muted);">${d.type}${d.sponsor ? ' · ' + d.sponsor : ''}</div>
                </div>
                <div style="text-align:right;">
                    <div style="font-size:13px;font-weight:700;">${fmt(d.total)}</div>
                    <div style="font-size:10px;color:var(--text-muted);">${d.prestCount} prestaciones</div>
                </div>
            </div>
            ${infoGrid}
            <div style="margin-top:8px;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:2px;">
                    <span style="font-size:10px;color:#22c55e;">Cobrado ${fmt(d.cobrado)}</span>
                    <span style="font-size:10px;color:var(--text-muted);">${pctCob}%</span>
                </div>
                <div style="height:4px;border-radius:2px;background:rgba(255,255,255,0.06);overflow:hidden;">
                    <div style="width:${pctCob}%;height:100%;background:linear-gradient(90deg,#22c55e,#16a34a);border-radius:2px;"></div>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;margin-bottom:2px;">
                    <span style="font-size:10px;color:#eab308;">Pendiente ${fmt(d.pendiente)}</span>
                    <span style="font-size:10px;color:var(--text-muted);">${pctPend}%</span>
                </div>
                <div style="height:4px;border-radius:2px;background:rgba(255,255,255,0.06);overflow:hidden;">
                    <div style="width:${pctPend}%;height:100%;background:linear-gradient(90deg,#eab308,#ca8a04);border-radius:2px;"></div>
                </div>
            </div>
        </div>`;
    }).join('');
}

function openProtocolListModal() {
    PROTOCOL_FILTER_ONLY_ACTIVE = false;
    updateProtocolFilterButton();
    document.getElementById('protocol-search').value = '';
    renderProtocolList('');
    document.getElementById('protocol-list-modal').classList.add('open');
    setTimeout(() => document.getElementById('protocol-search').focus(), 100);
}

function closeProtocolListModal() {
    document.getElementById('protocol-list-modal').classList.remove('open');
}

function filterProtocolList() {
    const q = document.getElementById('protocol-search').value;
    renderProtocolList(q);
}

function renderProtocolList(query) {
    const activeNames = getActiveStudyNames();
    const q = (query || '').trim().toLowerCase();
    const catalog = getProtocolCatalog();
    let filtered = catalog.filter(p => !q || p.toLowerCase().includes(q));
    if (PROTOCOL_FILTER_ONLY_ACTIVE) {
        filtered = filtered.filter(p => isProtocolActive(p, activeNames));
    }

    const container = document.getElementById('protocol-list-container');
    container.innerHTML = filtered.map((p, i) => {
        const isActive = isProtocolActive(p, activeNames);
        const isBase = isDefaultStudy(p);
        const escapedName = p.replace(/'/g, "\\'");
        const dbl = isActive
            ? `ondblclick="removeStudyByProtocol('${escapedName}')" title="Doble clic para desactivar"`
            : `ondblclick="addStudyByProtocol('${escapedName}')" title="Doble clic para activar"`;
        return `<div class="protocol-item${isActive ? ' is-active' : ''}" ${dbl}>
            <span class="proto-idx">${i + 1}</span>
            <span class="proto-dot"></span>
            <span>${p}</span>
            ${isActive ? '<span class="proto-active-light" title="Activo"><i class="fas fa-check"></i></span>' : ''}
        </div>`;
    }).join('');

    const activeCount = filtered.filter(p => isProtocolActive(p, activeNames)).length;
    document.getElementById('protocol-count').innerHTML = `Mostrando <b>${filtered.length}</b> de <b>${catalog.length}</b> protocolos · <span style="color:var(--accent-green);">${activeCount} activos</span>`;
}

// Custom confirm modal
function showConfirmModal(title, message, onConfirm) {
    const overlay = document.getElementById('confirm-modal');
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-msg').textContent = message;
    overlay.classList.add('open');

    const btnOk = document.getElementById('confirm-modal-ok');
    const btnCancel = document.getElementById('confirm-modal-cancel');

    function cleanup() {
        overlay.classList.remove('open');
        btnOk.replaceWith(btnOk.cloneNode(true));
        btnCancel.replaceWith(btnCancel.cloneNode(true));
    }

    btnOk.addEventListener('click', () => { cleanup(); onConfirm(); }, { once: true });
    btnCancel.addEventListener('click', () => { cleanup(); }, { once: true });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cleanup(); }, { once: true });
}

// Clear all data button
function clearAllData() {
    showConfirmModal(
        'Borrar Data',
        'Se eliminarán las prestaciones, pacientes, tablas generadas y los archivos cargados. Los 15 estudios por defecto se mantendrán (sin prestaciones). Esta acción no se puede deshacer.',
        async () => {
            // Keep default studies but clear their prestaciones, remove non-defaults
            const defaults = getDefaultData();
            defaults.studies.forEach(s => { s.prestaciones = []; });
            DATA = defaults;
            PATIENTS = [];
            REGULATORIO_DATA = [];
            GENERATED_TABLES = { pacientes: null, protocolos: null };
            SAE_BY_STUDY = {};
            SAE_STATS = {};
            SAE_RAW_ROWS = [];
            SAE_ALL_ROWS = [];
            SAP_ALL_ROWS = [];
            SAP_ROW_COUNT = 0;
            saveData(DATA);
            localStorage.removeItem(PATIENTS_KEY);
            localStorage.removeItem('clinical_generated_tables');
            localStorage.removeItem('clinical_sae_raw_rows');
            localStorage.removeItem('clinical_sae_all_rows');
            localStorage.removeItem('clinical_sae_by_study');
            localStorage.removeItem('clinical_sae_stats');
            localStorage.removeItem('clinical_sap_all_rows');
            resetSaeCard();
            updateTablasUI();
            refreshAll();

            // Reset all progress circles to 0% and file labels
            const kinds = ['pacientes', 'sici', 'sap', 'sae', 'facturacion', 'regulatorio'];
            kinds.forEach(k => {
                setImportProgress(k, 0, 'loading');
                const label = document.getElementById(`import-${k}-file`);
                if (label) label.textContent = 'Sin archivo — seleccionar';
                // Clear file input
                const input = document.getElementById(`file-${k}`);
                if (input) input.value = '';
                // Mostrar botón carpeta (puede haber quedado oculto)
                const btn = document.getElementById(`import-btn-${k}`);
                if (btn) btn.style.display = '';
            });
            window.__UPLOADED__ = {};

            // Reset import status message
            const statusEl = document.getElementById('import-status');
            if (statusEl) statusEl.textContent = 'Archivos eliminados. Selecciona los archivos o recarga para detectarlos.';

            // Clear contract & pago sponsor data
            SITE_COST_CONTRACTS = [];
            localStorage.removeItem(_CONTRACT_STUDY_MAP_KEY);
            PAGO_SPONSOR_AUTH = null;
            PAGO_SPONSOR_RESULTS = [];
            document.getElementById('site-cost-file-status').textContent = 'Sin archivos de contrato cargados';
            document.getElementById('site-cost-contracts-count').textContent = '0';
            document.getElementById('ps-file-status').textContent = 'Sube la autorizaci\u00f3n del sponsor para analizar';

            // Clear budgets
            BUDGETS_BY_STUDY = {};
            localStorage.removeItem(_BUDGETS_STORAGE_KEY);
            localStorage.removeItem('clinical_budget_data');
            _selectedBudgetStudy = '';
            const budgetSel = document.getElementById('budget-study-select');
            if (budgetSel) budgetSel.value = '';
            document.getElementById('budget-file-status').textContent = 'Selecciona un estudio y sube su budget (.xlsx)';

            // Clear auth history (per study)
            const allStudyNames = new Set([
                ...Object.keys(BUDGETS_BY_STUDY),
                ...Object.keys(PAGO_AUTH_BY_STUDY),
                ...(DATA.studies || []).map(s => s.name)
            ]);
            allStudyNames.forEach(s => {
                try { localStorage.removeItem(_authHistoryKey(s)); } catch(e) {}
            });
            try { localStorage.removeItem('pago_auth_history'); } catch(e) {} // legacy
            PAGO_AUTH_BY_STUDY = {};
            PAGO_RESULTS_BY_STUDY = {};
            _selectedPagoStudy = '';

            // Delete files from server (includes contratos)
            try {
                await fetch('/api/delete-files', { method: 'POST' });
            } catch (e) {
                console.warn('Could not delete server files:', e);
            }

            refreshAll();
            showUpdateMessage('Datos borrados. Archivos eliminados y estudios por defecto restaurados.');
        }
    );
}

// Reset data button (hold Shift+click on logo)
document.querySelector('.sidebar-header .logo').addEventListener('click', (e) => {
    if (e.shiftKey) {
        showConfirmModal(
            'Resetear datos',
            'Se restaurarán todos los datos a los valores por defecto. Esta acción no se puede deshacer.',
            () => {
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(PATIENTS_KEY);
                localStorage.removeItem('clinical_generated_tables');
                localStorage.removeItem('clinical_sae_raw_rows');
                localStorage.removeItem('clinical_sae_all_rows');
                localStorage.removeItem('clinical_sae_by_study');
                localStorage.removeItem('clinical_sae_stats');
                localStorage.removeItem('clinical_sap_all_rows');
                PATIENTS = [];
                GENERATED_TABLES = { pacientes: null, protocolos: null };
                SAE_BY_STUDY = {}; SAE_STATS = {}; SAE_RAW_ROWS = []; SAE_ALL_ROWS = []; SAP_ALL_ROWS = []; SAP_ROW_COUNT = 0;
                DATA = pruneRemovedStudies(migrateLegacyStatuses(loadData()));
                updateTablasUI();
                refreshAll();
                autoLoadPatients();
            }
        );
    }
});
