import os, glob

base = r'c:\Users\jorge.castros\Downloads\QCORESPAWEB_v1-main\QCORESPAWEB_v1-main\PAGINA_QCORE'
for f in glob.glob(os.path.join(base, '*.html')):
    with open(f, 'r', encoding='utf-8') as fh:
        content = fh.read()
    old = 'class="h-14 w-14 rounded-lg"'
    new = 'class="h-8 w-8 rounded-lg"'
    if old in content:
        content = content.replace(old, new)
        with open(f, 'w', encoding='utf-8') as fh:
            fh.write(content)
        print(f'Updated: {os.path.basename(f)}')
    else:
        print(f'No match: {os.path.basename(f)}')
