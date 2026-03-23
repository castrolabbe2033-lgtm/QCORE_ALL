"""Quick smoke test for server.py APIs."""
import urllib.request
import json
import time

BASE = "http://127.0.0.1:8000"

def get(path):
    r = urllib.request.urlopen(f"{BASE}{path}", timeout=30)
    return r.status, json.loads(r.read())

def post(path, body=None):
    data = json.dumps(body or {}).encode()
    req = urllib.request.Request(f"{BASE}{path}", data=data,
                                 headers={"Content-Type": "application/json"})
    r = urllib.request.urlopen(req, timeout=600)
    return r.status, json.loads(r.read())

def test_static():
    r = urllib.request.urlopen(f"{BASE}/dashboard.html", timeout=10)
    size = len(r.read())
    print(f"[OK] GET /dashboard.html  -> {r.status}, {size:,} bytes")

def test_files():
    status, d = get("/api/files")
    files = d.get("files", {})
    print(f"[OK] GET /api/files      -> {status}, ok={d['ok']}, {len(files)} archivos detectados")
    for k, v in files.items():
        mb = v["bytes"] / 1048576
        print(f"     {k:14s} {v['name']:25s} {mb:7.1f} MB  ready={v['readyForProcess']}")

def test_read_xlsx_small():
    for kind in ("pacientes", "regulatorio", "sap", "sae", "facturacion"):
        t0 = time.time()
        status, d = get(f"/api/read-xlsx?kind={kind}")
        elapsed = time.time() - t0
        rows = d.get("totalRows", 0)
        sheet = d.get("sheet", "?")
        headers = d.get("headers", [])
        print(f"[OK] GET /api/read-xlsx?kind={kind:12s} -> {status}, "
              f"{rows:>7,} rows, {len(headers)} cols, sheet='{sheet}' ({elapsed:.1f}s)")

def test_process_all():
    print("\n--- POST /api/process-all (heavy, ~2-7 min for SICI 723K rows) ---")
    body = {"studyNames": [], "yearFrom": 2023, "yearTo": 2026}
    t0 = time.time()
    status, d = post("/api/process-all", body)
    elapsed = time.time() - t0
    print(f"[OK] POST /api/process-all -> {status}, ok={d.get('ok')} ({elapsed:.0f}s)")

    # Report
    report = d.get("report", [])
    print(f"     Report ({len(report)} lines):")
    for line in report:
        if line:
            print(f"       {line}")

    # Dashboard data
    dd = d.get("dashboardData")
    err = d.get("dashboardError")
    if dd:
        studies = dd.get("studies", [])
        total_prest = sum(len(s.get("prestaciones", [])) for s in studies)
        print(f"     Dashboard: {len(studies)} estudios, {total_prest:,} prestaciones")
        for s in studies[:15]:
            n = len(s.get("prestaciones", []))
            print(f"       {s['name']:35s}  {n:>6,} prestaciones")
    elif err:
        print(f"     Dashboard ERROR: {err}")

    # Tables
    pac = d.get("tablaPacientes", [])
    sici = d.get("siciFiltered", [])
    sae_raw = d.get("saeRawRows", [])
    sae_all = d.get("saeAllRows", [])
    sae_stats = d.get("saeStats", {})
    patients = d.get("patients", [])
    print(f"     Tabla Pacientes: {len(pac)} filas")
    print(f"     SICI Filtrado:   {len(sici):,} filas")
    print(f"     Patients (Consolidado): {len(patients)}")
    print(f"     SAE raw: {len(sae_raw)}, SAE all: {len(sae_all)}")
    if sae_stats:
        print(f"     SAE stats: {sae_stats.get('totalFolios',0)} folios, "
              f"${sae_stats.get('totalCost',0):,} costo neto")

if __name__ == "__main__":
    print("=" * 60)
    print("UNITCORE — Smoke Tests")
    print("=" * 60)

    test_static()
    print()
    test_files()
    print()
    test_read_xlsx_small()
    test_process_all()

    print("\n" + "=" * 60)
    print("All tests completed.")
