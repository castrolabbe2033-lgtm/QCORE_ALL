import os

base = r'c:\Users\jorge.castros\Downloads\QCORESPAWEB_v1-main\QCORESPAWEB_v1-main\PAGINA_QCORE'

# Use the actual unicode apostrophe U+2019
apos = '\u2019'

old_menu_lines = [
    '                <div class="hidden md:flex items-center gap-8">',
    '                    <a href="index.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="home" data-i18n="nav.home">Home</a>',
    '                    <a href="about.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="about" data-i18n="nav.about">About</a>',
    '                    <a href="services.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="services" data-i18n="nav.services">Services</a>',
    '                    <a href="products.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="products" data-i18n="nav.products">Products</a>',
    '                    <a href="roadmap.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="roadmap" data-i18n="nav.roadmap">Roadmap</a>',
    '                    <a href="contact.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="contact" data-i18n="nav.contact">Contact</a>',
    f'                    <button type="button" class="lang-btn" data-lang-toggle>EN</button>',
    f'                    <a href="contact.html" class="px-6 py-2.5 bg-qcore-600 rounded-full text-white text-sm font-semibold hover:bg-qcore-500 hover:shadow-lg hover:shadow-qcore-600/25 transition-all duration-300" data-i18n="nav.talk">Let{apos}s Talk</a>',
    '                </div>',
]
old_menu = '\n'.join(old_menu_lines)

new_block_lines = [
    '                <!-- Desktop Nav Links (centered) -->',
    '                <div class="hidden md:flex items-center gap-8 absolute left-1/2 -translate-x-1/2">',
    '                    <a href="index.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="home" data-i18n="nav.home">Home</a>',
    '                    <a href="about.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="about" data-i18n="nav.about">About</a>',
    '                    <a href="services.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="services" data-i18n="nav.services">Services</a>',
    '                    <a href="products.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="products" data-i18n="nav.products">Products</a>',
    '                    <a href="roadmap.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="roadmap" data-i18n="nav.roadmap">Roadmap</a>',
    '                    <a href="contact.html" class="nav-link text-sm font-medium text-slate-400 hover:text-white transition" data-nav="contact" data-i18n="nav.contact">Contact</a>',
    '                </div>',
    '',
    '                <!-- Actions (right) -->',
    '                <div class="hidden md:flex items-center gap-4">',
    f'                    <button type="button" class="lang-btn" data-lang-toggle>EN</button>',
    f'                    <a href="contact.html" class="px-6 py-2.5 bg-qcore-600 rounded-full text-white text-sm font-semibold hover:bg-qcore-500 hover:shadow-lg hover:shadow-qcore-600/25 transition-all duration-300" data-i18n="nav.talk">Let{apos}s Talk</a>',
    '                </div>',
]
new_block = '\n'.join(new_block_lines)

old_parent = 'class="flex justify-between items-center">'
new_parent = 'class="flex justify-between items-center relative">'

for fn in ['index.html', 'about.html', 'services.html', 'products.html', 'roadmap.html', 'contact.html']:
    fp = os.path.join(base, fn)
    with open(fp, 'r', encoding='utf-8') as f:
        content = f.read()

    changed = False

    # For index.html, also handle the <!-- Desktop Menu --> comment
    if fn == 'index.html':
        old_with_comment = '                <!-- Desktop Menu -->\n' + old_menu
        if old_with_comment in content:
            content = content.replace(old_with_comment, new_block)
            changed = True
            print(f'{fn}: replaced menu block (with comment)')
        elif old_menu in content:
            content = content.replace(old_menu, new_block)
            changed = True
            print(f'{fn}: replaced menu block (no comment)')
        else:
            print(f'{fn}: menu block NOT FOUND')
    else:
        if old_menu in content:
            content = content.replace(old_menu, new_block)
            changed = True
            print(f'{fn}: replaced menu block')
        else:
            print(f'{fn}: menu block NOT FOUND')

    # Add relative to parent div (only if not already there)
    if old_parent in content:
        content = content.replace(old_parent, new_parent, 1)
        changed = True
        print(f'{fn}: added relative to parent')
    elif new_parent in content:
        print(f'{fn}: parent already has relative')

    if changed:
        with open(fp, 'w', encoding='utf-8') as f:
            f.write(content)
    else:
        print(f'{fn}: no changes needed')
