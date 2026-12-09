"""AIイラストを card-dungeon.html に取り込む。

使い方: python ai-import.py [画像のフォルダ ...]
  フォルダを省くと ~/Downloads を探す。
  ファイル名の先頭が 001〜126 の番号の画像（png / jpg / webp）を取り込む。
  例: 001.png, 012_タイガ.png, 101 ボス.jpg
  透過PNGはそのまま使い、背景つきの画像は外側の単色の背景を抜く。
  同じ番号が複数ある時は、いちばん新しいファイルを使う。
"""
import base64, io, json, os, re, sys
from collections import deque
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
HTML = os.path.join(HERE, 'card-dungeon.html')
NAME = re.compile(r'^(\d{3})(?:[._ \-]|$)')
MAXSIDE = 384  # 取り込み後の長い辺


def find_files(dirs):
    best = {}
    for d in dirs:
        if not os.path.isdir(d):
            continue
        for f in os.listdir(d):
            if not f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                continue
            m = NAME.match(f)
            if not m:
                continue
            n = int(m.group(1))
            if not 1 <= n <= 126:
                continue
            path = os.path.join(d, f)
            if n not in best or os.path.getmtime(path) > os.path.getmtime(best[n]):
                best[n] = path
    return best


def remove_bg(im):
    """外周からつながる単色の背景を透明にする。"""
    W, H = im.size
    px = im.load()
    border = [px[x, y] for x in range(W) for y in (0, H - 1)] + [px[x, y] for y in range(H) for x in (0, W - 1)]
    bg = tuple(sorted(c[i] for c in border)[len(border) // 2] for i in range(3))
    dist = lambda c: abs(c[0] - bg[0]) + abs(c[1] - bg[1]) + abs(c[2] - bg[2])
    TOL, SOFT = 70, 150
    seen = bytearray(W * H)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            q.append((x, y))
    for y in range(H):
        for x in (0, W - 1):
            q.append((x, y))
    while q:
        x, y = q.popleft()
        i = y * W + x
        if seen[i]:
            continue
        c = px[x, y]
        d = dist(c)
        if d > SOFT:
            continue
        seen[i] = 1
        if d <= TOL:
            px[x, y] = (c[0], c[1], c[2], 0)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < W and 0 <= ny < H and not seen[ny * W + nx]:
                    q.append((nx, ny))
        else:  # 縁：半透明にして背景色のにじみを消す
            a = int(255 * (d - TOL) / (SOFT - TOL))
            r, g, b = c[0], c[1], c[2]
            if bg[1] > bg[0] + 60 and bg[1] > bg[2] + 60:  # 緑の背景
                g = min(g, max(r, b))
            px[x, y] = (r, g, b, a)
    # 絵の内側に閉じこめられた背景（歯車の穴など）も抜く
    green = bg[1] > bg[0] + 60 and bg[1] > bg[2] + 60
    HOLE = 60
    for y in range(H):
        for x in range(W):
            c = px[x, y]
            if c[3] == 0:
                continue
            d = dist(c)
            if d <= HOLE:
                px[x, y] = (c[0], c[1], c[2], 0)
            elif green and c[1] > max(c[0], c[2]) + 40 and d <= SOFT:
                a = int(255 * (d - HOLE) / (SOFT - HOLE))
                px[x, y] = (c[0], max(c[0], c[2]), c[2], min(c[3], a))
    return im


def keep_main(im):
    """小さな切れ端（隣の絵のはみ出し・飛び散った火花など）を消す。"""
    W, H = im.size
    px = im.load()
    a = [px[x, y][3] > 24 for y in range(H) for x in range(W)]
    lab = [0] * (W * H)
    sizes = [0]
    for s in range(W * H):
        if not a[s] or lab[s]:
            continue
        k = len(sizes)
        sizes.append(0)
        st = [s]
        lab[s] = k
        while st:
            i = st.pop()
            sizes[k] += 1
            x, y = i % W, i // W
            for j in (i - 1 if x else -1, i + 1 if x < W - 1 else -1, i - W, i + W):
                if 0 <= j < W * H and a[j] and not lab[j]:
                    lab[j] = k
                    st.append(j)
    if len(sizes) <= 2:
        return
    big = max(sizes)
    drop = {k for k, n in enumerate(sizes) if k and n < big * 0.04}
    for i in range(W * H):
        if lab[i] in drop:
            x, y = i % W, i // W
            c = px[x, y]
            px[x, y] = (c[0], c[1], c[2], 0)


def process(path):
    im = Image.open(path).convert('RGBA')
    im.thumbnail((720, 720), Image.LANCZOS)
    alpha = im.getchannel('A')
    W, H = im.size
    corners = [alpha.getpixel(p) for p in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1))]
    if min(corners) > 250:
        im = remove_bg(im)
    keep_main(im)
    box = im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
    if not box:
        raise ValueError('絵が見つからない')
    im = im.crop(box)
    im.thumbnail((MAXSIDE, MAXSIDE), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=80, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    dirs = sys.argv[1:] or [os.path.expanduser('~/Downloads')]
    files = find_files(dirs)
    if not files:
        print('取り込める画像が見つかりませんでした（名前の先頭が 001〜126 の画像）')
        return
    html = open(HTML, encoding='utf-8').read()
    m = re.search(r'/\*AIIMG_START\*/const AIIMG=(.*?);/\*AIIMG_END\*/', html, re.S)
    data = json.loads(m.group(1))
    for n, path in sorted(files.items()):
        try:
            data[str(n)] = process(path)
            print(f'{n:03d} ← {os.path.basename(path)}  ({len(data[str(n)]) // 1024}KB)')
        except Exception as e:
            print(f'{n:03d} × {os.path.basename(path)}: {e}')
    body = '{\n' + ',\n'.join(f'"{k}":"{v}"' for k, v in sorted(data.items(), key=lambda kv: int(kv[0]))) + '\n}' if data else '{}'
    html = html[:m.start()] + '/*AIIMG_START*/const AIIMG=' + body + ';/*AIIMG_END*/' + html[m.end():]
    open(HTML, 'w', encoding='utf-8').write(html)
    print(f'取り込み済み: {len(data)}/126')


if __name__ == '__main__':
    main()
