"""Check JS brace/bracket balance in dashboard.html"""
with open('dashboard.html', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Extract main JS block (line 2994 to 14543, 1-indexed)
js_code = ''.join(lines[2993:14542])

stack = []
in_str = None
escape_next = False

for i, ch in enumerate(js_code):
    if escape_next:
        escape_next = False
        continue
    if ch == '\\':
        if in_str:
            escape_next = True
        continue
    if in_str:
        if ch == in_str:
            in_str = None
        continue
    if ch in ('"', "'", '`'):
        in_str = ch
        continue
    # Skip regex literals (rough heuristic)
    if ch == '/' and i + 1 < len(js_code) and js_code[i+1] == '/':
        # line comment - skip to end of line
        nl = js_code.find('\n', i)
        if nl < 0:
            break
        continue
    if ch in ('{', '[', '('):
        stack.append((ch, i))
    elif ch in ('}', ']', ')'):
        expected = {'}': '{', ']': '[', ')': '('}[ch]
        if stack and stack[-1][0] == expected:
            stack.pop()
        else:
            line_no = js_code[:i].count('\n') + 2994
            ctx = js_code[max(0, i-40):i+40].replace('\n', '\\n')
            top = stack[-1] if stack else 'empty'
            print(f"MISMATCH at line ~{line_no}: got '{ch}', stack top: {top}")
            print(f"Context: ...{ctx}...")
            break
else:
    if stack:
        last = stack[-1]
        line_no = js_code[:last[1]].count('\n') + 2994
        print(f"UNCLOSED '{last[0]}' at line ~{line_no}")
    else:
        print("JS brace/bracket balance: OK")
