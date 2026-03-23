import urllib.request, urllib.error, json, os

BASE = "http://127.0.0.1:8000"

# Test 1: API prestaciones works
print("=== Test 1: GET /api/prestaciones ===")
try:
    r = urllib.request.urlopen(f"{BASE}/api/prestaciones")
    data = json.loads(r.read())
    print(f"  OK - {data.get('total', '?')} prestaciones, years: {data.get('years', '?')}")
except Exception as e:
    print(f"  FAIL: {e}")

# Test 2: Upload demo CSV and check comparison data
print("\n=== Test 2: POST /api/upload-prestaciones (demo CSV) ===")
csv_path = os.path.join(os.path.dirname(__file__), "data", "demo_costos_negociacion.csv")
with open(csv_path, "rb") as f:
    csv_bytes = f.read()

boundary = "----FormBoundary7MA4YWxkTrZu0gW"
body = (
    f"--{boundary}\r\n"
    f'Content-Disposition: form-data; name="file"; filename="demo_costos_negociacion.csv"\r\n'
    f"Content-Type: text/csv\r\n\r\n"
).encode() + csv_bytes + f"\r\n--{boundary}--\r\n".encode()

req = urllib.request.Request(
    f"{BASE}/api/upload-prestaciones",
    data=body,
    headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    method="POST"
)
try:
    r = urllib.request.urlopen(req)
    result = json.loads(r.read())
    print(f"  ok={result.get('ok')}, rows={result.get('total_rows')}, created={result.get('created')}, updated={result.get('updated')}")
    comps = result.get('comparisons', [])
    print(f"  comparisons: {len(comps)} items")
    for c in comps[:5]:
        print(f"    {c['codigo']}: {c['costo_anterior']} -> {c['costo_nuevo']} ({c['cambio_pct']}%) [{c['tipo']}]")
    if len(comps) > 5:
        print(f"    ... and {len(comps)-5} more")
except urllib.error.HTTPError as e:
    print(f"  HTTP {e.code}: {e.read().decode()[:300]}")
except Exception as e:
    print(f"  FAIL: {e}")
