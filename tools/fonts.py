import re, shutil, os
base='node_modules/@fontsource'
want={'big-shoulders-display':[700,800,900],'figtree':[400,500,600,700,800],'courier-prime':[400,700],'neonderthaw':[400],'vt323':[400],'tilt-neon':[400]}
css=[]
for pkg,ws in want.items():
    for w in ws:
        for sub in ['latin-ext','latin']:
            src=open(f'{base}/{pkg}/{sub}-{w}.css',encoding='utf8').read()
            fname=f'{pkg}-{sub}-{w}-normal.woff2'
            shutil.copy(f'{base}/{pkg}/files/{fname}', f'public/fonts/{fname}')
            src=re.sub(r"src: url\(\./files/([^)]+)\.woff2\) format\('woff2'\), url\([^)]+\) format\('woff'\);", r"src: url(/fonts/\1.woff2) format('woff2');", src)
            css.append(src.strip())
open('public/fonts/fonts.css','w',encoding='utf8').write('\n\n'.join(css)+'\n')
fams=sorted(set(re.findall(r"font-family: '([^']+)'", '\n'.join(css))))
print(fams, len(os.listdir('public/fonts')), sum(os.path.getsize('public/fonts/'+f) for f in os.listdir('public/fonts'))//1024,'KB')
