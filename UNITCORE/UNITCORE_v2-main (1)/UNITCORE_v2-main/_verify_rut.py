import sys, os
sys.path.insert(0, os.getcwd())
from process_data import normalize_rut
print(f"'13.397.136-k' -> '{normalize_rut('13.397.136-k')}'")
print(f"'13397136-K'   -> '{normalize_rut('13397136-K')}'")
print(f"Match: {normalize_rut('13.397.136-k') == normalize_rut('13397136-K')}")
print(f"'11.063.224-k' -> '{normalize_rut('11.063.224-k')}'")
print(f"'11063224-K'   -> '{normalize_rut('11063224-K')}'")
print(f"Match: {normalize_rut('11.063.224-k') == normalize_rut('11063224-K')}")
