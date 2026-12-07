from base64 import b64encode
import json
from pathlib import Path
import re

root=Path(__file__).resolve().parents[1]
def read(name):
    return (root/name).read_text()
def asset(path):
    kind='audio/mpeg' if path.suffix=='.mp3' else 'image/webp'
    return f'data:{kind};base64,'+b64encode(path.read_bytes()).decode()

assets={path.relative_to(root).as_posix():asset(path) for path in (root/'assets').iterdir() if path.suffix in ['.webp','.mp3']}
style=re.sub(r"url\('(assets/[^']+)'\)", lambda match:"url('"+assets.pop(match[1])+"')",read('style.css'))
modules=['icons.js','visuals.js','sound.js','battle.js','settlement.js','app.js']
script='\n'.join(re.sub(r'^export |^import .*;\n','', read(module), flags=re.M) for module in modules)
script=script.replace('const assetPath = path => path;', 'const embeddedAssets='+json.dumps(assets)+';\nconst assetPath = path => embeddedAssets[path] || path;')
script=script.replace("const data = await fetch('data.json').then(response => response.json());","const data = "+read('data.json').strip()+";")
html=re.sub(r'^<link [^\n]*fonts\.[^\n]*>\n','',read('index.html'),flags=re.M)
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+style+'\n</style>')
html=html.replace('<script type="module" src="app.js"></script>','<script type="module">\n'+script+'\n</script>')
assert 'fetch(' not in html and 'src="app.js"' not in html and 'const embeddedAssets=' in html
(root/'Otuken.html').write_text(html)
print('Otuken.html', (root/'Otuken.html').stat().st_size,'bytes')
