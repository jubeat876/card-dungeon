import re, json, base64, io, sys, os
from PIL import Image
D = '/private/tmp/claude-501/s/503585373702/scratchpad/sheets/'
HTML = sys.argv[1]
out = {}

def enc(im, q=78):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

def grid(name, cols, rows, inset=7):
    im = Image.open(D + name + '.png').convert('RGB'); W, H = im.size
    cw, ch = W / cols, H / rows
    return [im.crop((int(c * cw + inset), int(r * ch + inset), int((c + 1) * cw - inset), int((r + 1) * ch - inset))) for r in range(rows) for c in range(cols)]

def fit23(im, top=.5):
    w, h = im.size
    if h / w > 1.5:
        nh = int(w * 1.5); y = int((h - nh) * top); return im.crop((0, y, w, y + nh))
    nw = int(h / 1.5); x = (w - nw) // 2; return im.crop((x, 0, x + nw, h))

if os.path.exists(D + 'mj.png'): out['sys_mj'] = enc(Image.open(D + 'mj.png').convert('RGB').resize((272, 384), Image.LANCZOS))
if os.path.exists(D + 'tf.png'): out['sys_tf'] = enc(Image.open(D + 'tf.png').convert('RGB').resize((272, 384), Image.LANCZOS))
if os.path.exists(D + 'ta.png'):
    cells = grid('ta', 4, 3) + grid('tb', 4, 3)
    for i in range(22): out[f'tar_{i}'] = enc(cells[i].resize((220, 220), Image.LANCZOS), 76)
    for j, c in enumerate(cells[22:24]):
        w, h = c.size
        for k in range(2): out[f'tsu_{j*2+k}'] = enc(c.crop((k * w // 2, 0, (k + 1) * w // 2, h)).resize((110, 220), Image.LANCZOS), 80)
if os.path.exists(D + 'cl.png'):
    im = Image.open(D + 'cl.png').convert('RGB'); W, H = im.size; cw, ch = W / 3, H / 2
    for i in range(6):
        c, r = i % 3, i // 3; x0 = int(c * cw + 22); x1 = int((c + 1) * cw - 22); w = x1 - x0; h = int(w * 1.5)
        cy = int(r * ch + ch * .46); y0 = cy - h // 2
        out[f'col_{i}'] = enc(im.crop((x0, y0, x1, y0 + h)).resize((272, 384), Image.LANCZOS), 76)
if os.path.exists(D + 'hn.png'):
    for i, c in enumerate(grid('hn', 6, 2, 6)): out[f'hana_{i+1}'] = enc(fit23(c, .4).resize((272, 384), Image.LANCZOS), 74)
for tag, cols, rows, pre in (('it', 4, 4, 'it_'), ('en', 4, 3, 'en_')):
    if os.path.exists(D + tag + '.png'):
        for i, c in enumerate(grid(tag, cols, rows)): out[pre + str(i)] = enc(c.resize((128, 128), Image.LANCZOS), 80)

h = open(HTML, encoding='utf-8').read()
m = re.search(r'/\*AIBG_START\*/const AIBG=(.*?);/\*AIBG_END\*/', h, re.S)
d = json.loads(m.group(1)); d.update(out)
body = '{\n' + ',\n'.join(f'"{k}":"{v}"' for k, v in d.items()) + '\n}'
h = h[:m.start()] + '/*AIBG_START*/const AIBG=' + body + ';/*AIBG_END*/' + h[m.end():]
open(HTML, 'w', encoding='utf-8').write(h)
print(len(out), 'images', sum(len(v) for v in out.values()) // 1024, 'KB')
