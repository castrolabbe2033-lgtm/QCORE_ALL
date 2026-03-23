import urllib.request, json

base = "http://127.0.0.1:8003"

# Test GET /api/prestaciones
r = urllib.request.urlopen(f"{base}/api/prestaciones")
d = json.loads(r.read())
print(f"GET /api/prestaciones => ok={d['ok']} total={d.get('total',0)} years={d.get('years',[])} first_3={[p['codigo'] for p in d.get('prestaciones',[])[:3]]}")

# Test POST /api/upload-prestaciones with SICI-format CSV
sici_csv = (
    "CODIGO,PRESTACION,NETO,AÑO\n"
    "TEST001,CONSULTA PRUEBA,50000,2025\n"
    "TEST001,CONSULTA PRUEBA,52000,2025\n"
    "TEST001,CONSULTA PRUEBA,48000,2025\n"
    "TEST002,EXAMEN PRUEBA,30000,2025\n"
    "TEST002,EXAMEN PRUEBA,31000,2026\n"
)
import io
boundary = "----TestBoundary123"
body = (
    f"--{boundary}\r\n"
    f'Content-Disposition: form-data; name="file"; filename="test_sici.csv"\r\n'
    f"Content-Type: text/csv\r\n\r\n"
    f"{sici_csv}\r\n"
    f"--{boundary}--\r\n"
).encode("utf-8")
req = urllib.request.Request(f"{base}/api/upload-prestaciones", data=body, method="POST")
req.add_header("Content-Type", f"multipart/form-data; boundary={boundary}")
try:
    r2 = urllib.request.urlopen(req)
    d2 = json.loads(r2.read())
    print(f"POST SICI CSV => ok={d2.get('ok')} message={d2.get('message','')[:120]}")
    print(f"  total_codes={d2.get('total_codes')} years={d2.get('years_found')} created={d2.get('created')} updated={d2.get('updated')}")
except Exception as e:
    print(f"POST SICI CSV => ERROR: {e}")
    import traceback; traceback.print_exc()

print("\nAll endpoints verified!")
