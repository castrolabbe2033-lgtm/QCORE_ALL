"""Quick test for SAE/AE and Presupuesto upload APIs."""
import urllib.request
import json

BASE = "http://127.0.0.1:8000"

def test_upload_sae():
    boundary = "testboundary123"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="study"\r\n\r\n'
        f"MK3475-587\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="category"\r\n\r\n'
        f"SAE\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="description"\r\n\r\n'
        f"TestSAE\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="test_sae.txt"\r\n'
        f"Content-Type: text/plain\r\n\r\n"
        f"SAE test content\r\n"
        f"--{boundary}--\r\n"
    ).encode()
    req = urllib.request.Request(
        f"{BASE}/api/upload-sae-doc",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    r = urllib.request.urlopen(req)
    data = json.loads(r.read())
    print("Upload SAE:", data)
    assert data["ok"], data

def test_list_sae():
    r = urllib.request.urlopen(f"{BASE}/api/list-sae-docs")
    data = json.loads(r.read())
    print("List SAE:", data)
    assert data["ok"], data
    assert "MK3475-587" in data["files"], data

def test_upload_presup():
    boundary = "testboundary456"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="study"\r\n\r\n'
        f"MK3475-587\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="procedimiento"\r\n\r\n'
        f"CT Scan Torax\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="presup_test.xlsx"\r\n'
        f"Content-Type: application/octet-stream\r\n\r\n"
        f"fake xlsx\r\n"
        f"--{boundary}--\r\n"
    ).encode()
    req = urllib.request.Request(
        f"{BASE}/api/upload-presupuesto-doc",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    r = urllib.request.urlopen(req)
    data = json.loads(r.read())
    print("Upload Presup:", data)
    assert data["ok"], data

def test_list_presup():
    r = urllib.request.urlopen(f"{BASE}/api/list-presupuesto-docs")
    data = json.loads(r.read())
    print("List Presup:", data)
    assert data["ok"], data
    assert "MK3475-587" in data["files"], data

if __name__ == "__main__":
    test_upload_sae()
    test_list_sae()
    test_upload_presup()
    test_list_presup()
    print("\nAll tests passed!")
