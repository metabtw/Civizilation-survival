"""Build the standalone game from the same modules and assets as the web app."""

from base64 import b64encode
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
modules = ['icons.js', 'visuals.js', 'sound.js', 'camera.js', 'battle.js', 'settlement.js', 'app.js']
imports = re.compile(r"^import (\{[^}]+\}) from './([^']+)';$", re.M)
exports = re.compile(r'^export (?=(?:const|function) (\w+))', re.M)


def read(name):
    return (root / name).read_text(encoding='utf-8')


def asset(path):
    kind = 'audio/mpeg' if path.suffix == '.mp3' else 'image/webp'
    return f'data:{kind};base64,' + b64encode(path.read_bytes()).decode()


def wrap(name, source):
    members = exports.findall(source)
    source = exports.sub('', source)
    source = imports.sub(lambda match: f'const {match[1]} = modules[{match[2]!r}];', source)
    return f'modules[{name!r}] = (() => {{\n{source}\nreturn {{{", ".join(members)}}};\n}})();'


assets = {
    path.relative_to(root).as_posix(): asset(path)
    for path in sorted((root / 'assets').iterdir())
    if path.suffix in ['.webp', '.mp3']
}
style = re.sub(r"url\('(assets/[^']+)'\)", lambda match: "url('" + assets.pop(match[1]) + "')", read('style.css'))
sources = {name: read(name) for name in modules}
sources['visuals.js'] = sources['visuals.js'].replace(
    'export const assetPath = path => path;',
    'const embeddedAssets = ' + json.dumps(assets) + ';\nexport const assetPath = path => embeddedAssets[path] || path;'
)
sources['app.js'] = sources['app.js'].replace(
    "const data = await fetch('data.json').then(response => response.json());",
    'const data = ' + read('data.json').strip() + ';'
)
script = 'const modules = {};\n' + '\n'.join(wrap(name, source) for name, source in sources.items())
html = re.sub(r'^<link [^\n]*fonts\.[^\n]*>\n', '', read('index.html'), flags=re.M)
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + style + '\n</style>')
html = html.replace('<script type="module" src="app.js"></script>', '<script type="module">\n' + script + '\n</script>')
assert 'fetch(' not in html and 'src="app.js"' not in html and 'const embeddedAssets =' in html
output = root / 'Otuken.html'
output.write_text(html, encoding='utf-8')
print(output.name, output.stat().st_size, 'bytes')
