import urllib.request, json, time
t = time.time()
r = urllib.request.urlopen('http://127.0.0.1:8000/api/read-xlsx?kind=sici', timeout=600)
raw = r.read()
d = json.loads(raw)
rows = d.get("rows", [])
print(f"ok={d.get('ok')}, rows={len(rows)}, time={time.time()-t:.1f}s")
if rows:
    print("headers:", list(rows[0].keys()))
