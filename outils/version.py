#!/usr/bin/env python3
# Nouvelle version de l'appli : python3 outils/version.py 1.6.18
# - écrit le numéro en bas de index.html et dans sw.js (VERSION) ;
# - recalcule les empreintes des fichiers de l'appli (EMPREINTES dans sw.js) : à la mise à jour, un téléphone ne retélécharge
#   que les fichiers dont l'empreinte a changé. Si le numéro est changé à la main sans ce script, EMPREINTES_DE ne correspond
#   plus à VERSION et tout est retéléchargé, comme avant (rien ne casse).
# La ligne de VERSIONS.md et le message du commit restent à écrire.
import hashlib, json, os, re, sys

ici = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def lire(f): return open(os.path.join(ici, f), encoding='utf-8').read()
def ecrire(f, t): open(os.path.join(ici, f), 'w', encoding='utf-8').write(t)

if len(sys.argv) != 2 or not re.fullmatch(r'\d+\.\d+\.\d+', sys.argv[1]): sys.exit('Usage : python3 outils/version.py 1.6.18')
v = sys.argv[1]
idx = lire('index.html'); idx, n = re.subn(r'(<span id="etat"></span> · v)\d+\.\d+\.\d+', r'\g<1>' + v, idx)
if n != 1: sys.exit('numéro introuvable en bas de index.html')
ecrire('index.html', idx)
sw = lire('sw.js')
core = json.loads(re.search(r"const CORE = (\[[^\]]*\]);", sw).group(1).replace("'", '"'))
emp = {f: hashlib.sha256(open(os.path.join(ici, f), 'rb').read()).hexdigest()[:12] for f in core}
sw, a = re.subn(r"const VERSION = '[^']*';", f"const VERSION = 'stats-bbco-{v}';", sw)
sw, b = re.subn(r"const EMPREINTES_DE = '[^']*';", f"const EMPREINTES_DE = 'stats-bbco-{v}';", sw)
sw, c = re.subn(r"const EMPREINTES = \{[^}]*\};", 'const EMPREINTES = ' + json.dumps(emp, separators=(',', ':')).replace('"', "'") + ';', sw)
if (a, b, c) != (1, 1, 1): sys.exit('sw.js : VERSION, EMPREINTES_DE ou EMPREINTES introuvable')
ecrire('sw.js', sw)
print(f'v{v} : index.html et sw.js à jour ({len(emp)} fichiers)')
