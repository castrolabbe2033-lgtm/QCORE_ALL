import urllib.request, urllib.error, json

url = "http://127.0.0.1:8001/api/prestaciones"
try:
    r = urllib.request.urlopen(url)
    data = json.loads(r.read())
    print(f"OK - Status: {r.status}")
    print(f"Total prestaciones: {data.get('total', '?')}")
    print(f"Years: {data.get('years', '?')}")
except urllib.error.HTTPError as e:
    print(f"HTTP Error {e.code}: {e.reason}")
    body = e.read().decode()[:500]
    print(f"Body: {body}")
except Exception as e:
    print(f"Error: {e}")
