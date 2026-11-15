"""Fuentes de la web, servidas desde el propio dominio (licencia OFL, de Fontsource).
Uso, desde cualquier carpeta:
  npm i --no-save @fontsource/big-shoulders-display @fontsource/figtree @fontsource/courier-prime @fontsource/shrikhand @fontsource/vt323 @fontsource/tilt-neon
  python3 tools/fonts.py
Copia los woff2 latin y latin-ext a public/fonts y escribe public/fonts/fonts.css con su unicode-range. Después, sube CACHE
(fonts.css está en el paquete del modo sin conexión)."""
import re, shutil, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
# Cada parte de la fuente dice qué letras cubre: así el navegador solo baja «latin-ext» si de verdad hace falta
RANGES={'latin':'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
        'latin-ext':'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF'}
base='node_modules/@fontsource'
want={'big-shoulders-display':[700,800,900],'figtree':[400,500,600,700,800],'courier-prime':[400,700],'shrikhand':[400],'vt323':[400],'tilt-neon':[400]}
css=[]
for pkg,ws in want.items():
    for w in ws:
        for sub in ['latin-ext','latin']:
            src=open(f'{base}/{pkg}/{sub}-{w}.css',encoding='utf8').read()
            fname=f'{pkg}-{sub}-{w}-normal.woff2'
            shutil.copy(f'{base}/{pkg}/files/{fname}', f'public/fonts/{fname}')
            src=re.sub(r"src: url\(\./files/([^)]+)\.woff2\) format\('woff2'\), url\([^)]+\) format\('woff'\);", r"src: url(/fonts/\1.woff2) format('woff2');", src)
            if 'unicode-range' not in src: src=src.replace("format('woff2');", "format('woff2');\n  unicode-range: "+RANGES[sub]+";",1)
            css.append(src.strip())
open('public/fonts/fonts.css','w',encoding='utf8').write('\n\n'.join(css)+'\n')
fams=sorted(set(re.findall(r"font-family: '([^']+)'", '\n'.join(css))))
print(fams, len(os.listdir('public/fonts')), sum(os.path.getsize('public/fonts/'+f) for f in os.listdir('public/fonts'))//1024,'KB')
