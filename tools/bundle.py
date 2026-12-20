#!/usr/bin/env python3
"""Bundle the whole game into ONE self-contained HTML file that runs by double-clicking it (no server).

    python3 tools/bundle.py            -> dist/index.html

Browsers won't load ES modules from file:// URLs, so this inlines everything into a single page:
  * every module (three.js + src/**) is wrapped in a function and registered under its path;
    `import`/`export` statements are rewritten into calls on a tiny module registry
  * src/style.css goes into a <style> tag
  * assets/poster.jpg becomes a data: URL
Re-run it after changing the game. The source files are never modified.
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'dist', 'index.html')
BARE = {  # the importmap in index.html
    'three': 'vendor/three/three.module.js',
}

IMPORT_RE = re.compile(r"^import\s+(.+?)\s+from\s+['\"]([^'\"]+)['\"];?[ \t]*$", re.M | re.S)
EXPORT_DECL_RE = re.compile(r"^export\s+(?=(?:async\s+)?(?:function\*?|class|const|let|var)\s)", re.M)
DECL_NAME_RE = re.compile(r"(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)")
EXPORT_LIST_RE = re.compile(r"^export\s*\{([^}]*)\};?[ \t]*$", re.M | re.S)


def resolve(spec, importer):
    if spec in BARE:
        return BARE[spec]
    if spec.startswith('three/addons/'):
        return 'vendor/three/addons/' + spec[len('three/addons/'):]
    if spec.startswith('.'):
        return os.path.normpath(os.path.join(os.path.dirname(importer), spec)).replace(os.sep, '/')
    sys.exit(f'bundle: cannot resolve "{spec}" imported from {importer}')


def transform(path, src):
    """Rewrite one ES module into a function body; returns (body, [dependency paths])."""
    deps, exports = [], []  # exports: (exported name, local name)

    def imp(m):
        clause, spec = m.group(1).strip(), m.group(2)
        dep = resolve(spec, path)
        deps.append(dep)
        req = f"__req({json.dumps(dep)})"
        ns = re.fullmatch(r"\*\s+as\s+([\w$]+)", clause)
        if ns:
            return f"const {ns.group(1)} = {req};"
        named = re.fullmatch(r"\{(.*)\}", clause, re.S)
        if named:
            parts = []
            for p in named.group(1).split(','):
                p = p.strip()
                if not p:
                    continue
                a = re.fullmatch(r"([\w$]+)\s+as\s+([\w$]+)", p)
                parts.append(f"{a.group(1)}: {a.group(2)}" if a else p)
            return f"const {{ {', '.join(parts)} }} = {req};"
        sys.exit(f'bundle: unsupported import form in {path}: {m.group(0)}')

    src = IMPORT_RE.sub(imp, src)

    def exp_list(m):
        for p in m.group(1).split(','):
            p = p.strip()
            if not p:
                continue
            a = re.fullmatch(r"([\w$]+)\s+as\s+([\w$]+)", p)
            exports.append((a.group(2), a.group(1)) if a else (p, p))
        return ''

    src = EXPORT_LIST_RE.sub(exp_list, src)
    for m in EXPORT_DECL_RE.finditer(src):
        n = DECL_NAME_RE.match(src, m.end())
        if not n:
            sys.exit(f'bundle: unsupported export in {path} near: {src[m.start():m.start() + 60]!r}')
        exports.append((n.group(1), n.group(1)))
    src = EXPORT_DECL_RE.sub('', src)
    if re.search(r"^\s*(import|export)\s", src, re.M):
        bad = re.search(r"^\s*(import|export)\s.*$", src, re.M).group(0)
        sys.exit(f'bundle: leftover import/export in {path}: {bad[:100]}')
    # getters keep ES live-binding semantics (and work for names declared later in the file)
    getters = ', '.join(f"get {json.dumps(e)}() {{ return {l}; }}" for e, l in exports)
    return f"{src}\nreturn {{ {getters} }};", deps


def main():
    with open(os.path.join(ROOT, 'index.html'), encoding='utf-8') as f:
        html = f.read()

    # walk the import graph from the entry point
    entry = 'src/main.js'
    mods, order, todo = {}, [], [entry]
    while todo:
        p = todo.pop()
        if p in mods:
            continue
        with open(os.path.join(ROOT, p), encoding='utf-8') as f:
            src = f.read()
        if p == 'src/retro.js':  # the one external image: inline it
            with open(os.path.join(ROOT, 'assets/poster.jpg'), 'rb') as f:
                uri = 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode()
            assert "'assets/poster.jpg'" in src
            src = src.replace("'assets/poster.jpg'", json.dumps(uri))
        body, deps = transform(p, src)
        mods[p] = body
        order.append(p)
        todo.extend(deps)

    parts = ["const __defs = {}, __cache = {};",
             "function __req(id) { if (!(id in __cache)) { __cache[id] = null; __cache[id] = __defs[id](); } return __cache[id]; }"]
    for p in order:
        parts.append(f"__defs[{json.dumps(p)}] = function () {{ // ---- {p}\n{mods[p]}\n}};")
    parts.append(f"__req({json.dumps(entry)});")
    js = '\n'.join(parts).replace('</script', '<\\/script')

    with open(os.path.join(ROOT, 'src/style.css'), encoding='utf-8') as f:
        css = f.read()

    def swap(pattern, repl, s):
        out, n = re.subn(pattern, lambda m: repl, s, flags=re.S)
        if n != 1:
            sys.exit(f'bundle: expected one match for {pattern!r} in index.html, found {n}')
        return out

    html = swap(r'<link rel="stylesheet" href="src/style.css">', f'<style>\n{css}\n</style>', html)
    html = swap(r'\s*<script type="importmap">.*?</script>', '', html)
    html = swap(r'\s*<script>\s*// Browsers refuse.*?</script>', '', html)  # the "run serve.py" notice
    html = swap(r'<script type="module" src="src/main.js"></script>', f'<script type="module">\n{js}\n</script>', html)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)
    print(f'bundled {len(order)} modules -> {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) / 1e6:.1f} MB)')


if __name__ == '__main__':
    main()
